import { Capacitor } from '@capacitor/core';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { AppState } from '../types/finance';
import { validateAndNormalizeState } from './storage';

export const DRIVE_PERMISSION_DENIED = 'DRIVE_PERMISSION_DENIED';

const WEB_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com';

export const isGoogleOAuthConfigured = Boolean(
  WEB_CLIENT_ID && !WEB_CLIENT_ID.startsWith('YOUR_')
);

let currentAccessToken: string | null = null;
let initialized = false;

async function ensureGoogleAuthInit() {
  if (initialized) return;
  GoogleAuth.initialize({
    clientId: WEB_CLIENT_ID,
    scopes: ['profile', 'email', 'https://www.googleapis.com/auth/drive.file'],
    grantOfflineAccess: true,
  });
  initialized = true;
}

export async function initGoogleAuth(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await ensureGoogleAuthInit();
}

export function hasInMemoryAccessToken(): boolean {
  return Boolean(currentAccessToken);
}

export function isDrivePermissionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('403') ||
    msg.toLowerCase().includes('insufficient') ||
    msg.toLowerCase().includes('permission')
  );
}

export async function googleSignIn(
  forceConsent = false
): Promise<{ email: string }> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Please run on Android app for native Google Sign-In.');
  }
  await ensureGoogleAuthInit();
  if (forceConsent) {
    try {
      await GoogleAuth.signOut();
    } catch {
      // ignore signOut error before re-consent
    }
  }
  const user = await GoogleAuth.signIn();
  const email = user.email;
  const token = user.authentication?.accessToken || null;
  if (!email || !token) {
    throw new Error('NO_ACCESS_TOKEN');
  }
  currentAccessToken = token;
  return { email };
}

export async function googleSignOut(): Promise<void> {
  currentAccessToken = null;
  try {
    await ensureGoogleAuthInit();
    await GoogleAuth.signOut();
  } catch {
    // ignore
  }
}

async function getValidToken(): Promise<string> {
  if (currentAccessToken) return currentAccessToken;
  await ensureGoogleAuthInit();
  const refreshed = await GoogleAuth.refresh();
  if (!refreshed?.accessToken) {
    throw new Error('AUTH_EXPIRED');
  }
  currentAccessToken = refreshed.accessToken;
  return refreshed.accessToken;
}

export async function uploadBackupToGoogleDrive(
  appState: AppState,
  existingFileId?: string | null
): Promise<{ fileId: string; modifiedTime?: string }> {
  const token = await getValidToken();
  const fileName = 'my-daily-hisab-latest-backup.json';
  const bodyContent = JSON.stringify(appState, null, 2);

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
  };

  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    bodyContent +
    closeDelimiter;

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,modifiedTime`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime';

  const method = existingFileId ? 'PATCH' : 'POST';

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (res.status === 401) {
    currentAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  if (res.status === 403) {
    throw new Error(DRIVE_PERMISSION_DENIED);
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || 'Google Drive upload failed.');
  }

  const data = await res.json();
  return { fileId: data.id, modifiedTime: data.modifiedTime };
}

export async function downloadBackupFromGoogleDrive(
  knownFileId?: string | null
): Promise<{ fileId: string; state: AppState } | null> {
  const token = await getValidToken();

  let fileId = knownFileId || null;
  if (!fileId) {
    const q = encodeURIComponent(
      "name = 'my-daily-hisab-latest-backup.json' and trashed = false"
    );
    const listRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id,name)`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (listRes.status === 401) {
      currentAccessToken = null;
      throw new Error('AUTH_EXPIRED');
    }
    if (listRes.status === 403) {
      throw new Error(DRIVE_PERMISSION_DENIED);
    }
    if (!listRes.ok) {
      throw new Error('Failed to list backup files from Google Drive.');
    }

    const listData = await listRes.json();
    fileId = listData.files?.[0]?.id || null;
  }

  if (!fileId) return null;

  const contentRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (contentRes.status === 401) {
    currentAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  if (contentRes.status === 403) {
    throw new Error(DRIVE_PERMISSION_DENIED);
  }
  if (!contentRes.ok) {
    throw new Error('Failed to download backup file from Google Drive.');
  }

  const text = await contentRes.text();
  const parsed = JSON.parse(text);
  const validated = validateAndNormalizeState(parsed);
  if (!validated) {
    throw new Error('Invalid backup data in Google Drive.');
  }

  return { fileId, state: validated };
}
