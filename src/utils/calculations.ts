import {
  AppState,
  DateFilter,
  LoanPerson,
  LoanTransaction,
  Transaction,
} from '../types/finance';
import { getNowDhaka } from './money';

/**
 * Deterministic balance calculation for every wallet in integer poisha.
 * Transfers move money from source wallet to destination wallet without changing Net Worth.
 */
export function calculateWalletBalances(state: AppState): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const w of state.wallets) {
    balances[w.id] = w.openingBalancePoisha;
  }

  for (const tx of state.transactions) {
    if (tx.deletedAt) continue;
    if (tx.type === 'income') {
      balances[tx.walletId] = (balances[tx.walletId] ?? 0) + tx.amountPoisha;
    } else if (tx.type === 'expense') {
      balances[tx.walletId] = (balances[tx.walletId] ?? 0) - tx.amountPoisha;
    } else if (tx.type === 'transfer') {
      balances[tx.walletId] = (balances[tx.walletId] ?? 0) - tx.amountPoisha;
      if (tx.toWalletId) {
        balances[tx.toWalletId] = (balances[tx.toWalletId] ?? 0) + tx.amountPoisha;
      }
    }
  }
  return balances;
}

export function calculateNetWorthPoisha(state: AppState): number {
  const balances = calculateWalletBalances(state);
  let total = 0;
  for (const w of state.wallets) {
    total += balances[w.id] ?? 0;
  }
  return total;
}

export function matchesDateFilter(dateStr: string, filter: DateFilter): boolean {
  if (filter.preset === 'all') return true;
  const today = getNowDhaka().date; // YYYY-MM-DD
  if (filter.preset === 'today') {
    return dateStr === today;
  }
  if (filter.preset === 'monthly') {
    return dateStr.slice(0, 7) === today.slice(0, 7);
  }
  if (filter.preset === 'yearly') {
    return dateStr.slice(0, 4) === today.slice(0, 4);
  }
  if (filter.preset === 'custom') {
    const start = filter.customStartDate || '0000-01-01';
    const end = filter.customEndDate || '9999-12-31';
    return dateStr >= start && dateStr <= end;
  }
  return true;
}

export function filterActiveTransactions(
  transactions: Transaction[],
  filter: DateFilter
): Transaction[] {
  return transactions
    .filter((tx) => !tx.deletedAt && matchesDateFilter(tx.date, filter))
    .sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      const timeCmp = b.time.localeCompare(a.time);
      if (timeCmp !== 0) return timeCmp;
      return b.createdAt.localeCompare(a.createdAt);
    });
}

/**
 * Computes Income, Expense, and Balance (Income - Expense).
 * Transfers are strictly excluded from Income and Expense totals.
 */
export function calculatePeriodSummary(transactions: Transaction[]): {
  incomePoisha: number;
  expensePoisha: number;
  balancePoisha: number;
} {
  let incomePoisha = 0;
  let expensePoisha = 0;
  for (const tx of transactions) {
    if (tx.deletedAt) continue;
    if (tx.type === 'income') {
      incomePoisha += tx.amountPoisha;
    } else if (tx.type === 'expense') {
      expensePoisha += tx.amountPoisha;
    }
  }
  return {
    incomePoisha,
    expensePoisha,
    balancePoisha: incomePoisha - expensePoisha,
  };
}

/**
 * Net loan balance for a person in integer poisha:
 * > 0 => Receivable (they owe me)
 * < 0 => Payable (I owe them)
 * = 0 => Settled
 */
export function calculatePersonLoanBalance(
  personId: string,
  loanTransactions: LoanTransaction[]
): number {
  let net = 0;
  for (const entry of loanTransactions) {
    if (entry.personId !== personId) continue;
    net += entry.payablePoisha - entry.receivedPoisha;
  }
  return net;
}

export function getPersonLastActivityDate(
  person: LoanPerson,
  loanTransactions: LoanTransaction[]
): string {
  const entries = loanTransactions.filter((e) => e.personId === person.id);
  if (entries.length === 0) return person.createdAt.slice(0, 10);
  let latest = entries[0].date;
  for (const e of entries) {
    if (e.date > latest) latest = e.date;
  }
  return latest;
}

export function calculateAllLoanTotals(
  people: LoanPerson[],
  loanTransactions: LoanTransaction[]
): {
  totalReceivablePoisha: number;
  totalPayablePoisha: number;
} {
  let totalReceivablePoisha = 0;
  let totalPayablePoisha = 0;

  for (const person of people) {
    const net = calculatePersonLoanBalance(person.id, loanTransactions);
    if (net > 0) {
      totalReceivablePoisha += net;
    } else if (net < 0) {
      totalPayablePoisha += Math.abs(net);
    }
  }
  return { totalReceivablePoisha, totalPayablePoisha };
}

export function getMonthlyExpensePoisha(transactions: Transaction[], yearMonth: string): number {
  let sum = 0;
  for (const tx of transactions) {
    if (tx.deletedAt) continue;
    if (tx.type === 'expense' && tx.date.slice(0, 7) === yearMonth) {
      sum += tx.amountPoisha;
    }
  }
  return sum;
}

export function calculatePendingBackupCount(state: AppState): number {
  if (!state.lastBackupAt) {
    const activeTx = state.transactions.filter((t) => !t.deletedAt).length;
    return activeTx + state.loanTransactions.length + state.loanPeople.length;
  }
  const backupMs = new Date(state.lastBackupAt).getTime();
  if (Number.isNaN(backupMs)) return 0;

  let count = 0;
  for (const tx of state.transactions) {
    if (new Date(tx.updatedAt).getTime() > backupMs) count += 1;
  }
  for (const lt of state.loanTransactions) {
    if (new Date(lt.updatedAt).getTime() > backupMs) count += 1;
  }
  for (const lp of state.loanPeople) {
    if (new Date(lp.updatedAt).getTime() > backupMs) count += 1;
  }
  return count;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
