import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { writeBatch, doc, serverTimestamp } from 'firebase/firestore';
import { BUSINESS_DEFAULT_BUDGET } from '../config/businessLedger';
import { getLedgerConfig } from '../config/ledgerRegistry';
import { PERSONAL_DEFAULT_BUDGET } from '../config/personalLedger';
import { commitOfflineSafe, db, handleFirestoreError, OperationType } from '../firebase';
import { isNativeMobile } from '../platform/capacitor';
import {
  AccountScope,
  BLUEPRINT_LIMITS,
  BusinessPerson,
  BusinessPersonInput,
  BusinessPersonRole,
  BusinessTradeInput,
  CustomCategory,
  CustomCategoryInput,
  DebtCreateInput,
  DebtDirection,
  DebtFundingMode,
  DebtRecord,
  DebtSettlement,
  DebtSettlementInput,
  DebtStatus,
  Expense,
  ExpenseInput,
  PaymentMethod,
  PersonalFundingSource,
  PersonFifoPaymentInput,
  RecurringRule,
  RecurringRuleInput,
  SavingsGoal,
  SavingsGoalInput,
  TransactionType,
  UserProfile,
} from '../types/expense';
import { getCurrentTimeString, getTodayDateString } from '../utils/format';
import {
  compareDebtsNewestFirst,
  computeFifoAllocations,
  getRecordTimestampMs,
  roundMoney,
} from '../utils/ledgerMath';
import { generateSafeId, sanitizeExpenseInput } from './expenseService';
import { sanitizeCustomIcon, sanitizeHexColor } from './featuresService';

export const LOCAL_DRIVE_UID = 'local-drive';
const LOCAL_MODE_PREF_KEY = 'hishabkhata_storage_mode';
const LOCAL_DRIVE_STORAGE_KEY = 'hishabkhata_local_drive_v1';
const LOCAL_DRIVE_FILE_NAME = 'hishabkhata-local-drive.json';
const CLOUD_MIRROR_PREFIX = 'hishabkhata_cloud_mirror_';

export interface LocalDriveSnapshot {
  version: 1;
  updatedAt: string;
  profile: UserProfile;
  expenses: Expense[];
  debts: DebtRecord[];
  debtSettlements: DebtSettlement[];
  businessPersons: BusinessPerson[];
  customCategories: CustomCategory[];
  recurringRules: RecurringRule[];
  savingsGoals: SavingsGoal[];
}

function createDefaultSnapshot(): LocalDriveSnapshot {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    profile: {
      uid: LOCAL_DRIVE_UID,
      displayName: 'Local User',
      monthlyBudget: PERSONAL_DEFAULT_BUDGET,
      businessBudget: BUSINESS_DEFAULT_BUDGET,
      currency: 'BDT',
    },
    expenses: [],
    debts: [],
    debtSettlements: [],
    businessPersons: [],
    customCategories: [],
    recurringRules: [],
    savingsGoals: [],
  };
}

function normalizeSnapshot(raw: unknown): LocalDriveSnapshot {
  const base = createDefaultSnapshot();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<LocalDriveSnapshot>;
  const profile =
    obj.profile && typeof obj.profile === 'object'
      ? {
          uid: LOCAL_DRIVE_UID,
          displayName:
            typeof obj.profile.displayName === 'string' && obj.profile.displayName.trim()
              ? obj.profile.displayName.trim()
              : base.profile.displayName,
          monthlyBudget:
            typeof obj.profile.monthlyBudget === 'number' &&
            Number.isFinite(obj.profile.monthlyBudget)
              ? obj.profile.monthlyBudget
              : PERSONAL_DEFAULT_BUDGET,
          businessBudget:
            typeof obj.profile.businessBudget === 'number' &&
            Number.isFinite(obj.profile.businessBudget)
              ? obj.profile.businessBudget
              : BUSINESS_DEFAULT_BUDGET,
          currency: 'BDT' as const,
        }
      : base.profile;

  return {
    version: 1,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
    profile,
    expenses: Array.isArray(obj.expenses) ? obj.expenses : [],
    debts: Array.isArray(obj.debts) ? obj.debts : [],
    debtSettlements: Array.isArray(obj.debtSettlements) ? obj.debtSettlements : [],
    businessPersons: Array.isArray(obj.businessPersons) ? obj.businessPersons : [],
    customCategories: Array.isArray(obj.customCategories) ? obj.customCategories : [],
    recurringRules: Array.isArray(obj.recurringRules) ? obj.recurringRules : [],
    savingsGoals: Array.isArray(obj.savingsGoals) ? obj.savingsGoals : [],
  };
}

export function getStoredStorageMode(): 'local' | 'cloud' {
  try {
    return localStorage.getItem(LOCAL_MODE_PREF_KEY) === 'local' ? 'local' : 'cloud';
  } catch {
    return 'cloud';
  }
}

export function setStoredStorageMode(mode: 'local' | 'cloud'): void {
  try {
    if (mode === 'local') {
      localStorage.setItem(LOCAL_MODE_PREF_KEY, 'local');
    } else {
      localStorage.removeItem(LOCAL_MODE_PREF_KEY);
    }
  } catch {
    // ignore
  }
}

export function readLocalDriveSync(): LocalDriveSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_DRIVE_STORAGE_KEY);
    if (!raw) return createDefaultSnapshot();
    return normalizeSnapshot(JSON.parse(raw));
  } catch {
    return createDefaultSnapshot();
  }
}

export function hasLocalDriveRecords(): boolean {
  const snap = readLocalDriveSync();
  return (
    snap.expenses.length > 0 ||
    snap.debts.length > 0 ||
    snap.debtSettlements.length > 0 ||
    snap.businessPersons.length > 0 ||
    snap.customCategories.length > 0 ||
    snap.recurringRules.length > 0 ||
    snap.savingsGoals.length > 0
  );
}

async function persistLocalDrive(snapshot: LocalDriveSnapshot): Promise<LocalDriveSnapshot> {
  const next: LocalDriveSnapshot = {
    ...snapshot,
    updatedAt: new Date().toISOString(),
  };
  const serialized = JSON.stringify(next);

  try {
    localStorage.setItem(LOCAL_DRIVE_STORAGE_KEY, serialized);
  } catch {
    // ignore quota errors
  }

  if (isNativeMobile()) {
    try {
      await Filesystem.writeFile({
        path: LOCAL_DRIVE_FILE_NAME,
        data: serialized,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
    } catch (err) {
      console.warn('Local device file write skipped:', err);
    }
  }

  return next;
}

export async function hydrateLocalDriveFromDeviceFile(): Promise<LocalDriveSnapshot> {
  const localSnap = readLocalDriveSync();
  if (!isNativeMobile()) {
    return localSnap;
  }

  try {
    const res = await Filesystem.readFile({
      path: LOCAL_DRIVE_FILE_NAME,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    if (typeof res.data === 'string' && res.data.trim()) {
      const fileSnap = normalizeSnapshot(JSON.parse(res.data));
      const localCount =
        localSnap.expenses.length +
        localSnap.debts.length +
        localSnap.businessPersons.length +
        localSnap.customCategories.length +
        localSnap.recurringRules.length +
        localSnap.savingsGoals.length;
      const fileCount =
        fileSnap.expenses.length +
        fileSnap.debts.length +
        fileSnap.businessPersons.length +
        fileSnap.customCategories.length +
        fileSnap.recurringRules.length +
        fileSnap.savingsGoals.length;

      if (
        fileCount > 0 &&
        (localCount === 0 || fileSnap.updatedAt > localSnap.updatedAt)
      ) {
        try {
          localStorage.setItem(LOCAL_DRIVE_STORAGE_KEY, JSON.stringify(fileSnap));
        } catch {
          // ignore
        }
        return fileSnap;
      }
    }
  } catch {
    // File does not exist yet on first run — write current snapshot to create it cleanly
    if (
      localSnap.expenses.length > 0 ||
      localSnap.debts.length > 0 ||
      localSnap.businessPersons.length > 0 ||
      localSnap.customCategories.length > 0 ||
      localSnap.recurringRules.length > 0 ||
      localSnap.savingsGoals.length > 0
    ) {
      void persistLocalDrive(localSnap);
    }
  }

  return localSnap;
}

export async function mirrorCloudSnapshotToDevice(
  uid: string,
  data: {
    profile: UserProfile | null;
    expenses: Expense[];
    debts: DebtRecord[];
    debtSettlements: DebtSettlement[];
    businessPersons: BusinessPerson[];
    customCategories?: CustomCategory[];
    recurringRules?: RecurringRule[];
    savingsGoals?: SavingsGoal[];
  }
): Promise<void> {
  if (!uid) return;
  const payload = JSON.stringify({
    version: 1,
    uid,
    updatedAt: new Date().toISOString(),
    ...data,
  });

  try {
    localStorage.setItem(`${CLOUD_MIRROR_PREFIX}${uid}`, payload);
  } catch {
    // ignore
  }

  if (isNativeMobile()) {
    try {
      await Filesystem.writeFile({
        path: `hishabkhata-cloud-${uid}.json`,
        data: payload,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
    } catch {
      // ignore
    }
  }
}

export function readCloudMirrorProfile(uid: string): UserProfile | null {
  try {
    const raw = localStorage.getItem(`${CLOUD_MIRROR_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { profile?: UserProfile | null };
    return parsed?.profile ?? null;
  } catch {
    return null;
  }
}

export async function exportWorkspaceBackupFile(
  payload: unknown,
  fileName = `hishabkhata-backup-${new Date().toISOString().slice(0, 10)}.json`
): Promise<{ location: 'documents' | 'data' | 'download'; path: string }> {
  const serialized = JSON.stringify(payload, null, 2);

  if (isNativeMobile()) {
    try {
      const perm = await Filesystem.checkPermissions();
      if (perm.publicStorage !== 'granted') {
        await Filesystem.requestPermissions().catch(() => {});
      }
      const res = await Filesystem.writeFile({
        path: `HishabKhata/${fileName}`,
        data: serialized,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      return { location: 'documents', path: res.uri || `Documents/HishabKhata/${fileName}` };
    } catch {
      const res = await Filesystem.writeFile({
        path: fileName,
        data: serialized,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      return { location: 'data', path: res.uri || fileName };
    }
  }

  const blob = new Blob([serialized], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return { location: 'download', path: fileName };
}

function sortExpenses(items: Expense[]): Expense[] {
  return [...items].sort((a, b) => {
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
}

function sortDebts(items: DebtRecord[]): DebtRecord[] {
  return [...items].sort(compareDebtsNewestFirst);
}

function sortSettlements(items: DebtSettlement[]): DebtSettlement[] {
  return [...items].sort((a, b) => {
    const aMs = getRecordTimestampMs(a.createdAt);
    const bMs = getRecordTimestampMs(b.createdAt);
    if (aMs !== bMs) return bMs - aMs;
    if (a.settlementDate !== b.settlementDate) {
      return b.settlementDate.localeCompare(a.settlementDate);
    }
    return b.id.localeCompare(a.id);
  });
}

function resolveDebtStatus(paidAmount: number, totalAmount: number): DebtStatus {
  if (paidAmount <= 0) return 'open';
  if (paidAmount >= totalAmount) return 'settled';
  return 'partial';
}

export async function localUpdateUserBudget(
  monthlyBudget: number,
  businessBudget: number,
  displayName: string
): Promise<LocalDriveSnapshot> {
  const cleanName = displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX_LEN);
  const cleanPersonal = Math.round(Number(monthlyBudget));
  const cleanBusiness = Math.round(Number(businessBudget));

  if (!cleanName) throw new Error('Name cannot be empty.');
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

  const snap = readLocalDriveSync();
  return persistLocalDrive({
    ...snap,
    profile: {
      ...snap.profile,
      displayName: cleanName,
      monthlyBudget: cleanPersonal,
      businessBudget: cleanBusiness,
    },
  });
}

export async function localAddExpense(rawInput: ExpenseInput): Promise<LocalDriveSnapshot> {
  const clean = sanitizeExpenseInput(rawInput);
  const snap = readLocalDriveSync();
  const expenseId = generateSafeId('exp');
  const now = new Date().toISOString();

  const item: Expense = {
    id: expenseId,
    ownerId: LOCAL_DRIVE_UID,
    accountScope: clean.accountScope,
    ...(clean.toAccountScope ? { toAccountScope: clean.toAccountScope } : {}),
    type: clean.type,
    title: clean.title,
    amount: clean.amount,
    category: clean.category,
    ...(clean.customCategoryId ? { customCategoryId: clean.customCategoryId } : {}),
    ...(clean.customCategoryName ? { customCategoryName: clean.customCategoryName } : {}),
    paymentMethod: clean.paymentMethod,
    ...(clean.toPaymentMethod ? { toPaymentMethod: clean.toPaymentMethod } : {}),
    ...(clean.debtId ? { debtId: clean.debtId } : {}),
    expenseDate: clean.expenseDate,
    transactionTime: clean.transactionTime,
    ...(clean.note ? { note: clean.note } : {}),
    createdAt: now,
    updatedAt: now,
  };

  return persistLocalDrive({
    ...snap,
    expenses: sortExpenses([item, ...snap.expenses]),
  });
}

export async function localUpdateExpense(
  expenseId: string,
  rawInput: ExpenseInput
): Promise<LocalDriveSnapshot> {
  const clean = sanitizeExpenseInput(rawInput);
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();

  const expenses = snap.expenses.map((exp) => {
    if (exp.id !== expenseId) return exp;
    return {
      id: exp.id,
      ownerId: LOCAL_DRIVE_UID,
      accountScope: clean.accountScope,
      ...(clean.toAccountScope ? { toAccountScope: clean.toAccountScope } : {}),
      type: clean.type,
      title: clean.title,
      amount: clean.amount,
      category: clean.category,
      ...(clean.customCategoryId ? { customCategoryId: clean.customCategoryId } : {}),
      ...(clean.customCategoryName ? { customCategoryName: clean.customCategoryName } : {}),
      paymentMethod: clean.paymentMethod,
      ...(clean.toPaymentMethod ? { toPaymentMethod: clean.toPaymentMethod } : {}),
      ...(clean.debtId ? { debtId: clean.debtId } : exp.debtId ? { debtId: exp.debtId } : {}),
      expenseDate: clean.expenseDate,
      transactionTime: clean.transactionTime,
      note: clean.note ?? '',
      createdAt: exp.createdAt ?? now,
      updatedAt: now,
    } satisfies Expense;
  });

  return persistLocalDrive({
    ...snap,
    expenses: sortExpenses(expenses),
  });
}

export async function localDeleteExpense(expenseId: string): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  return persistLocalDrive({
    ...snap,
    expenses: snap.expenses.filter((e) => e.id !== expenseId),
  });
}

export async function localAddExpensesBatch(
  inputs: ExpenseInput[],
  idPrefix = 'exp'
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  if (inputs.length === 0) return snap;

  const now = new Date().toISOString();
  const cleanPrefix = idPrefix.replace(/[^a-zA-Z0-9]/g, '') || 'exp';
  const created: Expense[] = inputs.map((rawInput) => {
    const clean = sanitizeExpenseInput(rawInput);
    const rawId = generateSafeId(cleanPrefix);
    const expenseId = rawId.startsWith(`${cleanPrefix}_`)
      ? rawId
      : `${cleanPrefix}_${rawId}`;

    return {
      id: expenseId,
      ownerId: LOCAL_DRIVE_UID,
      accountScope: clean.accountScope,
      ...(clean.toAccountScope ? { toAccountScope: clean.toAccountScope } : {}),
      type: clean.type,
      title: clean.title,
      amount: clean.amount,
      category: clean.category,
      ...(clean.customCategoryId ? { customCategoryId: clean.customCategoryId } : {}),
      ...(clean.customCategoryName ? { customCategoryName: clean.customCategoryName } : {}),
      paymentMethod: clean.paymentMethod,
      ...(clean.toPaymentMethod ? { toPaymentMethod: clean.toPaymentMethod } : {}),
      ...(clean.debtId ? { debtId: clean.debtId } : {}),
      expenseDate: clean.expenseDate,
      transactionTime: clean.transactionTime,
      ...(clean.note ? { note: clean.note } : {}),
      createdAt: now,
      updatedAt: now,
    };
  });

  return persistLocalDrive({
    ...snap,
    expenses: sortExpenses([...created, ...snap.expenses]),
  });
}

export async function localRestoreExpensesBatch(
  items: Expense[]
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  if (items.length === 0) return snap;

  const existingIds = new Set(snap.expenses.map((e) => e.id));
  const now = new Date().toISOString();
  const restored: Expense[] = [];

  for (const item of items) {
    if (existingIds.has(item.id)) continue;
    existingIds.add(item.id);
    restored.push({
      ...item,
      ownerId: LOCAL_DRIVE_UID,
      updatedAt: now,
    });
  }

  if (restored.length === 0) return snap;
  return persistLocalDrive({
    ...snap,
    expenses: sortExpenses([...restored, ...snap.expenses]),
  });
}

export async function localDeleteExpensesBatch(
  expenseIds: string[]
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  if (expenseIds.length === 0) return snap;
  const removeSet = new Set(expenseIds);
  return persistLocalDrive({
    ...snap,
    expenses: snap.expenses.filter((e) => !removeSet.has(e.id)),
  });
}

export async function localSeedSamples(
  lang: 'bn' | 'en' = 'bn',
  scope: AccountScope = 'personal'
): Promise<LocalDriveSnapshot> {
  const samples = getLedgerConfig(scope).getSampleTransactions(lang);
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();

  const created: Expense[] = samples.map((item) => ({
    id: generateSafeId('exp'),
    ownerId: LOCAL_DRIVE_UID,
    accountScope: item.accountScope,
    type: item.type,
    title: item.title,
    amount: item.amount,
    category: item.category,
    paymentMethod: item.paymentMethod,
    expenseDate: item.expenseDate,
    transactionTime: item.transactionTime,
    ...(item.note ? { note: item.note } : {}),
    createdAt: now,
    updatedAt: now,
  }));

  return persistLocalDrive({
    ...snap,
    expenses: sortExpenses([...created, ...snap.expenses]),
  });
}

export async function localAddBusinessPerson(
  input: BusinessPersonInput
): Promise<LocalDriveSnapshot> {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN);
  const phone = input.phone ? input.phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX_LEN) : '';
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';
  const role: BusinessPersonRole =
    input.role === 'customer' || input.role === 'supplier' ? input.role : 'both';

  if (!name) throw new Error('Person name is required.');

  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
  const person: BusinessPerson = {
    id: generateSafeId('per'),
    ownerId: LOCAL_DRIVE_UID,
    name,
    role,
    ...(phone ? { phone } : {}),
    ...(note ? { note } : {}),
    createdAt: now,
    updatedAt: now,
  };

  const nextPersons = [...snap.businessPersons, person].sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  return persistLocalDrive({
    ...snap,
    businessPersons: nextPersons,
  });
}

export async function localDeleteBusinessPerson(
  personId: string
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  return persistLocalDrive({
    ...snap,
    businessPersons: snap.businessPersons.filter((p) => p.id !== personId),
  });
}

export async function localRestoreBusinessPerson(
  person: BusinessPerson
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  if (snap.businessPersons.some((p) => p.id === person.id)) return snap;
  const now = new Date().toISOString();
  const nextPersons = [...snap.businessPersons, { ...person, updatedAt: now }].sort(
    (a, b) => a.name.localeCompare(b.name)
  );
  return persistLocalDrive({
    ...snap,
    businessPersons: nextPersons,
  });
}

export async function localRecordBusinessTrade(
  input: BusinessTradeInput,
  lang: 'bn' | 'en' = 'bn'
): Promise<LocalDriveSnapshot> {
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
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();

  let nextExpenses = [...snap.expenses];
  let linkedExpenseId: string | undefined;

  if (!isCredit) {
    linkedExpenseId = generateSafeId('exp');
    const expType: TransactionType = isBuy ? 'expense' : 'income';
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

    nextExpenses = sortExpenses([
      {
        id: linkedExpenseId,
        ownerId: LOCAL_DRIVE_UID,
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
        createdAt: now,
        updatedAt: now,
      },
      ...nextExpenses,
    ]);
  }

  const debt: DebtRecord = {
    id: debtId,
    ownerId: LOCAL_DRIVE_UID,
    accountScope: 'business',
    direction,
    fundingMode: isCredit ? 'credit' : 'wallet',
    personName,
    itemTitle,
    totalAmount: amount,
    paidAmount: isCredit ? 0 : amount,
    ...(!isBuy && costAmount !== undefined ? { costAmount } : {}),
    ...(!isCredit ? { paymentMethod: input.paymentMethod } : {}),
    ...(linkedExpenseId ? { linkedExpenseId } : {}),
    debtDate: input.tradeDate,
    status: isCredit ? 'open' : 'settled',
    ...(note ? { note } : {}),
    createdAt: now,
    updatedAt: now,
  };

  return persistLocalDrive({
    ...snap,
    expenses: nextExpenses,
    debts: sortDebts([debt, ...snap.debts]),
  });
}

export async function localRecordDebtSettlement(
  debt: DebtRecord,
  input: DebtSettlementInput,
  lang: 'bn' | 'en' = 'bn'
): Promise<LocalDriveSnapshot> {
  const amount = Math.round(Number(input.amount) * 100) / 100;
  const remaining = Math.max(0, Math.round((debt.totalAmount - debt.paidAmount) * 100) / 100);
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';

  if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
    throw new Error('Settlement amount exceeds remaining balance.');
  }
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(input.settlementDate)) {
    throw new Error('Invalid date.');
  }

  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
  const nextPaid = Math.min(
    debt.totalAmount,
    Math.round((debt.paidAmount + amount) * 100) / 100
  );
  const nextStatus = resolveDebtStatus(nextPaid, debt.totalAmount);
  const settlementId = generateSafeId('settle');

  let nextExpenses = [...snap.expenses];
  let nextGoals = [...snap.savingsGoals];
  let linkedExpenseId: string | undefined;
  let didRestoreSavings = false;

  if (input.restoreSavings && debt.direction === 'receivable' && debt.linkedSavingsGoalId) {
    const goalExists = nextGoals.some((g) => g.id === debt.linkedSavingsGoalId);
    if (goalExists) {
      nextGoals = nextGoals.map((g) => {
        if (g.id !== debt.linkedSavingsGoalId) return g;
        const nextSaved = Math.min(
          BLUEPRINT_LIMITS.MAX_AMOUNT,
          roundMoney(g.savedAmount + amount)
        );
        return { ...g, savedAmount: nextSaved, updatedAt: now };
      });
      didRestoreSavings = true;
    }
  }

  if (input.affectWallet) {
    linkedExpenseId = generateSafeId('exp');
    const walletType: TransactionType = debt.direction === 'receivable' ? 'income' : 'expense';
    const prefix =
      debt.direction === 'receivable'
        ? lang === 'bn'
          ? 'বাকি আদায়'
          : 'Debt Collected'
        : lang === 'bn'
          ? 'বাকি পরিশোধ'
          : 'Debt Paid';

    nextExpenses = sortExpenses([
      {
        id: linkedExpenseId,
        ownerId: LOCAL_DRIVE_UID,
        accountScope: debt.accountScope,
        type: walletType,
        title: `${prefix}: ${debt.personName}`.slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
        amount,
        category: debt.direction === 'receivable' ? 'business' : 'other',
        paymentMethod: input.paymentMethod,
        debtId: debt.id,
        expenseDate: input.settlementDate,
        transactionTime: getCurrentTimeString(),
        note: note || debt.itemTitle.slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN),
        createdAt: now,
        updatedAt: now,
      },
      ...nextExpenses,
    ]);
  }

  const settlement: DebtSettlement = {
    id: settlementId,
    ownerId: LOCAL_DRIVE_UID,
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
    createdAt: now,
    updatedAt: now,
  };

  const nextDebts = sortDebts(
    snap.debts.map((d) =>
      d.id === debt.id ? { ...d, paidAmount: nextPaid, status: nextStatus, updatedAt: now } : d
    )
  );

  return persistLocalDrive({
    ...snap,
    expenses: nextExpenses,
    savingsGoals: nextGoals,
    debts: nextDebts,
    debtSettlements: sortSettlements([settlement, ...snap.debtSettlements]),
  });
}

export async function localRecordPersonFifoPayment(
  input: PersonFifoPaymentInput,
  lang: 'bn' | 'en' = 'bn'
): Promise<LocalDriveSnapshot> {
  const amount = Math.round(Number(input.amount) * 100) / 100;
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';

  if (!input.personName.trim()) {
    throw new Error('Person name is required.');
  }
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(input.settlementDate)) {
    throw new Error('Invalid date.');
  }

  const snap = readLocalDriveSync();
  const { allocations, unallocated, totalAvailableDue } = computeFifoAllocations(
    snap.debts,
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

  const now = new Date().toISOString();
  const txTime = getCurrentTimeString();
  const walletType: TransactionType =
    input.direction === 'receivable' ? 'income' : 'expense';
  const prefix =
    input.direction === 'receivable'
      ? lang === 'bn'
        ? 'বাকি আদায়'
        : 'Debt Collected'
      : lang === 'bn'
        ? 'বাকি পরিশোধ'
        : 'Debt Paid';

  const addedExpenses: Expense[] = [];
  const addedSettlements: DebtSettlement[] = [];
  const patchByDebtId = new Map<
    string,
    { paidAmount: number; status: DebtStatus }
  >();

  for (const alloc of allocations) {
    const settlementId = generateSafeId('settle');
    let linkedExpenseId: string | undefined;

    if (input.affectWallet) {
      linkedExpenseId = generateSafeId('exp');
      addedExpenses.push({
        id: linkedExpenseId,
        ownerId: LOCAL_DRIVE_UID,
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
        note: (note || alloc.debt.itemTitle).slice(
          0,
          BLUEPRINT_LIMITS.NOTE_MAX_LEN
        ),
        createdAt: now,
        updatedAt: now,
      });
    }

    addedSettlements.push({
      id: settlementId,
      ownerId: LOCAL_DRIVE_UID,
      debtId: alloc.debt.id,
      accountScope: 'business',
      direction: input.direction,
      amount: alloc.allocated,
      paymentMethod: input.paymentMethod,
      affectWallet: input.affectWallet,
      ...(linkedExpenseId ? { linkedExpenseId } : {}),
      settlementDate: input.settlementDate,
      ...(note ? { note } : {}),
      createdAt: now,
      updatedAt: now,
    });

    patchByDebtId.set(alloc.debt.id, {
      paidAmount: alloc.nextPaid,
      status: alloc.nextStatus,
    });
  }

  const nextExpenses =
    addedExpenses.length > 0
      ? sortExpenses([...addedExpenses, ...snap.expenses])
      : snap.expenses;
  const nextDebts = sortDebts(
    snap.debts.map((d) => {
      const patch = patchByDebtId.get(d.id);
      return patch ? { ...d, ...patch, updatedAt: now } : d;
    })
  );
  const nextSettlements = sortSettlements([
    ...addedSettlements,
    ...snap.debtSettlements,
  ]);

  return persistLocalDrive({
    ...snap,
    expenses: nextExpenses,
    debts: nextDebts,
    debtSettlements: nextSettlements,
  });
}

export async function localDeleteDebtSettlement(
  debt: DebtRecord,
  settlement: DebtSettlement
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
  const nextPaid = Math.max(
    0,
    Math.round((debt.paidAmount - settlement.amount) * 100) / 100
  );
  const nextStatus = resolveDebtStatus(nextPaid, debt.totalAmount);

  const nextGoals =
    settlement.restoreSavings && settlement.linkedSavingsGoalId
      ? snap.savingsGoals.map((g) =>
          g.id === settlement.linkedSavingsGoalId
            ? {
                ...g,
                savedAmount: Math.max(0, roundMoney(g.savedAmount - settlement.amount)),
                updatedAt: now,
              }
            : g
        )
      : snap.savingsGoals;

  return persistLocalDrive({
    ...snap,
    expenses: settlement.linkedExpenseId
      ? snap.expenses.filter((e) => e.id !== settlement.linkedExpenseId)
      : snap.expenses,
    savingsGoals: nextGoals,
    debtSettlements: snap.debtSettlements.filter((s) => s.id !== settlement.id),
    debts: sortDebts(
      snap.debts.map((d) =>
        d.id === debt.id ? { ...d, paidAmount: nextPaid, status: nextStatus, updatedAt: now } : d
      )
    ),
  });
}

export async function localRestoreDebtSettlement(
  debt: DebtRecord,
  settlement: DebtSettlement,
  linkedExpense?: Expense
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
  const targetDebt = snap.debts.find((d) => d.id === debt.id);
  if (!targetDebt) return snap;

  const alreadyExists = snap.debtSettlements.some((s) => s.id === settlement.id);
  const nextPaid = alreadyExists
    ? targetDebt.paidAmount
    : Math.min(targetDebt.totalAmount, roundMoney(targetDebt.paidAmount + settlement.amount));
  const nextStatus = resolveDebtStatus(nextPaid, targetDebt.totalAmount);

  const nextExpenses =
    linkedExpense && !snap.expenses.some((e) => e.id === linkedExpense.id)
      ? sortExpenses([{ ...linkedExpense, updatedAt: now }, ...snap.expenses])
      : snap.expenses;

  const nextGoals =
    !alreadyExists && settlement.restoreSavings && settlement.linkedSavingsGoalId
      ? snap.savingsGoals.map((g) =>
          g.id === settlement.linkedSavingsGoalId
            ? {
                ...g,
                savedAmount: Math.min(
                  BLUEPRINT_LIMITS.MAX_AMOUNT,
                  roundMoney(g.savedAmount + settlement.amount)
                ),
                updatedAt: now,
              }
            : g
        )
      : snap.savingsGoals;

  return persistLocalDrive({
    ...snap,
    expenses: nextExpenses,
    savingsGoals: nextGoals,
    debtSettlements: alreadyExists
      ? snap.debtSettlements
      : sortSettlements([{ ...settlement, updatedAt: now }, ...snap.debtSettlements]),
    debts: sortDebts(
      snap.debts.map((d) =>
        d.id === debt.id ? { ...d, paidAmount: nextPaid, status: nextStatus, updatedAt: now } : d
      )
    ),
  });
}

export async function localAddDebtRecord(
  input: DebtCreateInput,
  lang: 'bn' | 'en' = 'bn'
): Promise<LocalDriveSnapshot> {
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

  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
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

  let nextExpenses = [...snap.expenses];
  let nextGoals = [...snap.savingsGoals];
  let linkedExpenseId: string | undefined;
  let resolvedGoalTitle: string | undefined;

  if (requestedSource === 'savings') {
    const goalId = input.linkedSavingsGoalId?.trim();
    const goal = goalId ? nextGoals.find((g) => g.id === goalId) : undefined;
    if (!goal) {
      throw new Error(
        lang === 'bn' ? 'সঞ্চয় লক্ষ্য নির্বাচন করুন।' : 'Please select a valid savings goal.'
      );
    }
    if (roundMoney(goal.savedAmount) < totalAmount) {
      throw new Error(
        lang === 'bn'
          ? 'সঞ্চয় লক্ষ্যে পর্যাপ্ত টাকা জমা নেই।'
          : 'Insufficient balance in the selected savings goal.'
      );
    }
    resolvedGoalTitle = goal.title.trim().slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN);
    nextGoals = nextGoals.map((g) =>
      g.id === goal.id
        ? { ...g, savedAmount: Math.max(0, roundMoney(g.savedAmount - totalAmount)), updatedAt: now }
        : g
    );
  }

  if (fundingMode === 'wallet') {
    linkedExpenseId = generateSafeId('exp');
    const walletType: TransactionType = direction === 'receivable' ? 'expense' : 'income';
    const prefix =
      direction === 'receivable'
        ? lang === 'bn'
          ? 'বাকি প্রদান'
          : 'Debt Given'
        : lang === 'bn'
          ? 'নগদ ধার গ্রহণ'
          : 'Loan Received';

    nextExpenses = sortExpenses([
      {
        id: linkedExpenseId,
        ownerId: LOCAL_DRIVE_UID,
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
        createdAt: now,
        updatedAt: now,
      },
      ...nextExpenses,
    ]);
  }

  const debt: DebtRecord = {
    id: debtId,
    ownerId: LOCAL_DRIVE_UID,
    accountScope,
    direction,
    fundingMode,
    ...(requestedSource ? { fundingSource: requestedSource } : {}),
    ...(requestedSource === 'savings' && input.linkedSavingsGoalId
      ? {
          linkedSavingsGoalId: input.linkedSavingsGoalId,
          ...(resolvedGoalTitle ? { linkedSavingsGoalTitle: resolvedGoalTitle } : {}),
        }
      : {}),
    personName,
    itemTitle,
    totalAmount,
    paidAmount: 0,
    ...(costAmount !== undefined ? { costAmount } : {}),
    ...(input.linkedDebtId && BLUEPRINT_LIMITS.ID_PATTERN.test(input.linkedDebtId)
      ? { linkedDebtId: input.linkedDebtId }
      : {}),
    ...(fundingMode === 'wallet' ? { paymentMethod } : {}),
    ...(linkedExpenseId ? { linkedExpenseId } : {}),
    debtDate: input.debtDate,
    status: 'open',
    ...(note ? { note } : {}),
    createdAt: now,
    updatedAt: now,
  };

  return persistLocalDrive({
    ...snap,
    expenses: nextExpenses,
    savingsGoals: nextGoals,
    debts: sortDebts([debt, ...snap.debts]),
  });
}

export async function localDeleteDebtRecord(
  debt: DebtRecord,
  relatedSettlements: DebtSettlement[]
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
  const removeExpenseIds = new Set<string>();
  if (debt.linkedExpenseId) removeExpenseIds.add(debt.linkedExpenseId);
  const removeSettlementIds = new Set<string>();
  for (const s of relatedSettlements) {
    removeSettlementIds.add(s.id);
    if (s.linkedExpenseId) removeExpenseIds.add(s.linkedExpenseId);
  }

  let nextGoals = snap.savingsGoals;
  if (debt.fundingSource === 'savings' && debt.linkedSavingsGoalId) {
    const refundedAlready = relatedSettlements.reduce(
      (sum, s) => sum + (s.restoreSavings ? Number(s.amount || 0) : 0),
      0
    );
    const netUnreturned = Math.max(0, roundMoney(debt.totalAmount - refundedAlready));
    if (netUnreturned > 0) {
      nextGoals = snap.savingsGoals.map((g) =>
        g.id === debt.linkedSavingsGoalId
          ? {
              ...g,
              savedAmount: Math.min(
                BLUEPRINT_LIMITS.MAX_AMOUNT,
                roundMoney(g.savedAmount + netUnreturned)
              ),
              updatedAt: now,
            }
          : g
      );
    }
  }

  return persistLocalDrive({
    ...snap,
    expenses: snap.expenses.filter((e) => !removeExpenseIds.has(e.id)),
    savingsGoals: nextGoals,
    debts: snap.debts.filter((d) => d.id !== debt.id),
    debtSettlements: snap.debtSettlements.filter((s) => !removeSettlementIds.has(s.id)),
  });
}

export async function localRestoreDebtRecord(
  debt: DebtRecord,
  relatedSettlements: DebtSettlement[],
  linkedExpenses: Expense[]
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();

  const existingExpIds = new Set(snap.expenses.map((e) => e.id));
  const expensesToAdd = linkedExpenses
    .filter((e) => !existingExpIds.has(e.id))
    .map((e) => ({ ...e, updatedAt: now }));

  const existingSettleIds = new Set(snap.debtSettlements.map((s) => s.id));
  const settlesToAdd = relatedSettlements
    .filter((s) => !existingSettleIds.has(s.id))
    .map((s) => ({ ...s, updatedAt: now }));

  const debtExists = snap.debts.some((d) => d.id === debt.id);

  let nextGoals = snap.savingsGoals;
  if (!debtExists && debt.fundingSource === 'savings' && debt.linkedSavingsGoalId) {
    const refundedAlready = relatedSettlements.reduce(
      (sum, s) => sum + (s.restoreSavings ? Number(s.amount || 0) : 0),
      0
    );
    const netUnreturned = Math.max(0, roundMoney(debt.totalAmount - refundedAlready));
    if (netUnreturned > 0) {
      nextGoals = snap.savingsGoals.map((g) =>
        g.id === debt.linkedSavingsGoalId
          ? {
              ...g,
              savedAmount: Math.max(0, roundMoney(g.savedAmount - netUnreturned)),
              updatedAt: now,
            }
          : g
      );
    }
  }

  return persistLocalDrive({
    ...snap,
    expenses: expensesToAdd.length > 0 ? sortExpenses([...expensesToAdd, ...snap.expenses]) : snap.expenses,
    savingsGoals: nextGoals,
    debts: debtExists ? snap.debts : sortDebts([{ ...debt, updatedAt: now }, ...snap.debts]),
    debtSettlements:
      settlesToAdd.length > 0
        ? sortSettlements([...settlesToAdd, ...snap.debtSettlements])
        : snap.debtSettlements,
  });
}

/* ───────────────────── Custom Categories (Local Drive) ───────────────────── */

export async function localAddCustomCategory(
  input: CustomCategoryInput
): Promise<{ snapshot: LocalDriveSnapshot; item: CustomCategory }> {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN);
  if (!name) throw new Error('Category name is required.');

  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
  const item: CustomCategory = {
    id: generateSafeId('ccat'),
    ownerId: LOCAL_DRIVE_UID,
    accountScope: input.accountScope === 'business' ? 'business' : 'personal',
    type: input.type === 'income' ? 'income' : 'expense',
    name,
    icon: sanitizeCustomIcon(input.icon),
    color: sanitizeHexColor(input.color),
    createdAt: now,
    updatedAt: now,
  };

  const next = [...snap.customCategories, item].sort((a, b) => a.name.localeCompare(b.name));
  const snapshot = await persistLocalDrive({ ...snap, customCategories: next });
  return { snapshot, item };
}

export async function localDeleteCustomCategory(
  categoryId: string
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  return persistLocalDrive({
    ...snap,
    customCategories: snap.customCategories.filter((c) => c.id !== categoryId),
  });
}

export async function localRestoreCustomCategory(
  category: CustomCategory
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  if (snap.customCategories.some((c) => c.id === category.id)) return snap;
  const now = new Date().toISOString();
  const next = [...snap.customCategories, { ...category, updatedAt: now }].sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  return persistLocalDrive({ ...snap, customCategories: next });
}

/* ───────────────────── Recurring Rules (Local Drive) ───────────────────── */

export async function localAddRecurringRule(
  input: RecurringRuleInput
): Promise<LocalDriveSnapshot> {
  const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
  const amount = roundMoney(Number(input.amount));
  const dayOfMonth = Math.min(28, Math.max(1, Math.round(Number(input.dayOfMonth) || 1)));
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';

  if (!title) throw new Error('Title is required.');
  if (!Number.isFinite(amount) || amount <= 0 || amount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    throw new Error('Invalid amount.');
  }

  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
  const rule: RecurringRule = {
    id: generateSafeId('rec'),
    ownerId: LOCAL_DRIVE_UID,
    accountScope: input.accountScope === 'business' ? 'business' : 'personal',
    type: input.type === 'income' ? 'income' : 'expense',
    title,
    amount,
    category: input.category === 'transfer' ? 'other' : input.category,
    ...(input.customCategoryId && BLUEPRINT_LIMITS.ID_PATTERN.test(input.customCategoryId)
      ? { customCategoryId: input.customCategoryId }
      : {}),
    ...(input.customCategoryName?.trim()
      ? { customCategoryName: input.customCategoryName.trim().slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN) }
      : {}),
    paymentMethod: input.paymentMethod,
    dayOfMonth,
    enabled: Boolean(input.enabled),
    autoAdd: Boolean(input.autoAdd),
    ...(input.lastAppliedCycle && BLUEPRINT_LIMITS.CYCLE_PATTERN.test(input.lastAppliedCycle)
      ? { lastAppliedCycle: input.lastAppliedCycle }
      : {}),
    ...(note ? { note } : {}),
    createdAt: now,
    updatedAt: now,
  };

  const next = [...snap.recurringRules, rule].sort(
    (a, b) => a.dayOfMonth - b.dayOfMonth || a.title.localeCompare(b.title)
  );
  return persistLocalDrive({ ...snap, recurringRules: next });
}

export async function localUpdateRecurringRule(
  ruleId: string,
  patch: Partial<RecurringRuleInput>
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();

  const next = snap.recurringRules.map((rule) => {
    if (rule.id !== ruleId) return rule;
    return {
      ...rule,
      ...(patch.accountScope !== undefined
        ? { accountScope: (patch.accountScope === 'business' ? 'business' : 'personal') as AccountScope }
        : {}),
      ...(patch.type !== undefined ? { type: (patch.type === 'income' ? 'income' : 'expense') as 'income' | 'expense' } : {}),
      ...(patch.title !== undefined
        ? { title: patch.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN) }
        : {}),
      ...(patch.amount !== undefined ? { amount: roundMoney(Number(patch.amount)) } : {}),
      ...(patch.category !== undefined
        ? { category: patch.category === 'transfer' ? 'other' : patch.category }
        : {}),
      ...(patch.paymentMethod !== undefined ? { paymentMethod: patch.paymentMethod } : {}),
      ...(patch.dayOfMonth !== undefined
        ? { dayOfMonth: Math.min(28, Math.max(1, Math.round(Number(patch.dayOfMonth) || 1))) }
        : {}),
      ...(patch.enabled !== undefined ? { enabled: Boolean(patch.enabled) } : {}),
      ...(patch.autoAdd !== undefined ? { autoAdd: Boolean(patch.autoAdd) } : {}),
      ...(patch.lastAppliedCycle && BLUEPRINT_LIMITS.CYCLE_PATTERN.test(patch.lastAppliedCycle)
        ? { lastAppliedCycle: patch.lastAppliedCycle }
        : {}),
      ...(patch.note !== undefined ? { note: patch.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) } : {}),
      updatedAt: now,
    };
  });

  return persistLocalDrive({ ...snap, recurringRules: next });
}

export async function localApplyRecurringRule(
  rule: RecurringRule,
  cycleKey: string,
  expenseDate = getTodayDateString()
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
  const exp: Expense = {
    id: generateSafeId('exp'),
    ownerId: LOCAL_DRIVE_UID,
    accountScope: rule.accountScope,
    type: rule.type,
    title: rule.title.slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
    amount: roundMoney(rule.amount),
    category: rule.category,
    ...(rule.customCategoryId ? { customCategoryId: rule.customCategoryId } : {}),
    ...(rule.customCategoryName ? { customCategoryName: rule.customCategoryName } : {}),
    paymentMethod: rule.paymentMethod,
    expenseDate,
    transactionTime: getCurrentTimeString(),
    ...(rule.note ? { note: rule.note } : {}),
    createdAt: now,
    updatedAt: now,
  };

  return persistLocalDrive({
    ...snap,
    expenses: sortExpenses([exp, ...snap.expenses]),
    recurringRules: snap.recurringRules.map((r) =>
      r.id === rule.id ? { ...r, lastAppliedCycle: cycleKey, updatedAt: now } : r
    ),
  });
}

export async function localDeleteRecurringRule(ruleId: string): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  return persistLocalDrive({
    ...snap,
    recurringRules: snap.recurringRules.filter((r) => r.id !== ruleId),
  });
}

export async function localRestoreRecurringRule(
  rule: RecurringRule
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  if (snap.recurringRules.some((r) => r.id === rule.id)) return snap;
  const now = new Date().toISOString();
  const next = [...snap.recurringRules, { ...rule, updatedAt: now }].sort(
    (a, b) => a.dayOfMonth - b.dayOfMonth || a.title.localeCompare(b.title)
  );
  return persistLocalDrive({ ...snap, recurringRules: next });
}

/* ───────────────────── Savings Goals (Local Drive) ───────────────────── */

export async function localAddSavingsGoal(
  input: SavingsGoalInput
): Promise<LocalDriveSnapshot> {
  const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN);
  const targetAmount = roundMoney(Number(input.targetAmount));
  const savedAmount = Math.max(0, roundMoney(Number(input.savedAmount ?? 0)));
  const color = sanitizeHexColor(input.color, '#10B981');
  const note = input.note ? input.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) : '';

  if (!title) throw new Error('Goal title is required.');
  if (!Number.isFinite(targetAmount) || targetAmount <= 0 || targetAmount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    throw new Error('Invalid target amount.');
  }

  const snap = readLocalDriveSync();
  const now = new Date().toISOString();
  const goal: SavingsGoal = {
    id: generateSafeId('goal'),
    ownerId: LOCAL_DRIVE_UID,
    accountScope: input.accountScope === 'business' ? 'business' : 'personal',
    title,
    targetAmount,
    savedAmount,
    color,
    ...(input.targetDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(input.targetDate)
      ? { targetDate: input.targetDate }
      : {}),
    ...(note ? { note } : {}),
    createdAt: now,
    updatedAt: now,
  };

  return persistLocalDrive({
    ...snap,
    savingsGoals: [...snap.savingsGoals, goal].sort((a, b) => a.title.localeCompare(b.title)),
  });
}

export async function localAdjustSavingsGoalAmount(
  goal: SavingsGoal,
  deltaAmount: number,
  options?: {
    syncWallet?: boolean;
    paymentMethod?: PaymentMethod;
    expenseTitle?: string;
  }
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  const roundedDelta = roundMoney(deltaAmount);
  if (roundedDelta === 0) return snap;

  const nextSaved = Math.min(
    BLUEPRINT_LIMITS.MAX_AMOUNT,
    Math.max(0, roundMoney(goal.savedAmount + roundedDelta))
  );
  const actualDelta = roundMoney(nextSaved - goal.savedAmount);
  if (actualDelta === 0) return snap;

  const now = new Date().toISOString();
  let nextExpenses = [...snap.expenses];

  if (options?.syncWallet && options.paymentMethod) {
    const isDeposit = actualDelta > 0;
    const exp: Expense = {
      id: generateSafeId('wadj'),
      ownerId: LOCAL_DRIVE_UID,
      accountScope: goal.accountScope,
      type: isDeposit ? 'expense' : 'income',
      title: (options.expenseTitle || goal.title).slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
      amount: Math.abs(actualDelta),
      category: isDeposit ? 'other' : 'other_income',
      paymentMethod: options.paymentMethod,
      expenseDate: getTodayDateString(),
      transactionTime: getCurrentTimeString(),
      createdAt: now,
      updatedAt: now,
    };
    nextExpenses = sortExpenses([exp, ...nextExpenses]);
  }

  return persistLocalDrive({
    ...snap,
    expenses: nextExpenses,
    savingsGoals: snap.savingsGoals.map((g) =>
      g.id === goal.id ? { ...g, savedAmount: nextSaved, updatedAt: now } : g
    ),
  });
}

export async function localDeleteSavingsGoal(goalId: string): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  return persistLocalDrive({
    ...snap,
    savingsGoals: snap.savingsGoals.filter((g) => g.id !== goalId),
  });
}

export async function localRestoreSavingsGoal(goal: SavingsGoal): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  if (snap.savingsGoals.some((g) => g.id === goal.id)) return snap;
  const now = new Date().toISOString();
  const next = [...snap.savingsGoals, { ...goal, updatedAt: now }].sort((a, b) =>
    a.title.localeCompare(b.title)
  );
  return persistLocalDrive({ ...snap, savingsGoals: next });
}

function sanitizeIdForCloud(rawId: string, prefix: string): string {
  if (BLUEPRINT_LIMITS.ID_PATTERN.test(rawId) && rawId.length <= BLUEPRINT_LIMITS.ID_MAX_LEN) {
    return rawId;
  }
  return generateSafeId(prefix);
}

/**
 * Safely uploads Local Drive records to Firestore when the user links/signs into
 * a Google or verified Email account, preserving all local entries in cloud sync.
 */
export async function migrateLocalDriveToCloud(uid: string): Promise<number> {
  const snap = readLocalDriveSync();
  const totalItems =
    snap.businessPersons.length +
    snap.debts.length +
    snap.expenses.length +
    snap.debtSettlements.length +
    snap.customCategories.length +
    snap.recurringRules.length +
    snap.savingsGoals.length;

  if (totalItems === 0) {
    return 0;
  }

  const debtIdMap = new Map<string, string>();
  const goalIdMap = new Map<string, string>();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const cat of snap.customCategories) {
    const id = sanitizeIdForCloud(cat.id, 'ccat');
    const name = cat.name.trim().slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN);
    if (!name) continue;
    const payload: Record<string, unknown> = {
      id,
      ownerId: uid,
      accountScope: cat.accountScope === 'business' ? 'business' : 'personal',
      type: cat.type === 'income' ? 'income' : 'expense',
      name,
      icon: sanitizeCustomIcon(cat.icon),
      color: sanitizeHexColor(cat.color),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    ops.push((b) => b.set(doc(db, 'users', uid, 'customCategories', id), payload));
  }

  for (const rule of snap.recurringRules) {
    const id = sanitizeIdForCloud(rule.id, 'rec');
    const title = rule.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
    const amount = roundMoney(Number(rule.amount));
    if (!title || !Number.isFinite(amount) || amount <= 0 || amount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      continue;
    }
    const payload: Record<string, unknown> = {
      id,
      ownerId: uid,
      accountScope: rule.accountScope === 'business' ? 'business' : 'personal',
      type: rule.type === 'income' ? 'income' : 'expense',
      title,
      amount,
      category: rule.category === 'transfer' ? 'other' : rule.category,
      paymentMethod: rule.paymentMethod,
      dayOfMonth: Math.min(28, Math.max(1, Math.round(Number(rule.dayOfMonth) || 1))),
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
    if (rule.note?.trim()) {
      payload.note = rule.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN);
    }
    ops.push((b) => b.set(doc(db, 'users', uid, 'recurringRules', id), payload));
  }

  for (const goal of snap.savingsGoals) {
    const id = sanitizeIdForCloud(goal.id, 'goal');
    goalIdMap.set(goal.id, id);
    const title = goal.title.trim().slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN);
    const targetAmount = roundMoney(Number(goal.targetAmount));
    const savedAmount = Math.max(0, roundMoney(Number(goal.savedAmount ?? 0)));
    if (!title || !Number.isFinite(targetAmount) || targetAmount <= 0 || targetAmount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      continue;
    }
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
    if (goal.note?.trim()) {
      payload.note = goal.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN);
    }
    ops.push((b) => b.set(doc(db, 'users', uid, 'savingsGoals', id), payload));
  }

  for (const person of snap.businessPersons) {
    const id = sanitizeIdForCloud(person.id, 'per');
    const name = person.name.trim().slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN);
    if (!name) continue;
    const role: BusinessPersonRole =
      person.role === 'customer' || person.role === 'supplier' ? person.role : 'both';
    const payload: Record<string, unknown> = {
      id,
      ownerId: uid,
      name,
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (person.phone) payload.phone = person.phone.slice(0, BLUEPRINT_LIMITS.PHONE_MAX_LEN);
    if (person.note) payload.note = person.note.slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN);
    ops.push((b) => b.set(doc(db, 'users', uid, 'businessPersons', id), payload));
  }

  for (const debt of snap.debts) {
    const id = sanitizeIdForCloud(debt.id, 'debt');
    debtIdMap.set(debt.id, id);
    const totalAmount = Math.round(Number(debt.totalAmount) * 100) / 100;
    const paidAmount = Math.min(
      totalAmount,
      Math.max(0, Math.round(Number(debt.paidAmount) * 100) / 100)
    );
    if (!Number.isFinite(totalAmount) || totalAmount <= 0 || !BLUEPRINT_LIMITS.DATE_PATTERN.test(debt.debtDate)) {
      continue;
    }
    const payload: Record<string, unknown> = {
      id,
      ownerId: uid,
      accountScope: debt.accountScope === 'personal' ? 'personal' : 'business',
      direction: debt.direction === 'payable' ? 'payable' : 'receivable',
      fundingMode: debt.fundingMode === 'wallet' ? 'wallet' : 'credit',
      personName: (debt.personName || 'Client').slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN),
      itemTitle: (debt.itemTitle || 'Item').slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
      totalAmount,
      paidAmount,
      debtDate: debt.debtDate,
      status: resolveDebtStatus(paidAmount, totalAmount),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof debt.costAmount === 'number' && Number.isFinite(debt.costAmount) && debt.costAmount >= 0) {
      payload.costAmount = Math.round(debt.costAmount * 100) / 100;
    }
    if (
      debt.fundingSource === 'budget' ||
      debt.fundingSource === 'savings' ||
      debt.fundingSource === 'other'
    ) {
      payload.fundingSource = debt.fundingSource;
    }
    if (debt.linkedSavingsGoalId) {
      payload.linkedSavingsGoalId =
        goalIdMap.get(debt.linkedSavingsGoalId) ??
        sanitizeIdForCloud(debt.linkedSavingsGoalId, 'goal');
    }
    if (debt.linkedSavingsGoalTitle?.trim()) {
      payload.linkedSavingsGoalTitle = debt.linkedSavingsGoalTitle
        .trim()
        .slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN);
    }
    if (debt.paymentMethod) payload.paymentMethod = debt.paymentMethod;
    if (debt.linkedExpenseId) payload.linkedExpenseId = sanitizeIdForCloud(debt.linkedExpenseId, 'exp');
    if (debt.note) payload.note = debt.note.slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN);
    ops.push((b) => b.set(doc(db, 'users', uid, 'debts', id), payload));
  }

  for (const exp of snap.expenses) {
    const id = sanitizeIdForCloud(exp.id, 'exp');
    if (!Number.isFinite(exp.amount) || exp.amount <= 0 || !BLUEPRINT_LIMITS.DATE_PATTERN.test(exp.expenseDate)) {
      continue;
    }
    const payload: Record<string, unknown> = {
      id,
      ownerId: uid,
      accountScope: exp.accountScope === 'business' ? 'business' : 'personal',
      type: exp.type,
      title: (exp.title || 'Transaction').slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
      amount: Math.round(Number(exp.amount) * 100) / 100,
      category: exp.category,
      paymentMethod: exp.paymentMethod as PaymentMethod,
      expenseDate: exp.expenseDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (exp.customCategoryId && BLUEPRINT_LIMITS.ID_PATTERN.test(exp.customCategoryId)) {
      payload.customCategoryId = exp.customCategoryId;
    }
    if (exp.customCategoryName?.trim()) {
      payload.customCategoryName = exp.customCategoryName
        .trim()
        .slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN);
    }
    if (exp.transactionTime && BLUEPRINT_LIMITS.TIME_PATTERN.test(exp.transactionTime)) {
      payload.transactionTime = exp.transactionTime;
    }
    if (exp.toAccountScope) payload.toAccountScope = exp.toAccountScope;
    if (exp.toPaymentMethod) payload.toPaymentMethod = exp.toPaymentMethod;
    if (exp.debtId) payload.debtId = debtIdMap.get(exp.debtId) ?? sanitizeIdForCloud(exp.debtId, 'debt');
    if (exp.note) payload.note = exp.note.slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN);
    ops.push((b) => b.set(doc(db, 'users', uid, 'expenses', id), payload));
  }

  for (const s of snap.debtSettlements) {
    const mappedDebtId = debtIdMap.get(s.debtId);
    if (!mappedDebtId || !BLUEPRINT_LIMITS.DATE_PATTERN.test(s.settlementDate)) continue;
    const id = sanitizeIdForCloud(s.id, 'settle');
    const payload: Record<string, unknown> = {
      id,
      ownerId: uid,
      debtId: mappedDebtId,
      accountScope: s.accountScope === 'personal' ? 'personal' : 'business',
      direction: s.direction === 'payable' ? 'payable' : 'receivable',
      amount: Math.round(Number(s.amount) * 100) / 100,
      paymentMethod: s.paymentMethod,
      affectWallet: Boolean(s.affectWallet),
      settlementDate: s.settlementDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof s.restoreSavings === 'boolean') payload.restoreSavings = s.restoreSavings;
    if (s.linkedSavingsGoalId) {
      payload.linkedSavingsGoalId =
        goalIdMap.get(s.linkedSavingsGoalId) ??
        sanitizeIdForCloud(s.linkedSavingsGoalId, 'goal');
    }
    if (s.linkedExpenseId) payload.linkedExpenseId = sanitizeIdForCloud(s.linkedExpenseId, 'exp');
    if (s.note) payload.note = s.note.slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN);
    ops.push((b) => b.set(doc(db, 'users', uid, 'debtSettlements', id), payload));
  }

  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const apply of ops.slice(i, i + CHUNK_SIZE)) {
      apply(batch);
    }
    await commitOfflineSafe(
      () => batch.commit(),
      (err) => handleFirestoreError(err, OperationType.WRITE, `users/${uid}`)
    );
  }

  await persistLocalDrive(createDefaultSnapshot());
  return ops.length;
}

export interface ParsedBackupData {
  exportedAt: string | null;
  profile: Partial<Pick<UserProfile, 'displayName' | 'monthlyBudget' | 'businessBudget'>> | null;
  expenses: Expense[];
  debts: DebtRecord[];
  debtSettlements: DebtSettlement[];
  businessPersons: BusinessPerson[];
  customCategories: CustomCategory[];
  recurringRules: RecurringRule[];
  savingsGoals: SavingsGoal[];
}

const VALID_PAYMENT_METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'card', 'bank'];
const VALID_CATEGORIES = new Set([
  'food',
  'shopping',
  'internet_bill',
  'electricity_bill',
  'rent',
  'commute',
  'travel',
  'event',
  'housing',
  'transport',
  'health',
  'education',
  'entertainment',
  'other',
  'salary',
  'freelance',
  'business',
  'unipin',
  'diamond',
  'subscription',
  'mobile_data',
  'investment',
  'gift',
  'other_income',
  'transfer',
]);

export function parseAndValidateBackupJson(rawText: string): ParsedBackupData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('INVALID_JSON');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('INVALID_BACKUP_FORMAT');
  }

  const obj = parsed as Record<string, unknown>;
  const hasCollections =
    Array.isArray(obj.expenses) ||
    Array.isArray(obj.debts) ||
    Array.isArray(obj.debtSettlements) ||
    Array.isArray(obj.businessPersons) ||
    Array.isArray(obj.customCategories) ||
    Array.isArray(obj.recurringRules) ||
    Array.isArray(obj.savingsGoals);

  if (!hasCollections) {
    throw new Error('INVALID_BACKUP_FORMAT');
  }

  const rawProfile =
    obj.profile && typeof obj.profile === 'object'
      ? (obj.profile as Partial<UserProfile>)
      : null;

  const profile: ParsedBackupData['profile'] = rawProfile
    ? {
        ...(typeof rawProfile.displayName === 'string' && rawProfile.displayName.trim()
          ? {
              displayName: rawProfile.displayName
                .trim()
                .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX_LEN),
            }
          : {}),
        ...(typeof rawProfile.monthlyBudget === 'number' &&
        Number.isFinite(rawProfile.monthlyBudget) &&
        rawProfile.monthlyBudget >= 0 &&
        rawProfile.monthlyBudget <= BLUEPRINT_LIMITS.MAX_AMOUNT
          ? { monthlyBudget: Math.round(rawProfile.monthlyBudget) }
          : {}),
        ...(typeof rawProfile.businessBudget === 'number' &&
        Number.isFinite(rawProfile.businessBudget) &&
        rawProfile.businessBudget >= 0 &&
        rawProfile.businessBudget <= BLUEPRINT_LIMITS.MAX_AMOUNT
          ? { businessBudget: Math.round(rawProfile.businessBudget) }
          : {}),
      }
    : null;

  const expenses: Expense[] = [];
  if (Array.isArray(obj.expenses)) {
    for (const rawItem of obj.expenses) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Partial<Expense>;
      const amount = Math.round(Number(item.amount) * 100) / 100;
      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        amount > BLUEPRINT_LIMITS.MAX_AMOUNT ||
        typeof item.expenseDate !== 'string' ||
        !BLUEPRINT_LIMITS.DATE_PATTERN.test(item.expenseDate)
      ) {
        continue;
      }
      const pm = VALID_PAYMENT_METHODS.includes(item.paymentMethod as PaymentMethod)
        ? (item.paymentMethod as PaymentMethod)
        : 'cash';
      const type: TransactionType =
        item.type === 'income' || item.type === 'transfer' || item.type === 'allowance'
          ? item.type
          : 'expense';
      const toPm =
        item.toPaymentMethod &&
        VALID_PAYMENT_METHODS.includes(item.toPaymentMethod as PaymentMethod)
          ? (item.toPaymentMethod as PaymentMethod)
          : undefined;
      if (type === 'transfer' && (!toPm || toPm === pm)) continue;

      const cat =
        typeof item.category === 'string' && VALID_CATEGORIES.has(item.category)
          ? item.category
          : type === 'transfer' || type === 'allowance'
            ? 'transfer'
            : type === 'income'
              ? 'other_income'
              : 'other';

      const id = sanitizeIdForCloud(String(item.id ?? ''), 'exp');
      expenses.push({
        id,
        ownerId: String(item.ownerId ?? LOCAL_DRIVE_UID),
        accountScope:
          type === 'allowance'
            ? 'business'
            : item.accountScope === 'business'
              ? 'business'
              : 'personal',
        ...(type === 'allowance' ? { toAccountScope: 'personal' as const } : {}),
        type,
        title: (String(item.title ?? '').trim() || 'Transaction').slice(
          0,
          BLUEPRINT_LIMITS.TITLE_MAX_LEN
        ),
        amount,
        category: cat,
        ...(typeof item.customCategoryId === 'string' &&
        BLUEPRINT_LIMITS.ID_PATTERN.test(item.customCategoryId)
          ? { customCategoryId: item.customCategoryId }
          : {}),
        ...(typeof item.customCategoryName === 'string' && item.customCategoryName.trim()
          ? {
              customCategoryName: item.customCategoryName
                .trim()
                .slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN),
            }
          : {}),
        paymentMethod: pm,
        ...(type === 'transfer' && toPm ? { toPaymentMethod: toPm } : {}),
        ...(type === 'allowance' ? { toPaymentMethod: toPm ?? pm } : {}),
        ...(typeof item.debtId === 'string' && item.debtId
          ? { debtId: sanitizeIdForCloud(item.debtId, 'debt') }
          : {}),
        expenseDate: item.expenseDate,
        ...(typeof item.transactionTime === 'string' &&
        BLUEPRINT_LIMITS.TIME_PATTERN.test(item.transactionTime)
          ? { transactionTime: item.transactionTime }
          : {}),
        ...(typeof item.note === 'string' && item.note.trim()
          ? { note: item.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) }
          : {}),
      });
    }
  }

  const debts: DebtRecord[] = [];
  const debtIdMap = new Map<string, string>();
  if (Array.isArray(obj.debts)) {
    for (const rawItem of obj.debts) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Partial<DebtRecord>;
      const totalAmount = Math.round(Number(item.totalAmount) * 100) / 100;
      const paidAmount = Math.min(
        totalAmount,
        Math.max(0, Math.round(Number(item.paidAmount ?? 0) * 100) / 100)
      );
      if (
        !Number.isFinite(totalAmount) ||
        totalAmount <= 0 ||
        totalAmount > BLUEPRINT_LIMITS.MAX_AMOUNT ||
        typeof item.debtDate !== 'string' ||
        !BLUEPRINT_LIMITS.DATE_PATTERN.test(item.debtDate)
      ) {
        continue;
      }
      const rawId = String(item.id ?? '');
      const id = sanitizeIdForCloud(rawId, 'debt');
      if (rawId) debtIdMap.set(rawId, id);
      const pm =
        item.paymentMethod &&
        VALID_PAYMENT_METHODS.includes(item.paymentMethod as PaymentMethod)
          ? (item.paymentMethod as PaymentMethod)
          : undefined;
      const costAmount =
        typeof item.costAmount === 'number' &&
        Number.isFinite(item.costAmount) &&
        item.costAmount >= 0 &&
        item.costAmount <= BLUEPRINT_LIMITS.MAX_AMOUNT
          ? Math.round(item.costAmount * 100) / 100
          : undefined;

      const fundingSource =
        item.fundingSource === 'budget' ||
        item.fundingSource === 'savings' ||
        item.fundingSource === 'other'
          ? (item.fundingSource as PersonalFundingSource)
          : undefined;
      const linkedGoalId =
        typeof item.linkedSavingsGoalId === 'string' && item.linkedSavingsGoalId
          ? sanitizeIdForCloud(item.linkedSavingsGoalId, 'goal')
          : undefined;

      debts.push({
        id,
        ownerId: String(item.ownerId ?? LOCAL_DRIVE_UID),
        accountScope: item.accountScope === 'personal' ? 'personal' : 'business',
        direction: item.direction === 'payable' ? 'payable' : 'receivable',
        fundingMode:
          fundingSource === 'savings' || fundingSource === 'other'
            ? 'credit'
            : fundingSource === 'budget'
              ? 'wallet'
              : item.fundingMode === 'wallet'
                ? 'wallet'
                : 'credit',
        ...(fundingSource ? { fundingSource } : {}),
        ...(linkedGoalId ? { linkedSavingsGoalId: linkedGoalId } : {}),
        ...(typeof item.linkedSavingsGoalTitle === 'string' && item.linkedSavingsGoalTitle.trim()
          ? {
              linkedSavingsGoalTitle: item.linkedSavingsGoalTitle
                .trim()
                .slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN),
            }
          : {}),
        personName: (String(item.personName ?? '').trim() || 'Client').slice(
          0,
          BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN
        ),
        itemTitle: (String(item.itemTitle ?? '').trim() || 'Item').slice(
          0,
          BLUEPRINT_LIMITS.TITLE_MAX_LEN
        ),
        totalAmount,
        paidAmount,
        ...(costAmount !== undefined ? { costAmount } : {}),
        ...(typeof item.linkedDebtId === 'string' && item.linkedDebtId
          ? { linkedDebtId: sanitizeIdForCloud(item.linkedDebtId, 'debt') }
          : {}),
        ...(pm ? { paymentMethod: pm } : {}),
        ...(typeof item.linkedExpenseId === 'string' && item.linkedExpenseId
          ? { linkedExpenseId: sanitizeIdForCloud(item.linkedExpenseId, 'exp') }
          : {}),
        debtDate: item.debtDate,
        status: resolveDebtStatus(paidAmount, totalAmount),
        ...(typeof item.note === 'string' && item.note.trim()
          ? { note: item.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) }
          : {}),
      });
    }
  }

  const validDebtIds = new Set(debts.map((d) => d.id));
  const debtSettlements: DebtSettlement[] = [];
  if (Array.isArray(obj.debtSettlements)) {
    for (const rawItem of obj.debtSettlements) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Partial<DebtSettlement>;
      const amount = Math.round(Number(item.amount) * 100) / 100;
      const rawDebtId = String(item.debtId ?? '');
      const mappedDebtId = debtIdMap.get(rawDebtId) ?? sanitizeIdForCloud(rawDebtId, 'debt');
      if (
        !validDebtIds.has(mappedDebtId) ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        amount > BLUEPRINT_LIMITS.MAX_AMOUNT ||
        typeof item.settlementDate !== 'string' ||
        !BLUEPRINT_LIMITS.DATE_PATTERN.test(item.settlementDate)
      ) {
        continue;
      }
      const pm = VALID_PAYMENT_METHODS.includes(item.paymentMethod as PaymentMethod)
        ? (item.paymentMethod as PaymentMethod)
        : 'cash';
      debtSettlements.push({
        id: sanitizeIdForCloud(String(item.id ?? ''), 'settle'),
        ownerId: String(item.ownerId ?? LOCAL_DRIVE_UID),
        debtId: mappedDebtId,
        accountScope: item.accountScope === 'personal' ? 'personal' : 'business',
        direction: item.direction === 'payable' ? 'payable' : 'receivable',
        amount,
        paymentMethod: pm,
        affectWallet: Boolean(item.affectWallet),
        ...(typeof item.restoreSavings === 'boolean' ? { restoreSavings: item.restoreSavings } : {}),
        ...(typeof item.linkedSavingsGoalId === 'string' && item.linkedSavingsGoalId
          ? { linkedSavingsGoalId: sanitizeIdForCloud(item.linkedSavingsGoalId, 'goal') }
          : {}),
        ...(typeof item.linkedExpenseId === 'string' && item.linkedExpenseId
          ? { linkedExpenseId: sanitizeIdForCloud(item.linkedExpenseId, 'exp') }
          : {}),
        settlementDate: item.settlementDate,
        ...(typeof item.note === 'string' && item.note.trim()
          ? { note: item.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) }
          : {}),
      });
    }
  }

  const businessPersons: BusinessPerson[] = [];
  if (Array.isArray(obj.businessPersons)) {
    for (const rawItem of obj.businessPersons) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Partial<BusinessPerson>;
      const name = String(item.name ?? '')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN);
      if (!name) continue;
      const role: BusinessPersonRole =
        item.role === 'customer' || item.role === 'supplier' ? item.role : 'both';
      businessPersons.push({
        id: sanitizeIdForCloud(String(item.id ?? ''), 'per'),
        ownerId: String(item.ownerId ?? LOCAL_DRIVE_UID),
        name,
        role,
        ...(typeof item.phone === 'string' && item.phone.trim()
          ? { phone: item.phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX_LEN) }
          : {}),
        ...(typeof item.note === 'string' && item.note.trim()
          ? { note: item.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) }
          : {}),
      });
    }
  }

  const customCategories: CustomCategory[] = [];
  if (Array.isArray(obj.customCategories)) {
    for (const rawItem of obj.customCategories) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Partial<CustomCategory>;
      const name = String(item.name ?? '')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN);
      if (!name) continue;
      customCategories.push({
        id: sanitizeIdForCloud(String(item.id ?? ''), 'ccat'),
        ownerId: String(item.ownerId ?? LOCAL_DRIVE_UID),
        accountScope: item.accountScope === 'business' ? 'business' : 'personal',
        type: item.type === 'income' ? 'income' : 'expense',
        name,
        icon: sanitizeCustomIcon(item.icon),
        color: sanitizeHexColor(item.color),
      });
    }
  }

  const recurringRules: RecurringRule[] = [];
  if (Array.isArray(obj.recurringRules)) {
    for (const rawItem of obj.recurringRules) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Partial<RecurringRule>;
      const title = String(item.title ?? '').trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
      const amount = roundMoney(Number(item.amount));
      if (!title || !Number.isFinite(amount) || amount <= 0 || amount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
        continue;
      }
      const pm = VALID_PAYMENT_METHODS.includes(item.paymentMethod as PaymentMethod)
        ? (item.paymentMethod as PaymentMethod)
        : 'cash';
      const cat =
        typeof item.category === 'string' && VALID_CATEGORIES.has(item.category) && item.category !== 'transfer'
          ? item.category
          : item.type === 'income'
            ? 'other_income'
            : 'other';
      recurringRules.push({
        id: sanitizeIdForCloud(String(item.id ?? ''), 'rec'),
        ownerId: String(item.ownerId ?? LOCAL_DRIVE_UID),
        accountScope: item.accountScope === 'business' ? 'business' : 'personal',
        type: item.type === 'income' ? 'income' : 'expense',
        title,
        amount,
        category: cat,
        ...(typeof item.customCategoryId === 'string' &&
        BLUEPRINT_LIMITS.ID_PATTERN.test(item.customCategoryId)
          ? { customCategoryId: item.customCategoryId }
          : {}),
        ...(typeof item.customCategoryName === 'string' && item.customCategoryName.trim()
          ? {
              customCategoryName: item.customCategoryName
                .trim()
                .slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN),
            }
          : {}),
        paymentMethod: pm,
        dayOfMonth: Math.min(28, Math.max(1, Math.round(Number(item.dayOfMonth) || 1))),
        enabled: item.enabled !== false,
        autoAdd: Boolean(item.autoAdd),
        ...(typeof item.lastAppliedCycle === 'string' &&
        BLUEPRINT_LIMITS.CYCLE_PATTERN.test(item.lastAppliedCycle)
          ? { lastAppliedCycle: item.lastAppliedCycle }
          : {}),
        ...(typeof item.note === 'string' && item.note.trim()
          ? { note: item.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) }
          : {}),
      });
    }
  }

  const savingsGoals: SavingsGoal[] = [];
  if (Array.isArray(obj.savingsGoals)) {
    for (const rawItem of obj.savingsGoals) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Partial<SavingsGoal>;
      const title = String(item.title ?? '').trim().slice(0, BLUEPRINT_LIMITS.GOAL_TITLE_MAX_LEN);
      const targetAmount = roundMoney(Number(item.targetAmount));
      const savedAmount = Math.max(
        0,
        Math.min(BLUEPRINT_LIMITS.MAX_AMOUNT, roundMoney(Number(item.savedAmount ?? 0)))
      );
      if (!title || !Number.isFinite(targetAmount) || targetAmount <= 0 || targetAmount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
        continue;
      }
      savingsGoals.push({
        id: sanitizeIdForCloud(String(item.id ?? ''), 'goal'),
        ownerId: String(item.ownerId ?? LOCAL_DRIVE_UID),
        accountScope: item.accountScope === 'business' ? 'business' : 'personal',
        title,
        targetAmount,
        savedAmount,
        color: sanitizeHexColor(item.color, '#10B981'),
        ...(typeof item.targetDate === 'string' && BLUEPRINT_LIMITS.DATE_PATTERN.test(item.targetDate)
          ? { targetDate: item.targetDate }
          : {}),
        ...(typeof item.note === 'string' && item.note.trim()
          ? { note: item.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX_LEN) }
          : {}),
      });
    }
  }

  return {
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : null,
    profile,
    expenses,
    debts,
    debtSettlements,
    businessPersons,
    customCategories,
    recurringRules,
    savingsGoals,
  };
}

export async function restoreBackupToLocalDrive(
  backup: ParsedBackupData
): Promise<{ snapshot: LocalDriveSnapshot; addedCount: number }> {
  const snap = readLocalDriveSync();
  const now = new Date().toISOString();

  const existingExpIds = new Set(snap.expenses.map((e) => e.id));
  const existingDebtIds = new Set(snap.debts.map((d) => d.id));
  const existingSettleIds = new Set(snap.debtSettlements.map((s) => s.id));
  const existingPersonIds = new Set(snap.businessPersons.map((p) => p.id));
  const existingCatIds = new Set(snap.customCategories.map((c) => c.id));
  const existingRuleIds = new Set(snap.recurringRules.map((r) => r.id));
  const existingGoalIds = new Set(snap.savingsGoals.map((g) => g.id));

  let addedCount = 0;

  const newExpenses: Expense[] = [];
  for (const exp of backup.expenses) {
    if (existingExpIds.has(exp.id)) continue;
    existingExpIds.add(exp.id);
    addedCount++;
    newExpenses.push({
      ...exp,
      ownerId: LOCAL_DRIVE_UID,
      createdAt: now,
      updatedAt: now,
    });
  }

  const newDebts: DebtRecord[] = [];
  for (const debt of backup.debts) {
    if (existingDebtIds.has(debt.id)) continue;
    existingDebtIds.add(debt.id);
    addedCount++;
    newDebts.push({
      ...debt,
      ownerId: LOCAL_DRIVE_UID,
      createdAt: now,
      updatedAt: now,
    });
  }

  const newSettlements: DebtSettlement[] = [];
  for (const s of backup.debtSettlements) {
    if (existingSettleIds.has(s.id) || !existingDebtIds.has(s.debtId)) continue;
    existingSettleIds.add(s.id);
    addedCount++;
    newSettlements.push({
      ...s,
      ownerId: LOCAL_DRIVE_UID,
      createdAt: now,
      updatedAt: now,
    });
  }

  const newPersons: BusinessPerson[] = [];
  for (const p of backup.businessPersons) {
    if (existingPersonIds.has(p.id)) continue;
    existingPersonIds.add(p.id);
    addedCount++;
    newPersons.push({
      ...p,
      ownerId: LOCAL_DRIVE_UID,
      createdAt: now,
      updatedAt: now,
    });
  }

  const newCats: CustomCategory[] = [];
  for (const c of backup.customCategories) {
    if (existingCatIds.has(c.id)) continue;
    existingCatIds.add(c.id);
    addedCount++;
    newCats.push({ ...c, ownerId: LOCAL_DRIVE_UID, createdAt: now, updatedAt: now });
  }

  const newRules: RecurringRule[] = [];
  for (const r of backup.recurringRules) {
    if (existingRuleIds.has(r.id)) continue;
    existingRuleIds.add(r.id);
    addedCount++;
    newRules.push({ ...r, ownerId: LOCAL_DRIVE_UID, createdAt: now, updatedAt: now });
  }

  const newGoals: SavingsGoal[] = [];
  for (const g of backup.savingsGoals) {
    if (existingGoalIds.has(g.id)) continue;
    existingGoalIds.add(g.id);
    addedCount++;
    newGoals.push({ ...g, ownerId: LOCAL_DRIVE_UID, createdAt: now, updatedAt: now });
  }

  const nextProfile: UserProfile = {
    ...snap.profile,
    ...(backup.profile?.displayName ? { displayName: backup.profile.displayName } : {}),
    ...(typeof backup.profile?.monthlyBudget === 'number'
      ? { monthlyBudget: backup.profile.monthlyBudget }
      : {}),
    ...(typeof backup.profile?.businessBudget === 'number'
      ? { businessBudget: backup.profile.businessBudget }
      : {}),
  };

  const persisted = await persistLocalDrive({
    ...snap,
    profile: nextProfile,
    expenses: sortExpenses([...newExpenses, ...snap.expenses]),
    debts: sortDebts([...newDebts, ...snap.debts]),
    debtSettlements: sortSettlements([...newSettlements, ...snap.debtSettlements]),
    businessPersons: [...newPersons, ...snap.businessPersons].sort((a, b) =>
      a.name.localeCompare(b.name)
    ),
    customCategories: [...newCats, ...snap.customCategories].sort((a, b) =>
      a.name.localeCompare(b.name)
    ),
    recurringRules: [...newRules, ...snap.recurringRules].sort(
      (a, b) => a.dayOfMonth - b.dayOfMonth || a.title.localeCompare(b.title)
    ),
    savingsGoals: [...newGoals, ...snap.savingsGoals].sort((a, b) =>
      a.title.localeCompare(b.title)
    ),
  });

  return { snapshot: persisted, addedCount };
}

export async function restoreBackupToCloud(
  uid: string,
  backup: ParsedBackupData,
  existingIds: {
    expenses: Set<string>;
    debts: Set<string>;
    settlements: Set<string>;
    persons: Set<string>;
    customCategories?: Set<string>;
    recurringRules?: Set<string>;
    savingsGoals?: Set<string>;
  }
): Promise<{ addedCount: number }> {
  const phase1Ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const phase2Ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const knownDebtIds = new Set(existingIds.debts);
  const existingCatIds = existingIds.customCategories ?? new Set<string>();
  const existingRuleIds = existingIds.recurringRules ?? new Set<string>();
  const existingGoalIds = existingIds.savingsGoals ?? new Set<string>();

  for (const cat of backup.customCategories) {
    if (existingCatIds.has(cat.id)) continue;
    existingCatIds.add(cat.id);
    const payload = {
      id: cat.id,
      ownerId: uid,
      accountScope: cat.accountScope,
      type: cat.type,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    phase1Ops.push((b) => b.set(doc(db, 'users', uid, 'customCategories', cat.id), payload));
  }

  for (const rule of backup.recurringRules) {
    if (existingRuleIds.has(rule.id)) continue;
    existingRuleIds.add(rule.id);
    const payload: Record<string, unknown> = {
      id: rule.id,
      ownerId: uid,
      accountScope: rule.accountScope,
      type: rule.type,
      title: rule.title,
      amount: rule.amount,
      category: rule.category,
      paymentMethod: rule.paymentMethod,
      dayOfMonth: rule.dayOfMonth,
      enabled: rule.enabled,
      autoAdd: rule.autoAdd,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (rule.customCategoryId) payload.customCategoryId = rule.customCategoryId;
    if (rule.customCategoryName) payload.customCategoryName = rule.customCategoryName;
    if (rule.lastAppliedCycle) payload.lastAppliedCycle = rule.lastAppliedCycle;
    if (rule.note) payload.note = rule.note;
    phase1Ops.push((b) => b.set(doc(db, 'users', uid, 'recurringRules', rule.id), payload));
  }

  for (const goal of backup.savingsGoals) {
    if (existingGoalIds.has(goal.id)) continue;
    existingGoalIds.add(goal.id);
    const payload: Record<string, unknown> = {
      id: goal.id,
      ownerId: uid,
      accountScope: goal.accountScope,
      title: goal.title,
      targetAmount: goal.targetAmount,
      savedAmount: goal.savedAmount,
      color: goal.color,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (goal.targetDate) payload.targetDate = goal.targetDate;
    if (goal.note) payload.note = goal.note;
    phase1Ops.push((b) => b.set(doc(db, 'users', uid, 'savingsGoals', goal.id), payload));
  }

  for (const person of backup.businessPersons) {
    if (existingIds.persons.has(person.id)) continue;
    existingIds.persons.add(person.id);
    const payload: Record<string, unknown> = {
      id: person.id,
      ownerId: uid,
      name: person.name,
      role: person.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (person.phone) payload.phone = person.phone;
    if (person.note) payload.note = person.note;
    phase1Ops.push((b) => b.set(doc(db, 'users', uid, 'businessPersons', person.id), payload));
  }

  for (const debt of backup.debts) {
    if (knownDebtIds.has(debt.id)) continue;
    knownDebtIds.add(debt.id);
    const payload: Record<string, unknown> = {
      id: debt.id,
      ownerId: uid,
      accountScope: debt.accountScope,
      direction: debt.direction,
      fundingMode: debt.fundingMode,
      personName: debt.personName,
      itemTitle: debt.itemTitle,
      totalAmount: debt.totalAmount,
      paidAmount: debt.paidAmount,
      debtDate: debt.debtDate,
      status: debt.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (debt.fundingSource) payload.fundingSource = debt.fundingSource;
    if (debt.linkedSavingsGoalId) payload.linkedSavingsGoalId = debt.linkedSavingsGoalId;
    if (debt.linkedSavingsGoalTitle) payload.linkedSavingsGoalTitle = debt.linkedSavingsGoalTitle;
    if (debt.costAmount !== undefined) payload.costAmount = debt.costAmount;
    if (debt.linkedDebtId) payload.linkedDebtId = debt.linkedDebtId;
    if (debt.paymentMethod) payload.paymentMethod = debt.paymentMethod;
    if (debt.linkedExpenseId) payload.linkedExpenseId = debt.linkedExpenseId;
    if (debt.note) payload.note = debt.note;
    phase1Ops.push((b) => b.set(doc(db, 'users', uid, 'debts', debt.id), payload));
  }

  for (const exp of backup.expenses) {
    if (existingIds.expenses.has(exp.id)) continue;
    existingIds.expenses.add(exp.id);
    const payload: Record<string, unknown> = {
      id: exp.id,
      ownerId: uid,
      accountScope: exp.accountScope,
      type: exp.type,
      title: exp.title,
      amount: exp.amount,
      category: exp.category,
      paymentMethod: exp.paymentMethod,
      expenseDate: exp.expenseDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (exp.customCategoryId) payload.customCategoryId = exp.customCategoryId;
    if (exp.customCategoryName) payload.customCategoryName = exp.customCategoryName;
    if (exp.toAccountScope) payload.toAccountScope = exp.toAccountScope;
    if (exp.toPaymentMethod) payload.toPaymentMethod = exp.toPaymentMethod;
    if (exp.debtId) payload.debtId = exp.debtId;
    if (exp.transactionTime) payload.transactionTime = exp.transactionTime;
    if (exp.note) payload.note = exp.note;
    phase1Ops.push((b) => b.set(doc(db, 'users', uid, 'expenses', exp.id), payload));
  }

  for (const s of backup.debtSettlements) {
    if (existingIds.settlements.has(s.id) || !knownDebtIds.has(s.debtId)) continue;
    existingIds.settlements.add(s.id);
    const payload: Record<string, unknown> = {
      id: s.id,
      ownerId: uid,
      debtId: s.debtId,
      accountScope: s.accountScope,
      direction: s.direction,
      amount: s.amount,
      paymentMethod: s.paymentMethod,
      affectWallet: Boolean(s.affectWallet),
      settlementDate: s.settlementDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof s.restoreSavings === 'boolean') payload.restoreSavings = s.restoreSavings;
    if (s.linkedSavingsGoalId) payload.linkedSavingsGoalId = s.linkedSavingsGoalId;
    if (s.linkedExpenseId) payload.linkedExpenseId = s.linkedExpenseId;
    if (s.note) payload.note = s.note;
    phase2Ops.push((b) => b.set(doc(db, 'users', uid, 'debtSettlements', s.id), payload));
  }

  const CHUNK_SIZE = 350;
  for (let i = 0; i < phase1Ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const apply of phase1Ops.slice(i, i + CHUNK_SIZE)) {
      apply(batch);
    }
    await commitOfflineSafe(
      () => batch.commit(),
      (err) => handleFirestoreError(err, OperationType.WRITE, `users/${uid}`)
    );
  }

  // Commit settlements after parent debt documents exist to satisfy firestore.rules exists() check
  for (let i = 0; i < phase2Ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const apply of phase2Ops.slice(i, i + CHUNK_SIZE)) {
      apply(batch);
    }
    await commitOfflineSafe(
      () => batch.commit(),
      (err) => handleFirestoreError(err, OperationType.WRITE, `users/${uid}/debtSettlements`)
    );
  }

  return { addedCount: phase1Ops.length + phase2Ops.length };
}


