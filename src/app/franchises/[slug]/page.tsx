import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  Container,
  Typography,
  Paper,
  Stack,
  Chip,
  Grid,
  Button,
  Divider,
  Box,
} from '@mui/material';
import { getCachedFranchiseHub } from '@/lib/cache/catalogueCache';
import FranchiseNodeGraph from "@/components/catalogue/FranchiseNodeGraph";
import ItemCard from '@/components/catalogue/ItemCard';
import { DetailHeaderSkeleton } from "@/components/common/SkeletonLoaders";
import { CATEGORY_LABELS } from '@/utils/formatters';
import type { CategorySlug } from '@/types/collectibles';

interface FranchiseHubPageProps {
  params: Promise<{ slug: string }>;
}

async function FranchiseHubContent({ params }: FranchiseHubPageProps) {
  const { slug } = await params;
  const bundle = await getCachedFranchiseHub(slug);

  if (!bundle) {
    notFound();
  }

  const { franchise, relatedFranchises, characters, itemsByCategory, totalItemsCount } = bundle;
  const categoryEntries = Object.entries(itemsByCategory) as Array<
    [CategorySlug, NonNullable<(typeof itemsByCategory)[CategorySlug]>]
  >;

  return (
    <>
      <Paper variant="outlined" sx={{ p: 4, mb: 4 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.5 }}>
          <Chip label="Franchise Hub" color="primary" size="small" />
          <Chip label={`${totalItemsCount} Cross-Category Items`} variant="outlined" size="small" />
          <Chip
            label={franchise.isMockData ? 'Mock Data' : 'Verified Hub'}
            color={franchise.isMockData ? 'warning' : 'success'}
            variant="outlined"
            size="small"
          />
        </Stack>

        <Typography variant="h3" component="h1" gutterBottom sx={{ fontWeight: 700, fontSize: { xs: '1.8rem', md: '2.4rem' } }}>
          {franchise.name}
        </Typography>

        <Typography variant="body1" color="text.secondary" sx={{ mb: 3, maxWidth: 800 }}>
          {franchise.description}
        </Typography>

        {relatedFranchises.length > 0 && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 700 }}>
              Connected Universes & Franchises
            </Typography>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
              {relatedFranchises.map((rel) => (
                <Link key={rel.id} href={`/franchises/${rel.slug}`} style={{ textDecoration: 'none' }}>
                  <Chip label={rel.name} clickable color="secondary" size="small" />
                </Link>
              ))}
            </Stack>
          </Box>
        )}

        {characters.length > 0 && (
          <Box>
            <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 700 }}>
              Featured Characters
            </Typography>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
              {characters.map((char) => (
                <Link key={char.id} href={`/search?q=${encodeURIComponent(char.name)}`} style={{ textDecoration: 'none' }}>
                  <Chip label={char.name} clickable variant="outlined" size="small" />
                </Link>
              ))}
            </Stack>
          </Box>
        )}
      </Paper>

            <FranchiseNodeGraph
        franchise={franchise}
        relatedFranchises={relatedFranchises}
        items={categoryEntries.flatMap(([, list]) => list)}
      />

      {categoryEntries.map(([categorySlug, categoryItems]) => (
        <Box key={categorySlug} sx={{ mb: 5 }}>
          <Typography variant="h5" component="h2" gutterBottom sx={{ fontWeight: 600 }}>
            {CATEGORY_LABELS[categorySlug]} ({categoryItems.length})
          </Typography>
          <Grid container spacing={3}>
            {categoryItems.map((item) => (
              <Grid key={item.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <ItemCard item={item} />
              </Grid>
            ))}
          </Grid>
          <Divider sx={{ mt: 4 }} />
        </Box>
      ))}
    </>
  );
}

export default function FranchiseHubPage({ params }: FranchiseHubPageProps) {
  return (
    <Container maxWidth="lg">
      <Link href="/franchises" style={{ textDecoration: 'none' }}>
        <Button size="small" sx={{ mb: 2 }}>
          ← All Franchises
        </Button>
      </Link>

      <Suspense fallback={<DetailHeaderSkeleton />}>
        <FranchiseHubContent params={params} />
      </Suspense>
    </Container>
  );
}
