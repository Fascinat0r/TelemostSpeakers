export interface StorageRepository<T> {
  get(key: string): Promise<T | null>;
  set(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
}

export class LocalStorageRepository<T> implements StorageRepository<T> {
  async get(_key: string): Promise<T | null> { return null; }
  async set(_key: string, _value: T): Promise<void> {}
  async remove(_key: string): Promise<void> {}
}
