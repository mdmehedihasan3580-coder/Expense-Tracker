import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  BLUEPRINT_LIMITS,
  DebtRecord,
  DebtSettlementInput,
  PaymentMethod,
} from '../types/expense';
import { formatNum, formatTaka, getTodayDateString } from '../utils/format';
import { PaymentMethodSelect } from './PaymentMethodSelect';

interface DebtSettlementModalProps {
  debt: DebtRecord | null;
  onClose: () => void;
  onConfirm: (debt: DebtRecord, input: DebtSettlementInput) => Promise<void>;
}

export function DebtSettlementModal({
  debt,
  onClose,
  onConfirm,
}: DebtSettlementModalProps) {
  const { lang, t } = useI18n();
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [affectWallet, setAffectWallet] = useState(true);
  const [settlementDate, setSettlementDate] = useState(getTodayDateString());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remaining = debt
    ? Math.max(0, Math.round((debt.totalAmount - debt.paidAmount) * 100) / 100)
    : 0;

  useEffect(() => {
    if (!debt) return;
    const rem = Math.max(
      0,
      Math.round((debt.totalAmount - debt.paidAmount) * 100) / 100
    );
    setAmount(String(rem));
    setPaymentMethod(debt.paymentMethod ?? 'cash');
    setPickerOpen(false);
    setAffectWallet(true);
    setSettlementDate(getTodayDateString());
    setNote('');
    setError(null);
  }, [debt]);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/20 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settle-modal-title"
    >
      <div
        className="bg-white/95 backdrop-blur-xl border border-white/70 rounded-[28px] w-full max-w-md shadow-[0_24px_64px_rgba(15,23,42,0.18)] overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-black/[0.06] shrink-0">
          <div className="min-w-0">
            <h2
              id="settle-modal-title"
              className="text-base sm:text-lg font-semibold text-[#0F172A] truncate"
            >
              {isReceivable
                ? t.debts.settleCollectTitle
                : t.debts.settlePayTitle}
            </h2>
            <p className="text-xs text-[#64748B] truncate mt-0.5">
              {debt.personName} · {debt.itemTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t.modal.close}
            className="p-2 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 scroll-touch">
            <div className="bg-[#F8FAFC] border border-black/[0.05] rounded-2xl px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748B]">
                {t.debts.remainingDueLabel}
              </span>
              <span className="font-num text-base font-bold text-[#0F172A]">
                {formatTaka(remaining, lang)}
              </span>
            </div>

            <div>
              <label
                htmlFor="settle-amount"
                className="block text-xs font-medium text-[#64748B] mb-1.5"
              >
                {t.debts.settleAmountLabel}
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-num text-xl font-semibold text-[#94A3B8]">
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
                  className="w-full pl-10 pr-4 py-3 font-num text-2xl font-bold text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-2xl focus:outline-none focus:bg-white focus:border-[#3B50E8]"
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
                      className="px-2.5 py-1 text-[11px] font-num font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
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
                className="block text-xs font-medium text-[#64748B] mb-1.5"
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

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-black/[0.05] cursor-pointer">
              <input
                type="checkbox"
                checked={affectWallet}
                onChange={(e) => setAffectWallet(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#3B50E8] focus:ring-[#3B50E8]"
              />
              <span className="text-xs font-medium text-[#334155] leading-snug">
                {t.debts.affectWalletLabel}
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settle-date"
                  className="block text-xs font-medium text-[#64748B] mb-1.5"
                >
                  {t.modal.dateLabel}
                </label>
                <input
                  id="settle-date"
                  type="date"
                  required
                  value={settlementDate}
                  onChange={(e) => setSettlementDate(e.target.value)}
                  className="w-full px-3 py-2.5 font-num text-xs text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-xl focus:outline-none focus:bg-white focus:border-[#3B50E8]"
                />
              </div>
              <div>
                <label
                  htmlFor="settle-note"
                  className="block text-xs font-medium text-[#64748B] mb-1.5"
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
                  className="w-full px-3 py-2 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-xl focus:outline-none focus:bg-white focus:border-[#3B50E8]"
                />
              </div>
            </div>

            {error && (
              <p className="text-sm text-[#EF4444] bg-[#FEF2F2] border border-[#EF4444]/20 rounded-xl px-3.5 py-2">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-3.5 border-t border-black/[0.06] bg-white shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.ledger.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-1.5 px-6 py-2 text-sm font-medium text-white disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isReceivable
                  ? 'bg-[#16A34A] hover:bg-[#15803D]'
                  : 'bg-[#14171F] hover:bg-[#1E293B]'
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
