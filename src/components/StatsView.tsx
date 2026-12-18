import { useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, FileText, HandCoins } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { useTheme } from '../theme/theme';
import {
  CustomCategory,
  Expense,
  PaymentMethod,
  SavingsGoal,
  ViewScope,
} from '../types/expense';
import { formatNum, formatTaka, MASKED_TAKA } from '../utils/format';
import { DebtOverviewMetrics } from '../utils/ledgerMath';
import { glassBadgeStyle } from '../utils/glassBadge';
import {
  ExpenseOverviewCard,
  IncomeVsExpenseChartCard,
  TopCategoriesCard,
} from './OverviewCharts';
import { PersonalDebtSummaryCard } from './PersonalDebtSummaryCard';
import { SavingsGoalsCard } from './SavingsGoalsCard';
import {
  WalletBalanceAdjustment,
  WalletBalancesCard,
} from './WalletBalancesCard';

interface StatsViewProps {
  accountScope?: ViewScope;
  allExpenses: Expense[];
  monthExpenses: Expense[];
  monthlyBudget: number;
  monthExpenseTotal: number;
  monthStartDay?: number;
  customCategories?: CustomCategory[];
  businessBalance?: number;
  debtMetrics?: DebtOverviewMetrics;
  showDebtCard?: boolean;
  onOpenDebts?: () => void;
  showPersonalDebts?: boolean;
  personalDebtMetrics?: DebtOverviewMetrics;
  onOpenAddPersonalDebt?: () => void;
  onOpenPersonalDebts?: () => void;
  showSavingsGoals?: boolean;
  savingsGoals?: SavingsGoal[];
  onOpenAddGoal?: () => void;
  onDepositGoal?: (goal: SavingsGoal) => void;
  onWithdrawGoal?: (goal: SavingsGoal) => void;
  onDeleteGoal?: (goalId: string) => Promise<void>;
  onExportPdf?: () => Promise<'documents' | 'data' | 'download' | void>;
  onSelectCategory: (category: string) => void;
  onSelectPaymentMethod?: (method: PaymentMethod) => void;
  onAdjustWalletBalances?: (updates: WalletBalanceAdjustment[]) => Promise<void>;
  onSeeAllCategories: () => void;
}

export function StatsView({
  accountScope = 'personal',
  allExpenses,
  monthExpenses,
  monthlyBudget,
  monthExpenseTotal,
  monthStartDay = 1,
  customCategories = [],
  businessBalance = 0,
  debtMetrics,
  showDebtCard = false,
  onOpenDebts,
  showPersonalDebts = false,
  personalDebtMetrics,
  onOpenAddPersonalDebt,
  onOpenPersonalDebts,
  showSavingsGoals = false,
  savingsGoals = [],
  onOpenAddGoal,
  onDepositGoal,
  onWithdrawGoal,
  onDeleteGoal,
  onExportPdf,
  onSelectCategory,
  onSelectPaymentMethod,
  onAdjustWalletBalances,
  onSeeAllCategories,
}: StatsViewProps) {
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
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
      <div className="liquid-card rounded-[22px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
              {t.charts.budgetStatusTitle}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 font-num">
              {hasBudget
                ? t.charts.budgetUsed(formatNum(pct, lang))
                : t.charts.notSet}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {hasBudget && (
              <div
                className={`inline-flex items-center gap-1.5 font-semibold font-num whitespace-nowrap ${
                  hideAmounts ? 'text-xs sm:text-sm tracking-tight' : 'text-sm'
                } ${
                  isOver
                    ? 'text-[#EF4444] dark:text-[#F87171]'
                    : isWarn
                      ? 'text-[#D97706] dark:text-[#FBBF24]'
                      : 'text-[#16A34A] dark:text-[#4ADE80]'
                }`}
              >
                {isOver || isWarn ? (
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isOver ? t.charts.exceeded : t.charts.remaining}:{' '}
                  {hideAmounts
                    ? MASKED_TAKA
                    : formatTaka(Math.abs(remaining), lang)}
                </span>
              </div>
            )}

            {onExportPdf && (
              <button
                type="button"
                disabled={exportingPdf}
                onClick={async () => {
                  setExportingPdf(true);
                  setPdfNotice(null);
                  try {
                    const loc = await onExportPdf();
                    setPdfNotice(
                      loc === 'documents' || loc === 'data'
                        ? t.ledger.pdfSavedDocs
                        : t.ledger.pdfSavedDownload
                    );
                    window.setTimeout(() => setPdfNotice(null), 4000);
                  } finally {
                    setExportingPdf(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F5F5F7] liquid-control hover:opacity-90 disabled:opacity-60 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#EF4444] dark:text-[#F87171]" aria-hidden="true" />
                <span>{t.charts.pdfReportBtn}</span>
              </button>
            )}
          </div>
        </div>

        {pdfNotice && (
          <div className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#16A34A] dark:text-[#4ADE80] bg-[#DCFCE7]/70 dark:bg-[#16A34A]/15 border border-[#16A34A]/20">
            {pdfNotice}
          </div>
        )}

        {hasBudget && (
          <div className="space-y-2">
            <div className="w-full h-2.5 bg-[#F1F5F9] dark:bg-[#1F2430] rounded-full overflow-hidden">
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
            <div
              className={`flex items-center justify-between gap-2 text-[#64748B] dark:text-[#94A3B8] font-num ${
                hideAmounts ? 'text-[10.5px] sm:text-xs tracking-tight' : 'text-xs'
              }`}
            >
              <span className="whitespace-nowrap">
                {t.balanceCard.totalExpense}:{' '}
                {hideAmounts
                  ? MASKED_TAKA
                  : formatTaka(monthExpenseTotal, lang)}
              </span>
              <span className="whitespace-nowrap">
                {t.charts.budgetLimit}:{' '}
                {hideAmounts ? MASKED_TAKA : formatTaka(monthlyBudget, lang)}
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
        onAdjustBalances={onAdjustWalletBalances}
      />

      {/* Quick Business Debts & Profit Summary Card */}
      {showDebtCard && debtMetrics && onOpenDebts && (
        <div className="liquid-card rounded-[22px] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#3B50E8', '#E0E7FF')}
                aria-hidden="true"
              >
                <HandCoins className="w-5 h-5" strokeWidth={1.9} />
              </div>
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
                {t.debts.sectionTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenDebts}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-[#0F172A] bg-[#14171F] dark:bg-[#F8FAFC] hover:bg-[#1E293B] dark:hover:bg-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.debts.manageBtn}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-1">
            <div className="liquid-subcard rounded-2xl p-2.5 sm:p-3">
              <p className="text-[10.5px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
                {t.debts.kpiTotalBalance}
              </p>
              <p
                className={`font-num font-bold mt-0.5 ${
                  hideAmounts
                    ? 'text-[10.5px] min-[390px]:text-xs sm:text-sm tracking-tight whitespace-nowrap'
                    : 'text-sm sm:text-base truncate'
                } ${
                  businessBalance >= 0
                    ? 'text-[#0F172A] dark:text-[#F5F5F7]'
                    : 'text-[#EF4444] dark:text-[#F87171]'
                }`}
              >
                {hideAmounts
                  ? MASKED_TAKA
                  : formatTaka(businessBalance, lang)}
              </p>
            </div>
            <div className="liquid-subcard rounded-2xl p-2.5 sm:p-3">
              <p className="text-[10.5px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
                {t.debts.kpiReceivable}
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
                  : formatTaka(debtMetrics.receivableDue, lang)}
              </p>
            </div>
            <div className="liquid-subcard rounded-2xl p-2.5 sm:p-3">
              <p className="text-[10.5px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
                {t.debts.kpiProfit}
              </p>
              <p
                className={`font-num font-bold text-[#3B50E8] dark:text-[#60A5FA] mt-0.5 ${
                  hideAmounts
                    ? 'text-[10.5px] min-[390px]:text-xs sm:text-sm tracking-tight whitespace-nowrap'
                    : 'text-sm sm:text-base truncate'
                }`}
              >
                {hideAmounts
                  ? MASKED_TAKA
                  : formatTaka(debtMetrics.estimatedProfit, lang)}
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
          customCategories={customCategories}
          onSeeAll={onSeeAllCategories}
          onSelectCategory={onSelectCategory}
        />
      </div>

      {/* 6-Cycle Income vs Expense Comparison */}
      <IncomeVsExpenseChartCard
        expenses={allExpenses}
        accountScope={accountScope}
        monthStartDay={monthStartDay}
      />

      {/* Optional Savings Goals Section */}
      {showSavingsGoals && onOpenAddGoal && onDepositGoal && onWithdrawGoal && onDeleteGoal && (
        <SavingsGoalsCard
          goals={savingsGoals}
          onAddNew={onOpenAddGoal}
          onDeposit={onDepositGoal}
          onWithdraw={onWithdrawGoal}
          onDeleteGoal={onDeleteGoal}
        />
      )}

      {/* Optional Personal Debts Section */}
      {showPersonalDebts &&
        accountScope !== 'business' &&
        personalDebtMetrics &&
        onOpenAddPersonalDebt &&
        onOpenPersonalDebts && (
          <PersonalDebtSummaryCard
            metrics={personalDebtMetrics}
            onAddNew={onOpenAddPersonalDebt}
            onManage={onOpenPersonalDebts}
          />
        )}
    </div>
  );
}
