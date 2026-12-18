import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  BLUEPRINT_LIMITS,
  DebtRecord,
  DebtSettlementInput,
  PaymentMethod,
  SavingsGoal,
} from '../types/expense';
import { formatNum, formatTaka, getTodayDateString } from '../utils/format';
import {
  localizeDebtItemTitle,
  localizeDebtPersonName,
} from '../utils/localizeRecordText';
import { PaymentMethodSelect } from './PaymentMethodSelect';

interface DebtSettlementModalProps {
  debt: DebtRecord | null;
  defaultWallet?: PaymentMethod;
  savingsGoals?: SavingsGoal[];
  onClose: () => void;
  onConfirm: (debt: DebtRecord, input: DebtSettlementInput) => Promise<void>;
}

export function DebtSettlementModal({
  debt,
  defaultWallet = 'cash',
  savingsGoals = [],
  onClose,
  onConfirm,
}: DebtSettlementModalProps) {
  const { lang, t } = useI18n();
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultWallet);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [affectWallet, setAffectWallet] = useState(true);
  const [restoreSavings, setRestoreSavings] = useState(false);
  const [settlementDate, setSettlementDate] = useState(getTodayDateString());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remaining = debt
    ? Math.max(0, Math.round((debt.totalAmount - debt.paidAmount) * 100) / 100)
    : 0;

  const linkedGoal =
    debt?.direction === 'receivable' &&
    debt.fundingSource === 'savings' &&
    debt.linkedSavingsGoalId
      ? savingsGoals.find((g) => g.id === debt.linkedSavingsGoalId) ?? null
      : null;

  useEffect(() => {
    if (!debt) return;
    const rem = Math.max(
      0,
      Math.round((debt.totalAmount - debt.paidAmount) * 100) / 100
    );
    const hasLinkedGoal = Boolean(
      debt.direction === 'receivable' &&
        debt.fundingSource === 'savings' &&
        debt.linkedSavingsGoalId &&
        savingsGoals.some((g) => g.id === debt.linkedSavingsGoalId)
    );
    setAmount(String(rem));
    setPaymentMethod(debt.paymentMethod ?? defaultWallet);
    setPickerOpen(false);
    setRestoreSavings(hasLinkedGoal);
    setAffectWallet(
      hasLinkedGoal || debt.fundingSource === 'other' ? false : true
    );
    setSettlementDate(getTodayDateString());
    setNote('');
    setError(null);
  }, [debt, defaultWallet, savingsGoals]);

  useEffect(() => {
    if (!debt || pickerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [debt, pickerOpen, saving, onClose]);

  if (!debt) return null;

  const isReceivable = debt.direction === 'receivable';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError(t.debts.errAmount);
      return;
    }
    if (parsed > remaining) {
      setError(t.debts.errSettleAmount);
      return;
    }
    if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(settlementDate)) {
      setError(t.modal.errDate);
      return;
    }

    setSaving(true);
    try {
      await onConfirm(debt, {
        debtId: debt.id,
        amount: parsed,
        paymentMethod,
        affectWallet,
        ...(linkedGoal && restoreSavings ? { restoreSavings: true } : {}),
        settlementDate,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.modal.errGeneric);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/20 dark:bg-black/55 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settle-modal-title"
    >
      <div
        className="liquid-modal rounded-[28px] w-full max-w-md overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
          <div className="min-w-0">
            <h2
              id="settle-modal-title"
              className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate"
            >
              {isReceivable
                ? t.debts.settleCollectTitle
                : t.debts.settlePayTitle}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
              {localizeDebtPersonName(debt.personName, lang)} ·{' '}
              {localizeDebtItemTitle(debt.itemTitle, lang)}
            </p>
          </div>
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
            <div className="liquid-subcard rounded-2xl px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                {t.debts.remainingDueLabel}
              </span>
              <span className="font-num text-base font-bold text-[#0F172A] dark:text-[#F5F5F7]">
                {formatTaka(remaining, lang)}
              </span>
            </div>

            <div>
              <label
                htmlFor="settle-amount"
                className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
              >
                {t.debts.settleAmountLabel}
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-num text-xl font-semibold text-[#94A3B8] dark:text-[#64748B]">
                  ৳
                </span>
                <input
                  id="settle-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  max={remaining}
                  required
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 font-num text-2xl font-bold text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 mt-2">
                {[0.25, 0.5, 1].map((ratio) => {
                  const val = Math.round(remaining * ratio * 100) / 100;
                  if (val <= 0) return null;
                  const pctLabel = `${formatNum(Math.round(ratio * 100), lang)}%`;
                  return (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAmount(String(val))}
                      className="liquid-subcard px-2.5 py-1 text-[11px] font-num font-medium text-[#334155] dark:text-[#CBD5E1] hover:brightness-105 rounded-lg transition-all cursor-pointer"
                    >
                      {pctLabel} ({formatTaka(val, lang)})
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="settle-method"
                className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
              >
                {t.modal.methodLabel}
              </label>
              <PaymentMethodSelect
                id="settle-method"
                value={paymentMethod}
                onChange={setPaymentMethod}
                isOpen={pickerOpen}
                onOpenChange={setPickerOpen}
              />
            </div>

            {linkedGoal && (
              <label className="liquid-subcard flex items-start gap-2.5 p-3 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={restoreSavings}
                  onChange={(e) => setRestoreSavings(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 dark:border-slate-600 accent-[#10B981] text-[#10B981] focus:ring-[#10B981]"
                />
                <span className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1] leading-snug">
                  {t.debts.restoreSavingsLabel(linkedGoal.title)}
                </span>
              </label>
            )}

            <label className="liquid-subcard flex items-start gap-2.5 p-3 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={affectWallet}
                onChange={(e) => setAffectWallet(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-[#3B50E8] focus:ring-[#3B50E8]"
              />
              <span className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1] leading-snug">
                {t.debts.affectWalletLabel}
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settle-date"
                  className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                >
                  {t.modal.dateLabel}
                </label>
                <input
                  id="settle-date"
                  type="date"
                  required
                  value={settlementDate}
                  onChange={(e) => setSettlementDate(e.target.value)}
                  className="w-full px-3 py-2.5 font-num text-xs text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                />
              </div>
              <div>
                <label
                  htmlFor="settle-note"
                  className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                >
                  {t.modal.noteLabel}
                </label>
                <input
                  id="settle-note"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.NOTE_MAX_LEN}
                  placeholder={t.modal.notePlaceholder}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                />
              </div>
            </div>

            {error && (
              <p className="text-sm text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3.5 py-2">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] bg-white/55 dark:bg-white/[0.03] shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="liquid-control px-4 py-2 text-sm font-medium text-[#334155] dark:text-[#E2E8F0] hover:brightness-105 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.ledger.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-1.5 px-6 py-2 text-sm font-medium text-white disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isReceivable
                  ? 'bg-[#16A34A] hover:bg-[#15803D]'
                  : 'bg-[#14171F] dark:bg-[#0A84FF] hover:bg-[#1E293B] dark:hover:bg-[#2593FF]'
              }`}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? t.modal.saving : t.debts.confirmSettleBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
