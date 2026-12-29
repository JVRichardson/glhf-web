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
} from '@mui/material';
import { getCachedCharacterDetail } from '@/lib/cache/catalogueCache';
import ItemCard from '@/components/catalogue/ItemCard';
import { DetailHeaderSkeleton } from '@/components/common/SkeletonLoaders';

interface CharacterDetailPageProps {
  params: Promise<{ slug: string }>;
}

async function CharacterDetailContent({ params }: CharacterDetailPageProps) {
  const { slug } = await params;
  const bundle = await getCachedCharacterDetail(slug);

  if (!bundle) {
    notFound();
  }

  const { character, franchises, items } = bundle;

  return (
    <>
      <Paper variant="outlined" sx={{ p: 4, mb: 4 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.5 }}>
          <Chip label="Character Profile" color="primary" size="small" />
          <Chip label={`${items.length} Cross-Category Items`} variant="outlined" size="small" />
          <Chip
            label={character.isMockData ? 'Mock Data' : 'Verified Profile'}
            color={character.isMockData ? 'warning' : 'success'}
            variant="outlined"
            size="small"
          />
        </Stack>

        <Typography variant="h3" component="h1" gutterBottom sx={{ fontWeight: 800, fontSize: { xs: '1.8rem', md: '2.4rem' } }}>
          {character.name}
        </Typography>

        <Typography variant="body1" color="text.secondary" sx={{ mb: 3, maxWidth: 780 }}>
          {character.description}
        </Typography>

        {franchises.length > 0 && (
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              APPEARS IN UNIVERSES:
            </Typography>
            {franchises.map((f) => (
              <Link key={f.id} href={`/franchises/${f.slug}`} style={{ textDecoration: 'none' }}>
                <Chip label={f.name} clickable color="secondary" size="small" />
              </Link>
            ))}
          </Stack>
        )}
      </Paper>

      <Typography variant="h5" component="h2" gutterBottom sx={{ fontWeight: 700 }}>
        All Collectibles Featuring {character.name} ({items.length})
      </Typography>
      <Grid container spacing={3}>
        {items.map((item) => (
          <Grid key={item.id} size={{ xs: 12, sm: 6, md: 4 }}>
            <ItemCard item={item} />
          </Grid>
        ))}
      </Grid>
    </>
  );
}

export default function CharacterDetailPage({ params }: CharacterDetailPageProps) {
  return (
    <Container maxWidth="lg">
      <Link href="/characters" style={{ textDecoration: 'none' }}>
        <Button size="small" sx={{ mb: 2 }}>
          ← All Characters
        </Button>
      </Link>

      <Suspense fallback={<DetailHeaderSkeleton />}>
        <CharacterDetailContent params={params} />
      </Suspense>
    </Container>
  );
}
