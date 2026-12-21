import { z } from 'zod';

const optionalTrimmedString = (maxLength: number, maxError: string) =>
  z
    .string()
    .trim()
    .max(maxLength, { error: maxError })
    .optional()
    .transform((val) => (val === '' ? undefined : val));

export const createRoomSchema = z.object({
  name: z
    .string({ error: 'Назва кімнати є обовʼязковою' })
    .trim()
    .min(1, { error: 'Назва кімнати не може бути порожньою' })
    .max(100, { error: 'Назва кімнати занадто довга (макс. 100 символів)' }),
  budget: optionalTrimmedString(100, 'Опис бюджету занадто довгий (макс. 100 символів)'),
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
