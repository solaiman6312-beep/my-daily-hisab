import React, { useState } from 'react';
import {
  Menu,
  Wallet,
  Settings,
  Calendar,
  CalendarDays,
  CalendarRange,
  Users,
  HardDriveDownload,
  ListOrdered,
  TrendingUp,
  TrendingDown,
  Scale,
  X,
  AlertTriangle,
} from 'lucide-react';
import { AppState, DateFilter, DateFilterPreset, ScreenId } from '../types/finance';
import {
  calculateNetWorthPoisha,
  calculatePeriodSummary,
  filterActiveTransactions,
  getMonthlyExpensePoisha,
} from '../utils/calculations';
import {
  formatBDT,
  formatDateDDMMYYYY,
  formatDisplayDate,
  formatDisplayTime,
  getNowDhaka,
} from '../utils/money';
import { t } from '../utils/i18n';
import { IncomeExpenseGauge } from './Charts';
import { CategoryIcon } from './CategoryIcon';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';

interface DashboardScreenProps {
  state: AppState;
  dateFilter: DateFilter;
  onChangeDateFilter: (filter: DateFilter) => void;
  onOpenDrawer: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenAddTransaction: (defaultType: 'income' | 'expense') => void;
}

export function DashboardScreen({
  state,
  dateFilter,
  onChangeDateFilter,
  onOpenDrawer,
  onNavigate,
  onOpenAddTransaction,
}: DashboardScreenProps) {
  const { language, showDecimals } = state.settings;
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customStart, setCustomStart] = useState(
    dateFilter.customStartDate || getNowDhaka().date
  );
  const [customEnd, setCustomEnd] = useState(
    dateFilter.customEndDate || getNowDhaka().date
  );

  const netWorthPoisha = calculateNetWorthPoisha(state);
  const filteredTransactions = filterActiveTransactions(state.transactions, dateFilter);
  const summary = calculatePeriodSummary(filteredTransactions);

  // Budget warning check for current month
  const currentMonth = getNowDhaka().date.slice(0, 7);
  const monthExpensePoisha = getMonthlyExpensePoisha(state.transactions, currentMonth);
  const budgetLimit = state.budget.monthlyLimitPoisha;
  const budgetPct =
    budgetLimit > 0 ? Math.round((monthExpensePoisha / budgetLimit) * 100) : 0;
  const showBudgetAlert =
    budgetLimit > 0 && budgetPct >= state.budget.alertThresholdPercent;

  const filterPresets: { id: DateFilterPreset; label: string }[] = [
    { id: 'all', label: t(language, 'all') },
    { id: 'today', label: t(language, 'today') },
    { id: 'monthly', label: t(language, 'monthly') },
    { id: 'yearly', label: t(language, 'yearly') },
  ];

  const quickGridItems: {
    id: string;
    label: string;
    icon: React.ReactNode;
    accentClass: string;
    onClick: () => void;
  }[] = [
    {
      id: 'today',
      label: t(language, 'today'),
      icon: <Calendar className="w-6 h-6" />,
      accentClass: 'text-[#00C99A] bg-[#00C99A]/12',
      onClick: () => {
        onChangeDateFilter({ preset: 'today' });
        onNavigate('transactions');
      },
    },
    {
      id: 'monthly',
      label: t(language, 'monthlyView'),
      icon: <CalendarDays className="w-6 h-6" />,
      accentClass: 'text-sky-400 bg-sky-400/12',
      onClick: () => onNavigate('monthly'),
    },
    {
      id: 'yearly',
      label: t(language, 'yearly'),
      icon: <CalendarRange className="w-6 h-6" />,
      accentClass: 'text-amber-400 bg-amber-400/12',
      onClick: () => onNavigate('yearly'),
    },
    {
      id: 'loan',
      label: t(language, 'allLoan'),
      icon: <Users className="w-6 h-6" />,
      accentClass: 'text-[#F4405F] bg-[#F4405F]/12',
      onClick: () => onNavigate('loans'),
    },
    {
      id: 'backup',
      label: t(language, 'backupRestore'),
      icon: <HardDriveDownload className="w-6 h-6" />,
      accentClass: 'text-emerald-400 bg-emerald-400/12',
      onClick: () => onNavigate('backup'),
    },
    {
      id: 'all_tx',
      label: t(language, 'allTransactions'),
      icon: <ListOrdered className="w-6 h-6" />,
      accentClass: 'text-indigo-400 bg-indigo-400/12',
      onClick: () => onNavigate('transactions'),
    },
  ];

  const recentTx = filteredTransactions.slice(0, 5);

  return (
    <div className="min-h-screen bg-[#0F141E] text-white pb-24">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#0F141E]/95 backdrop-blur-md border-b border-white/8">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onOpenDrawer}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white transition-colors"
            aria-label="Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex flex-col items-center text-center min-w-0">
            <span className="text-[11px] font-semibold tracking-widest text-[#AAB4C5] uppercase">
              {t(language, 'netWorth')}
            </span>
            <span
              className={`text-xl sm:text-2xl font-bold font-mono-num tracking-tight truncate ${
                netWorthPoisha < 0 ? 'text-[#F4405F]' : 'text-white'
              }`}
            >
              {formatBDT(netWorthPoisha, { showDecimals })}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('wallets')}
              className="min-h-[44px] min-w-[44px] px-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white transition-colors"
              aria-label={t(language, 'walletsTitle')}
              title={t(language, 'walletsTitle')}
            >
              <Wallet className="w-5 h-5 text-[#00C99A]" />
              <span className="hidden sm:inline text-xs font-medium whitespace-nowrap">
                {t(language, 'wallet')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-[#AAB4C5] hover:text-white transition-colors"
              aria-label={t(language, 'settings')}
              title={t(language, 'settings')}
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-4 space-y-5">
        {/* Date Filter Controls */}
        <section className="flex items-center gap-2 overflow-x-auto pb-1">
          <div className="flex items-center gap-1.5 bg-[#1C2331] p-1 rounded-xl border border-white/6 shrink-0">
            {filterPresets.map((preset) => {
              const active = dateFilter.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeDateFilter({ preset: preset.id })}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#00C99A] text-[#0A1019] font-semibold'
                      : 'text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowCustomModal(true)}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 border ${
              dateFilter.preset === 'custom'
                ? 'bg-[#00C99A]/15 border-[#00C99A] text-[#00C99A]'
                : 'bg-[#1E293C] border-white/8 text-[#AAB4C5] hover:text-white'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span>
              {dateFilter.preset === 'custom' && dateFilter.customStartDate
                ? `${formatDateDDMMYYYY(dateFilter.customStartDate)} – ${formatDateDDMMYYYY(dateFilter.customEndDate || dateFilter.customStartDate)}`
                : t(language, 'customDate')}
            </span>
          </button>
        </section>

        {/* Budget Alert Banner (only if budget configured and threshold reached) */}
        {showBudgetAlert && (
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="w-full text-left rounded-2xl bg-[#F4405F]/12 border border-[#F4405F]/35 px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <AlertTriangle className="w-5 h-5 text-[#F4405F] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {budgetPct >= 100
                    ? t(language, 'budgetExceeded')
                    : t(language, 'budgetWarning')}
                </p>
                <p className="text-xs text-[#AAB4C5] font-mono-num">
                  {formatBDT(monthExpensePoisha, { showDecimals })} /{' '}
                  {formatBDT(budgetLimit, { showDecimals })} ({budgetPct}%)
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-[#F4405F] whitespace-nowrap">
              {t(language, 'settings')}
            </span>
          </button>
        )}

        {/* Main 2-column desktop layout: Summary+Chart + Quick Access Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Summary & Chart Section */}
          <section className="lg:col-span-7 rounded-2xl bg-[#1C2331] border border-white/8 p-4 sm:p-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              {/* Left: Circular Income vs Expense chart */}
              <div className="sm:col-span-6 flex items-center justify-center">
                <IncomeExpenseGauge
                  incomePoisha={summary.incomePoisha}
                  expensePoisha={summary.expensePoisha}
                  language={language}
                  showDecimals={showDecimals}
                />
              </div>

              {/* Right: Three stacked summary cards for Income, Expense, Balance */}
              <div className="sm:col-span-6 space-y-3">
                <div className="rounded-xl bg-[#111727] border border-white/6 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#00C99A]/15 text-[#00C99A] flex items-center justify-center shrink-0">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-[#AAB4C5] truncate">
                      {t(language, 'income')}
                    </span>
                  </div>
                  <span className="text-base font-bold text-[#00C99A] font-mono-num whitespace-nowrap">
                    {formatBDT(summary.incomePoisha, { showDecimals })}
                  </span>
                </div>

                <div className="rounded-xl bg-[#111727] border border-white/6 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#F4405F]/15 text-[#F4405F] flex items-center justify-center shrink-0">
                      <TrendingDown className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-[#AAB4C5] truncate">
                      {t(language, 'expense')}
                    </span>
                  </div>
                  <span className="text-base font-bold text-[#F4405F] font-mono-num whitespace-nowrap">
                    {formatBDT(summary.expensePoisha, { showDecimals })}
                  </span>
                </div>

                <div className="rounded-xl bg-[#111727] border border-white/6 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#1E293C] text-white flex items-center justify-center shrink-0">
                      <Scale className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-[#AAB4C5] truncate">
                      {t(language, 'balance')}
                    </span>
                  </div>
                  <span
                    className={`text-base font-bold font-mono-num whitespace-nowrap ${
                      summary.balancePoisha >= 0 ? 'text-[#00C99A]' : 'text-[#F4405F]'
                    }`}
                  >
                    {formatBDT(summary.balancePoisha, { showDecimals, signed: true })}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 3x2 Quick-Access Grid (6 items) */}
          <section className="lg:col-span-5">
            <div className="grid grid-cols-3 gap-3">
              {quickGridItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="min-h-[96px] rounded-2xl bg-[#1C2331] hover:bg-[#1E293C] border border-white/8 p-3 flex flex-col items-center justify-center gap-2.5 text-center transition-colors active:scale-[0.98]"
                >
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${item.accentClass}`}>
                    {item.icon}
                  </div>
                  <span className="text-xs font-medium text-white leading-tight line-clamp-2">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Recent Transactions Preview */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-sm sm:text-base font-semibold text-white">
              {t(language, 'recentTransactions')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="min-h-[36px] px-3 rounded-lg bg-[#1E293C] hover:bg-[#27354D] text-xs font-medium text-[#00C99A] transition-colors whitespace-nowrap"
            >
              {t(language, 'viewAll')}
            </button>
          </div>

          {recentTx.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#AAB4C5]">{t(language, 'noTransactions')}</p>
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {recentTx.map((tx) => {
                const cat = state.categories.find((c) => c.id === tx.categoryId);
                const wallet = state.wallets.find((w) => w.id === tx.walletId);
                const toWallet = tx.toWalletId
                  ? state.wallets.find((w) => w.id === tx.toWalletId)
                  : undefined;

                const catLabel =
                  tx.type === 'transfer'
                    ? t(language, 'transfer')
                    : (language === 'bn' && cat?.nameBn ? cat.nameBn : cat?.name) ||
                      t(language, tx.type);

                const walletMeta =
                  tx.type === 'transfer' && toWallet
                    ? `${wallet?.name || ''} → ${toWallet.name}`
                    : wallet?.name || '';

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onNavigate('transactions')}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] rounded-xl px-2 -mx-2 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          tx.type === 'income'
                            ? 'bg-[#00C99A]/15 text-[#00C99A]'
                            : tx.type === 'expense'
                            ? 'bg-[#F4405F]/15 text-[#F4405F]'
                            : 'bg-sky-400/15 text-sky-400'
                        }`}
                      >
                        <CategoryIcon
                          icon={tx.type === 'transfer' ? 'Transfer' : cat?.icon}
                          className="w-5 h-5"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-white truncate">
                            {tx.description || catLabel}
                          </p>
                          {tx.type === 'transfer' && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-400/15 text-sky-300 text-[10px] font-semibold whitespace-nowrap">
                              {t(language, 'transfer')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#AAB4C5] truncate mt-0.5">
                          {catLabel} · {walletMeta} · {formatDisplayDate(tx.date, language)}{' '}
                          {formatDisplayTime(tx.time)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-bold font-mono-num whitespace-nowrap shrink-0 ${
                        tx.type === 'income'
                          ? 'text-[#00C99A]'
                          : tx.type === 'expense'
                          ? 'text-[#F4405F]'
                          : 'text-sky-300'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                      {formatBDT(tx.amountPoisha, { showDecimals })}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Bottom Action Bar: ADD INCOME & ADD EXPENSE */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-[#0F141E]/95 backdrop-blur-md border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-3 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onOpenAddTransaction('income')}
            className="h-12 rounded-xl bg-[#00C99A] hover:bg-[#00B388] active:scale-[0.99] text-[#0A1019] font-bold text-sm tracking-wide transition-all whitespace-nowrap shadow-lg shadow-[#00C99A]/15"
          >
            {t(language, 'addIncome')}
          </button>
          <button
            type="button"
            onClick={() => onOpenAddTransaction('expense')}
            className="h-12 rounded-xl bg-[#F4405F] hover:bg-[#E03150] active:scale-[0.99] text-white font-bold text-sm tracking-wide transition-all whitespace-nowrap shadow-lg shadow-[#F4405F]/15"
          >
            {t(language, 'addExpense')}
          </button>
        </div>
      </div>

      {/* Custom Date Range Picker Modal */}
      {showCustomModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#1C2331] border border-white/10 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-white">
                {t(language, 'customDate')}
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'from')}
                </label>
                <DateInputDDMMYYYY
                  value={customStart}
                  onChange={setCustomStart}
                  language={language}
                  ariaLabel={t(language, 'from')}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'to')}
                </label>
                <DateInputDDMMYYYY
                  value={customEnd}
                  onChange={setCustomEnd}
                  language={language}
                  ariaLabel={t(language, 'to')}
                />
              </div>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#1E293C] text-white text-sm font-medium"
              >
                {t(language, 'cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const start = customStart <= customEnd ? customStart : customEnd;
                  const end = customStart <= customEnd ? customEnd : customStart;
                  onChangeDateFilter({
                    preset: 'custom',
                    customStartDate: start,
                    customEndDate: end,
                  });
                  setShowCustomModal(false);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#00C99A] text-[#0A1019] text-sm font-semibold"
              >
                {t(language, 'apply')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
