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
  Alert,
} from '@mui/material';
import {
  CONDITION_FILTER_OPTIONS,
  marketplaceService,
} from '@/services/marketplace/marketplaceService';
import MarketplaceComparisonTable from '@/components/marketplace/MarketplaceComparisonTable';
import { DetailHeaderSkeleton } from '@/components/common/SkeletonLoaders';
import { CATEGORY_LABELS } from '@/utils/formatters';
import type { CategorySlug } from '@/types/collectibles';

interface MarketplacePageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    condition?: string;
    retailer?: string;
  }>;
}

async function MarketplaceContent({ searchParams }: MarketplacePageProps) {
  const params = await searchParams;
  const query = params.q ?? '';
  const category = (params.category as CategorySlug | 'all') || 'all';
  const condition = params.condition ?? '';
  const retailerId = params.retailer ?? '';

  const [enrichedListings, retailers] = await Promise.all([
    marketplaceService.searchListings({
      query,
      category,
      condition: condition || undefined,
      retailerId: retailerId || undefined,
    }),
    marketplaceService.getRetailers(),
  ]);

  return (
    <>
      <Alert severity="warning" variant="outlined" sx={{ mb: 3 }}>
        <strong>Marketplace Pricing Notice (AUD · Mock Data):</strong> Active retailer asking prices are plotted separately against estimated market bands. Toggle <strong>Landed Cost</strong> below to compare total delivered prices across Australian stores.
      </Alert>

      <Box
        component="form"
        action="/marketplace"
        method="GET"
        sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 3 }}
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 3.5 }}>
            <TextField
              name="q"
              label="Search listing or item"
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
            <TextField select name="condition" label="Condition / Completeness" defaultValue={condition} fullWidth size="small">
              <MenuItem value="">All Conditions</MenuItem>
              {CONDITION_FILTER_OPTIONS.map((opt) => (
                <MenuItem key={opt} value={opt}>
                  {opt}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 4, md: 3 }}>
            <TextField select name="retailer" label="Australian Retailer" defaultValue={retailerId} fullWidth size="small">
              <MenuItem value="">All Retailers</MenuItem>
              {retailers.map((ret) => (
                <MenuItem key={ret.id} value={ret.id}>
                  {ret.name}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
        </Grid>

        <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
          <Button type="submit" variant="contained">
            Filter Listings
          </Button>
          <Button href="/marketplace" variant="outlined">
            Reset
          </Button>
        </Stack>
      </Box>

      <MarketplaceComparisonTable listings={enrichedListings} />
    </>
  );
}

export default function MarketplacePage({ searchParams }: MarketplacePageProps) {
  return (
    <Container maxWidth="lg">
      <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 700 }}>
        Australian Collectibles Marketplace Comparison
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Compare active retail listings across condition grades, completeness tiers, and Australian stores.
      </Typography>

      <Suspense fallback={<DetailHeaderSkeleton />}>
        <MarketplaceContent searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
