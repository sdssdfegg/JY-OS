import { useCallback, useState } from 'react';

/** Only ordinary UI preferences are persisted — never credentials or sensitive data. */
const KEYS = {
  theme: 'jyos.ui.theme',
  navCollapsed: 'jyos.ui.navCollapsed',
  contextOpen: 'jyos.ui.contextOpen'
} as const;

export type Theme = 'light' | 'dark';

function read<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const v = localStorage.getItem(key);
    return allowed.includes(v as T) ? (v as T) : fallback;
  } catch { return fallback; }
}

function readBool(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch { return fallback; }
}

function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}

export function usePreferences() {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = read<Theme>(KEYS.theme, 'light', ['light', 'dark']);
    return saved;
  });
  const [navCollapsed, setNavCollapsedState] = useState(() => readBool(KEYS.navCollapsed, false));
  const [contextOpen, setContextOpenState] = useState(() => readBool(KEYS.contextOpen, true));

  const applyTheme = useCallback((t: Theme) => {
    document.documentElement.classList.toggle('dark', t === 'dark');
  }, []);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    write(KEYS.theme, t);
    applyTheme(t);
  }, [applyTheme]);

  const setNavCollapsed = useCallback((v: boolean) => {
    setNavCollapsedState(v);
    write(KEYS.navCollapsed, v ? '1' : '0');
  }, []);

  const setContextOpen = useCallback((v: boolean) => {
    setContextOpenState(v);
    write(KEYS.contextOpen, v ? '1' : '0');
  }, []);

  return { theme, setTheme, applyTheme, navCollapsed, setNavCollapsed, contextOpen, setContextOpen };
}
