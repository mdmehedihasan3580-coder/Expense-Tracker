import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pause, Play, Plus, Repeat, Trash2, X } from 'lucide-react';
import { getLedgerConfig, getScopedCategoryLabel } from '../config/ledgerRegistry';
import { useI18n } from '../i18n/translations';
import {
  AccountMode,
  AccountScope,
  BLUEPRINT_LIMITS,
  CustomCategory,
  ExpenseCategory,
  PaymentMethod,
  RecurringRule,
  RecurringRuleInput,
} from '../types/expense';
import { formatNum, formatTaka } from '../utils/format';
import { localizeRecurringTitle } from '../utils/localizeRecordText';
import { PaymentMethodSelect } from './PaymentMethodSelect';

interface RecurringManagerModalProps {
  isOpen: boolean;
  accountMode: AccountMode;
  initialScope: AccountScope;
  defaultWallet: PaymentMethod;
  rules: RecurringRule[];
  customCategories: CustomCategory[];
  onClose: () => void;
  onAddRule: (input: RecurringRuleInput) => Promise<void>;
  onUpdateRule: (ruleId: string, patch: Partial<RecurringRuleInput>) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
}

export function RecurringManagerModal({
  isOpen,
  accountMode,
  initialScope,
  defaultWallet,
  rules,
  customCategories,
  onClose,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
}: RecurringManagerModalProps) {
  const { lang, t } = useI18n();
  const [accountScope, setAccountScope] = useState<AccountScope>(initialScope);
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedCatValue, setSelectedCatValue] = useState<string>('rent');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultWallet);
  const [methodOpen, setMethodOpen] = useState(false);
  const [dayOfMonth, setDayOfMonth] = useState<number>(1);
  const [autoAdd, setAutoAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const effScope: AccountScope = accountMode === 'both' ? initialScope : accountMode;
    setAccountScope(effScope);
    setTxType('expense');
    setTitle('');
    setAmount('');
    setSelectedCatValue(getLedgerConfig(effScope).defaultExpenseCategory);
    setPaymentMethod(defaultWallet);
    setMethodOpen(false);
    setDayOfMonth(1);
    setAutoAdd(false);
    setError(null);
  }, [isOpen, accountMode, initialScope, defaultWallet]);

  useEffect(() => {
    if (!isOpen || methodOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, methodOpen, saving, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const scopeConfig = getLedgerConfig(accountScope);
  const builtInCats =
    txType === 'income' ? scopeConfig.incomeCategories : scopeConfig.expenseCategories;
  const scopedCustomCats = customCategories.filter(
    (c) => c.accountScope === accountScope && c.type === txType
  );

  const handleTypeSwitch = (nextType: 'expense' | 'income') => {
    setTxType(nextType);
    setSelectedCatValue(
      nextType === 'income'
        ? scopeConfig.defaultIncomeCategory
        : scopeConfig.defaultExpenseCategory
    );
  };

  const handleScopeSwitch = (nextScope: AccountScope) => {
    setAccountScope(nextScope);
    const nextCfg = getLedgerConfig(nextScope);
    setSelectedCatValue(
      txType === 'income' ? nextCfg.defaultIncomeCategory : nextCfg.defaultExpenseCategory
    );
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmt = Number(amount);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0 || parsedAmt > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setError(t.modal.errAmount);
      return;
    }

    const isCustom = selectedCatValue.startsWith('custom:');
    const customId = isCustom ? selectedCatValue.slice('custom:'.length) : undefined;
    const customObj = customId ? customCategories.find((c) => c.id === customId) : undefined;
    const baseCategory: ExpenseCategory = isCustom
      ? txType === 'income'
        ? 'other_income'
        : 'other'
      : (selectedCatValue as ExpenseCategory);

    const resolvedTitle = (
      title.trim() ||
      customObj?.name ||
      getScopedCategoryLabel(baseCategory, accountScope, lang, t.categories)
    ).slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);

    setSaving(true);
    try {
      await onAddRule({
        accountScope,
        type: txType,
        title: resolvedTitle,
        amount: parsedAmt,
        category: baseCategory,
        ...(customObj
          ? { customCategoryId: customObj.id, customCategoryName: customObj.name }
          : {}),
        paymentMethod,
        dayOfMonth,
        enabled: true,
        autoAdd,
      });
      setTitle('');
      setAmount('');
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
      aria-labelledby="recurring-manager-title"
    >
      <div
        className="liquid-modal rounded-[28px] w-full max-w-lg overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 pt-4 pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <Repeat className="w-5 h-5 text-[#3B50E8] dark:text-[#60A5FA]" aria-hidden="true" />
            <h2
              id="recurring-manager-title"
              className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7]"
            >
              {t.recurring.sectionTitle}
            </h2>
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

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 scroll-touch">
          {/* Add New Rule Form */}
          <form onSubmit={handleAddSubmit} className="liquid-subcard rounded-2xl p-4 space-y-3">
            <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
              {t.recurring.addTitle}
            </p>

            {accountMode === 'both' && (
              <div className="grid grid-cols-2 gap-2">
                {(['personal', 'business'] as AccountScope[]).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => handleScopeSwitch(sc)}
                    className={`py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                      accountScope === sc
                        ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white'
                        : 'bg-white/60 dark:bg-white/[0.05] text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    {sc === 'business' ? t.scope.business : t.scope.personal}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleTypeSwitch('expense')}
                className={`py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                  txType === 'expense'
                    ? 'bg-[#EF4444] text-white'
                    : 'bg-white/60 dark:bg-white/[0.05] text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {t.modal.typeExpense}
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('income')}
                className={`py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                  txType === 'income'
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-white/60 dark:bg-white/[0.05] text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {t.modal.typeIncome}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX_LEN}
                placeholder={t.ledger.colTitle}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/75 dark:bg-[#1F2430]/85 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none"
              />
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                required
                placeholder={t.modal.amountLabel}
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError(null);
                }}
                className="px-3 py-2 font-num text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/75 dark:bg-[#1F2430]/85 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={selectedCatValue}
                onChange={(e) => setSelectedCatValue(e.target.value)}
                aria-label={t.modal.categoryLabel}
                className="px-3 py-2 text-xs text-[#0F172A] dark:text-[#F5F5F7] bg-white/75 dark:bg-[#1F2430]/85 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none cursor-pointer"
              >
                {builtInCats.map((c) => (
                  <option key={c.key} value={c.key}>
                    {getScopedCategoryLabel(c.key, accountScope, lang, t.categories)}
                  </option>
                ))}
                {scopedCustomCats.map((cc) => (
                  <option key={cc.id} value={`custom:${cc.id}`}>
                    {cc.name}
                  </option>
                ))}
              </select>

              <PaymentMethodSelect
                id="recurring-method"
                value={paymentMethod}
                onChange={setPaymentMethod}
                isOpen={methodOpen}
                onOpenChange={setMethodOpen}
              />

              <select
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(Number(e.target.value))}
                aria-label={t.recurring.dayOfMonthLabel}
                className="px-3 py-2 text-xs font-num text-[#0F172A] dark:text-[#F5F5F7] bg-white/75 dark:bg-[#1F2430]/85 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none cursor-pointer"
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {t.recurring.dayOption(formatNum(d, lang))}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center justify-between gap-2 text-xs text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
              <span>{t.recurring.autoPostLabel}</span>
              <input
                type="checkbox"
                checked={autoAdd}
                onChange={(e) => setAutoAdd(e.target.checked)}
                className="w-4 h-4 accent-[#3B50E8] dark:accent-[#0A84FF] cursor-pointer"
              />
            </label>

            {error && (
              <p className="text-xs text-[#EF4444] dark:text-[#F87171]">{error}</p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#14171F] dark:bg-[#0A84FF] hover:opacity-90 disabled:opacity-60 rounded-full transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? t.modal.saving : t.recurring.saveBtn}</span>
            </button>
          </form>

          {/* Rules List */}
          <div className="space-y-2.5">
            {rules.length === 0 ? (
              <div className="py-4 text-center space-y-1">
                <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
                  {t.recurring.emptyTitle}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {t.recurring.emptyDesc}
                </p>
              </div>
            ) : (
              rules.map((rule) => {
                const isBusy = busyId === rule.id;
                const isIncome = rule.type === 'income';
                return (
                  <div
                    key={rule.id}
                    className={`liquid-subcard rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2.5 ${
                      !rule.enabled ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                          {localizeRecurringTitle(rule, lang, t, customCategories)}
                        </p>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                            rule.enabled
                              ? 'bg-[#DCFCE7] text-[#16A34A] dark:bg-[#16A34A]/20 dark:text-[#4ADE80]'
                              : 'bg-[#F1F5F9] text-[#64748B] dark:bg-white/[0.08] dark:text-[#94A3B8]'
                          }`}
                        >
                          {rule.enabled ? t.recurring.activeLabel : t.recurring.pausedLabel}
                        </span>
                      </div>
                      <p className="text-xs font-num text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                        <span
                          className={
                            isIncome
                              ? 'text-[#16A34A] dark:text-[#4ADE80] font-semibold'
                              : 'text-[#EF4444] dark:text-[#F87171] font-semibold'
                          }
                        >
                          {formatTaka(rule.amount, lang, true, rule.type)}
                        </span>
                        {' · '}
                        {t.paymentMethods[rule.paymentMethod]}
                        {' · '}
                        {t.recurring.dayOption(formatNum(rule.dayOfMonth, lang))}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        title={rule.enabled ? t.recurring.pauseBtn : t.recurring.resumeBtn}
                        aria-label={rule.enabled ? t.recurring.pauseBtn : t.recurring.resumeBtn}
                        onClick={async () => {
                          setBusyId(rule.id);
                          try {
                            await onUpdateRule(rule.id, { enabled: !rule.enabled });
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-full transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {rule.enabled ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 text-[#16A34A]" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={t.ledger.deleteBtn}
                        onClick={async () => {
                          setBusyId(rule.id);
                          try {
                            await onDeleteRule(rule.id);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="p-2 text-[#94A3B8] hover:text-[#EF4444] dark:hover:text-[#F87171] rounded-full transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
