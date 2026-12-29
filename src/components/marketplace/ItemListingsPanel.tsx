'use client';

import { useState } from 'react';
import {
  Paper,
  Typography,
  Stack,
  Switch,
  FormControlLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
} from '@mui/material';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import type { ProductListing, Retailer } from '@/types/collectibles';
import { formatCurrency } from '@/utils/formatters';

interface ItemListingsPanelProps {
  listings: Array<{ listing: ProductListing; retailer: Retailer | undefined }>;
}

export default function ItemListingsPanel({ listings }: ItemListingsPanelProps) {
  const [includeShipping, setIncludeShipping] = useState<boolean>(true);

  const sorted = [...listings].sort((a, b) => {
    const aTotal = a.listing.askingPrice + (includeShipping ? (a.listing.shippingPrice ?? 0) : 0);
    const bTotal = b.listing.askingPrice + (includeShipping ? (b.listing.shippingPrice ?? 0) : 0);
    return aTotal - bTotal;
  });

  return (
    <Paper variant="outlined" sx={{ p: 3, mb: 5 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2, gap: 1 }}
      >
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          Current Retailer Asking Listings ({listings.length})
        </Typography>

        {listings.length > 0 && (
          <FormControlLabel
            control={
              <Switch
                checked={includeShipping}
                onChange={(e) => setIncludeShipping(e.target.checked)}
                size="small"
                color="primary"
              />
            }
            label={
              <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                <LocalShippingOutlinedIcon fontSize="small" color={includeShipping ? 'primary' : 'disabled'} />
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  Include AU Shipping (Landed)
                </Typography>
              </Stack>
            }
          />
        )}
      </Stack>

      {sorted.length > 0 ? (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Retailer</TableCell>
                <TableCell>Listing Title</TableCell>
                <TableCell>Condition &amp; Completeness</TableCell>
                <TableCell align="right">Base Ask</TableCell>
                <TableCell align="right">Shipping</TableCell>
                <TableCell align="right">
                  {includeShipping ? 'Landed Total' : 'Selected Total'}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sorted.map(({ listing, retailer }, idx) => {
                const total =
                  listing.askingPrice + (includeShipping ? (listing.shippingPrice ?? 0) : 0);

                return (
                  <TableRow key={listing.id} hover>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <Typography variant="body2">{retailer?.name ?? 'Unknown Retailer'}</Typography>
                        {idx === 0 && sorted.length > 1 && (
                          <Chip label="Lowest" size="small" color="success" variant="outlined" />
                        )}
                        {listing.isMockData && (
                          <Chip label="Mock" size="small" color="warning" variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell>{listing.title}</TableCell>
                    <TableCell>
                      {listing.condition} ({listing.completeness})
                    </TableCell>
                    <TableCell align="right" sx={{ fontFamily: 'monospace' }}>
                      {formatCurrency(listing.askingPrice, listing.currency)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontFamily: 'monospace' }}>
                      {listing.shippingPrice !== null
                        ? formatCurrency(listing.shippingPrice, listing.currency)
                        : 'TBD'}
                    </TableCell>
                    <TableCell align="right" sx={{ fontFamily: 'monospace', fontWeight: 800, color: 'primary.main' }}>
                      {formatCurrency(total, listing.currency)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography variant="body2" color="text.secondary">
          No active retail listings recorded for this item yet.
        </Typography>
      )}
    </Paper>
  );
}
