import z from 'zod';

export const addParticipantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: `Ім'я учасника є обов'язковим!` })
    .max(100, { error: `Ім'я занадто довге (макс. 100 символів)!` }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Некоректний формат email!' })),
  wishlist: z
    .string()
    .trim()
    .max(500, { error: 'Побажання занадто довге (макс. 500 символів)' })
    .optional()
    .transform((val) => (val === '' ? undefined : val)),
});

export type addParticipantFormData = z.infer<typeof addParticipantSchema>;
