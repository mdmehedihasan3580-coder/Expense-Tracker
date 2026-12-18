import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BUSINESS_DEFAULT_BUDGET } from '../config/businessLedger';
import { getLedgerConfig } from '../config/ledgerRegistry';
import { PERSONAL_DEFAULT_BUDGET } from '../config/personalLedger';
import {
  commitOfflineSafe,
  db,
  handleFirestoreError,
  isOfflineLikeError,
  OperationType,
} from '../firebase';
import {
  AccountScope,
  BLUEPRINT_LIMITS,
  Expense,
  ExpenseInput,
  TransactionType,
  UserProfile,
} from '../types/expense';
import { getCurrentTimeString } from '../utils/format';

export function generateSafeId(prefix = 'exp'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeExpenseInput(input: ExpenseInput): ExpenseInput {
  const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
  const amount = Math.round(Number(input.amount) * 100) / 100;

  let type: TransactionType = 'expense';
  if (input.type === 'income') type = 'income';
  else if (input.type === 'transfer') type = 'transfer';
  else if (input.type === 'allowance') type = 'allowance';

  const accountScope: AccountScope =
    type === 'allowance'
      ? 'business'
      : input.accountScope === 'business'
        ? 'business'
        : 'personal';

  const transactionTime =
    input.transactionTime && BLUEPRINT_LIMITS.TIME_PATTERN.test(input.transactionTime)
      ? input.transactionTime
      : getCurrentTimeString();

  if (!title) {
    throw new Error('Description is required.');
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    throw new Error('Amount must be greater than 0.');
  }
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(input.expenseDate)) {
    throw new Error('Invalid date.');
  }
  if (type === 'transfer') {
    if (!input.toPaymentMethod || input.toPaymentMethod === input.paymentMethod) {
      throw new Error('Transfer wallets must be different.');
    }
  }

  const customCategoryId =
    input.customCategoryId && BLUEPRINT_LIMITS.ID_PATTERN.test(input.customCategoryId)
      ? input.customCategoryId
      : undefined;
  const customCategoryName = input.customCategoryName
    ? input.customCategoryName.trim().slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN)
    : undefined;

  return {
    accountScope,
    ...(type === 'allowance' ? { toAccountScope: 'personal' as const } : {}),
    type,
    title,
    amount,
    category: type === 'transfer' || type === 'allowance' ? 'transfer' : input.category,
    ...(type !== 'transfer' && type !== 'allowance' && customCategoryId
      ? { customCategoryId }
      : {}),
    ...(type !== 'transfer' && type !== 'allowance' && customCategoryName
      ? { customCategoryName }
      : {}),
    paymentMethod: input.paymentMethod,
    ...(type === 'transfer' && input.toPaymentMethod
      ? { toPaymentMethod: input.toPaymentMethod }
      : {}),
    ...(type === 'allowance'
      ? { toPaymentMethod: input.toPaymentMethod ?? input.paymentMethod }
      : {}),
    ...(input.debtId && BLUEPRINT_LIMITS.ID_PATTERN.test(input.debtId)
      ? { debtId: input.debtId }
      : {}),
    expenseDate: input.expenseDate,
    transactionTime,
    note,
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const uid = user.uid;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...data,
        businessBudget:
          typeof data.businessBudget === 'number'
            ? data.businessBudget
            : BUSINESS_DEFAULT_BUDGET,
      };
    }

    const displayName = (user.displayName || 'User')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX_LEN);

    const newProfile = {
      uid,
      displayName: displayName || 'User',
      monthlyBudget: PERSONAL_DEFAULT_BUDGET,
      businessBudget: BUSINESS_DEFAULT_BUDGET,
      currency: 'BDT' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await commitOfflineSafe(
      () => setDoc(ref, newProfile),
      (err) => handleFirestoreError(err, OperationType.WRITE, path)
    );
    return {
      uid,
      displayName: newProfile.displayName,
      monthlyBudget: newProfile.monthlyBudget,
      businessBudget: newProfile.businessBudget,
      currency: 'BDT',
    };
  } catch (error) {
    if (isOfflineLikeError(error)) {
      try {
        const raw = localStorage.getItem(`hishabkhata_cloud_mirror_${uid}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { profile?: UserProfile | null };
          if (parsed?.profile) {
            return {
              ...parsed.profile,
              businessBudget:
                typeof parsed.profile.businessBudget === 'number'
                  ? parsed.profile.businessBudget
                  : BUSINESS_DEFAULT_BUDGET,
            };
          }
        }
      } catch {
        // ignore storage parse issues
      }
      return {
        uid,
        displayName:
          (user.displayName || 'User').trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX_LEN) ||
          'User',
        monthlyBudget: PERSONAL_DEFAULT_BUDGET,
        businessBudget: BUSINESS_DEFAULT_BUDGET,
        currency: 'BDT',
      };
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserBudget(
  uid: string,
  monthlyBudget: number,
  businessBudget: number,
  displayName: string
): Promise<void> {
  const cleanName = displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX_LEN);
  const cleanPersonal = Math.round(Number(monthlyBudget));
  const cleanBusiness = Math.round(Number(businessBudget));

  if (!cleanName) {
    throw new Error('Name cannot be empty.');
  }
  if (
    !Number.isFinite(cleanPersonal) ||
    cleanPersonal < 0 ||
    cleanPersonal > BLUEPRINT_LIMITS.MAX_AMOUNT ||
    !Number.isFinite(cleanBusiness) ||
    cleanBusiness < 0 ||
    cleanBusiness > BLUEPRINT_LIMITS.MAX_AMOUNT
  ) {
    throw new Error('Invalid budget amount.');
  }

  const path = `users/${uid}`;
  await commitOfflineSafe(
    () =>
      updateDoc(doc(db, 'users', uid), {
        displayName: cleanName,
        monthlyBudget: cleanPersonal,
        businessBudget: cleanBusiness,
        updatedAt: serverTimestamp(),
      }),
    (error) => handleFirestoreError(error, OperationType.UPDATE, path)
  );
}

export function subscribeToExpenses(
  uid: string,
  onData: (expenses: Expense[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/expenses`;
  const q = query(
    collection(db, 'users', uid, 'expenses'),
    where('ownerId', '==', uid),
    limit(300)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Expense[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const type: TransactionType =
          data.type === 'income'
            ? 'income'
            : data.type === 'transfer'
              ? 'transfer'
              : data.type === 'allowance'
                ? 'allowance'
                : 'expense';

        return {
          id: String(data.id ?? docSnap.id),
          ownerId: String(data.ownerId ?? uid),
          accountScope: data.accountScope === 'business' ? 'business' : 'personal',
          ...(data.toAccountScope === 'personal' || data.toAccountScope === 'business'
            ? { toAccountScope: data.toAccountScope }
            : {}),
          type,
          title: String(data.title ?? ''),
          amount: Number(data.amount ?? 0),
          category: data.category,
          ...(typeof data.customCategoryId === 'string' && data.customCategoryId
            ? { customCategoryId: data.customCategoryId }
            : {}),
          ...(typeof data.customCategoryName === 'string' && data.customCategoryName
            ? { customCategoryName: data.customCategoryName }
            : {}),
          paymentMethod: data.paymentMethod,
          ...(typeof data.toPaymentMethod === 'string'
            ? { toPaymentMethod: data.toPaymentMethod }
            : {}),
          ...(typeof data.debtId === 'string' ? { debtId: data.debtId } : {}),
          expenseDate: String(data.expenseDate ?? ''),
          transactionTime:
            typeof data.transactionTime === 'string' ? data.transactionTime : '',
          note: typeof data.note === 'string' ? data.note : '',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        } as Expense;
      });

      items.sort((a, b) => {
        if (a.expenseDate !== b.expenseDate) {
          return b.expenseDate.localeCompare(a.expenseDate);
        }
        const timeA = a.transactionTime ?? '00:00';
        const timeB = b.transactionTime ?? '00:00';
        if (timeA !== timeB) {
          return timeB.localeCompare(timeA);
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

export async function addExpense(uid: string, rawInput: ExpenseInput): Promise<string> {
  const clean = sanitizeExpenseInput(rawInput);
  const expenseId = generateSafeId('exp');
  const path = `users/${uid}/expenses/${expenseId}`;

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

  if (clean.customCategoryId) {
    payload.customCategoryId = clean.customCategoryId;
  }

  if (clean.customCategoryName) {
    payload.customCategoryName = clean.customCategoryName;
  }

  if (clean.toAccountScope) {
    payload.toAccountScope = clean.toAccountScope;
  }

  if (clean.toPaymentMethod) {
    payload.toPaymentMethod = clean.toPaymentMethod;
  }

  if (clean.debtId) {
    payload.debtId = clean.debtId;
  }

  if (clean.note) {
    payload.note = clean.note;
  }

  await commitOfflineSafe(
    () => setDoc(doc(db, 'users', uid, 'expenses', expenseId), payload),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );
  return expenseId;
}

export async function updateExpense(
  uid: string,
  expenseId: string,
  rawInput: ExpenseInput
): Promise<void> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(expenseId)) {
    throw new Error('Invalid transaction ID.');
  }

  const clean = sanitizeExpenseInput(rawInput);
  const path = `users/${uid}/expenses/${expenseId}`;

  const updatePayload: Record<string, unknown> = {
    accountScope: clean.accountScope,
    type: clean.type,
    title: clean.title,
    amount: clean.amount,
    category: clean.category,
    customCategoryId: clean.customCategoryId ?? deleteField(),
    customCategoryName: clean.customCategoryName ?? deleteField(),
    paymentMethod: clean.paymentMethod,
    expenseDate: clean.expenseDate,
    transactionTime: clean.transactionTime,
    note: clean.note ?? '',
    updatedAt: serverTimestamp(),
  };

  updatePayload.toAccountScope = clean.toAccountScope ?? deleteField();
  updatePayload.toPaymentMethod = clean.toPaymentMethod ?? deleteField();

  if (clean.debtId) {
    updatePayload.debtId = clean.debtId;
  }

  await commitOfflineSafe(
    () => updateDoc(doc(db, 'users', uid, 'expenses', expenseId), updatePayload),
    (error) => handleFirestoreError(error, OperationType.UPDATE, path)
  );
}

export async function deleteExpense(uid: string, expenseId: string): Promise<void> {
  const path = `users/${uid}/expenses/${expenseId}`;
  await commitOfflineSafe(
    () => deleteDoc(doc(db, 'users', uid, 'expenses', expenseId)),
    (error) => handleFirestoreError(error, OperationType.DELETE, path)
  );
}

export async function addExpensesBatch(
  uid: string,
  inputs: ExpenseInput[],
  idPrefix = 'exp'
): Promise<string[]> {
  if (inputs.length === 0) return [];
  const createdIds: string[] = [];
  const cleanPrefix = idPrefix.replace(/[^a-zA-Z0-9]/g, '') || 'exp';
  const CHUNK_SIZE = 350;
  const path = `users/${uid}/expenses`;

  for (let i = 0; i < inputs.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const rawInput of inputs.slice(i, i + CHUNK_SIZE)) {
      const clean = sanitizeExpenseInput(rawInput);
      const rawId = generateSafeId(cleanPrefix);
      const expenseId = rawId.startsWith(`${cleanPrefix}_`)
        ? rawId
        : `${cleanPrefix}_${rawId}`;
      createdIds.push(expenseId);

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

      batch.set(doc(db, 'users', uid, 'expenses', expenseId), payload);
    }

    await commitOfflineSafe(
      () => batch.commit(),
      (error) => handleFirestoreError(error, OperationType.WRITE, path)
    );
  }

  return createdIds;
}

export async function restoreExpensesBatch(
  uid: string,
  items: Expense[]
): Promise<void> {
  if (items.length === 0) return;
  const CHUNK_SIZE = 350;
  const path = `users/${uid}/expenses`;

  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const item of items.slice(i, i + CHUNK_SIZE)) {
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

      batch.set(doc(db, 'users', uid, 'expenses', expenseId), payload);
    }

    await commitOfflineSafe(
      () => batch.commit(),
      (error) => handleFirestoreError(error, OperationType.WRITE, path)
    );
  }
}

export async function deleteExpensesBatch(
  uid: string,
  expenseIds: string[]
): Promise<void> {
  const validIds = Array.from(
    new Set(expenseIds.filter((id) => BLUEPRINT_LIMITS.ID_PATTERN.test(id)))
  );
  if (validIds.length === 0) return;

  const CHUNK_SIZE = 350;
  const path = `users/${uid}/expenses`;

  for (let i = 0; i < validIds.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const expenseId of validIds.slice(i, i + CHUNK_SIZE)) {
      batch.delete(doc(db, 'users', uid, 'expenses', expenseId));
    }
    await commitOfflineSafe(
      () => batch.commit(),
      (error) => handleFirestoreError(error, OperationType.DELETE, path)
    );
  }
}

export async function seedSampleExpenses(
  uid: string,
  lang: 'bn' | 'en' = 'bn',
  scope: AccountScope = 'personal'
): Promise<void> {
  const samples = getLedgerConfig(scope).getSampleTransactions(lang);

  const batch = writeBatch(db);
  const path = `users/${uid}/expenses`;

  try {
    for (const item of samples) {
      const expenseId = generateSafeId('exp');
      const ref = doc(db, 'users', uid, 'expenses', expenseId);
      const data: Record<string, unknown> = {
        id: expenseId,
        ownerId: uid,
        accountScope: item.accountScope,
        type: item.type,
        title: item.title,
        amount: item.amount,
        category: item.category,
        paymentMethod: item.paymentMethod,
        expenseDate: item.expenseDate,
        transactionTime: item.transactionTime,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (item.note) {
        data.note = item.note;
      }
      batch.set(ref, data);
    }
    await commitOfflineSafe(
      () => batch.commit(),
      (error) => handleFirestoreError(error, OperationType.WRITE, path)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
