export const MIN_PARTICIPANTS = 3;

export type DrawErrorCode = 'INSUFFICIENT_PARTICIPANTS' | 'DUPLICATE_IDS';

export class DrawError extends Error {
  public readonly code: DrawErrorCode;

  constructor(message: string, code: DrawErrorCode) {
    super(message);
    this.name = 'DrawError';
    this.code = code;
  }
}

export interface SantaPair<T extends { id: string }> {
  giver: T;
  receiver: T;
}

/**
 * Розподіляє учасників за алгоритмом Саттоло.
 * Гарантує єдине замкнуте коло довжиною N, тобто жоден учасник не випаде сам собі.
 */
export function assignSecretSanta<T extends { id: string }>(
  participants: readonly T[],
  randomFn: () => number = Math.random,
): SantaPair<T>[] {
  if (participants.length < MIN_PARTICIPANTS) {
    throw new DrawError(
      `Для проведення розподілу потрібно мінімум ${MIN_PARTICIPANTS} учасники`,
      'INSUFFICIENT_PARTICIPANTS',
    );
  }

  const uniqueIds = new Set(participants.map((p) => p.id));
  if (uniqueIds.size !== participants.length) {
    throw new DrawError('Учасники повинні мати унікальні ідентифікатори', 'DUPLICATE_IDS');
  }

  const receivers = [...participants];

  for (let i = receivers.length - 1; i > 0; i--) {
    const j = Math.min(i - 1, Math.floor(randomFn() * i));
    [receivers[i], receivers[j]] = [receivers[j], receivers[i]];
  }

  return participants.map((giver, index) => ({
    giver,
    receiver: receivers[index],
  }));
}
