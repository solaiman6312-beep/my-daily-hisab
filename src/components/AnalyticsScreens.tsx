import React, { useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { AppState } from '../types/finance';
import { calculatePeriodSummary } from '../utils/calculations';
import {
  formatBDT,
  getMonthLabel,
  getNowDhaka,
  getShortMonthName,
} from '../utils/money';
import { t } from '../utils/i18n';
import { IncomeExpenseGauge, YearlyBarChart } from './Charts';
import { CategoryIcon } from './CategoryIcon';

export function MonthlyViewScreen({
  state,
  onBack,
}: {
  state: AppState;
  onBack: () => void;
}) {
  const { language, showDecimals } = state.settings;
  const nowDate = getNowDhaka().date;
  const [year, setYear] = useState(() => parseInt(nowDate.slice(0, 4), 10));
  const [month0, setMonth0] = useState(() => parseInt(nowDate.slice(5, 7), 10) - 1);

  const ym = `${year}-${String(month0 + 1).padStart(2, '0')}`;
  const monthTx = state.transactions.filter(
    (tx) => !tx.deletedAt && tx.date.slice(0, 7) === ym
  );
  const summary = calculatePeriodSummary(monthTx);

  // Category expense breakdown
  const catExpenseMap: Record<string, number> = {};
  for (const tx of monthTx) {
    if (tx.type !== 'expense') continue;
    const key = tx.categoryId || 'uncategorized';
    catExpenseMap[key] = (catExpenseMap[key] ?? 0) + tx.amountPoisha;
  }
  const categoryBreakdown = Object.entries(catExpenseMap)
    .map(([catId, amountPoisha]) => ({
      cat: state.categories.find((c) => c.id === catId),
      catId,
      amountPoisha,
      pct:
        summary.expensePoisha > 0
          ? Math.round((amountPoisha / summary.expensePoisha) * 100)
          : 0,
    }))
    .sort((a, b) => b.amountPoisha - a.amountPoisha);

  const prevMonth = () => {
    if (month0 === 0) {
      setMonth0(11);
      setYear((y) => y - 1);
    } else {
      setMonth0((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (month0 === 11) {
      setMonth0(0);
      setYear((y) => y + 1);
    } else {
      setMonth0((m) => m + 1);
    }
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
            <h1 className="text-lg font-bold text-white">{t(language, 'monthlyView')}</h1>
          </div>

          <div className="flex items-center gap-2 bg-[#1C2331] rounded-xl p-1 border border-white/8">
            <button
              type="button"
              onClick={prevMonth}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-[#1E293C]"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm font-semibold px-2 whitespace-nowrap">
              {getMonthLabel(year, month0, language)}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-[#1E293C]"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-5 flex justify-center">
            <IncomeExpenseGauge
              incomePoisha={summary.incomePoisha}
              expensePoisha={summary.expensePoisha}
              language={language}
              showDecimals={showDecimals}
            />
          </div>
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#111727] border border-white/6 p-4">
              <p className="text-xs text-[#AAB4C5]">{t(language, 'income')}</p>
              <p className="text-lg font-bold text-[#00C99A] font-mono-num mt-1">
                {formatBDT(summary.incomePoisha, { showDecimals })}
              </p>
            </div>
            <div className="rounded-xl bg-[#111727] border border-white/6 p-4">
              <p className="text-xs text-[#AAB4C5]">{t(language, 'expense')}</p>
              <p className="text-lg font-bold text-[#F4405F] font-mono-num mt-1">
                {formatBDT(summary.expensePoisha, { showDecimals })}
              </p>
            </div>
            <div className="rounded-xl bg-[#111727] border border-white/6 p-4">
              <p className="text-xs text-[#AAB4C5]">{t(language, 'balance')}</p>
              <p
                className={`text-lg font-bold font-mono-num mt-1 ${
                  summary.balancePoisha >= 0 ? 'text-[#00C99A]' : 'text-[#F4405F]'
                }`}
              >
                {formatBDT(summary.balancePoisha, { showDecimals, signed: true })}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5">
          <h2 className="text-sm sm:text-base font-semibold text-white mb-4">
            {t(language, 'categoryBreakdown')}
          </h2>

          {categoryBreakdown.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#AAB4C5]">
              {t(language, 'noTransactions')}
            </p>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map(({ cat, catId, amountPoisha, pct }) => {
                const label =
                  (language === 'bn' && cat?.nameBn ? cat.nameBn : cat?.name) ||
                  t(language, 'expense');
                return (
                  <div key={catId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2.5">
                        <CategoryIcon icon={cat?.icon} className="w-4 h-4 text-[#F4405F]" />
                        <span className="font-medium text-white">{label}</span>
                      </div>
                      <span className="font-mono-num font-bold text-white">
                        {formatBDT(amountPoisha, { showDecimals })}{' '}
                        <span className="text-xs text-[#AAB4C5] font-normal">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#111727] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#F4405F]"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export function YearlyViewScreen({
  state,
  onBack,
}: {
  state: AppState;
  onBack: () => void;
}) {
  const { language, showDecimals } = state.settings;
  const currentYear = parseInt(getNowDhaka().date.slice(0, 4), 10);
  const [year, setYear] = useState(currentYear);

  const yearPrefix = String(year);
  const yearTx = state.transactions.filter(
    (tx) => !tx.deletedAt && tx.date.slice(0, 4) === yearPrefix
  );
  const summary = calculatePeriodSummary(yearTx);

  const series = Array.from({ length: 12 }, (_, idx) => {
    const ym = `${year}-${String(idx + 1).padStart(2, '0')}`;
    const mTx = yearTx.filter((tx) => tx.date.slice(0, 7) === ym);
    const mSum = calculatePeriodSummary(mTx);
    return {
      monthIndex: idx,
      incomePoisha: mSum.incomePoisha,
      expensePoisha: mSum.expensePoisha,
      balancePoisha: mSum.balancePoisha,
    };
  });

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
            <h1 className="text-lg font-bold text-white">{t(language, 'yearlyBreakdown')}</h1>
          </div>

          <div className="flex items-center gap-2 bg-[#1C2331] rounded-xl p-1 border border-white/8">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-[#1E293C]"
              aria-label="Previous year"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold font-mono-num px-2">{year}</span>
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-[#1E293C]"
              aria-label="Next year"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#1C2331] border border-white/8 p-4">
            <p className="text-xs text-[#AAB4C5]">{t(language, 'income')}</p>
            <p className="text-xl font-bold text-[#00C99A] font-mono-num mt-1">
              {formatBDT(summary.incomePoisha, { showDecimals })}
            </p>
          </div>
          <div className="rounded-2xl bg-[#1C2331] border border-white/8 p-4">
            <p className="text-xs text-[#AAB4C5]">{t(language, 'expense')}</p>
            <p className="text-xl font-bold text-[#F4405F] font-mono-num mt-1">
              {formatBDT(summary.expensePoisha, { showDecimals })}
            </p>
          </div>
          <div className="rounded-2xl bg-[#1C2331] border border-white/8 p-4">
            <p className="text-xs text-[#AAB4C5]">{t(language, 'balance')}</p>
            <p
              className={`text-xl font-bold font-mono-num mt-1 ${
                summary.balancePoisha >= 0 ? 'text-[#00C99A]' : 'text-[#F4405F]'
              }`}
            >
              {formatBDT(summary.balancePoisha, { showDecimals, signed: true })}
            </p>
          </div>
        </section>

        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm sm:text-base font-semibold text-white">
              {t(language, 'incomeVsExpense')} ({year})
            </h2>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-[#AAB4C5]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#00C99A]" />
                {t(language, 'income')}
              </span>
              <span className="flex items-center gap-1.5 text-[#AAB4C5]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#F4405F]" />
                {t(language, 'expense')}
              </span>
            </div>
          </div>

          <YearlyBarChart series={series} language={language} />
        </section>

        <section className="rounded-2xl bg-[#1C2331] border border-white/8 overflow-hidden">
          <div className="divide-y divide-white/8">
            {series.map((row) => (
              <div
                key={row.monthIndex}
                className="px-4 py-3 grid grid-cols-4 gap-2 items-center text-xs sm:text-sm"
              >
                <span className="font-semibold text-white">
                  {getShortMonthName(row.monthIndex, language)}
                </span>
                <span className="text-right font-mono-num text-[#00C99A]">
                  {formatBDT(row.incomePoisha, { showDecimals })}
                </span>
                <span className="text-right font-mono-num text-[#F4405F]">
                  {formatBDT(row.expensePoisha, { showDecimals })}
                </span>
                <span
                  className={`text-right font-mono-num font-bold ${
                    row.balancePoisha >= 0 ? 'text-white' : 'text-[#F4405F]'
                  }`}
                >
                  {formatBDT(row.balancePoisha, { showDecimals, signed: true })}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
