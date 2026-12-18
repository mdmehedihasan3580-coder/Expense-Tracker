import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { useTheme } from '../theme/theme';
import {
  BusinessPerson,
  BusinessTradeMode,
  DebtRecord,
  DebtSettlement,
  PersonFifoPaymentTarget,
} from '../types/expense';
import {
  formatDateLabel,
  formatNum,
  formatTaka,
  MASKED_TAKA,
} from '../utils/format';
import {
  compareDebtsNewestFirst,
  computeDebtMetrics,
  roundMoney,
} from '../utils/ledgerMath';
import {
  localizeDebtItemTitle,
  localizeDebtPersonName,
} from '../utils/localizeRecordText';
import { glassBadgeStyle } from '../utils/glassBadge';

interface DebtManagementViewProps {
  scopeMode?: 'business' | 'personal';
  businessBalance: number;
  debts: DebtRecord[];
  settlements: DebtSettlement[];
  persons: BusinessPerson[];
  onBackHome: () => void;
  onOpenAddPerson: () => void;
  onOpenAddPersonalDebt?: () => void;
  onOpenTrade: (mode: BusinessTradeMode, personName?: string) => void;
  onOpenSettle: (debt: DebtRecord) => void;
  onOpenPersonPayment?: (target: PersonFifoPaymentTarget) => void;
  onDeleteDebt: (
    debt: DebtRecord,
    relatedSettlements: DebtSettlement[]
  ) => Promise<void>;
  onDeleteSettlement: (
    debt: DebtRecord,
    settlement: DebtSettlement
  ) => Promise<void>;
  onDeletePerson: (personId: string) => Promise<void>;
}

type ViewTab = 'entries' | 'people' | 'payment';
type DebtFilter = 'all' | 'receivable' | 'payable' | 'settled';

interface PersonAggregate {
  key: string;
  savedPersonId?: string;
  name: string;
  phone?: string;
  roleLabel?: string;
  buyTotal: number;
  sellTotal: number;
  receivableDue: number;
  payableDue: number;
  profitTotal: number;
  count: number;
}

export function DebtManagementView({
  scopeMode = 'business',
  businessBalance,
  debts,
  settlements,
  persons,
  onBackHome,
  onOpenAddPerson,
  onOpenAddPersonalDebt,
  onOpenTrade,
  onOpenSettle,
  onOpenPersonPayment,
  onDeleteDebt,
  onDeleteSettlement,
  onDeletePerson,
}: DebtManagementViewProps) {
  const isPersonalMode = scopeMode === 'personal';
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();
  const [viewTab, setViewTab] = useState<ViewTab>('entries');
  const [filter, setFilter] = useState<DebtFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const metrics = useMemo(() => computeDebtMetrics(debts), [debts]);

  const settlementsByDebt = useMemo(() => {
    const map = new Map<string, DebtSettlement[]>();
    for (const s of settlements) {
      const list = map.get(s.debtId) ?? [];
      list.push(s);
      map.set(s.debtId, list);
    }
    return map;
  }, [settlements]);

  const filteredDebts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return debts
      .filter((d) => {
        if (
          filter === 'receivable' &&
          (d.direction !== 'receivable' || d.status === 'settled')
        ) {
          return false;
        }
        if (
          filter === 'payable' &&
          (d.direction !== 'payable' || d.status === 'settled')
        ) {
          return false;
        }
        if (filter === 'settled' && d.status !== 'settled') {
          return false;
        }
        if (q) {
          const locPerson = localizeDebtPersonName(d.personName, lang);
          const locItem = localizeDebtItemTitle(d.itemTitle, lang);
          const hay = `${d.personName} ${locPerson} ${d.itemTitle} ${locItem} ${d.note ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(compareDebtsNewestFirst);
  }, [debts, filter, search, lang]);

  const peopleAggregates = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, PersonAggregate>();

    const roleText = (role: BusinessPerson['role']) => {
      if (role === 'customer') return t.personModal.roleCustomer;
      if (role === 'supplier') return t.personModal.roleSupplier;
      return t.personModal.roleBoth;
    };

    for (const p of persons) {
      const cleanName = p.name.trim();
      const normKey = cleanName.toLowerCase();
      if (!normKey) continue;
      map.set(normKey, {
        key: normKey,
        savedPersonId: p.id,
        name: cleanName,
        phone: p.phone,
        roleLabel: roleText(p.role),
        buyTotal: 0,
        sellTotal: 0,
        receivableDue: 0,
        payableDue: 0,
        profitTotal: 0,
        count: 0,
      });
    }

    for (const d of debts) {
      const cleanName = d.personName.trim();
      const isCashPlaceholder =
        cleanName === 'নগদ ক্রয়' ||
        cleanName === 'নগদ বিক্রি' ||
        cleanName === 'Cash Purchase' ||
        cleanName === 'Cash Sale';
      if (isCashPlaceholder && !map.has(cleanName.toLowerCase())) {
        continue;
      }

      const normKey = cleanName.toLowerCase();
      const existing = map.get(normKey) ?? {
        key: normKey,
        name: cleanName,
        buyTotal: 0,
        sellTotal: 0,
        receivableDue: 0,
        payableDue: 0,
        profitTotal: 0,
        count: 0,
      };
      const due = Math.max(0, roundMoney(d.totalAmount - d.paidAmount));
      if (d.direction === 'receivable') {
        existing.sellTotal = roundMoney(existing.sellTotal + d.totalAmount);
        existing.receivableDue = roundMoney(existing.receivableDue + due);
        if (typeof d.costAmount === 'number') {
          existing.profitTotal = roundMoney(
            existing.profitTotal + roundMoney(d.totalAmount - d.costAmount)
          );
        }
      } else {
        existing.buyTotal = roundMoney(existing.buyTotal + d.totalAmount);
        existing.payableDue = roundMoney(existing.payableDue + due);
      }
      existing.count += 1;
      map.set(normKey, existing);
    }

    return Array.from(map.values())
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .sort((a, b) => {
        const dueDiff =
          b.receivableDue + b.payableDue - (a.receivableDue + a.payableDue);
        if (dueDiff !== 0) return dueDiff;
        const volDiff = b.buyTotal + b.sellTotal - (a.buyTotal + a.sellTotal);
        if (volDiff !== 0) return volDiff;
        return a.name.localeCompare(b.name);
      });
  }, [debts, persons, search, t.personModal]);

  const handleConfirmDeleteDebt = async (debt: DebtRecord) => {
    setBusyId(debt.id);
    try {
      await onDeleteDebt(debt, settlementsByDebt.get(debt.id) ?? []);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleUndoSettlement = async (
    debt: DebtRecord,
    settlement: DebtSettlement
  ) => {
    setBusyId(settlement.id);
    try {
      await onDeleteSettlement(debt, settlement);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemovePerson = async (personId: string) => {
    setBusyId(personId);
    try {
      await onDeletePerson(personId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackHome}
            className={`${isPersonalMode ? 'inline-flex' : 'lg:hidden inline-flex'} items-center gap-1.5 text-xs font-semibold text-[#3B50E8] dark:text-[#60A5FA] hover:underline cursor-pointer`}
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.debts.backHome}</span>
          </button>
          <h1
            className={`${isPersonalMode ? '' : 'lg:hidden'} text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F5F5F7]`}
          >
            {isPersonalMode ? t.personalDebts.sectionTitle : t.debts.pageTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPersonalMode ? (
            onOpenAddPersonalDebt && (
              <button
                type="button"
                onClick={onOpenAddPersonalDebt}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-[#0F172A] bg-[#14171F] dark:bg-[#F8FAFC] hover:bg-[#1E293B] dark:hover:bg-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.personalDebts.addBtn}</span>
              </button>
            )
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenTrade('buy')}
                className="max-sm:hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#E11D48] dark:text-[#FB7185] bg-[#FFF1F2] dark:bg-[#F43F5E]/15 hover:bg-[#FFE4E6] dark:hover:bg-[#F43F5E]/25 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.debts.buyBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenTrade('sell')}
                className="max-sm:hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#059669] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-[#10B981]/15 hover:bg-[#D1FAE5] dark:hover:bg-[#10B981]/25 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.debts.sellBtn}</span>
              </button>
              <button
                type="button"
                onClick={onOpenAddPerson}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-[#0F172A] bg-[#14171F] dark:bg-[#F8FAFC] hover:bg-[#1E293B] dark:hover:bg-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.debts.addPersonBtn}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      {isPersonalMode ? (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="liquid-card rounded-[20px] p-3 sm:p-4">
            <p className="text-[10.5px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.personalDebts.receivableLabel}
            </p>
            <p
              className={`font-num font-bold text-[#16A34A] dark:text-[#4ADE80] mt-1 ${
                hideAmounts
                  ? 'text-[10.5px] min-[390px]:text-xs sm:text-base lg:text-lg tracking-tight whitespace-nowrap'
                  : 'text-lg sm:text-xl'
              }`}
            >
              {hideAmounts
                ? MASKED_TAKA
                : formatTaka(metrics.receivableDue, lang)}
            </p>
          </div>
          <div className="liquid-card rounded-[20px] p-3 sm:p-4">
            <p className="text-[10.5px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.personalDebts.payableLabel}
            </p>
            <p
              className={`font-num font-bold text-[#EF4444] dark:text-[#F87171] mt-1 ${
                hideAmounts
                  ? 'text-[10.5px] min-[390px]:text-xs sm:text-base lg:text-lg tracking-tight whitespace-nowrap'
                  : 'text-lg sm:text-xl'
              }`}
            >
              {hideAmounts ? MASKED_TAKA : formatTaka(metrics.payableDue, lang)}
            </p>
          </div>
          <div className="liquid-card rounded-[20px] p-3 sm:p-4">
            <p className="text-[10.5px] sm:text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.personalDebts.netLabel}
            </p>
            <p
              className={`font-num font-bold mt-1 ${
                hideAmounts
                  ? 'text-[10.5px] min-[390px]:text-xs sm:text-base lg:text-lg tracking-tight whitespace-nowrap'
                  : 'text-lg sm:text-xl'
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
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="liquid-card rounded-[20px] p-4">
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.debts.kpiTotalBalance}
            </p>
            <p
              className={`font-num font-bold mt-1 ${
                hideAmounts
                  ? 'text-sm sm:text-base lg:text-lg tracking-tight whitespace-nowrap'
                  : 'text-lg sm:text-xl'
              } ${
                businessBalance >= 0
                  ? 'text-[#0F172A] dark:text-[#F5F5F7]'
                  : 'text-[#EF4444] dark:text-[#F87171]'
              }`}
            >
              {hideAmounts ? MASKED_TAKA : formatTaka(businessBalance, lang)}
            </p>
          </div>

          <div className="liquid-card rounded-[20px] p-4">
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.debts.kpiReceivable}
            </p>
            <p
              className={`font-num font-bold text-[#16A34A] dark:text-[#4ADE80] mt-1 ${
                hideAmounts
                  ? 'text-sm sm:text-base lg:text-lg tracking-tight whitespace-nowrap'
                  : 'text-lg sm:text-xl'
              }`}
            >
              {hideAmounts
                ? MASKED_TAKA
                : formatTaka(metrics.receivableDue, lang)}
            </p>
          </div>

          <div className="liquid-card rounded-[20px] p-4">
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.debts.kpiPayable}
            </p>
            <p
              className={`font-num font-bold text-[#EF4444] dark:text-[#F87171] mt-1 ${
                hideAmounts
                  ? 'text-sm sm:text-base lg:text-lg tracking-tight whitespace-nowrap'
                  : 'text-lg sm:text-xl'
              }`}
            >
              {hideAmounts ? MASKED_TAKA : formatTaka(metrics.payableDue, lang)}
            </p>
          </div>

          <div className="liquid-card rounded-[20px] p-4">
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {t.debts.kpiProfit}
            </p>
            <p
              className={`font-num font-bold text-[#3B50E8] dark:text-[#60A5FA] mt-1 ${
                hideAmounts
                  ? 'text-sm sm:text-base lg:text-lg tracking-tight whitespace-nowrap'
                  : 'text-lg sm:text-xl'
              }`}
            >
              {hideAmounts
                ? MASKED_TAKA
                : formatTaka(metrics.estimatedProfit, lang)}
            </p>
            <p
              className={`font-num text-[#64748B] dark:text-[#94A3B8] mt-0.5 ${
                hideAmounts
                  ? 'text-[10px] sm:text-[11px] tracking-tight whitespace-nowrap'
                  : 'text-[11px] truncate'
              }`}
            >
              {t.debts.profitRealized}:{' '}
              {hideAmounts
                ? MASKED_TAKA
                : formatTaka(metrics.realizedProfit, lang)}
            </p>
          </div>
        </div>
      )}

      {/* Toolbar: View Switch + Filters + Search */}
      <div className="liquid-card rounded-[22px] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!isPersonalMode && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 liquid-subcard rounded-full">
                <button
                  type="button"
                  onClick={() => setViewTab('entries')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                    viewTab === 'entries'
                      ? 'bg-white dark:bg-[#2C313F] text-[#0F172A] dark:text-white shadow-xs dark:shadow-none'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {t.debts.viewEntries}
                </button>
                <button
                  type="button"
                  onClick={() => setViewTab('people')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                    viewTab === 'people'
                      ? 'bg-white dark:bg-[#2C313F] text-[#0F172A] dark:text-white shadow-xs dark:shadow-none'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.debts.viewPeople}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setViewTab('payment')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  viewTab === 'payment'
                    ? 'bg-[#14171F] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A] shadow-xs dark:shadow-none'
                    : 'liquid-subcard text-[#334155] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.debts.viewPayment}</span>
              </button>
            </div>
          )}

          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search
              className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.debts.searchPlaceholder}
              className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] liquid-subcard rounded-xl focus:outline-none"
            />
          </div>
        </div>

        {viewTab === 'entries' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {(
              [
                ['all', t.debts.filterAll],
                ['receivable', t.debts.filterReceivable],
                ['payable', t.debts.filterPayable],
                ['settled', t.debts.filterSettled],
              ] as [DebtFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-[#14171F] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A]'
                    : 'bg-[#F1F5F9] dark:bg-[#1F2430] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content List */}
      {viewTab === 'people' || viewTab === 'payment' ? (
        peopleAggregates.length === 0 ? (
          <div className="liquid-card rounded-[22px] p-8 sm:p-10 text-center space-y-3">
            <p className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
              {t.debts.emptyTitle}
            </p>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
              {t.debts.emptyDesc}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenAddPerson}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-[#0F172A] bg-[#14171F] dark:bg-[#F8FAFC] hover:bg-[#1E293B] dark:hover:bg-white rounded-full cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t.debts.addPersonBtn}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {peopleAggregates.map((person) => {
              const isPaymentTab = viewTab === 'payment';
              return (
                <div
                  key={person.key}
                  className="liquid-card rounded-[22px] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                        {person.name}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 font-num truncate">
                        {person.roleLabel ? `${person.roleLabel} · ` : ''}
                        {person.phone ? `${person.phone} · ` : ''}
                        {t.debts.entriesCount(formatNum(person.count, lang))}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSearch(person.name);
                          setFilter('all');
                          setViewTab('entries');
                        }}
                        className="text-xs font-semibold text-[#3B50E8] dark:text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        {t.debts.viewPersonEntries}
                      </button>
                      {!isPaymentTab && person.savedPersonId && person.count === 0 && (
                        <button
                          type="button"
                          disabled={busyId === person.savedPersonId}
                          onClick={() =>
                            void handleRemovePerson(person.savedPersonId!)
                          }
                          aria-label={t.ledger.deleteBtn}
                          className="p-1.5 text-[#94A3B8] dark:text-[#64748B] hover:text-[#EF4444] dark:hover:text-[#F87171] rounded-full cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 3 Core Profile Summary Sections */}
                  <div className="space-y-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
                    {/* 1. Total Buy & Sell */}
                    <div className="liquid-subcard rounded-2xl px-3.5 py-2.5">
                      <p className="text-[10.5px] font-semibold text-[#64748B] dark:text-[#94A3B8] truncate">
                        {t.debts.personBuySellTitle}
                      </p>
                      <div className="grid grid-cols-2 gap-3 mt-1.5">
                        <div className="min-w-0">
                          <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {t.debts.personTotalBuy}
                          </span>
                          <span
                            className={`font-num font-bold text-[#E11D48] dark:text-[#FB7185] block mt-0.5 ${
                              hideAmounts
                                ? 'text-xs sm:text-sm tracking-tight whitespace-nowrap'
                                : 'text-sm sm:text-[15px]'
                            }`}
                          >
                            {hideAmounts
                              ? MASKED_TAKA
                              : formatTaka(person.buyTotal, lang)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {t.debts.personTotalSell}
                          </span>
                          <span
                            className={`font-num font-bold text-[#059669] dark:text-[#34D399] block mt-0.5 ${
                              hideAmounts
                                ? 'text-xs sm:text-sm tracking-tight whitespace-nowrap'
                                : 'text-sm sm:text-[15px]'
                            }`}
                          >
                            {hideAmounts
                              ? MASKED_TAKA
                              : formatTaka(person.sellTotal, lang)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 2. Receivable & Payable */}
                    <div className="liquid-subcard rounded-2xl px-3.5 py-2.5">
                      <p className="text-[10.5px] font-semibold text-[#64748B] dark:text-[#94A3B8] truncate">
                        {t.debts.personDueTitle}
                      </p>
                      <div className="grid grid-cols-2 gap-3 mt-1.5">
                        <div className="min-w-0">
                          <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {t.debts.personReceivableDue}
                          </span>
                          <span
                            className={`font-num font-bold text-[#16A34A] dark:text-[#4ADE80] block mt-0.5 ${
                              hideAmounts
                                ? 'text-xs sm:text-sm tracking-tight whitespace-nowrap'
                                : 'text-sm sm:text-[15px]'
                            }`}
                          >
                            {hideAmounts
                              ? MASKED_TAKA
                              : formatTaka(person.receivableDue, lang)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {t.debts.personPayableDue}
                          </span>
                          <span
                            className={`font-num font-bold text-[#EF4444] dark:text-[#F87171] block mt-0.5 ${
                              hideAmounts
                                ? 'text-xs sm:text-sm tracking-tight whitespace-nowrap'
                                : 'text-sm sm:text-[15px]'
                            }`}
                          >
                            {hideAmounts
                              ? MASKED_TAKA
                              : formatTaka(person.payableDue, lang)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 3. Total Profit */}
                    <div className="liquid-subcard rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] truncate">
                        <TrendingUp
                          className="w-3.5 h-3.5 text-[#3B50E8] dark:text-[#60A5FA] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{t.debts.personTotalProfit}</span>
                      </span>
                      <span
                        className={`font-num font-bold shrink-0 ${
                          hideAmounts
                            ? 'text-xs sm:text-sm tracking-tight whitespace-nowrap'
                            : 'text-sm sm:text-[15px]'
                        } ${
                          person.profitTotal >= 0
                            ? 'text-[#3B50E8] dark:text-[#60A5FA]'
                            : 'text-[#EF4444] dark:text-[#F87171]'
                        }`}
                      >
                        {hideAmounts
                          ? MASKED_TAKA
                          : formatTaka(person.profitTotal, lang)}
                      </span>
                    </div>
                  </div>

                  {isPaymentTab ? (
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
                      {person.payableDue > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPersonPayment?.({
                              personName: person.name,
                              direction: 'payable',
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-full transition-colors cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.debts.personPaymentPayBtn}</span>
                        </button>
                      )}
                      {person.receivableDue > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPersonPayment?.({
                              personName: person.name,
                              direction: 'receivable',
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#16A34A] hover:bg-[#15803D] rounded-full transition-colors cursor-pointer"
                        >
                          <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.debts.personPaymentCollectBtn}</span>
                        </button>
                      )}
                      {person.receivableDue <= 0 && person.payableDue <= 0 && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#16A34A] dark:text-[#4ADE80] bg-[#ECFDF5] dark:bg-[#10B981]/12 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.debts.personAllSettledBadge}</span>
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
                      <button
                        type="button"
                        onClick={() => onOpenTrade('buy', person.name)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-[#E11D48] dark:text-[#FB7185] bg-[#FFF1F2] dark:bg-[#F43F5E]/15 hover:bg-[#FFE4E6] dark:hover:bg-[#F43F5E]/25 rounded-full cursor-pointer"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.debts.buyBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTrade('sell', person.name)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-[#059669] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-[#10B981]/15 hover:bg-[#D1FAE5] dark:hover:bg-[#10B981]/25 rounded-full cursor-pointer"
                      >
                        <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.debts.sellBtn}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : debts.length === 0 ? (
        <div className="liquid-card rounded-[22px] p-8 sm:p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
            {isPersonalMode ? t.personalDebts.emptyTitle : t.debts.emptyTitle}
          </p>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
            {isPersonalMode ? t.personalDebts.emptyDesc : t.debts.emptyDesc}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {isPersonalMode ? (
              onOpenAddPersonalDebt && (
                <button
                  type="button"
                  onClick={onOpenAddPersonalDebt}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-[#0F172A] bg-[#14171F] dark:bg-[#F8FAFC] hover:opacity-90 rounded-full cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.personalDebts.addBtn}</span>
                </button>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenTrade('buy')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#F43F5E] hover:bg-[#E11D48] rounded-full cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{t.debts.buyBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTrade('sell')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#10B981] hover:bg-[#059669] rounded-full cursor-pointer"
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>{t.debts.sellBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAddPerson}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F5F5F7] bg-[#F1F5F9] dark:bg-[#1F2430] hover:bg-[#E2E8F0] dark:hover:bg-[#2A3040] rounded-full cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t.debts.addPersonBtn}</span>
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredDebts.map((debt) => {
            const isReceivable = debt.direction === 'receivable';
            const remaining = Math.max(
              0,
              roundMoney(debt.totalAmount - debt.paidAmount)
            );
            const pct =
              debt.totalAmount > 0
                ? Math.min(
                    100,
                    Math.round((debt.paidAmount / debt.totalAmount) * 100)
                  )
                : 0;
            const history = settlementsByDebt.get(debt.id) ?? [];
            const isExpanded = expandedId === debt.id;
            const isConfirmingDel = confirmDeleteId === debt.id;
            const hasProfit =
              isReceivable && typeof debt.costAmount === 'number';
            const dealProfit = hasProfit
              ? roundMoney(debt.totalAmount - (debt.costAmount ?? 0))
              : 0;

            return (
              <div
                key={debt.id}
                className="liquid-card rounded-[22px] p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
                      style={
                        isReceivable
                          ? glassBadgeStyle('#16A34A', '#DCFCE7')
                          : glassBadgeStyle('#EF4444', '#FEE2E2')
                      }
                      aria-hidden="true"
                    >
                      {isReceivable ? (
                        <ArrowDownLeft className="w-5 h-5" strokeWidth={1.9} />
                      ) : (
                        <ArrowUpRight className="w-5 h-5" strokeWidth={1.9} />
                      )}
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                        {localizeDebtPersonName(debt.personName, lang)} —{' '}
                        {localizeDebtItemTitle(debt.itemTitle, lang)}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                        {isReceivable
                          ? t.debts.dirReceivable
                          : t.debts.dirPayable}
                        {' · '}
                        {formatDateLabel(debt.debtDate, lang)}
                        {' · '}
                        {debt.status === 'settled'
                          ? t.debts.statusSettled
                          : debt.status === 'partial'
                            ? t.debts.statusPartial
                            : t.debts.statusOpen}
                        {debt.fundingSource === 'budget'
                          ? ` · ${t.debts.sourceBudgetBadge}`
                          : debt.fundingSource === 'savings'
                            ? ` · ${t.debts.sourceSavingsBadge(debt.linkedSavingsGoalTitle)}`
                            : debt.fundingSource === 'other'
                              ? ` · ${t.debts.sourceOtherBadge}`
                              : ''}
                      </p>
                      {hasProfit && (
                        <p
                          className={`flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-num font-semibold text-[#3B50E8] dark:text-[#60A5FA] mt-1 ${
                            hideAmounts ? 'text-[11px] sm:text-xs tracking-tight' : 'text-xs'
                          }`}
                        >
                          <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="whitespace-nowrap">
                            {t.debts.costLabel}{' '}
                            {hideAmounts
                              ? MASKED_TAKA
                              : formatTaka(debt.costAmount ?? 0, lang)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">
                            {t.debts.sellLabel}{' '}
                            {hideAmounts
                              ? MASKED_TAKA
                              : formatTaka(debt.totalAmount, lang)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">
                            {t.debts.profitLabel}{' '}
                            {hideAmounts
                              ? MASKED_TAKA
                              : `${dealProfit >= 0 ? '+' : ''}${formatTaka(dealProfit, lang)}`}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      {debt.status === 'settled'
                        ? t.debts.totalLabel
                        : t.debts.dueLabel}
                    </span>
                    <span
                      className={`font-num font-bold whitespace-nowrap ${
                        hideAmounts
                          ? 'text-sm sm:text-base tracking-tight'
                          : 'text-base sm:text-lg'
                      } ${
                        debt.status === 'settled'
                          ? isReceivable
                            ? 'text-[#16A34A] dark:text-[#4ADE80]'
                            : 'text-[#64748B] dark:text-[#94A3B8]'
                          : isReceivable
                            ? 'text-[#16A34A] dark:text-[#4ADE80]'
                            : 'text-[#EF4444] dark:text-[#F87171]'
                      }`}
                    >
                      {hideAmounts
                        ? MASKED_TAKA
                        : formatTaka(
                            debt.status === 'settled'
                              ? debt.totalAmount
                              : remaining,
                            lang
                          )}
                    </span>
                  </div>
                </div>

                {/* Progress Bar & Breakdown */}
                <div className="space-y-1.5">
                  <div className="w-full h-2 bg-[#F1F5F9] dark:bg-[#1F2430] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isReceivable ? 'bg-[#22C55E]' : 'bg-[#3B50E8]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div
                    className={`flex items-center justify-between gap-2 font-num text-[#64748B] dark:text-[#94A3B8] ${
                      hideAmounts ? 'text-[10px] sm:text-[11px] tracking-tight' : 'text-[11px]'
                    }`}
                  >
                    <span className="whitespace-nowrap">
                      {t.debts.paidLabel}:{' '}
                      {hideAmounts
                        ? MASKED_TAKA
                        : formatTaka(debt.paidAmount, lang)}
                    </span>
                    <span className="whitespace-nowrap">
                      {t.debts.totalLabel}:{' '}
                      {hideAmounts
                        ? MASKED_TAKA
                        : formatTaka(debt.totalAmount, lang)}
                    </span>
                  </div>
                </div>

                {/* Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : debt.id)
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {t.debts.historyBtn} ({formatNum(history.length, lang)})
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {isConfirmingDel ? (
                      <div className="inline-flex items-center gap-1.5 ml-2">
                        <button
                          type="button"
                          onClick={() => void handleConfirmDeleteDebt(debt)}
                          disabled={busyId === debt.id}
                          className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#EF4444] rounded-full cursor-pointer"
                        >
                          {t.ledger.confirmDelete}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-[11px] text-[#64748B] dark:text-[#94A3B8] cursor-pointer"
                        >
                          {t.ledger.cancel}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(debt.id)}
                        aria-label={t.ledger.deleteBtn}
                        className="p-1.5 text-[#94A3B8] dark:text-[#64748B] hover:text-[#EF4444] dark:hover:text-[#F87171] rounded-full transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {debt.status !== 'settled' && (
                    <button
                      type="button"
                      onClick={() => onOpenSettle(debt)}
                      className={`px-4 py-2 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                        isReceivable
                          ? 'text-white bg-[#16A34A] hover:bg-[#15803D]'
                          : 'text-white dark:text-[#0F172A] bg-[#14171F] dark:bg-[#F8FAFC] hover:bg-[#1E293B] dark:hover:bg-white'
                      }`}
                    >
                      {isReceivable ? t.debts.collectBtn : t.debts.payBackBtn}
                    </button>
                  )}
                </div>

                {/* Expandable Installment History */}
                {isExpanded && (
                  <div className="pt-2 border-t border-black/[0.05] dark:border-white/[0.07] space-y-2">
                    {history.length === 0 ? (
                      <p className="text-xs text-[#94A3B8] dark:text-[#64748B]">{t.debts.noHistory}</p>
                    ) : (
                      history.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-2 liquid-subcard rounded-xl px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#0F172A] dark:text-[#F5F5F7] truncate">
                              {formatDateLabel(s.settlementDate, lang)} ·{' '}
                              {t.paymentMethods[s.paymentMethod]}
                              {s.restoreSavings
                                ? ` · ${t.debts.savingsRestoredTag}`
                                : ''}
                              {s.affectWallet
                                ? ` · ${t.debts.walletUpdatedTag}`
                                : ''}
                            </p>
                            {s.note && (
                              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                                {s.note}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-num font-semibold whitespace-nowrap ${
                                isReceivable
                                  ? 'text-[#16A34A] dark:text-[#4ADE80]'
                                  : 'text-[#EF4444] dark:text-[#F87171]'
                              }`}
                            >
                              {hideAmounts
                                ? MASKED_TAKA
                                : `${isReceivable ? '+' : '-'}${formatTaka(s.amount, lang)}`}
                            </span>
                            <button
                              type="button"
                              disabled={busyId === s.id}
                              onClick={() => void handleUndoSettlement(debt, s)}
                              aria-label={t.ledger.deleteBtn}
                              className="p-1 text-[#94A3B8] dark:text-[#64748B] hover:text-[#EF4444] dark:hover:text-[#F87171] rounded-full cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
