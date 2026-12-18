import { ArrowRight, HandCoins } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useTheme } from '../../theme/theme';
import { formatTaka, MASKED_TAKA } from '../../utils/format';
import { DebtOverviewMetrics } from '../../utils/ledgerMath';
import { glassBadgeStyle } from '../../utils/glassBadge';

interface BusinessQuickBannerProps {
  businessBalance: number;
  debtMetrics: DebtOverviewMetrics;
  onOpenDebts: () => void;
}

export function BusinessQuickBanner({
  businessBalance,
  debtMetrics,
  onOpenDebts,
}: BusinessQuickBannerProps) {
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();

  return (
    <div className="liquid-card rounded-[24px] p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
            style={glassBadgeStyle('#3B50E8', '#E0E7FF')}
            aria-hidden="true"
          >
            <HandCoins className="w-4 h-4" strokeWidth={1.9} />
          </div>
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
            {t.debts.sectionTitle}
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenDebts}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B50E8] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{t.debts.manageBtn}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenDebts}
          className="text-left liquid-subcard hover:opacity-90 rounded-2xl p-2.5 sm:p-3 transition-all cursor-pointer"
        >
          <span className="block text-[10px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
            {t.debts.kpiTotalBalance}
          </span>
          <span
            className={`font-num font-bold block mt-0.5 ${
              hideAmounts
                ? 'text-[10.5px] min-[390px]:text-[11px] sm:text-sm tracking-tight whitespace-nowrap'
                : 'text-xs sm:text-sm truncate'
            } ${
              businessBalance >= 0
                ? 'text-[#0F172A] dark:text-[#F5F5F7]'
                : 'text-[#EF4444] dark:text-[#F87171]'
            }`}
          >
            {hideAmounts ? MASKED_TAKA : formatTaka(businessBalance, lang)}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenDebts}
          className="text-left liquid-subcard hover:opacity-90 rounded-2xl p-2.5 sm:p-3 transition-all cursor-pointer"
        >
          <span className="block text-[10px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
            {t.debts.kpiReceivable}
          </span>
          <span
            className={`font-num font-bold text-[#16A34A] dark:text-[#4ADE80] block mt-0.5 ${
              hideAmounts
                ? 'text-[10.5px] min-[390px]:text-[11px] sm:text-sm tracking-tight whitespace-nowrap'
                : 'text-xs sm:text-sm truncate'
            }`}
          >
            {hideAmounts
              ? MASKED_TAKA
              : formatTaka(debtMetrics.receivableDue, lang)}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenDebts}
          className="text-left liquid-subcard hover:opacity-90 rounded-2xl p-2.5 sm:p-3 transition-all cursor-pointer"
        >
          <span className="block text-[10px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
            {t.debts.kpiProfit}
          </span>
          <span
            className={`font-num font-bold text-[#3B50E8] dark:text-[#60A5FA] block mt-0.5 ${
              hideAmounts
                ? 'text-[10.5px] min-[390px]:text-[11px] sm:text-sm tracking-tight whitespace-nowrap'
                : 'text-xs sm:text-sm truncate'
            }`}
          >
            {hideAmounts
              ? MASKED_TAKA
              : formatTaka(debtMetrics.estimatedProfit, lang)}
          </span>
        </button>
      </div>
    </div>
  );
}
