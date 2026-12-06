import React, { useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Plus,
  Repeat,
  Target,
  Trash2,
  Check,
} from 'lucide-react';
import {
  AppState,
  LanguageCode,
  RecurringFrequency,
  RecurringRule,
} from '../types/finance';
import { getMonthlyExpensePoisha } from '../utils/calculations';
import {
  formatBDT,
  formatDisplayDate,
  getNowDhaka,
  parseBDTToPoisha,
  poishaToInputString,
} from '../utils/money';
import { t } from '../utils/i18n';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';

interface SettingsScreenProps {
  state: AppState;
  onBack: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onChangeShowDecimals: (show: boolean) => void;
  onChangeDefaultWallet: (walletId: string) => void;
  onUpdateMonthlyBudget: (limitPoisha: number, alertThresholdPercent: number) => void;
  onAddSavingsGoal: (goal: {
    name: string;
    targetPoisha: number;
    savedPoisha: number;
    deadline?: string;
  }) => void;
  onContributeGoal: (goalId: string, addPoisha: number) => void;
  onDeleteGoal: (goalId: string) => void;
  onAddRecurringRule: (rule: {
    title: string;
    type: 'income' | 'expense';
    amountPoisha: number;
    categoryId: string;
    walletId: string;
    frequency: RecurringFrequency;
    nextDueDate: string;
  }) => void;
  onLogRecurringNow: (rule: RecurringRule) => void;
  onDeleteRecurringRule: (ruleId: string) => void;
  onOpenCalculator: () => void;
}

export function SettingsScreen({
  state,
  onBack,
  onChangeLanguage,
  onChangeShowDecimals,
  onChangeDefaultWallet,
  onUpdateMonthlyBudget,
  onAddSavingsGoal,
  onContributeGoal,
  onDeleteGoal,
  onAddRecurringRule,
  onLogRecurringNow,
  onDeleteRecurringRule,
  onOpenCalculator,
}: SettingsScreenProps) {
  const { language, showDecimals, defaultWalletId } = state.settings;
  const activeWallets = state.wallets.filter((w) => !w.archived);

  // Monthly budget form
  const [budgetInput, setBudgetInput] = useState(() =>
    poishaToInputString(state.budget.monthlyLimitPoisha)
  );
  const [thresholdInput, setThresholdInput] = useState(() =>
    String(state.budget.alertThresholdPercent)
  );
  const [budgetSavedFlash, setBudgetSavedFlash] = useState(false);

  // Savings goal form
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [contributeAmounts, setContributeAmounts] = useState<Record<string, string>>({});

  // Recurring quick-add form
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<'income' | 'expense'>('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recCategoryId, setRecCategoryId] = useState(
    () => state.categories.find((c) => c.type === 'expense')?.id || ''
  );
  const [recWalletId, setRecWalletId] = useState(defaultWalletId);
  const [recFrequency, setRecFrequency] = useState<RecurringFrequency>('monthly');
  const [recDueDate, setRecDueDate] = useState(() => getNowDhaka().date);

  const currentMonth = getNowDhaka().date.slice(0, 7);
  const monthExpensePoisha = getMonthlyExpensePoisha(state.transactions, currentMonth);
  const currentLimit = state.budget.monthlyLimitPoisha;
  const budgetPct =
    currentLimit > 0 ? Math.min(100, Math.round((monthExpensePoisha / currentLimit) * 100)) : 0;

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const limitPoisha = Math.max(0, parseBDTToPoisha(budgetInput));
    const threshold = Math.min(100, Math.max(10, parseInt(thresholdInput, 10) || 80));
    onUpdateMonthlyBudget(limitPoisha, threshold);
    setBudgetSavedFlash(true);
    setTimeout(() => setBudgetSavedFlash(false), 1800);
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPoisha = parseBDTToPoisha(goalTarget);
    if (!goalName.trim() || targetPoisha <= 0) return;
    onAddSavingsGoal({
      name: goalName.trim(),
      targetPoisha,
      savedPoisha: Math.max(0, parseBDTToPoisha(goalSaved)),
    });
    setGoalName('');
    setGoalTarget('');
    setGoalSaved('');
  };

  const handleCreateRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const amountPoisha = parseBDTToPoisha(recAmount);
    if (!recTitle.trim() || amountPoisha <= 0) return;
    onAddRecurringRule({
      title: recTitle.trim(),
      type: recType,
      amountPoisha,
      categoryId: recCategoryId,
      walletId: recWalletId,
      frequency: recFrequency,
      nextDueDate: recDueDate,
    });
    setRecTitle('');
    setRecAmount('');
  };

  return (
    <div className="min-h-screen bg-[#0F141E] text-white pb-16">
      <header className="sticky top-0 z-30 bg-[#0F141E]/95 backdrop-blur-md border-b border-white/8">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold text-white">{t(language, 'settings')}</h1>
          </div>

          <button
            type="button"
            onClick={onOpenCalculator}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white text-xs font-semibold flex items-center gap-2"
          >
            <Calculator className="w-4 h-4 text-[#00C99A]" />
            <span>{t(language, 'calculator')}</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {/* Language & Currency Preferences */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <h2 className="text-sm font-semibold text-white">{t(language, 'language')}</h2>
              <p className="text-xs text-[#AAB4C5] mt-0.5">
                {t(language, 'currency')}: BDT (৳) · Asia/Dhaka
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 bg-[#111727] p-1 rounded-xl border border-white/8">
              <button
                type="button"
                onClick={() => onChangeLanguage('en')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  language === 'en'
                    ? 'bg-[#00C99A] text-[#0A1019]'
                    : 'text-[#AAB4C5] hover:text-white'
                }`}
              >
                {t(language, 'english')}
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage('bn')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  language === 'bn'
                    ? 'bg-[#00C99A] text-[#0A1019]'
                    : 'text-[#AAB4C5] hover:text-white'
                }`}
              >
                {t(language, 'bengali')}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-white/8 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                {t(language, 'wallet')}
              </label>
              <select
                value={defaultWalletId}
                onChange={(e) => onChangeDefaultWallet(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm"
              >
                {activeWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center justify-between gap-3 rounded-xl bg-[#111727] border border-white/8 px-4 py-3 cursor-pointer">
              <span className="text-sm font-medium text-white">
                {t(language, 'showDecimals')}
              </span>
              <input
                type="checkbox"
                checked={showDecimals}
                onChange={(e) => onChangeShowDecimals(e.target.checked)}
                className="w-5 h-5 accent-[#00C99A]"
              />
            </label>
          </div>
        </section>

        {/* Monthly Budget Limit & Progress Alert */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 space-y-4">
          <h2 className="text-base font-bold text-white">{t(language, 'monthlyBudget')}</h2>

          {currentLimit > 0 && (
            <div className="rounded-xl bg-[#111727] border border-white/8 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-[#AAB4C5]">{t(language, 'budgetUsed')}</span>
                <span className="font-mono-num font-bold text-white">
                  {formatBDT(monthExpensePoisha, { showDecimals })} /{' '}
                  {formatBDT(currentLimit, { showDecimals })} ({budgetPct}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#1C2331] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    budgetPct >= 100
                      ? 'bg-[#F4405F]'
                      : budgetPct >= state.budget.alertThresholdPercent
                      ? 'bg-amber-400'
                      : 'bg-[#00C99A]'
                  }`}
                  style={{ width: `${Math.min(100, budgetPct)}%` }}
                />
              </div>
            </div>
          )}

          <form onSubmit={handleSaveBudget} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                {t(language, 'monthlyBudget')} (৳)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                placeholder="0"
                className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                {t(language, 'budgetAlertAt')}
              </label>
              <input
                type="number"
                min="10"
                max="100"
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm font-mono-num"
              />
            </div>
            <button
              type="submit"
              className="h-11 rounded-xl bg-[#00C99A] hover:bg-[#00B388] text-[#0A1019] text-sm font-bold flex items-center justify-center gap-1.5"
            >
              {budgetSavedFlash && <Check className="w-4 h-4" />}
              <span>{t(language, 'save')}</span>
            </button>
          </form>
        </section>

        {/* Savings Goals Progress Tracker */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-[#00C99A]" />
            <h2 className="text-base font-bold text-white">{t(language, 'savingsGoals')}</h2>
          </div>

          {state.savingsGoals.length > 0 && (
            <div className="space-y-3">
              {state.savingsGoals.map((goal) => {
                const pct =
                  goal.targetPoisha > 0
                    ? Math.min(100, Math.round((goal.savedPoisha / goal.targetPoisha) * 100))
                    : 0;
                return (
                  <div
                    key={goal.id}
                    className="rounded-xl bg-[#111727] border border-white/8 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-white">{goal.name}</p>
                        <p className="text-xs text-[#AAB4C5] font-mono-num">
                          {formatBDT(goal.savedPoisha, { showDecimals })} /{' '}
                          {formatBDT(goal.targetPoisha, { showDecimals })} ({pct}%)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#AAB4C5] hover:text-[#F4405F]"
                        aria-label={t(language, 'delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="h-2 rounded-full bg-[#1C2331] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#00C99A]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        placeholder="+ ৳"
                        value={contributeAmounts[goal.id] || ''}
                        onChange={(e) =>
                          setContributeAmounts((prev) => ({
                            ...prev,
                            [goal.id]: e.target.value,
                          }))
                        }
                        className="flex-1 h-9 px-3 rounded-lg bg-[#1C2331] border border-white/10 text-white text-xs font-mono-num"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const addP = parseBDTToPoisha(contributeAmounts[goal.id] || '');
                          if (addP > 0) {
                            onContributeGoal(goal.id, addP);
                            setContributeAmounts((prev) => ({ ...prev, [goal.id]: '' }));
                          }
                        }}
                        className="h-9 px-3 rounded-lg bg-[#1E293C] hover:bg-[#27354D] text-[#00C99A] text-xs font-semibold whitespace-nowrap"
                      >
                        {t(language, 'addContribution')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleCreateGoal} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder={t(language, 'goalName')}
              className="h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm"
            />
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder={t(language, 'targetAmount')}
              className="h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm font-mono-num"
            />
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={goalSaved}
              onChange={(e) => setGoalSaved(e.target.value)}
              placeholder={t(language, 'savedAmount')}
              className="h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm font-mono-num"
            />
            <button
              type="submit"
              className="h-11 rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-[#00C99A] text-sm font-bold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{t(language, 'addGoal')}</span>
            </button>
          </form>
        </section>

        {/* Recurring Rules Quick-Add */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Repeat className="w-5 h-5 text-[#00C99A]" />
            <h2 className="text-base font-bold text-white">{t(language, 'recurringRules')}</h2>
          </div>

          {state.recurringRules.length > 0 && (
            <div className="divide-y divide-white/8 rounded-xl bg-[#111727] border border-white/8 overflow-hidden">
              {state.recurringRules.map((rule) => (
                <div
                  key={rule.id}
                  className="p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{rule.title}</p>
                    <p className="text-xs text-[#AAB4C5] mt-0.5">
                      <span
                        className={`font-mono-num font-semibold ${
                          rule.type === 'income' ? 'text-[#00C99A]' : 'text-[#F4405F]'
                        }`}
                      >
                        {formatBDT(rule.amountPoisha, { showDecimals })}
                      </span>{' '}
                      · {rule.frequency} · {t(language, 'nextDue')}:{' '}
                      {formatDisplayDate(rule.nextDueDate, language)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLogRecurringNow(rule)}
                      className="min-h-[36px] px-3 rounded-lg bg-[#00C99A]/15 text-[#00C99A] text-xs font-semibold whitespace-nowrap"
                    >
                      {t(language, 'logNow')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRecurringRule(rule.id)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#AAB4C5] hover:text-[#F4405F]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCreateRecurring} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={recTitle}
              onChange={(e) => setRecTitle(e.target.value)}
              placeholder={t(language, 'description')}
              className="h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm"
            />
            <select
              value={recType}
              onChange={(e) => {
                const nextType = e.target.value as 'income' | 'expense';
                setRecType(nextType);
                const firstCat = state.categories.find((c) => c.type === nextType);
                if (firstCat) setRecCategoryId(firstCat.id);
              }}
              className="h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm"
            >
              <option value="expense">{t(language, 'expense')}</option>
              <option value="income">{t(language, 'income')}</option>
            </select>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={recAmount}
              onChange={(e) => setRecAmount(e.target.value)}
              placeholder={`${t(language, 'amount')} (৳)`}
              className="h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm font-mono-num"
            />
            <select
              value={recCategoryId}
              onChange={(e) => setRecCategoryId(e.target.value)}
              className="h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm"
            >
              {state.categories
                .filter((c) => c.type === recType)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {language === 'bn' && c.nameBn ? c.nameBn : c.name}
                  </option>
                ))}
            </select>
            <select
              value={recWalletId}
              onChange={(e) => setRecWalletId(e.target.value)}
              className="h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm"
            >
              {activeWallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                value={recFrequency}
                onChange={(e) => setRecFrequency(e.target.value as RecurringFrequency)}
                className="flex-1 h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              <div className="flex-1">
                <DateInputDDMMYYYY
                  value={recDueDate}
                  onChange={setRecDueDate}
                  language={language}
                  ariaLabel={t(language, 'nextDue')}
                  compact
                />
              </div>
            </div>
            <button
              type="submit"
              className="sm:col-span-3 h-11 rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-[#00C99A] text-sm font-bold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{t(language, 'addRecurring')}</span>
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
