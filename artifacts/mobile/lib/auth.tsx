import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { getApiUrl } from "./query-client";

WebBrowser.maybeCompleteAuthSession();

const DISCOVERY = "https://replit.com/oidc";
const TOKEN_KEY = "smartmoney_session_token";

interface AuthUser {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  token: string | null;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  login: async () => {},
  logout: async () => {},
  token: null,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const baseUrl = getApiUrl();
  const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "";
  const replId = process.env.EXPO_PUBLIC_REPL_ID ?? "";

  const redirectUri = AuthSession.makeRedirectUri({ scheme: "mobile", path: "auth/callback" });

  const discovery = AuthSession.useAutoDiscovery(DISCOVERY);

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: replId,
      redirectUri,
      responseType: "code",
      scopes: ["openid", "profile", "email"],
      usePKCE: true,
    },
    discovery
  );

  useEffect(() => {
    loadStoredSession();
  }, []);

  useEffect(() => {
    if (response?.type === "success" && request) {
      const { code } = response.params;
      const codeVerifier = request.codeVerifier;
      const state = response.params.state;
      const nonce = (request as any).nonce;
      exchangeCode(code, codeVerifier!, state, redirectUri, nonce);
    }
  }, [response]);

  async function loadStoredSession() {
    try {
      const stored = await SecureStore.getItemAsync(TOKEN_KEY);
      if (stored) {
        setToken(stored);
        await fetchUser(stored);
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchUser(sessionToken: string) {
    try {
      const res = await fetch(`${baseUrl}api/auth/user`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        await clearSession();
      }
    } catch {
      await clearSession();
    }
  }

  async function exchangeCode(code: string, codeVerifier: string, state: string, redirectUri: string, nonce?: string) {
    try {
      setIsLoading(true);
      const res = await fetch(`${baseUrl}api/mobile-auth/token-exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, code_verifier: codeVerifier, redirect_uri: redirectUri, state, nonce }),
      });
      if (res.ok) {
        const { token: newToken } = await res.json();
        await SecureStore.setItemAsync(TOKEN_KEY, newToken);
        setToken(newToken);
        await fetchUser(newToken);
      }
    } catch (err) {
      console.error("Token exchange failed:", err);
    } finally {
      setIsLoading(false);
    }
  }

  async function clearSession() {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }

  async function login() {
    await promptAsync();
  }

  async function logout() {
    try {
      if (token) {
        await fetch(`${baseUrl}api/mobile-auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch {}
    await clearSession();
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, isAuthenticated: !!user, login, logout, token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
