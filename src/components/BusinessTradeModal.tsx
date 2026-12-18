import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Gem,
  MoreHorizontal,
  Repeat,
  Ticket,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  BLUEPRINT_LIMITS,
  BusinessItemOption,
  BusinessPerson,
  BusinessTradeInput,
  BusinessTradeMode,
  DebtFundingMode,
  DebtRecord,
  PaymentMethod,
} from '../types/expense';
import { formatNum, formatTaka, getTodayDateString } from '../utils/format';
import { glassBadgeStyle } from '../utils/glassBadge';
import { PaymentMethodSelect } from './PaymentMethodSelect';

interface BusinessTradeModalProps {
  isOpen: boolean;
  mode: BusinessTradeMode;
  initialPersonName?: string;
  defaultWallet?: PaymentMethod;
  persons: BusinessPerson[];
  debts: DebtRecord[];
  onClose: () => void;
  onSubmit: (input: BusinessTradeInput) => Promise<void>;
}

type Step = 1 | 2 | 3;

export function BusinessTradeModal({
  isOpen,
  mode,
  initialPersonName = '',
  defaultWallet = 'cash',
  persons,
  debts,
  onClose,
  onSubmit,
}: BusinessTradeModalProps) {
  const { lang, t } = useI18n();
  const [step, setStep] = useState<Step>(1);
  const [amount, setAmount] = useState('');
  const [itemOption, setItemOption] = useState<BusinessItemOption>('unipin');
  const [customItemTitle, setCustomItemTitle] = useState('');
  const [fundingMode, setFundingMode] = useState<DebtFundingMode>('credit');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultWallet);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [personName, setPersonName] = useState('');
  const [costAmount, setCostAmount] = useState('');
  const [tradeDate, setTradeDate] = useState(getTodayDateString());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setAmount('');
    setItemOption('unipin');
    setCustomItemTitle('');
    setFundingMode('credit');
    setPaymentMethod(defaultWallet);
    setPickerOpen(false);
    setPersonName(initialPersonName);
    setCostAmount('');
    setTradeDate(getTodayDateString());
    setNote('');
    setError(null);
  }, [isOpen, mode, initialPersonName, defaultWallet]);

  useEffect(() => {
    if (!isOpen || pickerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, pickerOpen, saving, onClose]);

  const knownPersonNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of persons) {
      const clean = p.name.trim();
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    for (const d of debts) {
      const clean = d.personName.trim();
      const isCashPlaceholder =
        clean === 'নগদ ক্রয়' ||
        clean === 'নগদ বিক্রি' ||
        clean === 'Cash Purchase' ||
        clean === 'Cash Sale';
      if (clean && !isCashPlaceholder && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(map.values()).slice(0, 12);
  }, [persons, debts]);

  if (!isOpen) return null;

  const isBuy = mode === 'buy';
  const accentBg = isBuy ? 'bg-[#F43F5E]' : 'bg-[#10B981]';
  const accentBtn = isBuy
    ? 'bg-[#F43F5E] hover:bg-[#E11D48]'
    : 'bg-[#10B981] hover:bg-[#059669]';
  const modalTitle = isBuy ? t.businessTrade.buyTitle : t.businessTrade.sellTitle;

  const validateStep1 = (): boolean => {
    const parsed = Number(amount);
    if (
      !Number.isFinite(parsed) ||
      parsed <= 0 ||
      parsed > BLUEPRINT_LIMITS.MAX_AMOUNT
    ) {
      setError(t.modal.errAmount);
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    if (itemOption === 'other' && !customItemTitle.trim()) {
      setError(t.businessTrade.errCustomItem);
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
      if (!validateStep2()) return;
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
    if (!validateStep2()) {
      setStep(2);
      return;
    }

    if (fundingMode === 'credit' && !personName.trim()) {
      setError(t.businessTrade.errCreditPerson);
      return;
    }

    if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(tradeDate)) {
      setError(t.modal.errDate);
      return;
    }

    const parsedAmount = Number(amount);
    const parsedCost =
      !isBuy && costAmount.trim() !== '' ? Number(costAmount) : undefined;

    if (
      parsedCost !== undefined &&
      (!Number.isFinite(parsedCost) ||
        parsedCost < 0 ||
        parsedCost > BLUEPRINT_LIMITS.MAX_AMOUNT)
    ) {
      setError(t.modal.errAmount);
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        mode,
        amount: parsedAmount,
        itemOption,
        ...(itemOption === 'other'
          ? { customItemTitle: customItemTitle.trim() }
          : {}),
        fundingMode,
        paymentMethod,
        personName: personName.trim(),
        ...(parsedCost !== undefined ? { costAmount: parsedCost } : {}),
        tradeDate,
        note: note.trim(),
      });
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

  const parsedPreviewAmount = Number(amount);
  const selectedItemLabel =
    itemOption === 'unipin'
      ? t.businessTrade.unipinLabel
      : itemOption === 'diamond'
        ? t.businessTrade.diamondLabel
        : itemOption === 'subscription'
          ? t.businessTrade.subscriptionLabel
          : customItemTitle.trim() || t.businessTrade.otherLabel;

  const profitPreview =
    !isBuy &&
    costAmount.trim() !== '' &&
    Number.isFinite(parsedPreviewAmount) &&
    Number.isFinite(Number(costAmount))
      ? Math.round((parsedPreviewAmount - Number(costAmount)) * 100) / 100
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/20 dark:bg-black/55 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="business-trade-modal-title"
    >
      <div
        className="liquid-modal rounded-[28px] w-full max-w-lg overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 pt-4 pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="business-trade-modal-title"
                className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7]"
              >
                {modalTitle}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 font-num">
                {t.modal.stepIndicator(
                  formatNum(step, lang),
                  formatNum(3, lang)
                )}
                {' · '}
                {t.scope.business}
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
          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 scroll-touch">
            {step === 1 && (
              <div>
                <label
                  htmlFor="trade-amount"
                  className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-2"
                >
                  {t.modal.amountLabel}
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-num text-2xl font-semibold text-[#94A3B8] dark:text-[#64748B]">
                    ৳
                  </span>
                  <input
                    id="trade-amount"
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
                    className="w-full pl-11 pr-4 py-4 font-num text-3xl font-bold text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF] focus:ring-2 focus:ring-[#3B50E8]/15 dark:focus:ring-[#0A84FF]/20"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <>
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 liquid-subcard rounded-2xl text-xs">
                  <span className="font-medium text-[#64748B] dark:text-[#94A3B8]">
                    {t.scope.business} ·{' '}
                    {isBuy ? t.debts.buyBtn : t.debts.sellBtn}
                  </span>
                  <span
                    className={`font-num font-bold text-sm ${
                      isBuy
                        ? 'text-[#EF4444] dark:text-[#F87171]'
                        : 'text-[#16A34A] dark:text-[#4ADE80]'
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

                <div>
                  <span className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-2.5">
                    {isBuy
                      ? t.businessTrade.whatBoughtLabel
                      : t.businessTrade.whatSoldLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setItemOption('unipin');
                        setError(null);
                      }}
                      className={`flex flex-col items-start gap-2 p-3.5 sm:p-4 rounded-2xl text-left transition-all cursor-pointer ${
                        itemOption === 'unipin'
                          ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white shadow-sm'
                          : 'liquid-subcard text-[#1E293B] dark:text-[#F5F5F7] hover:brightness-105'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full liquid-icon-badge ${
                          itemOption === 'unipin' ? 'liquid-icon-badge-on-accent' : ''
                        } flex items-center justify-center`}
                        style={
                          itemOption === 'unipin'
                            ? undefined
                            : glassBadgeStyle('#3B50E8', '#E0E7FF')
                        }
                        aria-hidden="true"
                      >
                        <Ticket className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.9} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">
                          {t.businessTrade.unipinLabel}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            itemOption === 'unipin'
                              ? 'text-white/75'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {t.businessTrade.unipinDesc}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setItemOption('diamond');
                        setError(null);
                      }}
                      className={`flex flex-col items-start gap-2 p-3.5 sm:p-4 rounded-2xl text-left transition-all cursor-pointer ${
                        itemOption === 'diamond'
                          ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white shadow-sm'
                          : 'liquid-subcard text-[#1E293B] dark:text-[#F5F5F7] hover:brightness-105'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full liquid-icon-badge ${
                          itemOption === 'diamond' ? 'liquid-icon-badge-on-accent' : ''
                        } flex items-center justify-center`}
                        style={
                          itemOption === 'diamond'
                            ? undefined
                            : glassBadgeStyle('#0891B2', '#CFFAFE')
                        }
                        aria-hidden="true"
                      >
                        <Gem className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.9} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">
                          {t.businessTrade.diamondLabel}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            itemOption === 'diamond'
                              ? 'text-white/75'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {t.businessTrade.diamondDesc}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setItemOption('subscription');
                        setError(null);
                      }}
                      className={`flex flex-col items-start gap-2 p-3.5 sm:p-4 rounded-2xl text-left transition-all cursor-pointer ${
                        itemOption === 'subscription'
                          ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white shadow-sm'
                          : 'liquid-subcard text-[#1E293B] dark:text-[#F5F5F7] hover:brightness-105'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full liquid-icon-badge ${
                          itemOption === 'subscription' ? 'liquid-icon-badge-on-accent' : ''
                        } flex items-center justify-center`}
                        style={
                          itemOption === 'subscription'
                            ? undefined
                            : glassBadgeStyle('#7C3AED', '#EDE9FE')
                        }
                        aria-hidden="true"
                      >
                        <Repeat className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.9} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">
                          {t.businessTrade.subscriptionLabel}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            itemOption === 'subscription'
                              ? 'text-white/75'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {t.businessTrade.subscriptionDesc}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setItemOption('other');
                        setError(null);
                      }}
                      className={`flex flex-col items-start gap-2 p-3.5 sm:p-4 rounded-2xl text-left transition-all cursor-pointer ${
                        itemOption === 'other'
                          ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white shadow-sm'
                          : 'liquid-subcard text-[#1E293B] dark:text-[#F5F5F7] hover:brightness-105'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full liquid-icon-badge ${
                          itemOption === 'other' ? 'liquid-icon-badge-on-accent' : ''
                        } flex items-center justify-center`}
                        style={
                          itemOption === 'other'
                            ? undefined
                            : glassBadgeStyle('#475569', '#E2E8F0')
                        }
                        aria-hidden="true"
                      >
                        <MoreHorizontal className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.9} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">
                          {t.businessTrade.otherLabel}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            itemOption === 'other'
                              ? 'text-white/75'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {t.businessTrade.otherDesc}
                        </p>
                      </div>
                    </button>
                  </div>

                  {itemOption === 'other' && (
                    <div className="mt-3">
                      <input
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.TITLE_MAX_LEN}
                        placeholder={t.businessTrade.customItemPlaceholder}
                        value={customItemTitle}
                        onChange={(e) => {
                          setCustomItemTitle(e.target.value);
                          if (error) setError(null);
                        }}
                        autoFocus
                        className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 liquid-subcard rounded-2xl text-xs">
                  <span className="font-medium text-[#334155] dark:text-[#CBD5E1] truncate">
                    {isBuy ? t.debts.buyBtn : t.debts.sellBtn} · {selectedItemLabel}
                  </span>
                  <span
                    className={`font-num font-bold text-sm shrink-0 ${
                      isBuy
                        ? 'text-[#EF4444] dark:text-[#F87171]'
                        : 'text-[#16A34A] dark:text-[#4ADE80]'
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

                {/* Credit vs Cash/Wallet */}
                <div>
                  <span className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                    {t.businessTrade.paymentTypeLabel}
                  </span>
                  <div className="grid grid-cols-2 p-1 liquid-subcard rounded-full">
                    <button
                      type="button"
                      onClick={() => {
                        setFundingMode('credit');
                        setError(null);
                      }}
                      className={`py-2 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                        fundingMode === 'credit'
                          ? 'bg-[#14171F] dark:bg-[#2C313F] text-white shadow-xs'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                      }`}
                    >
                      {t.businessTrade.modeCredit}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFundingMode('wallet');
                        setError(null);
                      }}
                      className={`py-2 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                        fundingMode === 'wallet'
                          ? 'bg-[#3B50E8] dark:bg-[#0A84FF] text-white shadow-xs'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                      }`}
                    >
                      {t.businessTrade.modeWallet}
                    </button>
                  </div>
                </div>

                {/* Person / Client selector */}
                <div>
                  <label
                    htmlFor="trade-person"
                    className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
                  >
                    {t.businessTrade.personSelectLabel}
                  </label>
                  <p className="text-[11px] text-[#94A3B8] dark:text-[#64748B] mb-1.5">
                    {fundingMode === 'credit'
                      ? t.businessTrade.personRequiredHint
                      : t.businessTrade.personOptionalHint}
                  </p>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="trade-person"
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN}
                      required={fundingMode === 'credit'}
                      placeholder={t.debts.personPlaceholder}
                      value={personName}
                      onChange={(e) => {
                        setPersonName(e.target.value);
                        if (error) setError(null);
                      }}
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                    />
                  </div>

                  {knownPersonNames.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {knownPersonNames.map((name) => {
                        const selected =
                          personName.trim().toLowerCase() === name.toLowerCase();
                        return (
                          <button
                            key={name}
                            type="button"
                            onClick={() => {
                              setPersonName(name);
                              if (error) setError(null);
                            }}
                            className={`px-3 py-1 text-xs font-medium rounded-full transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white'
                                : 'liquid-subcard text-[#334155] dark:text-[#CBD5E1] hover:brightness-105'
                            }`}
                          >
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Wallet Method (when Cash / Wallet selected) */}
                {fundingMode === 'wallet' && (
                  <div>
                    <label
                      htmlFor="trade-method"
                      className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                    >
                      {t.modal.methodLabel}
                    </label>
                    <PaymentMethodSelect
                      id="trade-method"
                      value={paymentMethod}
                      onChange={setPaymentMethod}
                      isOpen={pickerOpen}
                      onOpenChange={setPickerOpen}
                    />
                  </div>
                )}

                {/* Buy Cost for Profit (only when Selling) */}
                {!isBuy && (
                  <div className="liquid-subcard rounded-2xl p-3.5 space-y-2">
                    <label
                      htmlFor="trade-cost"
                      className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]"
                    >
                      {t.businessTrade.buyCostOptionalLabel}
                    </label>
                    <input
                      id="trade-cost"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                      placeholder={t.businessTrade.buyCostPlaceholder}
                      value={costAmount}
                      onChange={(e) => setCostAmount(e.target.value)}
                      className="w-full px-3 py-2 font-num text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/75 dark:bg-[#161922]/80 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                    />
                    {profitPreview !== null && (
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-black/[0.05] dark:border-white/[0.07]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#475569] dark:text-[#CBD5E1]">
                          <TrendingUp className="w-3.5 h-3.5 text-[#3B50E8] dark:text-[#60A5FA]" />
                          {t.debts.profitLabel}
                        </span>
                        <span
                          className={`font-num font-bold ${
                            profitPreview >= 0
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : 'text-[#EF4444] dark:text-[#F87171]'
                          }`}
                        >
                          {profitPreview >= 0 ? '+' : ''}
                          {formatTaka(profitPreview, lang)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Date & Optional Note */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="trade-date"
                      className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                    >
                      {t.modal.dateLabel}
                    </label>
                    <input
                      id="trade-date"
                      type="date"
                      required
                      value={tradeDate}
                      onChange={(e) => setTradeDate(e.target.value)}
                      className="w-full px-3 py-2.5 font-num text-xs text-[#0F172A] dark:text-[#F5F5F7] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="trade-note"
                      className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                    >
                      {t.modal.noteLabel}
                    </label>
                    <input
                      id="trade-note"
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.NOTE_MAX_LEN}
                      placeholder={t.modal.notePlaceholder}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
                    />
                  </div>
                </div>
              </>
            )}

            {error && (
              <p className="text-sm text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3.5 py-2">
                {error}
              </p>
            )}
          </div>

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
                key="trade-next-btn"
                type="button"
                onClick={handleNext}
                className={`inline-flex items-center gap-1.5 px-6 py-2 text-sm font-medium text-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${accentBtn}`}
              >
                <span>{t.modal.nextBtn}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                key="trade-save-btn"
                type="button"
                onClick={() => void performSave()}
                disabled={saving}
                className={`px-6 py-2 text-sm font-medium text-white disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${accentBtn}`}
              >
                {saving
                  ? t.modal.saving
                  : isBuy
                    ? t.businessTrade.saveBuyBtn
                    : t.businessTrade.saveSellBtn}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
