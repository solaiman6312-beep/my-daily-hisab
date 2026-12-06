import React, { useState } from 'react';
import { Delete, X } from 'lucide-react';
import { LanguageCode } from '../types/finance';
import { t } from '../utils/i18n';

interface CalculatorModalProps {
  open: boolean;
  initialValue?: string;
  language: LanguageCode;
  canInsert?: boolean;
  onUseAmount?: (valueStr: string) => void;
  onClose: () => void;
}

/**
 * Safe arithmetic evaluator supporting +, -, *, /, and % without eval().
 */
function evaluateExpression(expr: string): number | null {
  const sanitized = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!sanitized) return 0;
  if (!/^[0-9+\-*/.%()]+$/.test(sanitized)) return null;

  const tokens = sanitized.match(/(\d+(?:\.\d+)?|\.\d+|[+\-*/%()])/g);
  if (!tokens) return null;

  let idx = 0;

  function parseExpr(): number | null {
    let left = parseTerm();
    if (left === null) return null;
    while (idx < tokens!.length && (tokens![idx] === '+' || tokens![idx] === '-')) {
      const op = tokens![idx++];
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parseFactor();
    if (left === null) return null;
    while (
      idx < tokens!.length &&
      (tokens![idx] === '*' || tokens![idx] === '/' || tokens![idx] === '%')
    ) {
      const op = tokens![idx++];
      const right = parseFactor();
      if (right === null) return null;
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) return null;
        left /= right;
      } else {
        left = (left * right) / 100;
      }
    }
    return left;
  }

  function parseFactor(): number | null {
    if (idx >= tokens!.length) return null;
    const tok = tokens![idx];
    if (tok === '-') {
      idx++;
      const val = parseFactor();
      return val === null ? null : -val;
    }
    if (tok === '+') {
      idx++;
      return parseFactor();
    }
    if (tok === '(') {
      idx++;
      const val = parseExpr();
      if (tokens![idx] === ')') idx++;
      return val;
    }
    const num = Number(tok);
    if (!Number.isFinite(num)) return null;
    idx++;
    return num;
  }

  const res = parseExpr();
  if (res === null || !Number.isFinite(res)) return null;
  return Math.round(res * 100) / 100;
}

export function CalculatorModal({
  open,
  initialValue = '',
  language,
  canInsert = false,
  onUseAmount,
  onClose,
}: CalculatorModalProps) {
  const [expression, setExpression] = useState(initialValue || '0');
  const [error, setError] = useState(false);

  if (!open) return null;

  const append = (char: string) => {
    setError(false);
    setExpression((prev) => {
      if (prev === '0' && /[0-9]/.test(char)) return char;
      return prev + char;
    });
  };

  const handleClear = () => {
    setError(false);
    setExpression('0');
  };

  const handleBackspace = () => {
    setError(false);
    setExpression((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  };

  const handleEqual = () => {
    const res = evaluateExpression(expression);
    if (res === null) {
      setError(true);
      return;
    }
    setExpression(String(res));
  };

  const handleUseAmount = () => {
    const res = evaluateExpression(expression);
    if (res === null || res <= 0) {
      setError(true);
      return;
    }
    onUseAmount?.(String(res));
    onClose();
  };

  const buttons = [
    ['C', '÷', '×', 'BS'],
    ['7', '8', '9', '-'],
    ['4', '5', '6', '+'],
    ['1', '2', '3', '%'],
    ['00', '0', '.', '='],
  ];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xs rounded-2xl bg-[#1C2331] border border-white/10 p-4 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-white">{t(language, 'calculator')}</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
            aria-label={t(language, 'close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-[#111727] border border-white/8 p-3.5 mb-3 text-right">
          <div className="text-2xl font-bold font-mono-num text-white break-all min-h-[36px]">
            {expression}
          </div>
          {error && (
            <p className="text-xs text-[#F4405F] mt-1">Invalid expression</p>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {buttons.flat().map((btn) => {
            const isOp = ['÷', '×', '-', '+', '%'].includes(btn);
            const isEqual = btn === '=';
            const isClear = btn === 'C';
            return (
              <button
                key={btn}
                type="button"
                onClick={() => {
                  if (btn === 'C') handleClear();
                  else if (btn === 'BS') handleBackspace();
                  else if (btn === '=') handleEqual();
                  else append(btn);
                }}
                className={`h-12 rounded-xl font-semibold text-base transition-colors flex items-center justify-center active:scale-95 ${
                  isEqual
                    ? 'bg-[#00C99A] text-[#0A1019] hover:bg-[#00B388]'
                    : isClear
                    ? 'bg-[#F4405F]/20 text-[#F4405F] hover:bg-[#F4405F]/30'
                    : isOp
                    ? 'bg-[#1E293C] text-[#00C99A] hover:bg-[#27354D]'
                    : 'bg-[#111727] text-white hover:bg-[#1E293C]'
                }`}
              >
                {btn === 'BS' ? <Delete className="w-5 h-5" /> : btn}
              </button>
            );
          })}
        </div>

        {canInsert && onUseAmount && (
          <button
            type="button"
            onClick={handleUseAmount}
            className="mt-3 w-full h-12 rounded-xl bg-[#00C99A] hover:bg-[#00B388] text-[#0A1019] font-bold text-sm transition-colors"
          >
            {t(language, 'useAmount')}
          </button>
        )}
      </div>
    </div>
  );
}
