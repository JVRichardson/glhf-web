import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import type {
  Character,
  CollectibleItem,
  Franchise,
  Manufacturer,
} from '@/types/collectibles';

export interface CharacterWithContext {
  character: Character;
  franchises: Franchise[];
  itemCount: number;
}

export interface CharacterDetailBundle {
  character: Character;
  franchises: Franchise[];
  items: CollectibleItem[];
}

export interface ManufacturerWithCount {
  manufacturer: Manufacturer;
  itemCount: number;
  categories: string[];
}

export interface ManufacturerDetailBundle {
  manufacturer: Manufacturer;
  franchises: Franchise[];
  items: CollectibleItem[];
}

export const entityDirectoryService = {
  async getAllCharactersWithContext(): Promise<CharacterWithContext[]> {
    const [characters, franchises, counts] = await Promise.all([
      collectiblesRepository.getAllCharacters(),
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getCharacterItemCounts(),
    ]);
    const franchiseById = new Map(franchises.map((f) => [f.id, f]));

    return characters.map((character) => ({
      character,
      franchises: character.franchiseIds
        .map((id) => franchiseById.get(id))
        .filter((f): f is Franchise => Boolean(f)),
      itemCount: counts[character.id] ?? 0,
    }));
  },

  async getCharacterDetailBySlug(slug: string): Promise<CharacterDetailBundle | null> {
    const character = await collectiblesRepository.getCharacterBySlug(slug);
    if (!character) return null;

    const [franchises, { items }] = await Promise.all([
      collectiblesRepository.getFranchisesByIds(character.franchiseIds),
      collectiblesRepository.searchItems({ characterId: character.id, sort: 'name_asc' }),
    ]);

    return {
      character,
      franchises,
      items,
    };
  },

  async getAllManufacturersWithCounts(): Promise<ManufacturerWithCount[]> {
    const [manufacturers, countMap] = await Promise.all([
      collectiblesRepository.getAllManufacturers(),
      collectiblesRepository.getManufacturerItemCounts(),
    ]);

    return manufacturers
      .map((manufacturer) => {
        const entry = countMap[manufacturer.id];
        return {
          manufacturer,
          itemCount: entry?.count ?? 0,
          categories: entry?.subcategories ?? [],
        };
      })
      .sort((a, b) => b.itemCount - a.itemCount);
  },

  async getManufacturerDetailBySlug(slug: string): Promise<ManufacturerDetailBundle | null> {
    const manufacturer = await collectiblesRepository.getManufacturerBySlug(slug);
    if (!manufacturer) return null;

    const { items: mfrItems } = await collectiblesRepository.searchItems({
      manufacturerId: manufacturer.id,
      sort: 'name_asc',
    });
    const franchiseIds = Array.from(new Set(mfrItems.flatMap((i) => i.franchiseIds)));
    const franchises = await collectiblesRepository.getFranchisesByIds(franchiseIds);

    return {
      manufacturer,
      franchises,
      items: mfrItems,
    };
  },
};
