import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  linkWithCredential,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { SCHEMA_LIMITS } from '../types/workspace';

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
];

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

// In-memory OAuth access token & auth listeners (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
const tokenListeners = new Set<(token: string | null) => void>();
const authListeners = new Set<(user: User | null, token: string | null) => void>();

function notifyTokenListeners() {
  for (const listener of tokenListeners) {
    listener(cachedAccessToken);
  }
}

function notifyAuthListeners(user: User | null, token: string | null) {
  for (const listener of authListeners) {
    listener(user, token);
  }
}

export function subscribeAccessToken(listener: (token: string | null) => void): () => void {
  tokenListeners.add(listener);
  listener(cachedAccessToken);
  return () => {
    tokenListeners.delete(listener);
  };
}

export const initAuth = (
  onAuthChange: (user: User | null, token: string | null) => void
) => {
  authListeners.add(onAuthChange);
  const unsub = onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (!isSigningIn) {
        onAuthChange(user, cachedAccessToken);
      }
    } else {
      cachedAccessToken = null;
      notifyTokenListeners();
      onAuthChange(null, null);
    }
  });
  return () => {
    authListeners.delete(onAuthChange);
    unsub();
  };
};

function mapAuthErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled in Firebase Console yet. Click "Sign in with Google" above, or enable Email/Password under Authentication → Sign-in method.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email/username or password. If you are the owner, click "Sign in with Google" above or link an owner password in Workspace settings.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup was blocked by the browser. Allow popups for this site and try "Sign in with Google" again.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Authentication settings.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/email-already-in-use' || code === 'auth/provider-already-linked') {
    return 'An account or password login already exists for this email.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'Please sign in with Google again before linking a password.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export const OWNER_EMAIL = 'charlesjoshuacarullo2007@gmail.com';

export function isOwnerUser(user: User | null): boolean {
  return Boolean(
    user?.email &&
      user.email.toLowerCase() === OWNER_EMAIL &&
      user.emailVerified
  );
}

export const googleSignIn = async (): Promise<{ user: User; accessToken: string | null }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);

    let allowed = isOwnerUser(result.user);
    if (!allowed) {
      const linkSnap = await getDoc(doc(db, 'employeeLinks', result.user.uid));
      if (linkSnap.exists()) {
        const link = linkSnap.data() as { active?: boolean };
        if (link.active !== false) {
          allowed = true;
        }
      }
    }

    if (!allowed) {
      cachedAccessToken = null;
      isSigningIn = false;
      await auth.signOut();
      notifyTokenListeners();
      notifyAuthListeners(null, null);
      throw new Error(
        `Access denied. Only the owner (${OWNER_EMAIL}) or owner-created employees can sign in. Choose Visitor mode to explore.`
      );
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedAccessToken = credential?.accessToken ?? null;
    isSigningIn = false;
    notifyTokenListeners();
    notifyAuthListeners(result.user, cachedAccessToken);
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    isSigningIn = false;
    throw new Error(mapAuthErrorMessage(err));
  }
};

export const employeePasswordSignIn = async (
  identifier: string,
  password: string
): Promise<User> => {
  const raw = identifier.trim().toLowerCase();
  if (!raw) throw new Error('Enter your employee email or username.');
  if (!password) throw new Error('Enter your password.');

  let authEmail = raw;
  if (!raw.includes('@')) {
    if (!SCHEMA_LIMITS.USERNAME_PATTERN.test(raw) || raw.length < SCHEMA_LIMITS.USERNAME_MIN) {
      throw new Error('Username may only contain letters, numbers, hyphens, and underscores.');
    }
    const aliasSnap = await getDoc(doc(db, 'staffAliases', raw));
    if (!aliasSnap.exists()) {
      throw new Error('No employee account found for that username.');
    }
    const aliasData = aliasSnap.data() as { authAlias?: string };
    if (!aliasData?.authAlias) {
      throw new Error('Employee login alias is incomplete. Ask your workspace owner to recreate it.');
    }
    authEmail = aliasData.authAlias;
  }

  try {
    isSigningIn = true;
    const cred = await signInWithEmailAndPassword(auth, authEmail, password);
    const linkSnap = await getDoc(doc(db, 'employeeLinks', cred.user.uid));
    if (linkSnap.exists()) {
      const link = linkSnap.data() as { active?: boolean };
      if (link.active === false) {
        isSigningIn = false;
        await auth.signOut();
        throw new Error('This employee account has been deactivated by the workspace owner.');
      }
    }
    cachedAccessToken = null;
    isSigningIn = false;
    notifyTokenListeners();
    notifyAuthListeners(cred.user, null);
    return cred.user;
  } catch (err) {
    isSigningIn = false;
    if (err instanceof Error && err.message.includes('deactivated')) {
      throw err;
    }
    throw new Error(mapAuthErrorMessage(err));
  }
};

export const linkOwnerPassword = async (password: string): Promise<void> => {
  const current = auth.currentUser;
  if (!current?.email) {
    throw new Error('Sign in with Google first to add a password to your owner email.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  try {
    const cred = EmailAuthProvider.credential(current.email, password);
    await linkWithCredential(current, cred);
  } catch (err) {
    throw new Error(mapAuthErrorMessage(err));
  }
};

export const createEmployeeAuthUser = async (input: {
  ownerUid: string;
  displayName: string;
  username: string;
  password: string;
  loginWithEmailOnly?: boolean;
  contactEmail?: string;
}): Promise<{ employeeUid: string; authAlias: string; usesAliasLookup: boolean }> => {
  const cleanUsername = input.username.trim().toLowerCase();
  if (
    cleanUsername.length < SCHEMA_LIMITS.USERNAME_MIN ||
    cleanUsername.length > SCHEMA_LIMITS.USERNAME_MAX ||
    !SCHEMA_LIMITS.USERNAME_PATTERN.test(cleanUsername)
  ) {
    throw new Error('Username must be 2-40 characters (letters, numbers, _ or -).');
  }
  if (input.password.length < 6) {
    throw new Error('Employee password must be at least 6 characters.');
  }

  const useEmailDirect = Boolean(input.loginWithEmailOnly && input.contactEmail?.includes('@'));
  const authAlias = useEmailDirect
    ? input.contactEmail!.trim().toLowerCase()
    : `${cleanUsername}.${input.ownerUid.slice(0, 6).toLowerCase()}@staff.cadence.internal`;

  const secondaryApp =
    getApps().find((a) => a.name === 'EmployeeCreator') ||
    initializeApp(firebaseConfig, 'EmployeeCreator');
  const secondaryAuth = getAuth(secondaryApp);
  await setPersistence(secondaryAuth, inMemoryPersistence);

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, authAlias, input.password);
    await updateProfile(cred.user, {
      displayName: input.displayName.trim().slice(0, SCHEMA_LIMITS.PERSON_NAME_MAX),
    });
    return {
      employeeUid: cred.user.uid,
      authAlias,
      usesAliasLookup: !useEmailDirect,
    };
  } catch (err) {
    throw new Error(mapAuthErrorMessage(err));
  } finally {
    await secondaryAuth.signOut().catch(() => undefined);
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearAccessToken = (): void => {
  cachedAccessToken = null;
  notifyTokenListeners();
};

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  notifyTokenListeners();
  await auth.signOut();
};

// Startup Firestore connectivity check
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
