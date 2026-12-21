import { describe, expect, it } from 'vitest';
import { assignSecretSanta, DrawError } from './draw.service.js';

function makeParticipants(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `user-${index + 1}`,
    name: `Учасник ${index + 1}`,
  }));
}

describe('assignSecretSanta', () => {
  it.each([0, 1, 2])('throws DrawError when there are %i participants', (count) => {
    const participants = makeParticipants(count);

    expect(() => assignSecretSanta(participants)).toThrowError(DrawError);
    try {
      assignSecretSanta(participants);
    } catch (err) {
      expect(err).toBeInstanceOf(DrawError);
      expect((err as DrawError).code).toBe('INSUFFICIENT_PARTICIPANTS');
    }
  });

  it('throws DrawError when duplicate participant IDs are provided', () => {
    const participants = [
      { id: 'dup-1', name: 'Олег' },
      { id: 'dup-1', name: 'Анна' },
      { id: 'user-3', name: 'Іван' },
    ];

    expect(() => assignSecretSanta(participants)).toThrowError(DrawError);
  });

  it('does not mutate the input array', () => {
    const participants = makeParticipants(5);
    const snapshot = [...participants];

    assignSecretSanta(participants);

    expect(participants).toEqual(snapshot);
  });

  it.each([3, 10, 50])(
    'creates a valid single-cycle derangement for %i participants across multiple runs',
    (count) => {
      const participants = makeParticipants(count);

      for (let run = 0; run < 100; run++) {
        const pairs = assignSecretSanta(participants);

        expect(pairs).toHaveLength(count);

        const givers = new Set<string>();
        const receivers = new Set<string>();
        const nextMap = new Map<string, string>();

        for (const { giver, receiver } of pairs) {
          // Ніхто не дарує сам собі
          expect(giver.id).not.toBe(receiver.id);

          givers.add(giver.id);
          receivers.add(receiver.id);
          nextMap.set(giver.id, receiver.id);
        }

        // Кожен дарує рівно 1 раз і отримує рівно 1 раз
        expect(givers.size).toBe(count);
        expect(receivers.size).toBe(count);

        // Перевірка, що це єдине замкнуте коло довжиною count
        const visited = new Set<string>();
        let current = participants[0].id;
        for (let step = 0; step < count; step++) {
          visited.add(current);
          current = nextMap.get(current)!;
        }
        expect(visited.size).toBe(count);
        expect(current).toBe(participants[0].id);
      }
    },
  );
});
