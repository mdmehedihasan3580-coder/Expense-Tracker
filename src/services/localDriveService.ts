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
  DebtDirection,
  DebtRecord,
  DebtSettlement,
  DebtSettlementInput,
  DebtStatus,
  Expense,
  ExpenseInput,
  PaymentMethod,
  TransactionType,
  UserProfile,
} from '../types/expense';
import { getCurrentTimeString } from '../utils/format';
import { generateSafeId, sanitizeExpenseInput } from './expenseService';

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
    snap.businessPersons.length > 0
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
        localSnap.businessPersons.length;
      const fileCount =
        fileSnap.expenses.length +
        fileSnap.debts.length +
        fileSnap.businessPersons.length;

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
      localSnap.businessPersons.length > 0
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
  return [...items].sort((a, b) => {
    if (a.status === 'settled' && b.status !== 'settled') return 1;
    if (a.status !== 'settled' && b.status === 'settled') return -1;
    if (a.debtDate !== b.debtDate) return b.debtDate.localeCompare(a.debtDate);
    return b.id.localeCompare(a.id);
  });
}

function sortSettlements(items: DebtSettlement[]): DebtSettlement[] {
  return [...items].sort((a, b) => {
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
  let linkedExpenseId: string | undefined;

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
    debts: nextDebts,
    debtSettlements: sortSettlements([settlement, ...snap.debtSettlements]),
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

  return persistLocalDrive({
    ...snap,
    expenses: settlement.linkedExpenseId
      ? snap.expenses.filter((e) => e.id !== settlement.linkedExpenseId)
      : snap.expenses,
    debtSettlements: snap.debtSettlements.filter((s) => s.id !== settlement.id),
    debts: sortDebts(
      snap.debts.map((d) =>
        d.id === debt.id ? { ...d, paidAmount: nextPaid, status: nextStatus, updatedAt: now } : d
      )
    ),
  });
}

export async function localDeleteDebtRecord(
  debt: DebtRecord,
  relatedSettlements: DebtSettlement[]
): Promise<LocalDriveSnapshot> {
  const snap = readLocalDriveSync();
  const removeExpenseIds = new Set<string>();
  if (debt.linkedExpenseId) removeExpenseIds.add(debt.linkedExpenseId);
  const removeSettlementIds = new Set<string>();
  for (const s of relatedSettlements) {
    removeSettlementIds.add(s.id);
    if (s.linkedExpenseId) removeExpenseIds.add(s.linkedExpenseId);
  }

  return persistLocalDrive({
    ...snap,
    expenses: snap.expenses.filter((e) => !removeExpenseIds.has(e.id)),
    debts: snap.debts.filter((d) => d.id !== debt.id),
    debtSettlements: snap.debtSettlements.filter((s) => !removeSettlementIds.has(s.id)),
  });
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
    snap.debtSettlements.length;

  if (totalItems === 0) {
    return 0;
  }

  const debtIdMap = new Map<string, string>();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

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
