import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  PiggyBank,
  Wallet,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  BLUEPRINT_LIMITS,
  DebtCreateInput,
  DebtDirection,
  PaymentMethod,
  PersonalFundingSource,
  SavingsGoal,
} from '../types/expense';
import { formatTaka, getTodayDateString } from '../utils/format';
import { PaymentMethodSelect } from './PaymentMethodSelect';

interface PersonalDebtModalProps {
  isOpen: boolean;
  defaultWallet: PaymentMethod;
  savingsGoals: SavingsGoal[];
  onClose: () => void;
  onSubmit: (input: DebtCreateInput) => Promise<void>;
}

export function PersonalDebtModal({
  isOpen,
  defaultWallet,
  savingsGoals,
  onClose,
  onSubmit,
}: PersonalDebtModalProps) {
  const { lang, t } = useI18n();
  const [direction, setDirection] = useState<DebtDirection>('receivable');
  const [fundingSource, setFundingSource] = useState<PersonalFundingSource>('budget');
  const [selectedGoalId, setSelectedGoalId] = useState<string>('');
  const [personName, setPersonName] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [debtDate, setDebtDate] = useState(getTodayDateString());
  const [fromWallet, setFromWallet] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultWallet);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const personalGoals = useMemo(
    () => savingsGoals.filter((g) => g.accountScope === 'personal'),
    [savingsGoals]
  );

  useEffect(() => {
    if (!isOpen) return;
    setDirection('receivable');
    setFundingSource('budget');
    const firstFundedGoal =
      personalGoals.find((g) => g.savedAmount > 0) ?? personalGoals[0];
    setSelectedGoalId(firstFundedGoal?.id ?? '');
    setPersonName('');
    setItemTitle('');
    setAmount('');
    setDebtDate(getTodayDateString());
    setFromWallet(true);
    setPaymentMethod(defaultWallet);
    setPickerOpen(false);
    setNote('');
    setError(null);
  }, [isOpen, defaultWallet, personalGoals]);

  useEffect(() => {
    if (!isOpen || pickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, pickerOpen, saving, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isLend = direction === 'receivable';
  const parsedAmount = Number(amount);
  const selectedGoal = personalGoals.find((g) => g.id === selectedGoalId) ?? null;
  const hasInsufficientSavings =
    isLend &&
    fundingSource === 'savings' &&
    selectedGoal !== null &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount > selectedGoal.savedAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanPerson = personName.trim();
    const cleanItem = itemTitle.trim();
    const parsed = Math.round(Number(amount) * 100) / 100;

    if (!cleanPerson) {
      setError(t.debts.errPerson);
      return;
    }
    if (!cleanItem) {
      setError(t.debts.errItem);
      return;
    }
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setError(t.debts.errAmount);
      return;
    }
    if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(debtDate)) {
      setError(t.modal.errDate);
      return;
    }

    if (isLend && fundingSource === 'savings') {
      if (!selectedGoal) {
        setError(t.personalDebts.noSavingsGoalsNotice);
        return;
      }
      if (selectedGoal.savedAmount < parsed) {
        setError(t.personalDebts.insufficientSavingsErr);
        return;
      }
    }

    setSaving(true);
    try {
      if (isLend) {
        await onSubmit({
          accountScope: 'personal',
          direction: 'receivable',
          fundingMode: fundingSource === 'budget' ? 'wallet' : 'credit',
          fundingSource,
          ...(fundingSource === 'budget' ? { paymentMethod } : {}),
          ...(fundingSource === 'savings' && selectedGoal
            ? {
                linkedSavingsGoalId: selectedGoal.id,
                linkedSavingsGoalTitle: selectedGoal.title,
              }
            : {}),
          personName: cleanPerson.slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN),
          itemTitle: cleanItem.slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
          totalAmount: parsed,
          debtDate,
          note: note.trim(),
        });
      } else {
        await onSubmit({
          accountScope: 'personal',
          direction: 'payable',
          fundingMode: fromWallet ? 'wallet' : 'credit',
          personName: cleanPerson.slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN),
          itemTitle: cleanItem.slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
          totalAmount: parsed,
          ...(fromWallet ? { paymentMethod } : {}),
          debtDate,
          note: note.trim(),
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.modal.errGeneric);
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/25 dark:bg-black/60 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="personal-debt-modal-title"
    >
      <div
        className="liquid-modal rounded-[28px] w-full max-w-md overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 pt-4 pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
          <h2
            id="personal-debt-modal-title"
            className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7]"
          >
            {t.personalDebts.addBtn}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t.modal.close}
            className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 scroll-touch">
            <div className="grid grid-cols-2 gap-2 p-1 liquid-subcard rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setDirection('receivable');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                  isLend
                    ? 'bg-[#16A34A] text-white shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.personalDebts.lendTab}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDirection('payable');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                  !isLend
                    ? 'bg-[#EF4444] text-white shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.personalDebts.borrowTab}</span>
              </button>
            </div>

            <div>
              <label
                htmlFor="personal-debt-person"
                className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
              >
                {t.personalDebts.personLabel}
              </label>
              <input
                id="personal-debt-person"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN}
                placeholder={t.personalDebts.personPlaceholder}
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
              />
            </div>

            <div>
              <label
                htmlFor="personal-debt-reason"
                className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
              >
                {t.personalDebts.reasonLabel}
              </label>
              <input
                id="personal-debt-reason"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX_LEN}
                placeholder={t.personalDebts.reasonPlaceholder}
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="personal-debt-amount"
                  className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                >
                  {t.debts.amountLabel}
                </label>
                <input
                  id="personal-debt-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                  required
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-num text-base font-bold text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                />
              </div>

              <div>
                <label
                  htmlFor="personal-debt-date"
                  className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                >
                  {t.modal.dateLabel}
                </label>
                <input
                  id="personal-debt-date"
                  type="date"
                  required
                  value={debtDate}
                  onChange={(e) => setDebtDate(e.target.value)}
                  className="w-full px-3 py-2.5 font-num text-xs text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                />
              </div>
            </div>

            {isLend ? (
              <div className="liquid-subcard rounded-2xl p-3.5 space-y-3">
                <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
                  {t.personalDebts.fundingSourceLabel}
                </p>

                <div className="grid grid-cols-3 gap-1.5 p-1 bg-black/[0.04] dark:bg-white/[0.05] rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setFundingSource('budget');
                      setError(null);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-semibold rounded-lg transition-all cursor-pointer ${
                      fundingSource === 'budget'
                        ? 'bg-white dark:bg-[#2C313F] text-[#3B50E8] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="truncate max-w-full">{t.personalDebts.sourceBudgetTitle}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFundingSource('savings');
                      setError(null);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-semibold rounded-lg transition-all cursor-pointer ${
                      fundingSource === 'savings'
                        ? 'bg-white dark:bg-[#2C313F] text-[#10B981] dark:text-[#34D399] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <PiggyBank className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="truncate max-w-full">{t.personalDebts.sourceSavingsTitle}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFundingSource('other');
                      setError(null);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 text-[11px] font-semibold rounded-lg transition-all cursor-pointer ${
                      fundingSource === 'other'
                        ? 'bg-white dark:bg-[#2C313F] text-[#0F172A] dark:text-[#F5F5F7] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="truncate max-w-full">{t.personalDebts.sourceOtherTitle}</span>
                  </button>
                </div>

                {fundingSource === 'budget' && (
                  <div className="space-y-2.5">
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                      {t.personalDebts.sourceBudgetDesc}
                    </p>
                    <div>
                      <label
                        htmlFor="personal-debt-method"
                        className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
                      >
                        {t.modal.methodLabel}
                      </label>
                      <PaymentMethodSelect
                        id="personal-debt-method"
                        value={paymentMethod}
                        onChange={setPaymentMethod}
                        isOpen={pickerOpen}
                        onOpenChange={setPickerOpen}
                      />
                    </div>
                  </div>
                )}

                {fundingSource === 'savings' && (
                  <div className="space-y-2.5">
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                      {t.personalDebts.sourceSavingsDesc}
                    </p>
                    {personalGoals.length === 0 ? (
                      <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{t.personalDebts.noSavingsGoalsNotice}</span>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                          {t.personalDebts.selectGoalLabel}
                        </p>
                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                          {personalGoals.map((goal) => {
                            const selected = goal.id === selectedGoalId;
                            const hasBalance = goal.savedAmount > 0;
                            return (
                              <button
                                key={goal.id}
                                type="button"
                                onClick={() => {
                                  setSelectedGoalId(goal.id);
                                  setError(null);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-[#10B981]/12 border-[#10B981]/50 text-[#0F172A] dark:text-white'
                                    : 'bg-white/50 dark:bg-white/[0.03] border-black/[0.06] dark:border-white/[0.08] text-[#334155] dark:text-[#CBD5E1]'
                                } ${!hasBalance ? 'opacity-60' : ''}`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: goal.color || '#10B981' }}
                                  />
                                  <span className="text-xs font-semibold truncate">{goal.title}</span>
                                </span>
                                <span className="font-num text-xs font-bold shrink-0 text-[#059669] dark:text-[#34D399]">
                                  {formatTaka(goal.savedAmount, lang)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        {hasInsufficientSavings && (
                          <p className="text-[11px] font-medium text-[#EF4444] dark:text-[#F87171]">
                            {t.personalDebts.insufficientSavingsErr}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {fundingSource === 'other' && (
                  <p className="text-[11px] text-[#475569] dark:text-[#CBD5E1] bg-black/[0.035] dark:bg-white/[0.05] rounded-xl px-3 py-2 leading-relaxed">
                    {t.personalDebts.otherNoDeductionHint}
                  </p>
                )}
              </div>
            ) : (
              <div className="liquid-subcard rounded-2xl p-3.5 space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fromWallet}
                    onChange={(e) => setFromWallet(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#3B50E8] dark:accent-[#0A84FF] cursor-pointer"
                  />
                  <span className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1] leading-snug">
                    {t.personalDebts.fromWalletToggle}
                  </span>
                </label>

                {fromWallet && (
                  <div>
                    <label
                      htmlFor="personal-debt-method"
                      className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
                    >
                      {t.modal.methodLabel}
                    </label>
                    <PaymentMethodSelect
                      id="personal-debt-method"
                      value={paymentMethod}
                      onChange={setPaymentMethod}
                      isOpen={pickerOpen}
                      onOpenChange={setPickerOpen}
                    />
                  </div>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="personal-debt-note"
                className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
              >
                {t.modal.noteLabel}
              </label>
              <input
                id="personal-debt-note"
                type="text"
                maxLength={BLUEPRINT_LIMITS.NOTE_MAX_LEN}
                placeholder={t.modal.notePlaceholder}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none"
              />
            </div>

            {error && (
              <p className="text-xs text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3.5 py-2">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] bg-white/55 dark:bg-white/[0.03] shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="liquid-control px-4 py-2 text-sm font-medium text-[#334155] dark:text-[#E2E8F0] rounded-full cursor-pointer"
            >
              {t.ledger.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || (isLend && fundingSource === 'savings' && (personalGoals.length === 0 || hasInsufficientSavings))}
              className={`inline-flex items-center gap-1.5 px-6 py-2 text-sm font-semibold text-white rounded-full disabled:opacity-60 cursor-pointer ${
                isLend ? 'bg-[#16A34A] hover:bg-[#15803D]' : 'bg-[#EF4444] hover:bg-[#DC2626]'
              }`}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? t.modal.saving : t.debts.saveDebtBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
