import {
  collection,
  deleteDoc,
  doc,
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
  PaymentMethod,
  TradeDealInput,
} from '../types/expense';
import { getCurrentTimeString } from '../utils/format';
import { generateSafeId } from './expenseService';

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
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: DebtRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const totalAmount = Number(data.totalAmount ?? 0);
        const paidAmount = Number(data.paidAmount ?? 0);
        return {
          id: String(data.id ?? docSnap.id),
          ownerId: String(data.ownerId ?? uid),
          accountScope: data.accountScope === 'personal' ? 'personal' : 'business',
          direction: data.direction === 'payable' ? 'payable' : 'receivable',
          fundingMode: data.fundingMode === 'wallet' ? 'wallet' : 'credit',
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

      items.sort((a, b) => {
        if (a.status === 'settled' && b.status !== 'settled') return 1;
        if (a.status !== 'settled' && b.status === 'settled') return -1;
        if (a.debtDate !== b.debtDate) return b.debtDate.localeCompare(a.debtDate);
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
        const data = docSnap.data();
        return {
          id: String(data.id ?? docSnap.id),
          ownerId: String(data.ownerId ?? uid),
          debtId: String(data.debtId ?? ''),
          accountScope: data.accountScope === 'personal' ? 'personal' : 'business',
          direction: data.direction === 'payable' ? 'payable' : 'receivable',
          amount: Number(data.amount ?? 0),
          paymentMethod: (data.paymentMethod as PaymentMethod) ?? 'cash',
          affectWallet: Boolean(data.affectWallet),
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
  const fundingMode: DebtFundingMode = input.fundingMode === 'wallet' ? 'wallet' : 'credit';
  const accountScope: AccountScope = input.accountScope === 'personal' ? 'personal' : 'business';
  const paymentMethod: PaymentMethod = input.paymentMethod ?? 'cash';

  const batch = writeBatch(db);
  let linkedExpenseId: string | undefined;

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
