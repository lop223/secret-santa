import { describe, expect, it } from 'vitest';
import { addParticipantSchema, updateMyParticipationSchema } from './participant.schema.js';

describe('addParticipantSchema', () => {
  it('validates, trims, and lowercases participant email', () => {
    const result = addParticipantSchema.safeParse({
      name: '  Олег  ',
      email: '  Oleg.Test@Example.COM  ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        name: 'Олег',
        email: 'oleg.test@example.com',
      });
    }
  });

  it('rejects invalid email format or empty name', () => {
    expect(addParticipantSchema.safeParse({ name: 'Анна', email: 'bad' }).success).toBe(false);
    expect(addParticipantSchema.safeParse({ name: '', email: 'anna@example.com' }).success).toBe(
      false,
    );
  });
});

describe('updateMyParticipationSchema', () => {
  it('trims wishlist and converts empty string to null', () => {
    const filled = updateMyParticipationSchema.safeParse({ wishlist: '  Книга  ' });
    expect(filled.success).toBe(true);
    if (filled.success) {
      expect(filled.data.wishlist).toBe('Книга');
    }

    const cleared = updateMyParticipationSchema.safeParse({ wishlist: '   ' });
    expect(cleared.success).toBe(true);
    if (cleared.success) {
      expect(cleared.data.wishlist).toBeNull();
    }
  });

  it('rejects wishlist longer than 500 chars', () => {
    expect(updateMyParticipationSchema.safeParse({ wishlist: 'a'.repeat(501) }).success).toBe(
      false,
    );
  });
});
