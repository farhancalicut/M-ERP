import { DEMO_STORAGE_KEY } from "./config";
import {
  cloneValue,
  createSeedCollections,
  DemoCollectionsMap,
  rehydrateValue,
  serializeDemoCollections,
} from "./seedData";

type StoreListener = () => void;

class DemoStore {
  private collections: DemoCollectionsMap | null = null;
  private listeners: Set<StoreListener> = new Set();

  private ensureLoaded(): DemoCollectionsMap {
    if (this.collections) return this.collections;

    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          this.collections = rehydrateValue(parsed) as DemoCollectionsMap;
          return this.collections;
        }
      } catch {
        // Fallback to fresh seed if localStorage is corrupt or unavailable
      }
    }

    this.collections = createSeedCollections();
    this.persist();
    return this.collections;
  }

  private persist(): void {
    if (typeof window === "undefined" || !this.collections) return;
    try {
      window.localStorage.setItem(
        DEMO_STORAGE_KEY,
        serializeDemoCollections(this.collections)
      );
    } catch {
      // Ignore storage quota errors in restricted/incognito environments
    }
  }

  notify(): void {
    this.persist();
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getCollection(path: string): Record<string, Record<string, unknown>> {
    const db = this.ensureLoaded();
    if (!db[path]) {
      db[path] = {};
    }
    return db[path];
  }

  getDocData(collectionPath: string, id: string): Record<string, unknown> | undefined {
    const col = this.getCollection(collectionPath);
    const raw = col[id];
    return raw ? cloneValue(raw) : undefined;
  }

  setDocRaw(collectionPath: string, id: string, data: Record<string, unknown>): void {
    const col = this.getCollection(collectionPath);
    col[id] = cloneValue(data);
  }

  deleteDocRaw(collectionPath: string, id: string): void {
    const col = this.getCollection(collectionPath);
    delete col[id];
  }

  reset(): void {
    this.collections = createSeedCollections();
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(DEMO_STORAGE_KEY);
        Object.keys(window.sessionStorage).forEach((key) => {
          if (key.startsWith("hikma_startup_")) {
            window.sessionStorage.removeItem(key);
          }
        });
      } catch {
        // Ignore storage errors
      }
    }
    this.notify();
  }
}

export const demoStore = new DemoStore();
