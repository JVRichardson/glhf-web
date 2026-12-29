'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  Box,
  Chip,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';

interface TrailerEmbedProps {
  youtubeKey: string;
  title?: string;
  itemName: string;
  fallbackBackdropUrl?: string;
}

const YOUTUBE_KEY_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Click-to-load privacy-enhanced YouTube trailer embed (`youtube-nocookie.com`).
 * Avoids loading YouTube's heavy iframe payload until the user explicitly clicks play,
 * and unmounts/stops the iframe immediately when navigating to another route
 * (even when Next.js 16 Cache Components keeps the previous route hidden in memory).
 */
export default function TrailerEmbed({
  youtubeKey,
  title,
  itemName,
  fallbackBackdropUrl,
}: TrailerEmbedProps) {
  const pathname = usePathname();
  const [playingOnPath, setPlayingOnPath] = useState<string | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const playing = playingOnPath !== null && playingOnPath === pathname;

  // Ensure iframe playback halts cleanly on unmount, React Activity hide, or pagehide.
  // Also resets to the preview thumbnail so navigating back never shows a blank iframe.
  useEffect(() => {
    if (!playing) return;
    const stopPlayback = () => {
      const el = iframeRef.current;
      if (el) {
        el.src = 'about:blank';
      }
      setPlayingOnPath(null);
    };

    window.addEventListener('pagehide', stopPlayback);
    return () => {
      window.removeEventListener('pagehide', stopPlayback);
      stopPlayback();
    };
  }, [playing]);

  const cleanKey = youtubeKey.trim();
  if (!YOUTUBE_KEY_RE.test(cleanKey)) {
    return null;
  }

  const trailerTitle = title?.trim() || `${itemName} — Official Trailer`;
  const watchUrl = `https://www.youtube.com/watch?v=${cleanKey}`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${cleanKey}?autoplay=1&rel=0`;
  const ytThumb = `https://i.ytimg.com/vi/${cleanKey}/hqdefault.jpg`;
  const previewSrc = !thumbFailed ? ytThumb : fallbackBackdropUrl;

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, mb: 4 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2 }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
            Trailer
          </Typography>
          <Chip
            label={trailerTitle}
            size="small"
            variant="outlined"
            sx={{ maxWidth: 340 }}
          />
        </Stack>

        <Box
          component="a"
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.5,
            fontSize: '0.8rem',
            color: 'primary.main',
            textDecoration: 'none',
            fontWeight: 600,
            '&:hover': { textDecoration: 'underline' },
          }}
        >
          Watch on YouTube
          <OpenInNewIcon sx={{ fontSize: 14 }} />
        </Box>
      </Stack>

      <Box
        sx={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          borderRadius: 1.5,
          overflow: 'hidden',
          bgcolor: 'background.default',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        {playing ? (
          <Box
            ref={iframeRef}
            component="iframe"
            src={embedUrl}
            title={trailerTitle}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              border: 0,
            }}
          />
        ) : (
          <Box
            component="button"
            type="button"
            onClick={() => setPlayingOnPath(pathname)}
            aria-label={`Play ${trailerTitle}`}
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              p: 0,
              border: 0,
              cursor: 'pointer',
              bgcolor: '#0b0f19',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              '&:hover .trailer-play-btn': {
                transform: 'scale(1.08)',
              },
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: -2,
              },
            }}
          >
            {previewSrc && (
              <Box
                component="img"
                src={previewSrc}
                alt={`${itemName} trailer preview`}
                onError={() => setThumbFailed(true)}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  filter: 'brightness(0.72)',
                }}
              />
            )}

            <Box
              className="trailer-play-btn"
              sx={{
                position: 'relative',
                zIndex: 2,
                width: { xs: 60, sm: 72 },
                height: { xs: 60, sm: 72 },
                borderRadius: '50%',
                bgcolor: 'rgba(11, 15, 25, 0.85)',
                border: '2px solid',
                borderColor: 'primary.main',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.65)',
                transition: 'transform 0.16s ease',
              }}
            >
              <PlayArrowRoundedIcon sx={{ fontSize: { xs: 36, sm: 44 }, color: 'primary.main' }} />
            </Box>
          </Box>
        )}
      </Box>
    </Paper>
  );
}
