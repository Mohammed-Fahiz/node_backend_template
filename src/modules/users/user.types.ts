import type { UserRow } from '@db/schema/users.js';

export type UserEntity = UserRow;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
