import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

import { app, BrowserWindow, ipcMain, nativeTheme, systemPreferences } from "electron";

import {
  AppearanceMode,
  AppearanceState,
  isAppearanceMode,
  normalizeAccentColor,
} from "../shared/appearance";

export function registerAppearanceHandlers(): void {
  const preferencePath = join(app.getPath("userData"), "appearance.json");
  let mode: AppearanceMode = "system";

  try {
    const stored: unknown = JSON.parse(readFileSync(preferencePath, "utf8"));
    if (isAppearanceMode(stored)) mode = stored;
  } catch {
    // First launch or invalid preferences: follow the operating system.
  }

  nativeTheme.themeSource = mode;

  const read = (): AppearanceState => {
    let accent: string | null = null;
    if (process.platform === "win32") {
      try {
        accent = normalizeAccentColor(systemPreferences.getAccentColor());
      } catch {
        // Keep the app's default accent if the OS cannot provide one.
      }
    }
    return { mode, dark: nativeTheme.shouldUseDarkColors, accent };
  };

  const publish = (): void => {
    const state = read();
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed() && !window.webContents.isDestroyed()) {
        window.webContents.send("appearance:changed", state);
      }
    }
  };

  ipcMain.handle("appearance:get", read);
  ipcMain.handle("appearance:set-mode", (_event, value: unknown) => {
    if (!isAppearanceMode(value)) throw new Error("Invalid appearance mode");
    mode = value;
    nativeTheme.themeSource = mode;
    try {
      mkdirSync(app.getPath("userData"), { recursive: true });
      writeFileSync(preferencePath, JSON.stringify(mode), "utf8");
    } catch (error) {
      console.warn("Could not save appearance preference", error);
    }
    publish();
    return read();
  });

  nativeTheme.on("updated", publish);
  if (process.platform === "win32") {
    systemPreferences.on("accent-color-changed", publish);
  }
}
