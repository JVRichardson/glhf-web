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
import { entityDirectoryService } from '@/services/entities/entityDirectoryService';
import ItemCard from '@/components/catalogue/ItemCard';
import { DetailHeaderSkeleton } from '@/components/common/SkeletonLoaders';

interface ManufacturerDetailPageProps {
  params: Promise<{ slug: string }>;
}

async function ManufacturerDetailContent({ params }: ManufacturerDetailPageProps) {
  const { slug } = await params;
  const bundle = await entityDirectoryService.getManufacturerDetailBySlug(slug);

  if (!bundle) {
    notFound();
  }

  const { manufacturer, franchises, items } = bundle;

  return (
    <>
      <Paper variant="outlined" sx={{ p: 4, mb: 4 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.5 }}>
          <Chip label="Manufacturer / Studio" color="primary" size="small" />
          <Chip label={`HQ: ${manufacturer.country}`} variant="outlined" size="small" />
          <Chip label={`${items.length} Catalogued Releases`} variant="outlined" size="small" />
        </Stack>

        <Typography variant="h3" component="h1" gutterBottom sx={{ fontWeight: 800, fontSize: { xs: '1.8rem', md: '2.4rem' } }}>
          {manufacturer.name}
        </Typography>

        {franchises.length > 0 && (
          <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              LICENSED UNIVERSES:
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
        All {manufacturer.name} Releases ({items.length})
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

export default function ManufacturerDetailPage({ params }: ManufacturerDetailPageProps) {
  return (
    <Container maxWidth="lg">
      <Link href="/manufacturers" style={{ textDecoration: 'none' }}>
        <Button size="small" sx={{ mb: 2 }}>
          ← All Manufacturers
        </Button>
      </Link>

      <Suspense fallback={<DetailHeaderSkeleton />}>
        <ManufacturerDetailContent params={params} />
      </Suspense>
    </Container>
  );
}
