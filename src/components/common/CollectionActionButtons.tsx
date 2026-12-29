'use client';

import { useState } from 'react';
import {
  Button,
  IconButton,
  Stack,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
} from '@mui/material';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder';
import { useCollection } from '@/context/CollectionProvider';

interface CollectionActionButtonsProps {
  itemId: string;
  itemName: string;
  defaultEstimatedPrice?: number;
  compact?: boolean;
}

const CONDITIONS = ['Sealed', 'New', 'Opened', 'Used', 'Refurbished'];
const COMPLETENESS_OPTIONS = [
  'Complete in Box',
  'Boxed with Manual',
  'Complete with Accessories',
  'Board Only',
  'Loose Complete',
  'Standard Case',
];

export default function CollectionActionButtons({
  itemId,
  itemName,
  defaultEstimatedPrice = 0,
  compact = false,
}: CollectionActionButtonsProps) {
  const { isOwned, isWatchlisted, addToVault, removeFromVault, toggleWatchlist } = useCollection();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [condition, setCondition] = useState('Used');
  const [completeness, setCompleteness] = useState('Complete in Box');
  const [purchasePrice, setPurchasePrice] = useState(defaultEstimatedPrice.toString());

  const owned = isOwned(itemId);
  const watchlisted = isWatchlisted(itemId);

  const handleSaveVault = () => {
    const numericPrice = Math.max(0, Number.parseFloat(purchasePrice) || 0);
    addToVault({
      itemId,
      condition,
      completeness,
      purchasePriceAUD: numericPrice,
    });
    setDialogOpen(false);
  };

  return (
    <>
      {compact ? (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title={owned ? 'In Your Vault (Click to Remove)' : 'Add to My Vault'}>
            <IconButton
              size="small"
              color={owned ? 'success' : 'default'}
              onClick={() => (owned ? removeFromVault(itemId) : setDialogOpen(true))}
            >
              {owned ? <Inventory2Icon fontSize="small" /> : <Inventory2OutlinedIcon fontSize="small" />}
            </IconButton>
          </Tooltip>

          <Tooltip title={watchlisted ? 'Remove from Watchlist' : 'Add to Watchlist'}>
            <IconButton
              size="small"
              color={watchlisted ? 'secondary' : 'default'}
              onClick={() => toggleWatchlist(itemId)}
            >
              {watchlisted ? <BookmarkIcon fontSize="small" /> : <BookmarkBorderIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Stack>
      ) : (
        <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button
            variant={owned ? 'contained' : 'outlined'}
            color={owned ? 'success' : 'primary'}
            size="small"
            startIcon={owned ? <Inventory2Icon /> : <Inventory2OutlinedIcon />}
            onClick={() => (owned ? removeFromVault(itemId) : setDialogOpen(true))}
          >
            {owned ? 'Owned in Vault (Remove)' : 'Add to My Vault'}
          </Button>

          <Button
            variant={watchlisted ? 'contained' : 'outlined'}
            color="secondary"
            size="small"
            startIcon={watchlisted ? <BookmarkIcon /> : <BookmarkBorderIcon />}
            onClick={() => toggleWatchlist(itemId)}
          >
            {watchlisted ? 'Watchlisted' : 'Add to Watchlist'}
          </Button>
        </Stack>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Log Item in Personal Vault</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Collectible" value={itemName} disabled size="small" fullWidth />

            <TextField
              select
              label="Owned Condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              size="small"
              fullWidth
            >
              {CONDITIONS.map((opt) => (
                <MenuItem key={opt} value={opt}>
                  {opt}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              label="Completeness"
              value={completeness}
              onChange={(e) => setCompleteness(e.target.value)}
              size="small"
              fullWidth
            >
              {COMPLETENESS_OPTIONS.map((opt) => (
                <MenuItem key={opt} value={opt}>
                  {opt}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="Purchase Price Paid (AUD)"
              type="number"
              slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              size="small"
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveVault}>
            Save to Vault
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
