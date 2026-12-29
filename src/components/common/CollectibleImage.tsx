'use client';

import { useEffect, useState } from 'react';
import { Box, Chip, Typography, Stack, useTheme } from '@mui/material';
import AutoAwesomeMosaicIcon from '@mui/icons-material/AutoAwesomeMosaic';

type ResponsiveDimension =
  | number
  | string
  | Partial<Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number | string>>;

interface CollectibleImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  height?: ResponsiveDimension;
  aspectRatio?: ResponsiveDimension;
  fit?: 'contain' | 'cover';
  priority?: boolean;
  showMockBadge?: boolean;
}

export default function CollectibleImage({
  src,
  fallbackSrc,
  alt,
  height,
  aspectRatio = { xs: '4 / 3', sm: '16 / 10', md: '4 / 3' },
  fit = 'contain',
  priority = false,
  showMockBadge = true,
}: CollectibleImageProps) {
  const theme = useTheme();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const activeSrc = !imgError && src ? src : fallbackSrc || '';
  const isRasterImage =
    activeSrc.length > 0 &&
    !activeSrc.endsWith('.svg') &&
    !activeSrc.startsWith('data:image/svg');
  const isExternalUrl = /^https?:\/\//i.test(activeSrc);

  const badgeLabel = !isRasterImage
    ? 'FALLBACK ART'
    : isExternalUrl
      ? 'VERIFIED ART'
      : 'LOCAL MEDIA';

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        ...(height !== undefined
          ? { height }
          : { aspectRatio, minHeight: { xs: 160, sm: 180 } }),
        overflow: 'hidden',
        bgcolor: 'background.default',
        borderBottom: '1px solid',
        borderColor: 'divider',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isRasterImage ? (
        <>
          {fit === 'contain' && (
            <Box
              component="img"
              src={activeSrc}
              alt=""
              aria-hidden="true"
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
              sx={{
                position: 'absolute',
                inset: '-10%',
                width: '120%',
                height: '120%',
                objectFit: 'cover',
                filter: 'blur(22px) brightness(0.45) saturate(1.25)',
                transform: 'scale(1.08)',
                pointerEvents: 'none',
              }}
            />
          )}
          <Box
            component="img"
            src={activeSrc}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setImgError(true)}
            sx={{
              position: 'relative',
              zIndex: 1,
              width: '100%',
              height: '100%',
              objectFit: fit,
              objectPosition: 'center',
              p: fit === 'contain' ? { xs: 1, sm: 1.5 } : 0,
              display: 'block',
              transition: 'transform 0.25s ease',
            }}
          />
        </>
      ) : (
        <Box
          sx={{
            width: '100%',
            height: '100%',
            p: { xs: 2, sm: 2.5 },
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            background: `radial-gradient(circle at 85% 20%, ${theme.palette.primary.main}26 0%, transparent 55%), linear-gradient(135deg, ${theme.palette.background.paper} 0%, ${theme.palette.background.default} 100%)`,
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.75 }}>
            <AutoAwesomeMosaicIcon sx={{ color: 'primary.main', fontSize: 20 }} />
            <Typography
              variant="caption"
              sx={{
                color: 'primary.main',
                fontFamily: 'monospace',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
              }}
            >
              Archive Reference Card
            </Typography>
          </Stack>
          <Typography
            variant="subtitle1"
            sx={{
              fontWeight: 800,
              color: 'text.primary',
              lineHeight: 1.25,
              maxWidth: '92%',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {alt}
          </Typography>
        </Box>
      )}

      {showMockBadge && (
        <Chip
          label={badgeLabel}
          size="small"
          sx={{
            position: 'absolute',
            zIndex: 2,
            bottom: { xs: 6, sm: 8 },
            right: { xs: 6, sm: 8 },
            height: 20,
            fontSize: '0.62rem',
            fontFamily: 'monospace',
            bgcolor: 'rgba(11, 15, 25, 0.82)',
            backdropFilter: 'blur(6px)',
            color: isExternalUrl && isRasterImage ? 'primary.main' : 'text.secondary',
            border: '1px solid',
            borderColor:
              isExternalUrl && isRasterImage
                ? 'rgba(56, 189, 248, 0.35)'
                : 'rgba(148, 163, 184, 0.25)',
          }}
        />
      )}
    </Box>
  );
}
