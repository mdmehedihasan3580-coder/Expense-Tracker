import { useId } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { HeroMetricMode, useTheme } from '../theme/theme';
import {
  formatNum,
  formatTaka,
  formatTakaNumber,
  MASKED_NUMBER,
  MASKED_TAKA,
} from '../utils/format';
import { roundMoney } from '../utils/ledgerMath';
import { glassBadgeStyle } from '../utils/glassBadge';
import { WalletIllustration } from './WalletIllustration';

interface BalanceSectionProps {
  availableBalance: number;
  weeklyDelta: number;
  totalIncome: number;
  totalExpense: number;
  incomeSparkline: number[];
  expenseSparkline: number[];
}

function MiniSparkline({
  points,
  color,
  gradientId,
  className = 'w-16 h-8',
}: {
  points: number[];
  color: string;
  gradientId: string;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const resolvedGradId = `${gradientId}-${uid}`;
  const safePoints = points.length >= 2 ? points : [0, 0, 0, 0, 0];
  const max = Math.max(...safePoints, 1);
  const w = 68;
  const h = 30;

  const coords = safePoints.map((val, idx) => {
    const x = (idx / (safePoints.length - 1)) * w;
    const y = h - 4 - (val / max) * (h - 10);
    return { x, y };
  });

  const linePath = coords.reduce((acc, pt, i) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = coords[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={`${className} shrink-0 overflow-visible`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={resolvedGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${resolvedGradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeroBalanceCard({
  availableBalance,
  weeklyDelta,
  heroMetric = 'balance',
  monthlyBudget = 0,
  monthExpenseTotal = 0,
  onOpenSettings,
}: {
  availableBalance: number;
  weeklyDelta: number;
  heroMetric?: HeroMetricMode;
  monthlyBudget?: number;
  monthExpenseTotal?: number;
  onOpenSettings?: () => void;
}) {
  const { lang, t } = useI18n();
  const { hideAmounts, toggleHideAmounts } = useTheme();

  const isBudgetMode = heroMetric === 'budget';
  const hasBudget = monthlyBudget > 0;
  const remainingBudget = roundMoney(monthlyBudget - monthExpenseTotal);
  const budgetLeftPct = hasBudget
    ? Math.max(0, Math.round((remainingBudget / monthlyBudget) * 100))
    : 0;

  const primaryAmount = isBudgetMode
    ? hasBudget
      ? remainingBudget
      : 0
    : availableBalance;
  const isNegative = primaryAmount < 0;
  const indicatorPositive = isBudgetMode
    ? remainingBudget >= 0
    : weeklyDelta >= 0;

  const headingLabel = isBudgetMode
    ? hasBudget && isNegative
      ? t.balanceCard.overBudget
      : t.balanceCard.remainingBudget
    : t.balanceCard.availableBalance;

  return (
    <div className="h-full overflow-hidden rounded-[26px] liquid-card-hero p-5 sm:p-6 xl:p-7 flex flex-col justify-center">
      {/* Soft ambient curved overlay shapes */}
      <div
        className="pointer-events-none absolute -right-12 -top-14 w-56 h-56 rounded-full bg-white/30 dark:bg-white/[0.05]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-24 -bottom-24 w-48 h-48 rounded-full bg-white/20 dark:bg-[#3B82F6]/10"
        aria-hidden="true"
      />

      <div className="relative flex items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-2.5 sm:space-y-3 min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="text-xs sm:text-sm font-medium text-[#334155] dark:text-[#94A3B8]">
              {headingLabel}
            </p>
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
              className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.1] active:scale-95 transition-all cursor-pointer shrink-0"
            >
              {hideAmounts ? (
                <EyeOff className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          </div>
          <div className="flex items-baseline gap-1.5 font-num tracking-tight">
            <span
              className={`font-medium text-[#1E293B] dark:text-[#CBD5E1] ${
                hideAmounts
                  ? 'text-lg min-[390px]:text-xl md:text-xl lg:text-2xl xl:text-[26px]'
                  : 'text-xl min-[390px]:text-2xl md:text-2xl lg:text-[26px] xl:text-3xl'
              }`}
            >
              {hideAmounts ? '৳' : isNegative ? '-৳' : '৳'}
            </span>
            <span
              className={`font-bold text-[#0F172A] dark:text-white leading-none whitespace-nowrap ${
                hideAmounts
                  ? 'text-[22px] min-[390px]:text-[25px] md:text-[26px] lg:text-[30px] xl:text-[36px] tracking-tight'
                  : 'text-[26px] min-[390px]:text-[30px] md:text-[30px] lg:text-[34px] xl:text-[42px]'
              }`}
            >
              {hideAmounts
                ? MASKED_NUMBER
                : formatTakaNumber(Math.abs(primaryAmount))}
            </span>
          </div>

          {isBudgetMode ? (
            hasBudget ? (
              <div className="flex items-center gap-2 pt-0.5 text-xs sm:text-sm font-medium min-w-0">
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                    indicatorPositive
                      ? 'bg-[#22C55E] text-white'
                      : 'bg-[#EF4444] text-white'
                  }`}
                  aria-hidden="true"
                >
                  {indicatorPositive ? (
                    <ArrowUp className="w-3 h-3" strokeWidth={2.5} />
                  ) : (
                    <ArrowDown className="w-3 h-3" strokeWidth={2.5} />
                  )}
                </span>
                <span
                  className={`font-num font-semibold text-[#0F172A] dark:text-[#E2E8F0] whitespace-nowrap ${
                    hideAmounts ? 'text-[11px] sm:text-xs tracking-tight' : ''
                  }`}
                >
                  {t.balanceCard.budgetLimitPrefix}{' '}
                  {hideAmounts ? MASKED_TAKA : formatTaka(monthlyBudget, lang)}
                </span>
                <span className="text-[#475569] dark:text-[#94A3B8] truncate font-num">
                  ·{' '}
                  {indicatorPositive
                    ? t.balanceCard.percentLeftSuffix(
                        formatNum(budgetLeftPct, lang)
                      )
                    : t.balanceCard.overBudget}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-xs sm:text-sm font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline pt-0.5 cursor-pointer text-left"
              >
                {t.balanceCard.budgetNotSetHint}
              </button>
            )
          ) : (
            <div className="flex items-center gap-2 pt-0.5 text-xs sm:text-sm font-medium min-w-0">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                  indicatorPositive
                    ? 'bg-[#22C55E] text-white'
                    : 'bg-[#EF4444] text-white'
                }`}
                aria-hidden="true"
              >
                {indicatorPositive ? (
                  <ArrowUp className="w-3 h-3" strokeWidth={2.5} />
                ) : (
                  <ArrowDown className="w-3 h-3" strokeWidth={2.5} />
                )}
              </span>
              <span
                className={`font-num font-semibold whitespace-nowrap ${
                  hideAmounts ? 'text-[11px] sm:text-xs tracking-tight' : ''
                } ${
                  indicatorPositive
                    ? 'text-[#16A34A] dark:text-[#4ADE80]'
                    : 'text-[#DC2626] dark:text-[#F87171]'
                }`}
              >
                {hideAmounts
                  ? MASKED_TAKA
                  : `${indicatorPositive ? '+' : '-'}${formatTaka(Math.abs(weeklyDelta), lang)}`}
              </span>
              <span className="text-[#475569] dark:text-[#94A3B8] truncate">
                {t.balanceCard.thisWeekSuffix}
              </span>
            </div>
          )}
        </div>

        <WalletIllustration className="w-24 min-[390px]:w-28 md:w-28 lg:w-28 xl:w-36 h-auto shrink-0 -mr-1 sm:-mr-2" />
      </div>
    </div>
  );
}

export function IncomeExpenseCards({
  totalIncome,
  totalExpense,
  incomeSparkline,
  expenseSparkline,
  compactMobile = false,
}: Pick<
  BalanceSectionProps,
  'totalIncome' | 'totalExpense' | 'incomeSparkline' | 'expenseSparkline'
> & { compactMobile?: boolean }) {
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();

  if (compactMobile) {
    return (
      <div className="grid grid-cols-2 gap-3">
        {/* Mobile Total Income */}
        <div className="liquid-card rounded-[20px] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div
              className="w-9 h-9 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
              style={glassBadgeStyle('#16A34A', '#DCFCE7')}
              aria-hidden="true"
            >
              <ArrowDown className="w-4 h-4" strokeWidth={2} />
            </div>
            <MiniSparkline
              points={incomeSparkline}
              color="#22C55E"
              gradientId="incomeSparkMob"
              className="w-12 h-5"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.balanceCard.totalIncome}
            </p>
            <p
              className={`font-num font-bold text-[#0F172A] dark:text-[#F5F5F7] leading-tight whitespace-nowrap mt-0.5 ${
                hideAmounts
                  ? 'text-[13px] min-[390px]:text-[15px] tracking-tight'
                  : 'text-[15px] min-[390px]:text-base'
              }`}
            >
              {hideAmounts ? MASKED_TAKA : formatTaka(totalIncome, lang)}
            </p>
          </div>
        </div>

        {/* Mobile Total Expense */}
        <div className="liquid-card rounded-[20px] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div
              className="w-9 h-9 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
              style={glassBadgeStyle('#EF4444', '#FEE2E2')}
              aria-hidden="true"
            >
              <ArrowUp className="w-4 h-4" strokeWidth={2} />
            </div>
            <MiniSparkline
              points={expenseSparkline}
              color="#EF4444"
              gradientId="expenseSparkMob"
              className="w-12 h-5"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.balanceCard.totalExpense}
            </p>
            <p
              className={`font-num font-bold text-[#0F172A] dark:text-[#F5F5F7] leading-tight whitespace-nowrap mt-0.5 ${
                hideAmounts
                  ? 'text-[13px] min-[390px]:text-[15px] tracking-tight'
                  : 'text-[15px] min-[390px]:text-base'
              }`}
            >
              {hideAmounts ? MASKED_TAKA : formatTaka(totalExpense, lang)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col justify-between gap-3.5">
      {/* Total Income */}
      <div className="flex-1 liquid-card rounded-[22px] px-4 py-3.5 xl:px-5 xl:py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
            style={glassBadgeStyle('#16A34A', '#DCFCE7')}
            aria-hidden="true"
          >
            <ArrowDown className="w-[19px] h-[19px]" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.balanceCard.totalIncome}
            </p>
            <p
              className={`font-num font-bold text-[#0F172A] dark:text-[#F5F5F7] leading-tight whitespace-nowrap mt-0.5 ${
                hideAmounts
                  ? 'text-sm lg:text-base xl:text-lg tracking-tight'
                  : 'text-base lg:text-lg xl:text-xl'
              }`}
            >
              {hideAmounts ? MASKED_TAKA : formatTaka(totalIncome, lang)}
            </p>
          </div>
        </div>

        <MiniSparkline
          points={incomeSparkline}
          color="#22C55E"
          gradientId="incomeSparkGrad"
          className="w-12 lg:w-14 xl:w-16 h-7 xl:h-8"
        />
      </div>

      {/* Total Expense */}
      <div className="flex-1 liquid-card rounded-[22px] px-4 py-3.5 xl:px-5 xl:py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
            style={glassBadgeStyle('#EF4444', '#FEE2E2')}
            aria-hidden="true"
          >
            <ArrowUp className="w-[19px] h-[19px]" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.balanceCard.totalExpense}
            </p>
            <p
              className={`font-num font-bold text-[#0F172A] dark:text-[#F5F5F7] leading-tight whitespace-nowrap mt-0.5 ${
                hideAmounts
                  ? 'text-sm lg:text-base xl:text-lg tracking-tight'
                  : 'text-base lg:text-lg xl:text-xl'
              }`}
            >
              {hideAmounts ? MASKED_TAKA : formatTaka(totalExpense, lang)}
            </p>
          </div>
        </div>

        <MiniSparkline
          points={expenseSparkline}
          color="#EF4444"
          gradientId="expenseSparkGrad"
          className="w-12 lg:w-14 xl:w-16 h-7 xl:h-8"
        />
      </div>
    </div>
  );
}
