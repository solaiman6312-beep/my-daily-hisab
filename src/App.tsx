import React, { useEffect, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  AppState,
  Category,
  DateFilter,
  LanguageCode,
  RecurringFrequency,
  RecurringRule,
  ScreenId,
  Transaction,
  TransactionType,
  WalletKind,
} from './types/finance';
import {
  generateId,
  loadAppState,
  saveAppState,
} from './utils/storage';
import { getNowDhaka } from './utils/money';
import { t } from './utils/i18n';
import { DrawerNav } from './components/DrawerNav';
import { DashboardScreen } from './components/DashboardScreen';
import { AllTransactionsScreen } from './components/AllTransactionsScreen';
import { AllLoanScreen } from './components/AllLoanScreen';
import { PersonLoanScreen } from './components/PersonLoanScreen';
import { WalletsScreen } from './components/WalletsScreen';
import { MonthlyViewScreen, YearlyViewScreen } from './components/AnalyticsScreens';
import { BackupRestoreScreen, CloudSyncStatus } from './components/BackupRestoreScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { TransactionModal } from './components/TransactionModal';
import { CalculatorModal } from './components/CalculatorModal';
import {
  DRIVE_PERMISSION_DENIED,
  hasInMemoryAccessToken,
  initGoogleAuth,
  isDrivePermissionError,
  uploadBackupToGoogleDrive,
} from './utils/googleDriveBackup';

function advanceDateByFrequency(dateStr: string, freq: RecurringFrequency): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return getNowDhaka().date;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  if (freq === 'daily') dt.setUTCDate(dt.getUTCDate() + 1);
  else if (freq === 'weekly') dt.setUTCDate(dt.getUTCDate() + 7);
  else if (freq === 'monthly') dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (freq === 'yearly') dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [screen, setScreen] = useState<ScreenId>('dashboard');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilter>({ preset: 'all' });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalInitialType, setTxModalInitialType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [calcOpen, setCalcOpen] = useState(false);
  const [showTrashModal, setShowTrashModal] = useState(false);

  // Undo toast for soft-deleted transactions
  const [undoToastTxId, setUndoToastTxId] = useState<string | null>(null);

  // Google Account & Drive Auto Backup state
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(
    () => state.cloudBackup.connectedEmail
  );
  const [hasDriveToken, setHasDriveToken] = useState<boolean>(() =>
    hasInMemoryAccessToken()
  );
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let listenerHandle: { remove: () => Promise<void> } | undefined;

    CapacitorApp.addListener('backButton', () => {
      if (txModalOpen) {
        setTxModalOpen(false);
        setEditingTx(null);
        return;
      }
      if (calcOpen) {
        setCalcOpen(false);
        return;
      }
      if (showTrashModal) {
        setShowTrashModal(false);
        return;
      }
      if (drawerOpen) {
        setDrawerOpen(false);
        return;
      }
      if (screen === 'person_loan') {
        setSelectedPersonId(null);
        setScreen('loans');
        return;
      }
      if (screen !== 'dashboard') {
        setScreen('dashboard');
        return;
      }
      void CapacitorApp.exitApp();
    }).then((handle) => {
      listenerHandle = handle;
    });

    return () => {
      if (listenerHandle) {
        void listenerHandle.remove();
      }
    };
  }, [screen, drawerOpen, txModalOpen, calcOpen, showTrashModal]);

  useEffect(() => {
    const unsub = initGoogleAuth(({ user, hasToken }) => {
      if (user) {
        const email = user.email || 'Google Account';
        setGoogleUserEmail(email);
        setHasDriveToken(hasToken);
        setState((prev) =>
          prev.cloudBackup.connectedEmail === email
            ? prev
            : {
                ...prev,
                cloudBackup: { ...prev.cloudBackup, connectedEmail: email },
              }
        );
      } else {
        setGoogleUserEmail(null);
        setHasDriveToken(false);
      }
    });
    return () => unsub();
  }, []);

  const performDriveSync = async (snapshot: AppState) => {
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      const nowIso = getNowDhaka().iso;
      const payload: AppState = {
        ...snapshot,
        lastBackupAt: nowIso,
        cloudBackup: {
          ...snapshot.cloudBackup,
          lastCloudBackupAt: nowIso,
        },
      };
      const result = await uploadBackupToGoogleDrive(
        payload,
        snapshot.cloudBackup.driveFileId
      );
      setState((prev) => ({
        ...prev,
        lastBackupAt: nowIso,
        cloudBackup: {
          ...prev.cloudBackup,
          lastCloudBackupAt: nowIso,
          driveFileId: result.fileId,
        },
      }));
      setCloudSyncStatus('synced');
    } catch (err) {
      if (isDrivePermissionError(err)) {
        setHasDriveToken(false);
        setCloudSyncStatus('error');
        setCloudSyncError(DRIVE_PERMISSION_DENIED);
        setState((prev) =>
          prev.cloudBackup.autoBackupEnabled
            ? {
                ...prev,
                cloudBackup: { ...prev.cloudBackup, autoBackupEnabled: false },
              }
            : prev
        );
        return;
      }
      if (err instanceof Error && (err.message === 'AUTH_EXPIRED' || err.message === 'NO_ACCESS_TOKEN')) {
        setHasDriveToken(false);
      }
      setCloudSyncStatus('error');
      setCloudSyncError(err instanceof Error ? err.message : 'Cloud backup sync failed.');
    }
  };

  // Automatic debounced cloud backup when Auto Backup is ON & signed in with Drive token
  useEffect(() => {
    if (!state.cloudBackup.autoBackupEnabled || !hasDriveToken) return;
    if (
      state.cloudBackup.lastCloudBackupAt &&
      new Date(state.lastModifiedAt).getTime() <=
        new Date(state.cloudBackup.lastCloudBackupAt).getTime()
    ) {
      return;
    }

    const timer = setTimeout(() => {
      void performDriveSync(state);
    }, 2000);
    return () => clearTimeout(timer);
  }, [state.lastModifiedAt, state.cloudBackup.autoBackupEnabled, hasDriveToken]);

  useEffect(() => {
    if (!undoToastTxId) return;
    const timer = setTimeout(() => setUndoToastTxId(null), 6000);
    return () => clearTimeout(timer);
  }, [undoToastTxId]);

  const { language } = state.settings;
  const trashCount = state.transactions.filter((tx) => Boolean(tx.deletedAt)).length;

  const updateState = (updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      return {
        ...next,
        lastModifiedAt: getNowDhaka().iso,
      };
    });
  };

  // Transactions
  const handleSaveTransaction = (payload: {
    id?: string;
    type: TransactionType;
    amountPoisha: number;
    categoryId?: string;
    walletId: string;
    toWalletId?: string;
    description: string;
    date: string;
    time: string;
  }) => {
    const nowIso = getNowDhaka().iso;
    updateState((prev) => {
      if (payload.id) {
        return {
          ...prev,
          transactions: prev.transactions.map((tx) =>
            tx.id === payload.id
              ? {
                  ...tx,
                  type: payload.type,
                  amountPoisha: payload.amountPoisha,
                  categoryId: payload.categoryId,
                  walletId: payload.walletId,
                  toWalletId: payload.toWalletId,
                  description: payload.description,
                  date: payload.date,
                  time: payload.time,
                  updatedAt: nowIso,
                }
              : tx
          ),
        };
      }
      const created: Transaction = {
        id: generateId('tx'),
        type: payload.type,
        amountPoisha: payload.amountPoisha,
        categoryId: payload.categoryId,
        walletId: payload.walletId,
        toWalletId: payload.toWalletId,
        description: payload.description,
        date: payload.date,
        time: payload.time,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      return {
        ...prev,
        transactions: [created, ...prev.transactions],
      };
    });
  };

  const handleSoftDeleteTransaction = (txId: string) => {
    const nowIso = getNowDhaka().iso;
    updateState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) =>
        tx.id === txId ? { ...tx, deletedAt: nowIso, updatedAt: nowIso } : tx
      ),
    }));
    setUndoToastTxId(txId);
  };

  const handleRestoreTransaction = (txId: string) => {
    const nowIso = getNowDhaka().iso;
    updateState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) =>
        tx.id === txId ? { ...tx, deletedAt: undefined, updatedAt: nowIso } : tx
      ),
    }));
    if (undoToastTxId === txId) setUndoToastTxId(null);
  };

  const handlePermanentDeleteTransaction = (txId: string) => {
    updateState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== txId),
    }));
  };

  const handleAddCustomCategory = (name: string, type: 'income' | 'expense'): Category => {
    const created: Category = {
      id: generateId('cat'),
      name,
      type,
      icon: 'Tag',
      isCustom: true,
    };
    updateState((prev) => ({
      ...prev,
      categories: [...prev.categories, created],
    }));
    return created;
  };

  // Loans
  const handleAddPerson = (data: {
    name: string;
    phone?: string;
    openingBalancePoisha: number;
    openingDirection: 'receive' | 'pay';
  }) => {
    const now = getNowDhaka();
    const personId = generateId('person');
    const newPerson = {
      id: personId,
      name: data.name,
      phone: data.phone,
      createdAt: now.iso,
      updatedAt: now.iso,
    };

    const initialEntries =
      data.openingBalancePoisha > 0
        ? [
            {
              id: generateId('ltx'),
              personId,
              payablePoisha:
                data.openingDirection === 'receive' ? data.openingBalancePoisha : 0,
              receivedPoisha:
                data.openingDirection === 'pay' ? data.openingBalancePoisha : 0,
              description:
                data.openingDirection === 'receive'
                  ? t(language, 'iWillReceive')
                  : t(language, 'iWillPay'),
              date: now.date,
              time: now.time,
              createdAt: now.iso,
              updatedAt: now.iso,
            },
          ]
        : [];

    updateState((prev) => ({
      ...prev,
      loanPeople: [newPerson, ...prev.loanPeople],
      loanTransactions: [...initialEntries, ...prev.loanTransactions],
    }));
  };

  const handleUpdatePerson = (
    personId: string,
    updates: { name: string; phone?: string }
  ) => {
    const nowIso = getNowDhaka().iso;
    updateState((prev) => ({
      ...prev,
      loanPeople: prev.loanPeople.map((p) =>
        p.id === personId
          ? { ...p, name: updates.name, phone: updates.phone, updatedAt: nowIso }
          : p
      ),
    }));
  };

  const handleDeletePerson = (personId: string) => {
    updateState((prev) => ({
      ...prev,
      loanPeople: prev.loanPeople.filter((p) => p.id !== personId),
      loanTransactions: prev.loanTransactions.filter((lt) => lt.personId !== personId),
    }));
    setSelectedPersonId(null);
    setScreen('loans');
  };

  const handleSaveLoanEntry = (entry: {
    id?: string;
    personId: string;
    payablePoisha: number;
    receivedPoisha: number;
    description: string;
    date: string;
    time: string;
  }) => {
    const nowIso = getNowDhaka().iso;
    updateState((prev) => {
      if (entry.id) {
        return {
          ...prev,
          loanTransactions: prev.loanTransactions.map((lt) =>
            lt.id === entry.id
              ? {
                  ...lt,
                  payablePoisha: entry.payablePoisha,
                  receivedPoisha: entry.receivedPoisha,
                  description: entry.description,
                  date: entry.date,
                  time: entry.time,
                  updatedAt: nowIso,
                }
              : lt
          ),
        };
      }
      const created = {
        id: generateId('ltx'),
        personId: entry.personId,
        payablePoisha: entry.payablePoisha,
        receivedPoisha: entry.receivedPoisha,
        description: entry.description,
        date: entry.date,
        time: entry.time,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      return {
        ...prev,
        loanTransactions: [created, ...prev.loanTransactions],
      };
    });
  };

  const handleDeleteLoanEntry = (entryId: string) => {
    updateState((prev) => ({
      ...prev,
      loanTransactions: prev.loanTransactions.filter((lt) => lt.id !== entryId),
    }));
  };

  // Wallets
  const handleCreateWallet = (data: {
    name: string;
    kind: WalletKind;
    openingBalancePoisha: number;
  }) => {
    const nowIso = getNowDhaka().iso;
    const created = {
      id: generateId('wallet'),
      name: data.name,
      kind: data.kind,
      openingBalancePoisha: data.openingBalancePoisha,
      archived: false,
      createdAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      wallets: [...prev.wallets, created],
    }));
  };

  const handleUpdateWallet = (
    walletId: string,
    updates: { name: string; kind: WalletKind; openingBalancePoisha: number }
  ) => {
    updateState((prev) => ({
      ...prev,
      wallets: prev.wallets.map((w) =>
        w.id === walletId
          ? {
              ...w,
              name: updates.name,
              kind: updates.kind,
              openingBalancePoisha: updates.openingBalancePoisha,
            }
          : w
      ),
    }));
  };

  const handleToggleArchiveWallet = (walletId: string) => {
    updateState((prev) => ({
      ...prev,
      wallets: prev.wallets.map((w) =>
        w.id === walletId ? { ...w, archived: !w.archived } : w
      ),
    }));
  };

  // Settings, Budgets, Goals, Recurring
  const handleChangeLanguage = (lang: LanguageCode) => {
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, language: lang },
    }));
  };

  const handleLogRecurringNow = (rule: RecurringRule) => {
    const now = getNowDhaka();
    const newTx: Transaction = {
      id: generateId('tx'),
      type: rule.type,
      amountPoisha: rule.amountPoisha,
      categoryId: rule.categoryId,
      walletId: rule.walletId,
      description: rule.title,
      date: now.date,
      time: now.time,
      createdAt: now.iso,
      updatedAt: now.iso,
    };
    const nextDate = advanceDateByFrequency(rule.nextDueDate, rule.frequency);
    updateState((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
      recurringRules: prev.recurringRules.map((r) =>
        r.id === rule.id ? { ...r, nextDueDate: nextDate } : r
      ),
    }));
  };

  const activePerson = selectedPersonId
    ? state.loanPeople.find((p) => p.id === selectedPersonId) || null
    : null;

  return (
    <div className="min-h-screen bg-[#0F141E] text-white">
      {screen === 'dashboard' && (
        <DashboardScreen
          state={state}
          dateFilter={dateFilter}
          onChangeDateFilter={setDateFilter}
          onOpenDrawer={() => setDrawerOpen(true)}
          onNavigate={(nextScreen) => setScreen(nextScreen)}
          onOpenAddTransaction={(type) => {
            setEditingTx(null);
            setTxModalInitialType(type);
            setTxModalOpen(true);
          }}
        />
      )}

      {screen === 'transactions' && (
        <AllTransactionsScreen
          state={state}
          dateFilter={dateFilter}
          onChangeDateFilter={setDateFilter}
          onBack={() => setScreen('dashboard')}
          onAddTransaction={(type) => {
            setEditingTx(null);
            setTxModalInitialType(type);
            setTxModalOpen(true);
          }}
          onEditTransaction={(tx) => {
            setEditingTx(tx);
            setTxModalInitialType(tx.type);
            setTxModalOpen(true);
          }}
          onSoftDeleteTransaction={handleSoftDeleteTransaction}
          onRestoreTransaction={handleRestoreTransaction}
          onPermanentDeleteTransaction={handlePermanentDeleteTransaction}
          showTrashModal={showTrashModal}
          onSetShowTrashModal={setShowTrashModal}
        />
      )}

      {screen === 'loans' && (
        <AllLoanScreen
          state={state}
          onBack={() => setScreen('dashboard')}
          onSelectPerson={(personId) => {
            setSelectedPersonId(personId);
            setScreen('person_loan');
          }}
          onAddPerson={handleAddPerson}
        />
      )}

      {screen === 'person_loan' && activePerson && (
        <PersonLoanScreen
          state={state}
          person={activePerson}
          onBack={() => setScreen('loans')}
          onUpdatePerson={handleUpdatePerson}
          onDeletePerson={handleDeletePerson}
          onSaveLoanEntry={handleSaveLoanEntry}
          onDeleteLoanEntry={handleDeleteLoanEntry}
        />
      )}

      {screen === 'person_loan' && !activePerson && (
        <AllLoanScreen
          state={state}
          onBack={() => setScreen('dashboard')}
          onSelectPerson={(personId) => {
            setSelectedPersonId(personId);
            setScreen('person_loan');
          }}
          onAddPerson={handleAddPerson}
        />
      )}

      {screen === 'wallets' && (
        <WalletsScreen
          state={state}
          onBack={() => setScreen('dashboard')}
          onCreateWallet={handleCreateWallet}
          onUpdateWallet={handleUpdateWallet}
          onToggleArchiveWallet={handleToggleArchiveWallet}
          onEditTransaction={(tx) => {
            setEditingTx(tx);
            setTxModalInitialType(tx.type);
            setTxModalOpen(true);
          }}
        />
      )}

      {screen === 'monthly' && (
        <MonthlyViewScreen state={state} onBack={() => setScreen('dashboard')} />
      )}

      {screen === 'yearly' && (
        <YearlyViewScreen state={state} onBack={() => setScreen('dashboard')} />
      )}

      {screen === 'backup' && (
        <BackupRestoreScreen
          state={state}
          googleUserEmail={googleUserEmail}
          hasDriveToken={hasDriveToken}
          cloudSyncStatus={cloudSyncStatus}
          cloudSyncError={cloudSyncError}
          onBack={() => setScreen('dashboard')}
          onMarkBackedUp={(iso) =>
            setState((prev) => ({ ...prev, lastBackupAt: iso }))
          }
          onRestoreState={(restored) => {
            setState(restored);
            setCloudSyncStatus('idle');
            setCloudSyncError(null);
          }}
          onUpdateCloudBackup={(updates) =>
            setState((prev) => ({
              ...prev,
              cloudBackup: { ...prev.cloudBackup, ...updates },
            }))
          }
          onSyncNowToDrive={() => performDriveSync(state)}
          onClearCloudSyncStatus={() => {
            setCloudSyncStatus('idle');
            setCloudSyncError(null);
          }}
          onGoogleAuthUpdated={(email, hasToken) => {
            setGoogleUserEmail(email);
            setHasDriveToken(hasToken);
            if (hasToken || !email) {
              setCloudSyncStatus('idle');
              setCloudSyncError(null);
            }
          }}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          state={state}
          onBack={() => setScreen('dashboard')}
          onChangeLanguage={handleChangeLanguage}
          onChangeShowDecimals={(show) =>
            updateState((prev) => ({
              ...prev,
              settings: { ...prev.settings, showDecimals: show },
            }))
          }
          onChangeDefaultWallet={(walletId) =>
            updateState((prev) => ({
              ...prev,
              settings: { ...prev.settings, defaultWalletId: walletId },
            }))
          }
          onUpdateMonthlyBudget={(monthlyLimitPoisha, alertThresholdPercent) =>
            updateState((prev) => ({
              ...prev,
              budget: {
                ...prev.budget,
                monthlyLimitPoisha,
                alertThresholdPercent,
              },
            }))
          }
          onAddSavingsGoal={(goal) =>
            updateState((prev) => ({
              ...prev,
              savingsGoals: [
                ...prev.savingsGoals,
                {
                  id: generateId('goal'),
                  name: goal.name,
                  targetPoisha: goal.targetPoisha,
                  savedPoisha: goal.savedPoisha,
                  deadline: goal.deadline,
                  createdAt: getNowDhaka().iso,
                },
              ],
            }))
          }
          onContributeGoal={(goalId, addPoisha) =>
            updateState((prev) => ({
              ...prev,
              savingsGoals: prev.savingsGoals.map((g) =>
                g.id === goalId ? { ...g, savedPoisha: g.savedPoisha + addPoisha } : g
              ),
            }))
          }
          onDeleteGoal={(goalId) =>
            updateState((prev) => ({
              ...prev,
              savingsGoals: prev.savingsGoals.filter((g) => g.id !== goalId),
            }))
          }
          onAddRecurringRule={(rule) =>
            updateState((prev) => ({
              ...prev,
              recurringRules: [
                ...prev.recurringRules,
                {
                  id: generateId('rec'),
                  title: rule.title,
                  type: rule.type,
                  amountPoisha: rule.amountPoisha,
                  categoryId: rule.categoryId,
                  walletId: rule.walletId,
                  frequency: rule.frequency,
                  nextDueDate: rule.nextDueDate,
                  active: true,
                  createdAt: getNowDhaka().iso,
                },
              ],
            }))
          }
          onLogRecurringNow={handleLogRecurringNow}
          onDeleteRecurringRule={(ruleId) =>
            updateState((prev) => ({
              ...prev,
              recurringRules: prev.recurringRules.filter((r) => r.id !== ruleId),
            }))
          }
          onOpenCalculator={() => setCalcOpen(true)}
        />
      )}

      {/* Slide-out Navigation Drawer */}
      <DrawerNav
        open={drawerOpen}
        activeScreen={screen}
        language={language}
        trashCount={trashCount}
        onClose={() => setDrawerOpen(false)}
        onNavigate={(nextScreen) => setScreen(nextScreen)}
        onOpenCalculator={() => setCalcOpen(true)}
        onOpenTrash={() => {
          setScreen('transactions');
          setShowTrashModal(true);
        }}
      />

      {/* Add / Edit Transaction Modal */}
      <TransactionModal
        open={txModalOpen}
        state={state}
        initialType={txModalInitialType}
        editingTransaction={editingTx}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
        onAddCustomCategory={handleAddCustomCategory}
      />

      {/* Global Calculator Modal */}
      <CalculatorModal
        open={calcOpen}
        language={language}
        onClose={() => setCalcOpen(false)}
      />

      {/* Undo Soft Delete Toast */}
      {undoToastTxId && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-sm rounded-xl bg-[#1E293C] border border-white/15 px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
          <span className="text-sm text-white font-medium">
            {t(language, 'movedToTrash')}
          </span>
          <button
            type="button"
            onClick={() => handleRestoreTransaction(undoToastTxId)}
            className="min-h-[36px] px-3 rounded-lg bg-[#00C99A] text-[#0A1019] text-xs font-bold whitespace-nowrap"
          >
            {t(language, 'undo')}
          </button>
        </div>
      )}
    </div>
  );
}
