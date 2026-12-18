import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  CalendarRange,
  Check,
  CheckSquare,
  ChevronRight,
  Download,
  FileText,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { EDITION_FEATURES } from '../config/edition';
import { getLedgerConfig, getScopedCategoryLabel } from '../config/ledgerRegistry';
import { useI18n } from '../i18n/translations';
import { useTheme } from '../theme/theme';
import {
  CATEGORY_MAP,
  CustomCategory,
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
  getCycleDateRange,
  getTodayDateString,
  MASKED_TAKA,
  shiftDaysDateString,
} from '../utils/format';
import { glassBadgeStyle } from '../utils/glassBadge';
import { getTransactionSignedDelta } from '../utils/ledgerMath';
import {
  localizeExpenseNote,
  localizeExpenseTitle,
} from '../utils/localizeRecordText';
import { CategoryIcon } from './CategoryIcon';
import { CustomCategoryIcon } from './CustomCategoryIcon';

interface ExpenseLedgerProps {
  expenses: Expense[];
  accountScope?: ViewScope;
  totalAllExpensesCount: number;
  selectedMonth: string;
  monthStartDay?: number;
  customCategories?: CustomCategory[];
  categoryFilter: string;
  onCategoryFilterChange: (cat: string) => void;
  paymentFilter?: PaymentMethod | 'all';
  onPaymentFilterChange?: (method: PaymentMethod | 'all') => void;
  externalSearchQuery?: string;
  onAddNew: () => void;
  onEdit: (expense: Expense) => void;
  onDelete: (expenseId: string) => Promise<void>;
  onDeleteMany?: (expenseIds: string[]) => Promise<void>;
  onExportPdf?: (filteredExpenses: Expense[]) => Promise<'documents' | 'data' | 'download' | void>;
  onSeedSamples?: () => Promise<void>;
  compact?: boolean;
  onSeeAllClick?: () => void;
}

const LONG_PRESS_MS = 420;
const MOVE_CANCEL_PX = 8;

export function ExpenseLedger({
  expenses,
  accountScope = 'personal',
  totalAllExpensesCount,
  selectedMonth,
  monthStartDay = 1,
  customCategories = [],
  categoryFilter,
  onCategoryFilterChange,
  paymentFilter: controlledPaymentFilter,
  onPaymentFilterChange,
  externalSearchQuery = '',
  onAddNew,
  onEdit,
  onDelete,
  onDeleteMany,
  onExportPdf,
  onSeedSamples,
  compact = false,
  onSeeAllClick,
}: ExpenseLedgerProps) {
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();
  const [localSearch, setLocalSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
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

  // Multi-select & long-press bulk delete state (Categories / Full Ledger view)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const longPressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickIdRef = useRef<string | null>(null);

  const effectiveQuery = (compact ? externalSearchQuery : localSearch || externalSearchQuery)
    .trim()
    .toLowerCase();

  const customCategoryMap = useMemo(
    () => new Map(customCategories.map((c) => [c.id, c])),
    [customCategories]
  );

  const filterCustomCategories = useMemo(() => {
    if (accountScope === 'both') return customCategories;
    return customCategories.filter((c) => c.accountScope === accountScope);
  }, [customCategories, accountScope]);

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
      if (categoryFilter !== 'all') {
        if (categoryFilter.startsWith('custom:')) {
          const targetCustomId = categoryFilter.slice('custom:'.length);
          if (item.customCategoryId !== targetCustomId) {
            return false;
          }
        } else if (item.category !== categoryFilter) {
          return false;
        }
      }
      if (!compact && dateFrom && item.expenseDate < dateFrom) {
        return false;
      }
      if (!compact && dateTo && item.expenseDate > dateTo) {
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
        const resolvedCustomName =
          (item.customCategoryId
            ? customCategoryMap.get(item.customCategoryId)?.name
            : undefined) || item.customCategoryName;
        const catLabel =
          resolvedCustomName ||
          getScopedCategoryLabel(
            item.category,
            item.accountScope,
            lang,
            t.categories
          );
        const methodLabel = t.paymentMethods[item.paymentMethod] ?? '';
        const toMethodLabel = item.toPaymentMethod
          ? t.paymentMethods[item.toPaymentMethod] ?? ''
          : '';
        const displayTitle = localizeExpenseTitle(
          item,
          lang,
          t,
          customCategories
        );
        const displayNote = localizeExpenseNote(item.note, t);
        const scopeLabel =
          item.accountScope === 'business' ? t.scope.business : t.scope.personal;
        const hay = `${item.title} ${displayTitle} ${item.note ?? ''} ${displayNote} ${catLabel} ${methodLabel} ${toMethodLabel} ${scopeLabel}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    });
  }, [
    expenses,
    compact,
    typeFilter,
    categoryFilter,
    dateFrom,
    dateTo,
    paymentFilter,
    effectiveQuery,
    customCategoryMap,
    customCategories,
    lang,
    t,
  ]);

  const visibleRows = compact ? filtered.slice(0, 10) : filtered;
  const showBottomSeeAllCard =
    compact && Boolean(onSeeAllClick) && visibleRows.length >= 10;

  const netFilteredTotal = useMemo(
    () =>
      filtered.reduce(
        (sum, item) => sum + getTransactionSignedDelta(item, accountScope),
        0
      ),
    [filtered, accountScope]
  );

  const visibleIdSet = useMemo(
    () => new Set(filtered.map((item) => item.id)),
    [filtered]
  );

  const activeSelectedIds = useMemo(
    () => Array.from(selectedIds).filter((id) => visibleIdSet.has(id)),
    [selectedIds, visibleIdSet]
  );

  const allFilteredSelected =
    filtered.length > 0 && activeSelectedIds.length === filtered.length;

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  };

  useEffect(() => {
    return () => {
      clearLongPressTimer();
    };
  }, []);

  useEffect(() => {
    if (compact || filtered.length === 0) {
      setSelectionMode(false);
      setSelectedIds(new Set());
      setConfirmBulkDelete(false);
    }
  }, [compact, filtered.length]);

  useEffect(() => {
    if (activeSelectedIds.length === 0) {
      setConfirmBulkDelete(false);
    }
  }, [activeSelectedIds.length]);

  const exitSelectionMode = () => {
    clearLongPressTimer();
    setSelectionMode(false);
    setSelectedIds(new Set());
    setConfirmBulkDelete(false);
  };

  const toggleItemSelection = (id: string) => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    setConfirmBulkDelete(false);
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((item) => item.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (activeSelectedIds.length === 0) return;
    if (!confirmBulkDelete) {
      setConfirmBulkDelete(true);
      return;
    }

    setBulkDeleting(true);
    try {
      if (onDeleteMany) {
        await onDeleteMany(activeSelectedIds);
      } else {
        for (const id of activeSelectedIds) {
          await onDelete(id);
        }
      }
      exitSelectionMode();
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleRowPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    itemId: string
  ) => {
    if (compact || selectionMode) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select')) return;

    clearLongPressTimer();
    pressOriginRef.current = { x: e.clientX, y: e.clientY };

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      pressOriginRef.current = null;
      suppressNextClickIdRef.current = itemId;
      window.setTimeout(() => {
        if (suppressNextClickIdRef.current === itemId) {
          suppressNextClickIdRef.current = null;
        }
      }, 360);

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(14);
        } catch {
          // ignore
        }
      }

      setConfirmDeleteId(null);
      setConfirmBulkDelete(false);
      setSelectionMode(true);
      setSelectedIds(new Set([itemId]));
    }, LONG_PRESS_MS);
  };

  const handleRowPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = pressOriginRef.current;
    if (!origin || longPressTimerRef.current === null) return;
    if (
      Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > MOVE_CANCEL_PX
    ) {
      clearLongPressTimer();
    }
  };

  const handleRowClick = (itemId: string) => {
    if (!selectionMode) return;
    if (suppressNextClickIdRef.current === itemId) {
      suppressNextClickIdRef.current = null;
      return;
    }
    toggleItemSelection(itemId);
  };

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
          ? 'space-y-3'
          : 'liquid-card rounded-[24px] overflow-hidden'
      }
    >
      {/* Header */}
      <div
        className={
          compact
            ? 'flex items-center justify-between gap-2 px-1'
            : 'p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.07] space-y-4'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 w-full">
          <div className="flex flex-wrap items-baseline gap-3 min-w-0">
            <h2 className="text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
              {compact ? t.ledger.recentTitle : t.ledger.fullTitle}
            </h2>
            {!compact && (
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8] font-num whitespace-nowrap">
                {t.ledger.summary(
                  formatNum(filtered.length, lang),
                  hideAmounts ? MASKED_TAKA : formatTaka(netFilteredTotal, lang)
                )}
              </span>
            )}
          </div>

          {compact && onSeeAllClick && (
            <button
              type="button"
              onClick={onSeeAllClick}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.ledger.seeAll}</span>
              <ChevronRight className="w-3.5 h-3.5 md:hidden" aria-hidden="true" />
              <ArrowRight className="w-3.5 h-3.5 max-md:hidden inline" aria-hidden="true" />
            </button>
          )}

          {!compact && filtered.length > 0 && !selectionMode && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteId(null);
                  setConfirmBulkDelete(false);
                  setSelectionMode(true);
                  setSelectedIds(new Set());
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F5F5F7] liquid-control hover:opacity-90 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5 text-[#3B50E8] dark:text-[#60A5FA]" aria-hidden="true" />
                <span>{t.ledger.selectModeBtn}</span>
              </button>

              {onExportPdf && (
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={async () => {
                    setExportingPdf(true);
                    setPdfFeedback(null);
                    try {
                      const loc = await onExportPdf(filtered);
                      setPdfFeedback(
                        loc === 'documents' || loc === 'data'
                          ? t.ledger.pdfSavedDocs
                          : t.ledger.pdfSavedDownload
                      );
                      window.setTimeout(() => setPdfFeedback(null), 4000);
                    } finally {
                      setExportingPdf(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F5F5F7] liquid-control hover:opacity-90 disabled:opacity-60 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#EF4444] dark:text-[#F87171]" aria-hidden="true" />
                  <span>{t.ledger.exportPdf}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  exportExpensesCsv(filtered, selectedMonth, t, lang, customCategories)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F5F5F7] liquid-control hover:opacity-90 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {t.ledger.exportCsv}
              </button>
            </div>
          )}
        </div>

        {!compact && pdfFeedback && (
          <div className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#16A34A] dark:text-[#4ADE80] bg-[#DCFCE7]/70 dark:bg-[#16A34A]/15 border border-[#16A34A]/20">
            {pdfFeedback}
          </div>
        )}

        {/* Selection Mode Header Bar */}
        {!compact && selectionMode && (
          <div className="liquid-subcard rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={exitSelectionMode}
                disabled={bulkDeleting}
                aria-label={t.ledger.cancel}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white rounded-full bg-white/70 dark:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.ledger.cancel}</span>
              </button>
              <span className="text-xs font-semibold font-num text-[#0F172A] dark:text-[#F5F5F7]">
                {t.ledger.selectedCount(formatNum(activeSelectedIds.length, lang))}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSelectAll}
                disabled={bulkDeleting}
                className="px-3 py-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] bg-[#EFF6FF] dark:bg-[#3B82F6]/15 hover:opacity-90 rounded-full transition-all cursor-pointer whitespace-nowrap"
              >
                {allFilteredSelected ? t.ledger.deselectAllBtn : t.ledger.selectAllBtn}
              </button>

              {activeSelectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleBulkDelete()}
                  disabled={bulkDeleting}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white rounded-full transition-all cursor-pointer whitespace-nowrap ${
                    confirmBulkDelete
                      ? 'bg-[#DC2626] shadow-[0_6px_16px_rgba(220,38,38,0.35)]'
                      : 'bg-[#EF4444] hover:bg-[#DC2626]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {bulkDeleting
                      ? t.ledger.deleting
                      : confirmBulkDelete
                        ? t.ledger.confirmDeleteSelected(
                            formatNum(activeSelectedIds.length, lang)
                          )
                        : t.ledger.deleteSelectedBtn(
                            formatNum(activeSelectedIds.length, lang)
                          )}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Full Ledger Filters */}
        {!compact && !selectionMode && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
              <div className="sm:col-span-2 lg:col-span-5 relative">
                <Search
                  className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder={t.ledger.searchPlaceholder}
                  aria-label={t.ledger.searchLabel}
                  className="w-full pl-9 pr-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] liquid-subcard rounded-xl focus:outline-none"
                />
              </div>

              <div className="lg:col-span-2">
                <select
                  value={typeFilter}
                  onChange={(e) =>
                    setTypeFilter(e.target.value as TransactionType | 'all')
                  }
                  aria-label={t.ledger.allTypes}
                  className="w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F5F7] liquid-subcard rounded-xl focus:outline-none cursor-pointer"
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
                  onChange={(e) => onCategoryFilterChange(e.target.value)}
                  aria-label={t.modal.categoryLabel}
                  className="w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F5F7] liquid-subcard rounded-xl focus:outline-none cursor-pointer"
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
                  {filterCustomCategories.map((cc) => (
                    <option key={cc.id} value={`custom:${cc.id}`}>
                      {cc.name} ({t.customCategory.customBadge})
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
                  className="w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F5F7] liquid-subcard rounded-xl focus:outline-none cursor-pointer"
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

            {/* Date Range Filter Row */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.ledger.dateFromLabel}</span>
              </div>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label={t.ledger.dateFromLabel}
                className="px-2.5 py-1.5 font-num text-xs text-[#0F172A] dark:text-[#F5F5F7] liquid-subcard rounded-xl focus:outline-none"
              />
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {t.ledger.dateToLabel}
              </span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label={t.ledger.dateToLabel}
                className="px-2.5 py-1.5 font-num text-xs text-[#0F172A] dark:text-[#F5F5F7] liquid-subcard rounded-xl focus:outline-none"
              />

              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom(shiftDaysDateString(6));
                    setDateTo(getTodayDateString());
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-[#334155] dark:text-[#CBD5E1] liquid-subcard hover:brightness-105 rounded-full cursor-pointer"
                >
                  {t.ledger.preset7D}
                </button>
                {selectedMonth !== 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      const range = getCycleDateRange(selectedMonth, monthStartDay);
                      setDateFrom(range.start);
                      setDateTo(range.end);
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-[#334155] dark:text-[#CBD5E1] liquid-subcard hover:brightness-105 rounded-full cursor-pointer"
                  >
                    {t.ledger.presetMonth}
                  </button>
                )}
                {(dateFrom || dateTo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDateFrom('');
                      setDateTo('');
                    }}
                    className="px-2.5 py-1 text-xs font-semibold text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 rounded-full cursor-pointer"
                  >
                    {t.ledger.clearRange}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {visibleRows.length === 0 ? (
        <div
          className={
            compact
              ? 'liquid-tx-row rounded-[22px] p-8 text-center space-y-3'
              : 'px-6 py-14 text-center space-y-4'
          }
        >
          <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
            {totalAllExpensesCount === 0
              ? t.ledger.emptyAllTitle
              : t.ledger.emptyFilteredTitle}
          </p>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
            {totalAllExpensesCount === 0
              ? t.ledger.emptyAllDesc
              : t.ledger.emptyFilteredDesc}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white dark:text-[#0F172A] bg-[#14171F] dark:bg-[#F8FAFC] hover:bg-[#1E293B] dark:hover:bg-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t.ledger.addFirst}
            </button>
            {totalAllExpensesCount === 0 && onSeedSamples && (
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0F172A] dark:text-[#F5F5F7] bg-[#F1F5F9] dark:bg-[#1F2430] hover:bg-[#E2E8F0] dark:hover:bg-[#2A3040] disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                {seeding ? t.ledger.seeding : t.ledger.seedSamples}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          className={
            compact
              ? 'space-y-2.5'
              : 'divide-y divide-black/[0.05] dark:divide-white/[0.07]'
          }
        >
          {visibleRows.map((item) => {
            const isConfirming = confirmDeleteId === item.id;
            const isDeleting = deletingId === item.id;
            const isSelected = selectionMode && selectedIds.has(item.id);
            const isTransfer = item.type === 'transfer';
            const isAllowance = item.type === 'allowance';
            const signedDelta = getTransactionSignedDelta(item, accountScope);
            const isPositive = signedDelta > 0;
            const isNeutral = isTransfer || (isAllowance && accountScope === 'both');

            const displayTitle = localizeExpenseTitle(
              item,
              lang,
              t,
              customCategories
            );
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
                onPointerDown={(e) => handleRowPointerDown(e, item.id)}
                onPointerMove={handleRowPointerMove}
                onPointerUp={clearLongPressTimer}
                onPointerCancel={clearLongPressTimer}
                onPointerLeave={clearLongPressTimer}
                onClick={() => handleRowClick(item.id)}
                onContextMenu={
                  !compact
                    ? (e) => {
                        e.preventDefault();
                      }
                    : undefined
                }
                className={
                  compact
                    ? 'group liquid-tx-row rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3'
                    : `group px-5 sm:px-6 py-4 transition-colors flex items-center justify-between gap-3 select-none ${
                        selectionMode ? 'cursor-pointer' : ''
                      } ${
                        isSelected
                          ? 'bg-[#3B50E8]/[0.08] dark:bg-[#3B82F6]/[0.14]'
                          : 'hover:bg-white/40 dark:hover:bg-white/[0.03]'
                      }`
                }
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {!compact && selectionMode && (
                    <span
                      role="checkbox"
                      aria-checked={isSelected}
                      aria-label={displayTitle}
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-[#3B50E8] dark:bg-[#3B82F6] text-white shadow-[0_4px_12px_rgba(59,80,232,0.35)] scale-105'
                          : 'border-2 border-[#CBD5E1] dark:border-white/30 bg-white/70 dark:bg-white/[0.06]'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                    </span>
                  )}

                  {(() => {
                    const matchedCustom = item.customCategoryId
                      ? customCategoryMap.get(item.customCategoryId)
                      : undefined;
                    if (matchedCustom) {
                      return (
                        <CustomCategoryIcon
                          icon={matchedCustom.icon}
                          color={matchedCustom.color}
                        />
                      );
                    }
                    if (item.customCategoryName) {
                      return (
                        <CustomCategoryIcon icon="tag" color="#3B50E8" />
                      );
                    }
                    return (
                      <CategoryIcon
                        category={item.category}
                        title={item.title}
                        type={item.type}
                        debtId={item.debtId}
                        accountScope={item.accountScope}
                      />
                    );
                  })()}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                      {displayTitle}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                      {dateTimeText}
                      {accountScope === 'both' && ` · ${scopeLabel}`}
                      {!compact && (
                        <>
                          {' '}
                          ·{' '}
                          {isAllowance
                            ? t.ledger.typeAllowance
                            : (item.customCategoryId
                                ? customCategoryMap.get(item.customCategoryId)?.name
                                : undefined) ||
                              item.customCategoryName ||
                              getScopedCategoryLabel(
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

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <span
                    className={`font-num font-semibold whitespace-nowrap ${
                      hideAmounts
                        ? 'text-xs sm:text-sm tracking-tight'
                        : 'text-sm sm:text-[15px]'
                    } ${
                      isNeutral
                        ? 'text-[#4F46E5] dark:text-[#818CF8]'
                        : isPositive
                          ? 'text-[#16A34A] dark:text-[#22C55E]'
                          : 'text-[#EF4444] dark:text-[#E2E8F0]'
                    }`}
                  >
                    {hideAmounts ? MASKED_TAKA : amountFormatted}
                  </span>

                  {/* Row Actions (hidden in Home compact view and while Multi-Select is active; inline Delete hidden on mobile) */}
                  {!compact &&
                    !selectionMode &&
                    (isConfirming ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleConfirmDelete(item.id);
                          }}
                          disabled={isDeleting}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-[#EF4444] hover:bg-red-600 rounded-full cursor-pointer"
                        >
                          {isDeleting
                            ? t.ledger.deleting
                            : t.ledger.confirmDelete}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(null);
                          }}
                          disabled={isDeleting}
                          className="px-2 py-1 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                        >
                          {t.ledger.cancel}
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit(item);
                          }}
                          aria-label={`${displayTitle} ${t.ledger.editBtn}`}
                          className="w-9 h-9 flex items-center justify-center text-[#94A3B8] dark:text-[#64748B] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(item.id);
                          }}
                          aria-label={`${displayTitle} ${t.ledger.deleteBtn}`}
                          className="max-lg:hidden w-9 h-9 flex items-center justify-center text-[#94A3B8] dark:text-[#64748B] hover:text-[#EF4444] dark:hover:text-[#F87171] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#EF4444]/15 rounded-full transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            );
          })}

          {/* 11th Row Button ('See All') when Home Recent Transactions reaches 10 items */}
          {showBottomSeeAllCard && onSeeAllClick && (
            <button
              type="button"
              onClick={onSeeAllClick}
              className="w-full text-left group liquid-tx-row rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-10 h-10 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
                  style={glassBadgeStyle('#3B50E8', '#E0E7FF')}
                  aria-hidden="true"
                >
                  <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                    {t.ledger.seeAll}
                  </p>
                  {filtered.length > 10 && (
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                      {t.ledger.seeAllSubtitleMore(
                        formatNum(filtered.length - 10, lang)
                      )}
                    </p>
                  )}
                </div>
              </div>

              <ChevronRight
                className="w-4 h-4 text-[#3B50E8] dark:text-[#60A5FA] group-hover:translate-x-0.5 transition-transform shrink-0"
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      )}

      {/* Mobile Floating Multi-Select Action Bar (Portaled above Bottom Dock while Selection Mode is active) */}
      {!compact &&
        selectionMode &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="lg:hidden fixed bottom-[max(6.85rem,calc(var(--app-safe-bottom)+6.6rem))] inset-x-2.5 z-[45] flex justify-center pointer-events-none">
            <div className="pointer-events-auto liquid-modal rounded-full px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-1.5 sm:gap-2 shadow-[0_14px_34px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_38px_rgba(0,0,0,0.65)] max-w-full overflow-hidden">
              <button
                type="button"
                onClick={exitSelectionMode}
                disabled={bulkDeleting}
                aria-label={t.ledger.cancel}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white bg-black/[0.04] dark:bg-white/[0.08] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              <span className="text-[11px] sm:text-xs font-semibold font-num text-[#0F172A] dark:text-white px-0.5 sm:px-1 whitespace-nowrap truncate min-w-0">
                {t.ledger.selectedCount(formatNum(activeSelectedIds.length, lang))}
              </span>

              <button
                type="button"
                onClick={toggleSelectAll}
                disabled={bulkDeleting}
                className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] bg-[#EFF6FF] dark:bg-[#3B82F6]/15 rounded-full whitespace-nowrap cursor-pointer shrink-0"
              >
                {allFilteredSelected ? t.ledger.deselectAllBtn : t.ledger.selectAllBtn}
              </button>

              {activeSelectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleBulkDelete()}
                  disabled={bulkDeleting}
                  className={`inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold text-white rounded-full whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                    confirmBulkDelete ? 'bg-[#DC2626]' : 'bg-[#EF4444]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {bulkDeleting
                      ? t.ledger.deleting
                      : confirmBulkDelete
                        ? t.ledger.confirmDeleteSelected(
                            formatNum(activeSelectedIds.length, lang)
                          )
                        : t.ledger.deleteSelectedBtn(
                            formatNum(activeSelectedIds.length, lang)
                          )}
                  </span>
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
