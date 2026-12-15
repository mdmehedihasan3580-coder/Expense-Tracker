import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { BarChart3, HandCoins, Home, PieChart, Settings } from 'lucide-react';
import { AddPersonModal } from './components/AddPersonModal';
import { AuthGate } from './components/AuthGate';
import { HeroBalanceCard, IncomeExpenseCards } from './components/BalanceSection';
import { BudgetSettingsView } from './components/BudgetSettingsView';
import { BusinessTradeModal } from './components/BusinessTradeModal';
import { DebtManagementView } from './components/DebtManagementView';
import { DebtSettlementModal } from './components/DebtSettlementModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ExpenseLedger } from './components/ExpenseLedger';
import { ExpenseOverviewCard, TopCategoriesCard } from './components/OverviewCharts';
import { StatsView } from './components/StatsView';
import { TransferModal } from './components/TransferModal';
import { BusinessQuickBanner } from './components/layout/BusinessQuickBanner';
import {
  AppTabId,
  DesktopSidebar,
  SidebarNavItem,
} from './components/layout/DesktopSidebar';
import { FloatingBottomDock } from './components/layout/FloatingBottomDock';
import { TopHeader } from './components/layout/TopHeader';
import { EDITION_FEATURES, IS_PERSONAL_EDITION } from './config/edition';
import { getLedgerConfig } from './config/ledgerRegistry';
import { auth, signOutUser } from './firebase';
import { I18nProvider, useI18n } from './i18n/translations';
import { initializeNativeShell } from './platform/capacitor';
import {
  addBusinessPerson,
  deleteBusinessPerson,
  deleteDebtRecord,
  deleteDebtSettlement,
  recordBusinessTrade,
  recordDebtSettlement,
  subscribeToBusinessPersons,
  subscribeToDebts,
  subscribeToDebtSettlements,
} from './services/debtService';
import {
  addExpense,
  deleteExpense,
  ensureUserProfile,
  seedSampleExpenses,
  subscribeToExpenses,
  updateExpense,
  updateUserBudget,
} from './services/expenseService';
import {
  exportWorkspaceBackupFile,
  getStoredStorageMode,
  hasLocalDriveRecords,
  hydrateLocalDriveFromDeviceFile,
  localAddBusinessPerson,
  localAddExpense,
  localDeleteBusinessPerson,
  localDeleteDebtRecord,
  localDeleteDebtSettlement,
  localDeleteExpense,
  localRecordBusinessTrade,
  localRecordDebtSettlement,
  localSeedSamples,
  localUpdateExpense,
  localUpdateUserBudget,
  LocalDriveSnapshot,
  migrateLocalDriveToCloud,
  mirrorCloudSnapshotToDevice,
  readLocalDriveSync,
  setStoredStorageMode,
} from './services/localDriveService';
import {
  AccountMode,
  BusinessPerson,
  BusinessPersonInput,
  BusinessTradeInput,
  BusinessTradeMode,
  DebtRecord,
  DebtSettlement,
  DebtSettlementInput,
  Expense,
  ExpenseCategory,
  ExpenseInput,
  PaymentMethod,
  TransactionType,
  UserProfile,
  ViewScope,
} from './types/expense';
import {
  getCurrentMonthKey,
  getRecentMonthKeys,
  getTodayDateString,
  getWeekStartDateString,
  shiftDaysDateString,
} from './utils/format';
import {
  computeDebtMetrics,
  filterTransactionsByViewScope,
  getTransactionFlowImpact,
  getTransactionSignedDelta,
  roundMoney,
} from './utils/ledgerMath';

const SCOPE_STORAGE_KEY = 'hishabkhata_scope';
const MODE_STORAGE_KEY = 'hishabkhata_mode';

function WorkspaceApp() {
  const { lang, t } = useI18n();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [storageMode, setStorageModeState] = useState<'cloud' | 'local'>(() =>
    getStoredStorageMode()
  );
  const [connectCloudOpen, setConnectCloudOpen] = useState(false);
  const [verificationTick, setVerificationTick] = useState(0);
  const [migratingLocal, setMigratingLocal] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [debtSettlements, setDebtSettlements] = useState<DebtSettlement[]>([]);
  const [businessPersons, setBusinessPersons] = useState<BusinessPerson[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [accountModeState, setAccountModeState] = useState<AccountMode>(() => {
    if (IS_PERSONAL_EDITION) return 'personal';
    try {
      const saved = localStorage.getItem(MODE_STORAGE_KEY);
      if (saved === 'both' || saved === 'personal' || saved === 'business') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'both';
  });

  const [viewScopeState, setViewScopeState] = useState<ViewScope>(() => {
    if (IS_PERSONAL_EDITION) return 'personal';
    try {
      const savedMode = localStorage.getItem(MODE_STORAGE_KEY);
      if (savedMode === 'personal') return 'personal';
      if (savedMode === 'business') return 'business';
      const savedScope = localStorage.getItem(SCOPE_STORAGE_KEY);
      if (
        savedScope === 'business' ||
        savedScope === 'personal' ||
        savedScope === 'both'
      ) {
        return savedScope;
      }
    } catch {
      // ignore
    }
    return 'personal';
  });

  const accountMode: AccountMode = IS_PERSONAL_EDITION
    ? 'personal'
    : accountModeState;
  const viewScope: ViewScope = IS_PERSONAL_EDITION
    ? 'personal'
    : viewScopeState;

  const [activeTab, setActiveTab] = useState<AppTabId>('home');
  const [selectedMonth, setSelectedMonth] = useState<string>(
    getCurrentMonthKey()
  );
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'all'>(
    'all'
  );
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | 'all'>(
    'all'
  );
  const [globalSearch, setGlobalSearch] = useState('');

  const [chooserOpen, setChooserOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialType, setModalInitialType] =
    useState<'expense' | 'income'>('expense');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [editingTransfer, setEditingTransfer] = useState<Expense | null>(null);

  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [tradeModalMode, setTradeModalMode] = useState<BusinessTradeMode>('buy');
  const [tradeInitialPerson, setTradeInitialPerson] = useState('');
  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [settlingDebt, setSettlingDebt] = useState<DebtRecord | null>(null);
  const [currentHour, setCurrentHour] = useState(() => new Date().getHours());
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);

  const setViewScope = (next: ViewScope) => {
    if (IS_PERSONAL_EDITION) return;
    setViewScopeState(next);
    setCategoryFilter('all');
    setPaymentFilter('all');
    try {
      localStorage.setItem(SCOPE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const setAccountMode = (nextMode: AccountMode) => {
    if (IS_PERSONAL_EDITION) return;
    setAccountModeState(nextMode);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore
    }
    if (nextMode === 'personal') {
      setViewScope('personal');
    } else if (nextMode === 'business') {
      setViewScope('business');
    }
  };

  // Capacitor Native Shell (Android/iOS Status Bar + Hardware Back Button)
  const backActionRef = useRef<() => boolean>(() => false);
  backActionRef.current = () => {
    if (settlingDebt) {
      setSettlingDebt(null);
      return true;
    }
    if (addPersonOpen) {
      setAddPersonOpen(false);
      return true;
    }
    if (tradeModalOpen) {
      setTradeModalOpen(false);
      return true;
    }
    if (transferModalOpen) {
      setTransferModalOpen(false);
      return true;
    }
    if (modalOpen) {
      setModalOpen(false);
      return true;
    }
    if (chooserOpen) {
      setChooserOpen(false);
      return true;
    }
    if (activeTab !== 'home') {
      setActiveTab('home');
      return true;
    }
    return false;
  };

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void initializeNativeShell(() => backActionRef.current()).then((fn) => {
      cleanup = fn;
    });
    return () => {
      cleanup?.();
    };
  }, []);

  const applyLocalSnapshot = (snap: LocalDriveSnapshot) => {
    setProfile(snap.profile);
    setExpenses(snap.expenses);
    setDebts(snap.debts);
    setDebtSettlements(snap.debtSettlements);
    setBusinessPersons(snap.businessPersons);
    setDataLoading(false);
    setDataError(null);
  };

  const switchToLocalDrive = () => {
    setStoredStorageMode('local');
    setStorageModeState('local');
    setConnectCloudOpen(false);
    applyLocalSnapshot(readLocalDriveSync());
    void hydrateLocalDriveFromDeviceFile().then((snap) => {
      applyLocalSnapshot(snap);
    });
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      (currentUser) => {
        setUser(currentUser);
        setAuthReady(true);
        if (currentUser && currentUser.emailVerified) {
          setStoredStorageMode('cloud');
          setStorageModeState('cloud');
          setConnectCloudOpen(false);
        } else if (!currentUser && getStoredStorageMode() === 'cloud') {
          setProfile(null);
          setExpenses([]);
          setDebts([]);
          setDebtSettlements([]);
          setBusinessPersons([]);
          setDataLoading(false);
        }
      },
      (err) => {
        console.error('Auth state observer error:', err);
        setAuthReady(true);
        setDataLoading(false);
      }
    );
    return unsub;
  }, []);

  const isLocalMode = storageMode === 'local';
  const uid = !isLocalMode && user?.emailVerified ? user.uid : null;

  // Load Local Drive data from device storage when in Local Drive mode
  useEffect(() => {
    if (!isLocalMode) return;
    let active = true;
    applyLocalSnapshot(readLocalDriveSync());
    void hydrateLocalDriveFromDeviceFile().then((snap) => {
      if (!active) return;
      applyLocalSnapshot(snap);
    });
    return () => {
      active = false;
    };
  }, [isLocalMode]);

  // Load Cloud Firestore data (with offline persistentLocalCache) when authenticated & verified
  useEffect(() => {
    if (isLocalMode || !authReady || !uid || !user) return;
    let active = true;
    let unsubExpenses: (() => void) | null = null;
    let unsubDebts: (() => void) | null = null;
    let unsubSettlements: (() => void) | null = null;
    let unsubPersons: (() => void) | null = null;

    setDataLoading(true);
    setDataError(null);

    const bootstrapCloud = async () => {
      const userProfile = await ensureUserProfile(user);
      if (!active) return;
      setProfile(userProfile);

      if (hasLocalDriveRecords()) {
        setMigratingLocal(true);
        try {
          await migrateLocalDriveToCloud(uid);
        } catch (err) {
          console.error('Local Drive migration warning:', err);
        } finally {
          if (active) setMigratingLocal(false);
        }
      }

      if (!active) return;
      unsubExpenses = subscribeToExpenses(
        uid,
        (items) => {
          if (!active) return;
          setExpenses(items);
          setDataLoading(false);
        },
        (err) => {
          if (!active) return;
          setDataError(err.message);
          setDataLoading(false);
        }
      );

      if (EDITION_FEATURES.businessLedger) {
        unsubDebts = subscribeToDebts(
          uid,
          (items) => {
            if (!active) return;
            setDebts(items);
          },
          (err) => {
            if (!active) return;
            setDataError(err.message);
          }
        );
        unsubSettlements = subscribeToDebtSettlements(
          uid,
          (items) => {
            if (!active) return;
            setDebtSettlements(items);
          },
          (err) => {
            if (!active) return;
            setDataError(err.message);
          }
        );
        unsubPersons = subscribeToBusinessPersons(
          uid,
          (items) => {
            if (!active) return;
            setBusinessPersons(items);
          },
          (err) => {
            if (!active) return;
            setDataError(err.message);
          }
        );
      }
    };

    void bootstrapCloud().catch((err) => {
      if (!active) return;
      setDataError(err instanceof Error ? err.message : t.common.loadError);
      setDataLoading(false);
    });

    return () => {
      active = false;
      if (unsubExpenses) unsubExpenses();
      if (unsubDebts) unsubDebts();
      if (unsubSettlements) unsubSettlements();
      if (unsubPersons) unsubPersons();
    };
  }, [isLocalMode, authReady, uid, user, verificationTick, t.common.loadError]);

  // Mirror Cloud workspace snapshot to device file for extra local backup resiliency
  useEffect(() => {
    if (isLocalMode || !uid || dataLoading) return;
    const timer = window.setTimeout(() => {
      void mirrorCloudSnapshotToDevice(uid, {
        profile,
        expenses,
        debts,
        debtSettlements,
        businessPersons,
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    isLocalMode,
    uid,
    dataLoading,
    profile,
    expenses,
    debts,
    debtSettlements,
    businessPersons,
  ]);

  const scopedTransactions = useMemo(
    () => filterTransactionsByViewScope(expenses, viewScope),
    [expenses, viewScope]
  );

  const monthOptions = useMemo(() => {
    const recent = getRecentMonthKeys(6);
    const fromData = scopedTransactions.map((e) => e.expenseDate.slice(0, 7));
    return Array.from(new Set([...recent, ...fromData])).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [scopedTransactions]);

  const monthTransactions = useMemo(
    () =>
      scopedTransactions.filter((e) =>
        e.expenseDate.startsWith(selectedMonth)
      ),
    [scopedTransactions, selectedMonth]
  );

  const metrics = useMemo(() => {
    const today = getTodayDateString();
    const weekStart = getWeekStartDateString();

    let totalIncome = 0;
    let totalExpense = 0;
    let allTimeBalance = 0;
    let weeklyDelta = 0;

    for (const item of monthTransactions) {
      const impact = getTransactionFlowImpact(item, viewScope);
      totalIncome += impact.income;
      totalExpense += impact.expense;
    }

    for (const item of scopedTransactions) {
      const delta = getTransactionSignedDelta(item, viewScope);
      allTimeBalance += delta;
      if (item.expenseDate >= weekStart && item.expenseDate <= today) {
        weeklyDelta += delta;
      }
    }

    const incomeSparkline: number[] = [];
    const expenseSparkline: number[] = [];
    for (let i = 5; i >= 0; i--) {
      const dateStr = shiftDaysDateString(i);
      let inc = 0;
      let exp = 0;
      for (const item of scopedTransactions) {
        if (item.expenseDate === dateStr) {
          const impact = getTransactionFlowImpact(item, viewScope);
          inc += impact.income;
          exp += impact.expense;
        }
      }
      incomeSparkline.push(inc);
      expenseSparkline.push(exp);
    }

    return {
      totalIncome: roundMoney(totalIncome),
      totalExpense: roundMoney(totalExpense),
      availableBalance: roundMoney(allTimeBalance),
      weeklyDelta: roundMoney(weeklyDelta),
      incomeSparkline: incomeSparkline.map(roundMoney),
      expenseSparkline: expenseSparkline.map(roundMoney),
    };
  }, [scopedTransactions, monthTransactions, viewScope]);

  const businessBalance = useMemo(() => {
    if (!EDITION_FEATURES.businessLedger) return 0;
    let total = 0;
    for (const item of expenses) {
      total += getTransactionSignedDelta(item, 'business');
    }
    return roundMoney(total);
  }, [expenses]);

  const debtMetrics = useMemo(() => computeDebtMetrics(debts), [debts]);

  const showBusinessArea =
    EDITION_FEATURES.businessLedger &&
    (viewScope === 'business' || viewScope === 'both');

  useEffect(() => {
    if (!showBusinessArea && activeTab === 'debts') {
      setActiveTab('home');
    }
  }, [showBusinessArea, activeTab]);

  useEffect(() => {
    const syncHour = () => {
      const nextHour = new Date().getHours();
      setCurrentHour((prev) => (prev === nextHour ? prev : nextHour));
    };
    const interval = window.setInterval(syncHour, 60_000);
    window.addEventListener('focus', syncHour);
    document.addEventListener('visibilitychange', syncHour);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncHour);
      document.removeEventListener('visibilitychange', syncHour);
    };
  }, []);

  useEffect(() => {
    scrollAreaRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  const greetingText = useMemo(() => {
    if (currentHour >= 5 && currentHour < 12) return t.greeting.morning;
    if (currentHour >= 12 && currentHour < 16) return t.greeting.noon;
    if (currentHour >= 16 && currentHour < 18) return t.greeting.afternoon;
    if (currentHour >= 18 && currentHour < 21) return t.greeting.evening;
    return t.greeting.night;
  }, [currentHour, t.greeting]);

  if (!isLocalMode && !authReady) {
    return (
      <div className="h-full w-full bg-[#F4F6FA] flex items-center justify-center">
        <div className="text-sm font-medium text-[#64748B]">
          {t.common.loading}
        </div>
      </div>
    );
  }

  // Show AuthGate when:
  // 1) User clicked "Connect Google / Email" from Local Drive Settings, OR
  // 2) Storage mode is Cloud and no user is signed in, OR
  // 3) User signed in via Email/Password and hasn't verified their email yet
  if (
    connectCloudOpen ||
    (!isLocalMode && !user) ||
    (!isLocalMode && user && !user.emailVerified)
  ) {
    return (
      <AuthGate
        onStartLocalDrive={switchToLocalDrive}
        pendingVerificationUser={
          user && !user.emailVerified ? user : null
        }
        onVerificationSuccess={() => {
          setStoredStorageMode('cloud');
          setStorageModeState('cloud');
          setConnectCloudOpen(false);
          setVerificationTick((n) => n + 1);
        }}
        onSignOutPending={async () => {
          await signOutUser();
        }}
        canReturnToLocal={connectCloudOpen}
        onReturnToLocal={() => setConnectCloudOpen(false)}
      />
    );
  }

  const handleOpenChooser = () => {
    setChooserOpen(true);
  };

  const handleOpenAdd = (type: 'expense' | 'income' = 'expense') => {
    setEditingExpense(null);
    setModalInitialType(type);
    setModalOpen(true);
  };

  const handleOpenTransfer = () => {
    setEditingTransfer(null);
    setTransferModalOpen(true);
  };

  const handleChooserSelect = (type: TransactionType) => {
    setChooserOpen(false);
    if (type === 'transfer' || type === 'allowance') {
      handleOpenTransfer();
    } else {
      handleOpenAdd(type);
    }
  };

  const handleOpenEdit = (expense: Expense) => {
    if (expense.type === 'transfer' || expense.type === 'allowance') {
      setEditingTransfer(expense);
      setTransferModalOpen(true);
      return;
    }
    setEditingExpense(expense);
    setModalInitialType(expense.type === 'income' ? 'income' : 'expense');
    setModalOpen(true);
  };

  const handleSaveExpense = async (input: ExpenseInput, editingId?: string) => {
    if (isLocalMode) {
      const snap = editingId
        ? await localUpdateExpense(editingId, input)
        : await localAddExpense(input);
      applyLocalSnapshot(snap);
    } else {
      if (!uid) return;
      if (editingId) {
        await updateExpense(uid, editingId, input);
      } else {
        await addExpense(uid, input);
      }
    }
    const targetMonth = input.expenseDate.slice(0, 7);
    if (targetMonth !== selectedMonth) {
      setSelectedMonth(targetMonth);
    }
    if (
      EDITION_FEATURES.scopeSwitcher &&
      viewScope !== 'both' &&
      input.accountScope !== viewScope &&
      input.type !== 'allowance'
    ) {
      setViewScope(input.accountScope);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteExpense(expenseId));
      return;
    }
    if (!uid) return;
    await deleteExpense(uid, expenseId);
  };

  const handleRecordBusinessTrade = async (input: BusinessTradeInput) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localRecordBusinessTrade(input, lang));
    } else {
      if (!uid) return;
      await recordBusinessTrade(uid, input, lang);
    }
    const addedMonth = input.tradeDate.slice(0, 7);
    if (addedMonth !== selectedMonth) {
      setSelectedMonth(addedMonth);
    }
  };

  const handleAddPerson = async (input: BusinessPersonInput) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localAddBusinessPerson(input));
      return;
    }
    if (!uid) return;
    await addBusinessPerson(uid, input);
  };

  const handleDeletePerson = async (personId: string) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteBusinessPerson(personId));
      return;
    }
    if (!uid) return;
    await deleteBusinessPerson(uid, personId);
  };

  const handleConfirmSettlement = async (
    debt: DebtRecord,
    input: DebtSettlementInput
  ) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localRecordDebtSettlement(debt, input, lang));
      return;
    }
    if (!uid) return;
    await recordDebtSettlement(uid, debt, input, lang);
  };

  const handleDeleteDebt = async (
    debt: DebtRecord,
    relatedSettlements: DebtSettlement[]
  ) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteDebtRecord(debt, relatedSettlements));
      return;
    }
    if (!uid) return;
    await deleteDebtRecord(uid, debt, relatedSettlements);
  };

  const handleDeleteSettlement = async (
    debt: DebtRecord,
    settlement: DebtSettlement
  ) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteDebtSettlement(debt, settlement));
      return;
    }
    if (!uid) return;
    await deleteDebtSettlement(uid, debt, settlement);
  };

  const handleSaveSettings = async (
    monthlyBudget: number,
    businessBudgetVal: number,
    displayName: string
  ) => {
    if (isLocalMode) {
      applyLocalSnapshot(
        await localUpdateUserBudget(monthlyBudget, businessBudgetVal, displayName)
      );
      return;
    }
    if (!uid) return;
    await updateUserBudget(uid, monthlyBudget, businessBudgetVal, displayName);
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            monthlyBudget,
            businessBudget: businessBudgetVal,
            displayName,
          }
        : prev
    );
  };

  const handleSeedSamples = async () => {
    const sampleScope =
      !IS_PERSONAL_EDITION && viewScope === 'business'
        ? 'business'
        : 'personal';
    if (isLocalMode) {
      applyLocalSnapshot(await localSeedSamples(lang, sampleScope));
      setSelectedMonth(getCurrentMonthKey());
      return;
    }
    if (!uid) return;
    await seedSampleExpenses(uid, lang, sampleScope);
    setSelectedMonth(getCurrentMonthKey());
  };

  const handleSignOutCloud = async () => {
    setStoredStorageMode('cloud');
    setStorageModeState('cloud');
    await signOutUser();
  };

  const handleExportBackup = async (): Promise<string | null> => {
    const result = await exportWorkspaceBackupFile({
      version: 1,
      exportedAt: new Date().toISOString(),
      storageMode,
      profile,
      expenses,
      debts,
      debtSettlements,
      businessPersons,
    });
    return result.location === 'documents'
      ? t.settings.backupSavedDocs
      : t.settings.backupSavedDownload;
  };

  const handleCategoryDrilldown = (category: ExpenseCategory) => {
    setPaymentFilter('all');
    setCategoryFilter(category);
    setActiveTab('categories');
  };

  const handlePaymentMethodDrilldown = (method: PaymentMethod) => {
    setCategoryFilter('all');
    setPaymentFilter(method);
    setActiveTab('categories');
  };

  const openBusinessTradeModal = (
    mode: BusinessTradeMode,
    personName = ''
  ) => {
    if (!EDITION_FEATURES.businessLedger) return;
    setChooserOpen(false);
    setTradeModalMode(mode);
    setTradeInitialPerson(personName);
    setTradeModalOpen(true);
  };

  const personalBudget =
    profile?.monthlyBudget ?? getLedgerConfig('personal').defaultBudget;
  const businessBudget =
    profile?.businessBudget ?? getLedgerConfig('business').defaultBudget;
  const activeBudgetLimit =
    viewScope === 'both'
      ? personalBudget + businessBudget
      : viewScope === 'business'
        ? businessBudget
        : personalBudget;

  const scopeSubtitle =
    viewScope === 'both'
      ? t.scope.bothSubtitle
      : viewScope === 'business'
        ? t.scope.businessSubtitle
        : t.scope.personalSubtitle;

  const greetingSubtitle =
    viewScope === 'both'
      ? t.greeting.subtitleBoth
      : viewScope === 'business'
        ? t.greeting.subtitleBusiness
        : t.greeting.subtitlePersonal;

  const mobileNavItems: SidebarNavItem[] = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'stats', label: t.nav.stats, icon: BarChart3 },
    { id: 'categories', label: t.nav.categories, icon: PieChart },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const sidebarNavItems: SidebarNavItem[] = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'stats', label: t.nav.stats, icon: BarChart3 },
    { id: 'categories', label: t.nav.categories, icon: PieChart },
    ...(showBusinessArea
      ? [{ id: 'debts' as const, label: t.nav.debts, icon: HandCoins }]
      : []),
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const displayName =
    profile?.displayName ?? user?.displayName ?? t.common.defaultUser;
  const userInitial = displayName.trim().charAt(0).toUpperCase() || 'U';
  const activeTabLabel =
    sidebarNavItems.find((item) => item.id === activeTab)?.label ?? t.brand;

  const navigateToAllCategories = () => {
    setCategoryFilter('all');
    setPaymentFilter('all');
    setActiveTab('categories');
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F4F6FA] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <DesktopSidebar
        navItems={sidebarNavItems}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        displayName={displayName}
        scopeSubtitle={scopeSubtitle}
        isLocalMode={isLocalMode}
        onSignOut={
          isLocalMode ? () => setConnectCloudOpen(true) : handleSignOutCloud
        }
      />

      {/* Main Content Shell (Viewport-Locked with Smooth Inner Scroll & Pinned Floating Navigation) */}
      <div className="relative flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <div
          ref={scrollAreaRef}
          className="flex-1 overflow-y-auto overflow-x-hidden scroll-touch pb-[calc(7.5rem+var(--app-safe-bottom))] lg:pb-24"
        >
          <TopHeader
            activeTab={activeTab}
            activeTabLabel={activeTabLabel}
            greetingText={greetingText}
            greetingSubtitle={greetingSubtitle}
            scopeSubtitle={scopeSubtitle}
            showScopeSwitch={
              EDITION_FEATURES.scopeSwitcher && accountMode === 'both'
            }
            viewScope={viewScope}
            onScopeChange={setViewScope}
            selectedMonth={selectedMonth}
            monthOptions={monthOptions}
            onMonthChange={setSelectedMonth}
            globalSearch={globalSearch}
            onSearchChange={setGlobalSearch}
            userInitial={userInitial}
            onOpenSettings={() => setActiveTab('settings')}
          />

          <main className="grow w-full max-w-6xl mx-auto px-4 sm:px-6 xl:px-8 py-4 space-y-4 sm:space-y-5">
            {migratingLocal && (
              <div className="bg-white border border-[#2563EB]/20 text-[#2563EB] rounded-2xl px-4 py-3 text-sm font-medium">
                {t.settings.migratingNotice}
              </div>
            )}

            {dataError && (
              <div className="bg-white border border-[#EF4444]/25 text-[#EF4444] rounded-2xl px-4 py-3 text-sm">
                {t.common.loadError}
              </div>
            )}

            {dataLoading ? (
              <div className="space-y-5" aria-label={t.common.loading}>
                <div className="h-44 bg-white border border-black/[0.04] rounded-[26px] animate-pulse" />
                <div className="grid grid-cols-2 gap-4">
                  <div className="h-24 bg-white border border-black/[0.04] rounded-[22px] animate-pulse" />
                  <div className="h-24 bg-white border border-black/[0.04] rounded-[22px] animate-pulse" />
                </div>
              </div>
            ) : (
              <>
                {activeTab === 'home' && (
                  <div className="space-y-4 sm:space-y-5">
                    {/* Row 1: Matched-Height Hero Balance + Total Income & Expense */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 xl:gap-5 items-stretch">
                      <div className="md:col-span-7 min-w-0">
                        <HeroBalanceCard
                          availableBalance={metrics.availableBalance}
                          weeklyDelta={metrics.weeklyDelta}
                        />
                      </div>

                      <div className="md:col-span-5 min-w-0">
                        <div className="md:hidden">
                          <IncomeExpenseCards
                            totalIncome={metrics.totalIncome}
                            totalExpense={metrics.totalExpense}
                            incomeSparkline={metrics.incomeSparkline}
                            expenseSparkline={metrics.expenseSparkline}
                            compactMobile
                          />
                        </div>
                        <div className="max-md:hidden block h-full">
                          <IncomeExpenseCards
                            totalIncome={metrics.totalIncome}
                            totalExpense={metrics.totalExpense}
                            incomeSparkline={metrics.incomeSparkline}
                            expenseSparkline={metrics.expenseSparkline}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Optional Business Summary Banner (Full Edition Only) */}
                    {showBusinessArea && (
                      <BusinessQuickBanner
                        businessBalance={businessBalance}
                        debtMetrics={debtMetrics}
                        onOpenDebts={() => setActiveTab('debts')}
                      />
                    )}

                    {/* Tablet-Only Quick Analytics Strip */}
                    <div className="max-md:hidden lg:hidden grid grid-cols-2 gap-4">
                      <ExpenseOverviewCard expenses={scopedTransactions} />
                      <TopCategoriesCard
                        expenses={monthTransactions}
                        accountScope={viewScope}
                        onSeeAll={navigateToAllCategories}
                        onSelectCategory={handleCategoryDrilldown}
                      />
                    </div>

                    {/* Row 2: Recent Transactions + Expense Overview & Top Categories */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 xl:gap-5 items-start">
                      <div className="lg:col-span-7 min-w-0">
                        <ExpenseLedger
                          expenses={monthTransactions}
                          accountScope={viewScope}
                          totalAllExpensesCount={scopedTransactions.length}
                          selectedMonth={`${viewScope}-${selectedMonth}`}
                          categoryFilter="all"
                          onCategoryFilterChange={() => {}}
                          externalSearchQuery={globalSearch}
                          onAddNew={handleOpenChooser}
                          onEdit={handleOpenEdit}
                          onDelete={handleDeleteExpense}
                          onSeedSamples={handleSeedSamples}
                          compact
                          onSeeAllClick={navigateToAllCategories}
                        />
                      </div>

                      <div className="max-lg:hidden block lg:col-span-5 space-y-4 xl:space-y-5 min-w-0">
                        <ExpenseOverviewCard expenses={scopedTransactions} />
                        <TopCategoriesCard
                          expenses={monthTransactions}
                          accountScope={viewScope}
                          onSeeAll={navigateToAllCategories}
                          onSelectCategory={handleCategoryDrilldown}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'stats' && (
                  <StatsView
                    accountScope={viewScope}
                    allExpenses={scopedTransactions}
                    monthExpenses={monthTransactions}
                    monthlyBudget={activeBudgetLimit}
                    monthExpenseTotal={metrics.totalExpense}
                    businessBalance={businessBalance}
                    debtMetrics={debtMetrics}
                    showDebtCard={showBusinessArea}
                    onOpenDebts={() => setActiveTab('debts')}
                    onSelectCategory={handleCategoryDrilldown}
                    onSelectPaymentMethod={handlePaymentMethodDrilldown}
                    onSeeAllCategories={navigateToAllCategories}
                  />
                )}

                {activeTab === 'categories' && (
                  <ExpenseLedger
                    expenses={monthTransactions}
                    accountScope={viewScope}
                    totalAllExpensesCount={scopedTransactions.length}
                    selectedMonth={`${viewScope}-${selectedMonth}`}
                    categoryFilter={categoryFilter}
                    onCategoryFilterChange={setCategoryFilter}
                    paymentFilter={paymentFilter}
                    onPaymentFilterChange={setPaymentFilter}
                    externalSearchQuery={globalSearch}
                    onAddNew={handleOpenChooser}
                    onEdit={handleOpenEdit}
                    onDelete={handleDeleteExpense}
                    onSeedSamples={handleSeedSamples}
                  />
                )}

                {EDITION_FEATURES.businessLedger && activeTab === 'debts' && (
                  <DebtManagementView
                    businessBalance={businessBalance}
                    debts={debts}
                    settlements={debtSettlements}
                    persons={businessPersons}
                    onBackHome={() => setActiveTab('home')}
                    onOpenAddPerson={() => setAddPersonOpen(true)}
                    onOpenTrade={openBusinessTradeModal}
                    onOpenSettle={(debt) => setSettlingDebt(debt)}
                    onDeleteDebt={handleDeleteDebt}
                    onDeleteSettlement={handleDeleteSettlement}
                    onDeletePerson={handleDeletePerson}
                  />
                )}

                {activeTab === 'settings' && (
                  <BudgetSettingsView
                    profile={
                      profile ?? {
                        uid: uid ?? 'local-drive',
                        displayName: user?.displayName ?? t.common.defaultUser,
                        monthlyBudget: personalBudget,
                        businessBudget,
                        currency: 'BDT',
                      }
                    }
                    userEmail={user?.email ?? null}
                    storageMode={storageMode}
                    accountMode={accountMode}
                    onModeChange={setAccountMode}
                    onSave={handleSaveSettings}
                    onSignOut={handleSignOutCloud}
                    onConnectCloud={() => setConnectCloudOpen(true)}
                    onExportBackup={handleExportBackup}
                  />
                )}
              </>
            )}
          </main>
        </div>

        {/* Always-Pinned Floating Bottom Dock & Desktop '+' FAB */}
        <FloatingBottomDock
          mobileNavItems={mobileNavItems}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          chooserOpen={chooserOpen}
          onChooserOpenChange={setChooserOpen}
          onSelectTransactionType={handleChooserSelect}
          onSelectBusinessAction={(mode) => openBusinessTradeModal(mode)}
        />
      </div>

      {/* Frosted Backdrop Blur when Radial '+' Menu Is Open */}
      <div
        className={`fixed inset-0 z-30 transition-all duration-300 apple-ease ${
          chooserOpen
            ? 'opacity-100 bg-[#0F172A]/18 backdrop-blur-[6px] pointer-events-auto'
            : 'opacity-0 bg-transparent backdrop-blur-none pointer-events-none'
        }`}
        onClick={() => setChooserOpen(false)}
        aria-hidden="true"
      />

      {/* Transaction Modals */}
      <ExpenseFormModal
        isOpen={modalOpen}
        accountMode={accountMode}
        initialScope={viewScope === 'business' ? 'business' : 'personal'}
        initialType={modalInitialType}
        editingExpense={editingExpense}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveExpense}
      />

      <TransferModal
        isOpen={transferModalOpen}
        accountMode={accountMode}
        initialScope={viewScope}
        expenses={expenses}
        editingTransfer={editingTransfer}
        onClose={() => setTransferModalOpen(false)}
        onSubmit={handleSaveExpense}
      />

      {/* Business Modals (Full Edition Only) */}
      {EDITION_FEATURES.businessLedger && (
        <>
          <BusinessTradeModal
            isOpen={tradeModalOpen}
            mode={tradeModalMode}
            initialPersonName={tradeInitialPerson}
            persons={businessPersons}
            debts={debts}
            onClose={() => setTradeModalOpen(false)}
            onSubmit={handleRecordBusinessTrade}
          />

          <AddPersonModal
            isOpen={addPersonOpen}
            onClose={() => setAddPersonOpen(false)}
            onSubmit={handleAddPerson}
          />

          <DebtSettlementModal
            debt={settlingDebt}
            onClose={() => setSettlingDebt(null)}
            onConfirm={handleConfirmSettlement}
          />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <WorkspaceApp />
      </I18nProvider>
    </ErrorBoundary>
  );
}
