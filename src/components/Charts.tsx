import React from 'react';
import { LanguageCode } from '../types/finance';
import { formatBDT, getShortMonthName } from '../utils/money';
import { t } from '../utils/i18n';

interface IncomeExpenseGaugeProps {
  incomePoisha: number;
  expensePoisha: number;
  language: LanguageCode;
  showDecimals?: boolean;
  compact?: boolean;
}

export function IncomeExpenseGauge({
  incomePoisha,
  expensePoisha,
  language,
  showDecimals = false,
  compact = false,
}: IncomeExpenseGaugeProps) {
  const total = incomePoisha + expensePoisha;
  const incomePct = total > 0 ? Math.round((incomePoisha / total) * 100) : 0;
  const expensePct = total > 0 ? 100 - incomePct : 0;

  const size = compact ? 132 : 164;
  const strokeWidth = compact ? 14 : 16;
  const center = size / 2;
  const radius = center - strokeWidth;
  const circumference = 2 * Math.PI * radius;

  const incomeLen = total > 0 ? (incomePoisha / total) * circumference : 0;
  const expenseLen = total > 0 ? (expensePoisha / total) * circumference : 0;

  return (
    <div className="flex flex-col items-center justify-center w-full">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          {/* Base track */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#273248"
            strokeWidth={strokeWidth}
          />
          {total > 0 && incomePoisha > 0 && (
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#00C99A"
              strokeWidth={strokeWidth}
              strokeDasharray={`${incomeLen} ${circumference}`}
              strokeDashoffset={0}
              strokeLinecap={expensePoisha === 0 ? 'round' : 'butt'}
            />
          )}
          {total > 0 && expensePoisha > 0 && (
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#F4405F"
              strokeWidth={strokeWidth}
              strokeDasharray={`${expenseLen} ${circumference}`}
              strokeDashoffset={-incomeLen}
              strokeLinecap={incomePoisha === 0 ? 'round' : 'butt'}
            />
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          {total === 0 ? (
            <>
              <span className="text-xs font-medium text-[#AAB4C5]">{t(language, 'total')}</span>
              <span className="text-base font-bold text-white font-mono-num mt-0.5">৳0</span>
            </>
          ) : (
            <>
              <span className="text-[11px] font-medium text-[#AAB4C5]">
                {t(language, 'income')} / {t(language, 'expense')}
              </span>
              <div className="flex items-center gap-1.5 mt-0.5 font-mono-num text-sm font-bold">
                <span className="text-[#00C99A]">{incomePct}%</span>
                <span className="text-[#AAB4C5]">/</span>
                <span className="text-[#F4405F]">{expensePct}%</span>
              </div>
              <span className="text-[11px] text-[#AAB4C5] font-mono-num mt-0.5 truncate max-w-[100px]">
                {formatBDT(incomePoisha - expensePoisha, { showDecimals, signed: true, compact: true })}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Clean legend below chart */}
      <div className="mt-3 flex items-center justify-center gap-4 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#00C99A] shrink-0" />
          <span className="text-[#AAB4C5]">{t(language, 'income')}</span>
          <span className="text-white font-semibold font-mono-num">{incomePct}%</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#F4405F] shrink-0" />
          <span className="text-[#AAB4C5]">{t(language, 'expense')}</span>
          <span className="text-white font-semibold font-mono-num">{expensePct}%</span>
        </div>
      </div>
    </div>
  );
}

interface YearlySeriesPoint {
  monthIndex: number; // 0..11
  incomePoisha: number;
  expensePoisha: number;
}

export function YearlyBarChart({
  series,
  language,
}: {
  series: YearlySeriesPoint[];
  language: LanguageCode;
}) {
  const maxVal = Math.max(
    100,
    ...series.map((s) => Math.max(s.incomePoisha, s.expensePoisha))
  );

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="min-w-[560px]">
        <div className="flex items-end justify-between gap-2 h-44 px-2 pt-4 border-b border-white/10">
          {series.map((item) => {
            const incH = Math.round((item.incomePoisha / maxVal) * 140);
            const expH = Math.round((item.expensePoisha / maxVal) * 140);
            return (
              <div key={item.monthIndex} className="flex-1 flex flex-col items-center gap-1 group">
                <div className="flex items-end justify-center gap-1 h-[144px] w-full">
                  <div
                    className="w-2.5 sm:w-3 rounded-t-sm bg-[#00C99A] transition-all"
                    style={{ height: `${Math.max(item.incomePoisha > 0 ? 4 : 0, incH)}px` }}
                    title={`${getShortMonthName(item.monthIndex, language)} ${t(language, 'income')}: ${formatBDT(item.incomePoisha)}`}
                  />
                  <div
                    className="w-2.5 sm:w-3 rounded-t-sm bg-[#F4405F] transition-all"
                    style={{ height: `${Math.max(item.expensePoisha > 0 ? 4 : 0, expH)}px` }}
                    title={`${getShortMonthName(item.monthIndex, language)} ${t(language, 'expense')}: ${formatBDT(item.expensePoisha)}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2 px-2 mt-2">
          {series.map((item) => (
            <div key={item.monthIndex} className="flex-1 text-center text-[11px] text-[#AAB4C5] font-medium">
              {getShortMonthName(item.monthIndex, language)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
