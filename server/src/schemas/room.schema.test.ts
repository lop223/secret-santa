import { describe, expect, it } from 'vitest';
import { addParticipantSchema, createRoomSchema } from './room.schema.js';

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

  it('rejects empty or whitespace-only room name', () => {
    const result = createRoomSchema.safeParse({ name: '   ' });

    expect(result.success).toBe(false);
  });

  it('rejects room name longer than 100 chars', () => {
    const result = createRoomSchema.safeParse({ name: 'a'.repeat(101) });

    expect(result.success).toBe(false);
  });
});

describe('addParticipantSchema', () => {
  it('validates, trims, and lowercases participant email', () => {
    const result = addParticipantSchema.safeParse({
      name: '  Олег  ',
      email: '  Oleg.Test@Example.COM  ',
      wishlist: '  Термокружка  ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        name: 'Олег',
        email: 'oleg.test@example.com',
        wishlist: 'Термокружка',
      });
    }
  });

  it('converts empty wishlist string to undefined', () => {
    const result = addParticipantSchema.safeParse({
      name: 'Анна',
      email: 'anna@example.com',
      wishlist: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.wishlist).toBeUndefined();
    }
  });

  it('rejects invalid email format', () => {
    const result = addParticipantSchema.safeParse({
      name: 'Анна',
      email: 'not-an-email',
    });

    expect(result.success).toBe(false);
  });

  it('rejects missing or empty participant name', () => {
    const result = addParticipantSchema.safeParse({
      name: '',
      email: 'anna@example.com',
    });

    expect(result.success).toBe(false);
  });

  it('rejects wishlist longer than 500 chars', () => {
    const result = addParticipantSchema.safeParse({
      name: 'Анна',
      email: 'anna@example.com',
      wishlist: 'w'.repeat(501),
    });

    expect(result.success).toBe(false);
  });
});
