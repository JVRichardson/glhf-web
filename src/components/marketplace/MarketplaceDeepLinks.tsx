'use client';

import { useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Grid,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import TravelExploreIcon from '@mui/icons-material/TravelExplore';
import {
  buildCandidateQueries,
  buildMarketplaceDeepLinks,
  type DeepLinkKind,
} from '@/lib/marketplace/deepLinks';
import type { CategorySlug } from '@/types/collectibles';

interface MarketplaceDeepLinksProps {
  itemName: string;
  category: CategorySlug;
  releaseYear?: number;
  alternativeNames?: string[];
  skuOrBarcode?: string | null;
}

const KIND_META: Record<
  DeepLinkKind,
  { badge: string; color: 'success' | 'primary' | 'warning' | 'secondary' }
> = {
  sold_comps: { badge: 'SOLD COMPS', color: 'success' },
  active_listings: { badge: 'RETAIL ASK', color: 'primary' },
  local_classifieds: { badge: 'LOCAL AU', color: 'warning' },
  import: { badge: 'JP IMPORT', color: 'secondary' },
};

export default function MarketplaceDeepLinks({
  itemName,
  category,
  releaseYear,
  alternativeNames,
  skuOrBarcode,
}: MarketplaceDeepLinksProps) {
  const candidateQueries = useMemo(
    () => buildCandidateQueries({ name: itemName, alternativeNames, skuOrBarcode }),
    [itemName, alternativeNames, skuOrBarcode]
  );

  const [selectedQuery, setSelectedQuery] = useState<string>(candidateQueries[0] ?? itemName);
  const activeQuery = candidateQueries.includes(selectedQuery)
    ? selectedQuery
    : (candidateQueries[0] ?? itemName);

  const links = useMemo(
    () =>
      buildMarketplaceDeepLinks({
        name: itemName,
        category,
        releaseYear,
        queryOverride: activeQuery,
      }),
    [itemName, category, releaseYear, activeQuery]
  );

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, mb: 5 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 1.5 }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <TravelExploreIcon color="primary" fontSize="small" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Check External Marketplaces &amp; Sold Comps
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          Direct search links · not ingested or counted as confirmed sales
        </Typography>
      </Stack>

      {candidateQueries.length > 1 && (
        <Stack
          direction="row"
          spacing={0.75}
          sx={{ mb: 2, flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}
        >
          <Typography variant="caption" color="text.secondary">
            Search term:
          </Typography>
          {candidateQueries.map((term) => (
            <Chip
              key={term}
              label={term}
              size="small"
              clickable
              color={activeQuery === term ? 'primary' : 'default'}
              variant={activeQuery === term ? 'filled' : 'outlined'}
              onClick={() => setSelectedQuery(term)}
              sx={{ fontFamily: term === skuOrBarcode ? 'monospace' : undefined, fontSize: '0.72rem' }}
            />
          ))}
        </Stack>
      )}

      <Grid container spacing={1.5}>
        {links.map((link) => {
          const meta = KIND_META[link.kind];
          return (
            <Grid key={link.id} size={{ xs: 12, sm: 6, md: 4 }}>
              <Box
                component="a"
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  height: '100%',
                  p: 1.5,
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'rgba(148, 163, 184, 0.04)',
                  textDecoration: 'none',
                  color: 'text.primary',
                  transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  '&:hover': {
                    borderColor: 'primary.main',
                    bgcolor: 'action.hover',
                  },
                  '&:focus-visible': {
                    outline: '2px solid',
                    outlineColor: 'primary.main',
                    outlineOffset: 2,
                  },
                }}
              >
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}
                >
                  <Chip
                    label={meta.badge}
                    size="small"
                    color={meta.color}
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.62rem', fontFamily: 'monospace' }}
                  />
                  <OpenInNewIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                </Stack>

                <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.25 }}>
                  {link.label}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {link.note}
                </Typography>
              </Box>
            </Grid>
          );
        })}
      </Grid>
    </Paper>
  );
}
