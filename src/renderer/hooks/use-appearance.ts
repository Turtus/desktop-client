import { useEffect, useState } from "react";

import type { AppearanceMode, AppearanceState } from "../../shared/appearance";

export function useAppearance() {
  const [appearance, setAppearance] = useState<AppearanceState>(() => ({
    mode: "system",
    dark: window.matchMedia("(prefers-color-scheme: dark)").matches,
    accent: null,
  }));

  useEffect(() => {
    const api = window.electronAPI.appearance;
    let active = true;
    const unsubscribe = api.onChange(setAppearance);
    api
      .get()
      .then((state) => {
        if (active) setAppearance(state);
      })
      .catch((error) => console.warn("Could not read appearance", error));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const setMode = (mode: AppearanceMode): void => {
    window.electronAPI.appearance
      .setMode(mode)
      .then(setAppearance)
      .catch((error) => console.warn("Could not change appearance", error));
  };

  return { appearance, setMode };
}
