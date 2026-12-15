import { z } from 'zod';

export const saveVideoSchema = z.object({
  title: z.string().trim().min(2).max(150),

  description: z.string()
    .trim()
    .max(3000)
    .default(''),

  publicId: z.string()
    .trim()
    .min(1)
    .max(500),
});