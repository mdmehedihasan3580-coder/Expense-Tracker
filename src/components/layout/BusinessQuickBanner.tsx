import { ArrowRight, HandCoins } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { formatTaka } from '../../utils/format';
import { DebtOverviewMetrics } from '../../utils/ledgerMath';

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

  return (
    <div className="bg-white border border-black/[0.04] rounded-[24px] p-4 sm:p-5 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#EEF2FF] text-[#3B50E8] flex items-center justify-center shrink-0">
            <HandCoins className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#0F172A] truncate">
              {t.debts.sectionTitle}
            </h2>
            <p className="text-[11px] text-[#64748B] truncate">
              {t.debts.sectionSubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenDebts}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B50E8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{t.debts.manageBtn}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenDebts}
          className="text-left bg-[#F8FAFC] hover:bg-[#F1F5F9] rounded-2xl p-2.5 sm:p-3 transition-colors cursor-pointer"
        >
          <span className="block text-[10px] sm:text-[11px] font-medium text-[#64748B] truncate">
            {t.debts.kpiTotalBalance}
          </span>
          <span
            className={`font-num text-xs sm:text-sm font-bold block mt-0.5 truncate ${
              businessBalance >= 0 ? 'text-[#0F172A]' : 'text-[#EF4444]'
            }`}
          >
            {formatTaka(businessBalance, lang)}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenDebts}
          className="text-left bg-[#F8FAFC] hover:bg-[#F1F5F9] rounded-2xl p-2.5 sm:p-3 transition-colors cursor-pointer"
        >
          <span className="block text-[10px] sm:text-[11px] font-medium text-[#64748B] truncate">
            {t.debts.kpiReceivable}
          </span>
          <span className="font-num text-xs sm:text-sm font-bold text-[#16A34A] block mt-0.5 truncate">
            {formatTaka(debtMetrics.receivableDue, lang)}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenDebts}
          className="text-left bg-[#F8FAFC] hover:bg-[#F1F5F9] rounded-2xl p-2.5 sm:p-3 transition-colors cursor-pointer"
        >
          <span className="block text-[10px] sm:text-[11px] font-medium text-[#64748B] truncate">
            {t.debts.kpiProfit}
          </span>
          <span className="font-num text-xs sm:text-sm font-bold text-[#3B50E8] block mt-0.5 truncate">
            {formatTaka(debtMetrics.estimatedProfit, lang)}
          </span>
        </button>
      </div>
    </div>
  );
}
