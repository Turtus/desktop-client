export type AppearanceMode = "system" | "light" | "dark";

export interface AppearanceState {
  mode: AppearanceMode;
  dark: boolean;
  accent: string | null;
}

export function isAppearanceMode(value: unknown): value is AppearanceMode {
  return value === "system" || value === "light" || value === "dark";
}

// Electron returns an RGBA hex string without a leading # on Windows.
export function normalizeAccentColor(value: string): string | null {
  const hex = value.trim().replace(/^#/, "");
  return /^(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex) ? `#${hex.slice(0, 6).toLowerCase()}` : null;
}
