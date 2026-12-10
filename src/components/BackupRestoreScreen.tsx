import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Upload,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Cloud,
  RefreshCw,
  LogOut,
  Info,
  X,
} from 'lucide-react';
import { AppState } from '../types/finance';
import { calculatePendingBackupCount } from '../utils/calculations';
import { formatDateDDMMYYYY, formatTimestamp, getNowDhaka } from '../utils/money';
import { validateAndNormalizeState } from '../utils/storage';
import {
  DRIVE_PERMISSION_DENIED,
  downloadBackupFromGoogleDrive,
  googleSignIn,
  googleSignOut,
  isDrivePermissionError,
  isGoogleOAuthConfigured,
} from '../utils/googleDriveBackup';
import { t } from '../utils/i18n';
import { ConfirmModal } from './ConfirmModal';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface BackupRestoreScreenProps {
  state: AppState;
  googleUserEmail: string | null;
  hasDriveToken: boolean;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError: string | null;
  onBack: () => void;
  onMarkBackedUp: (iso: string) => void;
  onRestoreState: (restored: AppState) => void;
  onUpdateCloudBackup: (updates: Partial<AppState['cloudBackup']>) => void;
  onSyncNowToDrive: () => Promise<void>;
  onClearCloudSyncStatus: () => void;
  onGoogleAuthUpdated: (email: string | null, hasToken: boolean) => void;
}

export function BackupRestoreScreen({
  state,
  googleUserEmail,
  hasDriveToken,
  cloudSyncStatus,
  cloudSyncError,
  onBack,
  onMarkBackedUp,
  onRestoreState,
  onUpdateCloudBackup,
  onSyncNowToDrive,
  onClearCloudSyncStatus,
  onGoogleAuthUpdated,
}: BackupRestoreScreenProps) {
  const { language } = state.settings;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pendingCandidate, setPendingCandidate] = useState<{
    state: AppState;
    source: 'local' | 'cloud';
    driveFileId?: string;
  } | null>(null);
  const [confirmCloudOverwrite, setConfirmCloudOverwrite] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudRestoreBusy, setCloudRestoreBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'warning' | 'info';
    text: string;
    code?: string;
  } | null>(null);

  const pendingCount = calculatePendingBackupCount(state);
  const effectiveEmail = googleUserEmail || state.cloudBackup.connectedEmail;
  const isConnected = Boolean(effectiveEmail);
  const isPermissionMissing =
    statusMessage?.code === DRIVE_PERMISSION_DENIED ||
    (cloudSyncStatus === 'error' && cloudSyncError === DRIVE_PERMISSION_DENIED);

  const getSignInErrorNotice = (err: unknown): {
    type: 'warning' | 'info' | 'error';
    text: string;
    code?: string;
  } => {
    if (isDrivePermissionError(err)) {
      return {
        type: 'warning',
        code: DRIVE_PERMISSION_DENIED,
        text: t(language, 'drivePermissionDenied'),
      };
    }
    const rawMsg = err instanceof Error ? err.message : '';
    const lower = rawMsg.toLowerCase();
    if (
      lower.includes('popup-closed-by-user') ||
      lower.includes('cancelled-popup-request') ||
      lower.includes('popup_closed')
    ) {
      return {
        type: 'info',
        text: t(language, 'signInCancelled'),
      };
    }
    if (lower.includes('requested action is invalid') || lower.includes('firebaseapp')) {
      return {
        type: 'warning',
        text: 'Mobile Google sign-in is not configured for this app build ("The requested action is invalid"). Please use Backup Now (Share/Save JSON) or PC backup file.',
      };
    }
    return {
      type: 'error',
      text: rawMsg || 'Google Sign-In failed.',
    };
  };

  const handleBackupNow = async () => {
    onClearCloudSyncStatus();
    const now = getNowDhaka();
    const exportPayload: AppState = {
      ...state,
      lastBackupAt: now.iso,
    };
    const json = JSON.stringify(exportPayload, null, 2);
    const fileDate = formatDateDDMMYYYY(now.date).replace(/\//g, '-');
    const filename = `my-daily-hisab-backup-${fileDate}.json`;
    const file = new File([json], filename, { type: 'application/json' });

    const isCapacitor =
      typeof window !== 'undefined' &&
      Boolean(
        (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
          .Capacitor?.isNativePlatform?.()
      );

    if (
      isCapacitor &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          title: filename,
          text: `My Daily Hisab Backup (${filename})`,
          files: [file],
        });
        onMarkBackedUp(now.iso);
        setStatusMessage({
          type: 'success',
          text: `${t(language, 'backupNow')}: ${filename} (Shared)`,
        });
        return;
      } catch (shareErr) {
        const errName = shareErr instanceof Error ? shareErr.name : '';
        if (errName === 'AbortError') {
          return;
        }
      }
    }

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    onMarkBackedUp(now.iso);
    setStatusMessage({
      type: 'success',
      text: `${t(language, 'backupNow')}: ${filename}`,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    onClearCloudSyncStatus();
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = validateAndNormalizeState(parsed);
      if (!validated) {
        setStatusMessage({
          type: 'error',
          text: t(language, 'restoreInvalid'),
        });
        return;
      }
      setPendingCandidate({ state: validated, source: 'local' });
      setStatusMessage(null);
    } catch {
      setStatusMessage({
        type: 'error',
        text: t(language, 'restoreInvalid'),
      });
    }
  };

  const handleConnectGoogle = async (forceConsent = false) => {
    setAuthBusy(true);
    setStatusMessage(null);
    onClearCloudSyncStatus();
    try {
      const res = await googleSignIn(forceConsent);
      onGoogleAuthUpdated(res.email, true);
      onUpdateCloudBackup({ connectedEmail: res.email });
      setStatusMessage({
        type: 'success',
        text: `${t(language, 'connectedAs')}: ${res.email}`,
      });
    } catch (err) {
      setStatusMessage(getSignInErrorNotice(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    setAuthBusy(true);
    onClearCloudSyncStatus();
    try {
      await googleSignOut();
      onGoogleAuthUpdated(null, false);
      onUpdateCloudBackup({
        connectedEmail: null,
        autoBackupEnabled: false,
      });
      setStatusMessage({
        type: 'info',
        text: t(language, 'notConnected'),
      });
    } catch {
      onGoogleAuthUpdated(null, false);
      onUpdateCloudBackup({
        connectedEmail: null,
        autoBackupEnabled: false,
      });
      setStatusMessage({
        type: 'info',
        text: t(language, 'notConnected'),
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleToggleAutoBackup = async () => {
    const nextEnabled = !state.cloudBackup.autoBackupEnabled;
    onClearCloudSyncStatus();
    setStatusMessage(null);
    if (nextEnabled && !hasDriveToken) {
      setAuthBusy(true);
      try {
        const res = await googleSignIn(isPermissionMissing);
        onGoogleAuthUpdated(res.email, true);
        onUpdateCloudBackup({
          connectedEmail: res.email,
          autoBackupEnabled: true,
        });
      } catch (err) {
        setStatusMessage(getSignInErrorNotice(err));
      } finally {
        setAuthBusy(false);
      }
      return;
    }
    onUpdateCloudBackup({ autoBackupEnabled: nextEnabled });
  };

  const handleSyncCloudClick = async () => {
    if (!hasDriveToken) {
      await handleConnectGoogle(isPermissionMissing);
      return;
    }
    if (state.cloudBackup.driveFileId) {
      setConfirmCloudOverwrite(true);
      return;
    }
    await runCloudSync();
  };

  const runCloudSync = async () => {
    setStatusMessage(null);
    onClearCloudSyncStatus();
    await onSyncNowToDrive();
  };

  const handleCloudRestoreClick = async () => {
    setStatusMessage(null);
    onClearCloudSyncStatus();
    if (!hasDriveToken) {
      await handleConnectGoogle(isPermissionMissing);
      return;
    }
    setCloudRestoreBusy(true);
    try {
      const found = await downloadBackupFromGoogleDrive(state.cloudBackup.driveFileId);
      if (!found) {
        setStatusMessage({
          type: 'info',
          text: t(language, 'cloudRestoreNotFound'),
        });
        return;
      }
      setPendingCandidate({
        state: found.state,
        source: 'cloud',
        driveFileId: found.fileId,
      });
    } catch (err) {
      if (isDrivePermissionError(err)) {
        onGoogleAuthUpdated(effectiveEmail, false);
        if (state.cloudBackup.autoBackupEnabled) {
          onUpdateCloudBackup({ autoBackupEnabled: false });
        }
        setStatusMessage({
          type: 'warning',
          code: DRIVE_PERMISSION_DENIED,
          text: t(language, 'drivePermissionDenied'),
        });
      } else if (
        err instanceof Error &&
        (err.message === 'AUTH_EXPIRED' || err.message === 'NO_ACCESS_TOKEN')
      ) {
        onGoogleAuthUpdated(effectiveEmail, false);
        setStatusMessage({
          type: 'info',
          text: t(language, 'reconnectNeeded'),
        });
      } else {
        const msg = err instanceof Error ? err.message : t(language, 'restoreInvalid');
        setStatusMessage({ type: 'error', text: msg });
      }
    } finally {
      setCloudRestoreBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F141E] text-white pb-16">
      <header className="sticky top-0 z-30 bg-[#0F141E]/95 backdrop-blur-md border-b border-white/8">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-white">{t(language, 'backupRestore')}</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#111727] border border-white/6 p-4">
            <p className="text-xs font-medium text-[#AAB4C5]">{t(language, 'lastBackup')}</p>
            <p className="text-sm sm:text-base font-bold text-white mt-1.5 font-mono-num">
              {formatTimestamp(state.lastBackupAt, language)}
            </p>
          </div>
          <div className="rounded-xl bg-[#111727] border border-white/6 p-4">
            <p className="text-xs font-medium text-[#AAB4C5]">{t(language, 'lastCloudBackup')}</p>
            <p className="text-sm sm:text-base font-bold text-white mt-1.5 font-mono-num">
              {formatTimestamp(state.cloudBackup.lastCloudBackupAt, language)}
            </p>
          </div>
          <div className="rounded-xl bg-[#111727] border border-white/6 p-4">
            <p className="text-xs font-medium text-[#AAB4C5]">{t(language, 'pendingItems')}</p>
            <p
              className={`text-sm sm:text-base font-bold mt-1.5 font-mono-num ${
                pendingCount > 0 ? 'text-amber-400' : 'text-[#00C99A]'
              }`}
            >
              {pendingCount}
            </p>
          </div>
        </section>

        {(() => {
          const isSyncing = cloudSyncStatus === 'syncing';
          const showCloudPermissionError =
            !isSyncing &&
            !statusMessage &&
            cloudSyncStatus === 'error' &&
            cloudSyncError === DRIVE_PERMISSION_DENIED;
          const showCloudGenericError =
            !isSyncing &&
            !statusMessage &&
            cloudSyncStatus === 'error' &&
            cloudSyncError !== DRIVE_PERMISSION_DENIED;
          const showCloudSynced =
            !isSyncing && !statusMessage && cloudSyncStatus === 'synced';

          const bannerKind: 'syncing' | 'warning' | 'error' | 'info' | 'success' | null =
            isSyncing
              ? 'syncing'
              : statusMessage
              ? statusMessage.type
              : showCloudPermissionError
              ? 'warning'
              : showCloudGenericError
              ? 'error'
              : showCloudSynced
              ? 'success'
              : null;

          if (!bannerKind) return null;

          const bannerText = isSyncing
            ? t(language, 'syncingToCloud')
            : statusMessage
            ? statusMessage.text
            : showCloudPermissionError
            ? t(language, 'drivePermissionDenied')
            : showCloudGenericError
            ? cloudSyncError || 'Cloud backup sync failed.'
            : t(language, 'cloudBackupSuccess');

          const showGrantDriveBtn =
            bannerKind === 'warning' &&
            isGoogleOAuthConfigured &&
            (statusMessage?.code === DRIVE_PERMISSION_DENIED || showCloudPermissionError);

          return (
            <div
              className={`rounded-2xl p-4 border flex items-start justify-between gap-3 ${
                bannerKind === 'syncing'
                  ? 'bg-sky-500/12 border-sky-500/35 text-sky-300'
                  : bannerKind === 'warning'
                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-300'
                  : bannerKind === 'error'
                  ? 'bg-[#F4405F]/12 border-[#F4405F]/35 text-[#F4405F]'
                  : bannerKind === 'info'
                  ? 'bg-[#1E293C] border-white/15 text-[#AAB4C5]'
                  : 'bg-[#00C99A]/12 border-[#00C99A]/35 text-[#00C99A]'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                {bannerKind === 'syncing' ? (
                  <RefreshCw className="w-5 h-5 shrink-0 animate-spin mt-0.5" />
                ) : bannerKind === 'warning' ? (
                  <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                ) : bannerKind === 'error' ? (
                  <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                ) : bannerKind === 'info' ? (
                  <Info className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div className="space-y-2.5 min-w-0">
                  <p className="text-sm font-medium text-white leading-relaxed">
                    {bannerText}
                  </p>
                  {showGrantDriveBtn && (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleConnectGoogle(true)}
                      className="h-9 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0A1019] text-xs font-bold transition-colors disabled:opacity-60"
                    >
                      {t(language, 'grantDrivePermission')}
                    </button>
                  )}
                </div>
              </div>

              {bannerKind !== 'syncing' && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusMessage(null);
                    onClearCloudSyncStatus();
                  }}
                  aria-label={t(language, 'close')}
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#AAB4C5] hover:text-white hover:bg-white/10 transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })()}

        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#00C99A]/15 text-[#00C99A] flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">
                  {t(language, 'googleAccountBackup')}
                </h2>
                <p className="text-xs text-[#AAB4C5] mt-0.5">
                  {t(language, 'googleAccountSubtitle')}
                </p>
              </div>
            </div>

            <div className="text-xs font-semibold">
              {isConnected ? (
                <span className="text-[#00C99A]">
                  {t(language, 'connectedAs')}: {effectiveEmail}
                </span>
              ) : (
                <span className="text-[#AAB4C5]">{t(language, 'notConnected')}</span>
              )}
            </div>
          </div>

          {!isGoogleOAuthConfigured ? (
            <div className="rounded-xl bg-[#111727] border border-amber-500/30 p-4 flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-[#AAB4C5] leading-relaxed">
                {t(language, 'cloudCredentialsMissing')}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                {(!isConnected || !hasDriveToken) && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleConnectGoogle(isPermissionMissing)}
                    className="h-11 px-4 rounded-xl bg-white hover:bg-slate-100 text-[#1F1F1F] font-semibold text-sm flex items-center gap-3 transition-colors shadow-sm disabled:opacity-60"
                  >
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      className="w-5 h-5 shrink-0"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                    <span>{t(language, 'signInWithGoogle')}</span>
                  </button>
                )}

                {isConnected && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleDisconnectGoogle}
                    className="h-11 px-4 rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-[#F4405F] text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t(language, 'disconnectGoogle')}</span>
                  </button>
                )}
              </div>

              {isConnected && !hasDriveToken && (
                <p className="text-xs text-amber-300">
                  {t(language, 'reconnectNeeded')}
                </p>
              )}

              <div className="rounded-xl bg-[#111727] border border-white/8 p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">
                    {t(language, 'autoBackupToggle')}
                  </p>
                  <p className="text-xs text-[#AAB4C5] mt-0.5">
                    {t(language, 'autoBackupDesc')}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.cloudBackup.autoBackupEnabled}
                  onClick={handleToggleAutoBackup}
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    state.cloudBackup.autoBackupEnabled ? 'bg-[#00C99A]' : 'bg-[#273248]'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                      state.cloudBackup.autoBackupEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={cloudSyncStatus === 'syncing' || authBusy}
                  onClick={handleSyncCloudClick}
                  className="min-h-[48px] rounded-xl bg-[#1E293C] hover:bg-[#27354D] border border-[#00C99A]/35 text-[#00C99A] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  <span>{t(language, 'syncNowToCloud')}</span>
                </button>

                <button
                  type="button"
                  disabled={cloudRestoreBusy || authBusy}
                  onClick={handleCloudRestoreClick}
                  className="min-h-[48px] rounded-xl bg-[#1E293C] hover:bg-[#27354D] border border-white/10 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <Cloud className="w-4 h-4 text-sky-400" />
                  <span>{t(language, 'restoreFromCloud')}</span>
                </button>
              </div>
            </>
          )}
        </section>

        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 space-y-4">
          <h2 className="text-sm sm:text-base font-bold text-white">
            {t(language, 'localBackupSection')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => void handleBackupNow()}
              className="min-h-[56px] rounded-2xl bg-[#00C99A] hover:bg-[#00B388] text-[#0A1019] font-bold text-base flex items-center justify-center gap-2.5 transition-colors shadow-lg shadow-[#00C99A]/15"
            >
              <Download className="w-5 h-5" />
              <span>{t(language, 'backupNow')}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[56px] rounded-2xl bg-[#1E293C] hover:bg-[#27354D] border border-white/10 text-white font-bold text-base flex items-center justify-center gap-2.5 transition-colors"
            >
              <Upload className="w-5 h-5 text-[#00C99A]" />
              <span>{t(language, 'restoreBackup')}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json,text/plain,*/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </section>

        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 flex items-start gap-3.5">
          <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-sm text-[#AAB4C5] leading-relaxed">
            {t(language, 'backupDisclaimer')}
          </p>
        </section>
      </main>

      <ConfirmModal
        open={confirmCloudOverwrite}
        title={t(language, 'confirmCloudOverwriteTitle')}
        message={t(language, 'confirmCloudOverwriteBody')}
        confirmLabel={t(language, 'syncNowToCloud')}
        cancelLabel={t(language, 'cancel')}
        onConfirm={() => {
          setConfirmCloudOverwrite(false);
          void runCloudSync();
        }}
        onCancel={() => setConfirmCloudOverwrite(false)}
      />

      <ConfirmModal
        open={Boolean(pendingCandidate)}
        title={
          pendingCandidate?.source === 'cloud'
            ? t(language, 'confirmCloudRestoreTitle')
            : t(language, 'restorePreviewTitle')
        }
        message={
          pendingCandidate
            ? `${
                pendingCandidate.source === 'cloud'
                  ? `${t(language, 'confirmCloudRestoreBody')} `
                  : ''
              }(${pendingCandidate.state.wallets.length} ${t(language, 'wallet')}, ${
                pendingCandidate.state.transactions.filter((tx) => !tx.deletedAt).length
              } ${t(language, 'allTransactions')}, ${
                pendingCandidate.state.loanPeople.length
              } ${t(language, 'peopleCount')})`
            : ''
        }
        confirmLabel={t(language, 'restoreBackup')}
        cancelLabel={t(language, 'cancel')}
        onConfirm={() => {
          if (pendingCandidate) {
            onRestoreState({
              ...pendingCandidate.state,
              cloudBackup: {
                ...state.cloudBackup,
                driveFileId:
                  pendingCandidate.driveFileId || state.cloudBackup.driveFileId,
              },
            });
            setStatusMessage({
              type: 'success',
              text: t(language, 'restoreSuccess'),
            });
          }
          setPendingCandidate(null);
        }}
        onCancel={() => setPendingCandidate(null)}
      />
    </div>
  );
}
