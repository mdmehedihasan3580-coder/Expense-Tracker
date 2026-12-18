import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Eye, EyeOff, SlidersHorizontal, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { useTheme } from '../theme/theme';
import {
  BLUEPRINT_LIMITS,
  Expense,
  PAYMENT_METHODS,
  PaymentMethod,
  ViewScope,
} from '../types/expense';
import { formatTaka, MASKED_TAKA } from '../utils/format';
import { computeWalletBalances, roundMoney } from '../utils/ledgerMath';
import { PaymentMethodIcon } from './PaymentMethodSelect';

export interface WalletBalanceAdjustment {
  method: PaymentMethod;
  currentBalance: number;
  targetBalance: number;
}

export function WalletBalancesCard({
  expenses,
  viewScope = 'personal',
  onSelectMethod,
  onAdjustBalances,
}: {
  expenses: Expense[];
  viewScope?: ViewScope;
  onSelectMethod?: (method: PaymentMethod) => void;
  onAdjustBalances?: (updates: WalletBalanceAdjustment[]) => Promise<void>;
}) {
  const { lang, t } = useI18n();
  const { hideAmounts, toggleHideAmounts } = useTheme();
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [draftValues, setDraftValues] = useState<Record<PaymentMethod, string>>({
    cash: '0',
    bkash: '0',
    nagad: '0',
    card: '0',
    bank: '0',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { wallets, totalBalance } = useMemo(
    () => computeWalletBalances(expenses, viewScope),
    [expenses, viewScope]
  );

  const openAdjustModal = () => {
    const nextDraft = {} as Record<PaymentMethod, string>;
    for (const w of wallets) {
      nextDraft[w.method] = String(roundMoney(w.balance));
    }
    setDraftValues(nextDraft);
    setError(null);
    setAdjustOpen(true);
  };

  useEffect(() => {
    if (!adjustOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        setAdjustOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [adjustOpen, saving]);

  const parsedTargets = useMemo(() => {
    const result = new Map<PaymentMethod, { valid: boolean; value: number }>();
    for (const w of wallets) {
      const raw = (draftValues[w.method] ?? '').trim();
      if (raw === '') {
        result.set(w.method, { valid: true, value: 0 });
        continue;
      }
      const num = Number(raw);
      const untouchedNegative =
        w.balance < 0 && raw === String(roundMoney(w.balance));
      const isValid =
        Number.isFinite(num) &&
        num <= BLUEPRINT_LIMITS.MAX_AMOUNT &&
        (num >= 0 || untouchedNegative);
      result.set(w.method, {
        valid: isValid,
        value: isValid ? roundMoney(num) : roundMoney(w.balance),
      });
    }
    return result;
  }, [draftValues, wallets]);

  const previewTotalBalance = useMemo(() => {
    let sum = 0;
    for (const w of wallets) {
      sum += parsedTargets.get(w.method)?.value ?? w.balance;
    }
    return roundMoney(sum);
  }, [parsedTargets, wallets]);

  const handleSaveAdjustments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAdjustBalances) return;

    const updates: WalletBalanceAdjustment[] = [];
    for (const w of wallets) {
      const parsed = parsedTargets.get(w.method);
      if (!parsed || !parsed.valid) {
        setError(t.wallets.errInvalidBalance);
        return;
      }
      const diff = roundMoney(parsed.value - w.balance);
      if (Math.abs(diff) >= 0.01) {
        updates.push({
          method: w.method,
          currentBalance: roundMoney(w.balance),
          targetBalance: parsed.value,
        });
      }
    }

    if (updates.length === 0) {
      setAdjustOpen(false);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onAdjustBalances(updates);
      setAdjustOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.modal.errGeneric);
    } finally {
      setSaving(false);
    }
  };

  const scopeNotice =
    viewScope === 'business'
      ? t.wallets.scopeNoteBusiness
      : viewScope === 'both'
        ? t.wallets.scopeNoteBoth
        : t.wallets.scopeNotePersonal;

  return (
    <section className="liquid-card rounded-[22px] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
            {t.wallets.title}
          </h2>
          <button
            type="button"
            onClick={toggleHideAmounts}
            aria-pressed={hideAmounts}
            aria-label={
              hideAmounts
                ? t.balanceCard.showAmounts
                : t.balanceCard.hideAmounts
            }
            title={
              hideAmounts
                ? t.balanceCard.showAmounts
                : t.balanceCard.hideAmounts
            }
            className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.1] active:scale-95 transition-all cursor-pointer shrink-0"
          >
            {hideAmounts ? (
              <EyeOff className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {onAdjustBalances && (
            <button
              type="button"
              onClick={openAdjustModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] liquid-control hover:opacity-90 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.wallets.editBalancesBtn}</span>
            </button>
          )}

          <div className="text-right">
            <span className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              {t.wallets.totalLabel}
            </span>
            <span
              className={`font-num font-bold whitespace-nowrap ${
                hideAmounts ? 'text-sm sm:text-base tracking-tight' : 'text-base'
              } ${
                !hideAmounts && totalBalance < 0
                  ? 'text-[#EF4444] dark:text-[#F87171]'
                  : 'text-[#0F172A] dark:text-[#F5F5F7]'
              }`}
            >
              {hideAmounts ? MASKED_TAKA : formatTaka(totalBalance, lang)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {wallets.map((wallet) => {
          const isNegative = wallet.balance < 0;
          return (
            <button
              key={wallet.method}
              type="button"
              onClick={() => onSelectMethod?.(wallet.method)}
              className="group text-left liquid-subcard hover:opacity-95 rounded-2xl p-3.5 transition-all cursor-pointer space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PaymentMethodIcon method={wallet.method} size="md" />
                  <span className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] truncate">
                    {t.paymentMethods[wallet.method]}
                  </span>
                </div>
                {onSelectMethod && (
                  <ChevronRight
                    className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B] group-hover:text-[#0F172A] dark:group-hover:text-white shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                )}
              </div>

              <p
                className={`font-num font-bold tracking-tight whitespace-nowrap ${
                  hideAmounts ? 'text-[15px] sm:text-lg' : 'text-lg'
                } ${
                  !hideAmounts && isNegative
                    ? 'text-[#EF4444] dark:text-[#F87171]'
                    : 'text-[#0F172A] dark:text-[#F5F5F7]'
                }`}
              >
                {hideAmounts ? MASKED_TAKA : formatTaka(wallet.balance, lang)}
              </p>

              <div
                className={`flex items-center justify-between gap-1.5 pt-1 border-t border-black/[0.05] dark:border-white/[0.07] font-num ${
                  hideAmounts ? 'text-[10px] sm:text-[11px] tracking-tight' : 'text-[11px]'
                }`}
              >
                <span
                  className={`text-[#16A34A] dark:text-[#4ADE80] font-medium ${
                    hideAmounts ? 'whitespace-nowrap' : 'truncate'
                  }`}
                >
                  {t.wallets.inLabel}:{' '}
                  {hideAmounts ? MASKED_TAKA : `+${formatTaka(wallet.income, lang)}`}
                </span>
                <span
                  className={`text-[#EF4444] dark:text-[#F87171] font-medium ${
                    hideAmounts ? 'whitespace-nowrap' : 'truncate'
                  }`}
                >
                  {t.wallets.outLabel}:{' '}
                  {hideAmounts ? MASKED_TAKA : `-${formatTaka(wallet.expense, lang)}`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {adjustOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/25 dark:bg-black/60 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
            onClick={() => {
              if (!saving) setAdjustOpen(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-label={t.wallets.modalTitle}
          >
            <div
              className="liquid-modal rounded-[28px] w-full max-w-md overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                  {t.wallets.modalTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => !saving && setAdjustOpen(false)}
                  aria-label={t.modal.close}
                  className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleSaveAdjustments}
                className="flex-1 overflow-y-auto scroll-touch px-5 py-4 space-y-3"
              >
                {PAYMENT_METHODS.map((pm) => {
                  const wallet = wallets.find((w) => w.method === pm.key);
                  const currentVal = roundMoney(wallet?.balance ?? 0);
                  const parsed = parsedTargets.get(pm.key);
                  const targetVal = parsed?.valid ? parsed.value : currentVal;
                  const diff = roundMoney(targetVal - currentVal);

                  return (
                    <div
                      key={pm.key}
                      className="liquid-subcard rounded-2xl p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PaymentMethodIcon method={pm.key} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                            {t.paymentMethods[pm.key]}
                          </p>
                          <p className="text-[11px] font-num text-[#64748B] dark:text-[#94A3B8] truncate">
                            {t.wallets.currentPrefix}: {formatTaka(currentVal, lang)}
                            {Math.abs(diff) >= 0.01 && (
                              <span
                                className={`ml-1.5 font-semibold ${
                                  diff > 0
                                    ? 'text-[#16A34A] dark:text-[#4ADE80]'
                                    : 'text-[#EF4444] dark:text-[#F87171]'
                                }`}
                              >
                                ({diff > 0 ? '+' : ''}
                                {formatTaka(diff, lang)})
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="relative w-32 shrink-0">
                        <span
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] pointer-events-none"
                          aria-hidden="true"
                        >
                          ৳
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          value={draftValues[pm.key] ?? '0'}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftValues((prev) => ({ ...prev, [pm.key]: val }));
                            if (error) setError(null);
                          }}
                          aria-label={t.paymentMethods[pm.key]}
                          className={`w-full pl-7 pr-3 py-2 text-right font-num text-sm font-semibold text-[#0F172A] dark:text-white bg-white/75 dark:bg-[#131825]/80 rounded-xl border focus:outline-none transition-colors ${
                            parsed && !parsed.valid
                              ? 'border-[#EF4444]'
                              : 'border-black/[0.08] dark:border-white/[0.12] focus:border-[#3B50E8] dark:focus:border-[#60A5FA]'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}

                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] text-center pt-1">
                  {scopeNotice}
                </p>

                {error && (
                  <p className="text-xs font-medium text-[#EF4444] dark:text-[#F87171] text-center">
                    {error}
                  </p>
                )}

                <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {t.wallets.newTotalLabel}
                    </span>
                    <span className="font-num text-base font-bold text-[#0F172A] dark:text-white">
                      {formatTaka(previewTotalBalance, lang)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => !saving && setAdjustOpen(false)}
                      disabled={saving}
                      className="flex-1 py-2.5 px-4 text-sm font-medium text-[#475569] dark:text-[#CBD5E1] liquid-control rounded-full hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      {t.ledger.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#5B6CF9] to-[#3B50E8] hover:opacity-95 disabled:opacity-60 rounded-full shadow-[0_8px_20px_rgba(59,80,232,0.3)] transition-all cursor-pointer"
                    >
                      {saving ? t.wallets.savingBalancesBtn : t.wallets.saveBalancesBtn}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
