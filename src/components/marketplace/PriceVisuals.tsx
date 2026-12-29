'use client';

import { Box, Typography, Stack, Tooltip, useTheme } from '@mui/material';
import type { CompletedSaleRecord, CurrencyCode } from '@/types/collectibles';
import { formatCurrency } from '@/utils/formatters';

interface MarketRangeGaugeProps {
  low: number;
  median: number;
  high: number;
  askingPrice?: number;
  currency?: CurrencyCode;
  compact?: boolean;
}

export function MarketRangeGauge({
  low,
  median,
  high,
  askingPrice,
  currency = 'AUD',
  compact = false,
}: MarketRangeGaugeProps) {
  const theme = useTheme();

  const minBound = Math.min(low, askingPrice ?? low) * 0.92;
  const maxBound = Math.max(high, askingPrice ?? high) * 1.08;
  const span = Math.max(maxBound - minBound, 1);

  const toPercent = (val: number) =>
    Math.min(100, Math.max(0, ((val - minBound) / span) * 100));

  const lowPct = toPercent(low);
  const medianPct = toPercent(median);
  const highPct = toPercent(high);
  const askingPct = askingPrice !== undefined ? toPercent(askingPrice) : null;

  const isGoodDeal = askingPrice !== undefined && askingPrice <= median;

  return (
    <Box sx={{ width: '100%', minWidth: compact ? 160 : 220 }}>
      {!compact && (
        <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.75 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
            Low: {formatCurrency(low, currency)}
          </Typography>
          <Typography variant="caption" color="primary.main" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
            Median: {formatCurrency(median, currency)}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
            High: {formatCurrency(high, currency)}
          </Typography>
        </Stack>
      )}

      {/* Track */}
      <Box
        sx={{
          position: 'relative',
          height: compact ? 8 : 10,
          borderRadius: 5,
          bgcolor: 'rgba(148, 163, 184, 0.16)',
          my: compact ? 0.5 : 1,
        }}
      >
        {/* Estimated Low-to-High Band */}
        <Box
          sx={{
            position: 'absolute',
            left: `${lowPct}%`,
            width: `${Math.max(highPct - lowPct, 4)}%`,
            top: 0,
            bottom: 0,
            borderRadius: 5,
            bgcolor: theme.palette.primary.main,
            opacity: 0.32,
          }}
        />

        {/* Median Tick */}
        <Tooltip title={`Estimated Median: ${formatCurrency(median, currency)}`}>
          <Box
            sx={{
              position: 'absolute',
              left: `${medianPct}%`,
              top: -3,
              bottom: -3,
              width: 2.5,
              bgcolor: theme.palette.primary.main,
              transform: 'translateX(-50%)',
              borderRadius: 1,
            }}
          />
        </Tooltip>

        {/* Active Asking Price Marker */}
        {askingPct !== null && askingPrice !== undefined && (
          <Tooltip
            title={`Active Asking: ${formatCurrency(askingPrice, currency)} (${
              isGoodDeal ? 'At or below median' : 'Above median'
            })`}
          >
            <Box
              sx={{
                position: 'absolute',
                left: `${askingPct}%`,
                top: '50%',
                width: compact ? 11 : 13,
                height: compact ? 11 : 13,
                borderRadius: '50%',
                bgcolor: isGoodDeal ? theme.palette.success.main : theme.palette.secondary.main,
                border: `2px solid ${theme.palette.background.paper}`,
                transform: 'translate(-50%, -50%)',
                boxShadow: '0 0 8px rgba(0,0,0,0.6)',
              }}
            />
          </Tooltip>
        )}
      </Box>

      {compact && (
        <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', fontSize: '0.68rem' }}>
            {formatCurrency(low, currency)}
          </Typography>
          <Typography variant="caption" color="primary.main" sx={{ fontFamily: 'monospace', fontSize: '0.68rem', fontWeight: 700 }}>
            Med {formatCurrency(median, currency)}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', fontSize: '0.68rem' }}>
            {formatCurrency(high, currency)}
          </Typography>
        </Stack>
      )}
    </Box>
  );
}

interface SalesPriceSparklineProps {
  sales: CompletedSaleRecord[];
}

export function SalesPriceSparkline({ sales }: SalesPriceSparklineProps) {
  const theme = useTheme();

  if (sales.length === 0) {
    return null;
  }

  const sorted = [...sales].sort((a, b) => a.soldDate.localeCompare(b.soldDate));
  const width = 280;
  const height = 74;
  const padX = 14;
  const padY = 14;

  const prices = sorted.map((s) => s.soldPrice);
  const minPrice = Math.min(...prices) * 0.9;
  const maxPrice = Math.max(...prices) * 1.1;
  const priceSpan = Math.max(maxPrice - minPrice, 1);

  const points = sorted.map((sale, idx) => {
    const x =
      sorted.length === 1
        ? width / 2
        : padX + (idx / (sorted.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((sale.soldPrice - minPrice) / priceSpan) * (height - padY * 2);
    return { x, y, sale };
  });

  const polylineStr = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaStr =
    points.length > 1
      ? `${points[0].x},${height - 4} ${polylineStr} ${points[points.length - 1].x},${height - 4}`
      : '';

  return (
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
        Confirmed Sale Price Trend ({sorted.length} {sorted.length === 1 ? 'record' : 'records'})
      </Typography>
      <Box
        component="svg"
        viewBox={`0 0 ${width} ${height}`}
        sx={{
          width: '100%',
          maxWidth: 320,
          height: 74,
          bgcolor: 'rgba(11, 15, 25, 0.45)',
          borderRadius: 1.5,
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        {areaStr && (
          <polygon
            points={areaStr}
            fill={theme.palette.primary.main}
            fillOpacity={0.14}
          />
        )}
        {points.length > 1 && (
          <polyline
            fill="none"
            stroke={theme.palette.primary.main}
            strokeWidth={2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylineStr}
          />
        )}
        {points.map(({ x, y, sale }) => (
          <g key={sale.id}>
            <circle
              cx={x}
              cy={y}
              r={4}
              fill={theme.palette.secondary.main}
              stroke={theme.palette.background.paper}
              strokeWidth={1.5}
            />
          </g>
        ))}
      </Box>
    </Box>
  );
}
