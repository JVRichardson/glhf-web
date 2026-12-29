import { Suspense } from 'react';
import Link from 'next/link';
import {
  Container,
  Typography,
  Box,
  TextField,
  Button,
  Grid,
  MenuItem,
  Stack,
  Chip,
  Paper,
} from '@mui/material';
import SearchOffIcon from '@mui/icons-material/SearchOff';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { discoveryService } from '@/services/search/discoveryService';
import { getCachedFilterMetadata } from '@/lib/cache/catalogueCache';
import type { ItemSortOption, ItemSourceFilter } from '@/data/repositories/types';
import ItemCard from '@/components/catalogue/ItemCard';
import { CatalogueGridSkeleton } from '@/components/common/SkeletonLoaders';
import { CATEGORY_LABELS } from '@/utils/formatters';
import type { CategorySlug } from '@/types/collectibles';

const PAGE_SIZE = 12;

interface SearchPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    franchise?: string;
    manufacturer?: string;
    yearFrom?: string;
    yearTo?: string;
    source?: string;
    sort?: string;
    page?: string;
  }>;
}

const SORT_LABELS: Record<ItemSortOption, string> = {
  relevance: 'Best Match',
  name_asc: 'Name (A–Z)',
  year_desc: 'Release Year (Newest)',
  year_asc: 'Release Year (Oldest)',
  newest: 'Recently Added',
};

const SOURCE_LABELS: Record<ItemSourceFilter, string> = {
  all: 'All Sources',
  verified: 'Verified Live Only',
  mock: 'Mock Preview Only',
};

function parseOptionalYear(raw?: string): number | undefined {
  if (!raw) return undefined;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1900 || num > 2100) return undefined;
  return num;
}

function buildSearchHref(
  current: Record<string, string | undefined>,
  overrides: Record<string, string | undefined>
): string {
  const sp = new URLSearchParams();
  const merged = { ...current, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value && value !== 'all' && !(key === 'page' && value === '1')) {
      sp.set(key, value);
    }
  }
  const qs = sp.toString();
  return qs ? `/search?${qs}` : '/search';
}

async function SearchResultsContent({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = (params.q ?? '').trim();
  const category = (params.category as CategorySlug | 'all') || 'all';
  const franchiseId = params.franchise ?? '';
  const manufacturerId = params.manufacturer ?? '';
  const yearFrom = parseOptionalYear(params.yearFrom);
  const yearTo = parseOptionalYear(params.yearTo);
  const sourceFilter: ItemSourceFilter =
    params.source === 'verified' || params.source === 'mock' ? params.source : 'all';
  const sort: ItemSortOption =
    params.sort && params.sort in SORT_LABELS
      ? (params.sort as ItemSortOption)
      : query
        ? 'relevance'
        : 'name_asc';
  const requestedPage = Number(params.page);
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 ? requestedPage : 1;
  const offset = (page - 1) * PAGE_SIZE;

  const [{ items: results, total }, { franchises, manufacturers }] = await Promise.all([
    discoveryService.searchItemsPaginated({
      query: query || undefined,
      category,
      franchiseId: franchiseId || undefined,
      manufacturerId: manufacturerId || undefined,
      yearFrom,
      yearTo,
      sourceFilter,
      sort,
      limit: PAGE_SIZE,
      offset,
    }),
    getCachedFilterMetadata(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentParams: Record<string, string | undefined> = {
    q: query || undefined,
    category: category !== 'all' ? category : undefined,
    franchise: franchiseId || undefined,
    manufacturer: manufacturerId || undefined,
    yearFrom: yearFrom !== undefined ? String(yearFrom) : undefined,
    yearTo: yearTo !== undefined ? String(yearTo) : undefined,
    source: sourceFilter !== 'all' ? sourceFilter : undefined,
    sort: params.sort || undefined,
    page: page > 1 ? String(page) : undefined,
  };

  const franchiseName = franchises.find((f) => f.id === franchiseId)?.name;
  const manufacturerName = manufacturers.find((m) => m.id === manufacturerId)?.name;

  const activeChips: Array<{ key: string; label: string; clearHref: string }> = [];
  if (query) {
    activeChips.push({
      key: 'q',
      label: `Search: "${query}"`,
      clearHref: buildSearchHref(currentParams, { q: undefined, page: '1' }),
    });
  }
  if (category !== 'all') {
    activeChips.push({
      key: 'category',
      label: `Category: ${CATEGORY_LABELS[category] ?? category}`,
      clearHref: buildSearchHref(currentParams, { category: undefined, page: '1' }),
    });
  }
  if (franchiseId) {
    activeChips.push({
      key: 'franchise',
      label: `Franchise: ${franchiseName ?? franchiseId}`,
      clearHref: buildSearchHref(currentParams, { franchise: undefined, page: '1' }),
    });
  }
  if (manufacturerId) {
    activeChips.push({
      key: 'manufacturer',
      label: `Maker: ${manufacturerName ?? manufacturerId}`,
      clearHref: buildSearchHref(currentParams, { manufacturer: undefined, page: '1' }),
    });
  }
  if (yearFrom !== undefined) {
    activeChips.push({
      key: 'yearFrom',
      label: `From: ${yearFrom}`,
      clearHref: buildSearchHref(currentParams, { yearFrom: undefined, page: '1' }),
    });
  }
  if (yearTo !== undefined) {
    activeChips.push({
      key: 'yearTo',
      label: `To: ${yearTo}`,
      clearHref: buildSearchHref(currentParams, { yearTo: undefined, page: '1' }),
    });
  }
  if (sourceFilter !== 'all') {
    activeChips.push({
      key: 'source',
      label: SOURCE_LABELS[sourceFilter],
      clearHref: buildSearchHref(currentParams, { source: undefined, page: '1' }),
    });
  }

  const formKey = JSON.stringify({
    query,
    category,
    franchiseId,
    manufacturerId,
    yearFrom,
    yearTo,
    sourceFilter,
    sort,
  });

  return (
    <>
      <Box
        key={formKey}
        component="form"
        action="/search"
        method="GET"
        sx={{
          bgcolor: 'background.paper',
          p: { xs: 2, sm: 3 },
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          mb: 3,
        }}
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              name="q"
              label="Keyword, character, barcode, or SKU"
              defaultValue={query}
              fullWidth
              size="small"
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 4, md: 2.5 }}>
            <TextField select name="category" label="Category" defaultValue={category} fullWidth size="small">
              <MenuItem value="all">All Categories</MenuItem>
              {Object.entries(CATEGORY_LABELS).map(([slug, label]) => (
                <MenuItem key={slug} value={slug}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 4, md: 3 }}>
            <TextField select name="franchise" label="Franchise" defaultValue={franchiseId} fullWidth size="small">
              <MenuItem value="">All Franchises</MenuItem>
              {franchises.map((f) => (
                <MenuItem key={f.id} value={f.id}>
                  {f.name}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 4, md: 2.5 }}>
            <TextField
              select
              name="manufacturer"
              label="Manufacturer"
              defaultValue={manufacturerId}
              fullWidth
              size="small"
            >
              <MenuItem value="">All Manufacturers</MenuItem>
              {manufacturers.map((m) => (
                <MenuItem key={m.id} value={m.id}>
                  {m.name}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid size={{ xs: 6, sm: 3, md: 2 }}>
            <TextField
              name="yearFrom"
              label="Year From"
              type="number"
              defaultValue={yearFrom ?? ''}
              fullWidth
              size="small"
              slotProps={{ htmlInput: { min: 1900, max: 2100 } }}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 3, md: 2 }}>
            <TextField
              name="yearTo"
              label="Year To"
              type="number"
              defaultValue={yearTo ?? ''}
              fullWidth
              size="small"
              slotProps={{ htmlInput: { min: 1900, max: 2100 } }}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 3, md: 3 }}>
            <TextField select name="source" label="Data Source" defaultValue={sourceFilter} fullWidth size="small">
              {Object.entries(SOURCE_LABELS).map(([val, label]) => (
                <MenuItem key={val} value={val}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 3, md: 3 }}>
            <TextField select name="sort" label="Sort By" defaultValue={sort} fullWidth size="small">
              {Object.entries(SORT_LABELS).map(([val, label]) => (
                <MenuItem key={val} value={val}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid size={{ xs: 12, md: 2 }}>
            <Stack direction="row" spacing={1} sx={{ height: '100%' }}>
              <Button type="submit" variant="contained" fullWidth sx={{ height: 40 }}>
                Apply
              </Button>
            </Stack>
          </Grid>
        </Grid>

        {activeChips.length > 0 && (
          <Stack
            direction="row"
            spacing={0.75}
            sx={{ mt: 2, flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}
          >
            <Typography variant="caption" color="text.secondary">
              Active:
            </Typography>
            {activeChips.map((chip) => (
              <Link
                key={chip.key}
                href={chip.clearHref}
                style={{ textDecoration: 'none' }}
                aria-label={`Remove filter ${chip.label}`}
              >
                <Chip label={`${chip.label} ×`} size="small" color="primary" variant="outlined" />
              </Link>
            ))}
            <Link href="/search" style={{ textDecoration: 'none' }}>
              <Typography
                variant="caption"
                sx={{ color: 'secondary.main', fontWeight: 700, ml: 0.5, '&:hover': { textDecoration: 'underline' } }}
              >
                Clear all
              </Typography>
            </Link>
          </Stack>
        )}
      </Box>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2.5, gap: 1 }}
      >
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {total} {total === 1 ? 'collectible' : 'collectibles'} found
          {total > 0 && (
            <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
              · Page {page} of {totalPages}
            </Typography>
          )}
        </Typography>

        <Chip
          label={`Sorted: ${SORT_LABELS[sort]}`}
          size="small"
          variant="outlined"
          sx={{ fontFamily: 'monospace', fontSize: '0.72rem' }}
        />
      </Stack>

      {results.length === 0 ? (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 4, md: 6 },
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 1.5,
          }}
        >
          <SearchOffIcon color="disabled" sx={{ fontSize: 44 }} />
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            No matching collectibles in the archive
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 460 }}>
            Try broadening your keyword, clearing a year or source filter, or use AI Scout to pull
            verified records directly from IGDB, TMDB, or Wikidata.
          </Typography>
          <Stack direction="row" spacing={1.5} sx={{ mt: 1, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link
              href="/search"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '7px 20px',
                borderRadius: 6,
                border: '1px solid rgba(148, 163, 184, 0.35)',
                color: 'inherit',
                textDecoration: 'none',
                fontSize: '0.875rem',
                fontWeight: 600,
              }}
            >
              Reset All Filters
            </Link>
            <Link
              href="/scout"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 20px',
                borderRadius: 6,
                backgroundColor: '#38bdf8',
                color: '#0b0f19',
                textDecoration: 'none',
                fontSize: '0.875rem',
                fontWeight: 700,
              }}
            >
              <AutoAwesomeIcon fontSize="small" />
              Try AI Scout
            </Link>
          </Stack>
        </Paper>
      ) : (
        <>
          <Grid container spacing={3}>
            {results.map((item) => (
              <Grid key={item.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <ItemCard item={item} />
              </Grid>
            ))}
          </Grid>

          {totalPages > 1 && (
            <Stack
              direction="row"
              spacing={1.5}
              sx={{ mt: 4, justifyContent: 'center', alignItems: 'center' }}
            >
              {page > 1 ? (
                <Link
                  href={buildSearchHref(currentParams, { page: String(page - 1) })}
                  style={{
                    padding: '6px 16px',
                    borderRadius: 6,
                    border: '1px solid rgba(56, 189, 248, 0.5)',
                    color: '#38bdf8',
                    textDecoration: 'none',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                  }}
                >
                  ← Previous
                </Link>
              ) : (
                <Box
                  sx={{
                    px: 2,
                    py: 0.75,
                    borderRadius: 1,
                    border: '1px solid',
                    borderColor: 'divider',
                    color: 'text.disabled',
                    fontSize: '0.85rem',
                  }}
                >
                  ← Previous
                </Box>
              )}

              <Typography variant="body2" sx={{ fontFamily: 'monospace', px: 1 }}>
                Page {page} / {totalPages}
              </Typography>

              {page < totalPages ? (
                <Link
                  href={buildSearchHref(currentParams, { page: String(page + 1) })}
                  style={{
                    padding: '6px 16px',
                    borderRadius: 6,
                    border: '1px solid rgba(56, 189, 248, 0.5)',
                    color: '#38bdf8',
                    textDecoration: 'none',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                  }}
                >
                  Next →
                </Link>
              ) : (
                <Box
                  sx={{
                    px: 2,
                    py: 0.75,
                    borderRadius: 1,
                    border: '1px solid',
                    borderColor: 'divider',
                    color: 'text.disabled',
                    fontSize: '0.85rem',
                  }}
                >
                  Next →
                </Box>
              )}
            </Stack>
          )}
        </>
      )}
    </>
  );
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <Container maxWidth="lg">
      <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 700 }}>
        Universal Catalogue Search
      </Typography>

      <Suspense fallback={<CatalogueGridSkeleton count={6} />}>
        <SearchResultsContent searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
