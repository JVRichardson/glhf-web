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
  items: CollectibleItem[];
  franchises: Franchise[];
}

export default function CommandPalette({ items, franchises }: CommandPaletteProps) {
  const router = useRouter();
  const { setThemeId } = useCollectorTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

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

  const matchedItems = useMemo(() => {
    if (!q) return items.slice(0, 4);
    return items
      .filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.subcategory.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [items, q]);

  const matchedFranchises = useMemo(() => {
    if (!q) return franchises.slice(0, 3);
    return franchises.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 4);
  }, [franchises, q]);

  const matchedThemes = useMemo(() => {
    const all = Object.values(THEME_PRESETS);
    if (!q) return [];
    return all.filter(
      (t) => t.label.toLowerCase().includes(q) || t.tagline.toLowerCase().includes(q)
    );
  }, [q]);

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
                  <SearchIcon color="primary" />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <Chip label="ESC" size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: '0.68rem' }} />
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
            <Typography variant="caption" color="text.secondary" sx={{ px: 1.5, fontWeight: 700, textTransform: 'uppercase' }}>
              Quick Jump
            </Typography>
            <List dense disablePadding>
              <ListItemButton onClick={() => navigateTo('/dashboard')} sx={{ borderRadius: 1.5 }}>
                <ListItemIcon sx={{ minWidth: 34 }}>
                  <DashboardOutlinedIcon fontSize="small" color="primary" />
                </ListItemIcon>
                <ListItemText primary="Collector & Market Dashboard" secondary="Personal Vault, ROI & AU telemetry" />
              </ListItemButton>
              <ListItemButton onClick={() => navigateTo('/marketplace')} sx={{ borderRadius: 1.5 }}>
                <ListItemIcon sx={{ minWidth: 34 }}>
                  <StorefrontOutlinedIcon fontSize="small" color="secondary" />
                </ListItemIcon>
                <ListItemText primary="Australian Marketplace Comparison" secondary="Compare landed AUD prices & shipping" />
              </ListItemButton>
            </List>
          </Box>
        )}

        {/* Franchises */}
        {matchedFranchises.length > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ px: 1.5, fontWeight: 700, textTransform: 'uppercase' }}>
              Franchise Hubs
            </Typography>
            <List dense disablePadding>
              {matchedFranchises.map((f) => (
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
        {matchedItems.length > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ px: 1.5, fontWeight: 700, textTransform: 'uppercase' }}>
              Collectibles &amp; Hardware
            </Typography>
            <List dense disablePadding>
              {matchedItems.map((item) => (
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
            <Typography variant="caption" color="text.secondary" sx={{ px: 1.5, fontWeight: 700, textTransform: 'uppercase' }}>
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
                    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: preset.primary }} />
                    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: preset.secondary }} />
                  </Stack>
                </ListItemButton>
              ))}
            </List>
          </Box>
        )}

        {matchedItems.length === 0 && matchedFranchises.length === 0 && matchedThemes.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            No matching collectibles, franchises, or themes found.
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
}
