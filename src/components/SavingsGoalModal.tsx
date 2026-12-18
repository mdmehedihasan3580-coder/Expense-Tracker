import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, PiggyBank, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  AccountScope,
  BLUEPRINT_LIMITS,
  PaymentMethod,
  SavingsGoal,
  SavingsGoalInput,
} from '../types/expense';
import { CUSTOM_COLOR_PRESETS } from './CustomCategoryIcon';
import { PaymentMethodSelect } from './PaymentMethodSelect';

export type SavingsGoalModalState =
  | { mode: 'create'; accountScope: AccountScope }
  | { mode: 'adjust'; goal: SavingsGoal; action: 'deposit' | 'withdraw' }
  | null;

interface SavingsGoalModalProps {
  state: SavingsGoalModalState;
  defaultWallet: PaymentMethod;
  onClose: () => void;
  onCreateGoal: (input: SavingsGoalInput) => Promise<void>;
  onAdjustGoal: (
    goal: SavingsGoal,
    deltaAmount: number,
    options: { syncWallet: boolean; paymentMethod: PaymentMethod }
  ) => Promise<void>;
}

export function SavingsGoalModal({
  state,
  defaultWallet,
  onClose,
  onCreateGoal,
  onAdjustGoal,
}: SavingsGoalModalProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [initialSaved, setInitialSaved] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [color, setColor] = useState(CUSTOM_COLOR_PRESETS[1]);

  const [deltaAmount, setDeltaAmount] = useState('');
  const [syncWallet, setSyncWallet] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultWallet);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!state) return;
    setError(null);
    setPickerOpen(false);
    setPaymentMethod(defaultWallet);
    if (state.mode === 'create') {
      setTitle('');
      setTargetAmount('');
      setInitialSaved('');
      setTargetDate('');
      setColor(CUSTOM_COLOR_PRESETS[1]);
    } else {
      setDeltaAmount('');
      setSyncWallet(false);
    }
  }, [state, defaultWallet]);

  useEffect(() => {
    if (!state || pickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, pickerOpen, saving, onClose]);

  if (!state || typeof document === 'undefined') return null;

  const isCreate = state.mode === 'create';
  const isDeposit = state.mode === 'adjust' && state.action === 'deposit';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (state.mode === 'create') {
      const cleanTitle = title.trim();
      const target = Number(targetAmount);
      const saved = initialSaved.trim() ? Number(initialSaved) : 0;
      if (!cleanTitle) {
        setError(t.savings.goalTitleLabel);
        return;
      }
      if (!Number.isFinite(target) || target <= 0 || target > BLUEPRINT_LIMITS.MAX_AMOUNT) {
        setError(t.modal.errAmount);
        return;
      }
      if (!Number.isFinite(saved) || saved < 0 || saved > BLUEPRINT_LIMITS.MAX_AMOUNT) {
        setError(t.modal.errAmount);
        return;
      }
      setSaving(true);
      try {
        await onCreateGoal({
          accountScope: state.accountScope,
          title: cleanTitle.slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN),
          targetAmount: target,
          savedAmount: saved,
          color,
          ...(targetDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(targetDate)
            ? { targetDate }
            : {}),
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.modal.errGeneric);
      } finally {
        setSaving(false);
      }
      return;
    }

    const parsedDelta = Number(deltaAmount);
    if (!Number.isFinite(parsedDelta) || parsedDelta <= 0 || parsedDelta > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setError(t.modal.errAmount);
      return;
    }
    const signedDelta = state.action === 'withdraw' ? -parsedDelta : parsedDelta;

    setSaving(true);
    try {
      await onAdjustGoal(state.goal, signedDelta, {
        syncWallet,
        paymentMethod,
      });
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
      aria-labelledby="savings-goal-modal-title"
    >
      <div
        className="liquid-modal rounded-[28px] w-full max-w-md overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 pt-4 pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <PiggyBank className="w-5 h-5 text-[#10B981]" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="savings-goal-modal-title"
                className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate"
              >
                {isCreate
                  ? t.savings.modalAddTitle
                  : isDeposit
                    ? t.savings.adjustTitleDeposit
                    : t.savings.adjustTitleWithdraw}
              </h2>
              {!isCreate && (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                  {state.goal.title}
                </p>
              )}
            </div>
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
            {isCreate ? (
              <>
                <div>
                  <label
                    htmlFor="goal-title-input"
                    className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                  >
                    {t.savings.goalTitleLabel}
                  </label>
                  <input
                    id="goal-title-input"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN}
                    placeholder={t.savings.goalTitlePlaceholder}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="goal-target-input"
                      className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                    >
                      {t.savings.targetAmountLabel}
                    </label>
                    <input
                      id="goal-target-input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="1"
                      max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                      required
                      placeholder="10000"
                      value={targetAmount}
                      onChange={(e) => setTargetAmount(e.target.value)}
                      className="w-full px-3.5 py-2.5 font-num text-base font-bold text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="goal-initial-input"
                      className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                    >
                      {t.savings.initialSavedLabel}
                    </label>
                    <input
                      id="goal-initial-input"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                      placeholder="0"
                      value={initialSaved}
                      onChange={(e) => setInitialSaved(e.target.value)}
                      className="w-full px-3.5 py-2.5 font-num text-base font-bold text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="goal-date-input"
                    className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                  >
                    {t.savings.targetDateOptional}
                  </label>
                  <input
                    id="goal-date-input"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 font-num text-xs text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-2">
                    {t.savings.colorLabel}
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {CUSTOM_COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setColor(hex)}
                        aria-label={hex}
                        className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                          color === hex
                            ? 'ring-2 ring-offset-2 ring-[#0F172A] dark:ring-white dark:ring-offset-[#161922] scale-110'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="goal-delta-input"
                    className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                  >
                    {t.savings.deltaAmountLabel}
                  </label>
                  <input
                    id="goal-delta-input"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.01"
                    max={
                      state.action === 'withdraw'
                        ? Math.max(0.01, state.goal.savedAmount)
                        : BLUEPRINT_LIMITS.MAX_AMOUNT
                    }
                    required
                    autoFocus
                    placeholder="0"
                    value={deltaAmount}
                    onChange={(e) => setDeltaAmount(e.target.value)}
                    className="w-full px-3.5 py-3 font-num text-2xl font-bold text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none"
                  />
                </div>

                <div className="liquid-subcard rounded-2xl p-3.5 space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncWallet}
                      onChange={(e) => setSyncWallet(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#10B981] cursor-pointer"
                    />
                    <span className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1] leading-snug">
                      {t.savings.syncWalletLabel}
                    </span>
                  </label>

                  {syncWallet && (
                    <PaymentMethodSelect
                      id="goal-sync-wallet-method"
                      value={paymentMethod}
                      onChange={setPaymentMethod}
                      isOpen={pickerOpen}
                      onOpenChange={setPickerOpen}
                    />
                  )}
                </div>
              </>
            )}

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
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-6 py-2 text-sm font-semibold text-white bg-[#10B981] hover:bg-[#059669] rounded-full disabled:opacity-60 cursor-pointer"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>
                {saving
                  ? t.modal.saving
                  : isCreate
                    ? t.savings.saveBtn
                    : t.debts.confirmSettleBtn}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
