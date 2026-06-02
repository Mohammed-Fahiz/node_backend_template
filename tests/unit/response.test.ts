import { describe, expect, it } from 'vitest';

import {
  errorResponse,
  paginatedResponse,
  successResponse,
} from '../../src/core/utils/response.js';

describe('response helpers', () => {
  it('wraps success payload', () => {
    expect(successResponse({ a: 1 })).toEqual({ success: true, data: { a: 1 } });
  });

  it('builds error envelope', () => {
    const err = errorResponse('nope', 'INTERNAL_ERROR');
    expect(err.success).toBe(false);
    expect(err.code).toBe('INTERNAL_ERROR');
  });

  it('computes pagination meta', () => {
    const res = paginatedResponse([1, 2, 3], 2, 3, 10);
    expect(res.success).toBe(true);
    expect(res.meta).toMatchObject({
      page: 2,
      pageSize: 3,
      total: 10,
      totalPages: 4,
      hasNext: true,
      hasPrev: true,
    });
  });
});
