import {
  DebtDirection,
  DebtRecord,
  DebtStatus,
  Expense,
  PAYMENT_METHODS,
  PaymentMethod,
  ViewScope,
} from '../types/expense';

export function filterTransactionsByViewScope(
  expenses: Expense[],
  viewScope: ViewScope
): Expense[] {
  if (viewScope === 'both') return expenses;
  if (viewScope === 'business') {
    return expenses.filter((e) => e.accountScope === 'business');
  }
  return expenses.filter(
    (e) => e.accountScope === 'personal' || e.type === 'allowance'
  );
}

/**
 * Returns the signed balance delta of a single transaction inside the given ViewScope.
 * - Personal view: allowance acts as +income; business items are excluded.
 * - Business view: allowance acts as -outflow; personal items are excluded.
 * - Both view: internal transfer & allowance cancel to 0 net wealth change.
 */
export function getTransactionSignedDelta(
  item: Expense,
  viewScope: ViewScope
): number {
  if (item.type === 'transfer') return 0;

  if (item.type === 'allowance') {
    if (viewScope === 'personal') return item.amount;
    if (viewScope === 'business') return -item.amount;
    return 0;
  }

  if (viewScope !== 'both' && item.accountScope !== viewScope) {
    return 0;
  }

  return item.type === 'income' ? item.amount : -item.amount;
}

export const WALLET_ADJUSTMENT_ID_PREFIX = 'wadj_';

export function isWalletAdjustmentExpense(item: Pick<Expense, 'id'>): boolean {
  return item.id.startsWith(WALLET_ADJUSTMENT_ID_PREFIX);
}

/**
 * Returns [inflow, outflow] contribution for KPI totals (Income / Expense cards).
 * Internal transfers, 'both'-mode allowances, and manual wallet balance adjustments
 * do not inflate gross monthly income/expense.
 */
export function getTransactionFlowImpact(
  item: Expense,
  viewScope: ViewScope
): { income: number; expense: number } {
  if (item.type === 'transfer' || isWalletAdjustmentExpense(item)) {
    return { income: 0, expense: 0 };
  }

  if (item.type === 'allowance') {
    if (viewScope === 'personal') {
      return { income: item.amount, expense: 0 };
    }
    if (viewScope === 'business') {
      return { income: 0, expense: item.amount };
    }
    return { income: 0, expense: 0 };
  }

  if (viewScope !== 'both' && item.accountScope !== viewScope) {
    return { income: 0, expense: 0 };
  }

  if (item.type === 'income') {
    return { income: item.amount, expense: 0 };
  }
  return { income: 0, expense: item.amount };
}

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export interface WalletFlowSummary {
  method: PaymentMethod;
  income: number;
  expense: number;
  balance: number;
}

export function computeWalletBalances(
  expenses: Expense[],
  viewScope: ViewScope
): { wallets: WalletFlowSummary[]; totalBalance: number } {
  const totals = new Map<PaymentMethod, { income: number; expense: number }>();
  for (const pm of PAYMENT_METHODS) {
    totals.set(pm.key, { income: 0, expense: 0 });
  }

  const addIn = (method: PaymentMethod, amount: number) => {
    const b = totals.get(method) ?? { income: 0, expense: 0 };
    b.income += amount;
    totals.set(method, b);
  };

  const addOut = (method: PaymentMethod, amount: number) => {
    const b = totals.get(method) ?? { income: 0, expense: 0 };
    b.expense += amount;
    totals.set(method, b);
  };

  for (const item of expenses) {
    if (item.type === 'transfer') {
      if (viewScope !== 'both' && item.accountScope !== viewScope) continue;
      addOut(item.paymentMethod, item.amount);
      if (item.toPaymentMethod) {
        addIn(item.toPaymentMethod, item.amount);
      }
      continue;
    }

    if (item.type === 'allowance') {
      const targetMethod = item.toPaymentMethod ?? item.paymentMethod;
      if (viewScope === 'personal') {
        addIn(targetMethod, item.amount);
      } else if (viewScope === 'business') {
        addOut(item.paymentMethod, item.amount);
      } else {
        // Both combined: only affects individual wallets if source != target wallet;
        // if same shared Bank/bKash/Cash, real balance in that wallet doesn't change.
        if (targetMethod !== item.paymentMethod) {
          addOut(item.paymentMethod, item.amount);
          addIn(targetMethod, item.amount);
        }
      }
      continue;
    }

    if (viewScope !== 'both' && item.accountScope !== viewScope) continue;

    if (item.type === 'income') {
      addIn(item.paymentMethod, item.amount);
    } else {
      addOut(item.paymentMethod, item.amount);
    }
  }

  let overall = 0;
  const list: WalletFlowSummary[] = PAYMENT_METHODS.map((pm) => {
    const entry = totals.get(pm.key) ?? { income: 0, expense: 0 };
    const income = roundMoney(entry.income);
    const expense = roundMoney(entry.expense);
    const balance = roundMoney(income - expense);
    overall += balance;
    return {
      method: pm.key,
      income,
      expense,
      balance,
    };
  });

  return { wallets: list, totalBalance: roundMoney(overall) };
}

export interface DebtOverviewMetrics {
  receivableTotal: number;
  receivablePaid: number;
  receivableDue: number;
  payableTotal: number;
  payablePaid: number;
  payableDue: number;
  netDebtPosition: number;
  estimatedProfit: number;
  realizedProfit: number;
  pendingProfit: number;
  openCount: number;
}

export function computeDebtMetrics(debts: DebtRecord[]): DebtOverviewMetrics {
  let receivableTotal = 0;
  let receivablePaid = 0;
  let payableTotal = 0;
  let payablePaid = 0;
  let estimatedProfit = 0;
  let realizedProfit = 0;
  let pendingProfit = 0;
  let openCount = 0;

  for (const d of debts) {
    if (d.status !== 'settled') {
      openCount += 1;
    }

    if (d.direction === 'receivable') {
      receivableTotal += d.totalAmount;
      receivablePaid += d.paidAmount;

      if (typeof d.costAmount === 'number' && d.costAmount >= 0) {
        const profit = roundMoney(d.totalAmount - d.costAmount);
        estimatedProfit += profit;
        const collectedRatio =
          d.totalAmount > 0 ? Math.min(1, d.paidAmount / d.totalAmount) : 0;
        const realized = roundMoney(profit * collectedRatio);
        realizedProfit += realized;
        pendingProfit += roundMoney(profit - realized);
      }
    } else {
      payableTotal += d.totalAmount;
      payablePaid += d.paidAmount;
    }
  }

  const rTotal = roundMoney(receivableTotal);
  const rPaid = roundMoney(receivablePaid);
  const pTotal = roundMoney(payableTotal);
  const pPaid = roundMoney(payablePaid);
  const receivableDue = Math.max(0, roundMoney(rTotal - rPaid));
  const payableDue = Math.max(0, roundMoney(pTotal - pPaid));

  return {
    receivableTotal: rTotal,
    receivablePaid: rPaid,
    receivableDue,
    payableTotal: pTotal,
    payablePaid: pPaid,
    payableDue,
    netDebtPosition: roundMoney(receivableDue - payableDue),
    estimatedProfit: roundMoney(estimatedProfit),
    realizedProfit: roundMoney(realizedProfit),
    pendingProfit: roundMoney(pendingProfit),
    openCount,
  };
}

export function getRecordTimestampMs(createdAt: unknown): number {
  if (typeof createdAt === 'number') {
    return Number.isFinite(createdAt) ? createdAt : 0;
  }
  if (createdAt instanceof Date) {
    const ms = createdAt.getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof createdAt === 'string') {
    const ms = Date.parse(createdAt);
    return Number.isFinite(ms) ? ms : 0;
  }
  if (createdAt && typeof createdAt === 'object') {
    const obj = createdAt as {
      toMillis?: () => number;
      seconds?: unknown;
      nanoseconds?: unknown;
    };
    if (typeof obj.toMillis === 'function') {
      try {
        const ms = obj.toMillis();
        return Number.isFinite(ms) ? ms : 0;
      } catch {
        return 0;
      }
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      const nanos =
        typeof obj.nanoseconds === 'number' && Number.isFinite(obj.nanoseconds)
          ? obj.nanoseconds
          : 0;
      return obj.seconds * 1000 + Math.floor(nanos / 1_000_000);
    }
  }
  return 0;
}

/**
 * Sorts debt/trade entries so:
 * 1. Unsettled ('open' / 'partial') always appear above 'settled'.
 * 2. Within each group, the most recently added record (by createdAt) appears at the top.
 * 3. Falls back to debtDate descending, then id descending.
 */
export function compareDebtsNewestFirst(a: DebtRecord, b: DebtRecord): number {
  const aSettled = a.status === 'settled' ? 1 : 0;
  const bSettled = b.status === 'settled' ? 1 : 0;
  if (aSettled !== bSettled) return aSettled - bSettled;

  const aCreatedMs = getRecordTimestampMs(a.createdAt);
  const bCreatedMs = getRecordTimestampMs(b.createdAt);
  if (aCreatedMs !== bCreatedMs) return bCreatedMs - aCreatedMs;

  if (a.debtDate !== b.debtDate) return b.debtDate.localeCompare(a.debtDate);
  return b.id.localeCompare(a.id);
}

/**
 * Sorts open debts chronologically oldest-first (FIFO):
 * oldest debtDate first, then earliest createdAt, then id.
 */
export function compareDebtsFifoOrder(a: DebtRecord, b: DebtRecord): number {
  if (a.debtDate !== b.debtDate) return a.debtDate.localeCompare(b.debtDate);
  const aCreatedMs = getRecordTimestampMs(a.createdAt);
  const bCreatedMs = getRecordTimestampMs(b.createdAt);
  if (aCreatedMs !== bCreatedMs) return aCreatedMs - bCreatedMs;
  return a.id.localeCompare(b.id);
}

export interface FifoDebtAllocation {
  debt: DebtRecord;
  remainingBefore: number;
  allocated: number;
  nextPaid: number;
  nextStatus: DebtStatus;
  remainingAfter: number;
}

export function computeFifoAllocations(
  debts: DebtRecord[],
  personName: string,
  direction: DebtDirection,
  paymentAmount: number,
  accountScope: 'business' | 'personal' = 'business'
): {
  allocations: FifoDebtAllocation[];
  unallocated: number;
  totalAvailableDue: number;
} {
  const normName = personName.trim().toLowerCase();
  const candidates = debts
    .filter(
      (d) =>
        d.accountScope === accountScope &&
        d.direction === direction &&
        d.status !== 'settled' &&
        d.personName.trim().toLowerCase() === normName &&
        roundMoney(d.totalAmount - d.paidAmount) > 0
    )
    .sort(compareDebtsFifoOrder);

  const totalAvailableDue = roundMoney(
    candidates.reduce(
      (sum, d) => sum + Math.max(0, roundMoney(d.totalAmount - d.paidAmount)),
      0
    )
  );

  let remainingPayment = Math.max(0, roundMoney(paymentAmount));
  const allocations: FifoDebtAllocation[] = [];

  for (const debt of candidates) {
    if (remainingPayment <= 0) break;
    const debtRemaining = Math.max(0, roundMoney(debt.totalAmount - debt.paidAmount));
    if (debtRemaining <= 0) continue;

    const isFullClear = remainingPayment >= debtRemaining;
    const allocated = isFullClear ? debtRemaining : remainingPayment;
    const nextPaid = isFullClear
      ? debt.totalAmount
      : Math.min(debt.totalAmount, roundMoney(debt.paidAmount + allocated));
    const nextStatus: DebtStatus =
      nextPaid >= debt.totalAmount ? 'settled' : nextPaid <= 0 ? 'open' : 'partial';
    const remainingAfter = Math.max(0, roundMoney(debt.totalAmount - nextPaid));

    allocations.push({
      debt,
      remainingBefore: debtRemaining,
      allocated,
      nextPaid,
      nextStatus,
      remainingAfter,
    });

    remainingPayment = Math.max(0, roundMoney(remainingPayment - allocated));
  }

  return {
    allocations,
    unallocated: remainingPayment,
    totalAvailableDue,
  };
}

