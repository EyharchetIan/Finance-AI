import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type BackgroundOption = {
  id: string;
  label: string;
  source: any;
  isCustom?: boolean;
};

export const PRESET_BACKGROUNDS: BackgroundOption[] = [
  { id: "none", label: "Dark Navy", source: null },
  { id: "emerald", label: "Emerald Flow", source: require("@/assets/backgrounds/bg_emerald_flow.png") },
  { id: "city", label: "City Night", source: require("@/assets/backgrounds/bg_city_night.png") },
  { id: "cosmic", label: "Cosmic Gold", source: require("@/assets/backgrounds/bg_cosmic_gold.png") },
  { id: "marble", label: "Luxury Marble", source: require("@/assets/backgrounds/bg_marble_luxury.png") },
  { id: "ocean", label: "Dark Ocean", source: require("@/assets/backgrounds/bg_ocean_dark.png") },
  { id: "hex", label: "Hex Tech", source: require("@/assets/backgrounds/bg_hex_tech.png") },
];

const STORAGE_KEY = "smartmoney_background";

type BackgroundCtx = {
  backgroundId: string;
  customUri: string | null;
  setPreset: (id: string) => void;
  setCustomPhoto: (uri: string) => void;
  clearBackground: () => void;
  currentSource: any;
};

const BackgroundContext = createContext<BackgroundCtx>({
  backgroundId: "none",
  customUri: null,
  setPreset: () => {},
  setCustomPhoto: () => {},
  clearBackground: () => {},
  currentSource: null,
});

export function BackgroundProvider({ children }: { children: React.ReactNode }) {
  const [backgroundId, setBackgroundId] = useState("none");
  const [customUri, setCustomUri] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (!raw) return;
      try {
        const saved = JSON.parse(raw);
        setBackgroundId(saved.id ?? "none");
        setCustomUri(saved.customUri ?? null);
      } catch {}
    });
  }, []);

  function persist(id: string, uri: string | null) {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ id, customUri: uri }));
  }

  function setPreset(id: string) {
    setBackgroundId(id);
    setCustomUri(null);
    persist(id, null);
  }

  function setCustomPhoto(uri: string) {
    setBackgroundId("custom");
    setCustomUri(uri);
    persist("custom", uri);
  }

  function clearBackground() {
    setBackgroundId("none");
    setCustomUri(null);
    persist("none", null);
  }

  let currentSource: any = null;
  if (backgroundId === "custom" && customUri) {
    currentSource = { uri: customUri };
  } else {
    const preset = PRESET_BACKGROUNDS.find(p => p.id === backgroundId);
    currentSource = preset?.source ?? null;
  }

  return (
    <BackgroundContext.Provider value={{ backgroundId, customUri, setPreset, setCustomPhoto, clearBackground, currentSource }}>
      {children}
    </BackgroundContext.Provider>
  );
}

export function useBackground() {
  return useContext(BackgroundContext);
}
