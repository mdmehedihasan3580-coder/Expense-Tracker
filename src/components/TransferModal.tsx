import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpDown, Briefcase, User, Wallet, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  AccountMode,
  AccountScope,
  BLUEPRINT_LIMITS,
  Expense,
  ExpenseInput,
  PaymentMethod,
  ViewScope,
} from '../types/expense';
import {
  formatTaka,
  getCurrentTimeString,
  getTodayDateString,
} from '../utils/format';
import { computeWalletBalances } from '../utils/ledgerMath';
import { PaymentMethodSelect } from './PaymentMethodSelect';

interface TransferModalProps {
  isOpen: boolean;
  accountMode?: AccountMode;
  initialScope?: ViewScope;
  defaultWallet?: PaymentMethod;
  expenses: Expense[];
  editingTransfer: Expense | null;
  onClose: () => void;
  onSubmit: (input: ExpenseInput, editingId?: string) => Promise<void>;
}

type TransferModalMode = 'transfer' | 'allowance';

export function TransferModal({
  isOpen,
  accountMode = 'both',
  initialScope = 'personal',
  defaultWallet = 'cash',
  expenses,
  editingTransfer,
  onClose,
  onSubmit,
}: TransferModalProps) {
  const { lang, t } = useI18n();
  const [modalMode, setModalMode] = useState<TransferModalMode>('transfer');
  const [accountScope, setAccountScope] = useState<AccountScope>(
    initialScope === 'business' ? 'business' : 'personal'
  );
  const [fromMethod, setFromMethod] = useState<PaymentMethod>(defaultWallet);
  const [toMethod, setToMethod] = useState<PaymentMethod>(
    defaultWallet === 'bank' ? 'cash' : 'bank'
  );
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(getTodayDateString());
  const [note, setNote] = useState('');
  const [fromPickerOpen, setFromPickerOpen] = useState(false);
  const [toPickerOpen, setToPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFromPickerOpen(false);
    setToPickerOpen(false);
    if (editingTransfer) {
      const isAllowance = editingTransfer.type === 'allowance';
      setModalMode(isAllowance ? 'allowance' : 'transfer');
      setAccountScope(editingTransfer.accountScope);
      setFromMethod(editingTransfer.paymentMethod);
      setToMethod(
        isAllowance
          ? editingTransfer.toPaymentMethod ?? editingTransfer.paymentMethod
          : editingTransfer.toPaymentMethod &&
              editingTransfer.toPaymentMethod !== editingTransfer.paymentMethod
            ? editingTransfer.toPaymentMethod
            : editingTransfer.paymentMethod === 'bank'
              ? 'cash'
              : 'bank'
      );
      setAmount(String(editingTransfer.amount));
      setExpenseDate(editingTransfer.expenseDate);
      setNote(editingTransfer.note ?? '');
    } else {
      const effectiveScope: AccountScope =
        accountMode === 'business'
          ? 'business'
          : accountMode === 'personal'
            ? 'personal'
            : initialScope === 'business'
              ? 'business'
              : 'personal';
      setModalMode('transfer');
      setAccountScope(effectiveScope);
      setFromMethod(defaultWallet);
      setToMethod(defaultWallet === 'bank' ? 'cash' : 'bank');
      setAmount('');
      setExpenseDate(getTodayDateString());
      setNote('');
    }
    setError(null);
  }, [isOpen, editingTransfer, initialScope, accountMode, defaultWallet]);

  useEffect(() => {
    if (!isOpen || fromPickerOpen || toPickerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, fromPickerOpen, toPickerOpen, saving, onClose]);

  const filteredExpenses = useMemo(
    () =>
      editingTransfer
        ? expenses.filter((e) => e.id !== editingTransfer.id)
        : expenses,
    [expenses, editingTransfer]
  );

  const scopeWalletBalances = useMemo(() => {
    const scopeForLookup: ViewScope =
      initialScope === 'both' && modalMode === 'transfer' ? 'both' : accountScope;
    const summary = computeWalletBalances(filteredExpenses, scopeForLookup);
    return new Map(summary.wallets.map((w) => [w.method, w.balance]));
  }, [filteredExpenses, accountScope, initialScope, modalMode]);

  const businessWalletBalances = useMemo(() => {
    const summary = computeWalletBalances(filteredExpenses, 'business');
    return new Map(summary.wallets.map((w) => [w.method, w.balance]));
  }, [filteredExpenses]);

  const personalWalletBalances = useMemo(() => {
    const summary = computeWalletBalances(filteredExpenses, 'personal');
    return new Map(summary.wallets.map((w) => [w.method, w.balance]));
  }, [filteredExpenses]);

  if (!isOpen) return null;

  const isAllowance = modalMode === 'allowance';

  const handleModeSwitch = (nextMode: TransferModalMode) => {
    setModalMode(nextMode);
    setError(null);
    if (nextMode === 'allowance') {
      // Default to same Bank wallet since small businesses share one Bank account
      setToMethod(fromMethod);
    } else if (fromMethod === toMethod) {
      setToMethod(fromMethod === 'bank' ? 'cash' : 'bank');
    }
  };

  const handleSwap = () => {
    setFromMethod(toMethod);
    setToMethod(fromMethod);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isAllowance && fromMethod === toMethod) {
      setError(t.transfer.errSameWallet);
      return;
    }

    const parsedAmount = Number(amount);
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      parsedAmount > BLUEPRINT_LIMITS.MAX_AMOUNT
    ) {
      setError(t.modal.errAmount);
      return;
    }

    if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(expenseDate)) {
      setError(t.modal.errDate);
      return;
    }

    const fromName = t.paymentMethods[fromMethod].split(' (')[0];
    const toName = t.paymentMethods[toMethod].split(' (')[0];

    const title = isAllowance
      ? (fromMethod === toMethod
          ? `${t.ledger.typeAllowance} (${fromName})`
          : `${t.ledger.typeAllowance}: ${fromName} → ${toName}`
        ).slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN)
      : `${fromName} → ${toName}`.slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);

    setSaving(true);
    try {
      await onSubmit(
        {
          accountScope: isAllowance ? 'business' : accountScope,
          ...(isAllowance ? { toAccountScope: 'personal' as const } : {}),
          type: isAllowance ? 'allowance' : 'transfer',
          title,
          amount: parsedAmount,
          category: 'transfer',
          paymentMethod: fromMethod,
          toPaymentMethod: toMethod,
          expenseDate,
          transactionTime:
            editingTransfer?.transactionTime || getCurrentTimeString(),
          note: note.trim(),
        },
        editingTransfer?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.modal.errGeneric);
    } finally {
      setSaving(false);
    }
  };

  const fromBal = isAllowance
    ? businessWalletBalances.get(fromMethod) ?? 0
    : scopeWalletBalances.get(fromMethod) ?? 0;
  const toBal = isAllowance
    ? personalWalletBalances.get(toMethod) ?? 0
    : scopeWalletBalances.get(toMethod) ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/20 dark:bg-black/55 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-modal-title"
    >
      <div
        className="liquid-modal rounded-[28px] w-full max-w-md overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
          <h2
            id="transfer-modal-title"
            className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7]"
          >
            {editingTransfer ? t.transfer.editTitle : t.transfer.addTitle}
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
            {/* Mode Switch: Wallet Transfer vs Business->Personal Allowance */}
            {accountMode === 'both' && (
              <div className="grid grid-cols-2 p-1 liquid-subcard rounded-full">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('transfer')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                    !isAllowance
                      ? 'bg-[#14171F] dark:bg-[#2C313F] text-white shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.transfer.modeTransfer}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('allowance')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                    isAllowance
                      ? 'bg-[#3B50E8] dark:bg-[#0A84FF] text-white shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.transfer.modeAllowance}</span>
                </button>
              </div>
            )}

            {isAllowance ? (
              <div className="bg-[#EEF2FF]/70 dark:bg-[#3B50E8]/15 border border-[#3B50E8]/15 dark:border-[#3B50E8]/30 rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#3B50E8] dark:text-[#60A5FA]">
                <span>{t.scope.business}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.scope.personal}</span>
              </div>
            ) : (
              accountMode === 'both' && (
                <div>
                  <span className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                    {t.modal.scopeLabel}
                  </span>
                  <div className="grid grid-cols-2 p-1 liquid-subcard rounded-full">
                    <button
                      type="button"
                      onClick={() => setAccountScope('personal')}
                      className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-full transition-all cursor-pointer ${
                        accountScope === 'personal'
                          ? 'bg-white dark:bg-[#2C313F] text-[#0F172A] dark:text-white shadow-xs dark:shadow-none'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                      }`}
                    >
                      <User className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.scope.personal}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAccountScope('business')}
                      className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-full transition-all cursor-pointer ${
                        accountScope === 'business'
                          ? 'bg-white dark:bg-[#2C313F] text-[#0F172A] dark:text-white shadow-xs dark:shadow-none'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                      }`}
                    >
                      <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.scope.business}</span>
                    </button>
                  </div>
                </div>
              )
            )}

            {/* From & To Wallet Selectors */}
            <div className="liquid-subcard rounded-2xl p-3.5 space-y-2.5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="transfer-from"
                    className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]"
                  >
                    {isAllowance
                      ? t.transfer.allowanceSourceLabel
                      : t.transfer.fromLabel}
                  </label>
                  <span className="text-[11px] font-num font-medium text-[#475569] dark:text-[#94A3B8]">
                    {t.transfer.availablePrefix}: {formatTaka(fromBal, lang)}
                  </span>
                </div>
                <PaymentMethodSelect
                  id="transfer-from"
                  value={fromMethod}
                  onChange={(m) => {
                    setFromMethod(m);
                    if (isAllowance) {
                      setToMethod(m);
                    }
                    setError(null);
                  }}
                  isOpen={fromPickerOpen}
                  onOpenChange={setFromPickerOpen}
                />
              </div>

              {!isAllowance && (
                <div className="flex justify-center -my-1 relative z-10">
                  <button
                    type="button"
                    onClick={handleSwap}
                    aria-label={t.transfer.swapLabel}
                    title={t.transfer.swapLabel}
                    className="liquid-control w-8 h-8 rounded-full text-[#4F46E5] dark:text-[#818CF8] hover:brightness-105 flex items-center justify-center transition-all cursor-pointer"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="transfer-to"
                    className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]"
                  >
                    {isAllowance
                      ? t.transfer.allowanceTargetLabel
                      : t.transfer.toLabel}
                  </label>
                  <span className="text-[11px] font-num font-medium text-[#475569] dark:text-[#94A3B8]">
                    {t.transfer.availablePrefix}: {formatTaka(toBal, lang)}
                  </span>
                </div>
                <PaymentMethodSelect
                  id="transfer-to"
                  value={toMethod}
                  onChange={(m) => {
                    setToMethod(m);
                    setError(null);
                  }}
                  isOpen={toPickerOpen}
                  onOpenChange={setToPickerOpen}
                />
                {isAllowance && (
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1.5">
                    {t.transfer.allowanceSameWalletHint}
                  </p>
                )}
              </div>
            </div>

            {/* Amount */}
            <div>
              <label
                htmlFor="transfer-amount"
                className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
              >
                {t.modal.amountLabel}
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-num text-xl font-semibold text-[#94A3B8] dark:text-[#64748B]">
                  ৳
                </span>
                <input
                  id="transfer-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                  required
                  autoFocus
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 font-num text-2xl font-bold text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#4F46E5] dark:focus:border-[#0A84FF] focus:ring-2 focus:ring-[#4F46E5]/15 dark:focus:ring-[#0A84FF]/20"
                />
              </div>
            </div>

            {/* Date & Optional Note */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="transfer-date"
                  className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                >
                  {t.modal.dateLabel}
                </label>
                <input
                  id="transfer-date"
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full px-3 py-2.5 font-num text-xs text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#4F46E5] dark:focus:border-[#0A84FF]"
                />
              </div>
              <div>
                <label
                  htmlFor="transfer-note"
                  className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                >
                  {t.modal.noteLabel}
                </label>
                <input
                  id="transfer-note"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.NOTE_MAX_LEN}
                  placeholder={t.modal.notePlaceholder}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#4F46E5] dark:focus:border-[#0A84FF]"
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
              className={`px-6 py-2 text-sm font-medium text-white disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isAllowance
                  ? 'bg-[#3B50E8] dark:bg-[#0A84FF] hover:bg-[#2F42CC] dark:hover:bg-[#2593FF]'
                  : 'bg-[#4F46E5] hover:bg-[#4338CA]'
              }`}
            >
              {saving
                ? t.modal.saving
                : editingTransfer
                  ? t.transfer.saveEditBtn
                  : isAllowance
                    ? t.transfer.allowanceSaveBtn
                    : t.transfer.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
