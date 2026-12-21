import { z } from 'zod';

export const requestCodeSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Введіть коректний email' })),
});

export const verifyCodeSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Введіть коректний email' })),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, { error: 'Код має складатися рівно з 6 цифр' }),
});
