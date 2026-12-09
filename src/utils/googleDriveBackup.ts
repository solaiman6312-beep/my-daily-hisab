import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { AppState } from '../types/finance';
import { validateAndNormalizeState } from './storage';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];
export const DRIVE_PERMISSION_DENIED = 'DRIVE_PERMISSION_DENIED';
const BACKUP_FILE_NAME = 'my-daily-hisab-backup.json';

export class DrivePermissionError extends Error {
  readonly code = DRIVE_PERMISSION_DENIED;
  constructor(message = DRIVE_PERMISSION_DENIED) {
    super(message);
    this.name = 'DrivePermissionError';
  }
}

export function isDrivePermissionError(err: unknown): boolean {
  if (err instanceof DrivePermissionError) return true;
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      err.message === DRIVE_PERMISSION_DENIED ||
      msg.includes('403') ||
      msg.includes('insufficient') ||
      msg.includes('permission') ||
      msg.includes('access_not_configured')
    );
  }
  return false;
}

export const isGoogleOAuthConfigured = Boolean(
  firebaseConfig &&
    typeof firebaseConfig.apiKey === 'string' &&
    firebaseConfig.apiKey.length > 0 &&
    typeof firebaseConfig.oAuthClientId === 'string' &&
    firebaseConfig.oAuthClientId.length > 0
);

// In-memory token cache only (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

function isNativeCapacitorApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

function getFirebaseAuth() {
  if (!isGoogleOAuthConfigured) return null;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
}

function buildDriveProvider(forceConsent = false): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of DRIVE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: forceConsent ? 'consent select_account' : 'select_account',
  });
  return provider;
}

export function initGoogleAuth(
  onAuthChange: (info: { user: User | null; hasToken: boolean }) => void
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    onAuthChange({ user: null, hasToken: false });
    return () => {};
  }

  // Handle redirect result if returning from Google sign-in
  void getRedirectResult(auth)
    .then((result) => {
      if (result) {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          cachedAccessToken = credential.accessToken;
        }
        onAuthChange({ user: result.user, hasToken: Boolean(cachedAccessToken) });
      }
    })
    .catch(() => {
      // Errors will surface when user triggers sign-in or sync
    });

  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      onAuthChange({ user: null, hasToken: false });
    } else if (!isSigningIn) {
      onAuthChange({ user, hasToken: Boolean(cachedAccessToken) });
    }
  });
}

export function hasInMemoryAccessToken(): boolean {
  return Boolean(cachedAccessToken);
}

export async function googleSignIn(forceConsent = false): Promise<{
  email: string;
  displayName: string;
  accessToken: string;
}> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Google OAuth credentials are not configured.');
  }

  const provider = buildDriveProvider(forceConsent);

  try {
    isSigningIn = true;
    if (isNativeCapacitorApp()) {
      await signInWithRedirect(auth, provider);
      throw new Error('REDIRECT_STARTED');
    }

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new DrivePermissionError(DRIVE_PERMISSION_DENIED);
    }
    cachedAccessToken = credential.accessToken;
    return {
      email: result.user.email || 'Google Account',
      displayName: result.user.displayName || result.user.email || 'Google User',
      accessToken: cachedAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function googleSignOut(): Promise<void> {
  cachedAccessToken = null;
  const auth = getFirebaseAuth();
  if (auth) {
    await signOut(auth);
  }
}

async function handleDriveResponseError(res: Response, fallbackLabel: string): Promise<never> {
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  if (res.status === 403) {
    cachedAccessToken = null;
    throw new DrivePermissionError(DRIVE_PERMISSION_DENIED);
  }

  let detail = '';
  try {
    const body = (await res.json()) as {
      error?: { message?: string; status?: string; errors?: { reason?: string }[] };
    };
    const reason = body?.error?.errors?.[0]?.reason || '';
    const status = body?.error?.status || '';
    const message = body?.error?.message || '';
    if (
      reason === 'insufficientPermissions' ||
      reason === 'accessNotConfigured' ||
      status === 'PERMISSION_DENIED' ||
      message.toLowerCase().includes('permission')
    ) {
      cachedAccessToken = null;
      throw new DrivePermissionError(DRIVE_PERMISSION_DENIED);
    }
    detail = message;
  } catch (err) {
    if (err instanceof DrivePermissionError) {
      throw err;
    }
  }

  throw new Error(detail ? `${fallbackLabel} (${res.status}): ${detail}` : `${fallbackLabel} (${res.status})`);
}

async function findExistingBackupFileId(accessToken: string): Promise<string | null> {
  const q = encodeURIComponent(`name = '${BACKUP_FILE_NAME}' and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    await handleDriveResponseError(res, 'Drive search failed');
  }
  const data = (await res.json()) as { files?: { id: string }[] };
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

export async function uploadBackupToGoogleDrive(
  payload: AppState,
  knownFileId?: string | null
): Promise<{ fileId: string; modifiedTime: string }> {
  if (!cachedAccessToken) {
    throw new Error('NO_ACCESS_TOKEN');
  }
  const token = cachedAccessToken;

  let targetFileId = knownFileId || null;
  if (!targetFileId) {
    targetFileId = await findExistingBackupFileId(token);
  }

  const metadata = {
    name: BACKUP_FILE_NAME,
    mimeType: 'application/json',
  };
  const boundary = `hisab_boundary_${Date.now()}`;
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${JSON.stringify(payload, null, 2)}\r\n` +
    `--${boundary}--`;

  const uploadUrl = targetFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${targetFileId}?uploadType=multipart&fields=id,modifiedTime`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime`;

  const res = await fetch(uploadUrl, {
    method: targetFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (res.status === 404 && targetFileId) {
    return uploadBackupToGoogleDrive(payload, null);
  }
  if (!res.ok) {
    await handleDriveResponseError(res, 'Drive upload failed');
  }

  const data = (await res.json()) as { id: string; modifiedTime?: string };
  return {
    fileId: data.id,
    modifiedTime: data.modifiedTime || new Date().toISOString(),
  };
}

export async function downloadBackupFromGoogleDrive(
  knownFileId?: string | null
): Promise<{ state: AppState; fileId: string } | null> {
  if (!cachedAccessToken) {
    throw new Error('NO_ACCESS_TOKEN');
  }
  const token = cachedAccessToken;

  let targetFileId = knownFileId || null;
  if (!targetFileId) {
    targetFileId = await findExistingBackupFileId(token);
  }
  if (!targetFileId) {
    return null;
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${targetFileId}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    await handleDriveResponseError(res, 'Drive download failed');
  }

  const raw = await res.json();
  const validated = validateAndNormalizeState(raw);
  if (!validated) {
    throw new Error('INVALID_BACKUP_FILE');
  }

  return { state: validated, fileId: targetFileId };
}
