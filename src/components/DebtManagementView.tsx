import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  History,
  Search,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  BusinessPerson,
  BusinessTradeMode,
  DebtRecord,
  DebtSettlement,
} from '../types/expense';
import { formatDateLabel, formatNum, formatTaka } from '../utils/format';
import { computeDebtMetrics, roundMoney } from '../utils/ledgerMath';

interface DebtManagementViewProps {
  businessBalance: number;
  debts: DebtRecord[];
  settlements: DebtSettlement[];
  persons: BusinessPerson[];
  onBackHome: () => void;
  onOpenAddPerson: () => void;
  onOpenTrade: (mode: BusinessTradeMode, personName?: string) => void;
  onOpenSettle: (debt: DebtRecord) => void;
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

type ViewTab = 'entries' | 'people';
type DebtFilter = 'all' | 'receivable' | 'payable' | 'settled';

interface PersonAggregate {
  key: string;
  savedPersonId?: string;
  name: string;
  phone?: string;
  roleLabel?: string;
  receivableDue: number;
  payableDue: number;
  profitTotal: number;
  count: number;
}

export function DebtManagementView({
  businessBalance,
  debts,
  settlements,
  persons,
  onBackHome,
  onOpenAddPerson,
  onOpenTrade,
  onOpenSettle,
  onDeleteDebt,
  onDeleteSettlement,
  onDeletePerson,
}: DebtManagementViewProps) {
  const { lang, t } = useI18n();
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
    return debts.filter((d) => {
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
        const hay = `${d.personName} ${d.itemTitle} ${d.note ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [debts, filter, search]);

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
        receivableDue: 0,
        payableDue: 0,
        profitTotal: 0,
        count: 0,
      };
      const due = Math.max(0, roundMoney(d.totalAmount - d.paidAmount));
      if (d.direction === 'receivable') {
        existing.receivableDue = roundMoney(existing.receivableDue + due);
        if (typeof d.costAmount === 'number') {
          existing.profitTotal = roundMoney(
            existing.profitTotal + roundMoney(d.totalAmount - d.costAmount)
          );
        }
      } else {
        existing.payableDue = roundMoney(existing.payableDue + due);
      }
      existing.count += 1;
      map.set(normKey, existing);
    }

    return Array.from(map.values())
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .sort((a, b) => {
        const diff =
          b.receivableDue + b.payableDue - (a.receivableDue + a.payableDue);
        if (diff !== 0) return diff;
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
            className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B50E8] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.debts.backHome}</span>
          </button>
          <h1 className="lg:hidden text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
            {t.debts.pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B]">
            {t.debts.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenTrade('buy')}
            className="max-sm:hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#E11D48] bg-[#FFF1F2] hover:bg-[#FFE4E6] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.debts.buyBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenTrade('sell')}
            className="max-sm:hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#059669] bg-[#ECFDF5] hover:bg-[#D1FAE5] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.debts.sellBtn}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddPerson}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14171F] hover:bg-[#1E293B] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.debts.addPersonBtn}</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-black/[0.04] rounded-[20px] p-4 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-medium text-[#64748B] truncate">
            {t.debts.kpiTotalBalance}
          </p>
          <p
            className={`font-num text-lg sm:text-xl font-bold mt-1 ${
              businessBalance >= 0 ? 'text-[#0F172A]' : 'text-[#EF4444]'
            }`}
          >
            {formatTaka(businessBalance, lang)}
          </p>
        </div>

        <div className="bg-white border border-black/[0.04] rounded-[20px] p-4 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-medium text-[#64748B] truncate">
            {t.debts.kpiReceivable}
          </p>
          <p className="font-num text-lg sm:text-xl font-bold text-[#16A34A] mt-1">
            {formatTaka(metrics.receivableDue, lang)}
          </p>
        </div>

        <div className="bg-white border border-black/[0.04] rounded-[20px] p-4 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-medium text-[#64748B] truncate">
            {t.debts.kpiPayable}
          </p>
          <p className="font-num text-lg sm:text-xl font-bold text-[#EF4444] mt-1">
            {formatTaka(metrics.payableDue, lang)}
          </p>
        </div>

        <div className="bg-white border border-black/[0.04] rounded-[20px] p-4 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-medium text-[#64748B] truncate">
            {t.debts.kpiProfit}
          </p>
          <p className="font-num text-lg sm:text-xl font-bold text-[#3B50E8] mt-1">
            {formatTaka(metrics.estimatedProfit, lang)}
          </p>
          <p className="font-num text-[11px] text-[#64748B] mt-0.5 truncate">
            {t.debts.profitRealized}: {formatTaka(metrics.realizedProfit, lang)}
          </p>
        </div>
      </div>

      {/* Toolbar: View Switch + Filters + Search */}
      <div className="bg-white border border-black/[0.04] rounded-[22px] p-4 sm:p-5 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-[#F1F5F9] rounded-full">
            <button
              type="button"
              onClick={() => setViewTab('entries')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                viewTab === 'entries'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t.debts.viewEntries}
            </button>
            <button
              type="button"
              onClick={() => setViewTab('people')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                viewTab === 'people'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.debts.viewPeople}</span>
            </button>
          </div>

          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search
              className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.debts.searchPlaceholder}
              className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.06] rounded-xl focus:outline-none focus:bg-white focus:border-[#3B50E8]"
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
                    ? 'bg-[#14171F] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content List */}
      {viewTab === 'people' ? (
        peopleAggregates.length === 0 ? (
          <div className="bg-white border border-black/[0.04] rounded-[22px] p-8 sm:p-10 text-center space-y-3 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
            <p className="text-base font-semibold text-[#0F172A]">
              {t.debts.emptyTitle}
            </p>
            <p className="text-sm text-[#64748B] max-w-md mx-auto">
              {t.debts.emptyDesc}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenAddPerson}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14171F] hover:bg-[#1E293B] rounded-full cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t.debts.addPersonBtn}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {peopleAggregates.map((person) => {
              const net = roundMoney(person.receivableDue - person.payableDue);
              return (
                <div
                  key={person.key}
                  className="bg-white border border-black/[0.04] rounded-[22px] p-5 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#0F172A] truncate">
                        {person.name}
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5 font-num truncate">
                        {person.roleLabel ? `${person.roleLabel} · ` : ''}
                        {person.phone ? `${person.phone} · ` : ''}
                        {t.debts.entriesCount(formatNum(person.count, lang))}
                        {person.profitTotal !== 0 &&
                          ` · ${t.debts.profitLabel}: ${formatTaka(person.profitTotal, lang)}`}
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
                        className="text-xs font-semibold text-[#3B50E8] hover:underline cursor-pointer"
                      >
                        {t.debts.viewPersonEntries}
                      </button>
                      {person.savedPersonId && person.count === 0 && (
                        <button
                          type="button"
                          disabled={busyId === person.savedPersonId}
                          onClick={() =>
                            void handleRemovePerson(person.savedPersonId!)
                          }
                          aria-label={t.ledger.deleteBtn}
                          className="p-1.5 text-[#94A3B8] hover:text-[#EF4444] rounded-full cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-black/[0.05]">
                    <div>
                      <span className="block text-[11px] text-[#64748B]">
                        {t.debts.personReceivableDue}
                      </span>
                      <span className="font-num text-sm font-bold text-[#16A34A]">
                        {formatTaka(person.receivableDue, lang)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#64748B]">
                        {t.debts.personPayableDue}
                      </span>
                      <span className="font-num text-sm font-bold text-[#EF4444]">
                        {formatTaka(person.payableDue, lang)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#64748B]">
                        {t.debts.personNetLabel}
                      </span>
                      <span
                        className={`font-num text-sm font-bold ${
                          net >= 0 ? 'text-[#0F172A]' : 'text-[#EF4444]'
                        }`}
                      >
                        {net > 0 ? '+' : ''}
                        {formatTaka(net, lang)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.05]">
                    <button
                      type="button"
                      onClick={() => onOpenTrade('buy', person.name)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-[#E11D48] bg-[#FFF1F2] hover:bg-[#FFE4E6] rounded-full cursor-pointer"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.debts.buyBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTrade('sell', person.name)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-[#059669] bg-[#ECFDF5] hover:bg-[#D1FAE5] rounded-full cursor-pointer"
                    >
                      <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.debts.sellBtn}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : debts.length === 0 ? (
        <div className="bg-white border border-black/[0.04] rounded-[22px] p-8 sm:p-10 text-center space-y-3 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <p className="text-base font-semibold text-[#0F172A]">
            {t.debts.emptyTitle}
          </p>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            {t.debts.emptyDesc}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-full cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{t.debts.addPersonBtn}</span>
            </button>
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
                className="bg-white border border-black/[0.04] rounded-[22px] p-4 sm:p-5 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        isReceivable
                          ? 'bg-[#DCFCE7] text-[#16A34A]'
                          : 'bg-[#FEE2E2] text-[#EF4444]'
                      }`}
                    >
                      {isReceivable ? (
                        <ArrowDownLeft className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] truncate">
                        {debt.personName} — {debt.itemTitle}
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5 truncate">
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
                      </p>
                      {hasProfit && (
                        <p className="inline-flex items-center gap-1.5 text-xs font-num font-semibold text-[#3B50E8] mt-1">
                          <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {t.debts.costLabel}{' '}
                            {formatTaka(debt.costAmount ?? 0, lang)}
                            {' · '}
                            {t.debts.sellLabel}{' '}
                            {formatTaka(debt.totalAmount, lang)}
                            {' · '}
                            {t.debts.profitLabel}{' '}
                            {dealProfit >= 0 ? '+' : ''}
                            {formatTaka(dealProfit, lang)}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="block text-[11px] text-[#64748B]">
                      {debt.status === 'settled'
                        ? t.debts.totalLabel
                        : t.debts.dueLabel}
                    </span>
                    <span
                      className={`font-num text-base sm:text-lg font-bold ${
                        debt.status === 'settled'
                          ? isReceivable
                            ? 'text-[#16A34A]'
                            : 'text-[#64748B]'
                          : isReceivable
                            ? 'text-[#16A34A]'
                            : 'text-[#EF4444]'
                      }`}
                    >
                      {formatTaka(
                        debt.status === 'settled' ? debt.totalAmount : remaining,
                        lang
                      )}
                    </span>
                  </div>
                </div>

                {/* Progress Bar & Breakdown */}
                <div className="space-y-1.5">
                  <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isReceivable ? 'bg-[#22C55E]' : 'bg-[#3B50E8]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-num text-[#64748B]">
                    <span>
                      {t.debts.paidLabel}: {formatTaka(debt.paidAmount, lang)}
                    </span>
                    <span>
                      {t.debts.totalLabel}: {formatTaka(debt.totalAmount, lang)}
                    </span>
                  </div>
                </div>

                {/* Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.05]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : debt.id)
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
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
                          className="px-2 py-1 text-[11px] text-[#64748B] cursor-pointer"
                        >
                          {t.ledger.cancel}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(debt.id)}
                        aria-label={t.ledger.deleteBtn}
                        className="p-1.5 text-[#94A3B8] hover:text-[#EF4444] rounded-full transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {debt.status !== 'settled' && (
                    <button
                      type="button"
                      onClick={() => onOpenSettle(debt)}
                      className={`px-4 py-2 text-xs font-semibold text-white rounded-full transition-colors cursor-pointer ${
                        isReceivable
                          ? 'bg-[#16A34A] hover:bg-[#15803D]'
                          : 'bg-[#14171F] hover:bg-[#1E293B]'
                      }`}
                    >
                      {isReceivable ? t.debts.collectBtn : t.debts.payBackBtn}
                    </button>
                  )}
                </div>

                {/* Expandable Installment History */}
                {isExpanded && (
                  <div className="pt-2 border-t border-black/[0.05] space-y-2">
                    {history.length === 0 ? (
                      <p className="text-xs text-[#94A3B8]">{t.debts.noHistory}</p>
                    ) : (
                      history.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-2 bg-[#F8FAFC] rounded-xl px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#0F172A] truncate">
                              {formatDateLabel(s.settlementDate, lang)} ·{' '}
                              {t.paymentMethods[s.paymentMethod]}
                              {s.affectWallet
                                ? ` · ${t.debts.walletUpdatedTag}`
                                : ''}
                            </p>
                            {s.note && (
                              <p className="text-[11px] text-[#64748B] truncate">
                                {s.note}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-num font-semibold ${
                                isReceivable ? 'text-[#16A34A]' : 'text-[#EF4444]'
                              }`}
                            >
                              {isReceivable ? '+' : '-'}
                              {formatTaka(s.amount, lang)}
                            </span>
                            <button
                              type="button"
                              disabled={busyId === s.id}
                              onClick={() => void handleUndoSettlement(debt, s)}
                              aria-label={t.ledger.deleteBtn}
                              className="p-1 text-[#94A3B8] hover:text-[#EF4444] rounded-full cursor-pointer"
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
