import "@fontsource/dm-sans";
import {
  createTheme,
  darken,
  getContrastRatio,
  lighten,
  responsiveFontSizes,
  Theme,
  ThemeOptions,
} from "@mui/material/styles";

import { THEMES } from "./constants";
import { softShadows, strongShadows } from "./shadows";
import typography from "./typography";

export interface ThemeConfig {
  responsiveFontSizes?: boolean;
  theme: string;
  accent?: string | null;
}

const baseOptions: ThemeOptions = {
  typography,
  shape: {
    borderRadius: 4,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        "@global": {
          "@fontFace": ["DM Sans"],
          "*": {
            boxSizing: "border-box",
            margin: 0,
            padding: 0,
          },
          html: {
            WebkitFontSmoothing: "antialiased",
            MozOsxFontSmoothing: "grayscale",
            height: "100%",
            width: "100%",
          },
          body: {
            height: "100%",
            width: "100%",
          },
          "#root": {
            height: "100%",
            width: "100%",
          },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          borderRadius: 3,
          overflow: "hidden",
        },
      },
    },
    MuiListItemIcon: {
      styleOverrides: {
        root: {
          minWidth: 32,
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          backgroundColor: "rgba(0, 0, 0, 0.65)",
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 600,
        },
      },
    },
    MuiBreadcrumbs: {
      styleOverrides: {
        separator: {
          opacity: "30%",
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          padding: 0,
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          display: "flex",
          flexFlow: "row nowrap",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "16px",
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: { padding: "16px" },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          padding: "16px",
          display: "flex",
          flexFlow: "row nowrap",
          justifyContent: "flex-end",
        },
      },
    },
  },
};

// Keep the Windows accent hue, but adjust its brightness for readable text and controls.
export function accessibleAccent(accent: string, dark: boolean): string {
  const surface = dark ? "#2B2B2B" : "#FBFBFB";
  if (getContrastRatio(accent, surface) >= 4.5) return accent;
  for (let step = 1; step <= 10; step++) {
    const color = dark ? lighten(accent, step / 10) : darken(accent, step / 10);
    if (getContrastRatio(color, surface) >= 4.5) return color;
  }
  return dark ? "#FFFFFF" : "#000000";
}

const createCustomTheme = (config: ThemeConfig): Theme => {
  const dark = config.theme === THEMES.DARK;
  const accent = accessibleAccent(config.accent ?? (dark ? "#B7A1F3" : "#6F43E7"), dark);
  const contrastText = getContrastRatio(accent, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#000000";
  const secondaryText = dark ? "#C7C7C7" : "#666666";

  let customTheme = createTheme({
    ...baseOptions,
    palette: {
      mode: dark ? "dark" : "light",
      action: { active: secondaryText },
      text: { secondary: secondaryText },
      background: {
        default: dark ? "#202020" : "#FBFBFB",
        paper: dark ? "#2B2B2B" : "#FFFFFF",
      },
      primary: { main: accent, contrastText },
      secondary: {
        main: dark ? "#3A3A3A" : "#FFFFFF",
        contrastText: dark ? "#FFFFFF" : "#222222",
      },
    },
    typography: {
      ...typography,
      subtitle2: { ...typography.subtitle2, color: secondaryText },
    },
    shadows: dark ? strongShadows : softShadows,
    components: {
      ...baseOptions.components,
      MuiTooltip: {
        styleOverrides: {
          tooltip: { fontSize: "1em" },
        },
      },
    },
  } satisfies ThemeOptions);

  if (config.responsiveFontSizes) {
    customTheme = responsiveFontSizes(customTheme);
  }

  return customTheme;
};

export default createCustomTheme;
