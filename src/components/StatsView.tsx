import { AlertCircle, ArrowRight, CheckCircle2, HandCoins } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { Expense, ExpenseCategory, PaymentMethod, ViewScope } from '../types/expense';
import { formatNum, formatTaka } from '../utils/format';
import { DebtOverviewMetrics } from '../utils/ledgerMath';
import { ExpenseOverviewCard, TopCategoriesCard } from './OverviewCharts';
import { WalletBalancesCard } from './WalletBalancesCard';

interface StatsViewProps {
  accountScope?: ViewScope;
  allExpenses: Expense[];
  monthExpenses: Expense[];
  monthlyBudget: number;
  monthExpenseTotal: number;
  businessBalance?: number;
  debtMetrics?: DebtOverviewMetrics;
  showDebtCard?: boolean;
  onOpenDebts?: () => void;
  onSelectCategory: (category: ExpenseCategory) => void;
  onSelectPaymentMethod?: (method: PaymentMethod) => void;
  onSeeAllCategories: () => void;
}

export function StatsView({
  accountScope = 'personal',
  allExpenses,
  monthExpenses,
  monthlyBudget,
  monthExpenseTotal,
  businessBalance = 0,
  debtMetrics,
  showDebtCard = false,
  onOpenDebts,
  onSelectCategory,
  onSelectPaymentMethod,
  onSeeAllCategories,
}: StatsViewProps) {
  const { lang, t } = useI18n();
  const hasBudget = monthlyBudget > 0;
  const remaining = Math.round((monthlyBudget - monthExpenseTotal) * 100) / 100;
  const pct = hasBudget
    ? Math.round((monthExpenseTotal / monthlyBudget) * 100)
    : 0;
  const isOver = hasBudget && remaining < 0;
  const isWarn = hasBudget && !isOver && pct >= 80;

  return (
    <div className="space-y-5">
      {/* Monthly Budget Progress Card */}
      <div className="bg-white border border-black/[0.04] rounded-[22px] p-5 sm:p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              {t.charts.budgetStatusTitle}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 font-num">
              {hasBudget
                ? t.charts.budgetUsed(formatNum(pct, lang))
                : t.charts.notSet}
            </p>
          </div>

          {hasBudget && (
            <div
              className={`inline-flex items-center gap-1.5 text-sm font-semibold font-num ${
                isOver
                  ? 'text-[#EF4444]'
                  : isWarn
                    ? 'text-[#D97706]'
                    : 'text-[#16A34A]'
              }`}
            >
              {isOver || isWarn ? (
                <AlertCircle className="w-4 h-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {isOver ? t.charts.exceeded : t.charts.remaining}:{' '}
                {formatTaka(Math.abs(remaining), lang)}
              </span>
            </div>
          )}
        </div>

        {hasBudget && (
          <div className="space-y-2">
            <div className="w-full h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isOver
                    ? 'bg-[#EF4444]'
                    : isWarn
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#22C55E]'
                }`}
                style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-[#64748B] font-num">
              <span>
                {t.balanceCard.totalExpense}: {formatTaka(monthExpenseTotal, lang)}
              </span>
              <span>
                {t.charts.budgetLimit}: {formatTaka(monthlyBudget, lang)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Payment Method / Wallet Balances Section */}
      <WalletBalancesCard
        expenses={allExpenses}
        viewScope={accountScope}
        onSelectMethod={onSelectPaymentMethod}
      />

      {/* Quick Business Debts & Profit Summary Card */}
      {showDebtCard && debtMetrics && onOpenDebts && (
        <div className="bg-white border border-black/[0.04] rounded-[22px] p-5 sm:p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#EEF2FF] text-[#3B50E8] flex items-center justify-center shrink-0">
                <HandCoins className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  {t.debts.sectionTitle}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {t.debts.sectionSubtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenDebts}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14171F] hover:bg-[#1E293B] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.debts.manageBtn}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="bg-[#F8FAFC] rounded-2xl p-3">
              <p className="text-[11px] font-medium text-[#64748B] truncate">
                {t.debts.kpiTotalBalance}
              </p>
              <p
                className={`font-num text-sm sm:text-base font-bold mt-0.5 truncate ${
                  businessBalance >= 0 ? 'text-[#0F172A]' : 'text-[#EF4444]'
                }`}
              >
                {formatTaka(businessBalance, lang)}
              </p>
            </div>
            <div className="bg-[#F8FAFC] rounded-2xl p-3">
              <p className="text-[11px] font-medium text-[#64748B] truncate">
                {t.debts.kpiReceivable}
              </p>
              <p className="font-num text-sm sm:text-base font-bold text-[#16A34A] mt-0.5 truncate">
                {formatTaka(debtMetrics.receivableDue, lang)}
              </p>
            </div>
            <div className="bg-[#F8FAFC] rounded-2xl p-3">
              <p className="text-[11px] font-medium text-[#64748B] truncate">
                {t.debts.kpiProfit}
              </p>
              <p className="font-num text-sm sm:text-base font-bold text-[#3B50E8] mt-0.5 truncate">
                {formatTaka(debtMetrics.estimatedProfit, lang)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ExpenseOverviewCard expenses={allExpenses} />
        <TopCategoriesCard
          expenses={monthExpenses}
          accountScope={accountScope}
          onSeeAll={onSeeAllCategories}
          onSelectCategory={onSelectCategory}
        />
      </div>
    </div>
  );
}
