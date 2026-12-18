import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Briefcase, Plus, Repeat, User, X } from 'lucide-react';
import { getLedgerConfig, getScopedCategoryLabel } from '../config/ledgerRegistry';
import { useI18n } from '../i18n/translations';
import {
  AccountMode,
  AccountScope,
  BLUEPRINT_LIMITS,
  CustomCategory,
  Expense,
  ExpenseCategory,
  ExpenseInput,
  PaymentMethod,
  RecurringRuleInput,
  TransactionType,
} from '../types/expense';
import {
  formatNum,
  formatTaka,
  getCurrentTimeString,
  getCycleKeyForDate,
  getTodayDateString,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { CustomCategoryIcon } from './CustomCategoryIcon';
import { PaymentMethodSelect } from './PaymentMethodSelect';

interface ExpenseFormModalProps {
  isOpen: boolean;
  accountMode?: AccountMode;
  initialScope?: AccountScope;
  initialType?: 'expense' | 'income';
  defaultWallet?: PaymentMethod;
  editingExpense: Expense | null;
  customCategories?: CustomCategory[];
  onOpenCustomCategoryModal?: (txType: 'expense' | 'income', scope: AccountScope) => void;
  showRecurringOption?: boolean;
  onSaveRecurringRule?: (rule: RecurringRuleInput) => Promise<void>;
  monthStartDay?: number;
  onClose: () => void;
  onSubmit: (input: ExpenseInput, editingId?: string) => Promise<void>;
}

type WizardStep = 1 | 2 | 3;

export function ExpenseFormModal({
  isOpen,
  accountMode = 'both',
  initialScope = 'personal',
  initialType = 'expense',
  defaultWallet = 'cash',
  editingExpense,
  customCategories = [],
  onOpenCustomCategoryModal,
  showRecurringOption = false,
  onSaveRecurringRule,
  monthStartDay = 1,
  onClose,
  onSubmit,
}: ExpenseFormModalProps) {
  const { lang, t } = useI18n();
  const [step, setStep] = useState<WizardStep>(1);
  const [accountScope, setAccountScope] = useState<AccountScope>(initialScope);
  const [txType, setTxType] = useState<'expense' | 'income'>(initialType);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [customCategoryId, setCustomCategoryId] = useState<string | undefined>(undefined);
  const [customCategoryName, setCustomCategoryName] = useState<string | undefined>(undefined);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultWallet);
  const [expenseDate, setExpenseDate] = useState(getTodayDateString());
  const [transactionTime, setTransactionTime] = useState(getCurrentTimeString());
  const [note, setNote] = useState('');
  const [repeatMonthly, setRepeatMonthly] = useState(false);
  const [recurringDay, setRecurringDay] = useState<number>(() =>
    Math.min(28, Math.max(1, new Date().getDate()))
  );
  const [recurringAutoAdd, setRecurringAutoAdd] = useState(false);
  const [methodPickerOpen, setMethodPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setMethodPickerOpen(false);
    setRepeatMonthly(false);
    setRecurringAutoAdd(false);
    if (editingExpense) {
      const editType: 'expense' | 'income' =
        editingExpense.type === 'income' ? 'income' : 'expense';
      setAccountScope(editingExpense.accountScope);
      setTxType(editType);
      setAmount(String(editingExpense.amount));
      setCategory(editingExpense.category);
      setCustomCategoryId(editingExpense.customCategoryId);
      setCustomCategoryName(editingExpense.customCategoryName);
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
      setCustomCategoryId(undefined);
      setCustomCategoryName(undefined);
      setPaymentMethod(defaultWallet);
      const todayStr = getTodayDateString();
      setExpenseDate(todayStr);
      const parsedDay = Number(todayStr.split('-')[2]) || 1;
      setRecurringDay(Math.min(28, Math.max(1, parsedDay)));
      setTransactionTime(getCurrentTimeString());
      setNote('');
    }
    setError(null);
  }, [isOpen, editingExpense, initialType, initialScope, accountMode, defaultWallet]);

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

  const matchingCustomCategories = customCategories.filter(
    (c) => c.accountScope === accountScope && c.type === txType
  );

  const handleScopeSwitch = (nextScope: AccountScope) => {
    setAccountScope(nextScope);
    setCustomCategoryId(undefined);
    setCustomCategoryName(undefined);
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
    const activeCustom = customCategoryId
      ? customCategories.find((c) => c.id === customCategoryId)
      : undefined;
    const resolvedCustomName = activeCustom?.name || customCategoryName;
    const fallbackCategory: ExpenseCategory = customCategoryId
      ? txType === 'income'
        ? 'other_income'
        : 'other'
      : category;

    const derivedTitle = (
      resolvedCustomName ||
      getScopedCategoryLabel(fallbackCategory, accountScope, lang, t.categories)
    ).slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);

    setSaving(true);
    try {
      await onSubmit(
        {
          accountScope,
          type: txType as TransactionType,
          title: derivedTitle,
          amount: parsedAmount,
          category: fallbackCategory,
          customCategoryId: customCategoryId || undefined,
          customCategoryName: customCategoryId ? resolvedCustomName : undefined,
          paymentMethod,
          expenseDate,
          transactionTime,
          note: note.trim(),
        },
        editingExpense?.id
      );

      if (!editingExpense && showRecurringOption && repeatMonthly && onSaveRecurringRule) {
        await onSaveRecurringRule({
          accountScope,
          type: txType,
          title: derivedTitle,
          amount: parsedAmount,
          category: fallbackCategory,
          customCategoryId: customCategoryId || undefined,
          customCategoryName: customCategoryId ? resolvedCustomName : undefined,
          paymentMethod,
          dayOfMonth: Math.min(28, Math.max(1, recurringDay)),
          enabled: true,
          autoAdd: recurringAutoAdd,
          lastAppliedCycle: getCycleKeyForDate(expenseDate, monthStartDay),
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) {
      handleNext();
      return;
    }
    void performSave();
  };

  const isIncome = txType === 'income';
  const accentBg = isIncome ? 'bg-[#16A34A]' : 'bg-[#14171F] dark:bg-[#0A84FF]';
  const accentBtn = isIncome
    ? 'bg-[#16A34A] hover:bg-[#15803D]'
    : 'bg-[#14171F] dark:bg-[#0A84FF] hover:bg-[#1E293B] dark:hover:bg-[#2593FF]';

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
  const activeCustomCategory = customCategoryId
    ? customCategories.find((c) => c.id === customCategoryId)
    : undefined;
  const selectedCategoryLabel =
    activeCustomCategory?.name ||
    (customCategoryId ? customCategoryName : undefined) ||
    getScopedCategoryLabel(category, accountScope, lang, t.categories);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/20 dark:bg-black/55 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div
        className="liquid-modal rounded-[28px] w-full max-w-lg overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header + Step Progress */}
        <div className="px-5 sm:px-6 pt-4 pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="expense-modal-title"
                className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7]"
              >
                {modalHeading}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 font-num">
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
              className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-colors ${
                  s <= step ? accentBg : 'bg-[#E2E8F0] dark:bg-white/[0.1]'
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
                  <span className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-2">
                    {t.modal.scopeLabel}
                  </span>
                  {accountMode === 'both' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleScopeSwitch('personal')}
                        className={`flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold rounded-2xl transition-all cursor-pointer ${
                          accountScope === 'personal'
                            ? `${accentBg} text-white shadow-sm`
                            : 'liquid-subcard text-[#334155] dark:text-[#CBD5E1] hover:brightness-105'
                        }`}
                      >
                        <User className="w-4 h-4" aria-hidden="true" />
                        <span>{t.scope.personal}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleScopeSwitch('business')}
                        className={`flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold rounded-2xl transition-all cursor-pointer ${
                          accountScope === 'business'
                            ? `${accentBg} text-white shadow-sm`
                            : 'liquid-subcard text-[#334155] dark:text-[#CBD5E1] hover:brightness-105'
                        }`}
                      >
                        <Briefcase className="w-4 h-4" aria-hidden="true" />
                        <span>{t.scope.business}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-4 py-2.5 liquid-subcard rounded-2xl text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
                      {accountScope === 'business' ? (
                        <Briefcase className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
                      ) : (
                        <User className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" aria-hidden="true" />
                      )}
                      <span>{scopeLabel}</span>
                    </div>
                  )}
                </div>

                {/* Amount */}
                <div>
                  <label
                    htmlFor="expense-amount"
                    className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-2"
                  >
                    {t.modal.amountLabel}
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-num text-2xl font-semibold text-[#94A3B8] dark:text-[#64748B]">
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
                      className="w-full pl-11 pr-4 py-3.5 font-num text-3xl font-bold text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#2563EB] dark:focus:border-[#0A84FF] focus:ring-2 focus:ring-[#2563EB]/15 dark:focus:ring-[#0A84FF]/20"
                    />
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                {/* Summary Context Strip */}
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 liquid-subcard rounded-2xl text-xs">
                  <span className="font-medium text-[#64748B] dark:text-[#94A3B8]">
                    {scopeLabel} · {isIncome ? t.modal.typeIncome : t.modal.typeExpense}
                  </span>
                  <span
                    className={`font-num font-bold text-sm ${
                      isIncome
                        ? 'text-[#16A34A] dark:text-[#4ADE80]'
                        : 'text-[#0F172A] dark:text-[#F5F5F7]'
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
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {t.modal.categoryLabel}
                    </span>
                    {onOpenCustomCategoryModal && (
                      <button
                        type="button"
                        onClick={() => onOpenCustomCategoryModal(txType, accountScope)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B50E8] dark:text-[#60A5FA] hover:opacity-80 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.customCategory.addBtn}</span>
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {activeCategories.map((cat) => {
                      const active = !customCategoryId && category === cat.key;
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
                          onClick={() => {
                            setCustomCategoryId(undefined);
                            setCustomCategoryName(undefined);
                            setCategory(cat.key);
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left rounded-2xl transition-all cursor-pointer ${
                            active
                              ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white shadow-xs'
                              : 'liquid-subcard text-[#1E293B] dark:text-[#E2E8F0] hover:brightness-105'
                          }`}
                        >
                          <CategoryIcon category={cat.key} size="sm" onAccent={active} />
                          <span className="text-xs font-medium truncate">
                            {label}
                          </span>
                        </button>
                      );
                    })}

                    {matchingCustomCategories.map((cc) => {
                      const active = customCategoryId === cc.id;
                      return (
                        <button
                          key={cc.id}
                          type="button"
                          onClick={() => {
                            setCustomCategoryId(cc.id);
                            setCustomCategoryName(cc.name);
                            setCategory(txType === 'income' ? 'other_income' : 'other');
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left rounded-2xl transition-all cursor-pointer ${
                            active
                              ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white shadow-xs'
                              : 'liquid-subcard text-[#1E293B] dark:text-[#E2E8F0] hover:brightness-105'
                          }`}
                        >
                          <CustomCategoryIcon
                            icon={cc.icon}
                            color={cc.color}
                            size="sm"
                            onAccent={active}
                          />
                          <span className="text-xs font-medium truncate">
                            {cc.name}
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
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 liquid-subcard rounded-2xl text-xs">
                  <span className="font-medium text-[#334155] dark:text-[#CBD5E1] truncate">
                    {scopeLabel} · {selectedCategoryLabel}
                  </span>
                  <span
                    className={`font-num font-bold text-sm shrink-0 ${
                      isIncome
                        ? 'text-[#16A34A] dark:text-[#4ADE80]'
                        : 'text-[#0F172A] dark:text-[#F5F5F7]'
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
                      className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                    >
                      {t.modal.dateLabel}
                    </label>
                    <input
                      id="expense-date"
                      type="date"
                      required
                      value={expenseDate}
                      onChange={(e) => setExpenseDate(e.target.value)}
                      className="w-full px-3 py-2.5 font-num text-xs text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#2563EB] dark:focus:border-[#0A84FF]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="expense-time"
                      className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                    >
                      {t.modal.timeLabel}
                    </label>
                    <input
                      id="expense-time"
                      type="time"
                      required
                      value={transactionTime}
                      onChange={(e) => setTransactionTime(e.target.value)}
                      className="w-full px-3 py-2.5 font-num text-xs text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#2563EB] dark:focus:border-[#0A84FF]"
                    />
                  </div>

                  <div className="col-span-2 sm:col-span-1">
                    <label
                      htmlFor="expense-method"
                      className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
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
                    className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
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
                    className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#2563EB] dark:focus:border-[#0A84FF] resize-none"
                  />
                </div>

                {/* Optional Monthly Repeat Toggle (when enabled in Settings & creating new entry) */}
                {!editingExpense && showRecurringOption && onSaveRecurringRule && (
                  <div className="liquid-subcard rounded-2xl p-3.5 space-y-3">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <span className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
                        <Repeat className="w-4 h-4 text-[#3B50E8] dark:text-[#60A5FA]" aria-hidden="true" />
                        <span>{t.recurring.repeatMonthlyToggle}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={repeatMonthly}
                        onChange={(e) => setRepeatMonthly(e.target.checked)}
                        className="w-4 h-4 accent-[#3B50E8] dark:accent-[#0A84FF] cursor-pointer"
                      />
                    </label>

                    {repeatMonthly && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-black/[0.06] dark:border-white/[0.08]">
                        <div>
                          <label
                            htmlFor="expense-recurring-day"
                            className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
                          >
                            {t.recurring.dayOfMonthLabel}
                          </label>
                          <select
                            id="expense-recurring-day"
                            value={recurringDay}
                            onChange={(e) => setRecurringDay(Number(e.target.value))}
                            className="w-full px-2.5 py-1.5 text-xs font-num text-[#0F172A] dark:text-[#F5F5F7] bg-white/75 dark:bg-[#1F2430]/85 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none cursor-pointer"
                          >
                            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                              <option key={d} value={d}>
                                {t.recurring.dayOption(formatNum(d, lang))}
                              </option>
                            ))}
                          </select>
                        </div>

                        <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/50 dark:bg-white/[0.04] cursor-pointer self-end">
                          <span className="text-[11px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                            {t.recurring.autoPostLabel}
                          </span>
                          <input
                            type="checkbox"
                            checked={recurringAutoAdd}
                            onChange={(e) => setRecurringAutoAdd(e.target.checked)}
                            className="w-4 h-4 accent-[#3B50E8] dark:accent-[#0A84FF] cursor-pointer"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {error && (
              <p className="text-sm text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3.5 py-2">
                {error}
              </p>
            )}
          </div>

          {/* Pinned Footer */}
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] bg-white/55 dark:bg-white/[0.03] shrink-0">
            {step === 1 ? (
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="liquid-control px-4 py-2 text-sm font-medium text-[#334155] dark:text-[#E2E8F0] hover:brightness-105 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.ledger.cancel}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBack}
                disabled={saving}
                className="liquid-control inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#334155] dark:text-[#E2E8F0] hover:brightness-105 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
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
