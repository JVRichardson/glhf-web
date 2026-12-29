import { describe, it, expect } from 'vitest';
import { entityDirectoryService } from '@/services/entities/entityDirectoryService';

describe('entityDirectoryService characters & manufacturers', () => {
  it('returns all Capcom releases across games and hardware', async () => {
    const capcom = await entityDirectoryService.getManufacturerDetailBySlug('capcom');
    expect(capcom).not.toBeNull();
    expect(capcom?.items.length).toBeGreaterThanOrEqual(4);
  });

  it('returns cross-category releases for Major Linn Kurosawa', async () => {
    const linn = await entityDirectoryService.getCharacterDetailBySlug('major-linn-kurosawa');
    expect(linn).not.toBeNull();
    expect(linn?.items.length).toBe(2);
  });
});
