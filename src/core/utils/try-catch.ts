export type AsyncFn<T> = () => Promise<T>;

export async function tryCatch<T>(fn: AsyncFn<T>): Promise<[T, null] | [null, Error]> {
  try {
    return [await fn(), null];
  } catch (error) {
    return [null, error instanceof Error ? error : new Error(String(error))];
  }
}
