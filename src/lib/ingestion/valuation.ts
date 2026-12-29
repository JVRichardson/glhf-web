import type { CurrencyCode } from '@/types/collectibles';

export interface SaleSample {
  id: string;
  soldPrice: number;
  currency: CurrencyCode;
  condition: string;
  completeness: string;
  soldDate: string; // YYYY-MM-DD
  isMockData?: boolean;
}

export interface ComputedTier {
  tierLabel: string;
  completenessNote: string;
  estimatedMedian: number;
  sampleCount: number;
}

export interface ComputedEstimate {
  currency: CurrencyCode;
  condition: string;
  completeness: string;
  estimatedLow: number;
  estimatedMedian: number;
  estimatedHigh: number;
  comparableSalesCount: number;
  outlierIds: string[];
  calculationMethod: string;
  hasOnlyMockSales: boolean;
  tiers: ComputedTier[];
}

export interface ListingSnapshot {
  askingPrice: number;
  shippingPrice: number | null;
  inStock: boolean;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower);
}

/**
 * Flags statistical price outliers using the standard Tukey 1.5 * IQR fence.
 * Skips outlier trimming when fewer than 4 samples exist so small markets aren't distorted.
 */
export function partitionOutliers(sales: SaleSample[]): {
  inliers: SaleSample[];
  outliers: SaleSample[];
} {
  if (sales.length < 4) {
    return { inliers: sales, outliers: [] };
  }

  const sortedPrices = sales.map((s) => s.soldPrice).sort((a, b) => a - b);
  const q1 = percentile(sortedPrices, 0.25);
  const q3 = percentile(sortedPrices, 0.75);
  const iqr = q3 - q1;

  if (iqr === 0) {
    return { inliers: sales, outliers: [] };
  }

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;

  const inliers: SaleSample[] = [];
  const outliers: SaleSample[] = [];

  for (const sale of sales) {
    if (sale.soldPrice < lowerFence || sale.soldPrice > upperFence) {
      outliers.push(sale);
    } else {
      inliers.push(sale);
    }
  }

  if (inliers.length === 0) {
    return { inliers: sales, outliers: [] };
  }

  return { inliers, outliers };
}

/**
 * Computes a market valuation estimate strictly from confirmed completed sales.
 * Active asking listings are never accepted by this function.
 */
export function computeMarketEstimateFromSales(
  sales: SaleSample[],
  options: {
    currency: CurrencyCode;
    windowDays?: number;
    referenceDate?: Date;
  }
): ComputedEstimate | null {
  const windowDays = options.windowDays ?? 365;
  const refTime = (options.referenceDate ?? new Date()).getTime();
  const cutoffMs = refTime - windowDays * 24 * 60 * 60 * 1000;

  const eligible = sales.filter((s) => {
    if (s.currency !== options.currency) return false;
    if (!Number.isFinite(s.soldPrice) || s.soldPrice <= 0) return false;
    const saleMs = Date.parse(`${s.soldDate}T00:00:00Z`);
    return !Number.isNaN(saleMs) && saleMs >= cutoffMs;
  });

  if (eligible.length === 0) return null;

  const { inliers, outliers } = partitionOutliers(eligible);
  const sortedPrices = inliers.map((s) => s.soldPrice).sort((a, b) => a - b);

  const estimatedLow = roundMoney(
    inliers.length >= 4 ? percentile(sortedPrices, 0.25) : sortedPrices[0]
  );
  const estimatedMedian = roundMoney(percentile(sortedPrices, 0.5));
  const estimatedHigh = roundMoney(
    inliers.length >= 4 ? percentile(sortedPrices, 0.75) : sortedPrices[sortedPrices.length - 1]
  );

  // Pick the most frequent (condition, completeness) bucket as the primary scope label
  const bucketCounts = new Map<string, { condition: string; completeness: string; prices: number[] }>();
  for (const sale of inliers) {
    const key = `${sale.condition}|||${sale.completeness}`;
    const existing = bucketCounts.get(key);
    if (existing) {
      existing.prices.push(sale.soldPrice);
    } else {
      bucketCounts.set(key, {
        condition: sale.condition,
        completeness: sale.completeness,
        prices: [sale.soldPrice],
      });
    }
  }

  const buckets = Array.from(bucketCounts.values()).sort((a, b) => b.prices.length - a.prices.length);
  const primary = buckets[0];

  const tiers: ComputedTier[] = buckets
    .map((bucket) => {
      const sorted = [...bucket.prices].sort((a, b) => a - b);
      return {
        tierLabel: bucket.condition,
        completenessNote: bucket.completeness,
        estimatedMedian: roundMoney(percentile(sorted, 0.5)),
        sampleCount: sorted.length,
      };
    })
    .sort((a, b) => a.estimatedMedian - b.estimatedMedian);

  return {
    currency: options.currency,
    condition: primary.condition,
    completeness: primary.completeness,
    estimatedLow,
    estimatedMedian,
    estimatedHigh,
    comparableSalesCount: inliers.length,
    outlierIds: outliers.map((s) => s.id),
    calculationMethod: `iqr_trimmed_median_${windowDays}d`,
    hasOnlyMockSales: inliers.every((s) => s.isMockData === true),
    tiers,
  };
}

/**
 * Returns true only when an observed listing's price, shipping, or stock changed.
 * Keeps `price_observations` append-only and compact during scheduled polling.
 */
export function hasListingSnapshotChanged(
  previous: ListingSnapshot | null,
  next: ListingSnapshot
): boolean {
  if (!previous) return true;
  return (
    roundMoney(previous.askingPrice) !== roundMoney(next.askingPrice) ||
    (previous.shippingPrice === null ? null : roundMoney(previous.shippingPrice)) !==
      (next.shippingPrice === null ? null : roundMoney(next.shippingPrice)) ||
    previous.inStock !== next.inStock
  );
}
