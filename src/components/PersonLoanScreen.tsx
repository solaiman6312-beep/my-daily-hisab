import React, { useEffect, useState } from 'react';
import { ArrowLeft, MoreVertical, Pencil, Trash2, X } from 'lucide-react';
import { AppState, LoanPerson, LoanTransaction } from '../types/finance';
import { calculatePersonLoanBalance, getInitials } from '../utils/calculations';
import {
  formatBDT,
  formatDisplayDate,
  formatDisplayTime,
  getNowDhaka,
  parseBDTToPoisha,
  poishaToInputString,
} from '../utils/money';
import { t } from '../utils/i18n';
import { ConfirmModal } from './ConfirmModal';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';

interface PersonLoanScreenProps {
  state: AppState;
  person: LoanPerson;
  onBack: () => void;
  onUpdatePerson: (personId: string, updates: { name: string; phone?: string }) => void;
  onDeletePerson: (personId: string) => void;
  onSaveLoanEntry: (entry: {
    id?: string;
    personId: string;
    payablePoisha: number;
    receivedPoisha: number;
    description: string;
    date: string;
    time: string;
  }) => void;
  onDeleteLoanEntry: (entryId: string) => void;
}

export function PersonLoanScreen({
  state,
  person,
  onBack,
  onUpdatePerson,
  onDeletePerson,
  onSaveLoanEntry,
  onDeleteLoanEntry,
}: PersonLoanScreenProps) {
  const { language, showDecimals } = state.settings;

  const [payableInput, setPayableInput] = useState('');
  const [receivedInput, setReceivedInput] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => getNowDhaka().date);
  const [time, setTime] = useState(() => getNowDhaka().time);
  const [editingEntry, setEditingEntry] = useState<LoanTransaction | null>(null);
  const [formError, setFormError] = useState('');

  // Menu & person edit/delete states
  const [menuOpen, setMenuOpen] = useState(false);
  const [showEditPersonModal, setShowEditPersonModal] = useState(false);
  const [editName, setEditName] = useState(person.name);
  const [editPhone, setEditPhone] = useState(person.phone || '');
  const [confirmDeletePerson, setConfirmDeletePerson] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<LoanTransaction | null>(null);

  useEffect(() => {
    setEditName(person.name);
    setEditPhone(person.phone || '');
  }, [person]);

  const netBalancePoisha = calculatePersonLoanBalance(
    person.id,
    state.loanTransactions
  );
  const isReceivable = netBalancePoisha > 0;
  const isPayable = netBalancePoisha < 0;

  const entries = state.loanTransactions
    .filter((e) => e.personId === person.id)
    .sort((a, b) => {
      const dCmp = b.date.localeCompare(a.date);
      if (dCmp !== 0) return dCmp;
      const tCmp = b.time.localeCompare(a.time);
      if (tCmp !== 0) return tCmp;
      return b.createdAt.localeCompare(a.createdAt);
    });

  const resetEntryForm = () => {
    const now = getNowDhaka();
    setPayableInput('');
    setReceivedInput('');
    setDescription('');
    setDate(now.date);
    setTime(now.time);
    setEditingEntry(null);
    setFormError('');
  };

  const handleStartEditEntry = (entry: LoanTransaction) => {
    setEditingEntry(entry);
    setPayableInput(entry.payablePoisha > 0 ? poishaToInputString(entry.payablePoisha) : '');
    setReceivedInput(entry.receivedPoisha > 0 ? poishaToInputString(entry.receivedPoisha) : '');
    setDescription(entry.description);
    // Preserve original date & time unless explicitly edited
    setDate(entry.date);
    setTime(entry.time);
    setFormError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const payablePoisha = Math.max(0, parseBDTToPoisha(payableInput));
    const receivedPoisha = Math.max(0, parseBDTToPoisha(receivedInput));

    if (payablePoisha === 0 && receivedPoisha === 0) {
      setFormError(t(language, 'invalidAmountError'));
      return;
    }

    onSaveLoanEntry({
      id: editingEntry?.id,
      personId: person.id,
      payablePoisha,
      receivedPoisha,
      description: description.trim(),
      date,
      time,
    });
    resetEntryForm();
  };

  const handleSavePersonEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    onUpdatePerson(person.id, {
      name: editName.trim(),
      phone: editPhone.trim() || undefined,
    });
    setShowEditPersonModal(false);
  };

  // Compute live preview delta if user typed an amount
  const draftPayable = Math.max(0, parseBDTToPoisha(payableInput));
  const draftReceived = Math.max(0, parseBDTToPoisha(receivedInput));
  const hasDraft = draftPayable > 0 || draftReceived > 0;
  const oldContribution = editingEntry
    ? editingEntry.payablePoisha - editingEntry.receivedPoisha
    : 0;
  const previewNet =
    netBalancePoisha - oldContribution + (draftPayable - draftReceived);

  return (
    <div className="min-h-screen bg-[#0F141E] text-white pb-16">
      {/* Top Bar: Back arrow, circular avatar, person name, outstanding status badge, 3-dot menu */}
      <header className="sticky top-0 z-30 bg-[#0F141E]/95 backdrop-blur-md border-b border-white/8">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="w-10 h-10 rounded-full bg-[#1E293C] border border-white/10 flex items-center justify-center text-sm font-bold text-white shrink-0">
              {getInitials(person.name)}
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-sm sm:text-base font-bold text-white truncate">
                {person.name}
              </h1>
              {person.phone && (
                <p className="text-[11px] text-[#AAB4C5] truncate">{person.phone}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Outstanding Status Badge on the right side of the name area */}
            <div
              className={`px-2.5 py-1.5 rounded-xl text-right border ${
                isReceivable
                  ? 'bg-[#F4405F]/12 border-[#F4405F]/35 text-[#F4405F]'
                  : isPayable
                  ? 'bg-[#00C99A]/12 border-[#00C99A]/35 text-[#00C99A]'
                  : 'bg-[#1C2331] border-white/10 text-[#AAB4C5]'
              }`}
            >
              <div className="text-[10px] font-semibold uppercase tracking-wide leading-none">
                {isReceivable
                  ? t(language, 'receivable')
                  : isPayable
                  ? t(language, 'payable')
                  : t(language, 'settled')}
              </div>
              <div className="text-xs sm:text-sm font-bold font-mono-num mt-0.5 leading-tight">
                {formatBDT(Math.abs(netBalancePoisha), { showDecimals })}
              </div>
            </div>

            {/* Three-dot Menu (Edit person, Delete person) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1C2331] hover:bg-[#1E293C] text-white transition-colors"
                aria-label="Person actions"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-44 rounded-xl bg-[#1C2331] border border-white/12 shadow-2xl z-20 py-1 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setEditName(person.name);
                        setEditPhone(person.phone || '');
                        setShowEditPersonModal(true);
                      }}
                      className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-sm text-white hover:bg-[#1E293C] transition-colors text-left"
                    >
                      <Pencil className="w-4 h-4 text-[#00C99A]" />
                      <span>{t(language, 'editPerson')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDeletePerson(true);
                      }}
                      className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-sm text-[#F4405F] hover:bg-[#F4405F]/10 transition-colors text-left"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{t(language, 'deletePerson')}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        {/* Entry Form Card */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-4 sm:p-5">
          {editingEntry && (
            <div className="mb-3 flex items-center justify-between rounded-xl bg-amber-500/12 border border-amber-500/30 px-3 py-2">
              <span className="text-xs font-semibold text-amber-300">
                {t(language, 'edit')}: {formatDisplayDate(editingEntry.date, language)}
              </span>
              <button
                type="button"
                onClick={resetEntryForm}
                className="text-xs font-semibold text-white hover:underline"
              >
                {t(language, 'cancel')}
              </button>
            </div>
          )}

          <form onSubmit={handleConfirm} className="space-y-4">
            {/* Two side-by-side amount input fields: "৳ Payable" and "৳ Received" (NO "Sold") */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center justify-between text-xs font-semibold text-[#F4405F] mb-1.5">
                  <span>{t(language, 'payableInputLabel')}</span>
                  <span className="text-[11px] font-normal text-[#AAB4C5]">
                    {t(language, 'payableInputHint')}
                  </span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base font-bold text-[#F4405F]">
                    ৳
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="0"
                    value={payableInput}
                    onChange={(e) => {
                      setPayableInput(e.target.value);
                      setFormError('');
                    }}
                    className="w-full h-12 pl-8 pr-3 rounded-xl bg-[#111727] border border-[#F4405F]/30 text-white text-lg font-bold font-mono-num focus:outline-none focus:border-[#F4405F]"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between text-xs font-semibold text-[#00C99A] mb-1.5">
                  <span>{t(language, 'receivedInputLabel')}</span>
                  <span className="text-[11px] font-normal text-[#AAB4C5]">
                    {t(language, 'receivedInputHint')}
                  </span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base font-bold text-[#00C99A]">
                    ৳
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="0"
                    value={receivedInput}
                    onChange={(e) => {
                      setReceivedInput(e.target.value);
                      setFormError('');
                    }}
                    className="w-full h-12 pl-8 pr-3 rounded-xl bg-[#111727] border border-[#00C99A]/30 text-white text-lg font-bold font-mono-num focus:outline-none focus:border-[#00C99A]"
                  />
                </div>
              </div>
            </div>

            {/* Description Field */}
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

            {/* Date Selector Chip + Editable Time Input (NO photo icon beside date selector) */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[160px]">
                <DateInputDDMMYYYY
                  value={date}
                  onChange={(nextIso) => setDate(nextIso)}
                  language={language}
                  ariaLabel={t(language, 'date')}
                  chipMode
                />
              </div>

              <div className="w-36 sm:w-40">
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  aria-label={t(language, 'time')}
                  className="w-full h-[44px] px-3 rounded-xl bg-[#1E293C] border border-white/10 text-white text-sm font-mono-num focus:outline-none focus:border-[#00C99A]"
                />
              </div>
            </div>

            {/* Live Resulting Balance Preview */}
            {hasDraft && (
              <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#111727] border border-white/8">
                <span className="text-[#AAB4C5]">{t(language, 'netLoan')}</span>
                <span
                  className={`font-bold font-mono-num ${
                    previewNet > 0
                      ? 'text-[#F4405F]'
                      : previewNet < 0
                      ? 'text-[#00C99A]'
                      : 'text-[#AAB4C5]'
                  }`}
                >
                  {previewNet > 0
                    ? `${t(language, 'receivable')} ${formatBDT(previewNet, { showDecimals })}`
                    : previewNet < 0
                    ? `${t(language, 'payable')} ${formatBDT(Math.abs(previewNet), { showDecimals })}`
                    : t(language, 'settled')}
                </span>
              </div>
            )}

            {formError && (
              <p className="text-xs font-medium text-[#F4405F]">{formError}</p>
            )}

            {/* Large CONFIRM Button */}
            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-[#00C99A] hover:bg-[#00B388] active:scale-[0.99] text-[#0A1019] font-bold text-sm tracking-wide transition-all shadow-lg shadow-[#00C99A]/15"
            >
              {t(language, 'confirm')}
            </button>
          </form>
        </section>

        {/* Transaction & Settlement History List */}
        <section className="rounded-2xl bg-[#1C2331] border border-white/8 p-4 sm:p-5">
          <h2 className="text-sm sm:text-base font-semibold text-white mb-3">
            {t(language, 'loanHistory')} ({entries.length})
          </h2>

          {entries.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#AAB4C5]">
              {t(language, 'noLoanHistory')}
            </p>
          ) : (
            <div className="divide-y divide-white/8">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">
                      {entry.description ||
                        (entry.payablePoisha > 0
                          ? t(language, 'payableInputLabel')
                          : t(language, 'receivedInputLabel'))}
                    </p>
                    <p className="text-xs text-[#AAB4C5] mt-0.5">
                      {formatDisplayDate(entry.date, language)} · {formatDisplayTime(entry.time)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono-num">
                      {entry.payablePoisha > 0 && (
                        <div className="text-sm font-bold text-[#F4405F]">
                          +{formatBDT(entry.payablePoisha, { showDecimals })}
                        </div>
                      )}
                      {entry.receivedPoisha > 0 && (
                        <div className="text-sm font-bold text-[#00C99A]">
                          -{formatBDT(entry.receivedPoisha, { showDecimals })}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEditEntry(entry)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#1E293C] hover:bg-[#27354D] text-[#AAB4C5] hover:text-white transition-colors"
                        aria-label={t(language, 'edit')}
                        title={t(language, 'edit')}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEntryToDelete(entry)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#1E293C] hover:bg-[#F4405F]/20 text-[#AAB4C5] hover:text-[#F4405F] transition-colors"
                        aria-label={t(language, 'delete')}
                        title={t(language, 'delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Edit Person Modal */}
      {showEditPersonModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#1C2331] border border-white/10 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">
                {t(language, 'editPerson')}
              </h3>
              <button
                type="button"
                onClick={() => setShowEditPersonModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#AAB4C5] hover:text-white hover:bg-[#1E293C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePersonEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'personName')}
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#AAB4C5] mb-1.5">
                  {t(language, 'phoneOptional')}
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#111727] border border-white/10 text-white text-sm focus:outline-none focus:border-[#00C99A]"
                />
              </div>
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditPersonModal(false)}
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

      {/* Delete Person Confirmation */}
      <ConfirmModal
        open={confirmDeletePerson}
        title={t(language, 'confirmDeletePersonTitle')}
        message={t(language, 'confirmDeletePersonBody')}
        confirmLabel={t(language, 'delete')}
        cancelLabel={t(language, 'cancel')}
        danger
        onConfirm={() => {
          setConfirmDeletePerson(false);
          onDeletePerson(person.id);
        }}
        onCancel={() => setConfirmDeletePerson(false)}
      />

      {/* Delete Loan Entry Confirmation */}
      <ConfirmModal
        open={Boolean(entryToDelete)}
        title={t(language, 'delete')}
        message={t(language, 'confirmDeleteForeverBody')}
        confirmLabel={t(language, 'delete')}
        cancelLabel={t(language, 'cancel')}
        danger
        onConfirm={() => {
          if (entryToDelete) onDeleteLoanEntry(entryToDelete.id);
          setEntryToDelete(null);
        }}
        onCancel={() => setEntryToDelete(null)}
      />
    </div>
  );
}
