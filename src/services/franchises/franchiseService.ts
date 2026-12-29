import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import type {
  CategorySlug,
  Character,
  CollectibleItem,
  Franchise,
} from '@/types/collectibles';

export interface FranchiseHubBundle {
  franchise: Franchise;
  relatedFranchises: Franchise[];
  characters: Character[];
  itemsByCategory: Partial<Record<CategorySlug, CollectibleItem[]>>;
  totalItemsCount: number;
}

export const franchiseService = {
  async getAllFranchisesWithCounts(): Promise<Array<{ franchise: Franchise; itemCount: number }>> {
    const [franchises, counts] = await Promise.all([
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getFranchiseItemCounts(),
    ]);

    return franchises.map((franchise) => ({
      franchise,
      itemCount: counts[franchise.id] ?? 0,
    }));
  },

  async getFranchiseHubBySlug(slug: string): Promise<FranchiseHubBundle | null> {
    const franchise = await collectiblesRepository.getFranchiseBySlug(slug);
    if (!franchise) return null;

    const [relatedFranchises, characters, { items: matchingItems }] = await Promise.all([
      collectiblesRepository.getFranchisesByIds(franchise.relatedFranchiseIds),
      collectiblesRepository.getCharactersByFranchiseId(franchise.id),
      collectiblesRepository.searchItems({ franchiseId: franchise.id, sort: 'name_asc' }),
    ]);

    const itemsByCategory = matchingItems.reduce<Partial<Record<CategorySlug, CollectibleItem[]>>>(
      (acc, item) => {
        if (!acc[item.category]) {
          acc[item.category] = [];
        }
        acc[item.category]!.push(item);
        return acc;
      },
      {}
    );

    return {
      franchise,
      relatedFranchises,
      characters,
      itemsByCategory,
      totalItemsCount: matchingItems.length,
    };
  },
};
