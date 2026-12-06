import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Plus, X } from 'lucide-react';
import { AppState } from '../types/finance';
import {
  calculateAllLoanTotals,
  calculatePersonLoanBalance,
  getInitials,
  getPersonLastActivityDate,
} from '../utils/calculations';
import { formatBDT, formatElapsedDuration, parseBDTToPoisha } from '../utils/money';
import { t } from '../utils/i18n';

interface AllLoanScreenProps {
  state: AppState;
  onBack: () => void;
  onSelectPerson: (personId: string) => void;
  onAddPerson: (data: {
    name: string;
    phone?: string;
    openingBalancePoisha: number;
    openingDirection: 'receive' | 'pay';
  }) => void;
}

export function AllLoanScreen({
  state,
  onBack,
  onSelectPerson,
  onAddPerson,
}: AllLoanScreenProps) {
  const { language, showDecimals } = state.settings;
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Person Form State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingDirection, setOpeningDirection] = useState<'receive' | 'pay'>('receive');
  const [formError, setFormError] = useState('');

  const { totalReceivablePoisha, totalPayablePoisha } = calculateAllLoanTotals(
    state.loanPeople,
    state.loanTransactions
  );

  const filteredPeople = state.loanPeople
    .filter((p) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.phone && p.phone.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const dateA = getPersonLastActivityDate(a, state.loanTransactions);
      const dateB = getPersonLastActivityDate(b, state.loanTransactions);
      return dateB.localeCompare(dateA);
    });

  const handleOpenAdd = () => {
    setName('');
    setPhone('');
    setOpeningAmount('');
    setOpeningDirection('receive');
    setFormError('');
    setShowAddModal(true);
  };

  const handleCreatePerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError(t(language, 'requiredFieldError'));
      return;
    }
    const openingPoisha = Math.max(0, parseBDTToPoisha(openingAmount));
    onAddPerson({
      name: name.trim(),
      phone: phone.trim() || undefined,
      openingBalancePoisha: openingPoisha,
      openingDirection,
    });
    setShowAddModal(false);
  };

  return (
    <div className="min-h-screen bg-[#0F141E] text-white pb-24">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0F141E]/95 backdrop-blur-md border-b border-white/8">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white transition-colors"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-white truncate">{t(language, 'allLoan')}</h1>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-4">
        {/* Top Summary Card split into Total Receivable (red) and Total Payable (green) */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-4 grid grid-cols-2 divide-x divide-white/10">
          <div className="pr-4 text-center">
            <p className="text-xs font-medium text-[#AAB4C5]">
              {t(language, 'totalReceivable')}
            </p>
            <p className="text-xl sm:text-2xl font-bold text-[#F4405F] font-mono-num mt-1">
              {formatBDT(totalReceivablePoisha, { showDecimals })}
            </p>
          </div>
          <div className="pl-4 text-center">
            <p className="text-xs font-medium text-[#AAB4C5]">
              {t(language, 'totalPayable')}
            </p>
            <p className="text-xl sm:text-2xl font-bold text-[#00C99A] font-mono-num mt-1">
              {formatBDT(totalPayablePoisha, { showDecimals })}
            </p>
          </div>
        </section>

        {/* Full-width Search Bar (NO extra filter or download icons) */}
        <section>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(language, 'search')}
            aria-label={t(language, 'search')}
            className="w-full h-12 px-4 rounded-xl bg-[#1C2331] border border-white/10 text-white placeholder-[#AAB4C5] text-sm focus:outline-none focus:border-[#00C99A]"
          />
        </section>

        {/* Section Counter */}
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold text-[#AAB4C5]">
            {t(language, 'peopleCount')} ({filteredPeople.length})
          </h2>
        </div>

        {/* People List */}
        {filteredPeople.length === 0 ? (
          <div className="rounded-2xl bg-[#1C2331] border border-white/8 py-12 px-4 text-center">
            <p className="text-sm text-[#AAB4C5]">{t(language, 'noPeopleFound')}</p>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#00C99A] hover:bg-[#00B388] text-[#0A1019] text-sm font-bold transition-colors"
            >
              {t(language, 'addPerson')}
            </button>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#1C2331] border border-white/8 divide-y divide-white/8 overflow-hidden">
            {filteredPeople.map((person) => {
              const netPoisha = calculatePersonLoanBalance(person.id, state.loanTransactions);
              const lastDate = getPersonLastActivityDate(person, state.loanTransactions);
              const elapsed = formatElapsedDuration(lastDate, language);
              const isReceivable = netPoisha > 0;
              const isPayable = netPoisha < 0;

              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => onSelectPerson(person.id)}
                  className="w-full min-h-[68px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#1E293C] border border-white/10 flex items-center justify-center text-sm font-bold text-white shrink-0">
                      {getInitials(person.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm sm:text-base font-semibold text-white truncate">
                        {person.name}
                      </p>
                      <p className="text-xs text-[#AAB4C5] mt-0.5 truncate">
                        {elapsed}
                        {person.phone ? ` · ${person.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <span
                        className={`text-sm sm:text-base font-bold font-mono-num ${
                          isReceivable
                            ? 'text-[#F4405F]'
                            : isPayable
                            ? 'text-[#00C99A]'
                            : 'text-[#AAB4C5]'
                        }`}
                      >
                        {formatBDT(Math.abs(netPoisha), { showDecimals })}
                      </span>
                      <p className="text-[11px] text-[#AAB4C5]">
                        {isReceivable
                          ? t(language, 'receivable')
                          : isPayable
                          ? t(language, 'payable')
                          : t(language, 'settled')}
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#AAB4C5]" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating "+" Button at Bottom-Right */}
      <button
        type="button"
        onClick={handleOpenAdd}
        aria-label={t(language, 'addPerson')}
        className="fixed bottom-6 right-5 z-40 w-14 h-14 rounded-full bg-[#00C99A] hover:bg-[#00B388] active:scale-95 text-[#0A1019] shadow-xl shadow-[#00C99A]/25 flex items-center justify-center transition-all"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </button>

      {/* Add Person Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#1C2331] border border-white/10 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base sm:text-lg font-bold text-white">
                {t(language, 'addPerson')}
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePerson} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'personName')} *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setFormError('');
                  }}
                  placeholder={t(language, 'personName')}
                  required
                  className="w-full h-11 px-3.5 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'phoneOptional')}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'openingBalanceOptional')} (৳)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={openingAmount}
                  onChange={(e) => setOpeningAmount(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#111727] border border-white/10 text-white text-base font-bold font-mono-num focus:outline-none focus:border-[#00C99A]"
                />

                <div className="grid grid-cols-2 gap-2.5 mt-2.5">
                  <button
                    type="button"
                    onClick={() => setOpeningDirection('receive')}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      openingDirection === 'receive'
                        ? 'bg-[#F4405F]/15 border-[#F4405F] text-[#F4405F]'
                        : 'bg-[#111727] border-white/10 text-[#AAB4C5] hover:text-white'
                    }`}
                  >
                    {t(language, 'iWillReceive')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpeningDirection('pay')}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      openingDirection === 'pay'
                        ? 'bg-[#00C99A]/15 border-[#00C99A] text-[#00C99A]'
                        : 'bg-[#111727] border-white/10 text-[#AAB4C5] hover:text-white'
                    }`}
                  >
                    {t(language, 'iWillPay')}
                  </button>
                </div>
              </div>

              {formError && (
                <p className="text-xs font-medium text-[#F4405F]">{formError}</p>
              )}

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#1E293C] text-white text-sm font-semibold"
                >
                  {t(language, 'cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-[#00C99A] hover:bg-[#00B388] text-[#0A1019] text-sm font-bold"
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
