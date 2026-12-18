import { useId, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { getScopedCategoryLabel } from '../config/ledgerRegistry';
import { useI18n } from '../i18n/translations';
import { useTheme } from '../theme/theme';
import {
  ALL_CATEGORIES,
  CATEGORY_MAP,
  CustomCategory,
  Expense,
  ExpenseCategory,
  ViewScope,
} from '../types/expense';
import {
  formatMonthLabel,
  formatNum,
  formatShortDay,
  formatTaka,
  getCycleDateRange,
  getRecentMonthKeys,
  getWeekdayShort,
  MASKED_NUMBER,
  MASKED_TAKA,
  shiftDaysDateString,
} from '../utils/format';
import {
  getTransactionFlowImpact,
  isWalletAdjustmentExpense,
} from '../utils/ledgerMath';

type RangeKey = '7D' | '30D' | '90D';

export function ExpenseOverviewCard({
  expenses,
}: {
  expenses: Expense[];
}) {
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();
  const gradUid = useId().replace(/:/g, '');
  const redGradId = `overviewRedGrad-${gradUid}`;
  const [range, setRange] = useState<RangeKey>('7D');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const expenseOnly = expenses.filter(
      (e) => e.type === 'expense' && !isWalletAdjustmentExpense(e)
    );
    const dayTotals = new Map<string, number>();
    for (const item of expenseOnly) {
      dayTotals.set(
        item.expenseDate,
        (dayTotals.get(item.expenseDate) ?? 0) + item.amount
      );
    }

    if (range === '7D') {
      const pts: { label: string; fullDate: string; value: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const dateStr = shiftDaysDateString(i);
        pts.push({
          label: getWeekdayShort(dateStr, lang),
          fullDate: formatShortDay(dateStr, lang),
          value: dayTotals.get(dateStr) ?? 0,
        });
      }
      return pts;
    }

    const totalDays = range === '30D' ? 30 : 90;
    const bucketSize = range === '30D' ? 5 : 15;
    const pts: { label: string; fullDate: string; value: number }[] = [];

    for (let start = totalDays - 1; start >= 0; start -= bucketSize) {
      const end = Math.max(0, start - bucketSize + 1);
      let sum = 0;
      for (let d = start; d >= end; d--) {
        sum += dayTotals.get(shiftDaysDateString(d)) ?? 0;
      }
      const endDate = shiftDaysDateString(end);
      pts.push({
        label: formatShortDay(endDate, lang),
        fullDate: formatShortDay(endDate, lang),
        value: sum,
      });
    }
    return pts;
  }, [expenses, range, lang]);

  const maxValue = useMemo(() => {
    const m = Math.max(...series.map((p) => p.value), 0);
    if (m <= 0) return 3000;
    const step = m <= 3000 ? 1000 : m <= 15000 ? 5000 : 10000;
    return Math.ceil(m / step) * step;
  }, [series]);

  const chartWidth = 340;
  const chartHeight = 148;
  const padTop = 12;
  const padBottom = 8;
  const usableHeight = chartHeight - padTop - padBottom;

  const coords = useMemo(() => {
    return series.map((pt, idx) => {
      const x =
        series.length <= 1
          ? chartWidth / 2
          : (idx / (series.length - 1)) * (chartWidth - 20) + 10;
      const y = padTop + usableHeight - (pt.value / maxValue) * usableHeight;
      return { ...pt, x, y };
    });
  }, [series, maxValue, usableHeight]);

  const { linePath, areaPath } = useMemo(() => {
    if (coords.length === 0) return { linePath: '', areaPath: '' };
    const line = coords.reduce((acc, pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = coords[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    }, '');
    const first = coords[0];
    const last = coords[coords.length - 1];
    const area = `${line} L ${last.x} ${chartHeight} L ${first.x} ${chartHeight} Z`;
    return { linePath: line, areaPath: area };
  }, [coords]);

  const formatYTick = (val: number) => {
    if (hideAmounts) return MASKED_NUMBER;
    if (val === 0) return formatNum(0, lang);
    if (val >= 1000) {
      const k = Math.round((val / 1000) * 10) / 10;
      return `${formatNum(k, lang)}k`;
    }
    return formatNum(val, lang);
  };

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;

  return (
    <div className="liquid-card rounded-[24px] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
            {t.charts.expenseOverview}
          </h2>
          {activePoint && (
            <p
              className={`font-num text-[#EF4444] dark:text-[#F87171] font-medium mt-0.5 whitespace-nowrap ${
                hideAmounts ? 'text-[11px] sm:text-xs tracking-tight' : 'text-xs'
              }`}
            >
              {activePoint.fullDate} ·{' '}
              {hideAmounts ? MASKED_TAKA : formatTaka(activePoint.value, lang)}
            </p>
          )}
        </div>

        <div
          role="group"
          aria-label="Chart range"
          className="inline-flex items-center p-0.5 liquid-subcard rounded-full"
        >
          {(['7D', '30D', '90D'] as RangeKey[]).map((key) => {
            const active = range === key;
            const label =
              key === '7D'
                ? t.charts.range7D
                : key === '30D'
                  ? t.charts.range30D
                  : t.charts.range90D;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setRange(key);
                  setHoveredIdx(null);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#14171F] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A]'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex gap-2 items-stretch">
        {/* Y-axis labels */}
        <div
          className={`flex flex-col justify-between text-[#94A3B8] dark:text-[#64748B] font-num py-1 text-right whitespace-nowrap ${
            hideAmounts
              ? 'text-[8.5px] sm:text-[9px] tracking-tighter min-w-[38px]'
              : 'text-[11px] min-w-[28px]'
          }`}
        >
          <span>{formatYTick(maxValue)}</span>
          <span>{formatYTick(Math.round((maxValue * 2) / 3))}</span>
          <span>{formatYTick(Math.round(maxValue / 3))}</span>
          <span>{formatYTick(0)}</span>
        </div>

        <div className="flex-1 min-w-0">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-36 overflow-visible"
            role="img"
            aria-label={t.charts.expenseOverview}
          >
            <defs>
              <linearGradient id={redGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EF4444" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#EF4444" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {[0, 0.33, 0.66, 1].map((ratio, idx) => {
              const y = padTop + usableHeight * ratio;
              return (
                <line
                  key={idx}
                  x1="10"
                  y1={y}
                  x2={chartWidth - 10}
                  y2={y}
                  className="stroke-[#E2E8F0] dark:stroke-white/[0.08]"
                  strokeWidth="1"
                  strokeDasharray={idx === 3 ? undefined : '2 2'}
                />
              );
            })}

            <path d={areaPath} fill={`url(#${redGradId})`} />
            <path
              d={linePath}
              fill="none"
              stroke="#EF4444"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {coords.map((pt, idx) => {
              const isHovered = hoveredIdx === idx;
              return (
                <g
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <circle cx={pt.x} cy={pt.y} r="12" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? '5' : '3.5'}
                    fill="#EF4444"
                    className="stroke-white dark:stroke-[#161922]"
                    strokeWidth="2"
                  />
                </g>
              );
            })}
          </svg>

          {/* X-axis labels */}
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8] dark:text-[#64748B] pt-1 px-1">
            {series.map((pt, idx) => (
              <span key={idx} className="truncate">
                {pt.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TopCategoriesCard({
  expenses,
  accountScope = 'personal',
  customCategories = [],
  onSeeAll,
  onSelectCategory,
}: {
  expenses: Expense[];
  accountScope?: ViewScope;
  customCategories?: CustomCategory[];
  onSeeAll?: () => void;
  onSelectCategory?: (category: string) => void;
}) {
  const { lang, t } = useI18n();

  const labelScope = accountScope === 'business' ? 'business' : 'personal';

  const breakdown = useMemo(() => {
    const customMap = new Map(customCategories.map((c) => [c.id, c]));
    const expenseOnly = expenses.filter(
      (e) => e.type === 'expense' && !isWalletAdjustmentExpense(e)
    );
    const total = expenseOnly.reduce((sum, item) => sum + item.amount, 0);
    const builtInMap = new Map<ExpenseCategory, number>();
    const customTotals = new Map<string, { name: string; color: string; amount: number }>();

    for (const item of expenseOnly) {
      if (item.customCategoryId) {
        const cc = customMap.get(item.customCategoryId);
        const key = `custom:${item.customCategoryId}`;
        const prev = customTotals.get(key);
        customTotals.set(key, {
          name: cc?.name || item.customCategoryName || t.customCategory.customBadge,
          color: cc?.color || '#3B50E8',
          amount: (prev?.amount ?? 0) + item.amount,
        });
      } else {
        builtInMap.set(item.category, (builtInMap.get(item.category) ?? 0) + item.amount);
      }
    }

    const expenseBreakdownCategories = ALL_CATEGORIES.filter(
      (meta) =>
        meta.type === 'expense' ||
        meta.key === 'unipin' ||
        meta.key === 'diamond' ||
        meta.key === 'subscription'
    );

    const builtInItems = expenseBreakdownCategories.map((meta) => {
      const amount = builtInMap.get(meta.key) ?? 0;
      const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
      return {
        key: meta.key as string,
        barColor: meta.barColor,
        label:
          accountScope === 'both'
            ? t.categories[meta.key] ?? meta.key
            : getScopedCategoryLabel(meta.key, labelScope, lang, t.categories),
        amount,
        pct,
      };
    });

    const customItems = Array.from(customTotals.entries()).map(([key, info]) => ({
      key,
      barColor: info.color,
      label: info.name,
      amount: info.amount,
      pct: total > 0 ? Math.round((info.amount / total) * 100) : 0,
    }));

    const items = [...builtInItems, ...customItems]
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    if (items.length <= 4) return { items, total };
    const top3 = items.slice(0, 3);
    const restAmount = items.slice(3).reduce((s, x) => s + x.amount, 0);
    const restPct = Math.max(
      0,
      100 - top3.reduce((s, x) => s + x.pct, 0)
    );
    return {
      items: [
        ...top3,
        {
          key: 'other',
          barColor: CATEGORY_MAP.other.barColor,
          label: getScopedCategoryLabel('other', labelScope, lang, t.categories),
          amount: restAmount,
          pct: restPct,
        },
      ],
      total,
    };
  }, [expenses, accountScope, labelScope, lang, t.categories, t.customCategory.customBadge, customCategories]);

  const radius = 38;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let offset = 0;
    return breakdown.items.map((item) => {
      const length =
        breakdown.total > 0
          ? (item.amount / breakdown.total) * circumference
          : 0;
      const seg = { ...item, dashArray: `${length} ${circumference}`, offset };
      offset += length;
      return seg;
    });
  }, [breakdown, circumference]);

  return (
    <div className="liquid-card rounded-[24px] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
          {t.charts.topCategories}
        </h2>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.charts.seeAll}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {breakdown.items.length === 0 ? (
        <div className="py-8 text-center text-sm text-[#94A3B8] dark:text-[#64748B]">
          {t.charts.noData}
        </div>
      ) : (
        <div className="flex items-center gap-4 xl:gap-5">
          {/* Donut Chart */}
          <div className="relative w-24 h-24 xl:w-28 xl:h-28 shrink-0">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                className="stroke-[#F1F5F9] dark:stroke-white/[0.08]"
                strokeWidth="15"
              />
              {segments.map((seg) => (
                <circle
                  key={seg.key}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={seg.barColor}
                  strokeWidth="15"
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={-seg.offset}
                />
              ))}
            </svg>
          </div>

          {/* Legend */}
          <div className="flex-1 min-w-0 space-y-2.5">
            {breakdown.items.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectCategory?.(item.key)}
                className="w-full flex items-center justify-between gap-2 text-xs hover:opacity-80 transition-opacity cursor-pointer text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.barColor }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[#334155] dark:text-[#CBD5E1] truncate">
                    {item.label}
                  </span>
                </div>
                <span className="font-num font-semibold text-[#0F172A] dark:text-[#F5F5F7] shrink-0">
                  {formatNum(item.pct, lang)}%
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function IncomeVsExpenseChartCard({
  expenses,
  accountScope = 'personal',
  monthStartDay = 1,
}: {
  expenses: Expense[];
  accountScope?: ViewScope;
  monthStartDay?: number;
}) {
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const bars = useMemo(() => {
    const cycles = getRecentMonthKeys(6, monthStartDay).reverse();
    return cycles.map((cycleKey) => {
      const { start, end } = getCycleDateRange(cycleKey, monthStartDay);
      let income = 0;
      let expense = 0;
      for (const item of expenses) {
        if (item.expenseDate >= start && item.expenseDate <= end) {
          const impact = getTransactionFlowImpact(item, accountScope);
          income += impact.income;
          expense += impact.expense;
        }
      }
      const fullLabel = formatMonthLabel(cycleKey, lang);
      const shortLabel = fullLabel.split(' ')[0] ?? fullLabel;
      return {
        cycleKey,
        shortLabel,
        fullLabel,
        income,
        expense,
        net: income - expense,
      };
    });
  }, [expenses, accountScope, monthStartDay, lang]);

  const maxBar = useMemo(() => {
    const peak = Math.max(
      ...bars.flatMap((b) => [b.income, b.expense]),
      0
    );
    if (peak <= 0) return 1000;
    return peak;
  }, [bars]);

  const focused = activeIdx !== null ? bars[activeIdx] : bars[bars.length - 1];

  return (
    <div className="liquid-card rounded-[24px] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
            {t.charts.incomeVsExpenseTitle}
          </h2>
          {focused && (
            <p
              className={`font-num text-[#64748B] dark:text-[#94A3B8] mt-0.5 flex flex-wrap items-center gap-x-2 ${
                hideAmounts ? 'text-[11px] sm:text-xs tracking-tight' : 'text-xs'
              }`}
            >
              <span className="font-semibold text-[#0F172A] dark:text-[#F5F5F7] whitespace-nowrap">
                {focused.fullLabel}
              </span>
              <span className="text-[#16A34A] dark:text-[#4ADE80] whitespace-nowrap">
                {hideAmounts ? MASKED_TAKA : `+${formatTaka(focused.income, lang)}`}
              </span>
              <span className="text-[#EF4444] dark:text-[#F87171] whitespace-nowrap">
                {hideAmounts ? MASKED_TAKA : `-${formatTaka(focused.expense, lang)}`}
              </span>
              <span
                className={`whitespace-nowrap ${
                  focused.net >= 0
                    ? 'text-[#3B50E8] dark:text-[#60A5FA] font-semibold'
                    : 'text-[#EF4444] dark:text-[#F87171] font-semibold'
                }`}
              >
                {t.charts.netSavings}:{' '}
                {hideAmounts ? MASKED_TAKA : formatTaka(focused.net, lang)}
              </span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#475569] dark:text-[#CBD5E1]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
            {t.balanceCard.totalIncome}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#475569] dark:text-[#CBD5E1]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" aria-hidden="true" />
            {t.balanceCard.totalExpense}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-2 sm:gap-3 pt-2">
        {bars.map((bar, idx) => {
          const incPct =
            bar.income > 0 ? Math.max(6, Math.round((bar.income / maxBar) * 100)) : 2;
          const expPct =
            bar.expense > 0 ? Math.max(6, Math.round((bar.expense / maxBar) * 100)) : 2;
          const isSelected = activeIdx === idx;
          return (
            <button
              key={bar.cycleKey}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
              className={`flex flex-col items-center gap-2 p-2 rounded-2xl transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#3B50E8]/[0.08] dark:bg-white/[0.06]'
                  : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.03]'
              }`}
            >
              <div className="h-28 w-full flex items-end justify-center gap-1.5">
                <div
                  className="w-2.5 sm:w-3 rounded-t-md bg-gradient-to-t from-[#16A34A] to-[#4ADE80] transition-all duration-300"
                  style={{ height: `${incPct}%` }}
                  aria-label={`${bar.fullLabel} ${t.balanceCard.totalIncome}: ${hideAmounts ? MASKED_TAKA : formatTaka(bar.income, lang)}`}
                />
                <div
                  className="w-2.5 sm:w-3 rounded-t-md bg-gradient-to-t from-[#DC2626] to-[#F87171] transition-all duration-300"
                  style={{ height: `${expPct}%` }}
                  aria-label={`${bar.fullLabel} ${t.balanceCard.totalExpense}: ${hideAmounts ? MASKED_TAKA : formatTaka(bar.expense, lang)}`}
                />
              </div>
              <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate max-w-full">
                {bar.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

