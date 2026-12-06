export type LanguageCode = 'en' | 'bn';

export type ScreenId =
  | 'dashboard'
  | 'transactions'
  | 'loans'
  | 'person_loan'
  | 'wallets'
  | 'monthly'
  | 'yearly'
  | 'backup'
  | 'settings';

export type DateFilterPreset = 'all' | 'today' | 'monthly' | 'yearly' | 'custom';

export interface DateFilter {
  preset: DateFilterPreset;
  customStartDate?: string; // YYYY-MM-DD
  customEndDate?: string; // YYYY-MM-DD
}

export type TransactionType = 'income' | 'expense' | 'transfer';

export type WalletKind = 'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket' | 'custom';

export interface Wallet {
  id: string;
  name: string;
  kind: WalletKind;
  openingBalancePoisha: number;
  archived: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  nameBn?: string;
  type: 'income' | 'expense';
  icon: string;
  isCustom?: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amountPoisha: number; // Always positive integer poisha (1 BDT = 100 poisha)
  categoryId?: string; // Required for income/expense, omitted for transfer
  walletId: string; // Source wallet for transfer, target wallet for income/expense
  toWalletId?: string; // Destination wallet for transfer
  description: string;
  date: string; // YYYY-MM-DD in Asia/Dhaka
  time: string; // HH:mm
  createdAt: string;
  updatedAt: string;
  deletedAt?: string; // Set when moved to 30-day Trash
}

export interface LoanPerson {
  id: string;
  name: string;
  phone?: string;
  createdAt: string;
  updatedAt: string;
}

export type LoanEntryDirection = 'receivable_add' | 'received_payment';

export interface LoanTransaction {
  id: string;
  personId: string;
  // payablePoisha = amount entered in "৳ Payable" (increases Receivable / reduces Payable)
  // receivedPoisha = amount entered in "৳ Received" (reduces Receivable / increases Payable)
  payablePoisha: number;
  receivedPoisha: number;
  description: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  createdAt: string;
  updatedAt: string;
}

export interface BudgetConfig {
  monthlyLimitPoisha: number;
  alertThresholdPercent: number; // e.g. 80
  categoryLimitsPoisha: Record<string, number>;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetPoisha: number;
  savedPoisha: number;
  deadline?: string; // YYYY-MM-DD
  createdAt: string;
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringRule {
  id: string;
  title: string;
  type: 'income' | 'expense';
  amountPoisha: number;
  categoryId: string;
  walletId: string;
  frequency: RecurringFrequency;
  nextDueDate: string; // YYYY-MM-DD
  active: boolean;
  createdAt: string;
}

export interface CloudBackupConfig {
  autoBackupEnabled: boolean;
  lastCloudBackupAt: string | null;
  connectedEmail: string | null;
  driveFileId: string | null;
}

export interface AppSettings {
  language: LanguageCode;
  currencyCode: 'BDT';
  timezone: 'Asia/Dhaka';
  defaultWalletId: string;
  showDecimals: boolean;
}

export interface AppState {
  version: number;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  loanPeople: LoanPerson[];
  loanTransactions: LoanTransaction[];
  budget: BudgetConfig;
  savingsGoals: SavingsGoal[];
  recurringRules: RecurringRule[];
  settings: AppSettings;
  cloudBackup: CloudBackupConfig;
  lastBackupAt: string | null;
  lastModifiedAt: string;
}
