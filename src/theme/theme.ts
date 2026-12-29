'use client';

import { createTheme, type Theme } from '@mui/material/styles';

export type CollectorThemeId =
  | 'matrix'
  | 'neon-genesis'
  | 'aliens'
  | 'predator'
  | 'dragon-ball'
  | 'quake'
  | 'doom'
  | 'star-wars';

export interface CollectorThemePreset {
  id: CollectorThemeId;
  label: string;
  tagline: string;
  bgDefault: string;
  bgPaper: string;
  primary: string;
  secondary: string;
  textPrimary: string;
  textSecondary: string;
}

export const THEME_PRESETS: Record<CollectorThemeId, CollectorThemePreset> = {
  matrix: {
    id: 'matrix',
    label: 'The Matrix',
    tagline: 'Phosphor green code rain on terminal obsidian',
    bgDefault: '#040a06',
    bgPaper: '#0a160e',
    primary: '#00ff41',
    secondary: '#38bdf8',
    textPrimary: '#e2fbe8',
    textSecondary: '#7fb38d',
  },
  'neon-genesis': {
    id: 'neon-genesis',
    label: 'Neon Genesis',
    tagline: 'EVA Unit-01 violet & bio-lime telemetry',
    bgDefault: '#0d091a',
    bgPaper: '#17102e',
    primary: '#a855f7',
    secondary: '#84cc16',
    textPrimary: '#f3e8ff',
    textSecondary: '#b59fd4',
  },
  aliens: {
    id: 'aliens',
    label: 'Aliens',
    tagline: 'USCSS Sulaco motion-tracker cyan & acid yellow',
    bgDefault: '#070f14',
    bgPaper: '#0e1d26',
    primary: '#22d3ee',
    secondary: '#eab308',
    textPrimary: '#ecfeff',
    textSecondary: '#86b6c2',
  },
  predator: {
    id: 'predator',
    label: 'Predator',
    tagline: 'Yautja thermal infrared crimson & jungle emerald',
    bgDefault: '#10080a',
    bgPaper: '#1c0f13',
    primary: '#f43f5e',
    secondary: '#10b981',
    textPrimary: '#ffe4e6',
    textSecondary: '#c48f98',
  },
  'dragon-ball': {
    id: 'dragon-ball',
    label: 'Dragon Ball',
    tagline: 'Turtle Hermit gi orange & Super Saiyan aura gold',
    bgDefault: '#120d08',
    bgPaper: '#1f160e',
    primary: '#f97316',
    secondary: '#facc15',
    textPrimary: '#fff7ed',
    textSecondary: '#cbb39b',
  },
  quake: {
    id: 'quake',
    label: 'Quake',
    tagline: 'Stroggos & gothic bronze rust with slipgate amber',
    bgDefault: '#110c09',
    bgPaper: '#1f1611',
    primary: '#d97706',
    secondary: '#a16207',
    textPrimary: '#fef3c7',
    textSecondary: '#b89f82',
  },
  doom: {
    id: 'doom',
    label: 'DOOM',
    tagline: 'UAC Mars hellfire red & Praetor armor olive-gold',
    bgDefault: '#120707',
    bgPaper: '#1f0d0d',
    primary: '#ef4444',
    secondary: '#eab308',
    textPrimary: '#fee2e2',
    textSecondary: '#c78d8d',
  },
  'star-wars': {
    id: 'star-wars',
    label: 'Star Wars',
    tagline: 'Hyperspace blue & rebel gold on deep space',
    bgDefault: '#090d16',
    bgPaper: '#111827',
    primary: '#38bdf8',
    secondary: '#fbbf24',
    textPrimary: '#f8fafc',
    textSecondary: '#94a3b8',
  },
};

export const DEFAULT_THEME_ID: CollectorThemeId = 'star-wars';

export function buildCollectorTheme(themeId: CollectorThemeId): Theme {
  const preset = THEME_PRESETS[themeId] ?? THEME_PRESETS[DEFAULT_THEME_ID];

  return createTheme({
    palette: {
      mode: 'dark',
      primary: {
        main: preset.primary,
        contrastText: preset.bgDefault,
      },
      secondary: {
        main: preset.secondary,
        contrastText: preset.bgDefault,
      },
      background: {
        default: preset.bgDefault,
        paper: preset.bgPaper,
      },
      divider: 'rgba(148, 163, 184, 0.18)',
      text: {
        primary: preset.textPrimary,
        secondary: preset.textSecondary,
      },
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      h1: { letterSpacing: '-0.02em' },
      h2: { letterSpacing: '-0.015em' },
      h3: { letterSpacing: '-0.015em' },
      h4: { letterSpacing: '-0.01em' },
    },
    components: {
      MuiPaper: {
        styleOverrides: {
          outlined: {
            backgroundImage: 'none',
            borderColor: 'rgba(148, 163, 184, 0.18)',
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderColor: 'rgba(148, 163, 184, 0.18)',
            transition: 'transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease',
            '&:hover': {
              transform: 'translateY(-3px)',
              borderColor: preset.primary,
              boxShadow: '0 10px 28px -8px rgba(0, 0, 0, 0.8)',
            },
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            borderRadius: 8,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          head: {
            backgroundColor: preset.bgDefault,
            fontWeight: 700,
            color: preset.textPrimary,
            borderBottom: '1px solid rgba(148, 163, 184, 0.22)',
          },
        },
      },
    },
  });
}
