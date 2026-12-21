import { describe, expect, it } from 'vitest';
import { createRoomSchema } from './room.schema.js';

describe('createRoomSchema', () => {
  it('validates and trims valid room data', () => {
    const result = createRoomSchema.safeParse({
      name: '  Офіс 2026  ',
      budget: '  500 грн  ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        name: 'Офіс 2026',
        budget: '500 грн',
      });
    }
  });

  it('converts empty budget string to undefined', () => {
    const result = createRoomSchema.safeParse({
      name: 'Друзі',
      budget: '   ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        name: 'Друзі',
        budget: undefined,
      });
    }
  });

  it('rejects empty room name', () => {
    expect(createRoomSchema.safeParse({ name: '   ' }).success).toBe(false);
  });
});
