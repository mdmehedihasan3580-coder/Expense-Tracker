import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { EDITION_FEATURES } from '../config/edition';
import { getLedgerConfig, getScopedCategoryLabel } from '../config/ledgerRegistry';
import { useI18n } from '../i18n/translations';
import {
  CATEGORY_MAP,
  Expense,
  ExpenseCategory,
  PAYMENT_METHODS,
  PaymentMethod,
  TransactionType,
  ViewScope,
} from '../types/expense';
import {
  exportExpensesCsv,
  formatNum,
  formatRelativeDateTime,
  formatTaka,
} from '../utils/format';
import { getTransactionSignedDelta } from '../utils/ledgerMath';
import { CategoryIcon } from './CategoryIcon';

interface ExpenseLedgerProps {
  expenses: Expense[];
  accountScope?: ViewScope;
  totalAllExpensesCount: number;
  selectedMonth: string;
  categoryFilter: ExpenseCategory | 'all';
  onCategoryFilterChange: (cat: ExpenseCategory | 'all') => void;
  paymentFilter?: PaymentMethod | 'all';
  onPaymentFilterChange?: (method: PaymentMethod | 'all') => void;
  externalSearchQuery?: string;
  onAddNew: () => void;
  onEdit: (expense: Expense) => void;
  onDelete: (expenseId: string) => Promise<void>;
  onSeedSamples?: () => Promise<void>;
  compact?: boolean;
  onSeeAllClick?: () => void;
}

export function ExpenseLedger({
  expenses,
  accountScope = 'personal',
  totalAllExpensesCount,
  selectedMonth,
  categoryFilter,
  onCategoryFilterChange,
  paymentFilter: controlledPaymentFilter,
  onPaymentFilterChange,
  externalSearchQuery = '',
  onAddNew,
  onEdit,
  onDelete,
  onSeedSamples,
  compact = false,
  onSeeAllClick,
}: ExpenseLedgerProps) {
  const { lang, t } = useI18n();
  const [localSearch, setLocalSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all');
  const [internalPaymentFilter, setInternalPaymentFilter] = useState<
    PaymentMethod | 'all'
  >('all');
  const paymentFilter = controlledPaymentFilter ?? internalPaymentFilter;
  const setPaymentFilter = (next: PaymentMethod | 'all') => {
    if (onPaymentFilterChange) {
      onPaymentFilterChange(next);
    } else {
      setInternalPaymentFilter(next);
    }
  };
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const effectiveQuery = (compact ? externalSearchQuery : localSearch || externalSearchQuery)
    .trim()
    .toLowerCase();

  const filterCategoryOptions = useMemo(() => {
    const scopeList =
      accountScope === 'both'
        ? [
            ...getLedgerConfig('personal').allCategories,
            ...getLedgerConfig('business').allCategories,
          ]
        : getLedgerConfig(accountScope).allCategories;
    const seen = new Set<ExpenseCategory>();
    const combined = scopeList.filter((meta) => {
      if (seen.has(meta.key)) return false;
      seen.add(meta.key);
      return true;
    });
    const extras = expenses
      .map((e) => e.category)
      .filter((key) => !seen.has(key) && Boolean(CATEGORY_MAP[key]))
      .map((key) => {
        seen.add(key);
        return CATEGORY_MAP[key];
      });
    return [...combined, ...extras];
  }, [accountScope, expenses]);

  const filtered = useMemo(() => {
    return expenses.filter((item) => {
      if (!compact && typeFilter !== 'all' && item.type !== typeFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (!compact && paymentFilter !== 'all') {
        const matchesSource = item.paymentMethod === paymentFilter;
        const matchesTarget =
          (item.type === 'transfer' || item.type === 'allowance') &&
          item.toPaymentMethod === paymentFilter;
        if (!matchesSource && !matchesTarget) {
          return false;
        }
      }
      if (effectiveQuery) {
        const catLabel = getScopedCategoryLabel(
          item.category,
          item.accountScope,
          lang,
          t.categories
        );
        const methodLabel = t.paymentMethods[item.paymentMethod] ?? '';
        const toMethodLabel = item.toPaymentMethod
          ? t.paymentMethods[item.toPaymentMethod] ?? ''
          : '';
        const scopeLabel =
          item.accountScope === 'business' ? t.scope.business : t.scope.personal;
        const hay = `${item.title} ${item.note ?? ''} ${catLabel} ${methodLabel} ${toMethodLabel} ${scopeLabel}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    });
  }, [
    expenses,
    compact,
    typeFilter,
    categoryFilter,
    paymentFilter,
    effectiveQuery,
    lang,
    t.categories,
    t.paymentMethods,
    t.scope,
  ]);

  const visibleRows = compact ? filtered.slice(0, 5) : filtered;
  const netFilteredTotal = useMemo(
    () =>
      filtered.reduce(
        (sum, item) => sum + getTransactionSignedDelta(item, accountScope),
        0
      ),
    [filtered, accountScope]
  );

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSeed = async () => {
    if (!onSeedSamples) return;
    setSeeding(true);
    try {
      await onSeedSamples();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <section
      className={
        compact
          ? 'space-y-3 md:bg-white md:border md:border-black/[0.04] md:rounded-[24px] md:p-5 lg:p-6 md:shadow-[0_4px_20px_rgba(15,23,42,0.03)] md:space-y-4'
          : 'bg-white border border-black/[0.04] rounded-[24px] shadow-[0_4px_20px_rgba(15,23,42,0.03)] overflow-hidden'
      }
    >
      {/* Header */}
      <div
        className={
          compact
            ? 'flex items-center justify-between gap-2 px-1 md:px-0'
            : 'p-5 sm:p-6 border-b border-black/[0.05] space-y-4'
        }
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3 w-full">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-lg md:text-base font-semibold text-[#0F172A]">
              {compact ? t.ledger.recentTitle : t.ledger.fullTitle}
            </h2>
            {!compact && (
              <span className="text-xs text-[#64748B] font-num">
                {t.ledger.summary(
                  formatNum(filtered.length, lang),
                  formatTaka(netFilteredTotal, lang)
                )}
              </span>
            )}
          </div>

          {compact && onSeeAllClick && (
            <button
              type="button"
              onClick={onSeeAllClick}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.ledger.seeAll}</span>
              <ChevronRight className="w-3.5 h-3.5 md:hidden" aria-hidden="true" />
              <ArrowRight className="w-3.5 h-3.5 max-md:hidden inline" aria-hidden="true" />
            </button>
          )}

          {!compact && filtered.length > 0 && (
            <button
              type="button"
              onClick={() => exportExpensesCsv(filtered, selectedMonth, t, lang)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {t.ledger.exportCsv}
            </button>
          )}
        </div>

        {/* Full Ledger Filters */}
        {!compact && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="sm:col-span-2 lg:col-span-5 relative">
              <Search
                className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={t.ledger.searchPlaceholder}
                aria-label={t.ledger.searchLabel}
                className="w-full pl-9 pr-3.5 py-2 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.06] rounded-xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as TransactionType | 'all')
                }
                aria-label={t.ledger.allTypes}
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.06] rounded-xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
              >
                <option value="all">{t.ledger.allTypes}</option>
                <option value="expense">{t.ledger.typeExpense}</option>
                <option value="income">{t.ledger.typeIncome}</option>
                <option value="transfer">{t.ledger.typeTransfer}</option>
                {EDITION_FEATURES.ownerAllowance && (
                  <option value="allowance">{t.ledger.typeAllowance}</option>
                )}
              </select>
            </div>

            <div className="lg:col-span-3">
              <select
                value={categoryFilter}
                onChange={(e) =>
                  onCategoryFilterChange(e.target.value as ExpenseCategory | 'all')
                }
                aria-label={t.modal.categoryLabel}
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.06] rounded-xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
              >
                <option value="all">{t.ledger.allCategories}</option>
                {filterCategoryOptions.map((cat) => (
                  <option key={cat.key} value={cat.key}>
                    {getScopedCategoryLabel(
                      cat.key,
                      accountScope === 'business' ? 'business' : 'personal',
                      lang,
                      t.categories
                    )}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={paymentFilter}
                onChange={(e) =>
                  setPaymentFilter(e.target.value as PaymentMethod | 'all')
                }
                aria-label={t.modal.methodLabel}
                className="w-full px-3 py-2 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.06] rounded-xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
              >
                <option value="all">{t.ledger.allMethods}</option>
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.key} value={pm.key}>
                    {t.paymentMethods[pm.key]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {visibleRows.length === 0 ? (
        <div
          className={
            compact
              ? 'bg-white border border-black/[0.04] rounded-[22px] p-8 text-center space-y-3 md:border-0 md:p-8'
              : 'px-6 py-14 text-center space-y-4'
          }
        >
          <p className="text-sm font-semibold text-[#0F172A]">
            {totalAllExpensesCount === 0
              ? t.ledger.emptyAllTitle
              : t.ledger.emptyFilteredTitle}
          </p>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            {totalAllExpensesCount === 0
              ? t.ledger.emptyAllDesc
              : t.ledger.emptyFilteredDesc}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#14171F] hover:bg-[#1E293B] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t.ledger.addFirst}
            </button>
            {totalAllExpensesCount === 0 && onSeedSamples && (
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                {seeding ? t.ledger.seeding : t.ledger.seedSamples}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          className={
            compact
              ? 'space-y-2.5 md:space-y-0 md:divide-y md:divide-black/[0.05]'
              : 'divide-y divide-black/[0.05]'
          }
        >
          {visibleRows.map((item) => {
            const isConfirming = confirmDeleteId === item.id;
            const isDeleting = deletingId === item.id;
            const isTransfer = item.type === 'transfer';
            const isAllowance = item.type === 'allowance';
            const signedDelta = getTransactionSignedDelta(item, accountScope);
            const isPositive = signedDelta > 0;
            const isNeutral = isTransfer || (isAllowance && accountScope === 'both');

            const dateTimeText = formatRelativeDateTime(
              item.expenseDate,
              item.transactionTime,
              lang,
              t
            );

            const methodSummary =
              (isTransfer || isAllowance) &&
              item.toPaymentMethod &&
              item.toPaymentMethod !== item.paymentMethod
                ? `${t.paymentMethods[item.paymentMethod]} → ${t.paymentMethods[item.toPaymentMethod]}`
                : t.paymentMethods[item.paymentMethod];

            const scopeLabel = isAllowance
              ? t.ledger.allowanceRoute
              : item.accountScope === 'business'
                ? t.scope.business
                : t.scope.personal;

            const amountFormatted = isNeutral
              ? formatTaka(item.amount, lang)
              : formatTaka(item.amount, lang, true, isPositive ? 'income' : 'expense');

            return (
              <div
                key={item.id}
                className={
                  compact
                    ? 'group bg-white border border-black/[0.04] rounded-2xl px-4 py-3.5 shadow-[0_2px_10px_rgba(15,23,42,0.02)] flex items-center justify-between gap-3 md:border-0 md:rounded-none md:shadow-none md:px-1 md:py-3.5'
                    : 'group px-5 sm:px-6 py-4 hover:bg-[#F8FAFC]/80 transition-colors flex items-center justify-between gap-3'
                }
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <CategoryIcon category={item.category} title={item.title} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#64748B] truncate mt-0.5">
                      {dateTimeText}
                      {accountScope === 'both' && ` · ${scopeLabel}`}
                      {!compact && (
                        <>
                          {' '}
                          ·{' '}
                          {isAllowance
                            ? t.ledger.typeAllowance
                            : getScopedCategoryLabel(
                                item.category,
                                item.accountScope,
                                lang,
                                t.categories
                              )}{' '}
                          · {methodSummary}
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-num text-sm sm:text-[15px] font-semibold whitespace-nowrap ${
                      isNeutral
                        ? 'text-[#4F46E5]'
                        : isPositive
                          ? 'text-[#16A34A]'
                          : 'text-[#EF4444]'
                    }`}
                  >
                    {amountFormatted}
                  </span>

                  {/* Action Controls (only in Categories / full ledger view, never on Home) */}
                  {!compact &&
                    (isConfirming ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(item.id)}
                          disabled={isDeleting}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-[#EF4444] hover:bg-red-600 rounded-full cursor-pointer"
                        >
                          {isDeleting
                            ? t.ledger.deleting
                            : t.ledger.confirmDelete}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                          className="px-2 py-1 text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                        >
                          {t.ledger.cancel}
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          aria-label={`${item.title} ${t.ledger.editBtn}`}
                          className="w-9 h-9 flex items-center justify-center text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-full transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`${item.title} ${t.ledger.deleteBtn}`}
                          className="w-9 h-9 flex items-center justify-center text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-full transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
