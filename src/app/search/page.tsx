import { Suspense } from 'react';
import {
  Container,
  Typography,
  Box,
  TextField,
  Button,
  Grid,
  MenuItem,
  Stack,
} from '@mui/material';
import { discoveryService } from '@/services/search/discoveryService';
import ItemCard from '@/components/catalogue/ItemCard';
import { CatalogueGridSkeleton } from '@/components/common/SkeletonLoaders';
import { CATEGORY_LABELS } from '@/utils/formatters';
import type { CategorySlug } from '@/types/collectibles';

interface SearchPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    franchise?: string;
    manufacturer?: string;
  }>;
}

async function SearchResultsContent({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = params.q ?? '';
  const category = (params.category as CategorySlug | 'all') || 'all';
  const franchiseId = params.franchise ?? '';
  const manufacturerId = params.manufacturer ?? '';

  const [results, { franchises, manufacturers }] = await Promise.all([
    discoveryService.searchItems({
      query,
      category,
      franchiseId: franchiseId || undefined,
      manufacturerId: manufacturerId || undefined,
    }),
    discoveryService.getFilterMetadata(),
  ]);

  return (
    <>
      <Box
        component="form"
        action="/search"
        method="GET"
        sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 4 }}
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField name="q" label="Keyword, character, or title" defaultValue={query} fullWidth size="small" />
          </Grid>

          <Grid size={{ xs: 12, sm: 4, md: 3 }}>
            <TextField select name="category" label="Category" defaultValue={category} fullWidth size="small">
              <MenuItem value="all">All Categories</MenuItem>
              {Object.entries(CATEGORY_LABELS).map(([slug, label]) => (
                <MenuItem key={slug} value={slug}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 4, md: 2.5 }}>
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
            <TextField select name="manufacturer" label="Manufacturer" defaultValue={manufacturerId} fullWidth size="small">
              <MenuItem value="">All Manufacturers</MenuItem>
              {manufacturers.map((m) => (
                <MenuItem key={m.id} value={m.id}>
                  {m.name}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
        </Grid>

        <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
          <Button type="submit" variant="contained">
            Apply Filters
          </Button>
          <Button href="/search" variant="outlined">
            Reset
          </Button>
        </Stack>
      </Box>

      <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 600 }}>
        {results.length} {results.length === 1 ? 'collectible' : 'collectibles'} found
      </Typography>

      <Grid container spacing={3}>
        {results.map((item) => (
          <Grid key={item.id} size={{ xs: 12, sm: 6, md: 4 }}>
            <ItemCard item={item} />
          </Grid>
        ))}
      </Grid>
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
