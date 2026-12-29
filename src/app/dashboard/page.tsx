import { Suspense } from 'react';
import Link from 'next/link';
import {
  Container,
  Typography,
  Grid,
  Paper,
  Stack,
  Box,
  Chip,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Divider,
} from '@mui/material';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import { dashboardService } from '@/services/dashboard/dashboardService';
import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import PersonalVaultPanel from '@/components/dashboard/PersonalVaultPanel';
import { DetailHeaderSkeleton } from '@/components/common/SkeletonLoaders';
import { CATEGORY_LABELS, formatCurrency } from '@/utils/formatters';

async function DashboardContent() {
  const [summary, items, franchises, estimates, listings] = await Promise.all([
    dashboardService.getDashboardSummary(),
    collectiblesRepository.getAllItems(),
    collectiblesRepository.getAllFranchises(),
    collectiblesRepository.getAllMarketEstimates(),
    collectiblesRepository.getAllListings(),
  ]);

  const kpiCards = [
    {
      label: 'Catalogued Collectibles',
      value: summary.totalItems.toString(),
      sublabel: `Across ${summary.totalFranchises} connected universes`,
      Icon: Inventory2OutlinedIcon,
      accent: '#38bdf8',
    },
    {
      label: 'Active AU Retail Listings',
      value: summary.totalActiveListings.toString(),
      sublabel: `Tracked across ${summary.totalTrackedRetailers} Australian stores`,
      Icon: StorefrontOutlinedIcon,
      accent: '#f59e0b',
    },
    {
      label: 'Tracked Valuation Index',
      value: formatCurrency(summary.totalEstimatedCatalogueMedianAUD, 'AUD'),
      sublabel: 'Sum of estimated medians (Mock)',
      Icon: TrendingUpOutlinedIcon,
      accent: '#34d399',
    },
    {
      label: 'Connected Franchises',
      value: summary.totalFranchises.toString(),
      sublabel: 'Cross-category discovery hubs',
      Icon: AutoAwesomeOutlinedIcon,
      accent: '#c084fc',
    },
  ];

  return (
    <>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 3, gap: 2 }}
      >
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 800 }}>
            Collector &amp; Market Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage your personal vault, track franchise completion, and monitor Australian retail pricing (AUD · Mock Data).
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.5}>
          <Link href="/search" style={{ textDecoration: 'none' }}>
            <Button variant="outlined" size="small">
              Browse Catalogue
            </Button>
          </Link>
          <Link href="/marketplace" style={{ textDecoration: 'none' }}>
            <Button variant="contained" size="small">
              Compare Listings
            </Button>
          </Link>
        </Stack>
      </Stack>

      {/* Interactive Personal Vault, Watchlist & Set Completion Rings */}
      <PersonalVaultPanel
        items={items}
        franchises={franchises}
        estimates={estimates}
        listings={listings}
      />

      <Divider sx={{ my: 4 }} />

      <Typography variant="h5" component="h2" gutterBottom sx={{ fontWeight: 800 }}>
        Global Catalogue &amp; Australian Market Telemetry
      </Typography>

      <Grid container spacing={2.5} sx={{ mb: 4 }}>
        {kpiCards.map(({ label, value, sublabel, Icon, accent }) => (
          <Grid key={label} size={{ xs: 12, sm: 6, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2.5, height: '100%' }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {label}
                </Typography>
                <Icon sx={{ color: accent, fontSize: 22 }} />
              </Stack>
              <Typography variant="h4" sx={{ fontWeight: 800, fontFamily: 'monospace', mb: 0.5 }}>
                {value}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {sublabel}
              </Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 700 }}>
              Catalogue Distribution by Category
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2.5 }}>
              Breakdown of canonical items currently indexed in the mock database.
            </Typography>

            <Stack spacing={2.25}>
              {summary.categoryBreakdown.map(({ category, count, percentage }) => (
                <Box key={category}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {CATEGORY_LABELS[category]}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                      {count} items ({percentage}%)
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={percentage}
                    sx={{ height: 8, borderRadius: 4, bgcolor: 'rgba(148, 163, 184, 0.14)' }}
                  />
                </Box>
              ))}
            </Stack>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 7 }}>
          <Paper variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 700 }}>
              Recent Confirmed Completed Sales (AUD)
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
              Verified historical sale observations tracked separately from active asking prices.
            </Typography>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Item</TableCell>
                    <TableCell>Condition</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell align="right">Sold Price</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {summary.recentSales.map(({ sale, item }) => (
                    <TableRow key={sale.id} hover>
                      <TableCell>
                        {item ? (
                          <Link href={`/items/${item.slug}`} style={{ color: '#38bdf8', textDecoration: 'none', fontWeight: 600 }}>
                            {item.name}
                          </Link>
                        ) : (
                          sale.itemId
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip label={sale.condition} size="small" variant="outlined" />
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                        {sale.soldDate}
                      </TableCell>
                      <TableCell align="right" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                        {formatCurrency(sale.soldPrice, sale.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>
      </Grid>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2, gap: 1 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Australian Retailer Asking Prices vs. Estimated Market Median
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Compares current store asking prices against reference median estimates (excl. shipping).
            </Typography>
          </Box>
          <Chip label="Mock Market Feed" size="small" color="warning" variant="outlined" />
        </Stack>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Retailer</TableCell>
                <TableCell>Listing &amp; Canonical Item</TableCell>
                <TableCell>Condition</TableCell>
                <TableCell align="right">Asking (AUD)</TableCell>
                <TableCell align="right">Est. Median</TableCell>
                <TableCell align="right">Variance</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {summary.marketHighlights.map(({ listing, item, retailer, marketEstimate, deltaPercent }) => (
                <TableRow key={listing.id} hover>
                  <TableCell>{retailer?.name ?? 'Unknown'}</TableCell>
                  <TableCell>
                    <Link href={`/items/${item.slug}`} style={{ color: '#f1f5f9', textDecoration: 'none', fontWeight: 600 }}>
                      {listing.title}
                    </Link>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {CATEGORY_LABELS[item.category]} · {item.name}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip label={listing.condition} size="small" />
                  </TableCell>
                  <TableCell align="right" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                    {formatCurrency(listing.askingPrice, listing.currency)}
                  </TableCell>
                  <TableCell align="right" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                    {marketEstimate ? formatCurrency(marketEstimate.estimatedMedian, marketEstimate.currency) : '—'}
                  </TableCell>
                  <TableCell align="right">
                    {deltaPercent !== null ? (
                      <Chip
                        label={`${deltaPercent > 0 ? '+' : ''}${deltaPercent}%`}
                        size="small"
                        color={deltaPercent <= 0 ? 'success' : 'warning'}
                        variant="outlined"
                        sx={{ fontFamily: 'monospace' }}
                      />
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        N/A
                      </Typography>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </>
  );
}

export default function DashboardPage() {
  return (
    <Container maxWidth="lg">
      <Suspense fallback={<DetailHeaderSkeleton />}>
        <DashboardContent />
      </Suspense>
    </Container>
  );
}
