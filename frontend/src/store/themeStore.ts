import { create } from "zustand";

export type AccentColor = "emerald" | "blue" | "violet" | "amber";
export type ColorMode = "light" | "dark";

interface ThemeState {
  colorMode: ColorMode;
  accentColor: AccentColor;
  compactMode: boolean;
  setColorMode: (mode: ColorMode) => void;
  toggleColorMode: () => void;
  setAccentColor: (color: AccentColor) => void;
  setCompactMode: (compact: boolean) => void;
}

const MODE_STORAGE_KEY = "pos_color_mode";
const COLOR_STORAGE_KEY = "pos_accent_color";
const COMPACT_STORAGE_KEY = "pos_compact_mode";

const getInitialMode = (): ColorMode => {
  try {
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch (e) {
    console.error("Failed to load color mode from storage", e);
  }
  return "light";
};

const getInitialColor = (): AccentColor => {
  try {
    const saved = localStorage.getItem(COLOR_STORAGE_KEY);
    if (saved && ["emerald", "blue", "violet", "amber"].includes(saved)) {
      return saved as AccentColor;
    }
  } catch (e) {
    console.error("Failed to load accent color from storage", e);
  }
  return "emerald";
};

const getInitialCompact = (): boolean => {
  try {
    return localStorage.getItem(COMPACT_STORAGE_KEY) === "true";
  } catch (e) {
    console.error("Failed to load compact mode from storage", e);
    return false;
  }
};

export const applyThemeToDom = (
  mode: ColorMode,
  color: AccentColor,
  compact: boolean,
) => {
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.setAttribute("data-mode", mode);
    root.setAttribute("data-theme", color);
    if (compact) {
      root.setAttribute("data-compact", "true");
    } else {
      root.removeAttribute("data-compact");
    }
  }
};

export const useThemeStore = create<ThemeState>((set) => {
  const initialMode = getInitialMode();
  const initialColor = getInitialColor();
  const initialCompact = getInitialCompact();

  applyThemeToDom(initialMode, initialColor, initialCompact);

  return {
    colorMode: initialMode,
    accentColor: initialColor,
    compactMode: initialCompact,
    setColorMode: (mode: ColorMode) => {
      try {
        localStorage.setItem(MODE_STORAGE_KEY, mode);
      } catch (e) {
        console.error(e);
      }
      set((state) => {
        applyThemeToDom(mode, state.accentColor, state.compactMode);
        return { colorMode: mode };
      });
    },
    toggleColorMode: () => {
      set((state) => {
        const nextMode: ColorMode =
          state.colorMode === "light" ? "dark" : "light";
        try {
          localStorage.setItem(MODE_STORAGE_KEY, nextMode);
        } catch (e) {
          console.error(e);
        }
        applyThemeToDom(nextMode, state.accentColor, state.compactMode);
        return { colorMode: nextMode };
      });
    },
    setAccentColor: (color: AccentColor) => {
      try {
        localStorage.setItem(COLOR_STORAGE_KEY, color);
      } catch (e) {
        console.error(e);
      }
      set((state) => {
        applyThemeToDom(state.colorMode, color, state.compactMode);
        return { accentColor: color };
      });
    },
    setCompactMode: (compact: boolean) => {
      try {
        localStorage.setItem(COMPACT_STORAGE_KEY, String(compact));
      } catch (e) {
        console.error(e);
      }
      set((state) => {
        applyThemeToDom(state.colorMode, state.accentColor, compact);
        return { compactMode: compact };
      });
    },
  };
});
