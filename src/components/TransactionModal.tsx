import React, { useEffect, useState } from 'react';
import { Calculator, Plus, X, ArrowRightLeft, AlertTriangle } from 'lucide-react';
import {
  AppState,
  Category,
  Transaction,
  TransactionType,
} from '../types/finance';
import { getNowDhaka, parseBDTToPoisha, poishaToInputString } from '../utils/money';
import { t } from '../utils/i18n';
import { CategoryIcon } from './CategoryIcon';
import { CalculatorModal } from './CalculatorModal';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';

interface TransactionModalProps {
  open: boolean;
  state: AppState;
  initialType: TransactionType;
  editingTransaction?: Transaction | null;
  onClose: () => void;
  onSave: (txData: {
    id?: string;
    type: TransactionType;
    amountPoisha: number;
    categoryId?: string;
    walletId: string;
    toWalletId?: string;
    description: string;
    date: string;
    time: string;
  }) => void;
  onAddCustomCategory: (name: string, type: 'income' | 'expense') => Category;
}

export function TransactionModal({
  open,
  state,
  initialType,
  editingTransaction,
  onClose,
  onSave,
  onAddCustomCategory,
}: TransactionModalProps) {
  const { language, defaultWalletId } = state.settings;
  const activeWallets = state.wallets.filter((w) => !w.archived);

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState(defaultWalletId);
  const [toWalletId, setToWalletId] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [error, setError] = useState('');

  const [showCalc, setShowCalc] = useState(false);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [duplicateConfirmOpen, setDuplicateConfirmOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setShowNewCat(false);
    setNewCatName('');
    setDuplicateConfirmOpen(false);

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountInput(poishaToInputString(editingTransaction.amountPoisha));
      setCategoryId(editingTransaction.categoryId || '');
      setWalletId(editingTransaction.walletId);
      setToWalletId(editingTransaction.toWalletId || '');
      setDescription(editingTransaction.description);
      // Preserve original date & time when editing unless explicitly modified
      setDate(editingTransaction.date);
      setTime(editingTransaction.time);
    } else {
      const now = getNowDhaka();
      const tType = initialType;
      setType(tType);
      setAmountInput('');
      const matchingCats = state.categories.filter((c) => c.type === (tType === 'transfer' ? 'expense' : tType));
      setCategoryId(matchingCats[0]?.id || '');
      const fallbackWallet =
        activeWallets.find((w) => w.id === defaultWalletId)?.id ||
        activeWallets[0]?.id ||
        state.wallets[0]?.id ||
        '';
      setWalletId(fallbackWallet);
      const secondWallet = activeWallets.find((w) => w.id !== fallbackWallet)?.id || '';
      setToWalletId(secondWallet);
      setDescription('');
      setDate(now.date);
      setTime(now.time);
    }
  }, [open, editingTransaction, initialType]);

  // Keep category aligned when switching between income and expense
  useEffect(() => {
    if (!open || type === 'transfer') return;
    const valid = state.categories.some((c) => c.id === categoryId && c.type === type);
    if (!valid) {
      const first = state.categories.find((c) => c.type === type);
      if (first) setCategoryId(first.id);
    }
  }, [type, state.categories, open]);

  if (!open) return null;

  const quickAmounts = [100, 500, 1000, 5000];

  const handleQuickAdd = (addBdt: number) => {
    const currentPoisha = parseBDTToPoisha(amountInput);
    const updatedPoisha = Math.max(0, currentPoisha) + addBdt * 100;
    setAmountInput(poishaToInputString(updatedPoisha));
    setError('');
  };

  const handleCreateCustomCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const targetType = type === 'income' ? 'income' : 'expense';
    const created = onAddCustomCategory(trimmed, targetType);
    setCategoryId(created.id);
    setNewCatName('');
    setShowNewCat(false);
  };

  const buildPayload = () => {
    const amountPoisha = parseBDTToPoisha(amountInput);
    return {
      id: editingTransaction?.id,
      type,
      amountPoisha,
      categoryId: type === 'transfer' ? undefined : categoryId,
      walletId,
      toWalletId: type === 'transfer' ? toWalletId : undefined,
      description: description.trim(),
      date,
      time,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountPoisha = parseBDTToPoisha(amountInput);
    if (amountPoisha <= 0) {
      setError(t(language, 'invalidAmountError'));
      return;
    }
    if (!walletId) {
      setError(t(language, 'requiredFieldError'));
      return;
    }
    if (type === 'transfer') {
      if (!toWalletId || toWalletId === walletId) {
        setError(t(language, 'sameWalletError'));
        return;
      }
    }

    // Near-duplicate check (same date, amount, and normalized description)
    const normDesc = description.trim().toLowerCase();
    const hasDuplicate = state.transactions.some((tx) => {
      if (tx.deletedAt) return false;
      if (editingTransaction && tx.id === editingTransaction.id) return false;
      return (
        tx.date === date &&
        tx.amountPoisha === amountPoisha &&
        tx.description.trim().toLowerCase() === normDesc &&
        tx.type === type
      );
    });

    if (hasDuplicate) {
      setDuplicateConfirmOpen(true);
      return;
    }

    onSave(buildPayload());
    onClose();
  };

  const categoriesForType = state.categories.filter(
    (c) => c.type === (type === 'income' ? 'income' : 'expense')
  );

  // Include archived wallet if editing a historical transaction using it
  const walletOptions = activeWallets.some((w) => w.id === walletId)
    ? activeWallets
    : state.wallets.filter((w) => !w.archived || w.id === walletId || w.id === toWalletId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-2xl bg-[#1C2331] border border-white/10 flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <h2 className="text-base sm:text-lg font-bold text-white">
            {editingTransaction ? t(language, 'editTransaction') : t(language, 'addTransaction')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
            aria-label={t(language, 'close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Type Selector */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#111727] p-1 rounded-xl border border-white/8">
            {(['income', 'expense', 'transfer'] as TransactionType[]).map((tab) => {
              const active = type === tab;
              let activeStyle = 'bg-[#1E293C] text-white';
              if (active && tab === 'income') activeStyle = 'bg-[#00C99A] text-[#0A1019] font-bold';
              if (active && tab === 'expense') activeStyle = 'bg-[#F4405F] text-white font-bold';
              if (active && tab === 'transfer') activeStyle = 'bg-sky-500 text-[#0A1019] font-bold';
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setType(tab);
                    setError('');
                  }}
                  className={`min-h-[42px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active ? activeStyle : 'text-[#AAB4C5] hover:text-white'
                  }`}
                >
                  {t(language, tab)}
                </button>
              );
            })}
          </div>

          {/* Amount Input + Calculator + Quick Amounts */}
          <div>
            <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
              {t(language, 'amount')} (৳)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-[#AAB4C5]">
                  ৳
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setError('');
                  }}
                  className="w-full h-12 pl-9 pr-3 rounded-xl bg-[#111727] border border-white/10 text-white text-xl font-bold font-mono-num focus:outline-none focus:border-[#00C99A]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowCalc(true)}
                className="h-12 px-3.5 rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-white flex items-center gap-1.5 text-xs font-medium transition-colors shrink-0"
                title={t(language, 'calculator')}
              >
                <Calculator className="w-4 h-4 text-[#00C99A]" />
                <span className="hidden sm:inline">{t(language, 'calculator')}</span>
              </button>
            </div>

            {/* Quick Amount Buttons */}
            <div className="grid grid-cols-4 gap-2 mt-2.5">
              {quickAmounts.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleQuickAdd(amt)}
                  className="h-10 rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-white text-xs font-semibold font-mono-num transition-colors active:scale-95"
                >
                  +{amt}
                </button>
              ))}
            </div>
          </div>

          {/* Wallet Selection */}
          {type === 'transfer' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'sourceWallet')}
                </label>
                <select
                  value={walletId}
                  onChange={(e) => {
                    setWalletId(e.target.value);
                    setError('');
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
                >
                  {walletOptions.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#AAB4C5] mb-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-sky-400" />
                  <span>{t(language, 'destinationWallet')}</span>
                </label>
                <select
                  value={toWalletId}
                  onChange={(e) => {
                    setToWalletId(e.target.value);
                    setError('');
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
                >
                  {walletOptions.map((w) => (
                    <option key={w.id} value={w.id} disabled={w.id === walletId}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                {t(language, 'wallet')}
              </label>
              <div className="flex flex-wrap gap-2">
                {walletOptions.map((w) => {
                  const selected = walletId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWalletId(w.id)}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap border ${
                        selected
                          ? 'bg-[#00C99A]/15 border-[#00C99A] text-[#00C99A] font-semibold'
                          : 'bg-[#111727] border-white/8 text-[#AAB4C5] hover:text-white'
                      }`}
                    >
                      {w.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Category Selector (Income & Expense only) */}
          {type !== 'transfer' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#AAB4C5]">
                  {t(language, 'category')}
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewCat((v) => !v)}
                  className="text-xs font-medium text-[#00C99A] hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t(language, 'addCustomCategory')}</span>
                </button>
              </div>

              {showNewCat && (
                <div className="mb-2.5 flex items-center gap-2">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder={t(language, 'categoryName')}
                    className="flex-1 h-10 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
                  />
                  <button
                    type="button"
                    onClick={handleCreateCustomCategory}
                    className="h-10 px-3.5 rounded-xl bg-[#00C99A] text-[#0A1019] text-xs font-bold whitespace-nowrap"
                  >
                    {t(language, 'create')}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
                {categoriesForType.map((cat) => {
                  const selected = categoryId === cat.id;
                  const label = language === 'bn' && cat.nameBn ? cat.nameBn : cat.name;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`min-h-[42px] px-2.5 py-2 rounded-xl flex items-center gap-2 text-left text-xs font-medium transition-colors border ${
                        selected
                          ? type === 'income'
                            ? 'bg-[#00C99A]/15 border-[#00C99A] text-white'
                            : 'bg-[#F4405F]/15 border-[#F4405F] text-white'
                          : 'bg-[#111727] border-white/8 text-[#AAB4C5] hover:text-white'
                      }`}
                    >
                      <CategoryIcon icon={cat.icon} className="w-4 h-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
              {t(language, 'description')}
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(language, 'descriptionPlaceholder')}
              className="w-full h-11 px-3.5 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
            />
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                {t(language, 'date')}
              </label>
              <DateInputDDMMYYYY
                value={date}
                onChange={(nextIso) => setDate(nextIso)}
                language={language}
                ariaLabel={t(language, 'date')}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                {t(language, 'time')}
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#F4405F] bg-[#F4405F]/10 border border-[#F4405F]/25 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {t(language, 'discard')}
            </button>
            <button
              type="submit"
              className={`flex-1 min-h-[48px] rounded-xl text-sm font-bold transition-colors whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-[#F4405F] hover:bg-[#E03150] text-white'
                  : 'bg-[#00C99A] hover:bg-[#00B388] text-[#0A1019]'
              }`}
            >
              {editingTransaction
                ? t(language, 'updateTransaction')
                : t(language, 'saveTransaction')}
            </button>
          </div>
        </form>
      </div>

      {/* Calculator Submodal */}
      <CalculatorModal
        open={showCalc}
        initialValue={amountInput || '0'}
        language={language}
        canInsert
        onUseAmount={(val) => setAmountInput(val)}
        onClose={() => setShowCalc(false)}
      />

      {/* Gentle Near-Duplicate Warning Modal */}
      {duplicateConfirmOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#1C2331] border border-white/10 p-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-white">
                {t(language, 'duplicateWarningTitle')}
              </h3>
            </div>
            <p className="mt-3 text-sm text-[#AAB4C5] leading-relaxed">
              {t(language, 'duplicateWarningBody')}
            </p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDuplicateConfirmOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#1E293C] text-white text-sm font-medium"
              >
                {t(language, 'cancelEdit')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDuplicateConfirmOpen(false);
                  onSave(buildPayload());
                  onClose();
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#00C99A] text-[#0A1019] text-sm font-bold"
              >
                {t(language, 'saveAnyway')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
