import { DEMO_AUTH_KEY, DEMO_PERSONAS } from "./config";
import { demoStore } from "./store";

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  metadata: {
    creationTime?: string;
    lastSignInTime?: string;
  };
}

export interface Auth {
  currentUser: User | null;
}

type AuthListener = (user: User | null) => void;

const listeners = new Set<AuthListener>();
const demoPassRegistry = new Map<string, { uid: string; password: string }>();

function makeAuthError(code: string, message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

function buildUserFromUid(uid: string): User | null {
  const docData = demoStore.getDocData("users", uid);
  if (docData) {
    return {
      uid,
      email: typeof docData.email === "string" ? docData.email : null,
      displayName: typeof docData.displayName === "string" ? docData.displayName : null,
      photoURL: typeof docData.photoUrl === "string" ? docData.photoUrl : null,
      emailVerified: true,
      metadata: {
        creationTime: new Date(Date.now() - 86400000).toUTCString(),
        lastSignInTime: new Date().toUTCString(),
      },
    };
  }
  const persona = DEMO_PERSONAS.find((p) => p.uid === uid);
  if (!persona) return null;
  return {
    uid: persona.uid,
    email: persona.email,
    displayName: persona.displayName,
    photoURL: null,
    emailVerified: true,
    metadata: {
      creationTime: new Date(Date.now() - 86400000).toUTCString(),
      lastSignInTime: new Date().toUTCString(),
    },
  };
}

function loadInitialUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const savedUid = window.sessionStorage.getItem(DEMO_AUTH_KEY);
    if (savedUid) {
      return buildUserFromUid(savedUid);
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

const demoAuth: Auth = {
  currentUser: loadInitialUser(),
};

function notifyListeners() {
  listeners.forEach((cb) => {
    try {
      cb(demoAuth.currentUser);
    } catch {
      // Ignore subscriber errors
    }
  });
}

function persistDemoUid(uid: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (uid) {
      window.sessionStorage.setItem(DEMO_AUTH_KEY, uid);
    } else {
      window.sessionStorage.removeItem(DEMO_AUTH_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getAuth(): Auth {
  if (typeof window !== "undefined" && !demoAuth.currentUser) {
    demoAuth.currentUser = loadInitialUser();
  }
  return demoAuth;
}

export function onAuthStateChanged(
  auth: Auth,
  callback: AuthListener
): () => void {
  listeners.add(callback);
  const current = auth.currentUser ?? loadInitialUser();
  demoAuth.currentUser = current;
  queueMicrotask(() => {
    callback(demoAuth.currentUser);
  });
  return () => {
    listeners.delete(callback);
  };
}

export async function signInWithEmailAndPassword(
  _auth: Auth,
  email: string,
  password: string
): Promise<{ user: User }> {
  const normalized = email.trim().toLowerCase();

  // 1. Match dynamically activated users in demo session
  const registered = demoPassRegistry.get(normalized);
  if (registered) {
    if (registered.password !== password) {
      throw makeAuthError("auth/invalid-credential", "Invalid password");
    }
    const user = buildUserFromUid(registered.uid);
    if (!user) throw makeAuthError("auth/user-not-found", "User not found");
    demoAuth.currentUser = user;
    persistDemoUid(user.uid);
    notifyListeners();
    return { user };
  }

  // 2. Match seeded demo accounts (accept any non-empty password or "demo123")
  const usersCol = demoStore.getCollection("users");
  const matchedEntry = Object.entries(usersCol).find(([, data]) => {
    const uEmail = typeof data.email === "string" ? data.email.toLowerCase() : "";
    const uId = typeof data.userId === "string" ? data.userId.toLowerCase() : "";
    return uEmail === normalized || uId === normalized;
  });

  if (matchedEntry) {
    const [uid] = matchedEntry;
    const user = buildUserFromUid(uid);
    if (user) {
      demoAuth.currentUser = user;
      persistDemoUid(user.uid);
      notifyListeners();
      return { user };
    }
  }

  throw makeAuthError("auth/user-not-found", "User not found");
}

export async function createUserWithEmailAndPassword(
  _auth: Auth,
  email: string,
  password: string
): Promise<{ user: User }> {
  const normalized = email.trim().toLowerCase();
  const uid = `demo-user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  demoPassRegistry.set(normalized, { uid, password });

  const newUser: User = {
    uid,
    email: normalized,
    displayName: null,
    photoURL: null,
    emailVerified: true,
    metadata: {
      creationTime: new Date().toUTCString(),
      lastSignInTime: new Date().toUTCString(),
    },
  };

  demoAuth.currentUser = newUser;
  persistDemoUid(uid);
  notifyListeners();
  return { user: newUser };
}

export async function signOut(_auth: Auth): Promise<void> {
  demoAuth.currentUser = null;
  persistDemoUid(null);
  notifyListeners();
}

export async function updatePassword(_user: User, _newPassword: string): Promise<void> {
  // No-op in browser demo mode
}

export async function updateProfile(
  user: User,
  profile: { displayName?: string | null; photoURL?: string | null }
): Promise<void> {
  if (profile.displayName !== undefined) user.displayName = profile.displayName;
  if (profile.photoURL !== undefined) user.photoURL = profile.photoURL;
  if (demoAuth.currentUser && demoAuth.currentUser.uid === user.uid) {
    demoAuth.currentUser = { ...user };
    notifyListeners();
  }
}

export async function deleteUser(user: User): Promise<void> {
  if (user.email) {
    demoPassRegistry.delete(user.email.toLowerCase());
  }
  if (demoAuth.currentUser?.uid === user.uid) {
    demoAuth.currentUser = null;
    persistDemoUid(null);
    notifyListeners();
  }
}

/**
 * Demo-only helper to switch instantaneously between demo personas.
 */
export async function signInAsDemoPersona(uid: string): Promise<User> {
  const user = buildUserFromUid(uid);
  if (!user) {
    throw new Error(`Demo persona '${uid}' not found`);
  }
  demoAuth.currentUser = user;
  persistDemoUid(user.uid);
  notifyListeners();
  return user;
}
