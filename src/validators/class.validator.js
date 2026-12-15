import { z } from 'zod';

const httpsUrl = z
  .string()
  .url()
  .refine(
    (value) => value.startsWith('https://'),
    'A valid HTTPS URL is required.'
  );

const classFields = {
  title: z.string().trim().min(3).max(150),

  description: z.string().trim().min(10).max(5000),

  category: z.string().trim().min(2).max(100),

  grade: z.string().trim().max(80),

  subject: z.string().trim().min(2).max(100),

  difficulty: z.enum([
    'Beginner',
    'Intermediate',
    'Advanced',
  ]),

  thumbnail: z.union([
    httpsUrl,
    z.literal(''),
  ]),
};

export const createClassSchema = z.object({
  ...classFields,

  grade: classFields.grade.default(''),

  difficulty: classFields.difficulty.default('Beginner'),

  thumbnail: classFields.thumbnail.default(''),
});

export const updateClassSchema = z
  .object(classFields)
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided.'
  );

export const createModuleSchema = z.object({
  title: z.string().trim().min(2).max(150),
});