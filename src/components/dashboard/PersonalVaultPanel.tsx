'use client';

import Link from 'next/link';
import {
  Paper,
  Typography,
  Grid,
  Stack,
  Box,
  Chip,
  Button,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Tooltip,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/Close';
import RestoreIcon from '@mui/icons-material/Restore';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import FavoriteIcon from '@mui/icons-material/Favorite';
import { useCollection } from '@/context/CollectionProvider';
import type {
  CollectibleItem,
  Franchise,
  MarketValueEstimate,
  ProductListing,
} from '@/types/collectibles';
import { CATEGORY_LABELS, formatCurrency } from '@/utils/formatters';

interface PersonalVaultPanelProps {
  items: CollectibleItem[];
  franchises: Franchise[];
  estimates: MarketValueEstimate[];
  listings: ProductListing[];
}

export default function PersonalVaultPanel({
  items,
  franchises,
  estimates,
  listings,
}: PersonalVaultPanelProps) {
  const {
    vault,
    watchlist,
    wishlist,
    removeFromVault,
    toggleWatchlist,
    toggleWishlist,
    seedDemoCollection,
  } = useCollection();

  const ownedDetailed = vault
    .map((entry) => {
      const item = items.find((i) => i.id === entry.itemId);
      if (!item) return null;
      const estimate = estimates.find((e) => e.itemId === item.id);
      const currentEstValue = estimate ? estimate.estimatedMedian : entry.purchasePriceAUD;
      const gainLoss = currentEstValue - entry.purchasePriceAUD;

      return { entry, item, estimate, currentEstValue, gainLoss };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  const totalCostBasis = ownedDetailed.reduce((sum, r) => sum + r.entry.purchasePriceAUD, 0);
  const totalEstimatedPortfolio = ownedDetailed.reduce((sum, r) => sum + r.currentEstValue, 0);
  const netGainLoss = totalEstimatedPortfolio - totalCostBasis;
  const roiPercent =
    totalCostBasis > 0 ? Math.round((netGainLoss / totalCostBasis) * 100) : 0;

  // "Complete the Set" franchise progress rings
  const ownedIds = new Set(vault.map((v) => v.itemId));
  const franchiseProgress = franchises
    .map((franchise) => {
      const franchiseItems = items.filter((i) => i.franchiseIds.includes(franchise.id));
      const collectedCount = franchiseItems.filter((i) => ownedIds.has(i.id)).length;
      const totalCount = franchiseItems.length;
      const percent = totalCount > 0 ? Math.round((collectedCount / totalCount) * 100) : 0;
      return { franchise, collectedCount, totalCount, percent };
    })
    .filter((f) => f.totalCount > 0)
    .sort((a, b) => b.percent - a.percent);

  const watchlistDetailed = watchlist
    .map((entry) => {
      const item = items.find((i) => i.id === entry.itemId);
      if (!item) return null;
      const activeListings = listings.filter((l) => l.itemId === item.id);
      const lowestAsk =
        activeListings.length > 0
          ? Math.min(...activeListings.map((l) => l.askingPrice))
          : null;
      return { entry, item, lowestAsk };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  return (
    <Box sx={{ mb: 5 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2.5, gap: 1 }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography variant="h5" component="h2" sx={{ fontWeight: 800 }}>
              My Vault &amp; Watchlist
            </Typography>
            <Chip label="LOCAL BROWSER PREVIEW" size="small" color="secondary" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: '0.68rem' }} />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Track your owned items, cost basis vs. estimated AUD market value, and franchise set completion.
          </Typography>
        </Box>

        <Button
          size="small"
          variant="outlined"
          startIcon={<RestoreIcon />}
          onClick={seedDemoCollection}
        >
          Reset Demo Vault
        </Button>
      </Stack>

      {/* Portfolio Valuation vs. Cost Basis Summary */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Paper variant="outlined" sx={{ p: 2.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
              Estimated Vault Value (AUD)
            </Typography>
            <Typography variant="h4" color="primary" sx={{ fontWeight: 800, fontFamily: 'monospace', my: 0.5 }}>
              {formatCurrency(totalEstimatedPortfolio, 'AUD')}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Across {ownedDetailed.length} owned {ownedDetailed.length === 1 ? 'collectible' : 'collectibles'}
            </Typography>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <Paper variant="outlined" sx={{ p: 2.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
              Total Cost Basis Paid
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, fontFamily: 'monospace', my: 0.5 }}>
              {formatCurrency(totalCostBasis, 'AUD')}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Logged purchase prices
            </Typography>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <Paper variant="outlined" sx={{ p: 2.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
              Unrealized Gain / Loss
            </Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', my: 0.5 }}>
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 800,
                  fontFamily: 'monospace',
                  color: netGainLoss >= 0 ? 'success.main' : 'error.main',
                }}
              >
                {netGainLoss >= 0 ? '+' : ''}
                {formatCurrency(netGainLoss, 'AUD')}
              </Typography>
              <Chip
                label={`${netGainLoss >= 0 ? '+' : ''}${roiPercent}%`}
                size="small"
                color={netGainLoss >= 0 ? 'success' : 'error'}
                variant="outlined"
                sx={{ fontFamily: 'monospace' }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Based on estimated market medians
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* "Complete the Set" Franchise Progress Rings */}
      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="subtitle1" gutterBottom sx={{ fontWeight: 700 }}>
          Complete the Set — Franchise Progress Rings
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2.5 }}>
          Add items from any franchise to your Vault to watch your universe completion update live.
        </Typography>

        <Grid container spacing={2}>
          {franchiseProgress.map(({ franchise, collectedCount, totalCount, percent }) => (
            <Grid key={franchise.id} size={{ xs: 6, sm: 4, md: 3 }}>
              <Link href={`/franchises/${franchise.slug}`} style={{ textDecoration: 'none' }}>
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    transition: 'border-color 0.18s ease',
                    '&:hover': { borderColor: 'primary.main' },
                  }}
                >
                  <Box sx={{ position: 'relative', display: 'inline-flex' }}>
                    <CircularProgress
                      variant="determinate"
                      value={100}
                      size={52}
                      thickness={4.5}
                      sx={{ color: 'rgba(148, 163, 184, 0.16)' }}
                    />
                    <CircularProgress
                      variant="determinate"
                      value={percent}
                      size={52}
                      thickness={4.5}
                      color={percent === 100 ? 'success' : 'primary'}
                      sx={{ position: 'absolute', left: 0 }}
                    />
                    <Box
                      sx={{
                        top: 0,
                        left: 0,
                        bottom: 0,
                        right: 0,
                        position: 'absolute',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Typography variant="caption" sx={{ fontWeight: 800, fontFamily: 'monospace', color: 'text.primary' }}>
                        {percent}%
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" noWrap sx={{ fontWeight: 700, color: 'text.primary' }}>
                      {franchise.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                      {collectedCount}/{totalCount} collected
                    </Typography>
                  </Box>
                </Paper>
              </Link>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Owned Vault & Watchlist Tables */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Paper variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
              <Inventory2Icon color="success" fontSize="small" />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Owned Vault Items ({ownedDetailed.length})
              </Typography>
            </Stack>

            {ownedDetailed.length > 0 ? (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Collectible</TableCell>
                      <TableCell>Condition</TableCell>
                      <TableCell align="right">Paid</TableCell>
                      <TableCell align="right">Est. Value</TableCell>
                      <TableCell align="right" />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {ownedDetailed.map(({ entry, item, currentEstValue, gainLoss }) => (
                      <TableRow key={item.id} hover>
                        <TableCell>
                          <Link href={`/items/${item.slug}`} style={{ color: '#f1f5f9', textDecoration: 'none', fontWeight: 600 }}>
                            {item.name}
                          </Link>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            {CATEGORY_LABELS[item.category]}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip label={entry.condition} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: 'monospace' }}>
                          {formatCurrency(entry.purchasePriceAUD, 'AUD')}
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: 'monospace' }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {formatCurrency(currentEstValue, 'AUD')}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{
                              fontFamily: 'monospace',
                              color: gainLoss >= 0 ? 'success.main' : 'error.main',
                            }}
                          >
                            {gainLoss >= 0 ? '+' : ''}
                            {formatCurrency(gainLoss, 'AUD')}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="Remove from Vault">
                            <IconButton size="small" onClick={() => removeFromVault(item.id)}>
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Your vault is empty. Click the box icon on any collectible card to log items you own.
              </Typography>
            )}
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Paper variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
              <BookmarkIcon color="secondary" fontSize="small" />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Watchlist &amp; Price Targets ({watchlistDetailed.length})
              </Typography>
            </Stack>

            {watchlistDetailed.length > 0 ? (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Watched Item</TableCell>
                      <TableCell align="right">Lowest AU Ask</TableCell>
                      <TableCell align="right" />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {watchlistDetailed.map(({ item, lowestAsk }) => (
                      <TableRow key={item.id} hover>
                        <TableCell>
                          <Link href={`/items/${item.slug}`} style={{ color: '#f1f5f9', textDecoration: 'none', fontWeight: 600 }}>
                            {item.name}
                          </Link>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            {CATEGORY_LABELS[item.category]}
                          </Typography>
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                          {lowestAsk !== null ? formatCurrency(lowestAsk, 'AUD') : 'No listings'}
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="Remove from Watchlist">
                            <IconButton size="small" onClick={() => toggleWatchlist(item.id)}>
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No items watchlisted yet. Bookmark any item card to track active Australian listings here.
              </Typography>
            )}
          </Paper>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <FavoriteIcon color="primary" fontSize="small" />
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Wishlist ({wishlist.length})
                </Typography>
              </Stack>
              <Button component={Link} href="/scout" size="small" variant="outlined">
                Find More With AI Scout
              </Button>
            </Stack>

            {wishlist.length > 0 ? (
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                {wishlist.map((entry) => {
                  const item = items.find((i) => i.id === entry.itemId);
                  if (!item) return null;
                  return (
                    <Chip
                      key={entry.itemId}
                      label={item.name}
                      component={Link}
                      href={`/items/${item.slug}`}
                      clickable
                      variant="outlined"
                      onDelete={() => toggleWishlist(entry.itemId)}
                    />
                  );
                })}
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Your wishlist is empty. Use{' '}
                <Link href="/scout" style={{ color: '#38bdf8', textDecoration: 'none' }}>
                  AI Scout
                </Link>{' '}
                to discover games, movies, and figures across universes and save them here.
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
