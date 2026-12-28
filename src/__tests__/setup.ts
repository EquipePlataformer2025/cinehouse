import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';
import { resetDemoDbForTests } from '@/services/storage/localDb';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

// Node v26 expõe um stub indefinido de localStorage sem --localstorage-file
if (typeof window !== 'undefined' && (!window.localStorage || typeof window.localStorage.clear !== 'function')) {
  Object.defineProperty(window, 'localStorage', { value: createMemoryStorage(), configurable: true });
}
if (typeof window !== 'undefined' && (!window.sessionStorage || typeof window.sessionStorage.clear !== 'function')) {
  Object.defineProperty(window, 'sessionStorage', { value: createMemoryStorage(), configurable: true });
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetDemoDbForTests();
});
