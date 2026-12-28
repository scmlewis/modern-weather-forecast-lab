type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

const isBrowser = typeof window !== 'undefined';

export const createCache = (prefix: string, maxMemoryEntries = 100) => {
  const memoryCache = new Map<string, CacheEntry<unknown>>();
  const fullPrefix = `${prefix}:`;

  const getCacheKey = (key: string) => `${fullPrefix}${key}`;

  const pruneExpiredStorage = () => {
    if (!isBrowser) {
      return;
    }

    const now = Date.now();
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const storageKey = window.localStorage.key(i);
        if (!storageKey || !storageKey.startsWith(fullPrefix)) {
          continue;
        }

        const raw = window.localStorage.getItem(storageKey);
        if (!raw) {
          keysToRemove.push(storageKey);
          continue;
        }

        try {
          const parsed = JSON.parse(raw) as CacheEntry<unknown>;
          if (!parsed || typeof parsed.expiresAt !== 'number' || parsed.expiresAt <= now) {
            keysToRemove.push(storageKey);
          }
        } catch {
          keysToRemove.push(storageKey);
        }
      }

      for (const storageKey of keysToRemove) {
        window.localStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage access errors (e.g. private browsing restrictions)
    }
  };

  const read = <T,>(key: string): T | null => {
    const now = Date.now();
    const memoryEntry = memoryCache.get(key);

    if (memoryEntry) {
      if (memoryEntry.expiresAt > now) {
        return memoryEntry.value as T;
      }

      memoryCache.delete(key);
    }

    if (!isBrowser) {
      return null;
    }

    const storageKey = getCacheKey(key);
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(storageKey);
    } catch {
      return null;
    }

    if (!stored) {
      return null;
    }

    try {
      const entry = JSON.parse(stored) as CacheEntry<T>;
      if (entry && typeof entry.expiresAt === 'number' && entry.expiresAt > now) {
        memoryCache.set(key, entry);
        return entry.value;
      }

      window.localStorage.removeItem(storageKey);
    } catch {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore cleanup failure
      }
    }

    return null;
  };

  const write = <T,>(key: string, value: T, ttlMs: number) => {
    const entry: CacheEntry<T> = {
      value,
      expiresAt: Date.now() + ttlMs,
    };

    if (memoryCache.has(key)) {
      memoryCache.delete(key);
    } else if (memoryCache.size >= maxMemoryEntries) {
      const oldestKey = memoryCache.keys().next().value;
      if (oldestKey !== undefined) {
        memoryCache.delete(oldestKey);
      }
    }
    memoryCache.set(key, entry);

    if (!isBrowser) {
      return;
    }

    const storageKey = getCacheKey(key);
    const serialized = JSON.stringify(entry);

    try {
      window.localStorage.setItem(storageKey, serialized);
    } catch {
      // Likely QuotaExceededError — prune expired entries and retry once
      pruneExpiredStorage();
      try {
        window.localStorage.setItem(storageKey, serialized);
      } catch {
        // Fall back to memory cache only
      }
    }
  };

  return { read, write };
};
