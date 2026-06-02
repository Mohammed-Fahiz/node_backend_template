import { beforeAll } from 'vitest';

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-min-32-characters-long';
  process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-min-32-characters-long';
  process.env.COOKIE_SECRET ??= 'test-cookie-secret-min-32-characters-long';
  process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@localhost:5432/app_db_test';
});
