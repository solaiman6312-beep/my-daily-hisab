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
