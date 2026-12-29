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
    const [characters, franchises, items] = await Promise.all([
      collectiblesRepository.getAllCharacters(),
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getAllItems(),
    ]);

    return characters.map((character) => ({
      character,
      franchises: franchises.filter((f) => character.franchiseIds.includes(f.id)),
      itemCount: items.filter((item) => item.characterIds.includes(character.id)).length,
    }));
  },

  async getCharacterDetailBySlug(slug: string): Promise<CharacterDetailBundle | null> {
    const [characters, franchises, items] = await Promise.all([
      collectiblesRepository.getAllCharacters(),
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getAllItems(),
    ]);

    const character = characters.find((c) => c.slug === slug);
    if (!character) return null;

    return {
      character,
      franchises: franchises.filter((f) => character.franchiseIds.includes(f.id)),
      items: items.filter((item) => item.characterIds.includes(character.id)),
    };
  },

  async getAllManufacturersWithCounts(): Promise<ManufacturerWithCount[]> {
    const [manufacturers, items] = await Promise.all([
      collectiblesRepository.getAllManufacturers(),
      collectiblesRepository.getAllItems(),
    ]);

    return manufacturers
      .map((manufacturer) => {
        const mfrItems = items.filter((item) => item.manufacturerId === manufacturer.id);
        const categories = Array.from(new Set(mfrItems.map((i) => i.subcategory)));
        return {
          manufacturer,
          itemCount: mfrItems.length,
          categories,
        };
      })
      .sort((a, b) => b.itemCount - a.itemCount);
  },

  async getManufacturerDetailBySlug(slug: string): Promise<ManufacturerDetailBundle | null> {
    const [manufacturers, franchises, items] = await Promise.all([
      collectiblesRepository.getAllManufacturers(),
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getAllItems(),
    ]);

    const manufacturer = manufacturers.find((m) => m.slug === slug);
    if (!manufacturer) return null;

    const mfrItems = items.filter((item) => item.manufacturerId === manufacturer.id);
    const franchiseIds = new Set(mfrItems.flatMap((i) => i.franchiseIds));

    return {
      manufacturer,
      franchises: franchises.filter((f) => franchiseIds.has(f.id)),
      items: mfrItems,
    };
  },
};
