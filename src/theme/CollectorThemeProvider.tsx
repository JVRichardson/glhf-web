'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import {
  buildCollectorTheme,
  DEFAULT_THEME_ID,
  THEME_PRESETS,
  type CollectorThemeId,
} from '@/theme/theme';

interface CollectorThemeContextValue {
  themeId: CollectorThemeId;
  setThemeId: (id: CollectorThemeId) => void;
}

const CollectorThemeContext = createContext<CollectorThemeContextValue>({
  themeId: DEFAULT_THEME_ID,
  setThemeId: () => {},
});

const STORAGE_KEY = 'collector-ui-theme';

export function useCollectorTheme() {
  return useContext(CollectorThemeContext);
}

export default function CollectorThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<CollectorThemeId>(DEFAULT_THEME_ID);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as CollectorThemeId | null;
    if (saved && saved in THEME_PRESETS) {
      setThemeIdState(saved);
    }
  }, []);

  const setThemeId = (nextId: CollectorThemeId) => {
    setThemeIdState(nextId);
    window.localStorage.setItem(STORAGE_KEY, nextId);
  };

  const muiTheme = useMemo(() => buildCollectorTheme(themeId), [themeId]);

  return (
    <CollectorThemeContext.Provider value={{ themeId, setThemeId }}>
      <ThemeProvider theme={muiTheme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </CollectorThemeContext.Provider>
  );
}
