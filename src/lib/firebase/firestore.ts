import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import app from "./app";

// Use persistent local cache so previously-fetched documents are served from
// IndexedDB instantly on repeat page visits, eliminating most network round-trips.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
