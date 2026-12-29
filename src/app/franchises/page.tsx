import { Suspense } from 'react';
import Link from 'next/link';
import { Container, Typography, Grid, Card, CardContent, CardActions, Button, Chip } from '@mui/material';
import { franchiseService } from '@/services/franchises/franchiseService';
import { CatalogueGridSkeleton } from '@/components/common/SkeletonLoaders';

async function FranchisesGrid() {
  const franchisesWithCounts = await franchiseService.getAllFranchisesWithCounts();

  return (
    <Grid container spacing={3}>
      {franchisesWithCounts.map(({ franchise, itemCount }) => (
        <Grid key={franchise.id} size={{ xs: 12, sm: 6, md: 4 }}>
          <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flexGrow: 1 }}>
              <Chip label={`${itemCount} ${itemCount === 1 ? 'item' : 'items'}`} size="small" color="secondary" sx={{ mb: 1.5 }} />
              <Typography variant="h6" component="h2" gutterBottom sx={{ fontWeight: 600 }}>
                {franchise.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {franchise.description}
              </Typography>
            </CardContent>
            <CardActions sx={{ px: 2, pb: 2 }}>
              <Link href={`/franchises/${franchise.slug}`} style={{ textDecoration: 'none' }}>
                <Button size="small" variant="contained">
                  Explore Franchise Hub
                </Button>
              </Link>
            </CardActions>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}

export default function FranchisesIndexPage() {
  return (
    <Container maxWidth="lg">
      <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 700 }}>
        Brands & Franchises
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Explore interconnected collectibles across video games, action figures, films, and hardware by universe.
      </Typography>

      <Suspense fallback={<CatalogueGridSkeleton />}>
        <FranchisesGrid />
      </Suspense>
    </Container>
  );
}
