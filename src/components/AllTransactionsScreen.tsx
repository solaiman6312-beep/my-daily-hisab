import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  RotateCcw,
} from 'lucide-react';
import {
  AppState,
  DateFilter,
  DateFilterPreset,
  Transaction,
  TransactionType,
} from '../types/finance';
import {
  calculateNetWorthPoisha,
  calculatePeriodSummary,
  filterActiveTransactions,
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
import { ConfirmModal } from './ConfirmModal';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';

interface AllTransactionsScreenProps {
  state: AppState;
  dateFilter: DateFilter;
  onChangeDateFilter: (filter: DateFilter) => void;
  onBack: () => void;
  onAddTransaction: (type: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onSoftDeleteTransaction: (txId: string) => void;
  onRestoreTransaction: (txId: string) => void;
  onPermanentDeleteTransaction: (txId: string) => void;
  showTrashModal: boolean;
  onSetShowTrashModal: (open: boolean) => void;
}

export function AllTransactionsScreen({
  state,
  dateFilter,
  onChangeDateFilter,
  onBack,
  onAddTransaction,
  onEditTransaction,
  onSoftDeleteTransaction,
  onRestoreTransaction,
  onPermanentDeleteTransaction,
  showTrashModal,
  onSetShowTrashModal,
}: AllTransactionsScreenProps) {
  const { language, showDecimals } = state.settings;
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [permDeleteTarget, setPermDeleteTarget] = useState<Transaction | null>(null);

  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customStart, setCustomStart] = useState(
    dateFilter.customStartDate || getNowDhaka().date
  );
  const [customEnd, setCustomEnd] = useState(
    dateFilter.customEndDate || getNowDhaka().date
  );

  const netWorthPoisha = calculateNetWorthPoisha(state);
  const dateFiltered = filterActiveTransactions(state.transactions, dateFilter);
  const summary = calculatePeriodSummary(dateFiltered);

  const visibleTransactions = dateFiltered.filter((tx) => {
    if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
    if (categoryFilter !== 'all') {
      if (tx.type === 'transfer') return false;
      if (tx.categoryId !== categoryFilter) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const cat = state.categories.find((c) => c.id === tx.categoryId);
      const wallet = state.wallets.find((w) => w.id === tx.walletId);
      const toWallet = tx.toWalletId
        ? state.wallets.find((w) => w.id === tx.toWalletId)
        : undefined;
      const haystack = [
        tx.description,
        cat?.name || '',
        cat?.nameBn || '',
        wallet?.name || '',
        toWallet?.name || '',
        tx.type,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const trashedTransactions = state.transactions
    .filter((tx) => Boolean(tx.deletedAt))
    .sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || ''));

  const filterPresets: { id: DateFilterPreset; label: string }[] = [
    { id: 'all', label: t(language, 'all') },
    { id: 'today', label: t(language, 'today') },
    { id: 'monthly', label: t(language, 'monthly') },
    { id: 'yearly', label: t(language, 'yearly') },
  ];

  return (
    <div className="min-h-screen bg-[#0F141E] text-white pb-20">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0F141E]/95 backdrop-blur-md border-b border-white/8">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold text-white truncate">
              {t(language, 'allTransactions')}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSetShowTrashModal(true)}
              className="min-h-[42px] px-3 rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-[#AAB4C5] hover:text-white flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">{t(language, 'trash')}</span>
              {trashedTransactions.length > 0 && (
                <span className="font-mono-num text-[#F4405F] font-bold">
                  ({trashedTransactions.length})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onAddTransaction('expense')}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#00C99A] hover:bg-[#00B388] text-[#0A1019] flex items-center gap-1.5 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t(language, 'addTransaction')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-4 space-y-4">
        {/* Date Filters */}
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

        {/* Summary Strip + Chart */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-4 flex justify-center">
            <IncomeExpenseGauge
              incomePoisha={summary.incomePoisha}
              expensePoisha={summary.expensePoisha}
              language={language}
              showDecimals={showDecimals}
              compact
            />
          </div>

          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#111727] border border-white/6 p-3.5">
              <p className="text-[11px] font-medium text-[#AAB4C5] uppercase">
                {t(language, 'netWorth')}
              </p>
              <p className="text-base sm:text-lg font-bold text-white font-mono-num mt-1 truncate">
                {formatBDT(netWorthPoisha, { showDecimals })}
              </p>
            </div>
            <div className="rounded-xl bg-[#111727] border border-white/6 p-3.5">
              <p className="text-[11px] font-medium text-[#AAB4C5]">
                {t(language, 'income')}
              </p>
              <p className="text-base sm:text-lg font-bold text-[#00C99A] font-mono-num mt-1 truncate">
                {formatBDT(summary.incomePoisha, { showDecimals })}
              </p>
            </div>
            <div className="rounded-xl bg-[#111727] border border-white/6 p-3.5">
              <p className="text-[11px] font-medium text-[#AAB4C5]">
                {t(language, 'expense')}
              </p>
              <p className="text-base sm:text-lg font-bold text-[#F4405F] font-mono-num mt-1 truncate">
                {formatBDT(summary.expensePoisha, { showDecimals })}
              </p>
            </div>
            <div className="rounded-xl bg-[#111727] border border-white/6 p-3.5">
              <p className="text-[11px] font-medium text-[#AAB4C5]">
                {t(language, 'balance')}
              </p>
              <p
                className={`text-base sm:text-lg font-bold font-mono-num mt-1 truncate ${
                  summary.balancePoisha >= 0 ? 'text-[#00C99A]' : 'text-[#F4405F]'
                }`}
              >
                {formatBDT(summary.balancePoisha, { showDecimals, signed: true })}
              </p>
            </div>
          </div>
        </section>

        {/* Search & Type/Category Filters */}
        <section className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-[#AAB4C5] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(language, 'search')}
              className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#1C2331] border border-white/10 text-white placeholder-[#AAB4C5] text-sm focus:outline-none focus:border-[#00C99A]"
            />
          </div>

          <div className="sm:col-span-4 flex items-center gap-1 bg-[#1C2331] p-1 rounded-xl border border-white/8 overflow-x-auto">
            {(['all', 'income', 'expense', 'transfer'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTypeFilter(tp)}
                className={`flex-1 min-h-[36px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === tp
                    ? 'bg-[#1E293C] text-white font-semibold'
                    : 'text-[#AAB4C5] hover:text-white'
                }`}
              >
                {tp === 'all' ? t(language, 'all') : t(language, tp)}
              </button>
            ))}
          </div>

          <div className="sm:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label={t(language, 'category')}
              className="w-full h-11 px-3 rounded-xl bg-[#1C2331] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
            >
              <option value="all">{t(language, 'allCategories')}</option>
              {state.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {language === 'bn' && cat.nameBn ? cat.nameBn : cat.name}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Transaction List */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 overflow-hidden">
          {visibleTransactions.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="text-sm text-[#AAB4C5]">{t(language, 'noTransactions')}</p>
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {visibleTransactions.map((tx) => {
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
                    onClick={() => setSelectedTx(tx)}
                    className="w-full min-h-[68px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors"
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
                          <p className="text-sm font-semibold text-white truncate">
                            {tx.description || catLabel}
                          </p>
                          {tx.type === 'transfer' ? (
                            <span className="px-1.5 py-0.5 rounded bg-sky-400/15 text-sky-300 text-[10px] font-semibold whitespace-nowrap shrink-0">
                              {t(language, 'transfer')}
                            </span>
                          ) : (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                                tx.type === 'income'
                                  ? 'bg-[#00C99A]/15 text-[#00C99A]'
                                  : 'bg-[#F4405F]/15 text-[#F4405F]'
                              }`}
                            >
                              {t(language, tx.type)}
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
                      className={`text-sm sm:text-base font-bold font-mono-num whitespace-nowrap shrink-0 ${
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

      {/* Tap Transaction Action Sheet (Edit / Delete / Cancel) */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#1C2331] border border-white/10 p-5 space-y-3 shadow-2xl">
            <div className="pb-2 border-b border-white/10">
              <p className="text-sm font-bold text-white truncate">
                {selectedTx.description || t(language, selectedTx.type)}
              </p>
              <p className="text-xs text-[#AAB4C5] mt-0.5 font-mono-num">
                {formatBDT(selectedTx.amountPoisha, { showDecimals })} ·{' '}
                {formatDisplayDate(selectedTx.date, language)}{' '}
                {formatDisplayTime(selectedTx.time)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const tx = selectedTx;
                setSelectedTx(null);
                onEditTransaction(tx);
              }}
              className="w-full min-h-[48px] rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Pencil className="w-4 h-4 text-[#00C99A]" />
              <span>{t(language, 'edit')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const id = selectedTx.id;
                setSelectedTx(null);
                onSoftDeleteTransaction(id);
              }}
              className="w-full min-h-[48px] rounded-xl bg-[#F4405F]/15 hover:bg-[#F4405F]/25 text-[#F4405F] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>{t(language, 'delete')}</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedTx(null)}
              className="w-full min-h-[48px] rounded-xl bg-[#111727] hover:bg-[#1E293C] text-[#AAB4C5] hover:text-white text-sm font-medium transition-colors"
            >
              {t(language, 'cancel')}
            </button>
          </div>
        </div>
      )}

      {/* Trash (30 Days) Modal */}
      {showTrashModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-2xl bg-[#1C2331] border border-white/10 flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">{t(language, 'trash')}</h3>
              <button
                type="button"
                onClick={() => onSetShowTrashModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {trashedTransactions.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#AAB4C5]">
                  {t(language, 'trashEmpty')}
                </p>
              ) : (
                <div className="divide-y divide-white/8">
                  {trashedTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {tx.description || t(language, tx.type)}
                        </p>
                        <p className="text-xs text-[#AAB4C5] font-mono-num mt-0.5">
                          {formatBDT(tx.amountPoisha, { showDecimals })} ·{' '}
                          {formatDisplayDate(tx.date, language)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRestoreTransaction(tx.id)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#00C99A]/15 text-[#00C99A] text-xs font-semibold flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t(language, 'restore')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPermDeleteTarget(tx)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#F4405F]/15 text-[#F4405F] text-xs font-semibold"
                        >
                          {t(language, 'delete')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Custom Date Modal */}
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

      {/* Confirm Permanent Delete */}
      <ConfirmModal
        open={Boolean(permDeleteTarget)}
        title={t(language, 'confirmDeleteForeverTitle')}
        message={t(language, 'confirmDeleteForeverBody')}
        confirmLabel={t(language, 'deleteForever')}
        cancelLabel={t(language, 'cancel')}
        danger
        onConfirm={() => {
          if (permDeleteTarget) onPermanentDeleteTransaction(permDeleteTarget.id);
          setPermDeleteTarget(null);
        }}
        onCancel={() => setPermDeleteTarget(null)}
      />
    </div>
  );
}
