import '@testing-library/jest-dom/vitest';

// jsdom не умеет прокрутку; лента идёт к началу напечатанного куска
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};

// Node 25 подменяет localStorage jsdom своим, без файла хранилища он не работает
if (typeof window.localStorage?.setItem !== 'function') {
  const items = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
}
