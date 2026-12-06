import { AppState, Category, Wallet } from '../types/finance';
import { getNowDhaka } from './money';

export const STORAGE_KEY = 'my_daily_hisab_state_v1';
const CURRENT_VERSION = 1;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function createDefaultWallets(nowIso: string): Wallet[] {
  return [
    { id: 'wallet_cash', name: 'Cash', kind: 'cash', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
    { id: 'wallet_bank', name: 'Bank', kind: 'bank', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
    { id: 'wallet_bkash', name: 'bKash', kind: 'bkash', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
    { id: 'wallet_nagad', name: 'Nagad', kind: 'nagad', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
    { id: 'wallet_rocket', name: 'Rocket', kind: 'rocket', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
  ];
}

export function createDefaultCategories(): Category[] {
  return [
    // Income
    { id: 'cat_salary', name: 'Salary', nameBn: 'বেতন', type: 'income', icon: 'Briefcase' },
    { id: 'cat_business', name: 'Business', nameBn: 'ব্যবসা', type: 'income', icon: 'Store' },
    { id: 'cat_freelance', name: 'Freelance', nameBn: 'ফ্রিল্যান্স', type: 'income', icon: 'Laptop' },
    { id: 'cat_gift', name: 'Gift / Bonus', nameBn: 'উপহার / বোনাস', type: 'income', icon: 'Gift' },
    { id: 'cat_investment', name: 'Investment', nameBn: 'বিনিয়োগ', type: 'income', icon: 'TrendingUp' },
    { id: 'cat_other_income', name: 'Other Income', nameBn: 'অন্যান্য আয়', type: 'income', icon: 'PlusCircle' },
    // Expense
    { id: 'cat_food', name: 'Food & Dining', nameBn: 'খাবার', type: 'expense', icon: 'Utensils' },
    { id: 'cat_groceries', name: 'Groceries / Bazar', nameBn: 'বাজার', type: 'expense', icon: 'ShoppingBasket' },
    { id: 'cat_transport', name: 'Transport', nameBn: 'যাতায়াত', type: 'expense', icon: 'Bus' },
    { id: 'cat_bills', name: 'Bills & Utilities', nameBn: 'বিল ও ইউটিলিটি', type: 'expense', icon: 'Zap' },
    { id: 'cat_rent', name: 'House Rent', nameBn: 'বাসা ভাড়া', type: 'expense', icon: 'Home' },
    { id: 'cat_health', name: 'Health & Medicine', nameBn: 'স্বাস্থ্য ও ঔষধ', type: 'expense', icon: 'HeartPulse' },
    { id: 'cat_shopping', name: 'Shopping', nameBn: 'কেনাকাটা', type: 'expense', icon: 'ShoppingBag' },
    { id: 'cat_education', name: 'Education', nameBn: 'শিক্ষা', type: 'expense', icon: 'GraduationCap' },
    { id: 'cat_mobile', name: 'Mobile & Internet', nameBn: 'মোবাইল ও ইন্টারনেট', type: 'expense', icon: 'Smartphone' },
    { id: 'cat_other_expense', name: 'Other Expense', nameBn: 'অন্যান্য ব্যয়', type: 'expense', icon: 'MoreHorizontal' },
  ];
}

export function createInitialAppState(): AppState {
  const nowIso = getNowDhaka().iso;
  return {
    version: CURRENT_VERSION,
    wallets: createDefaultWallets(nowIso),
    categories: createDefaultCategories(),
    transactions: [],
    loanPeople: [],
    loanTransactions: [],
    budget: {
      monthlyLimitPoisha: 0,
      alertThresholdPercent: 80,
      categoryLimitsPoisha: {},
    },
    savingsGoals: [],
    recurringRules: [],
    settings: {
      language: 'en',
      currencyCode: 'BDT',
      timezone: 'Asia/Dhaka',
      defaultWalletId: 'wallet_cash',
      showDecimals: false,
    },
    cloudBackup: {
      autoBackupEnabled: false,
      lastCloudBackupAt: null,
      connectedEmail: null,
      driveFileId: null,
    },
    lastBackupAt: null,
    lastModifiedAt: nowIso,
  };
}

export function purgeExpiredTrash(state: AppState): AppState {
  const nowMs = Date.now();
  const filtered = state.transactions.filter((tx) => {
    if (!tx.deletedAt) return true;
    const deletedMs = new Date(tx.deletedAt).getTime();
    if (Number.isNaN(deletedMs)) return true;
    return nowMs - deletedMs < THIRTY_DAYS_MS;
  });
  if (filtered.length === state.transactions.length) return state;
  return { ...state, transactions: filtered };
}

export function validateAndNormalizeState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (!Array.isArray(obj.wallets) || !Array.isArray(obj.transactions)) {
    return null;
  }

  const base = createInitialAppState();
  const wallets = obj.wallets as Wallet[];
  const hasValidWallets = wallets.every(
    (w) =>
      w &&
      typeof w.id === 'string' &&
      typeof w.name === 'string' &&
      typeof w.openingBalancePoisha === 'number'
  );
  if (!hasValidWallets || wallets.length === 0) return null;

  const transactions = obj.transactions as AppState['transactions'];
  const hasValidTx = transactions.every(
    (tx) =>
      tx &&
      typeof tx.id === 'string' &&
      (tx.type === 'income' || tx.type === 'expense' || tx.type === 'transfer') &&
      typeof tx.amountPoisha === 'number' &&
      typeof tx.walletId === 'string' &&
      typeof tx.date === 'string'
  );
  if (!hasValidTx) return null;

  const loanPeople = Array.isArray(obj.loanPeople)
    ? (obj.loanPeople as AppState['loanPeople'])
    : [];
  const loanTransactions = Array.isArray(obj.loanTransactions)
    ? (obj.loanTransactions as AppState['loanTransactions'])
    : [];

  return purgeExpiredTrash({
    version: typeof obj.version === 'number' ? obj.version : CURRENT_VERSION,
    wallets,
    categories:
      Array.isArray(obj.categories) && obj.categories.length > 0
        ? (obj.categories as Category[])
        : base.categories,
    transactions,
    loanPeople,
    loanTransactions,
    budget:
      obj.budget && typeof obj.budget === 'object'
        ? { ...base.budget, ...(obj.budget as AppState['budget']) }
        : base.budget,
    savingsGoals: Array.isArray(obj.savingsGoals)
      ? (obj.savingsGoals as AppState['savingsGoals'])
      : [],
    recurringRules: Array.isArray(obj.recurringRules)
      ? (obj.recurringRules as AppState['recurringRules'])
      : [],
    settings:
      obj.settings && typeof obj.settings === 'object'
        ? { ...base.settings, ...(obj.settings as AppState['settings']) }
        : base.settings,
    cloudBackup:
      obj.cloudBackup && typeof obj.cloudBackup === 'object'
        ? { ...base.cloudBackup, ...(obj.cloudBackup as AppState['cloudBackup']) }
        : base.cloudBackup,
    lastBackupAt: typeof obj.lastBackupAt === 'string' ? obj.lastBackupAt : null,
    lastModifiedAt:
      typeof obj.lastModifiedAt === 'string' ? obj.lastModifiedAt : base.lastModifiedAt,
  });
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAppState();
    const parsed = JSON.parse(raw);
    const normalized = validateAndNormalizeState(parsed);
    return normalized ?? createInitialAppState();
  } catch {
    return createInitialAppState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors silently to avoid crashing UI
  }
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
