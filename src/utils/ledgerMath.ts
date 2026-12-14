import {
  DebtRecord,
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

/**
 * Returns [inflow, outflow] contribution for KPI totals (Income / Expense cards).
 * Internal transfers & 'both'-mode allowances do not inflate gross income/expense.
 */
export function getTransactionFlowImpact(
  item: Expense,
  viewScope: ViewScope
): { income: number; expense: number } {
  if (item.type === 'transfer') {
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
