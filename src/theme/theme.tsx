import React, { createContext, useContext, useEffect, useState } from 'react';
import { syncNativeSystemTheme } from '../platform/capacitor';

export type AppTheme = 'light' | 'dark';
export type HeroMetricMode = 'balance' | 'budget';

const THEME_STORAGE_KEY = 'hishabkhata_theme';
const HERO_METRIC_STORAGE_KEY = 'hishabkhata_hero_metric';
const HIDE_AMOUNTS_STORAGE_KEY = 'hishabkhata_hide_amounts';

interface ThemeContextValue {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  heroMetric: HeroMetricMode;
  setHeroMetric: (mode: HeroMetricMode) => void;
  hideAmounts: boolean;
  setHideAmounts: (hide: boolean) => void;
  toggleHideAmounts: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
  heroMetric: 'balance',
  setHeroMetric: () => {},
  hideAmounts: false,
  setHideAmounts: () => {},
  toggleHideAmounts: () => {},
});

function readStoredTheme(): AppTheme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function readStoredHeroMetric(): HeroMetricMode {
  try {
    const saved = localStorage.getItem(HERO_METRIC_STORAGE_KEY);
    if (saved === 'budget' || saved === 'balance') return saved;
  } catch {
    // ignore storage errors
  }
  return 'balance';
}

function readStoredHideAmounts(): boolean {
  try {
    return localStorage.getItem(HIDE_AMOUNTS_STORAGE_KEY) === 'true';
  } catch {
    // ignore storage errors
  }
  return false;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(readStoredTheme);
  const [heroMetric, setHeroMetricState] = useState<HeroMetricMode>(
    readStoredHeroMetric
  );
  const [hideAmounts, setHideAmountsState] = useState<boolean>(
    readStoredHideAmounts
  );

  const setTheme = (next: AppTheme) => {
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const setHeroMetric = (next: HeroMetricMode) => {
    setHeroMetricState(next);
    try {
      localStorage.setItem(HERO_METRIC_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const setHideAmounts = (next: boolean) => {
    setHideAmountsState(next);
    try {
      localStorage.setItem(HIDE_AMOUNTS_STORAGE_KEY, next ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  };

  const toggleHideAmounts = () => {
    setHideAmountsState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(HIDE_AMOUNTS_STORAGE_KEY, next ? 'true' : 'false');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const isDark = theme === 'dark';
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = theme;

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#0B0D12' : '#F4F6FA');
    }

    const appleStatusMeta = document.querySelector(
      'meta[name="apple-mobile-web-app-status-bar-style"]'
    );
    if (appleStatusMeta) {
      appleStatusMeta.setAttribute(
        'content',
        isDark ? 'black-translucent' : 'default'
      );
    }

    void syncNativeSystemTheme(theme);
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        heroMetric,
        setHeroMetric,
        hideAmounts,
        setHideAmounts,
        toggleHideAmounts,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
