import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Briefcase, User, X } from 'lucide-react';
import { getLedgerConfig, getScopedCategoryLabel } from '../config/ledgerRegistry';
import { useI18n } from '../i18n/translations';
import {
  AccountMode,
  AccountScope,
  BLUEPRINT_LIMITS,
  Expense,
  ExpenseCategory,
  ExpenseInput,
  PaymentMethod,
  TransactionType,
} from '../types/expense';
import {
  formatNum,
  formatTaka,
  getCurrentTimeString,
  getTodayDateString,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { PaymentMethodSelect } from './PaymentMethodSelect';

interface ExpenseFormModalProps {
  isOpen: boolean;
  accountMode?: AccountMode;
  initialScope?: AccountScope;
  initialType?: 'expense' | 'income';
  editingExpense: Expense | null;
  onClose: () => void;
  onSubmit: (input: ExpenseInput, editingId?: string) => Promise<void>;
}

type WizardStep = 1 | 2 | 3;

export function ExpenseFormModal({
  isOpen,
  accountMode = 'both',
  initialScope = 'personal',
  initialType = 'expense',
  editingExpense,
  onClose,
  onSubmit,
}: ExpenseFormModalProps) {
  const { lang, t } = useI18n();
  const [step, setStep] = useState<WizardStep>(1);
  const [accountScope, setAccountScope] = useState<AccountScope>(initialScope);
  const [txType, setTxType] = useState<'expense' | 'income'>(initialType);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [expenseDate, setExpenseDate] = useState(getTodayDateString());
  const [transactionTime, setTransactionTime] = useState(getCurrentTimeString());
  const [note, setNote] = useState('');
  const [methodPickerOpen, setMethodPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setMethodPickerOpen(false);
    if (editingExpense) {
      const editType: 'expense' | 'income' =
        editingExpense.type === 'income' ? 'income' : 'expense';
      setAccountScope(editingExpense.accountScope);
      setTxType(editType);
      setAmount(String(editingExpense.amount));
      setCategory(editingExpense.category);
      setPaymentMethod(editingExpense.paymentMethod);
      setExpenseDate(editingExpense.expenseDate);
      setTransactionTime(
        editingExpense.transactionTime || getCurrentTimeString()
      );
      setNote(editingExpense.note ?? '');
    } else {
      const effectiveScope: AccountScope =
        accountMode === 'both' ? initialScope : accountMode;
      const scopeConfig = getLedgerConfig(effectiveScope);
      setAccountScope(effectiveScope);
      setTxType(initialType);
      setAmount('');
      setCategory(
        initialType === 'income'
          ? scopeConfig.defaultIncomeCategory
          : scopeConfig.defaultExpenseCategory
      );
      setPaymentMethod(initialType === 'income' ? 'bank' : 'cash');
      setExpenseDate(getTodayDateString());
      setTransactionTime(getCurrentTimeString());
      setNote('');
    }
    setError(null);
  }, [isOpen, editingExpense, initialType, initialScope, accountMode]);

  useEffect(() => {
    if (!isOpen || methodPickerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, methodPickerOpen, saving, onClose]);

  if (!isOpen) return null;

  const scopeConfig = getLedgerConfig(accountScope);
  const baseCategories =
    txType === 'income'
      ? scopeConfig.incomeCategories
      : scopeConfig.expenseCategories;
  const activeCategories =
    editingExpense &&
    !baseCategories.some((c) => c.key === editingExpense.category) &&
    editingExpense.category !== 'transfer'
      ? [
          ...baseCategories,
          ...scopeConfig.allCategories.filter((c) => c.key === editingExpense.category),
        ]
      : baseCategories;

  const handleScopeSwitch = (nextScope: AccountScope) => {
    setAccountScope(nextScope);
    const nextConfig = getLedgerConfig(nextScope);
    const nextList =
      txType === 'income'
        ? nextConfig.incomeCategories
        : nextConfig.expenseCategories;
    if (!nextList.some((c) => c.key === category)) {
      setCategory(
        txType === 'income'
          ? nextConfig.defaultIncomeCategory
          : nextConfig.defaultExpenseCategory
      );
    }
  };

  const validateStep1 = (): boolean => {
    const parsedAmount = Number(amount);
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      parsedAmount > BLUEPRINT_LIMITS.MAX_AMOUNT
    ) {
      setError(t.modal.errAmount);
      return false;
    }
    return true;
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (!validateStep1()) return;
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handleBack = () => {
    setError(null);
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  const performSave = async () => {
    setError(null);
    if (!validateStep1()) {
      setStep(1);
      return;
    }

    if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(expenseDate)) {
      setError(t.modal.errDate);
      return;
    }

    const parsedAmount = Number(amount);
    const derivedTitle = getScopedCategoryLabel(
      category,
      accountScope,
      lang,
      t.categories
    ).slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);

    setSaving(true);
    try {
      await onSubmit(
        {
          accountScope,
          type: txType as TransactionType,
          title: derivedTitle,
          amount: parsedAmount,
          category,
          paymentMethod,
          expenseDate,
          transactionTime,
          note: note.trim(),
        },
        editingExpense?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.modal.errGeneric);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) {
      handleNext();
      return;
    }
    void performSave();
  };

  const isIncome = txType === 'income';
  const accentBg = isIncome ? 'bg-[#16A34A]' : 'bg-[#14171F]';
  const accentBtn = isIncome
    ? 'bg-[#16A34A] hover:bg-[#15803D]'
    : 'bg-[#14171F] hover:bg-[#1E293B]';

  const modalHeading = editingExpense
    ? isIncome
      ? t.modal.editIncomeTitle
      : t.modal.editExpenseTitle
    : isIncome
      ? t.modal.addIncomeTitle
      : t.modal.addExpenseTitle;

  const stepLabel =
    step === 1
      ? t.modal.step1Title
      : step === 2
        ? t.modal.step2Title
        : t.modal.step3Title;

  const parsedPreviewAmount = Number(amount);
  const scopeLabel =
    accountScope === 'business' ? t.scope.business : t.scope.personal;
  const selectedCategoryLabel = getScopedCategoryLabel(
    category,
    accountScope,
    lang,
    t.categories
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/20 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div
        className="bg-white/95 backdrop-blur-xl border border-white/70 rounded-[28px] w-full max-w-lg shadow-[0_24px_64px_rgba(15,23,42,0.18)] overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header + Step Progress */}
        <div className="px-5 sm:px-6 pt-4 pb-3.5 border-b border-black/[0.06] shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="expense-modal-title"
                className="text-base sm:text-lg font-semibold text-[#0F172A]"
              >
                {modalHeading}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5 font-num">
                {t.modal.stepIndicator(
                  formatNum(step, lang),
                  formatNum(3, lang)
                )}{' '}
                · {stepLabel}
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

          <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-colors ${
                  s <= step ? accentBg : 'bg-[#E2E8F0]'
                }`}
              />
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {/* Scrollable Step Body */}
          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 scroll-touch">
            {step === 1 && (
              <>
                {/* Account Scope Selection */}
                <div>
                  <span className="block text-xs font-medium text-[#64748B] mb-2">
                    {t.modal.scopeLabel}
                  </span>
                  {accountMode === 'both' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleScopeSwitch('personal')}
                        className={`flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold rounded-2xl border transition-all cursor-pointer ${
                          accountScope === 'personal'
                            ? `${accentBg} text-white border-transparent shadow-sm`
                            : 'bg-[#F8FAFC] text-[#334155] border-black/[0.06] hover:bg-white'
                        }`}
                      >
                        <User className="w-4 h-4" aria-hidden="true" />
                        <span>{t.scope.personal}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleScopeSwitch('business')}
                        className={`flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold rounded-2xl border transition-all cursor-pointer ${
                          accountScope === 'business'
                            ? `${accentBg} text-white border-transparent shadow-sm`
                            : 'bg-[#F8FAFC] text-[#334155] border-black/[0.06] hover:bg-white'
                        }`}
                      >
                        <Briefcase className="w-4 h-4" aria-hidden="true" />
                        <span>{t.scope.business}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F8FAFC] border border-black/[0.06] rounded-2xl text-sm font-semibold text-[#0F172A]">
                      {accountScope === 'business' ? (
                        <Briefcase className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                      ) : (
                        <User className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                      )}
                      <span>{scopeLabel}</span>
                    </div>
                  )}
                </div>

                {/* Amount */}
                <div>
                  <label
                    htmlFor="expense-amount"
                    className="block text-xs font-medium text-[#64748B] mb-2"
                  >
                    {t.modal.amountLabel}
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-num text-2xl font-semibold text-[#94A3B8]">
                      ৳
                    </span>
                    <input
                      id="expense-amount"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0.01"
                      max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                      required
                      autoFocus
                      placeholder="0"
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        if (error) setError(null);
                      }}
                      className="w-full pl-11 pr-4 py-3.5 font-num text-3xl font-bold text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-2xl focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                    />
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                {/* Summary Context Strip */}
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F8FAFC] border border-black/[0.05] rounded-2xl text-xs">
                  <span className="font-medium text-[#64748B]">
                    {scopeLabel} · {isIncome ? t.modal.typeIncome : t.modal.typeExpense}
                  </span>
                  <span
                    className={`font-num font-bold text-sm ${
                      isIncome ? 'text-[#16A34A]' : 'text-[#0F172A]'
                    }`}
                  >
                    {formatTaka(
                      Number.isFinite(parsedPreviewAmount)
                        ? parsedPreviewAmount
                        : 0,
                      lang
                    )}
                  </span>
                </div>

                {/* Scoped Category Grid */}
                <div>
                  <span className="block text-xs font-medium text-[#64748B] mb-2.5">
                    {t.modal.categoryLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {activeCategories.map((cat) => {
                      const active = category === cat.key;
                      const label = getScopedCategoryLabel(
                        cat.key,
                        accountScope,
                        lang,
                        t.categories
                      );
                      return (
                        <button
                          key={cat.key}
                          type="button"
                          onClick={() => setCategory(cat.key)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left rounded-2xl border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#14171F] text-white border-[#14171F] shadow-xs'
                              : 'bg-white text-[#1E293B] border-black/[0.08] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <CategoryIcon category={cat.key} size="sm" />
                          <span className="text-xs font-medium truncate">
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                {/* Summary Context Strip */}
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F8FAFC] border border-black/[0.05] rounded-2xl text-xs">
                  <span className="font-medium text-[#334155] truncate">
                    {scopeLabel} · {selectedCategoryLabel}
                  </span>
                  <span
                    className={`font-num font-bold text-sm shrink-0 ${
                      isIncome ? 'text-[#16A34A]' : 'text-[#0F172A]'
                    }`}
                  >
                    {formatTaka(
                      Number.isFinite(parsedPreviewAmount)
                        ? parsedPreviewAmount
                        : 0,
                      lang
                    )}
                  </span>
                </div>

                {/* Date, Time & Payment Method */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="expense-date"
                      className="block text-xs font-medium text-[#64748B] mb-1.5"
                    >
                      {t.modal.dateLabel}
                    </label>
                    <input
                      id="expense-date"
                      type="date"
                      required
                      value={expenseDate}
                      onChange={(e) => setExpenseDate(e.target.value)}
                      className="w-full px-3 py-2.5 font-num text-xs text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="expense-time"
                      className="block text-xs font-medium text-[#64748B] mb-1.5"
                    >
                      {t.modal.timeLabel}
                    </label>
                    <input
                      id="expense-time"
                      type="time"
                      required
                      value={transactionTime}
                      onChange={(e) => setTransactionTime(e.target.value)}
                      className="w-full px-3 py-2.5 font-num text-xs text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
                    />
                  </div>

                  <div className="col-span-2 sm:col-span-1">
                    <label
                      htmlFor="expense-method"
                      className="block text-xs font-medium text-[#64748B] mb-1.5"
                    >
                      {t.modal.methodLabel}
                    </label>
                    <PaymentMethodSelect
                      id="expense-method"
                      value={paymentMethod}
                      onChange={setPaymentMethod}
                      isOpen={methodPickerOpen}
                      onOpenChange={setMethodPickerOpen}
                    />
                  </div>
                </div>

                {/* Description / Note */}
                <div>
                  <label
                    htmlFor="expense-note"
                    className="block text-xs font-medium text-[#64748B] mb-1.5"
                  >
                    {t.modal.noteLabel}
                  </label>
                  <textarea
                    id="expense-note"
                    rows={3}
                    maxLength={BLUEPRINT_LIMITS.NOTE_MAX_LEN}
                    placeholder={t.modal.notePlaceholder}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-2xl focus:outline-none focus:bg-white focus:border-[#2563EB] resize-none"
                  />
                </div>
              </>
            )}

            {error && (
              <p className="text-sm text-[#EF4444] bg-[#FEF2F2] border border-[#EF4444]/20 rounded-xl px-3.5 py-2">
                {error}
              </p>
            )}
          </div>

          {/* Pinned Footer */}
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-black/[0.06] bg-white shrink-0">
            {step === 1 ? (
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.ledger.cancel}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBack}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{t.modal.backBtn}</span>
              </button>
            )}

            {step < 3 ? (
              <button
                key="expense-next-btn"
                type="button"
                onClick={handleNext}
                className={`inline-flex items-center gap-1.5 px-6 py-2 text-sm font-medium text-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${accentBtn}`}
              >
                <span>{t.modal.nextBtn}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                key="expense-save-btn"
                type="button"
                onClick={() => void performSave()}
                disabled={saving}
                className={`px-6 py-2 text-sm font-medium text-white disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${accentBtn}`}
              >
                {saving
                  ? t.modal.saving
                  : editingExpense
                    ? t.modal.saveEdit
                    : t.modal.saveAdd}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
