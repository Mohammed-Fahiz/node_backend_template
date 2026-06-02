import { z } from 'zod';

import { userPublicSchema } from '@modules/users/user.schema.js';

export const registerBodySchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(120),
});

export const loginBodySchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

export const refreshBodySchema = z
  .object({
    refreshToken: z.string().optional(),
  })
  .optional();

export const tokenResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    accessToken: z.string(),
    refreshToken: z.string(),
    expiresIn: z.number(),
    user: userPublicSchema,
  }),
});

export const meResponseSchema = z.object({
  success: z.literal(true),
  data: userPublicSchema,
});

export const messageResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ message: z.string() }),
});

export type RegisterInput = z.infer<typeof registerBodySchema>;
export type LoginInput = z.infer<typeof loginBodySchema>;
