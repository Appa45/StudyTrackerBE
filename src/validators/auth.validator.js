
import { z } from 'zod';

const email = z.string().trim().email().max(254);

const password = z.string().min(8).max(128);

// Allowed roles for public registration
export const registrationRoleSchema = z.enum([
  'student',
  'teacher',
]);

// Register validation
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password,
  role: registrationRoleSchema.default('student'),
});

// Login validation
export const loginSchema = z.object({
  email,
  password,
});

// Google login and registration validation
export const googleLoginSchema = z.object({
  credential: z.string().trim().min(1),
  role: registrationRoleSchema.default('student'),
});

export const mobileExchangeSchema = z.object({
  code: z.string().regex(/^[a-f0-9]{64}$/),
});

export const mobileSessionSchema = z.object({
  refreshToken: z.string().regex(/^[a-f0-9]{96}$/),
});

export const mobileConsumeSchema = z.object({
  code: z.string().regex(/^[a-f0-9]{64}$/),
});

export const mobileLogoutSchema = z.object({
  refreshToken: z.string().regex(/^[a-f0-9]{96}$/),
});
