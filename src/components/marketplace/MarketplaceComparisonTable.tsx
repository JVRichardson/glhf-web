'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Stack,
  Chip,
  Button,
  Switch,
  FormControlLabel,
  MenuItem,
  TextField,
  Box,
} from '@mui/material';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import type { EnrichedListing } from '@/services/marketplace/marketplaceService';
import CollectibleImage from '@/components/common/CollectibleImage';
import { MarketRangeGauge } from '@/components/marketplace/PriceVisuals';
import { CATEGORY_LABELS, formatCurrency } from '@/utils/formatters';

interface MarketplaceComparisonTableProps {
  listings: EnrichedListing[];
}

type SortOption = 'price-asc' | 'price-desc' | 'retailer';

export default function MarketplaceComparisonTable({ listings }: MarketplaceComparisonTableProps) {
  const [includeShipping, setIncludeShipping] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<SortOption>('price-asc');

  const sortedListings = useMemo(() => {
    const getEffectivePrice = (entry: EnrichedListing) => {
      const shipping = includeShipping ? (entry.listing.shippingPrice ?? 0) : 0;
      return entry.listing.askingPrice + shipping;
    };

    return [...listings].sort((a, b) => {
      if (sortBy === 'price-asc') {
        return getEffectivePrice(a) - getEffectivePrice(b);
      }
      if (sortBy === 'price-desc') {
        return getEffectivePrice(b) - getEffectivePrice(a);
      }
      return (a.retailer?.name ?? '').localeCompare(b.retailer?.name ?? '');
    });
  }, [listings, includeShipping, sortBy]);

  if (listings.length === 0) {
    return (
      <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="body1" color="text.secondary">
          No active listings match your selected filters.
        </Typography>
      </Paper>
    );
  }

  return (
    <Box>
      <Paper
        variant="outlined"
        sx={{
          px: 2.5,
          py: 1.5,
          mb: 2,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            {sortedListings.length} {sortedListings.length === 1 ? 'listing' : 'listings'}
          </Typography>

          <FormControlLabel
            control={
              <Switch
                checked={includeShipping}
                onChange={(e) => setIncludeShipping(e.target.checked)}
                color="primary"
                size="small"
              />
            }
            label={
              <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                <LocalShippingOutlinedIcon fontSize="small" color={includeShipping ? 'primary' : 'disabled'} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Landed Cost (+ AU Shipping)
                </Typography>
              </Stack>
            }
          />
        </Stack>

        <TextField
          select
          size="small"
          label="Sort by"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          sx={{ minWidth: 210 }}
        >
          <MenuItem value="price-asc">
            {includeShipping ? 'Lowest Landed Price (AUD)' : 'Lowest Base Price (AUD)'}
          </MenuItem>
          <MenuItem value="price-desc">
            {includeShipping ? 'Highest Landed Price (AUD)' : 'Highest Base Price (AUD)'}
          </MenuItem>
          <MenuItem value="retailer">Retailer (A–Z)</MenuItem>
        </TextField>
      </Paper>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Catalogue Item &amp; Listing</TableCell>
              <TableCell>Retailer</TableCell>
              <TableCell>Condition</TableCell>
              <TableCell align="right">
                {includeShipping ? 'Total Landed (AUD)' : 'Base Asking (AUD)'}
              </TableCell>
              <TableCell>Est. Market Band (Low · Med · High)</TableCell>
              <TableCell align="right">Details</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sortedListings.map(({ listing, item, retailer, marketEstimate }) => {
              const shippingCost = listing.shippingPrice ?? 0;
              const displayedPrice = includeShipping
                ? listing.askingPrice + shippingCost
                : listing.askingPrice;

              return (
                <TableRow key={listing.id} hover>
                  <TableCell>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                      <Box
                        sx={{
                          width: 76,
                          flexShrink: 0,
                          borderRadius: 1,
                          overflow: 'hidden',
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <CollectibleImage src={item.images[0]} fallbackSrc={item.images[1]} alt={item.name} height={46} showMockBadge={false} />
                      </Box>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {listing.title}
                        </Typography>
                        <Stack direction="row" spacing={0.75} sx={{ mt: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
                          <Chip label={CATEGORY_LABELS[item.category]} size="small" variant="outlined" />
                          {listing.isMockData && (
                            <Chip label="Mock" size="small" color="warning" variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />
                          )}
                          <Typography variant="caption" color="text.secondary">
                            Canonical: {item.name}
                          </Typography>
                        </Stack>
                      </Box>
                    </Stack>
                  </TableCell>

                  <TableCell>
                    <Typography variant="body2">{retailer?.name ?? 'Unknown'}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Region: {listing.region}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Chip label={listing.condition} size="small" color="primary" sx={{ mr: 0.5 }} />
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      {listing.completeness}
                    </Typography>
                  </TableCell>

                  <TableCell align="right">
                    <Typography variant="body2" sx={{ fontWeight: 800, fontFamily: 'monospace', color: includeShipping ? 'primary.main' : 'text.primary' }}>
                      {formatCurrency(displayedPrice, listing.currency)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', display: 'block' }}>
                      {includeShipping
                        ? `${formatCurrency(listing.askingPrice)} + ${
                            listing.shippingPrice !== null ? formatCurrency(listing.shippingPrice) : 'TBD'
                          } ship`
                        : listing.shippingPrice !== null
                        ? `+ ${formatCurrency(listing.shippingPrice)} ship excl.`
                        : '+ Shipping TBD'}
                    </Typography>
                  </TableCell>

                  <TableCell sx={{ minWidth: 210 }}>
                    {marketEstimate ? (
                      <MarketRangeGauge
                        low={marketEstimate.estimatedLow}
                        median={marketEstimate.estimatedMedian}
                        high={marketEstimate.estimatedHigh}
                        askingPrice={displayedPrice}
                        currency={marketEstimate.currency}
                        compact
                      />
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        No market estimate yet
                      </Typography>
                    )}
                  </TableCell>

                  <TableCell align="right">
                    <Link href={`/items/${item.slug}`} style={{ textDecoration: 'none' }}>
                      <Button size="small" variant="outlined">
                        Compare
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
