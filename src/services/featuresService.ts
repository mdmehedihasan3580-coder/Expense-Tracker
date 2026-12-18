import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  commitOfflineSafe,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  AccountScope,
  BLUEPRINT_LIMITS,
  CustomCategory,
  CustomCategoryIconKey,
  CustomCategoryInput,
  ExpenseCategory,
  PaymentMethod,
  RecurringRule,
  RecurringRuleInput,
  SavingsGoal,
  SavingsGoalInput,
} from '../types/expense';
import { getCurrentTimeString, getTodayDateString } from '../utils/format';
import { roundMoney } from '../utils/ledgerMath';
import { generateSafeId } from './expenseService';

const VALID_CUSTOM_ICONS = new Set<CustomCategoryIconKey>([
  'tag',
  'coffee',
  'utensils',
  'shopping',
  'car',
  'home',
  'zap',
  'wifi',
  'heart',
  'book',
  'gift',
  'briefcase',
  'wallet',
  'trending',
]);

const VALID_HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(raw: unknown, fallback = '#3B50E8'): string {
  if (typeof raw === 'string' && VALID_HEX_COLOR.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

export function sanitizeCustomIcon(
  raw: unknown,
  fallback: CustomCategoryIconKey = 'tag'
): CustomCategoryIconKey {
  if (typeof raw === 'string' && VALID_CUSTOM_ICONS.has(raw as CustomCategoryIconKey)) {
    return raw as CustomCategoryIconKey;
  }
  return fallback;
}

/* ─────────────────────────── Custom Categories ─────────────────────────── */

export function subscribeToCustomCategories(
  uid: string,
  onData: (items: CustomCategory[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/customCategories`;
  const q = query(
    collection(db, 'users', uid, 'customCategories'),
    where('ownerId', '==', uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: CustomCategory[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: String(data.id ?? docSnap.id),
          ownerId: String(data.ownerId ?? uid),
          accountScope: data.accountScope === 'business' ? 'business' : 'personal',
          type: data.type === 'income' ? 'income' : 'expense',
          name: String(data.name ?? ''),
          icon: sanitizeCustomIcon(data.icon),
          color: sanitizeHexColor(data.color),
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

export async function addCustomCategory(
  uid: string,
  input: CustomCategoryInput
): Promise<CustomCategory> {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN);
  if (!name) throw new Error('Category name is required.');

  const id = generateSafeId('ccat');
  const accountScope: AccountScope =
    input.accountScope === 'business' ? 'business' : 'personal';
  const type = input.type === 'income' ? 'income' : 'expense';
  const icon = sanitizeCustomIcon(input.icon);
  const color = sanitizeHexColor(input.color);
  const path = `users/${uid}/customCategories/${id}`;

  const payload = {
    id,
    ownerId: uid,
    accountScope,
    type,
    name,
    icon,
    color,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await commitOfflineSafe(
    () => setDoc(doc(db, 'users', uid, 'customCategories', id), payload),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );

  return {
    id,
    ownerId: uid,
    accountScope,
    type,
    name,
    icon,
    color,
  };
}

export async function deleteCustomCategory(
  uid: string,
  categoryId: string
): Promise<void> {
  const path = `users/${uid}/customCategories/${categoryId}`;
  await commitOfflineSafe(
    () => deleteDoc(doc(db, 'users', uid, 'customCategories', categoryId)),
    (error) => handleFirestoreError(error, OperationType.DELETE, path)
  );
}

export async function restoreCustomCategory(
  uid: string,
  category: CustomCategory
): Promise<void> {
  const id = BLUEPRINT_LIMITS.ID_PATTERN.test(category.id)
    ? category.id
    : generateSafeId('ccat');
  const name = category.name.trim().slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN);
  if (!name) return;
  const path = `users/${uid}/customCategories/${id}`;
  await commitOfflineSafe(
    () =>
      setDoc(doc(db, 'users', uid, 'customCategories', id), {
        id,
        ownerId: uid,
        accountScope: category.accountScope === 'business' ? 'business' : 'personal',
        type: category.type === 'income' ? 'income' : 'expense',
        name,
        icon: sanitizeCustomIcon(category.icon),
        color: sanitizeHexColor(category.color),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );
}

/* ─────────────────────────── Recurring Rules ─────────────────────────── */

export function subscribeToRecurringRules(
  uid: string,
  onData: (items: RecurringRule[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/recurringRules`;
  const q = query(
    collection(db, 'users', uid, 'recurringRules'),
    where('ownerId', '==', uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: RecurringRule[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: String(data.id ?? docSnap.id),
          ownerId: String(data.ownerId ?? uid),
          accountScope: data.accountScope === 'business' ? 'business' : 'personal',
          type: data.type === 'income' ? 'income' : 'expense',
          title: String(data.title ?? ''),
          amount: Number(data.amount ?? 0),
          category: (data.category as ExpenseCategory) ?? 'other',
          ...(typeof data.customCategoryId === 'string' && data.customCategoryId
            ? { customCategoryId: data.customCategoryId }
            : {}),
          ...(typeof data.customCategoryName === 'string' && data.customCategoryName
            ? { customCategoryName: data.customCategoryName }
            : {}),
          paymentMethod: (data.paymentMethod as PaymentMethod) ?? 'cash',
          dayOfMonth: Math.min(28, Math.max(1, Math.round(Number(data.dayOfMonth) || 1))),
          enabled: Boolean(data.enabled),
          autoAdd: Boolean(data.autoAdd),
          ...(typeof data.lastAppliedCycle === 'string' &&
          BLUEPRINT_LIMITS.CYCLE_PATTERN.test(data.lastAppliedCycle)
            ? { lastAppliedCycle: data.lastAppliedCycle }
            : {}),
          ...(typeof data.note === 'string' && data.note ? { note: data.note } : {}),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      items.sort((a, b) => a.dayOfMonth - b.dayOfMonth || a.title.localeCompare(b.title));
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

export async function addRecurringRule(
  uid: string,
  input: RecurringRuleInput
): Promise<string> {
  const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
  const amount = roundMoney(Number(input.amount));
  const dayOfMonth = Math.min(28, Math.max(1, Math.round(Number(input.dayOfMonth) || 1)));
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';

  if (!title) throw new Error('Title is required.');
  if (!Number.isFinite(amount) || amount <= 0 || amount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    throw new Error('Invalid amount.');
  }

  const id = generateSafeId('rec');
  const path = `users/${uid}/recurringRules/${id}`;
  const payload: Record<string, unknown> = {
    id,
    ownerId: uid,
    accountScope: input.accountScope === 'business' ? 'business' : 'personal',
    type: input.type === 'income' ? 'income' : 'expense',
    title,
    amount,
    category: input.category === 'transfer' ? 'other' : input.category,
    paymentMethod: input.paymentMethod,
    dayOfMonth,
    enabled: Boolean(input.enabled),
    autoAdd: Boolean(input.autoAdd),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.customCategoryId && BLUEPRINT_LIMITS.ID_PATTERN.test(input.customCategoryId)) {
    payload.customCategoryId = input.customCategoryId;
  }
  if (input.customCategoryName?.trim()) {
    payload.customCategoryName = input.customCategoryName
      .trim()
      .slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN);
  }
  if (input.lastAppliedCycle && BLUEPRINT_LIMITS.CYCLE_PATTERN.test(input.lastAppliedCycle)) {
    payload.lastAppliedCycle = input.lastAppliedCycle;
  }
  if (note) payload.note = note;

  await commitOfflineSafe(
    () => setDoc(doc(db, 'users', uid, 'recurringRules', id), payload),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );
  return id;
}

export async function updateRecurringRule(
  uid: string,
  ruleId: string,
  patch: Partial<RecurringRuleInput>
): Promise<void> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(ruleId)) {
    throw new Error('Invalid recurring rule ID.');
  }
  const path = `users/${uid}/recurringRules/${ruleId}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.accountScope !== undefined) {
    updatePayload.accountScope = patch.accountScope === 'business' ? 'business' : 'personal';
  }
  if (patch.type !== undefined) {
    updatePayload.type = patch.type === 'income' ? 'income' : 'expense';
  }
  if (patch.title !== undefined) {
    updatePayload.title = patch.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
  }
  if (patch.amount !== undefined) {
    updatePayload.amount = roundMoney(Number(patch.amount));
  }
  if (patch.category !== undefined) {
    updatePayload.category = patch.category === 'transfer' ? 'other' : patch.category;
  }
  if (patch.paymentMethod !== undefined) {
    updatePayload.paymentMethod = patch.paymentMethod;
  }
  if (patch.dayOfMonth !== undefined) {
    updatePayload.dayOfMonth = Math.min(28, Math.max(1, Math.round(Number(patch.dayOfMonth) || 1)));
  }
  if (patch.enabled !== undefined) {
    updatePayload.enabled = Boolean(patch.enabled);
  }
  if (patch.autoAdd !== undefined) {
    updatePayload.autoAdd = Boolean(patch.autoAdd);
  }
  if (patch.lastAppliedCycle && BLUEPRINT_LIMITS.CYCLE_PATTERN.test(patch.lastAppliedCycle)) {
    updatePayload.lastAppliedCycle = patch.lastAppliedCycle;
  }
  if (patch.note !== undefined) {
    updatePayload.note = patch.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN);
  }

  await commitOfflineSafe(
    () => updateDoc(doc(db, 'users', uid, 'recurringRules', ruleId), updatePayload),
    (error) => handleFirestoreError(error, OperationType.UPDATE, path)
  );
}

export async function applyRecurringRuleToLedger(
  uid: string,
  rule: RecurringRule,
  cycleKey: string,
  expenseDate = getTodayDateString()
): Promise<string> {
  const expenseId = generateSafeId('exp');
  const batch = writeBatch(db);

  const expPayload: Record<string, unknown> = {
    id: expenseId,
    ownerId: uid,
    accountScope: rule.accountScope,
    type: rule.type,
    title: rule.title.slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
    amount: roundMoney(rule.amount),
    category: rule.category,
    paymentMethod: rule.paymentMethod,
    expenseDate,
    transactionTime: getCurrentTimeString(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (rule.customCategoryId) expPayload.customCategoryId = rule.customCategoryId;
  if (rule.customCategoryName) expPayload.customCategoryName = rule.customCategoryName;
  if (rule.note) expPayload.note = rule.note;

  batch.set(doc(db, 'users', uid, 'expenses', expenseId), expPayload);
  batch.update(doc(db, 'users', uid, 'recurringRules', rule.id), {
    lastAppliedCycle: cycleKey,
    updatedAt: serverTimestamp(),
  });

  await commitOfflineSafe(
    () => batch.commit(),
    (error) => handleFirestoreError(error, OperationType.WRITE, `users/${uid}/recurringRules/${rule.id}`)
  );
  return expenseId;
}

export async function deleteRecurringRule(
  uid: string,
  ruleId: string
): Promise<void> {
  const path = `users/${uid}/recurringRules/${ruleId}`;
  await commitOfflineSafe(
    () => deleteDoc(doc(db, 'users', uid, 'recurringRules', ruleId)),
    (error) => handleFirestoreError(error, OperationType.DELETE, path)
  );
}

export async function restoreRecurringRule(
  uid: string,
  rule: RecurringRule
): Promise<void> {
  const id = BLUEPRINT_LIMITS.ID_PATTERN.test(rule.id) ? rule.id : generateSafeId('rec');
  const title = rule.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
  const amount = roundMoney(Number(rule.amount));
  if (!title || !Number.isFinite(amount) || amount <= 0) return;
  const dayOfMonth = Math.min(28, Math.max(1, Math.round(Number(rule.dayOfMonth) || 1)));
  const note = rule.note ? rule.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
  const path = `users/${uid}/recurringRules/${id}`;
  const payload: Record<string, unknown> = {
    id,
    ownerId: uid,
    accountScope: rule.accountScope === 'business' ? 'business' : 'personal',
    type: rule.type === 'income' ? 'income' : 'expense',
    title,
    amount,
    category: rule.category === 'transfer' ? 'other' : rule.category,
    paymentMethod: rule.paymentMethod,
    dayOfMonth,
    enabled: Boolean(rule.enabled),
    autoAdd: Boolean(rule.autoAdd),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (rule.customCategoryId && BLUEPRINT_LIMITS.ID_PATTERN.test(rule.customCategoryId)) {
    payload.customCategoryId = rule.customCategoryId;
  }
  if (rule.customCategoryName?.trim()) {
    payload.customCategoryName = rule.customCategoryName
      .trim()
      .slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN);
  }
  if (rule.lastAppliedCycle && BLUEPRINT_LIMITS.CYCLE_PATTERN.test(rule.lastAppliedCycle)) {
    payload.lastAppliedCycle = rule.lastAppliedCycle;
  }
  if (note) payload.note = note;

  await commitOfflineSafe(
    () => setDoc(doc(db, 'users', uid, 'recurringRules', id), payload),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );
}

/* ─────────────────────────── Savings Goals ─────────────────────────── */

export function subscribeToSavingsGoals(
  uid: string,
  onData: (items: SavingsGoal[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/savingsGoals`;
  const q = query(
    collection(db, 'users', uid, 'savingsGoals'),
    where('ownerId', '==', uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavingsGoal[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: String(data.id ?? docSnap.id),
          ownerId: String(data.ownerId ?? uid),
          accountScope: data.accountScope === 'business' ? 'business' : 'personal',
          title: String(data.title ?? ''),
          targetAmount: Number(data.targetAmount ?? 0),
          savedAmount: Number(data.savedAmount ?? 0),
          color: sanitizeHexColor(data.color, '#10B981'),
          ...(typeof data.targetDate === 'string' &&
          BLUEPRINT_LIMITS.DATE_PATTERN.test(data.targetDate)
            ? { targetDate: data.targetDate }
            : {}),
          ...(typeof data.note === 'string' && data.note ? { note: data.note } : {}),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      items.sort((a, b) => a.title.localeCompare(b.title));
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

export async function addSavingsGoal(
  uid: string,
  input: SavingsGoalInput
): Promise<string> {
  const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN);
  const targetAmount = roundMoney(Number(input.targetAmount));
  const savedAmount = Math.max(0, roundMoney(Number(input.savedAmount ?? 0)));
  const color = sanitizeHexColor(input.color, '#10B981');
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';

  if (!title) throw new Error('Goal title is required.');
  if (!Number.isFinite(targetAmount) || targetAmount <= 0 || targetAmount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    throw new Error('Invalid target amount.');
  }

  const id = generateSafeId('goal');
  const path = `users/${uid}/savingsGoals/${id}`;
  const payload: Record<string, unknown> = {
    id,
    ownerId: uid,
    accountScope: input.accountScope === 'business' ? 'business' : 'personal',
    title,
    targetAmount,
    savedAmount,
    color,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.targetDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(input.targetDate)) {
    payload.targetDate = input.targetDate;
  }
  if (note) payload.note = note;

  await commitOfflineSafe(
    () => setDoc(doc(db, 'users', uid, 'savingsGoals', id), payload),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );
  return id;
}

export async function adjustSavingsGoalAmount(
  uid: string,
  goal: SavingsGoal,
  deltaAmount: number,
  options?: {
    syncWallet?: boolean;
    paymentMethod?: PaymentMethod;
    expenseTitle?: string;
  }
): Promise<void> {
  const roundedDelta = roundMoney(deltaAmount);
  if (roundedDelta === 0) return;

  const nextSaved = Math.min(
    BLUEPRINT_LIMITS.MAX_AMOUNT,
    Math.max(0, roundMoney(goal.savedAmount + roundedDelta))
  );
  const actualDelta = roundMoney(nextSaved - goal.savedAmount);
  if (actualDelta === 0) return;

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'savingsGoals', goal.id), {
    savedAmount: nextSaved,
    updatedAt: serverTimestamp(),
  });

  if (options?.syncWallet && options.paymentMethod) {
    const expId = generateSafeId('wadj');
    const isDeposit = actualDelta > 0;
    batch.set(doc(db, 'users', uid, 'expenses', expId), {
      id: expId,
      ownerId: uid,
      accountScope: goal.accountScope,
      type: isDeposit ? 'expense' : 'income',
      title: (options.expenseTitle || goal.title).slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
      amount: Math.abs(actualDelta),
      category: isDeposit ? 'other' : 'other_income',
      paymentMethod: options.paymentMethod,
      expenseDate: getTodayDateString(),
      transactionTime: getCurrentTimeString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await commitOfflineSafe(
    () => batch.commit(),
    (error) => handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/savingsGoals/${goal.id}`)
  );
}

export async function deleteSavingsGoal(
  uid: string,
  goalId: string
): Promise<void> {
  const path = `users/${uid}/savingsGoals/${goalId}`;
  await commitOfflineSafe(
    () => deleteDoc(doc(db, 'users', uid, 'savingsGoals', goalId)),
    (error) => handleFirestoreError(error, OperationType.DELETE, path)
  );
}

export async function restoreSavingsGoal(
  uid: string,
  goal: SavingsGoal
): Promise<void> {
  const id = BLUEPRINT_LIMITS.ID_PATTERN.test(goal.id) ? goal.id : generateSafeId('goal');
  const title = goal.title.trim().slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN);
  const targetAmount = roundMoney(Number(goal.targetAmount));
  const savedAmount = Math.max(0, roundMoney(Number(goal.savedAmount ?? 0)));
  if (!title || !Number.isFinite(targetAmount) || targetAmount <= 0) return;
  const note = goal.note ? goal.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
  const path = `users/${uid}/savingsGoals/${id}`;
  const payload: Record<string, unknown> = {
    id,
    ownerId: uid,
    accountScope: goal.accountScope === 'business' ? 'business' : 'personal',
    title,
    targetAmount,
    savedAmount,
    color: sanitizeHexColor(goal.color, '#10B981'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (goal.targetDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(goal.targetDate)) {
    payload.targetDate = goal.targetDate;
  }
  if (note) payload.note = note;

  await commitOfflineSafe(
    () => setDoc(doc(db, 'users', uid, 'savingsGoals', id), payload),
    (error) => handleFirestoreError(error, OperationType.CREATE, path)
  );
}
