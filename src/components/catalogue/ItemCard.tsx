'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Chip,
  Stack,
  Box,
  useTheme,
} from '@mui/material';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import MovieFilterIcon from '@mui/icons-material/MovieFilter';
import MemoryIcon from '@mui/icons-material/Memory';
import AutoAwesomeMosaicIcon from '@mui/icons-material/AutoAwesomeMosaic';
import CollectionActionButtons from '@/components/common/CollectionActionButtons';
import CollectibleImage from '@/components/common/CollectibleImage';
import type { CategorySlug, CollectibleItem } from '@/types/collectibles';
import { CATEGORY_LABELS } from '@/utils/formatters';

interface ItemCardProps {
  item: CollectibleItem;
  relationBadge?: string;
}

const CATEGORY_VISUALS: Record<
  CategorySlug,
  { accent: string; Icon: typeof SportsEsportsIcon }
> = {
  'video-games': { accent: '#38bdf8', Icon: SportsEsportsIcon },
  'toys-figures': { accent: '#f59e0b', Icon: SmartToyIcon },
  'movies-tv': { accent: '#c084fc', Icon: MovieFilterIcon },
  'gaming-hardware': { accent: '#34d399', Icon: MemoryIcon },
  'other-collectibles': { accent: '#fb7185', Icon: AutoAwesomeMosaicIcon },
};

export default function ItemCard({ item, relationBadge }: ItemCardProps) {
  const theme = useTheme();
  const { accent, Icon } = CATEGORY_VISUALS[item.category];
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  const [tiltEnabled, setTiltEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setTiltEnabled(finePointer.matches && !reducedMotion.matches);
    update();
    finePointer.addEventListener('change', update);
    reducedMotion.addEventListener('change', update);
    return () => {
      finePointer.removeEventListener('change', update);
      reducedMotion.removeEventListener('change', update);
    };
  }, []);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!tiltEnabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 9,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const handleMouseLeave = () => {
    if (!tilt.active) return;
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <Box
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      sx={{ height: '100%', perspective: '900px' }}
    >
      <Card
        variant="outlined"
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
          transform: tilt.active
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-3px)`
            : 'rotateX(0deg) rotateY(0deg)',
          transition: tilt.active ? 'transform 0.08s ease-out' : 'transform 0.25s ease',
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            opacity: tilt.active ? 1 : 0,
            transition: 'opacity 0.25s ease',
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, ${theme.palette.primary.main}24 0%, transparent 60%)`,
          },
        }}
      >
        <Box
          sx={{
            px: 2,
            py: 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <Icon sx={{ color: accent, fontSize: 18 }} />
            <Typography variant="caption" sx={{ color: accent, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              {CATEGORY_LABELS[item.category]}
            </Typography>
          </Stack>
          <Chip
            label={item.releaseYear}
            size="small"
            sx={{ bgcolor: 'rgba(11, 15, 25, 0.65)', fontFamily: 'monospace', fontSize: '0.72rem', height: 22 }}
          />
        </Box>

        <CollectibleImage
          src={item.images[0]}
          fallbackSrc={item.images[1]}
          alt={item.name}
          aspectRatio={{ xs: '4 / 3', sm: '16 / 10', md: '4 / 3' }}
          fit="contain"
        />

        <CardContent sx={{ flexGrow: 1, pt: 2 }}>
          <Stack direction="row" spacing={0.75} sx={{ mb: 1.25, flexWrap: 'wrap', gap: 0.5 }}>
            <Chip label={item.subcategory} size="small" variant="outlined" />
            {relationBadge && <Chip label={relationBadge} size="small" color="secondary" />}
            <Chip
              label={item.isMockData ? 'Mock' : item.sourceInfo.sourceName}
              size="small"
              color={item.isMockData ? 'warning' : 'success'}
              variant="outlined"
              sx={{ fontSize: '0.68rem', height: 22 }}
            />
          </Stack>

          <Typography variant="h6" component="h2" gutterBottom sx={{ fontSize: '1.05rem', fontWeight: 700, lineHeight: 1.35 }}>
            {item.name}
          </Typography>

          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
            Region: {item.region}
          </Typography>

          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {item.description}
          </Typography>
        </CardContent>

        <CardActions sx={{ px: 2, pb: 2, pt: 0, justifyContent: 'space-between', gap: 1 }}>
          <Box
            component={Link}
            href={`/items/${item.slug}`}
            sx={{
              flexGrow: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              px: 1.5,
              py: 0.65,
              borderRadius: 1,
              border: '1px solid',
              borderColor: 'primary.main',
              color: 'primary.main',
              textDecoration: 'none',
              fontSize: '0.8125rem',
              fontWeight: 600,
              transition: 'background-color 0.15s ease',
              '&:hover': {
                bgcolor: 'action.hover',
              },
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: 2,
              },
            }}
          >
            Inspect &amp; Compare
          </Box>
          <CollectionActionButtons itemId={item.id} itemName={item.name} compact />
        </CardActions>
      </Card>
    </Box>
  );
}
