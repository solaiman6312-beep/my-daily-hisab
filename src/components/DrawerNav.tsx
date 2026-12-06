import React from 'react';
import {
  LayoutDashboard,
  ListOrdered,
  Users,
  Wallet,
  CalendarDays,
  CalendarRange,
  HardDriveDownload,
  Settings,
  Calculator,
  Trash2,
  X,
} from 'lucide-react';
import { LanguageCode, ScreenId } from '../types/finance';
import { t } from '../utils/i18n';

interface DrawerNavProps {
  open: boolean;
  activeScreen: ScreenId;
  language: LanguageCode;
  trashCount: number;
  onClose: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenCalculator: () => void;
  onOpenTrash: () => void;
}

export function DrawerNav({
  open,
  activeScreen,
  language,
  trashCount,
  onClose,
  onNavigate,
  onOpenCalculator,
  onOpenTrash,
}: DrawerNavProps) {
  if (!open) return null;

  const navItems: { id: ScreenId; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: t(language, 'dashboard'), icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'transactions', label: t(language, 'allTransactions'), icon: <ListOrdered className="w-5 h-5" /> },
    { id: 'loans', label: t(language, 'allLoan'), icon: <Users className="w-5 h-5" /> },
    { id: 'wallets', label: t(language, 'walletsTitle'), icon: <Wallet className="w-5 h-5" /> },
    { id: 'monthly', label: t(language, 'monthlyView'), icon: <CalendarDays className="w-5 h-5" /> },
    { id: 'yearly', label: t(language, 'yearly'), icon: <CalendarRange className="w-5 h-5" /> },
    { id: 'backup', label: t(language, 'backupRestore'), icon: <HardDriveDownload className="w-5 h-5" /> },
    { id: 'settings', label: t(language, 'settings'), icon: <Settings className="w-5 h-5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-72 max-w-[82vw] h-full bg-[#111727] border-r border-white/10 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">{t(language, 'appName')}</h2>
            <p className="text-xs text-[#AAB4C5] mt-0.5">BDT (৳) · Asia/Dhaka</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#AAB4C5] hover:text-white hover:bg-[#1E293C] transition-colors"
            aria-label={t(language, 'close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const isActive =
              activeScreen === item.id ||
              (item.id === 'loans' && activeScreen === 'person_loan');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  onClose();
                }}
                className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#00C99A]/15 text-[#00C99A]'
                    : 'text-[#AAB4C5] hover:text-white hover:bg-[#1C2331]'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-white/10 space-y-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCalculator();
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-[#AAB4C5] hover:text-white hover:bg-[#1C2331] transition-colors whitespace-nowrap"
            >
              <Calculator className="w-5 h-5 shrink-0" />
              <span>{t(language, 'calculator')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTrash();
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between gap-3 text-sm font-medium text-[#AAB4C5] hover:text-white hover:bg-[#1C2331] transition-colors whitespace-nowrap"
            >
              <span className="flex items-center gap-3">
                <Trash2 className="w-5 h-5 shrink-0" />
                <span>{t(language, 'trash')}</span>
              </span>
              {trashCount > 0 && (
                <span className="text-xs font-mono-num text-[#F4405F] font-semibold">
                  {trashCount}
                </span>
              )}
            </button>
          </div>
        </nav>
      </aside>
    </div>
  );
}
