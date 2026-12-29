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
import PersonOutlineIcon from '@mui/icons-material/Person';
import { entityDirectoryService } from '@/services/entities/entityDirectoryService';
import { CatalogueGridSkeleton } from '@/components/common/SkeletonLoaders';

async function CharactersGrid() {
  const characters = await entityDirectoryService.getAllCharactersWithContext();

  return (
    <Grid container spacing={3}>
      {characters.map(({ character, franchises, itemCount }) => (
        <Grid key={character.id} size={{ xs: 12, sm: 6, md: 4 }}>
          <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flexGrow: 1 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <PersonOutlineIcon color="primary" />
                <Chip
                  label={`${itemCount} ${itemCount === 1 ? 'release' : 'releases'}`}
                  size="small"
                  color="secondary"
                  variant="outlined"
                  sx={{ fontFamily: 'monospace' }}
                />
              </Stack>

              <Typography variant="h6" component="h2" gutterBottom sx={{ fontWeight: 700 }}>
                {character.name}
              </Typography>

              <Stack direction="row" spacing={0.5} sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.5 }}>
                {franchises.map((f) => (
                  <Chip key={f.id} label={f.name} size="small" variant="outlined" />
                ))}
              </Stack>

              <Typography variant="body2" color="text.secondary">
                {character.description}
              </Typography>
            </CardContent>

            <CardActions sx={{ px: 2, pb: 2 }}>
              <Link href={`/characters/${character.slug}`} style={{ textDecoration: 'none', width: '100%' }}>
                <Button size="small" variant="contained" fullWidth>
                  View Character Releases
                </Button>
              </Link>
            </CardActions>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}

export default function CharactersIndexPage() {
  return (
    <Container maxWidth="lg">
      <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 800 }}>
        Characters &amp; Icons Directory
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Discover playable fighters, sci-fi icons, and villains across arcade games, action figures, and films.
      </Typography>

      <Suspense fallback={<CatalogueGridSkeleton />}>
        <CharactersGrid />
      </Suspense>
    </Container>
  );
}
