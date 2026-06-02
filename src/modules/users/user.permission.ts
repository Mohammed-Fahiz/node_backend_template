export const USER_PERMISSIONS = {
  READ: 'users:read',
  WRITE: 'users:write',
  DELETE: 'users:delete',
} as const;

export type UserPermission = (typeof USER_PERMISSIONS)[keyof typeof USER_PERMISSIONS];
