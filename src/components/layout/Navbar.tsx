'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  Container,
  Chip,
  Stack,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import TokenIcon from '@mui/icons-material/Token';
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined';
import CheckIcon from '@mui/icons-material/Check';
import { useCollectorTheme } from '@/theme/CollectorThemeProvider';
import { DEFAULT_THEME_ID, THEME_PRESETS, type CollectorThemeId } from '@/theme/theme';

const NAV_LINKS = [
  { label: 'Discover', href: '/' },
  { label: 'AI Scout', href: '/scout' },
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Search', href: '/search' },
  { label: 'Franchises', href: '/franchises' },
  { label: 'Characters', href: '/characters' },
  { label: 'Manufacturers', href: '/manufacturers' },
  { label: 'Marketplace', href: '/marketplace' },
];

export default function Navbar() {
  const pathname = usePathname();
  const { themeId, setThemeId } = useCollectorTheme();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const activePreset = THEME_PRESETS[mounted ? themeId : DEFAULT_THEME_ID];

  const handleOpenMenu = (event: MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleSelectTheme = (id: CollectorThemeId) => {
    setThemeId(id);
    setAnchorEl(null);
  };

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: 'background.default',
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Container maxWidth="lg">
        <Toolbar disableGutters sx={{ gap: 1.5, flexWrap: 'wrap', py: 0.75 }}>
          <Stack
            direction="row"
            spacing={1}
            component={Link}
            href="/"
            sx={{ alignItems: 'center', color: 'text.primary', textDecoration: 'none', mr: 1 }}
          >
            <TokenIcon color="primary" />
            <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
              Collectibles<Box component="span" sx={{ color: 'primary.main' }}>DB</Box>
            </Typography>
          </Stack>

          <Box sx={{ display: 'flex', gap: 0.25, flexGrow: 1, flexWrap: 'wrap' }}>
            {NAV_LINKS.map((item) => {
              const isActive =
                mounted &&
                (pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href)));
              return (
                <Button
                  key={item.label}
                  component={Link}
                  href={item.href}
                  size="small"
                  sx={{
                    color: isActive ? 'primary.main' : 'text.secondary',
                    bgcolor: isActive ? 'action.selected' : 'transparent',
                    '&:hover': { color: 'text.primary', bgcolor: 'action.hover' },
                  }}
                >
                  {item.label}
                </Button>
              );
            })}
          </Box>

          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Chip
              label="Ctrl + K"
              size="small"
              variant="outlined"
              onClick={() =>
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
              }
              sx={{ fontFamily: 'monospace', fontSize: '0.7rem', cursor: 'pointer' }}
            />

            <Button
              size="small"
              variant="outlined"
              color="primary"
              startIcon={<PaletteOutlinedIcon />}
              onClick={handleOpenMenu}
            >
              Theme: {activePreset.label}
            </Button>

            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              slotProps={{
                paper: {
                  variant: 'outlined',
                  sx: { minWidth: 290, mt: 1 },
                },
              }}
            >
              {Object.values(THEME_PRESETS).map((preset) => (
                <MenuItem
                  key={preset.id}
                  selected={mounted && preset.id === themeId}
                  onClick={() => handleSelectTheme(preset.id)}
                >
                  <ListItemIcon>
                    <Stack direction="row" spacing={0.5}>
                      <Box
                        sx={{
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          bgcolor: preset.primary,
                          border: '1px solid rgba(255,255,255,0.3)',
                        }}
                      />
                      <Box
                        sx={{
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          bgcolor: preset.secondary,
                          border: '1px solid rgba(255,255,255,0.3)',
                        }}
                      />
                    </Stack>
                  </ListItemIcon>
                  <ListItemText
                    primary={preset.label}
                    secondary={preset.tagline}
                    slotProps={{
                      primary: { variant: 'body2', sx: { fontWeight: 700 } },
                      secondary: { variant: 'caption' },
                    }}
                  />
                  {mounted && preset.id === themeId && (
                    <CheckIcon fontSize="small" color="primary" sx={{ ml: 1 }} />
                  )}
                </MenuItem>
              ))}
            </Menu>

            <Chip
              label="AU · AUD"
              size="small"
              color="secondary"
              variant="outlined"
              sx={{ fontFamily: 'monospace', fontSize: '0.7rem' }}
            />
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  );
}
