import z from 'zod';

export const addParticipantSchema = z.object({
  name: z
    .string({ error: 'Імʼя учасника є обовʼязковим' })
    .trim()
    .min(1, { error: 'Імʼя учасника не може бути порожнім' })
    .max(100, { error: 'Імʼя занадто довге (макс. 100 символів)' }),
  email: z
    .string({ error: 'Email є обовʼязковим' })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Некоректний формат email' })),
});

export const updateMyParticipationSchema = z.object({
  wishlist: z
    .string()
    .trim()
    .max(500, { error: 'Побажання занадто довге (макс. 500 символів)' })
    .nullable()
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
});

export type AddParticipantInput = z.infer<typeof addParticipantSchema>;
export type UpdateMyParticipationInput = z.infer<typeof updateMyParticipationSchema>;
