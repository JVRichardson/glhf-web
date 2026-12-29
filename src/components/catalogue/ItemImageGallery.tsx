'use client';

import { useMemo, useState, useEffect } from 'react';
import {
  Box,
  Chip,
  Dialog,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import CollectibleImage from '@/components/common/CollectibleImage';
import type { ItemImageMedia, ItemVariantSummary } from '@/types/collectibles';

interface ItemImageGalleryProps {
  images: string[];
  imageMedia?: ItemImageMedia[];
  variants?: ItemVariantSummary[];
  alt: string;
}

function getShortVariantLabel(variant: ItemVariantSummary): string {
  if (variant.edition && variant.region) {
    return `${variant.edition} · ${variant.region}`;
  }
  return variant.variantName.length > 26
    ? `${variant.variantName.slice(0, 24)}…`
    : variant.variantName;
}

export default function ItemImageGallery({
  images,
  imageMedia,
  variants,
  alt,
}: ItemImageGalleryProps) {
  const allMedia = useMemo<ItemImageMedia[]>(() => {
    const source =
      imageMedia && imageMedia.length > 0
        ? imageMedia
        : images.map((url, idx) => ({ url, isPrimary: idx === 0 }));

    const seen = new Set<string>();
    const deduped: ItemImageMedia[] = [];
    for (const entry of source) {
      const clean = entry.url.trim();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      deduped.push({ ...entry, url: clean });
    }
    return deduped;
  }, [images, imageMedia]);

  const variantById = useMemo(
    () => new Map((variants ?? []).map((v) => [v.id, v])),
    [variants]
  );

  // Only show variant switcher chips when at least one image is bound to a specific variant
  const variantsWithArt = useMemo(() => {
    const artVariantIds = new Set(
      allMedia.map((m) => m.variantId).filter((id): id is string => Boolean(id))
    );
    if (artVariantIds.size === 0) return [];
    return (variants ?? []).filter((v) => artVariantIds.has(v.id) || !v.isDefault);
  }, [allMedia, variants]);

  const [selectedVariantId, setSelectedVariantId] = useState<string>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const visibleMedia = useMemo(() => {
    if (selectedVariantId === 'all') return allMedia;
    const exactMatches = allMedia.filter((m) => m.variantId === selectedVariantId);
    if (exactMatches.length > 0) return exactMatches;
    // Honest fallback: show unlinked shared artwork rather than another platform's box art
    const shared = allMedia.filter((m) => !m.variantId);
    return shared.length > 0 ? shared : allMedia;
  }, [allMedia, selectedVariantId]);

  const isShowingSharedFallback = useMemo(() => {
    if (selectedVariantId === 'all') return false;
    return !allMedia.some((m) => m.variantId === selectedVariantId);
  }, [allMedia, selectedVariantId]);

  const safeIndex = activeIndex < visibleMedia.length ? activeIndex : 0;
  const activeEntry = visibleMedia[safeIndex];
  const activeSrc = activeEntry?.url;
  const fallbackSrc = visibleMedia[safeIndex === 0 ? 1 : 0]?.url;
  const hasMultiple = visibleMedia.length > 1;

  const activeVariant = activeEntry?.variantId
    ? variantById.get(activeEntry.variantId)
    : undefined;
  const contextLabel = activeVariant
    ? getShortVariantLabel(activeVariant)
    : isShowingSharedFallback
      ? 'SHARED ART'
      : undefined;

  useEffect(() => {
    if (!lightboxOpen || !hasMultiple) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % visibleMedia.length);
      } else if (event.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + visibleMedia.length) % visibleMedia.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, hasMultiple, visibleMedia.length]);

  const handleSelectVariant = (variantId: string) => {
    setSelectedVariantId(variantId);
    setActiveIndex(0);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: 'background.default',
      }}
    >
      <Box
        role="button"
        tabIndex={activeSrc ? 0 : -1}
        aria-label={`Expand artwork for ${alt}`}
        onClick={() => {
          if (activeSrc) setLightboxOpen(true);
        }}
        onKeyDown={(e) => {
          if (activeSrc && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setLightboxOpen(true);
          }
        }}
        sx={{
          position: 'relative',
          flexGrow: 1,
          cursor: activeSrc ? 'zoom-in' : 'default',
          '&:hover .gallery-zoom-hint': { opacity: 1 },
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
        }}
      >
        <CollectibleImage
          src={activeSrc}
          fallbackSrc={fallbackSrc}
          alt={activeEntry?.altText ?? alt}
          aspectRatio={{ xs: '4 / 3', sm: '3 / 4' }}
          height={hasMultiple || variantsWithArt.length > 0 ? undefined : { sm: '100%' }}
          fit="contain"
          priority
        />

        {contextLabel && (
          <Chip
            label={contextLabel}
            size="small"
            color={activeVariant ? 'secondary' : 'default'}
            sx={{
              position: 'absolute',
              top: 10,
              left: 10,
              zIndex: 3,
              height: 22,
              fontFamily: 'monospace',
              fontSize: '0.66rem',
              bgcolor: 'rgba(11, 15, 25, 0.85)',
              backdropFilter: 'blur(6px)',
              border: '1px solid',
              borderColor: activeVariant ? 'secondary.main' : 'divider',
            }}
          />
        )}

        {activeSrc && (
          <Box
            className="gallery-zoom-hint"
            sx={{
              position: 'absolute',
              top: 10,
              right: 10,
              zIndex: 3,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              px: 1,
              py: 0.4,
              borderRadius: 1,
              bgcolor: 'rgba(11, 15, 25, 0.78)',
              border: '1px solid',
              borderColor: 'divider',
              opacity: 0.72,
              transition: 'opacity 0.15s ease',
            }}
          >
            <ZoomInIcon sx={{ fontSize: 15, color: 'primary.main' }} />
            <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.65rem' }}>
              VIEW
            </Typography>
          </Box>
        )}
      </Box>

      {variantsWithArt.length > 0 && (
        <Box
          sx={{
            px: 1.25,
            py: 1,
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', mb: 0.6, fontFamily: 'monospace', fontSize: '0.64rem' }}
          >
            PLATFORM / VARIANT ARTWORK
          </Typography>
          <Stack direction="row" spacing={0.6} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
            <Chip
              label="All"
              size="small"
              clickable
              color={selectedVariantId === 'all' ? 'primary' : 'default'}
              variant={selectedVariantId === 'all' ? 'filled' : 'outlined'}
              onClick={() => handleSelectVariant('all')}
              sx={{ height: 22, fontSize: '0.68rem' }}
            />
            {variantsWithArt.map((variant) => {
              const hasOwnArt = allMedia.some((m) => m.variantId === variant.id);
              const isSelected = selectedVariantId === variant.id;
              return (
                <Chip
                  key={variant.id}
                  label={
                    hasOwnArt
                      ? getShortVariantLabel(variant)
                      : `${getShortVariantLabel(variant)} (shared)`
                  }
                  size="small"
                  clickable
                  color={isSelected ? 'secondary' : 'default'}
                  variant={isSelected ? 'filled' : 'outlined'}
                  onClick={() => handleSelectVariant(variant.id)}
                  sx={{ height: 22, fontSize: '0.68rem' }}
                />
              );
            })}
          </Stack>
        </Box>
      )}

      {hasMultiple && (
        <Stack
          direction="row"
          spacing={1}
          sx={{
            p: 1.25,
            borderTop: '1px solid',
            borderColor: 'divider',
            overflowX: 'auto',
            bgcolor: 'background.paper',
          }}
        >
          {visibleMedia.map((media, idx) => {
            const isActive = idx === safeIndex;
            const thumbVariant = media.variantId ? variantById.get(media.variantId) : undefined;
            return (
              <Box
                key={`${media.url}-${idx}`}
                component="button"
                type="button"
                aria-label={
                  thumbVariant
                    ? `Show ${getShortVariantLabel(thumbVariant)} artwork`
                    : `Show image ${idx + 1} of ${visibleMedia.length}`
                }
                aria-pressed={isActive}
                onClick={() => setActiveIndex(idx)}
                sx={{
                  p: 0,
                  width: 58,
                  height: 44,
                  flexShrink: 0,
                  borderRadius: 1,
                  overflow: 'hidden',
                  border: '2px solid',
                  borderColor: isActive ? 'primary.main' : 'divider',
                  bgcolor: 'background.default',
                  cursor: 'pointer',
                  opacity: isActive ? 1 : 0.65,
                  transition: 'opacity 0.15s ease, border-color 0.15s ease',
                  '&:hover': { opacity: 1 },
                }}
              >
                <Box
                  component="img"
                  src={media.url}
                  alt={media.altText ?? `${alt} thumbnail ${idx + 1}`}
                  sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </Box>
            );
          })}
        </Stack>
      )}

      <Dialog
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        maxWidth="lg"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              bgcolor: 'rgba(11, 15, 25, 0.96)',
              border: '1px solid',
              borderColor: 'divider',
              position: 'relative',
              overflow: 'hidden',
            },
          },
        }}
      >
        <Stack
          direction="row"
          sx={{
            justifyContent: 'space-between',
            alignItems: 'center',
            px: 2,
            py: 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
            {alt}
            {activeVariant ? ` — ${getShortVariantLabel(activeVariant)}` : ''}
            {hasMultiple && ` (${safeIndex + 1} / ${visibleMedia.length})`}
          </Typography>
          <IconButton
            aria-label="Close image viewer"
            onClick={() => setLightboxOpen(false)}
            size="small"
          >
            <CloseIcon />
          </IconButton>
        </Stack>

        <Box
          sx={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: { xs: 280, sm: 460 },
            maxHeight: '78vh',
            p: 2,
          }}
        >
          {hasMultiple && (
            <IconButton
              aria-label="Previous image"
              onClick={() =>
                setActiveIndex((prev) => (prev - 1 + visibleMedia.length) % visibleMedia.length)
              }
              sx={{
                position: 'absolute',
                left: 12,
                bgcolor: 'rgba(11, 15, 25, 0.72)',
                '&:hover': { bgcolor: 'rgba(11, 15, 25, 0.92)' },
              }}
            >
              <ChevronLeftIcon />
            </IconButton>
          )}

          <Box
            component="img"
            src={activeSrc}
            alt={activeEntry?.altText ?? alt}
            sx={{
              maxWidth: '100%',
              maxHeight: '74vh',
              objectFit: 'contain',
              borderRadius: 1,
            }}
          />

          {hasMultiple && (
            <IconButton
              aria-label="Next image"
              onClick={() => setActiveIndex((prev) => (prev + 1) % visibleMedia.length)}
              sx={{
                position: 'absolute',
                right: 12,
                bgcolor: 'rgba(11, 15, 25, 0.72)',
                '&:hover': { bgcolor: 'rgba(11, 15, 25, 0.92)' },
              }}
            >
              <ChevronRightIcon />
            </IconButton>
          )}
        </Box>
      </Dialog>
    </Box>
  );
}
