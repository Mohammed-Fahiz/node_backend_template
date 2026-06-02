import { z } from 'zod';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().optional(),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export interface PaginationParams {
  limit: number;
  offset: number;
  sortBy?: string;
  sortOrder: 'asc' | 'desc';
  search?: string;
}

export function toPaginationParams(q: PaginationQuery): PaginationParams {
  const params: PaginationParams = {
    limit: q.pageSize,
    offset: (q.page - 1) * q.pageSize,
    sortOrder: q.sortOrder,
  };
  if (q.sortBy) params.sortBy = q.sortBy;
  if (q.search) params.search = q.search;
  return params;
}
