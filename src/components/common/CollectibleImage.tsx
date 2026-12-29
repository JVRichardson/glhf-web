'use client';

import { useEffect, useState } from 'react';
import { Box, Chip, Typography, Stack, useTheme } from '@mui/material';
import AutoAwesomeMosaicIcon from '@mui/icons-material/AutoAwesomeMosaic';

interface CollectibleImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  height?: number | string;
  showMockBadge?: boolean;
}

export default function CollectibleImage({
  src,
  fallbackSrc,
  alt,
  height = 175,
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

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height,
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
        <Box
          component="img"
          src={activeSrc}
          alt={alt}
          onError={() => setImgError(true)}
          sx={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : (
        <Box
          sx={{
            width: '100%',
            height: '100%',
            p: 2.5,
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
              maxWidth: '90%',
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
          label={isRasterImage ? 'LOCAL MEDIA' : 'FALLBACK ART'}
          size="small"
          sx={{
            position: 'absolute',
            bottom: 8,
            right: 8,
            height: 20,
            fontSize: '0.62rem',
            fontFamily: 'monospace',
            bgcolor: 'rgba(11, 15, 25, 0.78)',
            color: 'text.secondary',
            border: '1px solid rgba(148, 163, 184, 0.25)',
          }}
        />
      )}
    </Box>
  );
}
