import { ArrowRight, Handshake, Plus } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { useTheme } from '../theme/theme';
import { formatTaka, MASKED_TAKA } from '../utils/format';
import { glassBadgeStyle } from '../utils/glassBadge';
import { DebtOverviewMetrics } from '../utils/ledgerMath';

interface PersonalDebtSummaryCardProps {
  metrics: DebtOverviewMetrics;
  onAddNew: () => void;
  onManage: () => void;
}

export function PersonalDebtSummaryCard({
  metrics,
  onAddNew,
  onManage,
}: PersonalDebtSummaryCardProps) {
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();

  return (
    <div className="liquid-card rounded-[22px] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
            style={glassBadgeStyle('#F59E0B', '#FEF3C7')}
            aria-hidden="true"
          >
            <Handshake className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
            {t.personalDebts.sectionTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F5F5F7] liquid-control hover:opacity-90 rounded-full transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.personalDebts.addBtn}</span>
          </button>
          <button
            type="button"
            onClick={onManage}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-[#0F172A] bg-[#14171F] dark:bg-[#F8FAFC] hover:opacity-90 rounded-full transition-all whitespace-nowrap cursor-pointer"
          >
            <span>{t.personalDebts.manageBtn}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-1">
        <div className="liquid-subcard rounded-2xl p-2.5 sm:p-3">
          <p className="text-[10.5px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
            {t.personalDebts.receivableLabel}
          </p>
          <p
            className={`font-num font-bold text-[#16A34A] dark:text-[#4ADE80] mt-0.5 ${
              hideAmounts
                ? 'text-[10.5px] min-[390px]:text-xs sm:text-sm tracking-tight whitespace-nowrap'
                : 'text-sm sm:text-base truncate'
            }`}
          >
            {hideAmounts
              ? MASKED_TAKA
              : formatTaka(metrics.receivableDue, lang)}
          </p>
        </div>

        <div className="liquid-subcard rounded-2xl p-2.5 sm:p-3">
          <p className="text-[10.5px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
            {t.personalDebts.payableLabel}
          </p>
          <p
            className={`font-num font-bold text-[#EF4444] dark:text-[#F87171] mt-0.5 ${
              hideAmounts
                ? 'text-[10.5px] min-[390px]:text-xs sm:text-sm tracking-tight whitespace-nowrap'
                : 'text-sm sm:text-base truncate'
            }`}
          >
            {hideAmounts ? MASKED_TAKA : formatTaka(metrics.payableDue, lang)}
          </p>
        </div>

        <div className="liquid-subcard rounded-2xl p-2.5 sm:p-3">
          <p className="text-[10.5px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
            {t.personalDebts.netLabel}
          </p>
          <p
            className={`font-num font-bold mt-0.5 ${
              hideAmounts
                ? 'text-[10.5px] min-[390px]:text-xs sm:text-sm tracking-tight whitespace-nowrap'
                : 'text-sm sm:text-base truncate'
            } ${
              metrics.netDebtPosition >= 0
                ? 'text-[#3B50E8] dark:text-[#60A5FA]'
                : 'text-[#EF4444] dark:text-[#F87171]'
            }`}
          >
            {hideAmounts
              ? MASKED_TAKA
              : `${metrics.netDebtPosition > 0 ? '+' : ''}${formatTaka(metrics.netDebtPosition, lang)}`}
          </p>
        </div>
      </div>
    </div>
  );
}
