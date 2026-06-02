import type { UserRow } from '@db/schema/users.js';

import type { UserPublic } from './user.schema.js';

export function toUserPublic(row: UserRow): UserPublic {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toUserPublicList(rows: UserRow[]): UserPublic[] {
  return rows.map(toUserPublic);
}
