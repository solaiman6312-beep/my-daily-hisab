import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { LanguageCode } from '../types/finance';
import {
  formatDateDDMMYYYY,
  getMonthLabel,
  getNowDhaka,
  parseDDMMYYYYToISO,
} from '../utils/money';
import { t } from '../utils/i18n';

interface DateInputDDMMYYYYProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  language: LanguageCode;
  ariaLabel?: string;
  chipMode?: boolean;
  compact?: boolean;
}

export function DateInputDDMMYYYY({
  value,
  onChange,
  language,
  ariaLabel,
  chipMode = false,
  compact = false,
}: DateInputDDMMYYYYProps) {
  const [textValue, setTextValue] = useState(() => formatDateDDMMYYYY(value));
  const [inputError, setInputError] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const initialParts = useMemo(() => {
    const fallback = getNowDhaka().date;
    const base = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback;
    const [y, m] = base.split('-').map(Number);
    return { year: y, month0: m - 1 };
  }, [value]);

  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth0, setViewMonth0] = useState(initialParts.month0);

  useEffect(() => {
    setTextValue(formatDateDDMMYYYY(value));
    setInputError(false);
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      setViewYear(y);
      setViewMonth0(m - 1);
    }
  }, [value]);

  const commitText = () => {
    const parsed = parseDDMMYYYYToISO(textValue);
    if (parsed) {
      setInputError(false);
      onChange(parsed);
      setTextValue(formatDateDDMMYYYY(parsed));
    } else {
      setInputError(true);
      setTextValue(formatDateDDMMYYYY(value));
    }
  };

  const todayIso = getNowDhaka().date;

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth0, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth0 + 1, 0)).getUTCDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth0]);

  const prevMonth = () => {
    if (viewMonth0 === 0) {
      setViewMonth0(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth0((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth0 === 11) {
      setViewMonth0(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth0((m) => m + 1);
    }
  };

  const selectDay = (day: number) => {
    const iso = `${String(viewYear).padStart(4, '0')}-${String(viewMonth0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    onChange(iso);
    setTextValue(formatDateDDMMYYYY(iso));
    setInputError(false);
    setPickerOpen(false);
  };

  const openPicker = () => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      setViewYear(y);
      setViewMonth0(m - 1);
    }
    setPickerOpen(true);
  };

  return (
    <>
      {chipMode ? (
        <button
          type="button"
          onClick={openPicker}
          aria-label={ariaLabel || t(language, 'date')}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#1E293C] hover:bg-[#27354D] border border-white/10 flex items-center gap-2.5 text-sm font-medium text-white font-mono-num transition-colors"
        >
          <Calendar className="w-4 h-4 text-[#00C99A] shrink-0" />
          <span className="truncate">{formatDateDDMMYYYY(value)}</span>
        </button>
      ) : (
        <div className="relative">
          <div
            className={`flex items-center rounded-xl bg-[#111727] border transition-colors ${
              inputError
                ? 'border-[#F4405F]'
                : 'border-white/10 focus-within:border-[#00C99A]'
            } ${compact ? 'h-11' : 'h-11'}`}
          >
            <input
              type="text"
              inputMode="numeric"
              value={textValue}
              aria-label={ariaLabel || t(language, 'date')}
              placeholder="DD/MM/YYYY"
              onChange={(e) => {
                setTextValue(e.target.value);
                const maybe = parseDDMMYYYYToISO(e.target.value);
                if (maybe) {
                  setInputError(false);
                  onChange(maybe);
                }
              }}
              onBlur={commitText}
              className={`w-full bg-transparent text-white font-mono-num focus:outline-none ${
                compact ? 'pl-2.5 pr-1 text-xs' : 'pl-3 pr-1 text-sm'
              }`}
            />
            <button
              type="button"
              onClick={openPicker}
              className="min-h-[38px] min-w-[38px] mr-0.5 flex items-center justify-center rounded-lg text-[#00C99A] hover:bg-[#1E293C] transition-colors shrink-0"
              aria-label={t(language, 'date')}
            >
              <Calendar className="w-4 h-4" />
            </button>
          </div>
          {inputError && (
            <p className="text-[11px] text-[#F4405F] mt-1">
              {t(language, 'invalidDateDDMMYYYY')}
            </p>
          )}
        </div>
      )}

      {pickerOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xs rounded-2xl bg-[#1C2331] border border-white/10 p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-bold text-white font-mono-num">
                {formatDateDDMMYYYY(value)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onChange(todayIso);
                    setPickerOpen(false);
                  }}
                  className="px-2.5 h-8 rounded-lg bg-[#00C99A]/15 text-[#00C99A] text-xs font-semibold hover:bg-[#00C99A]/25"
                >
                  {t(language, 'today')}
                </button>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
                  aria-label={t(language, 'close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between mb-3 bg-[#111727] rounded-xl px-2 py-1.5 border border-white/8">
              <button
                type="button"
                onClick={prevMonth}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold text-white">
                {getMonthLabel(viewYear, viewMonth0, language)}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#AAB4C5] mb-1.5">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day, idx) => {
                if (day === null) return <div key={`empty-${idx}`} className="h-9" />;
                const iso = `${String(viewYear).padStart(4, '0')}-${String(viewMonth0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isSelected = iso === value;
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => selectDay(day)}
                    className={`h-9 rounded-lg text-xs font-semibold font-mono-num transition-colors ${
                      isSelected
                        ? 'bg-[#00C99A] text-[#0A1019] font-bold'
                        : isToday
                        ? 'bg-[#1E293C] text-[#00C99A] border border-[#00C99A]/50'
                        : 'text-white hover:bg-[#1E293C]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
