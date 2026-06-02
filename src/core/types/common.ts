/** Marks all properties as required and non-nullable. */
export type Strict<T> = { [K in keyof T]-?: NonNullable<T[K]> };

/** Pick only the writable (non-readonly) keys. */
export type Writable<T> = { -readonly [K in keyof T]: T[K] };

/** Deep partial. */
export type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

/** Branded primitive for nominal typing. */
export type Brand<T, B extends string> = T & { readonly __brand: B };

export type UUID = Brand<string, 'UUID'>;
