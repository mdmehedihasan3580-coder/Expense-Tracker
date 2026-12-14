import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { Expense, PaymentMethod, ViewScope } from '../types/expense';
import { formatTaka } from '../utils/format';
import { computeWalletBalances } from '../utils/ledgerMath';
import { PaymentMethodIcon } from './PaymentMethodSelect';

export function WalletBalancesCard({
  expenses,
  viewScope = 'personal',
  onSelectMethod,
}: {
  expenses: Expense[];
  viewScope?: ViewScope;
  onSelectMethod?: (method: PaymentMethod) => void;
}) {
  const { lang, t } = useI18n();

  const { wallets, totalBalance } = useMemo(
    () => computeWalletBalances(expenses, viewScope),
    [expenses, viewScope]
  );

  return (
    <section className="bg-white border border-black/[0.04] rounded-[22px] p-5 sm:p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">
            {t.wallets.title}
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">{t.wallets.subtitle}</p>
        </div>

        <div className="text-right">
          <span className="block text-[11px] font-medium text-[#64748B]">
            {t.wallets.totalLabel}
          </span>
          <span
            className={`font-num text-base font-bold ${
              totalBalance < 0 ? 'text-[#EF4444]' : 'text-[#0F172A]'
            }`}
          >
            {formatTaka(totalBalance, lang)}
          </span>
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
              className="group text-left bg-[#F8FAFC] hover:bg-white border border-black/[0.05] hover:border-black/[0.12] rounded-2xl p-3.5 transition-all cursor-pointer space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PaymentMethodIcon method={wallet.method} size="md" />
                  <span className="text-xs font-semibold text-[#334155] truncate">
                    {t.paymentMethods[wallet.method]}
                  </span>
                </div>
                {onSelectMethod && (
                  <ChevronRight
                    className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0F172A] shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                )}
              </div>

              <p
                className={`font-num text-lg font-bold tracking-tight ${
                  isNegative ? 'text-[#EF4444]' : 'text-[#0F172A]'
                }`}
              >
                {formatTaka(wallet.balance, lang)}
              </p>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/[0.05] text-[11px] font-num">
                <span className="text-[#16A34A] font-medium truncate">
                  {t.wallets.inLabel}: +{formatTaka(wallet.income, lang)}
                </span>
                <span className="text-[#EF4444] font-medium truncate">
                  {t.wallets.outLabel}: -{formatTaka(wallet.expense, lang)}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
