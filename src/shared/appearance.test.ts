import { getContrastRatio } from "@mui/material/styles";
import { describe, expect, it } from "vitest";

import { isAppearanceMode, normalizeAccentColor } from "./appearance";
import { THEMES } from "./constants";
import createCustomTheme from "./theme";

describe("appearance", () => {
  it("accepts only the three supported modes", () => {
    for (const mode of ["system", "light", "dark"]) {
      expect(isAppearanceMode(mode)).toBe(true);
    }
    expect(isAppearanceMode("invalid")).toBe(false);
    expect(isAppearanceMode(null)).toBe(false);
  });

  it("converts the Windows RGBA accent to opaque CSS hex", () => {
    expect(normalizeAccentColor("0078D4FF")).toBe("#0078d4");
    expect(normalizeAccentColor("#ABCDEF")).toBe("#abcdef");
    expect(normalizeAccentColor("not a color")).toBeNull();
    expect(normalizeAccentColor("")).toBeNull();
  });

  it.each([THEMES.LIGHT, THEMES.DARK])("keeps accent contrast in %s mode", (mode) => {
    for (const accent of ["#000000", "#FFFFFF", "#0078D4", "#FFFF00"]) {
      const theme = createCustomTheme({ theme: mode, accent });
      expect(theme.palette.mode).toBe(mode === THEMES.LIGHT ? "light" : "dark");
      expect(
        getContrastRatio(theme.palette.primary.main, theme.palette.background.paper),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        getContrastRatio(theme.palette.primary.main, theme.palette.primary.contrastText),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
