'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  TextField,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Chip,
  Stack,
  Box,
  InputAdornment,
  Divider,
  CircularProgress,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import { useCollectorTheme } from '@/theme/CollectorThemeProvider';
import { THEME_PRESETS, type CollectorThemeId } from '@/theme/theme';
import type { CollectibleItem, Franchise } from '@/types/collectibles';
import { CATEGORY_LABELS } from '@/utils/formatters';

interface CommandPaletteProps {
  initialItems?: CollectibleItem[];
  initialFranchises?: Franchise[];
}

interface SearchApiResponse {
  data?: CollectibleItem[];
  matches?: {
    franchises?: Franchise[];
  };
}

interface FranchisesApiResponse {
  data?: Array<{ franchise: Franchise; itemCount: number }>;
}

export default function CommandPalette({
  initialItems = [],
  initialFranchises = [],
}: CommandPaletteProps) {
  const router = useRouter();
  const { setThemeId } = useCollectorTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [defaultItems, setDefaultItems] = useState<CollectibleItem[]>(initialItems);
  const [defaultFranchises, setDefaultFranchises] = useState<Franchise[]>(initialFranchises);
  const [searchItems, setSearchItems] = useState<CollectibleItem[]>(initialItems.slice(0, 4));
  const [searchFranchises, setSearchFranchises] = useState<Franchise[]>(
    initialFranchises.slice(0, 3)
  );
  const [defaultsLoaded, setDefaultsLoaded] = useState(
    initialItems.length > 0 && initialFranchises.length > 0
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!open || defaultsLoaded) return;

    const controller = new AbortController();
    Promise.all([
      fetch('/api/v1/search?page=1&pageSize=4', { signal: controller.signal }).then((r) =>
        r.ok ? (r.json() as Promise<SearchApiResponse>) : { data: [] }
      ),
      fetch('/api/v1/franchises', { signal: controller.signal }).then((r) =>
        r.ok ? (r.json() as Promise<FranchisesApiResponse>) : { data: [] }
      ),
    ])
      .then(([itemsJson, franchisesJson]) => {
        const loadedItems = itemsJson.data ?? [];
        const loadedFranchises = (franchisesJson.data ?? []).map((entry) => entry.franchise).slice(0, 3);
        setDefaultItems(loadedItems);
        setDefaultFranchises(loadedFranchises);
        setSearchItems(loadedItems);
        setSearchFranchises(loadedFranchises);
        setDefaultsLoaded(true);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setDefaultsLoaded(true);
        }
      });

    return () => controller.abort();
  }, [open, defaultsLoaded]);

  useEffect(() => {
    if (!open) return;

    const trimmed = query.trim();
    if (!trimmed) {
      setSearchItems(defaultItems.slice(0, 4));
      setSearchFranchises(defaultFranchises.slice(0, 3));
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = setTimeout(() => {
      fetch(`/api/v1/search?q=${encodeURIComponent(trimmed)}&page=1&pageSize=5`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? (res.json() as Promise<SearchApiResponse>) : { data: [] }))
        .then((json) => {
          setSearchItems(json.data ?? []);
          setSearchFranchises(json.matches?.franchises?.slice(0, 4) ?? []);
          setLoading(false);
        })
        .catch((err) => {
          if ((err as { name?: string })?.name !== 'AbortError') {
            setLoading(false);
          }
        });
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, defaultItems, defaultFranchises]);

  const handleClose = () => {
    setOpen(false);
    setQuery('');
  };

  const navigateTo = (href: string) => {
    handleClose();
    router.push(href);
  };

  const switchTheme = (id: CollectorThemeId) => {
    setThemeId(id);
    handleClose();
  };

  const q = query.trim().toLowerCase();

  const matchedThemes = useMemo(() => {
    const all = Object.values(THEME_PRESETS);
    if (!q) return [];
    return all.filter(
      (t) => t.label.toLowerCase().includes(q) || t.tagline.toLowerCase().includes(q)
    );
  }, [q]);

  const showEmpty =
    !loading &&
    searchItems.length === 0 &&
    searchFranchises.length === 0 &&
    matchedThemes.length === 0;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          variant: 'outlined',
          sx: {
            bgcolor: 'background.paper',
            backdropFilter: 'blur(16px)',
            borderColor: 'primary.main',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.85)',
            mt: -8,
          },
        },
      }}
    >
      <Box sx={{ p: 2, pb: 1.5 }}>
        <TextField
          autoFocus
          fullWidth
          size="small"
          placeholder="Type a collectible, franchise, or theme name (e.g. Matrix, CPS-2, AvP)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  {loading ? (
                    <CircularProgress size={18} color="primary" />
                  ) : (
                    <SearchIcon color="primary" />
                  )}
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <Chip
                    label="ESC"
                    size="small"
                    variant="outlined"
                    sx={{ fontFamily: 'monospace', fontSize: '0.68rem' }}
                  />
                </InputAdornment>
              ),
            },
          }}
        />
      </Box>

      <Divider />

      <DialogContent sx={{ p: 1.5, maxHeight: 420 }}>
        {/* Quick Navigation */}
        {!q && (
          <Box sx={{ mb: 1.5 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ px: 1.5, fontWeight: 700, textTransform: 'uppercase' }}
            >
              Quick Jump
            </Typography>
            <List dense disablePadding>
              <ListItemButton onClick={() => navigateTo('/dashboard')} sx={{ borderRadius: 1.5 }}>
                <ListItemIcon sx={{ minWidth: 34 }}>
                  <DashboardOutlinedIcon fontSize="small" color="primary" />
                </ListItemIcon>
                <ListItemText
                  primary="Collector & Market Dashboard"
                  secondary="Personal Vault, ROI & AU telemetry"
                />
              </ListItemButton>
              <ListItemButton onClick={() => navigateTo('/marketplace')} sx={{ borderRadius: 1.5 }}>
                <ListItemIcon sx={{ minWidth: 34 }}>
                  <StorefrontOutlinedIcon fontSize="small" color="secondary" />
                </ListItemIcon>
                <ListItemText
                  primary="Australian Marketplace Comparison"
                  secondary="Compare landed AUD prices & shipping"
                />
              </ListItemButton>
            </List>
          </Box>
        )}

        {/* Franchises */}
        {searchFranchises.length > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ px: 1.5, fontWeight: 700, textTransform: 'uppercase' }}
            >
              Franchise Hubs
            </Typography>
            <List dense disablePadding>
              {searchFranchises.map((f) => (
                <ListItemButton
                  key={f.id}
                  onClick={() => navigateTo(`/franchises/${f.slug}`)}
                  sx={{ borderRadius: 1.5 }}
                >
                  <ListItemIcon sx={{ minWidth: 34 }}>
                    <AutoAwesomeIcon fontSize="small" color="secondary" />
                  </ListItemIcon>
                  <ListItemText primary={f.name} secondary="Cross-category universe hub" />
                  <Chip label="Hub" size="small" variant="outlined" />
                </ListItemButton>
              ))}
            </List>
          </Box>
        )}

        {/* Collectibles */}
        {searchItems.length > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ px: 1.5, fontWeight: 700, textTransform: 'uppercase' }}
            >
              Collectibles &amp; Hardware
            </Typography>
            <List dense disablePadding>
              {searchItems.map((item) => (
                <ListItemButton
                  key={item.id}
                  onClick={() => navigateTo(`/items/${item.slug}`)}
                  sx={{ borderRadius: 1.5 }}
                >
                  <ListItemIcon sx={{ minWidth: 34 }}>
                    <SportsEsportsIcon fontSize="small" color="primary" />
                  </ListItemIcon>
                  <ListItemText
                    primary={item.name}
                    secondary={`${CATEGORY_LABELS[item.category]} · ${item.releaseYear}`}
                  />
                </ListItemButton>
              ))}
            </List>
          </Box>
        )}

        {/* Live Theme Switcher Matches */}
        {matchedThemes.length > 0 && (
          <Box>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ px: 1.5, fontWeight: 700, textTransform: 'uppercase' }}
            >
              Switch Interface Theme
            </Typography>
            <List dense disablePadding>
              {matchedThemes.map((preset) => (
                <ListItemButton
                  key={preset.id}
                  onClick={() => switchTheme(preset.id)}
                  sx={{ borderRadius: 1.5 }}
                >
                  <ListItemIcon sx={{ minWidth: 34 }}>
                    <PaletteOutlinedIcon fontSize="small" sx={{ color: preset.primary }} />
                  </ListItemIcon>
                  <ListItemText primary={`Theme: ${preset.label}`} secondary={preset.tagline} />
                  <Stack direction="row" spacing={0.5}>
                    <Box
                      sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: preset.primary }}
                    />
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        bgcolor: preset.secondary,
                      }}
                    />
                  </Stack>
                </ListItemButton>
              ))}
            </List>
          </Box>
        )}

        {showEmpty && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            No matching collectibles, franchises, or themes found.
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
}
