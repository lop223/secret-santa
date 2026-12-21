import { z } from 'zod';

export const createRoomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: 'Назва кімнати є обовʼязковою' })
    .max(100, { error: 'Назва кімнати занадто довга (макс. 100 символів)' }),
  budget: z
    .string()
    .trim()
    .max(100, { error: 'Опис бюджету занадто довгий (макс. 100 символів)' })
    .optional()
    .transform((val) => (val === '' ? undefined : val)),
});

export type CreateRoomFormData = z.infer<typeof createRoomSchema>;
