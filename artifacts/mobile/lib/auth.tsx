import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { Platform } from "react-native";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import * as SecureStore from "expo-secure-store";
import { getApiUrl } from "./query-client";

WebBrowser.maybeCompleteAuthSession();

const TOKEN_KEY = "smartmoney_session_token";
const OIDC_BASE = "https://replit.com/oidc";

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

const discovery = {
  authorizationEndpoint: `${OIDC_BASE}/auth`,
  tokenEndpoint: `${OIDC_BASE}/token`,
  endSessionEndpoint: `${OIDC_BASE}/session/end`,
};

function generateRandom(len = 32): string {
  const array = new Uint8Array(len);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Base64Url(plain: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plain);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(hash);
  let str = "";
  bytes.forEach((b) => (str += String.fromCharCode(b)));
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const baseUrl = getApiUrl();
  const replId = process.env.EXPO_PUBLIC_REPL_ID ?? "";
  const isWeb = Platform.OS === "web";

  const redirectUri = isWeb
    ? (typeof window !== "undefined" ? window.location.origin + window.location.pathname : "")
    : AuthSession.makeRedirectUri({ scheme: "mobile", path: "auth/callback" });

  const nativeDiscovery = AuthSession.useAutoDiscovery(OIDC_BASE);

  const nativeRedirectUri = AuthSession.makeRedirectUri({ scheme: "mobile", path: "auth/callback" });

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: replId,
      redirectUri: nativeRedirectUri,
      responseType: "code",
      scopes: ["openid", "profile", "email"],
      usePKCE: true,
    },
    isWeb ? null : nativeDiscovery
  );

  useEffect(() => {
    if (isWeb) {
      handleWebInit();
    } else {
      loadNativeSession();
    }
  }, []);

  useEffect(() => {
    if (!isWeb && response?.type === "success" && request) {
      const { code } = response.params;
      const codeVerifier = request.codeVerifier;
      const state = response.params.state;
      const nonce = (request as any).nonce;
      exchangeCode(code, codeVerifier!, state, nonce);
    }
  }, [response]);

  async function handleWebInit() {
    try {
      if (typeof window === "undefined") return;

      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const state = params.get("state");

      if (code && state) {
        const storedVerifier = sessionStorage.getItem("pkce_verifier");
        const storedState = sessionStorage.getItem("pkce_state");
        const storedNonce = sessionStorage.getItem("pkce_nonce");

        window.history.replaceState({}, document.title, window.location.pathname);

        if (storedVerifier && storedState === state) {
          await exchangeWebCode(code, storedVerifier, state, storedNonce ?? undefined);
          return;
        }
      }

      const stored = localStorage.getItem(TOKEN_KEY);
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

  async function loadNativeSession() {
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

  async function clearSession() {
    if (isWeb) {
      localStorage.removeItem(TOKEN_KEY);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
    setToken(null);
    setUser(null);
  }

  async function saveToken(newToken: string) {
    if (isWeb) {
      localStorage.setItem(TOKEN_KEY, newToken);
    } else {
      await SecureStore.setItemAsync(TOKEN_KEY, newToken);
    }
    setToken(newToken);
  }

  async function exchangeWebCode(code: string, codeVerifier: string, state: string, nonce?: string) {
    try {
      setIsLoading(true);
      const currentRedirectUri = window.location.origin + window.location.pathname;
      const res = await fetch(`${baseUrl}api/mobile-auth/token-exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, code_verifier: codeVerifier, redirect_uri: currentRedirectUri, state, nonce }),
      });
      if (res.ok) {
        const { token: newToken } = await res.json();
        await saveToken(newToken);
        await fetchUser(newToken);
      }
    } catch (err) {
      console.error("Web token exchange failed:", err);
    } finally {
      setIsLoading(false);
    }
  }

  async function exchangeCode(code: string, codeVerifier: string, state: string, nonce?: string) {
    try {
      setIsLoading(true);
      const nativeRedirectUri = AuthSession.makeRedirectUri({ scheme: "mobile", path: "auth/callback" });
      const res = await fetch(`${baseUrl}api/mobile-auth/token-exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, code_verifier: codeVerifier, redirect_uri: nativeRedirectUri, state, nonce }),
      });
      if (res.ok) {
        const { token: newToken } = await res.json();
        await saveToken(newToken);
        await fetchUser(newToken);
      }
    } catch (err) {
      console.error("Token exchange failed:", err);
    } finally {
      setIsLoading(false);
    }
  }

  async function login() {
    if (isWeb) {
      if (typeof window === "undefined") return;
      const verifier = generateRandom(64);
      const state = generateRandom(32);
      const nonce = generateRandom(32);
      const challenge = await sha256Base64Url(verifier);

      sessionStorage.setItem("pkce_verifier", verifier);
      sessionStorage.setItem("pkce_state", state);
      sessionStorage.setItem("pkce_nonce", nonce);

      const currentUri = window.location.origin + window.location.pathname;

      const params = new URLSearchParams({
        client_id: replId,
        redirect_uri: currentUri,
        response_type: "code",
        scope: "openid profile email",
        state,
        nonce,
        code_challenge: challenge,
        code_challenge_method: "S256",
      });

      window.location.href = `${OIDC_BASE}/auth?${params.toString()}`;
    } else {
      await promptAsync();
    }
  }

  async function logout() {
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
