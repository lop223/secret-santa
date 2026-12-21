import { z } from 'zod';

const emailSchema = z
  .string({ error: 'Email є обовʼязковим' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Некоректний формат email' }));

export const requestCodeSchema = z.object({
  email: emailSchema,
});

export const verifyCodeSchema = z.object({
  email: emailSchema,
  code: z
    .string({ error: 'Код підтвердження є обовʼязковим' })
    .trim()
    .regex(/^\d{6}$/, { error: 'Код має складатися з 6 цифр' }),
});

export type RequestCodeInput = z.infer<typeof requestCodeSchema>;
export type VerifyCodeInput = z.infer<typeof verifyCodeSchema>;
