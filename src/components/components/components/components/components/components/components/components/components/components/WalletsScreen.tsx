import React, { useState } from 'react';
import {
  ArrowLeft,
  Archive,
  ArchiveRestore,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import { AppState, Transaction, Wallet, WalletKind } from '../types/finance';
import { calculateWalletBalances } from '../utils/calculations';
import {
  formatBDT,
  formatDisplayDate,
  formatDisplayTime,
  parseBDTToPoisha,
  poishaToInputString,
} from '../utils/money';
import { t } from '../utils/i18n';
import { CategoryIcon, WalletKindIcon } from './CategoryIcon';

interface WalletsScreenProps {
  state: AppState;
  onBack: () => void;
  onCreateWallet: (data: {
    name: string;
    kind: WalletKind;
    openingBalancePoisha: number;
  }) => void;
  onUpdateWallet: (
    walletId: string,
    updates: { name: string; kind: WalletKind; openingBalancePoisha: number }
  ) => void;
  onToggleArchiveWallet: (walletId: string) => void;
  onEditTransaction: (tx: Transaction) => void;
}

export function WalletsScreen({
  state,
  onBack,
  onCreateWallet,
  onUpdateWallet,
  onToggleArchiveWallet,
  onEditTransaction,
}: WalletsScreenProps) {
  const { language, showDecimals } = state.settings;
  const balances = calculateWalletBalances(state);

  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [walletName, setWalletName] = useState('');
  const [walletKind, setWalletKind] = useState<WalletKind>('custom');
  const [openingBalance, setOpeningBalance] = useState('');

  const activeWallets = state.wallets.filter((w) => !w.archived);
  const archivedWallets = state.wallets.filter((w) => w.archived);
  const selectedWallet = state.wallets.find((w) => w.id === selectedWalletId) || null;

  const walletTransactions = selectedWallet
    ? state.transactions
        .filter(
          (tx) =>
            !tx.deletedAt &&
            (tx.walletId === selectedWallet.id || tx.toWalletId === selectedWallet.id)
        )
        .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`))
    : [];

  const openCreateModal = () => {
    setEditingWallet(null);
    setWalletName('');
    setWalletKind('custom');
    setOpeningBalance('');
    setShowWalletModal(true);
  };

  const openEditModal = (wallet: Wallet) => {
    setEditingWallet(wallet);
    setWalletName(wallet.name);
    setWalletKind(wallet.kind);
    setOpeningBalance(poishaToInputString(wallet.openingBalancePoisha));
    setShowWalletModal(true);
  };

  const handleSaveWallet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletName.trim()) return;
    const openingPoisha = parseBDTToPoisha(openingBalance);
    if (editingWallet) {
      onUpdateWallet(editingWallet.id, {
        name: walletName.trim(),
        kind: walletKind,
        openingBalancePoisha: openingPoisha,
      });
    } else {
      onCreateWallet({
        name: walletName.trim(),
        kind: walletKind,
        openingBalancePoisha: openingPoisha,
      });
    }
    setShowWalletModal(false);
  };

  return (
    <div className="min-h-screen bg-[#0F141E] text-white pb-16">
      <header className="sticky top-0 z-30 bg-[#0F141E]/95 backdrop-blur-md border-b border-white/8">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={selectedWallet ? () => setSelectedWalletId(null) : onBack}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white transition-colors"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold text-white truncate">
              {selectedWallet ? selectedWallet.name : t(language, 'walletsTitle')}
            </h1>
          </div>

          {!selectedWallet && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#00C99A] hover:bg-[#00B388] text-[#0A1019] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t(language, 'addWallet')}</span>
            </button>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        {selectedWallet ? (
          <>
            <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#AAB4C5]">{t(language, 'balance')}</p>
                <p
                  className={`text-2xl font-bold font-mono-num mt-1 ${
                    (balances[selectedWallet.id] ?? 0) < 0 ? 'text-[#F4405F]' : 'text-[#00C99A]'
                  }`}
                >
                  {formatBDT(balances[selectedWallet.id] ?? 0, { showDecimals })}
                </p>
                <p className="text-xs text-[#AAB4C5] mt-1 font-mono-num">
                  {t(language, 'openingBalance')}:{' '}
                  {formatBDT(selectedWallet.openingBalancePoisha, { showDecimals })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openEditModal(selectedWallet)}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Pencil className="w-4 h-4 text-[#00C99A]" />
                <span>{t(language, 'editWallet')}</span>
              </button>
            </section>

            <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-white mb-3">
                {t(language, 'walletTransactions')} ({walletTransactions.length})
              </h2>
              {walletTransactions.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#AAB4C5]">
                  {t(language, 'noTransactions')}
                </p>
              ) : (
                <div className="divide-y divide-white/8">
                  {walletTransactions.map((tx) => {
                    const cat = state.categories.find((c) => c.id === tx.categoryId);
                    const isIncomingTransfer =
                      tx.type === 'transfer' && tx.toWalletId === selectedWallet.id;
                    const isPositive = tx.type === 'income' || isIncomingTransfer;

                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] rounded-xl px-2 -mx-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              tx.type === 'transfer'
                                ? 'bg-sky-400/15 text-sky-400'
                                : isPositive
                                ? 'bg-[#00C99A]/15 text-[#00C99A]'
                                : 'bg-[#F4405F]/15 text-[#F4405F]'
                            }`}
                          >
                            <CategoryIcon
                              icon={tx.type === 'transfer' ? 'Transfer' : cat?.icon}
                              className="w-5 h-5"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {tx.description ||
                                (tx.type === 'transfer'
                                  ? t(language, 'transfer')
                                  : cat?.name || t(language, tx.type))}
                            </p>
                            <p className="text-xs text-[#AAB4C5] mt-0.5">
                              {formatDisplayDate(tx.date, language)} ·{' '}
                              {formatDisplayTime(tx.time)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-sm font-bold font-mono-num shrink-0 ${
                            isPositive ? 'text-[#00C99A]' : 'text-[#F4405F]'
                          }`}
                        >
                          {isPositive ? '+' : '-'}
                          {formatBDT(tx.amountPoisha, { showDecimals })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeWallets.map((wallet) => {
                const bal = balances[wallet.id] ?? 0;
                return (
                  <div
                    key={wallet.id}
                    className="rounded-2xl bg-[#1C2331] border border-white/8 p-4 flex flex-col justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedWalletId(wallet.id)}
                      className="text-left flex items-start justify-between gap-3 w-full"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-[#1E293C] text-[#00C99A] flex items-center justify-center shrink-0">
                          <WalletKindIcon kind={wallet.kind} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-white truncate">
                            {wallet.name}
                          </h3>
                          <p className="text-xs text-[#AAB4C5] capitalize">{wallet.kind}</p>
                        </div>
                      </div>
                      <span
                        className={`text-base font-bold font-mono-num shrink-0 ${
                          bal < 0 ? 'text-[#F4405F]' : 'text-[#00C99A]'
                        }`}
                      >
                        {formatBDT(bal, { showDecimals })}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 pt-2 border-t border-white/8">
                      <button
                        type="button"
                        onClick={() => setSelectedWalletId(wallet.id)}
                        className="flex-1 min-h-[38px] rounded-xl bg-[#111727] hover:bg-[#1E293C] text-xs font-medium text-white transition-colors"
                      >
                        {t(language, 'walletTransactions')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(wallet)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-[#AAB4C5] hover:text-white"
                        aria-label={t(language, 'editWallet')}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {activeWallets.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onToggleArchiveWallet(wallet.id)}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#1E293C] hover:bg-[#27354D] text-[#AAB4C5] hover:text-amber-400"
                          aria-label={t(language, 'archiveWallet')}
                          title={t(language, 'archiveWallet')}
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>

            {archivedWallets.length > 0 && (
              <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-4">
                <h2 className="text-sm font-semibold text-[#AAB4C5] mb-3">
                  {t(language, 'archivedWallets')} ({archivedWallets.length})
                </h2>
                <div className="divide-y divide-white/8">
                  {archivedWallets.map((w) => (
                    <div
                      key={w.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-white">{w.name}</p>
                        <p className="text-xs text-[#AAB4C5] font-mono-num">
                          {formatBDT(balances[w.id] ?? 0, { showDecimals })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleArchiveWallet(w.id)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#1E293C] text-xs font-medium text-[#00C99A] flex items-center gap-1.5"
                      >
                        <ArchiveRestore className="w-4 h-4" />
                        <span>{t(language, 'unarchiveWallet')}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Create / Edit Wallet Modal */}
      {showWalletModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#1C2331] border border-white/10 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">
                {editingWallet ? t(language, 'editWallet') : t(language, 'addWallet')}
              </h3>
              <button
                type="button"
                onClick={() => setShowWalletModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWallet} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'walletName')}
                </label>
                <input
                  type="text"
                  value={walletName}
                  onChange={(e) => setWalletName(e.target.value)}
                  required
                  className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'walletType')}
                </label>
                <select
                  value={walletKind}
                  onChange={(e) => setWalletKind(e.target.value as WalletKind)}
                  className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
                >
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="rocket">Rocket</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'openingBalance')} (৳)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-base font-bold font-mono-num focus:outline-none focus:border-[#00C99A]"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowWalletModal(false)}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#1E293C] text-white text-sm font-medium"
                >
                  {t(language, 'cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-[#00C99A] text-[#0A1019] text-sm font-bold"
                >
                  {t(language, 'save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
