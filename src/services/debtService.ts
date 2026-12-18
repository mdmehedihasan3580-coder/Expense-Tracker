import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { commitOfflineSafe, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AccountScope,
  BLUEPRINT_LIMITS,
  BusinessPerson,
  BusinessPersonInput,
  BusinessPersonRole,
  BusinessTradeInput,
  DebtCreateInput,
  DebtDirection,
  DebtFundingMode,
  DebtRecord,
  DebtSettlement,
  DebtSettlementInput,
  DebtStatus,
  Expense,
  PaymentMethod,
  PersonalFundingSource,
  PersonFifoPaymentInput,
  TradeDealInput,
} from '../types/expense';
import { getCurrentTimeString } from '../utils/format';
import {
  compareDebtsNewestFirst,
  computeFifoAllocations,
  getRecordTimestampMs,
  roundMoney,
} from '../utils/ledgerMath';
import { generateSafeId, sanitizeExpenseInput } from './expenseService';

function resolveDebtStatus(paidAmount: number, totalAmount: number): DebtStatus {
  if (paidAmount <= 0) return 'open';
  if (paidAmount >= totalAmount) return 'settled';
  return 'partial';
}

export function subscribeToDebts(
  uid: string,
  onData: (debts: DebtRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/debts`;
  const q = query(
    collection(db, 'users', uid, 'debts'),
    where('ownerId', '==', uid),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: DebtRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data({ serverTimestamps: 'estimate' });
        const totalAmount = Number(data.totalAmount ?? 0);
        const paidAmount = Number(data.paidAmount ?? 0);
        return {
          id: String(data.id ?? docSnap.id),
          ownerId: String(data.ownerId ?? uid),
          accountScope: data.accountScope === 'personal' ? 'personal' : 'business',
          direction: data.direction === 'payable' ? 'payable' : 'receivable',
          fundingMode: data.fundingMode === 'wallet' ? 'wallet' : 'credit',
          ...(data.fundingSource === 'budget' ||
          data.fundingSource === 'savings' ||
          data.fundingSource === 'other'
            ? { fundingSource: data.fundingSource as PersonalFundingSource }
            : {}),
          ...(typeof data.linkedSavingsGoalId === 'string' && data.linkedSavingsGoalId
            ? { linkedSavingsGoalId: data.linkedSavingsGoalId }
            : {}),
          ...(typeof data.linkedSavingsGoalTitle === 'string' && data.linkedSavingsGoalTitle
            ? { linkedSavingsGoalTitle: data.linkedSavingsGoalTitle }
            : {}),
          personName: String(data.personName ?? ''),
          itemTitle: String(data.itemTitle ?? ''),
          totalAmount,
          paidAmount,
          ...(typeof data.costAmount === 'number' ? { costAmount: data.costAmount } : {}),
          ...(typeof data.linkedDebtId === 'string'
            ? { linkedDebtId: data.linkedDebtId }
            : {}),
          ...(typeof data.paymentMethod === 'string'
            ? { paymentMethod: data.paymentMethod as PaymentMethod }
            : {}),
          ...(typeof data.linkedExpenseId === 'string'
            ? { linkedExpenseId: data.linkedExpenseId }
            : {}),
          debtDate: String(data.debtDate ?? ''),
          status:
            data.status === 'settled' || data.status === 'partial' || data.status === 'open'
              ? data.status
              : resolveDebtStatus(paidAmount, totalAmount),
          note: typeof data.note === 'string' ? data.note : '',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });

      items.sort(compareDebtsNewestFirst);

      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToDebtSettlements(
  uid: string,
  onData: (settlements: DebtSettlement[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/debtSettlements`;
  const q = query(
    collection(db, 'users', uid, 'debtSettlements'),
    where('ownerId', '==', uid),
    limit(300)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: DebtSettlement[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data({ serverTimestamps: 'estimate' });
        return {
          id: String(data.id ?? docSnap.id),
          ownerId: String(data.ownerId ?? uid),
          debtId: String(data.debtId ?? ''),
          accountScope: data.accountScope === 'personal' ? 'personal' : 'business',
          direction: data.direction === 'payable' ? 'payable' : 'receivable',
          amount: Number(data.amount ?? 0),
          paymentMethod: (data.paymentMethod as PaymentMethod) ?? 'cash',
          affectWallet: Boolean(data.affectWallet),
          ...(typeof data.restoreSavings === 'boolean' ? { restoreSavings: data.restoreSavings } : {}),
          ...(typeof data.linkedSavingsGoalId === 'string' && data.linkedSavingsGoalId
            ? { linkedSavingsGoalId: data.linkedSavingsGoalId }
            : {}),
          ...(typeof data.linkedExpenseId === 'string'
            ? { linkedExpenseId: data.linkedExpenseId }
            : {}),
          settlementDate: String(data.settlementDate ?? ''),
          note: typeof data.note === 'string' ? data.note : '',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });

      items.sort((a, b) => {
        const aMs = getRecordTimestampMs(a.createdAt);
        const bMs = getRecordTimestampMs(b.createdAt);
        if (aMs !== bMs) return bMs - aMs;
        if (a.settlementDate !== b.settlementDate) {
          return b.settlementDate.localeCompare(a.settlementDate);
        }
        return b.id.localeCompare(a.id);
      });

      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function addDebtRecord(
  uid: string,
  input: DebtCreateInput,
  lang: 'bn' | 'en' = 'bn'
): Promise<string> {
  const personName = input.personName.trim().slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN);
  const itemTitle = input.itemTitle.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
  const totalAmount = Math.round(Number(input.totalAmount) * 100) / 100;
  const costAmount =
    typeof input.costAmount === 'number' && Number.isFinite(input.costAmount) && input.costAmount >= 0
      ? Math.round(input.costAmount * 100) / 100
      : undefined;

  if (!personName) throw new Error('Person name is required.');
  if (!itemTitle) throw new Error('Item description is required.');
  if (!Number.isFinite(totalAmount) || totalAmount <= 0 || totalAmount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    throw new Error('Amount must be greater than 0.');
  }
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(input.debtDate)) {
    throw new Error('Invalid date.');
  }

  const debtId = generateSafeId('debt');
  const direction: DebtDirection = input.direction === 'payable' ? 'payable' : 'receivable';
  const accountScope: AccountScope = input.accountScope === 'personal' ? 'personal' : 'business';
  const requestedSource: PersonalFundingSource | undefined =
    accountScope === 'personal' && direction === 'receivable'
      ? input.fundingSource === 'budget' ||
        input.fundingSource === 'savings' ||
        input.fundingSource === 'other'
        ? input.fundingSource
        : input.fundingMode === 'wallet'
          ? 'budget'
          : 'other'
      : undefined;

  const fundingMode: DebtFundingMode =
    requestedSource === 'budget'
      ? 'wallet'
      : requestedSource === 'savings' || requestedSource === 'other'
        ? 'credit'
        : input.fundingMode === 'wallet'
          ? 'wallet'
          : 'credit';
  const paymentMethod: PaymentMethod = input.paymentMethod ?? 'cash';

  const batch = writeBatch(db);
  let linkedExpenseId: string | undefined;
  let resolvedGoalTitle: string | undefined;

  if (requestedSource === 'savings') {
    const goalId = input.linkedSavingsGoalId?.trim();
    if (!goalId || !BLUEPRINT_LIMITS.ID_PATTERN.test(goalId)) {
      throw new Error(
        lang === 'bn'
          ? 'সঞ্চয় লক্ষ্য নির্বাচন করুন।'
          : 'Please select a valid savings goal.'
      );
    }
    const goalRef = doc(db, 'users', uid, 'savingsGoals', goalId);
    const goalSnap = await getDoc(goalRef);
    if (!goalSnap.exists()) {
      throw new Error(
        lang === 'bn' ? 'নির্বাচিত সঞ্চয় লক্ষ্য খুঁজে পাওয়া যায়নি।' : 'Selected savings goal not found.'
      );
    }
    const currentSaved = Math.round(Number(goalSnap.data().savedAmount ?? 0) * 100) / 100;
    if (currentSaved < totalAmount) {
      throw new Error(
        lang === 'bn'
          ? 'সঞ্চয় লক্ষ্যে পর্যাপ্ত টাকা জমা নেই।'
          : 'Insufficient balance in the selected savings goal.'
      );
    }
    const nextSaved = Math.max(0, Math.round((currentSaved - totalAmount) * 100) / 100);
    resolvedGoalTitle = String(
      goalSnap.data().title || input.linkedSavingsGoalTitle || 'Savings'
    )
      .trim()
      .slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN);
    batch.update(goalRef, {
      savedAmount: nextSaved,
      updatedAt: serverTimestamp(),
    });
  }

  if (fundingMode === 'wallet') {
    linkedExpenseId = generateSafeId('exp');
    const expRef = doc(db, 'users', uid, 'expenses', linkedExpenseId);
    // Lending cash out = wallet expense; borrowing cash into wallet = wallet income
    const walletType = direction === 'receivable' ? 'expense' : 'income';
    const prefix =
      direction === 'receivable'
        ? lang === 'bn'
          ? 'বাকি প্রদান'
          : 'Debt Given'
        : lang === 'bn'
          ? 'নগদ ধার গ্রহণ'
          : 'Loan Received';

    batch.set(expRef, {
      id: linkedExpenseId,
      ownerId: uid,
      accountScope,
      type: walletType,
      title: `${prefix}: ${personName} (${itemTitle})`.slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
      amount: totalAmount,
      category: walletType === 'income' ? 'other_income' : 'other',
      paymentMethod,
      debtId,
      expenseDate: input.debtDate,
      transactionTime: getCurrentTimeString(),
      ...(note ? { note } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const debtPayload: Record<string, unknown> = {
    id: debtId,
    ownerId: uid,
    accountScope,
    direction,
    fundingMode,
    personName,
    itemTitle,
    totalAmount,
    paidAmount: 0,
    debtDate: input.debtDate,
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (requestedSource) {
    debtPayload.fundingSource = requestedSource;
  }
  if (requestedSource === 'savings' && input.linkedSavingsGoalId) {
    debtPayload.linkedSavingsGoalId = input.linkedSavingsGoalId;
    if (resolvedGoalTitle) {
      debtPayload.linkedSavingsGoalTitle = resolvedGoalTitle;
    }
  }
  if (costAmount !== undefined) debtPayload.costAmount = costAmount;
  if (input.linkedDebtId && BLUEPRINT_LIMITS.ID_PATTERN.test(input.linkedDebtId)) {
    debtPayload.linkedDebtId = input.linkedDebtId;
  }
  if (fundingMode === 'wallet') {
    debtPayload.paymentMethod = paymentMethod;
  }
  if (linkedExpenseId) {
    debtPayload.linkedExpenseId = linkedExpenseId;
  }
  if (note) {
    debtPayload.note = note;
  }

  const path = `users/${uid}/debts/${debtId}`;
  batch.set(doc(db, 'users', uid, 'debts', debtId), debtPayload);

  await commitOfflineSafe(
    () => batch.commit(),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );
  return debtId;
}

/**
 * Creates a linked supplier-to-customer trade deal (e.g. Buy on credit 10 -> Sell on credit 15 -> Profit 5).
 * Automatically generates the payable/receivable records and any upfront wallet movements.
 */
export async function createTradeDeal(
  uid: string,
  input: TradeDealInput,
  lang: 'bn' | 'en' = 'bn'
): Promise<void> {
  const itemTitle = input.itemTitle.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
  const supplierName = input.supplierName.trim().slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN);
  const customerName = input.customerName.trim().slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN);
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
  const buyCost = Math.round(Number(input.buyCost) * 100) / 100;
  const sellPrice = Math.round(Number(input.sellPrice) * 100) / 100;

  if (!itemTitle || !supplierName || !customerName) {
    throw new Error('Item, supplier, and customer names are required.');
  }
  if (
    !Number.isFinite(buyCost) ||
    buyCost <= 0 ||
    buyCost > BLUEPRINT_LIMITS.MAX_AMOUNT ||
    !Number.isFinite(sellPrice) ||
    sellPrice <= 0 ||
    sellPrice > BLUEPRINT_LIMITS.MAX_AMOUNT
  ) {
    throw new Error('Buy cost and sell price must be greater than 0.');
  }
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(input.dealDate)) {
    throw new Error('Invalid date.');
  }

  const batch = writeBatch(db);
  const nowTime = getCurrentTimeString();
  let linkedPayableDebtId: string | undefined;

  // 1. Supplier side (Purchase / Cost)
  if (input.supplierFundingMode === 'credit') {
    const payableId = generateSafeId('debt');
    linkedPayableDebtId = payableId;
    batch.set(doc(db, 'users', uid, 'debts', payableId), {
      id: payableId,
      ownerId: uid,
      accountScope: input.accountScope,
      direction: 'payable',
      fundingMode: 'credit',
      personName: supplierName,
      itemTitle,
      totalAmount: buyCost,
      paidAmount: 0,
      debtDate: input.dealDate,
      status: 'open',
      ...(note ? { note } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    const expId = generateSafeId('exp');
    const prefix = lang === 'bn' ? 'পণ্য ক্রয়' : 'Purchase';
    batch.set(doc(db, 'users', uid, 'expenses', expId), {
      id: expId,
      ownerId: uid,
      accountScope: input.accountScope,
      type: 'expense',
      title: `${prefix}: ${itemTitle} (${supplierName})`.slice(
        0,
        BLUEPRINT_LIMITS.TITLE_MAX_LEN
      ),
      amount: buyCost,
      category: 'shopping',
      paymentMethod: input.supplierPaymentMethod,
      expenseDate: input.dealDate,
      transactionTime: nowTime,
      ...(note ? { note } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2. Customer side (Sale / Receivable with costAmount for live Profit tracking)
  const receivableId = generateSafeId('debt');
  if (input.customerFundingMode === 'credit') {
    batch.set(doc(db, 'users', uid, 'debts', receivableId), {
      id: receivableId,
      ownerId: uid,
      accountScope: input.accountScope,
      direction: 'receivable',
      fundingMode: 'credit',
      personName: customerName,
      itemTitle,
      totalAmount: sellPrice,
      paidAmount: 0,
      costAmount: buyCost,
      ...(linkedPayableDebtId ? { linkedDebtId: linkedPayableDebtId } : {}),
      debtDate: input.dealDate,
      status: 'open',
      ...(note ? { note } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    // Customer paid upfront into wallet, still record as settled Receivable deal so profit (sell - buy) is tracked!
    const incId = generateSafeId('exp');
    const prefix = lang === 'bn' ? 'নগদ বিক্রি' : 'Cash Sale';
    batch.set(doc(db, 'users', uid, 'expenses', incId), {
      id: incId,
      ownerId: uid,
      accountScope: input.accountScope,
      type: 'income',
      title: `${prefix}: ${itemTitle} (${customerName})`.slice(
        0,
        BLUEPRINT_LIMITS.TITLE_MAX_LEN
      ),
      amount: sellPrice,
      category: 'business',
      paymentMethod: input.customerPaymentMethod,
      debtId: receivableId,
      expenseDate: input.dealDate,
      transactionTime: nowTime,
      ...(note ? { note } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'debts', receivableId), {
      id: receivableId,
      ownerId: uid,
      accountScope: input.accountScope,
      direction: 'receivable',
      fundingMode: 'credit',
      personName: customerName,
      itemTitle,
      totalAmount: sellPrice,
      paidAmount: sellPrice,
      costAmount: buyCost,
      ...(linkedPayableDebtId ? { linkedDebtId: linkedPayableDebtId } : {}),
      paymentMethod: input.customerPaymentMethod,
      linkedExpenseId: incId,
      debtDate: input.dealDate,
      status: 'settled',
      ...(note ? { note } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await commitOfflineSafe(
    () => batch.commit(),
    (error) => handleFirestoreError(error, OperationType.WRITE, `users/${uid}/debts`)
  );
}

export async function recordDebtSettlement(
  uid: string,
  debt: DebtRecord,
  input: DebtSettlementInput,
  lang: 'bn' | 'en' = 'bn'
): Promise<void> {
  const amount = Math.round(Number(input.amount) * 100) / 100;
  const remaining = Math.max(0, Math.round((debt.totalAmount - debt.paidAmount) * 100) / 100);
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';

  if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
    throw new Error('Settlement amount exceeds remaining balance.');
  }
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(input.settlementDate)) {
    throw new Error('Invalid date.');
  }

  const nextPaid = Math.min(
    debt.totalAmount,
    Math.round((debt.paidAmount + amount) * 100) / 100
  );
  const nextStatus = resolveDebtStatus(nextPaid, debt.totalAmount);

  const settlementId = generateSafeId('settle');
  const batch = writeBatch(db);
  let linkedExpenseId: string | undefined;
  let didRestoreSavings = false;

  if (input.restoreSavings && debt.direction === 'receivable' && debt.linkedSavingsGoalId) {
    const goalRef = doc(db, 'users', uid, 'savingsGoals', debt.linkedSavingsGoalId);
    const goalSnap = await getDoc(goalRef);
    if (goalSnap.exists()) {
      const currentSaved = Math.round(Number(goalSnap.data().savedAmount ?? 0) * 100) / 100;
      const nextSaved = Math.min(
        BLUEPRINT_LIMITS.MAX_AMOUNT,
        Math.round((currentSaved + amount) * 100) / 100
      );
      batch.update(goalRef, {
        savedAmount: nextSaved,
        updatedAt: serverTimestamp(),
      });
      didRestoreSavings = true;
    }
  }

  if (input.affectWallet) {
    linkedExpenseId = generateSafeId('exp');
    const walletType = debt.direction === 'receivable' ? 'income' : 'expense';
    const prefix =
      debt.direction === 'receivable'
        ? lang === 'bn'
          ? 'বাকি আদায়'
          : 'Debt Collected'
        : lang === 'bn'
          ? 'বাকি পরিশোধ'
          : 'Debt Paid';

    batch.set(doc(db, 'users', uid, 'expenses', linkedExpenseId), {
      id: linkedExpenseId,
      ownerId: uid,
      accountScope: debt.accountScope,
      type: walletType,
      title: `${prefix}: ${debt.personName}`.slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
      amount,
      category: debt.direction === 'receivable' ? 'business' : 'other',
      paymentMethod: input.paymentMethod,
      debtId: debt.id,
      expenseDate: input.settlementDate,
      transactionTime: getCurrentTimeString(),
      ...(note ? { note } : { note: debt.itemTitle.slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'users', uid, 'debtSettlements', settlementId), {
    id: settlementId,
    ownerId: uid,
    debtId: debt.id,
    accountScope: debt.accountScope,
    direction: debt.direction,
    amount,
    paymentMethod: input.paymentMethod,
    affectWallet: input.affectWallet,
    ...(didRestoreSavings && debt.linkedSavingsGoalId
      ? { restoreSavings: true, linkedSavingsGoalId: debt.linkedSavingsGoalId }
      : {}),
    ...(linkedExpenseId ? { linkedExpenseId } : {}),
    settlementDate: input.settlementDate,
    ...(note ? { note } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', uid, 'debts', debt.id), {
    paidAmount: nextPaid,
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  await commitOfflineSafe(
    () => batch.commit(),
    (error) =>
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `users/${uid}/debtSettlements/${settlementId}`
      )
  );
}

/**
 * Applies a lump-sum business collection ('receivable') or payment ('payable') for a person
 * in strict FIFO order (oldest due date first), splitting across multiple open debts and
 * leaving any partially covered debt as 'partial'.
 */
export async function recordPersonFifoPayment(
  uid: string,
  input: PersonFifoPaymentInput,
  candidateDebts: DebtRecord[],
  lang: 'bn' | 'en' = 'bn'
): Promise<void> {
  const amount = Math.round(Number(input.amount) * 100) / 100;
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';

  if (!input.personName.trim()) {
    throw new Error('Person name is required.');
  }
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(input.settlementDate)) {
    throw new Error('Invalid date.');
  }

  const { allocations, unallocated, totalAvailableDue } = computeFifoAllocations(
    candidateDebts,
    input.personName,
    input.direction,
    amount,
    'business'
  );

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    totalAvailableDue <= 0 ||
    allocations.length === 0 ||
    unallocated > 0.001
  ) {
    throw new Error('Settlement amount exceeds remaining balance.');
  }

  const batch = writeBatch(db);
  const txTime = getCurrentTimeString();
  const walletType = input.direction === 'receivable' ? 'income' : 'expense';
  const prefix =
    input.direction === 'receivable'
      ? lang === 'bn'
        ? 'বাকি আদায়'
        : 'Debt Collected'
      : lang === 'bn'
        ? 'বাকি পরিশোধ'
        : 'Debt Paid';

  for (const alloc of allocations) {
    const settlementId = generateSafeId('settle');
    let linkedExpenseId: string | undefined;

    if (input.affectWallet) {
      linkedExpenseId = generateSafeId('exp');
      batch.set(doc(db, 'users', uid, 'expenses', linkedExpenseId), {
        id: linkedExpenseId,
        ownerId: uid,
        accountScope: 'business',
        type: walletType,
        title: `${prefix}: ${alloc.debt.personName}`.slice(
          0,
          BLUEPRINT_LIMITS.TITLE_MAX_LEN
        ),
        amount: alloc.allocated,
        category: input.direction === 'receivable' ? 'business' : 'other',
        paymentMethod: input.paymentMethod,
        debtId: alloc.debt.id,
        expenseDate: input.settlementDate,
        transactionTime: txTime,
        note: (note || alloc.debt.itemTitle).slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'users', uid, 'debtSettlements', settlementId), {
      id: settlementId,
      ownerId: uid,
      debtId: alloc.debt.id,
      accountScope: 'business',
      direction: input.direction,
      amount: alloc.allocated,
      paymentMethod: input.paymentMethod,
      affectWallet: input.affectWallet,
      ...(linkedExpenseId ? { linkedExpenseId } : {}),
      settlementDate: input.settlementDate,
      ...(note ? { note } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', uid, 'debts', alloc.debt.id), {
      paidAmount: alloc.nextPaid,
      status: alloc.nextStatus,
      updatedAt: serverTimestamp(),
    });
  }

  await commitOfflineSafe(
    () => batch.commit(),
    (error) =>
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `users/${uid}/debtSettlements`
      )
  );
}

export async function deleteDebtSettlement(
  uid: string,
  debt: DebtRecord,
  settlement: DebtSettlement
): Promise<void> {
  const nextPaid = Math.max(
    0,
    Math.round((debt.paidAmount - settlement.amount) * 100) / 100
  );
  const nextStatus = resolveDebtStatus(nextPaid, debt.totalAmount);

  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'debtSettlements', settlement.id));

  if (settlement.linkedExpenseId) {
    batch.delete(doc(db, 'users', uid, 'expenses', settlement.linkedExpenseId));
  }

  if (settlement.restoreSavings && settlement.linkedSavingsGoalId) {
    const goalRef = doc(db, 'users', uid, 'savingsGoals', settlement.linkedSavingsGoalId);
    const goalSnap = await getDoc(goalRef);
    if (goalSnap.exists()) {
      const currentSaved = Math.round(Number(goalSnap.data().savedAmount ?? 0) * 100) / 100;
      const nextSaved = Math.max(0, Math.round((currentSaved - settlement.amount) * 100) / 100);
      batch.update(goalRef, {
        savedAmount: nextSaved,
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.update(doc(db, 'users', uid, 'debts', debt.id), {
    paidAmount: nextPaid,
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  await commitOfflineSafe(
    () => batch.commit(),
    (error) =>
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `users/${uid}/debtSettlements/${settlement.id}`
      )
  );
}

export async function deleteDebtRecord(
  uid: string,
  debt: DebtRecord,
  relatedSettlements: DebtSettlement[]
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'debts', debt.id));

  if (debt.linkedExpenseId) {
    batch.delete(doc(db, 'users', uid, 'expenses', debt.linkedExpenseId));
  }

  if (debt.fundingSource === 'savings' && debt.linkedSavingsGoalId) {
    const totalRefundedToGoal = relatedSettlements.reduce(
      (sum, s) => sum + (s.restoreSavings ? Number(s.amount || 0) : 0),
      0
    );
    const netUnreturned = Math.max(
      0,
      Math.round((debt.totalAmount - totalRefundedToGoal) * 100) / 100
    );
    if (netUnreturned > 0) {
      const goalRef = doc(db, 'users', uid, 'savingsGoals', debt.linkedSavingsGoalId);
      const goalSnap = await getDoc(goalRef);
      if (goalSnap.exists()) {
        const currentSaved = Math.round(Number(goalSnap.data().savedAmount ?? 0) * 100) / 100;
        const nextSaved = Math.min(
          BLUEPRINT_LIMITS.MAX_AMOUNT,
          Math.round((currentSaved + netUnreturned) * 100) / 100
        );
        batch.update(goalRef, {
          savedAmount: nextSaved,
          updatedAt: serverTimestamp(),
        });
      }
    }
  }

  for (const s of relatedSettlements) {
    batch.delete(doc(db, 'users', uid, 'debtSettlements', s.id));
    if (s.linkedExpenseId) {
      batch.delete(doc(db, 'users', uid, 'expenses', s.linkedExpenseId));
    }
  }

  await commitOfflineSafe(
    () => batch.commit(),
    (error) => handleFirestoreError(error, OperationType.DELETE, `users/${uid}/debts/${debt.id}`)
  );
}

function buildExpenseRestorePayload(uid: string, item: Expense): Record<string, unknown> {
  const expenseId = BLUEPRINT_LIMITS.ID_PATTERN.test(item.id)
    ? item.id
    : generateSafeId('exp');
  const clean = sanitizeExpenseInput({
    accountScope: item.accountScope,
    toAccountScope: item.toAccountScope,
    type: item.type,
    title: item.title,
    amount: item.amount,
    category: item.category,
    customCategoryId: item.customCategoryId,
    customCategoryName: item.customCategoryName,
    paymentMethod: item.paymentMethod,
    toPaymentMethod: item.toPaymentMethod,
    debtId: item.debtId,
    expenseDate: item.expenseDate,
    transactionTime: item.transactionTime,
    note: item.note,
  });

  const payload: Record<string, unknown> = {
    id: expenseId,
    ownerId: uid,
    accountScope: clean.accountScope,
    type: clean.type,
    title: clean.title,
    amount: clean.amount,
    category: clean.category,
    paymentMethod: clean.paymentMethod,
    expenseDate: clean.expenseDate,
    transactionTime: clean.transactionTime,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (clean.customCategoryId) payload.customCategoryId = clean.customCategoryId;
  if (clean.customCategoryName) payload.customCategoryName = clean.customCategoryName;
  if (clean.toAccountScope) payload.toAccountScope = clean.toAccountScope;
  if (clean.toPaymentMethod) payload.toPaymentMethod = clean.toPaymentMethod;
  if (clean.debtId) payload.debtId = clean.debtId;
  if (clean.note) payload.note = clean.note;
  return payload;
}

export async function restoreDebtSettlement(
  uid: string,
  debt: DebtRecord,
  settlement: DebtSettlement,
  linkedExpense?: Expense
): Promise<void> {
  const debtRef = doc(db, 'users', uid, 'debts', debt.id);
  const debtSnap = await getDoc(debtRef);
  if (!debtSnap.exists()) return;

  const currentPaid = roundMoney(Number(debtSnap.data().paidAmount ?? 0));
  const totalAmount = roundMoney(Number(debtSnap.data().totalAmount ?? debt.totalAmount));
  const nextPaid = Math.min(totalAmount, roundMoney(currentPaid + settlement.amount));
  const nextStatus = resolveDebtStatus(nextPaid, totalAmount);

  const batch = writeBatch(db);

  if (linkedExpense) {
    const expPayload = buildExpenseRestorePayload(uid, linkedExpense);
    batch.set(doc(db, 'users', uid, 'expenses', String(expPayload.id)), expPayload);
  }

  const settlementId = BLUEPRINT_LIMITS.ID_PATTERN.test(settlement.id)
    ? settlement.id
    : generateSafeId('settle');
  const cleanNote = settlement.note
    ? settlement.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN)
    : '';
  const settlementPayload: Record<string, unknown> = {
    id: settlementId,
    ownerId: uid,
    debtId: debt.id,
    accountScope: settlement.accountScope === 'personal' ? 'personal' : 'business',
    direction: settlement.direction === 'payable' ? 'payable' : 'receivable',
    amount: roundMoney(settlement.amount),
    paymentMethod: settlement.paymentMethod,
    affectWallet: Boolean(settlement.affectWallet),
    settlementDate: settlement.settlementDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (typeof settlement.restoreSavings === 'boolean') {
    settlementPayload.restoreSavings = settlement.restoreSavings;
  }
  if (settlement.linkedSavingsGoalId && BLUEPRINT_LIMITS.ID_PATTERN.test(settlement.linkedSavingsGoalId)) {
    settlementPayload.linkedSavingsGoalId = settlement.linkedSavingsGoalId;
  }
  if (settlement.linkedExpenseId && BLUEPRINT_LIMITS.ID_PATTERN.test(settlement.linkedExpenseId)) {
    settlementPayload.linkedExpenseId = settlement.linkedExpenseId;
  }
  if (cleanNote) {
    settlementPayload.note = cleanNote;
  }

  batch.set(doc(db, 'users', uid, 'debtSettlements', settlementId), settlementPayload);

  if (settlement.restoreSavings && settlement.linkedSavingsGoalId) {
    const goalRef = doc(db, 'users', uid, 'savingsGoals', settlement.linkedSavingsGoalId);
    const goalSnap = await getDoc(goalRef);
    if (goalSnap.exists()) {
      const currentSaved = roundMoney(Number(goalSnap.data().savedAmount ?? 0));
      const nextSaved = Math.min(
        BLUEPRINT_LIMITS.MAX_AMOUNT,
        roundMoney(currentSaved + settlement.amount)
      );
      batch.update(goalRef, {
        savedAmount: nextSaved,
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.update(debtRef, {
    paidAmount: nextPaid,
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  await commitOfflineSafe(
    () => batch.commit(),
    (error) =>
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `users/${uid}/debtSettlements/${settlementId}`
      )
  );
}

export async function restoreDebtRecord(
  uid: string,
  debt: DebtRecord,
  relatedSettlements: DebtSettlement[],
  linkedExpenses: Expense[]
): Promise<void> {
  const debtId = BLUEPRINT_LIMITS.ID_PATTERN.test(debt.id)
    ? debt.id
    : generateSafeId('debt');
  const totalAmount = roundMoney(debt.totalAmount);
  const paidAmount = Math.min(totalAmount, Math.max(0, roundMoney(debt.paidAmount)));
  const status = resolveDebtStatus(paidAmount, totalAmount);
  const cleanNote = debt.note ? debt.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';

  const debtPayload: Record<string, unknown> = {
    id: debtId,
    ownerId: uid,
    accountScope: debt.accountScope === 'personal' ? 'personal' : 'business',
    direction: debt.direction === 'payable' ? 'payable' : 'receivable',
    fundingMode: debt.fundingMode === 'wallet' ? 'wallet' : 'credit',
    personName: debt.personName.trim().slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN),
    itemTitle: debt.itemTitle.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
    totalAmount,
    paidAmount,
    debtDate: debt.debtDate,
    status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (debt.fundingSource) debtPayload.fundingSource = debt.fundingSource;
  if (debt.linkedSavingsGoalId && BLUEPRINT_LIMITS.ID_PATTERN.test(debt.linkedSavingsGoalId)) {
    debtPayload.linkedSavingsGoalId = debt.linkedSavingsGoalId;
  }
  if (debt.linkedSavingsGoalTitle?.trim()) {
    debtPayload.linkedSavingsGoalTitle = debt.linkedSavingsGoalTitle
      .trim()
      .slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN);
  }
  if (typeof debt.costAmount === 'number' && Number.isFinite(debt.costAmount) && debt.costAmount >= 0) {
    debtPayload.costAmount = roundMoney(debt.costAmount);
  }
  if (debt.linkedDebtId && BLUEPRINT_LIMITS.ID_PATTERN.test(debt.linkedDebtId)) {
    debtPayload.linkedDebtId = debt.linkedDebtId;
  }
  if (debt.paymentMethod) {
    debtPayload.paymentMethod = debt.paymentMethod;
  }
  if (debt.linkedExpenseId && BLUEPRINT_LIMITS.ID_PATTERN.test(debt.linkedExpenseId)) {
    debtPayload.linkedExpenseId = debt.linkedExpenseId;
  }
  if (cleanNote) {
    debtPayload.note = cleanNote;
  }

  // Commit debt (+ linked expenses & savings adjustment) first so Firestore rules
  // `exists(.../debts/debtId)` passes when restoring child debtSettlements.
  const batch1 = writeBatch(db);
  batch1.set(doc(db, 'users', uid, 'debts', debtId), debtPayload);

  for (const exp of linkedExpenses) {
    const expPayload = buildExpenseRestorePayload(uid, exp);
    batch1.set(doc(db, 'users', uid, 'expenses', String(expPayload.id)), expPayload);
  }

  if (debt.fundingSource === 'savings' && debt.linkedSavingsGoalId) {
    const totalRefundedToGoal = relatedSettlements.reduce(
      (sum, s) => sum + (s.restoreSavings ? Number(s.amount || 0) : 0),
      0
    );
    const netUnreturned = Math.max(0, roundMoney(totalAmount - totalRefundedToGoal));
    if (netUnreturned > 0) {
      const goalRef = doc(db, 'users', uid, 'savingsGoals', debt.linkedSavingsGoalId);
      const goalSnap = await getDoc(goalRef);
      if (goalSnap.exists()) {
        const currentSaved = roundMoney(Number(goalSnap.data().savedAmount ?? 0));
        const nextSaved = Math.max(0, roundMoney(currentSaved - netUnreturned));
        batch1.update(goalRef, {
          savedAmount: nextSaved,
          updatedAt: serverTimestamp(),
        });
      }
    }
  }

  await commitOfflineSafe(
    () => batch1.commit(),
    (error) => handleFirestoreError(error, OperationType.CREATE, `users/${uid}/debts/${debtId}`)
  );

  if (relatedSettlements.length > 0) {
    const batch2 = writeBatch(db);
    for (const s of relatedSettlements) {
      const settlementId = BLUEPRINT_LIMITS.ID_PATTERN.test(s.id)
        ? s.id
        : generateSafeId('settle');
      const sNote = s.note ? s.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
      const sPayload: Record<string, unknown> = {
        id: settlementId,
        ownerId: uid,
        debtId,
        accountScope: s.accountScope === 'personal' ? 'personal' : 'business',
        direction: s.direction === 'payable' ? 'payable' : 'receivable',
        amount: roundMoney(s.amount),
        paymentMethod: s.paymentMethod,
        affectWallet: Boolean(s.affectWallet),
        settlementDate: s.settlementDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof s.restoreSavings === 'boolean') sPayload.restoreSavings = s.restoreSavings;
      if (s.linkedSavingsGoalId && BLUEPRINT_LIMITS.ID_PATTERN.test(s.linkedSavingsGoalId)) {
        sPayload.linkedSavingsGoalId = s.linkedSavingsGoalId;
      }
      if (s.linkedExpenseId && BLUEPRINT_LIMITS.ID_PATTERN.test(s.linkedExpenseId)) {
        sPayload.linkedExpenseId = s.linkedExpenseId;
      }
      if (sNote) sPayload.note = sNote;
      batch2.set(doc(db, 'users', uid, 'debtSettlements', settlementId), sPayload);
    }

    await commitOfflineSafe(
      () => batch2.commit(),
      (error) => handleFirestoreError(error, OperationType.CREATE, `users/${uid}/debtSettlements`)
    );
  }
}

export function subscribeToBusinessPersons(
  uid: string,
  onData: (persons: BusinessPerson[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/businessPersons`;
  const q = query(
    collection(db, 'users', uid, 'businessPersons'),
    where('ownerId', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: BusinessPerson[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const role: BusinessPersonRole =
          data.role === 'customer' || data.role === 'supplier' ? data.role : 'both';
        return {
          id: String(data.id ?? docSnap.id),
          ownerId: String(data.ownerId ?? uid),
          name: String(data.name ?? ''),
          role,
          ...(typeof data.phone === 'string' && data.phone ? { phone: data.phone } : {}),
          ...(typeof data.note === 'string' && data.note ? { note: data.note } : {}),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });

      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function addBusinessPerson(
  uid: string,
  input: BusinessPersonInput
): Promise<string> {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN);
  const phone = input.phone ? input.phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX_LEN) : '';
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
  const role: BusinessPersonRole =
    input.role === 'customer' || input.role === 'supplier' ? input.role : 'both';

  if (!name) throw new Error('Person name is required.');

  const personId = generateSafeId('per');
  const path = `users/${uid}/businessPersons/${personId}`;
  const payload: Record<string, unknown> = {
    id: personId,
    ownerId: uid,
    name,
    role,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (phone) payload.phone = phone;
  if (note) payload.note = note;

  await commitOfflineSafe(
    () => setDoc(doc(db, 'users', uid, 'businessPersons', personId), payload),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );
  return personId;
}

export async function deleteBusinessPerson(uid: string, personId: string): Promise<void> {
  const path = `users/${uid}/businessPersons/${personId}`;
  await commitOfflineSafe(
    () => deleteDoc(doc(db, 'users', uid, 'businessPersons', personId)),
    (error) => handleFirestoreError(error, OperationType.DELETE, path)
  );
}

export async function restoreBusinessPerson(
  uid: string,
  person: BusinessPerson
): Promise<void> {
  const personId = BLUEPRINT_LIMITS.ID_PATTERN.test(person.id)
    ? person.id
    : generateSafeId('per');
  const name = person.name.trim().slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN);
  if (!name) return;
  const phone = person.phone ? person.phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX_LEN) : '';
  const note = person.note ? person.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
  const role: BusinessPersonRole =
    person.role === 'customer' || person.role === 'supplier' ? person.role : 'both';

  const path = `users/${uid}/businessPersons/${personId}`;
  const payload: Record<string, unknown> = {
    id: personId,
    ownerId: uid,
    name,
    role,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (phone) payload.phone = phone;
  if (note) payload.note = note;

  await commitOfflineSafe(
    () => setDoc(doc(db, 'users', uid, 'businessPersons', personId), payload),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );
}

/**
 * Records a Business Buy or Sell transaction (UniPin or Other) via either Credit or Wallet.
 * Both modes create a Business Management entry; Wallet mode atomically syncs to Business expenses & wallet balances.
 */
export async function recordBusinessTrade(
  uid: string,
  input: BusinessTradeInput,
  lang: 'bn' | 'en' = 'bn'
): Promise<string> {
  const amount = Math.round(Number(input.amount) * 100) / 100;
  const costAmount =
    typeof input.costAmount === 'number' && Number.isFinite(input.costAmount) && input.costAmount >= 0
      ? Math.round(input.costAmount * 100) / 100
      : undefined;

  if (!Number.isFinite(amount) || amount <= 0 || amount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    throw new Error('Amount must be greater than 0.');
  }
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(input.tradeDate)) {
    throw new Error('Invalid date.');
  }

  const isBuy = input.mode === 'buy';
  const isCredit = input.fundingMode === 'credit';
  const itemLabelMap =
    lang === 'bn'
      ? {
          unipin: 'ইউনিপিন',
          diamond: 'ডায়মন্ড',
          subscription: 'সাবস্ক্রিপশন',
          other: 'অন্যান্য',
        }
      : {
          unipin: 'UniPin',
          diamond: 'Diamond',
          subscription: 'Subscription',
          other: 'Other',
        };
  const itemTitle = (
    input.itemOption === 'other'
      ? input.customItemTitle?.trim() || itemLabelMap.other
      : itemLabelMap[input.itemOption]
  ).slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);

  const fallbackCashPerson = isBuy
    ? lang === 'bn'
      ? 'নগদ ক্রয়'
      : 'Cash Purchase'
    : lang === 'bn'
      ? 'নগদ বিক্রি'
      : 'Cash Sale';
  const personName = (input.personName.trim() || fallbackCashPerson).slice(
    0,
    BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN
  );

  if (isCredit && !input.personName.trim()) {
    throw new Error('Person name is required for credit entries.');
  }

  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
  const debtId = generateSafeId('debt');
  const direction: DebtDirection = isBuy ? 'payable' : 'receivable';
  const batch = writeBatch(db);
  let linkedExpenseId: string | undefined;

  if (!isCredit) {
    linkedExpenseId = generateSafeId('exp');
    const expType = isBuy ? 'expense' : 'income';
    const expCategory =
      input.itemOption === 'other'
        ? isBuy
          ? 'other'
          : 'other_income'
        : input.itemOption;
    const actionLabel = isBuy
      ? lang === 'bn'
        ? 'ক্রয়'
        : 'Buy'
      : lang === 'bn'
        ? 'বিক্রি'
        : 'Sell';
    const title = (
      input.personName.trim()
        ? `${itemTitle} ${actionLabel} · ${personName}`
        : `${itemTitle} ${actionLabel}`
    ).slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);

    batch.set(doc(db, 'users', uid, 'expenses', linkedExpenseId), {
      id: linkedExpenseId,
      ownerId: uid,
      accountScope: 'business',
      type: expType,
      title,
      amount,
      category: expCategory,
      paymentMethod: input.paymentMethod,
      debtId,
      expenseDate: input.tradeDate,
      transactionTime: getCurrentTimeString(),
      ...(note ? { note } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const debtPayload: Record<string, unknown> = {
    id: debtId,
    ownerId: uid,
    accountScope: 'business',
    direction,
    fundingMode: isCredit ? 'credit' : 'wallet',
    personName,
    itemTitle,
    totalAmount: amount,
    paidAmount: isCredit ? 0 : amount,
    debtDate: input.tradeDate,
    status: isCredit ? 'open' : 'settled',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (!isBuy && costAmount !== undefined) {
    debtPayload.costAmount = costAmount;
  }
  if (!isCredit) {
    debtPayload.paymentMethod = input.paymentMethod;
  }
  if (linkedExpenseId) {
    debtPayload.linkedExpenseId = linkedExpenseId;
  }
  if (note) {
    debtPayload.note = note;
  }

  batch.set(doc(db, 'users', uid, 'debts', debtId), debtPayload);

  await commitOfflineSafe(
    () => batch.commit(),
    (error) => handleFirestoreError(error, OperationType.CREATE, `users/${uid}/debts/${debtId}`)
  );
  return debtId;
}
