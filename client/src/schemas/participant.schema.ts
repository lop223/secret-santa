import z from 'zod';

export const addParticipantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: 'Імʼя учасника є обовʼязковим' })
    .max(100, { error: 'Імʼя занадто довге (макс. 100 символів)' }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Некоректний формат email' })),
});

export const myParticipationSchema = z.object({
  wishlist: z
    .string()
    .trim()
    .max(500, { error: 'Побажання занадто довге (макс. 500 символів)' })
    .transform((val) => (val === '' ? null : val)),
});

export type AddParticipantFormData = z.infer<typeof addParticipantSchema>;
export type myParticipationFormData = z.infer<typeof myParticipationSchema>;
