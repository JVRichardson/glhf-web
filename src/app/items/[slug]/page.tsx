import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  Container,
  Typography,
  Chip,
  Stack,
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Divider,
  Box,
} from '@mui/material';
import { getCachedItemDetail } from '@/lib/cache/catalogueCache';
import ItemCard from '@/components/catalogue/ItemCard';
import ItemImageGallery from '@/components/catalogue/ItemImageGallery';
import TrailerEmbed from '@/components/catalogue/TrailerEmbed';
import { DetailHeaderSkeleton } from '@/components/common/SkeletonLoaders';
import { MarketRangeGauge, SalesPriceSparkline } from '@/components/marketplace/PriceVisuals';
import CollectionActionButtons from '@/components/common/CollectionActionButtons';
import ItemListingsPanel from '@/components/marketplace/ItemListingsPanel';
import MarketplaceDeepLinks from '@/components/marketplace/MarketplaceDeepLinks';
import {
  CATEGORY_LABELS,
  formatAttributeLabel,
  formatAttributeValue,
  formatCurrency,
} from '@/utils/formatters';

interface ItemDetailPageProps {
  params: Promise<{ slug: string }>;
}

async function ItemDetailContent({ params }: ItemDetailPageProps) {
  const { slug } = await params;
  const bundle = await getCachedItemDetail(slug);

  if (!bundle) {
    notFound();
  }

  const { item, franchises, characters, manufacturer, relatedItems, listings, completedSales, marketEstimate } = bundle;

  const hasMockPricing =
    Boolean(marketEstimate?.isMockData) ||
    listings.some((entry) => entry.listing.isMockData) ||
    completedSales.some((sale) => sale.isMockData);
  const pricingBadgeLabel = hasMockPricing ? 'Includes Mock Data' : 'Verified Market Records';

  const rawAttrs = item.categoryAttributes as Record<string, unknown>;
  const trailerYouTubeKey =
    typeof rawAttrs.trailerYouTubeKey === 'string' ? rawAttrs.trailerYouTubeKey : null;
  const trailerTitle =
    typeof rawAttrs.trailerTitle === 'string' ? rawAttrs.trailerTitle : undefined;
  const alternativeNames = Array.isArray(rawAttrs.alternativeNames)
    ? rawAttrs.alternativeNames.filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
    : undefined;
  const primaryBarcode =
    item.variants?.find((v) => v.skuOrBarcode)?.skuOrBarcode ?? null;
  const hiddenSpecKeys = new Set(['trailerYouTubeKey', 'trailerTitle', 'trailerUrl']);

  const lowestAskingPrice =
    listings.length > 0
      ? Math.min(...listings.map((entry) => entry.listing.askingPrice))
      : undefined;

  return (
    <>
      <Paper variant="outlined" sx={{ overflow: 'hidden', mb: 4 }}>
        <Grid container>
          <Grid
            size={{ xs: 12, sm: 5, md: 4 }}
            sx={{
              borderRight: { sm: '1px solid' },
              borderColor: { sm: 'divider' },
              bgcolor: 'background.default',
            }}
          >
            <ItemImageGallery
              images={item.images}
              imageMedia={item.imageMedia}
              variants={item.variants}
              alt={item.name}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 7, md: 8 }}>
            <Box sx={{ p: { xs: 2.5, sm: 3, md: 4 } }}>
              <Stack direction="row" spacing={1} sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.5 }}>
                <Chip label={CATEGORY_LABELS[item.category]} color="primary" size="small" />
                <Chip label={item.subcategory} variant="outlined" size="small" />
                {manufacturer && (
                  <Link href={`/manufacturers/${manufacturer.slug}`} style={{ textDecoration: 'none' }}>
                    <Chip label={`Maker: ${manufacturer.name}`} clickable size="small" />
                  </Link>
                )}
                <Chip
                  label={item.isMockData ? 'Mock Record' : item.sourceInfo.sourceName}
                  color={item.isMockData ? 'warning' : 'success'}
                  size="small"
                  variant="outlined"
                />
              </Stack>

              <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 700, fontSize: { xs: '1.5rem', md: '2.1rem' } }}>
                {item.name}
              </Typography>

              <Box sx={{ mb: 2.5 }}>
                <CollectionActionButtons
                  itemId={item.id}
                  itemName={item.name}
                  defaultEstimatedPrice={marketEstimate?.estimatedMedian ?? 0}
                />
              </Box>

              <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
                {item.description}
              </Typography>

              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 700 }}>
                    Category Specifications
                  </Typography>
                  <Stack spacing={0.75}>
                    <Typography variant="body2"><strong>Release Year:</strong> {item.releaseYear}</Typography>
                    <Typography variant="body2"><strong>Region:</strong> {item.region}</Typography>
                    {Object.entries(item.categoryAttributes)
                      .filter(([key]) => !hiddenSpecKeys.has(key))
                      .map(([key, value]) => (
                        <Typography key={key} variant="body2">
                          <strong>{formatAttributeLabel(key)}:</strong> {formatAttributeValue(value)}
                        </Typography>
                      ))}
                  </Stack>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 700 }}>
                    Franchises &amp; Characters
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
                    {franchises.map((f) => (
                      <Link key={f.id} href={`/franchises/${f.slug}`} style={{ textDecoration: 'none' }}>
                        <Chip label={`Franchise: ${f.name}`} clickable size="small" color="secondary" />
                      </Link>
                    ))}
                    {characters.map((c) => (
                      <Link key={c.id} href={`/characters/${c.slug}`} style={{ textDecoration: 'none' }}>
                        <Chip label={`Character: ${c.name}`} clickable size="small" variant="outlined" />
                      </Link>
                    ))}
                  </Stack>

                  <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 700, mt: 2 }}>
                    Identifiers &amp; Editions (Barcode / UPC / EAN / SKU / ACN)
                  </Typography>
                  {item.variants && item.variants.length > 0 ? (
                    <Stack spacing={1}>
                      {item.variants.map((variant) => (
                        <Box
                          key={variant.id}
                          sx={{
                            p: 1.25,
                            borderRadius: 1.5,
                            border: '1px solid',
                            borderColor: 'divider',
                            bgcolor: 'rgba(148, 163, 184, 0.04)',
                          }}
                        >
                          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                            <Typography variant="caption" sx={{ fontWeight: 700 }}>
                              {variant.variantName} · {variant.region}
                            </Typography>
                            {variant.imageUrl && (
                              <Chip
                                label="Dedicated Art"
                                size="small"
                                color="secondary"
                                variant="outlined"
                                sx={{ height: 18, fontSize: '0.62rem' }}
                              />
                            )}
                          </Stack>
                          <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                            {variant.skuOrBarcode && (
                              <Chip
                                label={`SKU / Barcode: ${variant.skuOrBarcode}`}
                                size="small"
                                variant="outlined"
                                sx={{ fontFamily: 'monospace', fontSize: '0.72rem' }}
                              />
                            )}
                            {variant.identifiers?.map((ident) => (
                              <Chip
                                key={`${ident.type}-${ident.value}`}
                                label={`${ident.type}: ${ident.value}`}
                                size="small"
                                color="primary"
                                variant="outlined"
                                sx={{ fontFamily: 'monospace', fontSize: '0.72rem' }}
                              />
                            ))}
                            {variant.packagingType && (
                              <Chip label={variant.packagingType} size="small" variant="outlined" />
                            )}
                          </Stack>
                        </Box>
                      ))}
                    </Stack>
                  ) : (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      No barcode, UPC/EAN, ACN, or edition SKU recorded yet for this item.
                    </Typography>
                  )}
                </Grid>
              </Grid>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {item.category === 'movies-tv' && trailerYouTubeKey && (
        <TrailerEmbed
          youtubeKey={trailerYouTubeKey}
          title={trailerTitle}
          itemName={item.name}
          fallbackBackdropUrl={item.images.find((u) => u.includes('w1280'))}
        />
      )}

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ alignItems: { sm: 'center' }, mb: 0.5 }}
      >
        <Typography variant="h5" component="h2" sx={{ fontWeight: 600 }}>
          Marketplace &amp; Valuation (AUD)
        </Typography>
        <Chip
          label={pricingBadgeLabel}
          size="small"
          color={hasMockPricing ? 'warning' : 'success'}
          variant="outlined"
          sx={{ width: 'fit-content' }}
        />
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        Asking prices, confirmed completed sales, and estimated market values are tracked separately.
      </Typography>

      {/* Condition-Tiered Price Matrix */}
      {marketEstimate?.conditionTiers && marketEstimate.conditionTiers.length > 0 && (
        <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
          <Typography variant="subtitle1" gutterBottom sx={{ fontWeight: 700 }}>
            Condition-Tiered Valuation Matrix (Estimated AUD Medians)
          </Typography>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            {marketEstimate.conditionTiers.map((tier) => (
              <Grid key={tier.tierLabel} size={{ xs: 12, sm: 4 }}>
                <Box
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'rgba(148, 163, 184, 0.04)',
                    height: '100%',
                  }}
                >
                  <Typography variant="caption" color="primary.main" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                    {tier.tierLabel}
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, fontFamily: 'monospace', my: 0.5 }}>
                    {formatCurrency(tier.estimatedMedian, marketEstimate.currency)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {tier.completenessNote} · {tier.sampleCount} {marketEstimate.isMockData ? 'mock comps' : 'verified comps'}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Paper>
      )}

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="subtitle1" gutterBottom sx={{ fontWeight: 700 }}>
              Primary Reference Market Band
            </Typography>
            {marketEstimate ? (
              <Stack spacing={1.25}>
                <Typography variant="h4" color="primary" sx={{ fontWeight: 800, fontFamily: 'monospace' }}>
                  {formatCurrency(marketEstimate.estimatedMedian, marketEstimate.currency)}
                </Typography>

                <MarketRangeGauge
                  low={marketEstimate.estimatedLow}
                  median={marketEstimate.estimatedMedian}
                  high={marketEstimate.estimatedHigh}
                  askingPrice={lowestAskingPrice}
                  currency={marketEstimate.currency}
                />

                <Typography variant="caption" color="text.secondary">
                  Baseline: {marketEstimate.condition} ({marketEstimate.completeness}) · Based on {marketEstimate.comparableSalesCount} {marketEstimate.isMockData ? 'mock sales' : 'verified sales'}
                  {lowestAskingPrice !== undefined && ` · Dot indicates lowest active base ask (${formatCurrency(lowestAskingPrice)})`}
                </Typography>
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No market estimate available yet for this item.
              </Typography>
            )}
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 7 }}>
          <Paper variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="subtitle1" gutterBottom sx={{ fontWeight: 700 }}>
              Confirmed Completed Sales (Historical)
            </Typography>
            {completedSales.length > 0 ? (
              <>
                <SalesPriceSparkline sales={completedSales} />
                <TableContainer sx={{ mt: 2 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Sold Date</TableCell>
                        <TableCell>Condition</TableCell>
                        <TableCell>Completeness</TableCell>
                        <TableCell align="right">Confirmed Sold Price</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {completedSales.map((sale) => (
                        <TableRow key={sale.id}>
                          <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{sale.soldDate}</TableCell>
                          <TableCell>{sale.condition}</TableCell>
                          <TableCell>{sale.completeness}</TableCell>
                          <TableCell align="right" sx={{ fontFamily: 'monospace' }}>
                            <strong>{formatCurrency(sale.soldPrice, sale.currency)}</strong>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No confirmed completed sale records yet.
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>

      <ItemListingsPanel listings={listings} />

      <MarketplaceDeepLinks
        itemName={item.name}
        category={item.category}
        releaseYear={item.releaseYear}
        alternativeNames={alternativeNames}
        skuOrBarcode={primaryBarcode}
      />

      {relatedItems.length > 0 && (
        <>
          <Divider sx={{ mb: 4 }} />
          <Typography variant="h5" component="h2" gutterBottom sx={{ fontWeight: 600 }}>
            Related Collectibles Across Categories
          </Typography>
          <Grid container spacing={3}>
            {relatedItems.map(({ item: relItem, relationLabel }) => (
              <Grid key={relItem.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <ItemCard item={relItem} relationBadge={relationLabel} />
              </Grid>
            ))}
          </Grid>
        </>
      )}
    </>
  );
}

export default function ItemDetailPage({ params }: ItemDetailPageProps) {
  return (
    <Container maxWidth="lg">
      <Link href="/search" style={{ textDecoration: 'none' }}>
        <Button size="small" sx={{ mb: 2 }}>
          ← Back to Search
        </Button>
      </Link>

      <Suspense fallback={<DetailHeaderSkeleton />}>
        <ItemDetailContent params={params} />
      </Suspense>
    </Container>
  );
}
