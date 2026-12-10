import type { StateStorage } from "zustand/middleware";

const memoryFallback = new Map<string, string>();

function getNativeStorage(kind: "local" | "session"): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    const storage = kind === "local" ? window.localStorage : window.sessionStorage;
    const probeKey = "__hikma_storage_probe__";
    storage.setItem(probeKey, "1");
    storage.removeItem(probeKey);
    return storage;
  } catch {
    return null;
  }
}

export function createSafeStateStorage(kind: "local" | "session"): StateStorage {
  return {
    getItem: (name: string): string | null => {
      try {
        const native = getNativeStorage(kind);
        if (native) return native.getItem(name);
      } catch {
        // Fallback to memory
      }
      return memoryFallback.get(`${kind}:${name}`) ?? null;
    },
    setItem: (name: string, value: string): void => {
      try {
        const native = getNativeStorage(kind);
        if (native) {
          native.setItem(name, value);
          return;
        }
      } catch {
        // Fallback to memory
      }
      memoryFallback.set(`${kind}:${name}`, value);
    },
    removeItem: (name: string): void => {
      try {
        const native = getNativeStorage(kind);
        if (native) {
          native.removeItem(name);
          return;
        }
      } catch {
        // Fallback to memory
      }
      memoryFallback.delete(`${kind}:${name}`);
    },
  };
}

export const safeLocalStorage = createSafeStateStorage("local");
export const safeSessionStorage = createSafeStateStorage("session");
