import { cloneValue } from "./seedData";
import { demoStore } from "./store";
import { DemoTimestamp } from "./timestamp";

export const Timestamp = DemoTimestamp;
export type Timestamp = DemoTimestamp;

export type DocumentData = Record<string, unknown>;

export interface Firestore {
  __demoDb: true;
}

export interface DocumentReference<T = DocumentData> {
  type: "document";
  id: string;
  path: string;
  collectionPath: string;
  __phantom?: T;
}

export interface CollectionReference<T = DocumentData> {
  type: "collection";
  id: string;
  path: string;
  __phantom?: T;
}

export interface Query<T = DocumentData> {
  type: "query";
  collectionPath: string;
  constraints: QueryConstraint[];
  __phantom?: T;
}

export type WhereFilterOp =
  | "<"
  | "<="
  | "=="
  | "!="
  | ">="
  | ">"
  | "array-contains"
  | "in"
  | "array-contains-any"
  | "not-in";

export type OrderByDirection = "asc" | "desc";

export interface QueryConstraint {
  type: "where" | "orderBy" | "limit" | "startAfter";
  field?: string;
  op?: WhereFilterOp;
  value?: unknown;
  direction?: OrderByDirection;
  limitCount?: number;
  cursorValues?: unknown[];
}

export interface QueryDocumentSnapshot<T = DocumentData> {
  id: string;
  ref: DocumentReference<T>;
  exists: () => true;
  data: () => T;
}

export interface DocumentSnapshot<T = DocumentData> {
  id: string;
  ref: DocumentReference<T>;
  exists: () => boolean;
  data: () => T | undefined;
}

export interface QuerySnapshot<T = DocumentData> {
  empty: boolean;
  size: number;
  docs: QueryDocumentSnapshot<T>[];
  forEach: (callback: (result: QueryDocumentSnapshot<T>) => void) => void;
}

export interface SetOptions {
  merge?: boolean;
  mergeFields?: string[];
}

export interface Transaction {
  get: <T = DocumentData>(ref: DocumentReference<T>) => Promise<DocumentSnapshot<T>>;
  set: <T = DocumentData>(ref: DocumentReference<T>, data: T, options?: SetOptions) => Transaction;
  update: <T = DocumentData>(ref: DocumentReference<T>, data: Partial<T> | Record<string, unknown>) => Transaction;
  delete: <T = DocumentData>(ref: DocumentReference<T>) => Transaction;
}

const DOCUMENT_ID_SENTINEL = "__name__";

interface ServerTimestampToken {
  __demoSentinel: "serverTimestamp";
}

interface IncrementToken {
  __demoSentinel: "increment";
  value: number;
}

interface DeleteFieldToken {
  __demoSentinel: "deleteField";
}

type SentinelToken = ServerTimestampToken | IncrementToken | DeleteFieldToken;

function isSentinel(val: unknown): val is SentinelToken {
  return typeof val === "object" && val !== null && "__demoSentinel" in val;
}

function generateId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < 20; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function makeFirestoreError(code: string, message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

function normalizeComparable(val: unknown): unknown {
  if (val instanceof DemoTimestamp) return val.toMillis();
  if (val instanceof Date) return val.getTime();
  return val;
}

function getByPath(obj: Record<string, unknown>, docId: string, fieldPath: string): unknown {
  if (fieldPath === DOCUMENT_ID_SENTINEL) return docId;
  const parts = fieldPath.split(".");
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function setByPath(target: Record<string, unknown>, fieldPath: string, value: unknown): void {
  const parts = fieldPath.split(".");
  let cur: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]!;
    const next = cur[key];
    if (typeof next !== "object" || next === null || Array.isArray(next) || next instanceof DemoTimestamp) {
      cur[key] = {};
    }
    cur = cur[key] as Record<string, unknown>;
  }
  const lastKey = parts[parts.length - 1]!;
  if (isSentinel(value)) {
    if (value.__demoSentinel === "deleteField") {
      delete cur[lastKey];
    } else if (value.__demoSentinel === "serverTimestamp") {
      cur[lastKey] = DemoTimestamp.now();
    } else if (value.__demoSentinel === "increment") {
      const prev = typeof cur[lastKey] === "number" ? (cur[lastKey] as number) : 0;
      cur[lastKey] = prev + value.value;
    }
    return;
  }
  if (value !== undefined) {
    cur[lastKey] = resolveSentinels(value, cur[lastKey]);
  }
}

function resolveSentinels(val: unknown, existing?: unknown): unknown {
  if (isSentinel(val)) {
    if (val.__demoSentinel === "serverTimestamp") return DemoTimestamp.now();
    if (val.__demoSentinel === "increment") {
      const prev = typeof existing === "number" ? existing : 0;
      return prev + val.value;
    }
    if (val.__demoSentinel === "deleteField") return undefined;
  }
  if (val instanceof DemoTimestamp) return new DemoTimestamp(val.seconds, val.nanoseconds);
  if (val instanceof Date) return DemoTimestamp.fromDate(val);
  if (Array.isArray(val)) return val.map((item) => resolveSentinels(item));
  if (typeof val === "object" && val !== null) {
    const existingObj =
      typeof existing === "object" && existing !== null && !Array.isArray(existing)
        ? (existing as Record<string, unknown>)
        : {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v === undefined) continue;
      const resolved = resolveSentinels(v, existingObj[k]);
      if (resolved !== undefined) {
        out[k] = resolved;
      }
    }
    return out;
  }
  return val;
}

function deepMerge(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const result = cloneValue(base);
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (isSentinel(v)) {
      if (v.__demoSentinel === "deleteField") {
        delete result[k];
      } else if (v.__demoSentinel === "serverTimestamp") {
        result[k] = DemoTimestamp.now();
      } else if (v.__demoSentinel === "increment") {
        const prev = typeof result[k] === "number" ? (result[k] as number) : 0;
        result[k] = prev + v.value;
      }
      continue;
    }
    if (
      typeof v === "object" &&
      v !== null &&
      !Array.isArray(v) &&
      !(v instanceof DemoTimestamp) &&
      !(v instanceof Date) &&
      typeof result[k] === "object" &&
      result[k] !== null &&
      !Array.isArray(result[k]) &&
      !(result[k] instanceof DemoTimestamp)
    ) {
      result[k] = deepMerge(result[k] as Record<string, unknown>, v as Record<string, unknown>);
    } else {
      const resolved = resolveSentinels(v, result[k]);
      if (resolved !== undefined) {
        result[k] = resolved;
      }
    }
  }
  return result;
}

function matchesWhere(
  docId: string,
  data: Record<string, unknown>,
  constraint: QueryConstraint
): boolean {
  const rawField = getByPath(data, docId, constraint.field || "");
  const fieldVal = normalizeComparable(rawField);
  const targetVal = Array.isArray(constraint.value)
    ? constraint.value.map(normalizeComparable)
    : normalizeComparable(constraint.value);

  switch (constraint.op) {
    case "==":
      return fieldVal === targetVal;
    case "!=":
      return fieldVal !== targetVal;
    case "<":
      return fieldVal !== undefined && targetVal !== undefined && (fieldVal as number | string) < (targetVal as number | string);
    case "<=":
      return fieldVal !== undefined && targetVal !== undefined && (fieldVal as number | string) <= (targetVal as number | string);
    case ">":
      return fieldVal !== undefined && targetVal !== undefined && (fieldVal as number | string) > (targetVal as number | string);
    case ">=":
      return fieldVal !== undefined && targetVal !== undefined && (fieldVal as number | string) >= (targetVal as number | string);
    case "array-contains":
      return Array.isArray(rawField) && rawField.some((item) => normalizeComparable(item) === targetVal);
    case "array-contains-any":
      return (
        Array.isArray(rawField) &&
        Array.isArray(targetVal) &&
        rawField.some((item) => targetVal.includes(normalizeComparable(item)))
      );
    case "in":
      return Array.isArray(targetVal) && targetVal.includes(fieldVal);
    case "not-in":
      return Array.isArray(targetVal) && !targetVal.includes(fieldVal);
    default:
      return true;
  }
}

function compareValues(a: unknown, b: unknown): number {
  const na = normalizeComparable(a);
  const nb = normalizeComparable(b);
  if (na === nb) return 0;
  if (na === undefined || na === null) return -1;
  if (nb === undefined || nb === null) return 1;
  if (typeof na === "number" && typeof nb === "number") return na - nb;
  return String(na).localeCompare(String(nb));
}

function executeQuery<T = DocumentData>(
  target: CollectionReference<T> | Query<T>
): QuerySnapshot<T> {
  const collectionPath = target.type === "collection" ? target.path : target.collectionPath;
  const constraints = target.type === "query" ? target.constraints : [];
  const colMap = demoStore.getCollection(collectionPath);

  const whereClauses = constraints.filter((c) => c.type === "where");
  const orderClauses = constraints.filter((c) => c.type === "orderBy");
  const startAfterClauses = constraints.filter((c) => c.type === "startAfter");
  const limitClause = constraints.find((c) => c.type === "limit");

  let entries = Object.entries(colMap).filter(([id, data]) =>
    whereClauses.every((wc) => matchesWhere(id, data, wc))
  );

  if (orderClauses.length > 0) {
    entries.sort(([idA, dataA], [idB, dataB]) => {
      for (const oc of orderClauses) {
        const va = getByPath(dataA, idA, oc.field || "");
        const vb = getByPath(dataB, idB, oc.field || "");
        const cmp = compareValues(va, vb);
        if (cmp !== 0) {
          return oc.direction === "desc" ? -cmp : cmp;
        }
      }
      return 0;
    });
  }

  for (const sac of startAfterClauses) {
    const cursor = sac.cursorValues?.[0];
    if (cursor && typeof cursor === "object" && "id" in cursor && typeof (cursor as { id: unknown }).id === "string") {
      const cursorId = (cursor as { id: string }).id;
      const idx = entries.findIndex(([id]) => id === cursorId);
      if (idx !== -1) {
        entries = entries.slice(idx + 1);
      }
    } else if (cursor !== undefined && orderClauses.length > 0) {
      const oc = orderClauses[0]!;
      const idx = entries.findIndex(([id, data]) => {
        const val = getByPath(data, id, oc.field || "");
        const cmp = compareValues(val, cursor);
        return oc.direction === "desc" ? cmp < 0 : cmp > 0;
      });
      entries = idx === -1 ? [] : entries.slice(idx);
    }
  }

  if (limitClause?.limitCount !== undefined) {
    entries = entries.slice(0, Math.max(0, limitClause.limitCount));
  }

  const docs: QueryDocumentSnapshot<T>[] = entries.map(([id, data]) => {
    const ref: DocumentReference<T> = {
      type: "document",
      id,
      collectionPath,
      path: `${collectionPath}/${id}`,
    };
    return {
      id,
      ref,
      exists: () => true,
      data: () => cloneValue(data) as T,
    };
  });

  return {
    empty: docs.length === 0,
    size: docs.length,
    docs,
    forEach: (cb) => docs.forEach(cb),
  };
}

export function initializeFirestore(): Firestore {
  return { __demoDb: true };
}

export function persistentLocalCache(_opts?: unknown) {
  return {};
}

export function persistentMultipleTabManager() {
  return {};
}

export function documentId(): string {
  return DOCUMENT_ID_SENTINEL;
}

export function serverTimestamp(): ServerTimestampToken {
  return { __demoSentinel: "serverTimestamp" };
}

export function increment(n: number): IncrementToken {
  return { __demoSentinel: "increment", value: n };
}

export function deleteField(): DeleteFieldToken {
  return { __demoSentinel: "deleteField" };
}

export function collection<T = DocumentData>(
  _dbOrRef: Firestore | DocumentReference | CollectionReference,
  path: string,
  ...pathSegments: string[]
): CollectionReference<T> {
  const basePath =
    "path" in _dbOrRef && typeof _dbOrRef.path === "string" ? `${_dbOrRef.path}/` : "";
  const fullPath = `${basePath}${[path, ...pathSegments].join("/")}`.replace(/\/+/g, "/");
  const parts = fullPath.split("/");
  return {
    type: "collection",
    id: parts[parts.length - 1] || fullPath,
    path: fullPath,
  };
}

export function doc<T = DocumentData>(
  dbOrColRef: Firestore | CollectionReference<T>,
  ...pathSegments: string[]
): DocumentReference<T> {
  if ("type" in dbOrColRef && dbOrColRef.type === "collection") {
    const id = pathSegments[0] || generateId();
    const rest = pathSegments.slice(1);
    if (rest.length > 0) {
      const fullPath = `${dbOrColRef.path}/${[id, ...rest].join("/")}`.replace(/\/+/g, "/");
      const parts = fullPath.split("/");
      const docId = parts.pop()!;
      return {
        type: "document",
        id: docId,
        collectionPath: parts.join("/"),
        path: fullPath,
      };
    }
    return {
      type: "document",
      id,
      collectionPath: dbOrColRef.path,
      path: `${dbOrColRef.path}/${id}`,
    };
  }

  const fullPath = pathSegments.join("/").replace(/\/+/g, "/");
  const parts = fullPath.split("/");
  const id = parts.pop() || generateId();
  const collectionPath = parts.join("/");
  return {
    type: "document",
    id,
    collectionPath,
    path: `${collectionPath}/${id}`,
  };
}

export function where(fieldPath: string, opStr: WhereFilterOp, value: unknown): QueryConstraint {
  return { type: "where", field: fieldPath, op: opStr, value };
}

export function orderBy(fieldPath: string, directionStr: OrderByDirection = "asc"): QueryConstraint {
  return { type: "orderBy", field: fieldPath, direction: directionStr };
}

export function limit(limitCount: number): QueryConstraint {
  return { type: "limit", limitCount };
}

export function startAfter(...fieldValues: unknown[]): QueryConstraint {
  return { type: "startAfter", cursorValues: fieldValues };
}

export function query<T = DocumentData>(
  target: CollectionReference<T> | Query<T>,
  ...constraints: QueryConstraint[]
): Query<T> {
  const baseConstraints = target.type === "query" ? target.constraints : [];
  return {
    type: "query",
    collectionPath: target.type === "collection" ? target.path : target.collectionPath,
    constraints: [...baseConstraints, ...constraints],
  };
}

export async function getDoc<T = DocumentData>(
  ref: DocumentReference<T>
): Promise<DocumentSnapshot<T>> {
  const raw = demoStore.getDocData(ref.collectionPath, ref.id);
  return {
    id: ref.id,
    ref,
    exists: () => raw !== undefined,
    data: () => (raw !== undefined ? (raw as T) : undefined),
  };
}

export async function getDocs<T = DocumentData>(
  target: CollectionReference<T> | Query<T>
): Promise<QuerySnapshot<T>> {
  return executeQuery(target);
}

export async function getCountFromServer<T = DocumentData>(
  target: CollectionReference<T> | Query<T>
): Promise<{ data: () => { count: number } }> {
  const snap = executeQuery(target);
  return {
    data: () => ({ count: snap.size }),
  };
}

function applySetInternal(
  ref: DocumentReference<unknown>,
  data: Record<string, unknown>,
  options?: SetOptions
): void {
  const existing = demoStore.getDocData(ref.collectionPath, ref.id);
  if (options?.merge && existing) {
    demoStore.setDocRaw(ref.collectionPath, ref.id, deepMerge(existing, data));
  } else {
    const resolved = resolveSentinels(data, existing) as Record<string, unknown>;
    demoStore.setDocRaw(ref.collectionPath, ref.id, resolved);
  }
}

function applyUpdateInternal(
  ref: DocumentReference<unknown>,
  data: Record<string, unknown>
): void {
  const existing = demoStore.getDocData(ref.collectionPath, ref.id);
  if (!existing) {
    throw makeFirestoreError("not-found", `No document to update: ${ref.path}`);
  }
  const updated = cloneValue(existing);
  for (const [k, v] of Object.entries(data)) {
    if (k.includes(".")) {
      setByPath(updated, k, v);
    } else if (isSentinel(v)) {
      if (v.__demoSentinel === "deleteField") {
        delete updated[k];
      } else if (v.__demoSentinel === "serverTimestamp") {
        updated[k] = DemoTimestamp.now();
      } else if (v.__demoSentinel === "increment") {
        const prev = typeof updated[k] === "number" ? (updated[k] as number) : 0;
        updated[k] = prev + v.value;
      }
    } else if (v !== undefined) {
      updated[k] = resolveSentinels(v, updated[k]);
    }
  }
  demoStore.setDocRaw(ref.collectionPath, ref.id, updated);
}

export async function setDoc<T = DocumentData>(
  ref: DocumentReference<T>,
  data: T,
  options?: SetOptions
): Promise<void> {
  applySetInternal(ref as DocumentReference<unknown>, data as Record<string, unknown>, options);
  demoStore.notify();
}

export async function addDoc<T = DocumentData>(
  colRef: CollectionReference<T>,
  data: T
): Promise<DocumentReference<T>> {
  const newRef = doc(colRef);
  applySetInternal(newRef as DocumentReference<unknown>, data as Record<string, unknown>);
  demoStore.notify();
  return newRef;
}

export async function updateDoc<T = DocumentData>(
  ref: DocumentReference<T>,
  data: Partial<T> | Record<string, unknown>
): Promise<void> {
  applyUpdateInternal(ref as DocumentReference<unknown>, data as Record<string, unknown>);
  demoStore.notify();
}

export async function deleteDoc<T = DocumentData>(ref: DocumentReference<T>): Promise<void> {
  demoStore.deleteDocRaw(ref.collectionPath, ref.id);
  demoStore.notify();
}

export function writeBatch(_db: Firestore) {
  const ops: (() => void)[] = [];
  const batch = {
    set<T = DocumentData>(ref: DocumentReference<T>, data: T, options?: SetOptions) {
      ops.push(() => applySetInternal(ref as DocumentReference<unknown>, data as Record<string, unknown>, options));
      return batch;
    },
    update<T = DocumentData>(ref: DocumentReference<T>, data: Partial<T> | Record<string, unknown>) {
      ops.push(() => applyUpdateInternal(ref as DocumentReference<unknown>, data as Record<string, unknown>));
      return batch;
    },
    delete<T = DocumentData>(ref: DocumentReference<T>) {
      ops.push(() => demoStore.deleteDocRaw(ref.collectionPath, ref.id));
      return batch;
    },
    async commit() {
      ops.forEach((op) => op());
      demoStore.notify();
    },
  };
  return batch;
}

export async function runTransaction<T>(
  _db: Firestore,
  updateFunction: (transaction: Transaction) => Promise<T>
): Promise<T> {
  const pendingOps: (() => void)[] = [];
  const stagedDocs = new Map<string, Record<string, unknown> | null>();

  const transaction: Transaction = {
    async get<D = DocumentData>(ref: DocumentReference<D>): Promise<DocumentSnapshot<D>> {
      const key = ref.path;
      let raw: Record<string, unknown> | undefined;
      if (stagedDocs.has(key)) {
        raw = stagedDocs.get(key) ?? undefined;
      } else {
        raw = demoStore.getDocData(ref.collectionPath, ref.id);
      }
      return {
        id: ref.id,
        ref,
        exists: () => raw !== undefined,
        data: () => (raw !== undefined ? (cloneValue(raw) as D) : undefined),
      };
    },
    set<D = DocumentData>(ref: DocumentReference<D>, data: D, options?: SetOptions) {
      const resolved = resolveSentinels(data) as Record<string, unknown>;
      stagedDocs.set(ref.path, resolved);
      pendingOps.push(() =>
        applySetInternal(ref as DocumentReference<unknown>, data as Record<string, unknown>, options)
      );
      return transaction;
    },
    update<D = DocumentData>(ref: DocumentReference<D>, data: Partial<D> | Record<string, unknown>) {
      pendingOps.push(() =>
        applyUpdateInternal(ref as DocumentReference<unknown>, data as Record<string, unknown>)
      );
      return transaction;
    },
    delete<D = DocumentData>(ref: DocumentReference<D>) {
      stagedDocs.set(ref.path, null);
      pendingOps.push(() => demoStore.deleteDocRaw(ref.collectionPath, ref.id));
      return transaction;
    },
  };

  const result = await updateFunction(transaction);
  pendingOps.forEach((op) => op());
  demoStore.notify();
  return result;
}

export function onSnapshot<T = DocumentData>(
  target: DocumentReference<T> | CollectionReference<T> | Query<T>,
  onNext: (snapshot: DocumentSnapshot<T> | QuerySnapshot<T>) => void,
  onError?: (err: Error) => void
): () => void {
  const emit = () => {
    try {
      if (target.type === "document") {
        const raw = demoStore.getDocData(target.collectionPath, target.id);
        onNext({
          id: target.id,
          ref: target,
          exists: () => raw !== undefined,
          data: () => (raw !== undefined ? (raw as T) : undefined),
        });
      } else {
        onNext(executeQuery(target));
      }
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error("Demo snapshot error"));
    }
  };

  queueMicrotask(emit);
  return demoStore.subscribe(emit);
}
