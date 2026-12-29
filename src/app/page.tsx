import { Suspense } from 'react';
import Link from 'next/link';
import {
  Container,
  Typography,
  Box,
  TextField,
  Button,
  Grid,
  Alert,
  Stack,
  Chip,
  Paper,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import MovieFilterIcon from '@mui/icons-material/MovieFilter';
import MemoryIcon from '@mui/icons-material/Memory';
import BoltIcon from '@mui/icons-material/Bolt';
import { getCachedCatalogueStats, getCachedFeaturedItems } from '@/lib/cache/catalogueCache';
import ItemCard from '@/components/catalogue/ItemCard';
import { DetailHeaderSkeleton } from '@/components/common/SkeletonLoaders';
import { formatCurrency } from '@/utils/formatters';

const POPULAR_SEARCHES = ['Alien vs. Predator', 'Street Fighter', 'Star Wars', 'Batman', 'Terminator'];

async function HomePageContent() {
  const [featuredItems, stats] = await Promise.all([
    getCachedFeaturedItems(5),
    getCachedCatalogueStats(),
  ]);

  const hasMixedSources = stats.verifiedItems > 0 && stats.mockItems > 0;
  const isAllMock = stats.verifiedItems === 0 && stats.mockItems > 0;

  return (
    <>
      <Alert severity={isAllMock ? 'info' : 'success'} variant="outlined" sx={{ mb: 3 }}>
        {hasMixedSources ? (
          <>
            <strong>Live Hybrid Archive:</strong> Tracking <strong>{stats.verifiedItems} verified live</strong> records (IGDB, TMDB, Wikidata) alongside <strong>{stats.mockItems} mock preview</strong> entries. Every item and price clearly indicates its source.
          </>
        ) : isAllMock ? (
          <>
            <strong>Mock Preview Mode:</strong> All {stats.totalItems} catalogue records and AUD valuations shown below are marked mock seed data.
          </>
        ) : (
          <>
            <strong>Verified Live Archive:</strong> Tracking <strong>{stats.verifiedItems} verified live</strong> collectibles across {stats.totalFranchises} franchise hubs.
          </>
        )}
      </Alert>

      {/* Top Bento Row: 8-Col Hero Search + 4-Col Market Telemetry */}
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper
            variant="outlined"
            sx={{
              p: { xs: 3, md: 4 },
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              position: 'relative',
              overflow: 'hidden',
              background:
                'radial-gradient(circle at 90% 10%, rgba(56, 189, 248, 0.14), transparent 50%)',
            }}
          >
            <Box>
              <Chip
                label="CROSS-CATEGORY COLLECTIBLES ARCHIVE · AU"
                size="small"
                color="primary"
                variant="outlined"
                sx={{ mb: 2, fontFamily: 'monospace', fontSize: '0.72rem' }}
              />

              <Typography
                variant="h3"
                component="h1"
                gutterBottom
                sx={{ fontWeight: 800, fontSize: { xs: '1.75rem', md: '2.35rem' }, lineHeight: 1.15 }}
              >
                Discover, Research & Compare Collectibles Across Every Universe
              </Typography>

              <Typography variant="body1" color="text.secondary" sx={{ mb: 3, maxWidth: 620 }}>
                One interconnected catalogue linking retro arcade PCBs, action figures, 4K editions, and Australian retailer listings by franchise, character, and maker.
              </Typography>
            </Box>

            <Box>
              <Box component="form" action="/search" method="GET" sx={{ display: 'flex', gap: 1.5, mb: 2 }}>
                <TextField
                  name="q"
                  fullWidth
                  size="small"
                  placeholder='Search "Alien vs. Predator", "CPS-2", "Darth Vader", "Ryu"...'
                />
                <Button type="submit" variant="contained" startIcon={<SearchIcon />} sx={{ px: 3 }}>
                  Search
                </Button>
              </Box>

              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
                <Typography variant="caption" color="text.secondary">Trending:</Typography>
                {POPULAR_SEARCHES.map((term) => (
                  <Link key={term} href={`/search?q=${encodeURIComponent(term)}`} style={{ textDecoration: 'none' }}>
                    <Chip label={term} clickable size="small" variant="outlined" />
                  </Link>
                ))}
              </Stack>
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Paper
            variant="outlined"
            sx={{
              p: 3,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background:
                'radial-gradient(circle at 15% 90%, rgba(245, 158, 11, 0.12), transparent 55%)',
            }}
          >
            <Box>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <BoltIcon color="secondary" fontSize="small" />
                  <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    Live Catalogue Telemetry
                  </Typography>
                </Stack>
                <Chip label="AUD" size="small" color="secondary" variant="outlined" sx={{ fontFamily: 'monospace' }} />
              </Stack>

              <Box sx={{ mb: 2.5 }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  TRACKED MEDIAN INDEX
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, fontFamily: 'monospace', color: 'primary.main' }}>
                  {formatCurrency(stats.totalEstimatedCatalogueMedianAUD, 'AUD')}
                </Typography>
              </Box>

              <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
                <Grid size={4}>
                  <Paper variant="outlined" sx={{ p: 1.25, textAlign: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 800, fontFamily: 'monospace' }}>
                      {stats.totalItems}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                      ITEMS
                    </Typography>
                  </Paper>
                </Grid>
                <Grid size={4}>
                  <Paper variant="outlined" sx={{ p: 1.25, textAlign: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 800, fontFamily: 'monospace' }}>
                      {stats.totalFranchises}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                      HUBS
                    </Typography>
                  </Paper>
                </Grid>
                <Grid size={4}>
                  <Paper variant="outlined" sx={{ p: 1.25, textAlign: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 800, fontFamily: 'monospace' }}>
                      {stats.totalActiveListings}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                      LISTINGS
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>
            </Box>

            <Link href="/dashboard" style={{ textDecoration: 'none' }}>
              <Button variant="outlined" fullWidth startIcon={<DashboardOutlinedIcon />}>
                Open Market Dashboard
              </Button>
            </Link>
          </Paper>
        </Grid>
      </Grid>

      {/* Middle Bento Row: Asymmetric Category Launchers */}
      <Grid container spacing={2.5} sx={{ mb: 5 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Link href="/search?category=video-games" style={{ textDecoration: 'none' }}>
            <Paper
              variant="outlined"
              sx={{
                p: 3,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'border-color 0.18s ease, transform 0.18s ease',
                '&:hover': { borderColor: 'primary.main', transform: 'translateY(-2px)' },
              }}
            >
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <SportsEsportsIcon color="primary" sx={{ fontSize: 34 }} />
                <Chip label="Core Focus" size="small" color="primary" variant="outlined" />
              </Stack>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                  Video Games & Arcade PCBs
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Explore Capcom CPS-1 & CPS-2 arcade boards, Midway Y-Unit shooters, and Australian PAL console releases.
                </Typography>
              </Box>
            </Paper>
          </Link>
        </Grid>

        <Grid size={{ xs: 12, sm: 4, md: 2 }}>
          <Link href="/search?category=toys-figures" style={{ textDecoration: 'none' }}>
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                height: '100%',
                transition: 'border-color 0.18s ease, transform 0.18s ease',
                '&:hover': { borderColor: 'secondary.main', transform: 'translateY(-2px)' },
              }}
            >
              <SmartToyIcon color="secondary" sx={{ fontSize: 30, mb: 1.5 }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'text.primary', lineHeight: 1.25, mb: 0.5 }}>
                Toys & Figures
              </Typography>
              <Typography variant="caption" color="text.secondary">
                NECA 7&quot; &amp; vintage Kenner
              </Typography>
            </Paper>
          </Link>
        </Grid>

        <Grid size={{ xs: 12, sm: 4, md: 2 }}>
          <Link href="/search?category=movies-tv" style={{ textDecoration: 'none' }}>
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                height: '100%',
                transition: 'border-color 0.18s ease, transform 0.18s ease',
                '&:hover': { borderColor: 'primary.main', transform: 'translateY(-2px)' },
              }}
            >
              <MovieFilterIcon color="primary" sx={{ fontSize: 30, mb: 1.5 }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'text.primary', lineHeight: 1.25, mb: 0.5 }}>
                Movies &amp; 4K
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Region B Blu-ray &amp; Steelbooks
              </Typography>
            </Paper>
          </Link>
        </Grid>

        <Grid size={{ xs: 12, sm: 4, md: 2 }}>
          <Link href="/search?category=gaming-hardware" style={{ textDecoration: 'none' }}>
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                height: '100%',
                transition: 'border-color 0.18s ease, transform 0.18s ease',
                '&:hover': { borderColor: 'secondary.main', transform: 'translateY(-2px)' },
              }}
            >
              <MemoryIcon color="secondary" sx={{ fontSize: 30, mb: 1.5 }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'text.primary', lineHeight: 1.25, mb: 0.5 }}>
                Hardware
              </Typography>
              <Typography variant="caption" color="text.secondary">
                CPS-2 &amp; Neo Geo MVS boards
              </Typography>
            </Paper>
          </Link>
        </Grid>
      </Grid>

      {/* Featured Cross-Category Bento Showcase */}
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2.5 }}>
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
          Featured Cross-Category Catalogue ({stats.totalItems})
        </Typography>
        <Link href="/search" style={{ textDecoration: 'none' }}>
          <Button size="small" variant="text">
            Browse Full Catalogue →
          </Button>
        </Link>
      </Stack>

      <Grid container spacing={3}>
        {featuredItems.map((item, idx) => (
          <Grid key={item.id} size={{ xs: 12, sm: 6, md: idx === 0 ? 8 : 4 }}>
            <ItemCard item={item} relationBadge={idx === 0 ? 'Featured Spotlight' : undefined} />
          </Grid>
        ))}
      </Grid>
    </>
  );
}

export default function HomePage() {
  return (
    <Container maxWidth="lg">
      <Suspense fallback={<DetailHeaderSkeleton />}>
        <HomePageContent />
      </Suspense>
    </Container>
  );
}
