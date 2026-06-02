export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  success: false;
  message: string;
  code: string;
  errors?: unknown;
  requestId?: string;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export function successResponse<T>(data: T, meta?: Record<string, unknown>): ApiSuccess<T> {
  return meta ? { success: true, data, meta } : { success: true, data };
}

export function errorResponse(
  message: string,
  code: string,
  errors?: unknown,
  requestId?: string,
): ApiError {
  const out: ApiError = { success: false, message, code };
  if (errors !== undefined) out.errors = errors;
  if (requestId) out.requestId = requestId;
  return out;
}

export function paginatedResponse<T>(
  items: T[],
  page: number,
  pageSize: number,
  total: number,
): ApiSuccess<T[]> {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const meta: PaginationMeta = {
    page,
    pageSize,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
  return { success: true, data: items, meta: meta as unknown as Record<string, unknown> };
}
