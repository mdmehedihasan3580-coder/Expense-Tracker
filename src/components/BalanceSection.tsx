import { useId } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { formatTaka, formatTakaNumber } from '../utils/format';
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
}: {
  availableBalance: number;
  weeklyDelta: number;
}) {
  const { lang, t } = useI18n();
  const isNegative = availableBalance < 0;
  const deltaPositive = weeklyDelta >= 0;

  return (
    <div className="relative h-full overflow-hidden rounded-[26px] bg-gradient-to-br from-[#EDF3FF] via-[#DCE7FE] to-[#C8DCFF] p-5 sm:p-6 xl:p-7 shadow-[0_8px_30px_rgba(37,99,235,0.08)] flex flex-col justify-center">
      {/* Soft ambient curved overlay shapes */}
      <div
        className="pointer-events-none absolute -right-12 -top-14 w-56 h-56 rounded-full bg-white/30"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-24 -bottom-24 w-48 h-48 rounded-full bg-white/20"
        aria-hidden="true"
      />

      <div className="relative flex items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-2.5 sm:space-y-3 min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-medium text-[#334155]">
            {t.balanceCard.availableBalance}
          </p>
          <div className="flex items-baseline gap-1.5 font-num tracking-tight">
            <span className="text-xl min-[390px]:text-2xl md:text-2xl lg:text-[26px] xl:text-3xl font-medium text-[#1E293B]">
              {isNegative ? '-৳' : '৳'}
            </span>
            <span className="text-[26px] min-[390px]:text-[30px] md:text-[30px] lg:text-[34px] xl:text-[42px] font-bold text-[#0F172A] leading-none whitespace-nowrap">
              {formatTakaNumber(availableBalance)}
            </span>
          </div>

          <div className="flex items-center gap-2 pt-0.5 text-xs sm:text-sm font-medium min-w-0">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                deltaPositive
                  ? 'bg-[#22C55E] text-white'
                  : 'bg-[#EF4444] text-white'
              }`}
              aria-hidden="true"
            >
              {deltaPositive ? (
                <ArrowUp className="w-3 h-3" strokeWidth={2.5} />
              ) : (
                <ArrowDown className="w-3 h-3" strokeWidth={2.5} />
              )}
            </span>
            <span
              className={`font-num font-semibold whitespace-nowrap ${
                deltaPositive ? 'text-[#16A34A]' : 'text-[#DC2626]'
              }`}
            >
              {deltaPositive ? '+' : '-'}
              {formatTaka(Math.abs(weeklyDelta), lang)}
            </span>
            <span className="text-[#475569] truncate">
              {t.balanceCard.thisWeekSuffix}
            </span>
          </div>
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

  if (compactMobile) {
    return (
      <div className="grid grid-cols-2 gap-3">
        {/* Mobile Total Income */}
        <div className="bg-white border border-black/[0.04] rounded-[20px] p-3.5 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="w-8 h-8 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center shrink-0">
              <ArrowDown className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
            </div>
            <MiniSparkline
              points={incomeSparkline}
              color="#22C55E"
              gradientId="incomeSparkMob"
              className="w-12 h-5"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#64748B] truncate">
              {t.balanceCard.totalIncome}
            </p>
            <p className="font-num text-[15px] min-[390px]:text-base font-bold text-[#0F172A] leading-tight whitespace-nowrap mt-0.5">
              {formatTaka(totalIncome, lang)}
            </p>
          </div>
        </div>

        {/* Mobile Total Expense */}
        <div className="bg-white border border-black/[0.04] rounded-[20px] p-3.5 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="w-8 h-8 rounded-full bg-[#FEE2E2] text-[#EF4444] flex items-center justify-center shrink-0">
              <ArrowUp className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
            </div>
            <MiniSparkline
              points={expenseSparkline}
              color="#EF4444"
              gradientId="expenseSparkMob"
              className="w-12 h-5"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#64748B] truncate">
              {t.balanceCard.totalExpense}
            </p>
            <p className="font-num text-[15px] min-[390px]:text-base font-bold text-[#0F172A] leading-tight whitespace-nowrap mt-0.5">
              {formatTaka(totalExpense, lang)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col justify-between gap-3.5">
      {/* Total Income */}
      <div className="flex-1 bg-white border border-black/[0.04] rounded-[22px] px-4 py-3.5 xl:px-5 xl:py-4 shadow-[0_4px_20px_rgba(15,23,42,0.03)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center shrink-0">
            <ArrowDown className="w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B] truncate">
              {t.balanceCard.totalIncome}
            </p>
            <p className="font-num text-base lg:text-lg xl:text-xl font-bold text-[#0F172A] leading-tight whitespace-nowrap mt-0.5">
              {formatTaka(totalIncome, lang)}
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
      <div className="flex-1 bg-white border border-black/[0.04] rounded-[22px] px-4 py-3.5 xl:px-5 xl:py-4 shadow-[0_4px_20px_rgba(15,23,42,0.03)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#FEE2E2] text-[#EF4444] flex items-center justify-center shrink-0">
            <ArrowUp className="w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B] truncate">
              {t.balanceCard.totalExpense}
            </p>
            <p className="font-num text-base lg:text-lg xl:text-xl font-bold text-[#0F172A] leading-tight whitespace-nowrap mt-0.5">
              {formatTaka(totalExpense, lang)}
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
