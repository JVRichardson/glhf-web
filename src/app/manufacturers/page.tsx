import { Suspense } from 'react';
import Link from 'next/link';
import {
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  CardActions,
  Button,
  Chip,
  Stack,
} from '@mui/material';
import PrecisionManufacturingOutlinedIcon from '@mui/icons-material/PrecisionManufacturingOutlined';
import { entityDirectoryService } from '@/services/entities/entityDirectoryService';
import { CatalogueGridSkeleton } from '@/components/common/SkeletonLoaders';

async function ManufacturersGrid() {
  const manufacturers = await entityDirectoryService.getAllManufacturersWithCounts();

  return (
    <Grid container spacing={3}>
      {manufacturers.map(({ manufacturer, itemCount, categories }) => (
        <Grid key={manufacturer.id} size={{ xs: 12, sm: 6, md: 4 }}>
          <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flexGrow: 1 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <PrecisionManufacturingOutlinedIcon color="primary" />
                <Chip
                  label={`${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
                  size="small"
                  color="secondary"
                  variant="outlined"
                  sx={{ fontFamily: 'monospace' }}
                />
              </Stack>

              <Typography variant="h6" component="h2" gutterBottom sx={{ fontWeight: 700 }}>
                {manufacturer.name}
              </Typography>

              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                Origin: {manufacturer.country}
              </Typography>

              <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                {categories.map((cat) => (
                  <Chip key={cat} label={cat} size="small" variant="outlined" />
                ))}
              </Stack>
            </CardContent>

            <CardActions sx={{ px: 2, pb: 2 }}>
              <Link href={`/manufacturers/${manufacturer.slug}`} style={{ textDecoration: 'none', width: '100%' }}>
                <Button size="small" variant="contained" fullWidth>
                  Explore {manufacturer.name} Catalogue
                </Button>
              </Link>
            </CardActions>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}

export default function ManufacturersIndexPage() {
  return (
    <Container maxWidth="lg">
      <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 800 }}>
        Manufacturers &amp; Studios Directory
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Browse arcade PCB makers, action figure sculptors, console publishers, and film studios.
      </Typography>

      <Suspense fallback={<CatalogueGridSkeleton />}>
        <ManufacturersGrid />
      </Suspense>
    </Container>
  );
}
