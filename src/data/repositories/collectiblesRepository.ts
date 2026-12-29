import { mockCollectiblesRepository } from './mockCollectiblesRepository';
import { postgresCollectiblesRepository } from './postgresCollectiblesRepository';
import type { CollectiblesRepository, DataSource } from './types';

export function getActiveDataSource(): DataSource {
  return process.env.DATA_SOURCE === 'postgres' ? 'postgres' : 'mock';
}

function resolveRepository(): CollectiblesRepository {
  return getActiveDataSource() === 'postgres'
    ? postgresCollectiblesRepository
    : mockCollectiblesRepository;
}

/**
 * Runtime-switched repository facade.
 * - Defaults to `mockCollectiblesRepository` (`DATA_SOURCE=mock` or unset).
 * - Switches cleanly to `postgresCollectiblesRepository` when `DATA_SOURCE=postgres`.
 * UI components and services import this facade and never depend on mock JSON or Drizzle directly.
 */
export const collectiblesRepository: CollectiblesRepository = {
  getAllItems: () => resolveRepository().getAllItems(),
  getAllFranchises: () => resolveRepository().getAllFranchises(),
  getAllCharacters: () => resolveRepository().getAllCharacters(),
  getAllManufacturers: () => resolveRepository().getAllManufacturers(),
  getAllRetailers: () => resolveRepository().getAllRetailers(),
  getAllListings: () => resolveRepository().getAllListings(),
  getAllCompletedSales: () => resolveRepository().getAllCompletedSales(),
  getAllMarketEstimates: () => resolveRepository().getAllMarketEstimates(),
  getItemIdentifiers: () => resolveRepository().getItemIdentifiers(),
  getCatalogueStats: () => resolveRepository().getCatalogueStats(),
  searchFranchisesByName: (query, limit) => resolveRepository().searchFranchisesByName(query, limit),
  getFranchisesByIds: (ids) => resolveRepository().getFranchisesByIds(ids),
  getCharactersByIds: (ids) => resolveRepository().getCharactersByIds(ids),
  getCharactersByFranchiseId: (franchiseId) =>
    resolveRepository().getCharactersByFranchiseId(franchiseId),
  getManufacturerById: (id) => resolveRepository().getManufacturerById(id),
  getRetailersByIds: (ids) => resolveRepository().getRetailersByIds(ids),
  getFranchiseItemCounts: () => resolveRepository().getFranchiseItemCounts(),
  getCharacterItemCounts: () => resolveRepository().getCharacterItemCounts(),
  getManufacturerItemCounts: () => resolveRepository().getManufacturerItemCounts(),
  getItemBySlug: (slug) => resolveRepository().getItemBySlug(slug),
  getItemsByIds: (ids) => resolveRepository().getItemsByIds(ids),
  getFranchiseBySlug: (slug) => resolveRepository().getFranchiseBySlug(slug),
  getCharacterBySlug: (slug) => resolveRepository().getCharacterBySlug(slug),
  getManufacturerBySlug: (slug) => resolveRepository().getManufacturerBySlug(slug),
  getListingsByItemId: (itemId) => resolveRepository().getListingsByItemId(itemId),
  getCompletedSalesByItemId: (itemId) => resolveRepository().getCompletedSalesByItemId(itemId),
  getMarketEstimateByItemId: (itemId) => resolveRepository().getMarketEstimateByItemId(itemId),
  searchItems: (params) => resolveRepository().searchItems(params),
};

export type { CollectiblesRepository, DataSource, ItemSearchParams, PaginatedResult } from './types';
