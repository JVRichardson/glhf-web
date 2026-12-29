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
    const [franchises, items] = await Promise.all([
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getAllItems(),
    ]);

    return franchises.map((franchise) => ({
      franchise,
      itemCount: items.filter((item) => item.franchiseIds.includes(franchise.id)).length,
    }));
  },

  async getFranchiseHubBySlug(slug: string): Promise<FranchiseHubBundle | null> {
    const [franchises, characters, items] = await Promise.all([
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getAllCharacters(),
      collectiblesRepository.getAllItems(),
    ]);

    const franchise = franchises.find((f) => f.slug === slug);
    if (!franchise) return null;

    const matchingItems = items.filter((item) => item.franchiseIds.includes(franchise.id));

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
      relatedFranchises: franchises.filter((f) => franchise.relatedFranchiseIds.includes(f.id)),
      characters: characters.filter((c) => c.franchiseIds.includes(franchise.id)),
      itemsByCategory,
      totalItemsCount: matchingItems.length,
    };
  },
};
