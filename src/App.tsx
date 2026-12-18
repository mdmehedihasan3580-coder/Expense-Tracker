import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { BarChart3, HandCoins, Handshake, Home, PieChart, Settings } from 'lucide-react';
import { AddPersonModal } from './components/AddPersonModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { AppLockScreen } from './components/AppLockScreen';
import { ApplicationsModal } from './components/ApplicationsModal';
import { AuthGate } from './components/AuthGate';
import { HeroBalanceCard, IncomeExpenseCards } from './components/BalanceSection';
import { BudgetSettingsView } from './components/BudgetSettingsView';
import { BusinessTradeModal } from './components/BusinessTradeModal';
import { CloudAuthIntent, CloudAuthModal } from './components/CloudAuthModal';
import { CustomCategoryModal } from './components/CustomCategoryModal';
import { DebtManagementView } from './components/DebtManagementView';
import { DebtSettlementModal } from './components/DebtSettlementModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ExpenseLedger } from './components/ExpenseLedger';
import { ExpenseOverviewCard, TopCategoriesCard } from './components/OverviewCharts';
import { PersonalDebtModal } from './components/PersonalDebtModal';
import { PersonalDebtSummaryCard } from './components/PersonalDebtSummaryCard';
import { PersonPaymentModal } from './components/PersonPaymentModal';
import { RecurringDueBanner } from './components/RecurringDueBanner';
import { RecurringManagerModal } from './components/RecurringManagerModal';
import { SavingsGoalModal, SavingsGoalModalState } from './components/SavingsGoalModal';
import { StatsView } from './components/StatsView';
import { TransferModal } from './components/TransferModal';
import { UndoToast } from './components/UndoToast';
import { UpdateModal } from './components/UpdateModal';
import { UpdateNotificationToast } from './components/UpdateNotificationToast';
import { BusinessQuickBanner } from './components/layout/BusinessQuickBanner';
import { AmbientBackdrop } from './components/layout/AmbientBackdrop';
import {
  AppTabId,
  DesktopSidebar,
  SidebarNavItem,
} from './components/layout/DesktopSidebar';
import { FloatingBottomDock } from './components/layout/FloatingBottomDock';
import { TopHeader } from './components/layout/TopHeader';
import {
  APP_VERSION,
  EDITION_FEATURES,
  IS_PERSONAL_EDITION,
} from './config/edition';
import { getLedgerConfig } from './config/ledgerRegistry';
import { auth, signOutUser } from './firebase';
import { I18nProvider, useI18n } from './i18n/translations';
import {
  initializeNativeShell,
  isNativeMobile,
  isWebBrowserOnly,
} from './platform/capacitor';
import { ThemeProvider, useTheme } from './theme/theme';
import {
  addBusinessPerson,
  addDebtRecord,
  deleteBusinessPerson,
  deleteDebtRecord,
  deleteDebtSettlement,
  recordBusinessTrade,
  recordDebtSettlement,
  recordPersonFifoPayment,
  restoreBusinessPerson,
  restoreDebtRecord,
  restoreDebtSettlement,
  subscribeToBusinessPersons,
  subscribeToDebts,
  subscribeToDebtSettlements,
} from './services/debtService';
import {
  addExpense,
  addExpensesBatch,
  deleteExpense,
  deleteExpensesBatch,
  ensureUserProfile,
  restoreExpensesBatch,
  seedSampleExpenses,
  subscribeToExpenses,
  updateExpense,
  updateUserBudget,
} from './services/expenseService';
import {
  addCustomCategory,
  addRecurringRule,
  addSavingsGoal,
  adjustSavingsGoalAmount,
  applyRecurringRuleToLedger,
  deleteCustomCategory,
  deleteRecurringRule,
  deleteSavingsGoal,
  restoreCustomCategory,
  restoreRecurringRule,
  restoreSavingsGoal,
  subscribeToCustomCategories,
  subscribeToRecurringRules,
  subscribeToSavingsGoals,
  updateRecurringRule,
} from './services/featuresService';
import {
  exportWorkspaceBackupFile,
  getStoredStorageMode,
  hasLocalDriveRecords,
  hydrateLocalDriveFromDeviceFile,
  localAddBusinessPerson,
  localAddCustomCategory,
  localAddDebtRecord,
  localAddExpense,
  localAddExpensesBatch,
  localAddRecurringRule,
  localAddSavingsGoal,
  localAdjustSavingsGoalAmount,
  localApplyRecurringRule,
  localDeleteBusinessPerson,
  localDeleteCustomCategory,
  localDeleteDebtRecord,
  localDeleteDebtSettlement,
  localDeleteExpense,
  localDeleteExpensesBatch,
  localDeleteRecurringRule,
  localDeleteSavingsGoal,
  localRecordBusinessTrade,
  localRecordDebtSettlement,
  localRecordPersonFifoPayment,
  localRestoreBusinessPerson,
  localRestoreCustomCategory,
  localRestoreDebtRecord,
  localRestoreDebtSettlement,
  localRestoreExpensesBatch,
  localRestoreRecurringRule,
  localRestoreSavingsGoal,
  localSeedSamples,
  localUpdateExpense,
  localUpdateRecurringRule,
  localUpdateUserBudget,
  LocalDriveSnapshot,
  migrateLocalDriveToCloud,
  mirrorCloudSnapshotToDevice,
  ParsedBackupData,
  readLocalDriveSync,
  restoreBackupToCloud,
  restoreBackupToLocalDrive,
  setStoredStorageMode,
} from './services/localDriveService';
import {
  DailyReminderConfig,
  OptionalFeaturesConfig,
  readDailyReminderConfig,
  readDefaultWallet,
  readMonthStartDay,
  readOptionalFeaturesConfig,
  saveDailyReminderConfig,
  saveDefaultWallet,
  saveMonthStartDay,
  saveOptionalFeaturesConfig,
  syncDailyReminderNotification,
} from './services/preferencesService';
import {
  AppLockConfig,
  AutoLockSeconds,
  BiometricCapability,
  checkBiometricCapability,
  disableAppLock,
  disableBiometricUnlock,
  enableBiometricUnlock,
  readAppLockConfig,
  setupOrUpdatePin,
  updateAutoLockTimer,
} from './services/securityService';
import {
  AppReleasesConfig,
  createDefaultAppReleasesConfig,
  dismissUpdateNotificationId,
  fetchAppReleasesOnce,
  getDismissedUpdateNotificationId,
  isAdminUser,
  notifyNativeUpdateOnce,
  resolveCurrentAppUpdate,
  subscribeToAppReleases,
} from './services/releaseService';
import {
  AccountMode,
  AccountScope,
  BusinessPerson,
  BusinessPersonInput,
  BusinessTradeInput,
  BusinessTradeMode,
  CustomCategory,
  CustomCategoryInput,
  DebtCreateInput,
  DebtRecord,
  DebtSettlement,
  DebtSettlementInput,
  Expense,
  ExpenseInput,
  PaymentMethod,
  PersonFifoPaymentInput,
  PersonFifoPaymentTarget,
  RecurringRule,
  RecurringRuleInput,
  SavingsGoal,
  SavingsGoalInput,
  TransactionType,
  UserProfile,
  ViewScope,
} from './types/expense';
import {
  formatCycleLabel,
  formatNum,
  formatTaka,
  getCurrentCycleKey,
  getCurrentTimeString,
  getCycleDateRange,
  getCycleKeyForDate,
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
import { localizeExpenseTitle } from './utils/localizeRecordText';
import { exportMonthlyStatementPdf } from './utils/pdfExport';
import { WalletBalanceAdjustment } from './components/WalletBalancesCard';

const SCOPE_STORAGE_KEY = 'hishabkhata_scope';
const MODE_STORAGE_KEY = 'hishabkhata_mode';

function WorkspaceApp() {
  const { lang, t } = useI18n();
  const { heroMetric } = useTheme();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [storageMode, setStorageModeState] = useState<'cloud' | 'local'>(() =>
    getStoredStorageMode()
  );
  const [connectCloudOpen, setConnectCloudOpen] = useState(false);
  const [cloudAuthIntent, setCloudAuthIntent] = useState<CloudAuthIntent | null>(null);
  const [verificationTick, setVerificationTick] = useState(0);
  const [migratingLocal, setMigratingLocal] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [debtSettlements, setDebtSettlements] = useState<DebtSettlement[]>([]);
  const [businessPersons, setBusinessPersons] = useState<BusinessPerson[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [monthStartDay, setMonthStartDayState] = useState<number>(() =>
    readMonthStartDay()
  );
  const [defaultWallet, setDefaultWalletState] = useState<PaymentMethod>(() =>
    readDefaultWallet()
  );
  const [reminderConfig, setReminderConfigState] = useState<DailyReminderConfig>(
    () => readDailyReminderConfig()
  );
  const [optionalFeatures, setOptionalFeatures] =
    useState<OptionalFeaturesConfig>(() => readOptionalFeaturesConfig());
  const [appLockConfig, setAppLockConfig] = useState<AppLockConfig>(() =>
    readAppLockConfig()
  );
  const [biometricCapability, setBiometricCapability] =
    useState<BiometricCapability>({
      available: false,
      kind: 'none',
      native: false,
    });
  const [isAppLocked, setIsAppLocked] = useState<boolean>(
    () => readAppLockConfig().enabled
  );
  const lastActivityAtRef = useRef<number>(Date.now());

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
    return 'personal';
  });

  const [viewScopeState, setViewScopeState] = useState<ViewScope>(() => {
    if (IS_PERSONAL_EDITION) return 'personal';
    try {
      const savedMode = localStorage.getItem(MODE_STORAGE_KEY);
      if (savedMode === 'personal') return 'personal';
      if (savedMode === 'business') return 'business';
      if (savedMode === 'both') {
        const savedScope = localStorage.getItem(SCOPE_STORAGE_KEY);
        if (
          savedScope === 'business' ||
          savedScope === 'personal' ||
          savedScope === 'both'
        ) {
          return savedScope;
        }
        return 'personal';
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
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getCurrentCycleKey(readMonthStartDay())
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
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
  const [personPayTarget, setPersonPayTarget] =
    useState<PersonFifoPaymentTarget | null>(null);

  const [customCategoryModalState, setCustomCategoryModalState] = useState<{
    open: boolean;
    type: 'expense' | 'income';
    scope: AccountScope;
  }>({
    open: false,
    type: 'expense',
    scope: 'personal',
  });
  const [recurringManagerOpen, setRecurringManagerOpen] = useState(false);
  const [busyRecurringRuleId, setBusyRecurringRuleId] = useState<string | null>(
    null
  );
  const [personalDebtModalOpen, setPersonalDebtModalOpen] = useState(false);
  const [savingsGoalModalState, setSavingsGoalModalState] =
    useState<SavingsGoalModalState>(null);
  const [undoState, setUndoState] = useState<{
    key: string;
    message: string;
    restore: () => Promise<void>;
  } | null>(null);
  const undoSeqRef = useRef(0);
  const autoAppliedRecurringRef = useRef<Set<string>>(new Set());

  const [releasesConfig, setReleasesConfig] = useState<AppReleasesConfig>(() =>
    createDefaultAppReleasesConfig()
  );
  const [applicationsModalOpen, setApplicationsModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [dismissedUpdateNotifId, setDismissedUpdateNotifId] = useState<string>(
    () => getDismissedUpdateNotificationId()
  );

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
    if (adminModalOpen) {
      setAdminModalOpen(false);
      return true;
    }
    if (applicationsModalOpen) {
      setApplicationsModalOpen(false);
      return true;
    }
    if (updateModalOpen) {
      setUpdateModalOpen(false);
      return true;
    }
    if (cloudAuthIntent) {
      setCloudAuthIntent(null);
      return true;
    }
    if (savingsGoalModalState) {
      setSavingsGoalModalState(null);
      return true;
    }
    if (personalDebtModalOpen) {
      setPersonalDebtModalOpen(false);
      return true;
    }
    if (recurringManagerOpen) {
      setRecurringManagerOpen(false);
      return true;
    }
    if (customCategoryModalState.open) {
      setCustomCategoryModalState((s) => ({ ...s, open: false }));
      return true;
    }
    if (settlingDebt) {
      setSettlingDebt(null);
      return true;
    }
    if (personPayTarget) {
      setPersonPayTarget(null);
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

  useEffect(() => {
    return subscribeToAppReleases((cfg) => {
      setReleasesConfig(cfg);
    });
  }, []);

  const applyLocalSnapshot = (snap: LocalDriveSnapshot) => {
    setProfile(snap.profile);
    setExpenses(snap.expenses);
    setDebts(snap.debts);
    setDebtSettlements(snap.debtSettlements);
    setBusinessPersons(snap.businessPersons);
    setCustomCategories(snap.customCategories);
    setRecurringRules(snap.recurringRules);
    setSavingsGoals(snap.savingsGoals);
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
          setCloudAuthIntent(null);
        } else if (!currentUser && getStoredStorageMode() === 'cloud') {
          setProfile(null);
          setExpenses([]);
          setDebts([]);
          setDebtSettlements([]);
          setBusinessPersons([]);
          setCustomCategories([]);
          setRecurringRules([]);
          setSavingsGoals([]);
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
    let unsubCustomCats: (() => void) | null = null;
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

      unsubCustomCats = subscribeToCustomCategories(
        uid,
        (items) => {
          if (!active) return;
          setCustomCategories(items);
        },
        (err) => {
          if (!active) return;
          setDataError(err.message);
        }
      );

      if (EDITION_FEATURES.businessLedger) {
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
      if (unsubCustomCats) unsubCustomCats();
      if (unsubPersons) unsubPersons();
    };
  }, [isLocalMode, authReady, uid, user, verificationTick, t.common.loadError]);

  // Conditional Cloud Listeners for Debts (Business or Personal Lending), Recurring Rules & Savings Goals
  useEffect(() => {
    if (isLocalMode || !authReady || !uid) return;
    let active = true;
    let unsubDebts: (() => void) | null = null;
    let unsubSettlements: (() => void) | null = null;
    let unsubRecurring: (() => void) | null = null;
    let unsubGoals: (() => void) | null = null;

    if (EDITION_FEATURES.businessLedger || optionalFeatures.personalDebts) {
      unsubDebts = subscribeToDebts(
        uid,
        (items) => {
          if (active) setDebts(items);
        },
        (err) => {
          if (active) setDataError(err.message);
        }
      );
      unsubSettlements = subscribeToDebtSettlements(
        uid,
        (items) => {
          if (active) setDebtSettlements(items);
        },
        (err) => {
          if (active) setDataError(err.message);
        }
      );
    }

    if (optionalFeatures.recurringTransactions) {
      unsubRecurring = subscribeToRecurringRules(
        uid,
        (items) => {
          if (active) setRecurringRules(items);
        },
        (err) => {
          if (active) setDataError(err.message);
        }
      );
    }

    if (optionalFeatures.savingsGoals || optionalFeatures.personalDebts) {
      unsubGoals = subscribeToSavingsGoals(
        uid,
        (items) => {
          if (active) setSavingsGoals(items);
        },
        (err) => {
          if (active) setDataError(err.message);
        }
      );
    }

    return () => {
      active = false;
      if (unsubDebts) unsubDebts();
      if (unsubSettlements) unsubSettlements();
      if (unsubRecurring) unsubRecurring();
      if (unsubGoals) unsubGoals();
    };
  }, [
    isLocalMode,
    authReady,
    uid,
    optionalFeatures.personalDebts,
    optionalFeatures.recurringTransactions,
    optionalFeatures.savingsGoals,
  ]);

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
        customCategories,
        recurringRules,
        savingsGoals,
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
    customCategories,
    recurringRules,
    savingsGoals,
  ]);

  const scopedTransactions = useMemo(
    () => filterTransactionsByViewScope(expenses, viewScope),
    [expenses, viewScope]
  );

  const monthOptions = useMemo(() => {
    const recent = getRecentMonthKeys(6, monthStartDay);
    const fromData = scopedTransactions.map((e) =>
      getCycleKeyForDate(e.expenseDate, monthStartDay)
    );
    return Array.from(new Set([...recent, ...fromData])).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [scopedTransactions, monthStartDay]);

  const monthTransactions = useMemo(() => {
    const { start, end } = getCycleDateRange(selectedMonth, monthStartDay);
    return scopedTransactions.filter(
      (e) => e.expenseDate >= start && e.expenseDate <= end
    );
  }, [scopedTransactions, selectedMonth, monthStartDay]);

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

  const businessDebts = useMemo(
    () => debts.filter((d) => d.accountScope === 'business'),
    [debts]
  );
  const businessDebtSettlements = useMemo(
    () => debtSettlements.filter((s) => s.accountScope === 'business'),
    [debtSettlements]
  );
  const personalDebtsList = useMemo(
    () => debts.filter((d) => d.accountScope === 'personal'),
    [debts]
  );
  const personalDebtSettlements = useMemo(
    () => debtSettlements.filter((s) => s.accountScope === 'personal'),
    [debtSettlements]
  );

  const debtMetrics = useMemo(
    () => computeDebtMetrics(businessDebts),
    [businessDebts]
  );
  const personalDebtMetrics = useMemo(
    () => computeDebtMetrics(personalDebtsList),
    [personalDebtsList]
  );

  const scopedRecurringRules = useMemo(
    () =>
      viewScope === 'both'
        ? recurringRules
        : recurringRules.filter((r) => r.accountScope === viewScope),
    [recurringRules, viewScope]
  );
  const scopedSavingsGoals = useMemo(
    () =>
      viewScope === 'both'
        ? savingsGoals
        : savingsGoals.filter((g) => g.accountScope === viewScope),
    [savingsGoals, viewScope]
  );
  const personalSavingsGoals = useMemo(
    () => savingsGoals.filter((g) => g.accountScope === 'personal'),
    [savingsGoals]
  );

  const currentCycleKey = useMemo(
    () => getCurrentCycleKey(monthStartDay),
    [monthStartDay]
  );

  const dueManualRecurringRules = useMemo(() => {
    const todayDay = new Date().getDate();
    return scopedRecurringRules.filter(
      (r) =>
        r.enabled &&
        !r.autoAdd &&
        r.lastAppliedCycle !== currentCycleKey &&
        todayDay >= r.dayOfMonth
    );
  }, [scopedRecurringRules, currentCycleKey]);

  const showBusinessArea =
    EDITION_FEATURES.businessLedger &&
    (viewScope === 'business' || viewScope === 'both');
  const showPersonalDebts =
    optionalFeatures.personalDebts && viewScope !== 'business';

  useEffect(() => {
    if (!showBusinessArea && activeTab === 'debts') {
      setActiveTab('home');
    }
    if (!showPersonalDebts && activeTab === 'personalDebts') {
      setActiveTab('home');
    }
  }, [showBusinessArea, showPersonalDebts, activeTab]);

  // Auto-post recurring rules that have autoAdd enabled on or after their due day
  useEffect(() => {
    if (!optionalFeatures.recurringTransactions || dataLoading) return;
    const todayDay = new Date().getDate();
    for (const rule of recurringRules) {
      if (
        rule.enabled &&
        rule.autoAdd &&
        rule.lastAppliedCycle !== currentCycleKey &&
        todayDay >= rule.dayOfMonth
      ) {
        const dedupKey = `${rule.id}:${currentCycleKey}`;
        if (autoAppliedRecurringRef.current.has(dedupKey)) continue;
        autoAppliedRecurringRef.current.add(dedupKey);
        void (async () => {
          try {
            if (isLocalMode) {
              applyLocalSnapshot(
                await localApplyRecurringRule(rule, currentCycleKey)
              );
            } else if (uid) {
              await applyRecurringRuleToLedger(uid, rule, currentCycleKey);
            }
          } catch (err) {
            autoAppliedRecurringRef.current.delete(dedupKey);
            console.error('Auto recurring rule apply error:', err);
          }
        })();
      }
    }
  }, [
    optionalFeatures.recurringTransactions,
    dataLoading,
    recurringRules,
    currentCycleKey,
    isLocalMode,
    uid,
  ]);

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

  useEffect(() => {
    void checkBiometricCapability().then(setBiometricCapability);
  }, []);

  // Auto-Lock Timer (tracks user inactivity & resume after device sleep/background)
  useEffect(() => {
    if (!appLockConfig.enabled || appLockConfig.autoLockSeconds <= 0) return;

    const thresholdMs = appLockConfig.autoLockSeconds * 1000;
    const markActivity = () => {
      if (!isAppLocked) {
        lastActivityAtRef.current = Date.now();
      }
    };
    const evaluateLock = () => {
      if (!isAppLocked && Date.now() - lastActivityAtRef.current >= thresholdMs) {
        setIsAppLocked(true);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        evaluateLock();
      }
    };

    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
    events.forEach((evt) =>
      window.addEventListener(evt, markActivity, { passive: true, capture: true })
    );
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(evaluateLock, 5_000);

    let removeNativeListener: (() => void) | undefined;
    if (isNativeMobile()) {
      void import('@capacitor/app').then(({ App: CapApp }) => {
        void CapApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            evaluateLock();
          }
        }).then((handle) => {
          removeNativeListener = () => void handle.remove();
        });
      });
    }

    return () => {
      events.forEach((evt) =>
        window.removeEventListener(evt, markActivity, { capture: true })
      );
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
      removeNativeListener?.();
    };
  }, [appLockConfig.enabled, appLockConfig.autoLockSeconds, isAppLocked]);

  // Web Daily Reminder fallback while app is open
  useEffect(() => {
    if (isNativeMobile() || !reminderConfig.enabled) return;

    const checkWebReminder = () => {
      if (
        typeof window === 'undefined' ||
        !('Notification' in window) ||
        Notification.permission !== 'granted'
      ) {
        return;
      }
      const now = new Date();
      const [hStr, mStr] = reminderConfig.time.split(':');
      const targetMinutes = (Number(hStr) || 21) * 60 + (Number(mStr) || 0);
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      if (nowMinutes < targetMinutes) return;

      const today = getTodayDateString();
      try {
        if (localStorage.getItem('hishabkhata_last_reminder_date') === today) {
          return;
        }
        localStorage.setItem('hishabkhata_last_reminder_date', today);
      } catch {
        // ignore storage errors
      }

      try {
        new Notification(t.settings.reminderNotifTitle, {
          body: t.settings.reminderNotifBody,
        });
      } catch {
        // ignore Notification failure
      }
    };

    checkWebReminder();
    const timer = window.setInterval(checkWebReminder, 30_000);
    return () => window.clearInterval(timer);
  }, [
    reminderConfig.enabled,
    reminderConfig.time,
    t.settings.reminderNotifTitle,
    t.settings.reminderNotifBody,
  ]);

  const greetingText = useMemo(() => {
    if (currentHour >= 5 && currentHour < 12) return t.greeting.morning;
    if (currentHour >= 12 && currentHour < 16) return t.greeting.noon;
    if (currentHour >= 16 && currentHour < 18) return t.greeting.afternoon;
    if (currentHour >= 18 && currentHour < 21) return t.greeting.evening;
    return t.greeting.night;
  }, [currentHour, t.greeting]);

  const handleSignOutCloud = async () => {
    setStoredStorageMode('cloud');
    setStorageModeState('cloud');
    await signOutUser();
  };

  const handleForgotPinReset = async () => {
    const next = disableAppLock();
    setAppLockConfig(next);
    lastActivityAtRef.current = Date.now();
    setIsAppLocked(false);
    if (!isLocalMode) {
      await handleSignOutCloud();
    }
  };

  if (appLockConfig.enabled && isAppLocked) {
    return (
      <AppLockScreen
        biometricEnabled={appLockConfig.biometricEnabled}
        biometricCapability={biometricCapability}
        onUnlock={() => {
          lastActivityAtRef.current = Date.now();
          setIsAppLocked(false);
        }}
        onForgotPinReset={handleForgotPinReset}
      />
    );
  }

  if (!isLocalMode && !authReady) {
    return (
      <div className="relative h-full w-full liquid-canvas flex items-center justify-center overflow-hidden">
        <AmbientBackdrop variant="workspace" />
        <div className="relative z-10 liquid-control rounded-full px-5 py-2.5 text-sm font-medium text-[#64748B] dark:text-[#94A3B8]">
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
    const targetMonth = getCycleKeyForDate(input.expenseDate, monthStartDay);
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

  const showUndoToast = (message: string, restore: () => Promise<void>) => {
    undoSeqRef.current += 1;
    setUndoState({
      key: `undo_${undoSeqRef.current}_${Date.now()}`,
      message,
      restore,
    });
  };

  const handleDeleteExpense = async (expenseId: string) => {
    const deletedItem = expenses.find((e) => e.id === expenseId);
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteExpense(expenseId));
    } else {
      if (!uid) return;
      await deleteExpense(uid, expenseId);
    }
    if (deletedItem) {
      const targetUid = uid;
      const localMode = isLocalMode;
      showUndoToast(
        t.undo.deletedOne(
          localizeExpenseTitle(deletedItem, lang, t, customCategories)
        ),
        async () => {
          if (localMode) {
            applyLocalSnapshot(await localRestoreExpensesBatch([deletedItem]));
          } else if (targetUid) {
            await restoreExpensesBatch(targetUid, [deletedItem]);
          }
        }
      );
    }
  };

  const handleDeleteExpensesBatch = async (expenseIds: string[]) => {
    if (expenseIds.length === 0) return;
    const idSet = new Set(expenseIds);
    const deletedItems = expenses.filter((e) => idSet.has(e.id));
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteExpensesBatch(expenseIds));
    } else {
      if (!uid) return;
      await deleteExpensesBatch(uid, expenseIds);
    }
    if (deletedItems.length > 0) {
      const targetUid = uid;
      const localMode = isLocalMode;
      showUndoToast(
        deletedItems.length === 1
          ? t.undo.deletedOne(
              localizeExpenseTitle(deletedItems[0], lang, t, customCategories)
            )
          : t.undo.deletedMany(formatNum(deletedItems.length, lang)),
        async () => {
          if (localMode) {
            applyLocalSnapshot(await localRestoreExpensesBatch(deletedItems));
          } else if (targetUid) {
            await restoreExpensesBatch(targetUid, deletedItems);
          }
        }
      );
    }
  };

  const handleUndoDelete = async () => {
    if (!undoState) return;
    await undoState.restore();
  };

  const handleAddCustomCategory = async (
    input: CustomCategoryInput
  ): Promise<CustomCategory> => {
    if (isLocalMode) {
      const res = await localAddCustomCategory(input);
      applyLocalSnapshot(res.snapshot);
      return res.item;
    }
    if (!uid) throw new Error('Not signed in');
    return addCustomCategory(uid, input);
  };

  const handleDeleteCustomCategory = async (categoryId: string) => {
    const deletedCategory = customCategories.find((c) => c.id === categoryId);
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteCustomCategory(categoryId));
    } else {
      if (!uid) return;
      await deleteCustomCategory(uid, categoryId);
    }
    if (deletedCategory) {
      const targetUid = uid;
      const localMode = isLocalMode;
      showUndoToast(t.undo.deletedOne(deletedCategory.name), async () => {
        if (localMode) {
          applyLocalSnapshot(await localRestoreCustomCategory(deletedCategory));
        } else if (targetUid) {
          await restoreCustomCategory(targetUid, deletedCategory);
        }
      });
    }
  };

  const handleAddRecurringRule = async (input: RecurringRuleInput) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localAddRecurringRule(input));
      return;
    }
    if (!uid) return;
    await addRecurringRule(uid, input);
  };

  const handleUpdateRecurringRule = async (
    ruleId: string,
    patch: Partial<RecurringRuleInput>
  ) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localUpdateRecurringRule(ruleId, patch));
      return;
    }
    if (!uid) return;
    await updateRecurringRule(uid, ruleId, patch);
  };

  const handleDeleteRecurringRule = async (ruleId: string) => {
    const deletedRule = recurringRules.find((r) => r.id === ruleId);
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteRecurringRule(ruleId));
    } else {
      if (!uid) return;
      await deleteRecurringRule(uid, ruleId);
    }
    if (deletedRule) {
      const targetUid = uid;
      const localMode = isLocalMode;
      showUndoToast(t.undo.deletedOne(deletedRule.title), async () => {
        if (localMode) {
          applyLocalSnapshot(await localRestoreRecurringRule(deletedRule));
        } else if (targetUid) {
          await restoreRecurringRule(targetUid, deletedRule);
        }
      });
    }
  };

  const handleApplyRecurringRule = async (rule: RecurringRule) => {
    setBusyRecurringRuleId(rule.id);
    try {
      if (isLocalMode) {
        applyLocalSnapshot(
          await localApplyRecurringRule(rule, currentCycleKey)
        );
      } else if (uid) {
        await applyRecurringRuleToLedger(uid, rule, currentCycleKey);
      }
    } finally {
      setBusyRecurringRuleId(null);
    }
  };

  const handleSkipRecurringRule = async (rule: RecurringRule) => {
    setBusyRecurringRuleId(rule.id);
    try {
      await handleUpdateRecurringRule(rule.id, {
        lastAppliedCycle: currentCycleKey,
      });
    } finally {
      setBusyRecurringRuleId(null);
    }
  };

  const handleAddPersonalDebt = async (input: DebtCreateInput) => {
    const scopedInput: DebtCreateInput = {
      ...input,
      accountScope: 'personal',
    };
    if (isLocalMode) {
      applyLocalSnapshot(await localAddDebtRecord(scopedInput, lang));
    } else {
      if (!uid) return;
      await addDebtRecord(uid, scopedInput, lang);
    }
    const addedMonth = getCycleKeyForDate(input.debtDate, monthStartDay);
    if (addedMonth !== selectedMonth) {
      setSelectedMonth(addedMonth);
    }
  };

  const handleCreateSavingsGoal = async (input: SavingsGoalInput) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localAddSavingsGoal(input));
      return;
    }
    if (!uid) return;
    await addSavingsGoal(uid, input);
  };

  const handleAdjustSavingsGoal = async (
    goal: SavingsGoal,
    deltaAmount: number,
    options: { syncWallet: boolean; paymentMethod: PaymentMethod }
  ) => {
    const prefix = deltaAmount > 0 ? t.savings.depositBtn : t.savings.withdrawBtn;
    const expenseTitle = `${goal.title} (${prefix.replace(/^[+−\s]+/, '')})`;
    if (isLocalMode) {
      applyLocalSnapshot(
        await localAdjustSavingsGoalAmount(goal, deltaAmount, {
          syncWallet: options.syncWallet,
          paymentMethod: options.paymentMethod,
          expenseTitle,
        })
      );
      return;
    }
    if (!uid) return;
    await adjustSavingsGoalAmount(uid, goal, deltaAmount, {
      syncWallet: options.syncWallet,
      paymentMethod: options.paymentMethod,
      expenseTitle,
    });
  };

  const handleDeleteSavingsGoal = async (goalId: string) => {
    const deletedGoal = savingsGoals.find((g) => g.id === goalId);
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteSavingsGoal(goalId));
    } else {
      if (!uid) return;
      await deleteSavingsGoal(uid, goalId);
    }
    if (deletedGoal) {
      const targetUid = uid;
      const localMode = isLocalMode;
      showUndoToast(t.undo.deletedOne(deletedGoal.title), async () => {
        if (localMode) {
          applyLocalSnapshot(await localRestoreSavingsGoal(deletedGoal));
        } else if (targetUid) {
          await restoreSavingsGoal(targetUid, deletedGoal);
        }
      });
    }
  };

  const handleExportMonthlyPdf = async (
    targetExpenses: Expense[] = monthTransactions
  ) => {
    let income = 0;
    let expense = 0;
    for (const item of targetExpenses) {
      const impact = getTransactionFlowImpact(item, viewScope);
      income += impact.income;
      expense += impact.expense;
    }
    const cleanIncome = roundMoney(income);
    const cleanExpense = roundMoney(expense);
    const res = await exportMonthlyStatementPdf({
      expenses: targetExpenses,
      cycleLabel: formatCycleLabel(selectedMonth, lang, monthStartDay),
      scopeLabel: scopeSubtitle,
      metrics: {
        income: cleanIncome,
        expense: cleanExpense,
        netBalance: roundMoney(cleanIncome - cleanExpense),
      },
      budgetLimit: activeBudgetLimit,
      lang,
      t,
      monthKey: selectedMonth,
      customCategories,
    });
    return res.location;
  };

  const handleAdjustWalletBalances = async (
    updates: WalletBalanceAdjustment[]
  ) => {
    if (updates.length === 0) return;
    const today = getTodayDateString();
    const nowTime = getCurrentTimeString();
    const targetScope: 'personal' | 'business' =
      viewScope === 'business' ? 'business' : 'personal';

    const inputs: ExpenseInput[] = [];
    for (const u of updates) {
      const diff = roundMoney(u.targetBalance - u.currentBalance);
      if (Math.abs(diff) < 0.01) continue;
      const methodLabel = t.paymentMethods[u.method];
      const isOpening = u.currentBalance === 0 && u.targetBalance > 0;
      inputs.push({
        accountScope: targetScope,
        type: diff > 0 ? 'income' : 'expense',
        title: isOpening
          ? t.wallets.openingBalanceTitle(methodLabel)
          : t.wallets.adjustBalanceTitle(methodLabel),
        amount: Math.abs(diff),
        category: diff > 0 ? 'other_income' : 'other',
        paymentMethod: u.method,
        expenseDate: today,
        transactionTime: nowTime,
        note: t.wallets.adjustNote(
          formatTaka(u.currentBalance, lang),
          formatTaka(u.targetBalance, lang)
        ),
      });
    }

    if (inputs.length === 0) return;

    if (isLocalMode) {
      applyLocalSnapshot(await localAddExpensesBatch(inputs, 'wadj'));
      return;
    }
    if (!uid) return;
    await addExpensesBatch(uid, inputs, 'wadj');
  };

  const handleRecordBusinessTrade = async (input: BusinessTradeInput) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localRecordBusinessTrade(input, lang));
    } else {
      if (!uid) return;
      await recordBusinessTrade(uid, input, lang);
    }
    const addedMonth = getCycleKeyForDate(input.tradeDate, monthStartDay);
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
    const deletedPerson = businessPersons.find((p) => p.id === personId);
    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteBusinessPerson(personId));
    } else {
      if (!uid) return;
      await deleteBusinessPerson(uid, personId);
    }
    if (deletedPerson) {
      const targetUid = uid;
      const localMode = isLocalMode;
      showUndoToast(t.undo.deletedOne(deletedPerson.name), async () => {
        if (localMode) {
          applyLocalSnapshot(await localRestoreBusinessPerson(deletedPerson));
        } else if (targetUid) {
          await restoreBusinessPerson(targetUid, deletedPerson);
        }
      });
    }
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

  const handleConfirmPersonPayment = async (
    input: PersonFifoPaymentInput
  ) => {
    if (isLocalMode) {
      applyLocalSnapshot(await localRecordPersonFifoPayment(input, lang));
      return;
    }
    if (!uid) return;
    await recordPersonFifoPayment(uid, input, businessDebts, lang);
  };

  const handleDeleteDebt = async (
    debt: DebtRecord,
    relatedSettlements: DebtSettlement[]
  ) => {
    const linkedExpenseIds = new Set<string>();
    if (debt.linkedExpenseId) linkedExpenseIds.add(debt.linkedExpenseId);
    for (const s of relatedSettlements) {
      if (s.linkedExpenseId) linkedExpenseIds.add(s.linkedExpenseId);
    }
    const linkedExpenses = expenses.filter((e) => linkedExpenseIds.has(e.id));

    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteDebtRecord(debt, relatedSettlements));
    } else {
      if (!uid) return;
      await deleteDebtRecord(uid, debt, relatedSettlements);
    }

    const targetUid = uid;
    const localMode = isLocalMode;
    showUndoToast(
      t.undo.deletedOne(`${debt.personName} — ${debt.itemTitle}`),
      async () => {
        if (localMode) {
          applyLocalSnapshot(
            await localRestoreDebtRecord(debt, relatedSettlements, linkedExpenses)
          );
        } else if (targetUid) {
          await restoreDebtRecord(
            targetUid,
            debt,
            relatedSettlements,
            linkedExpenses
          );
        }
      }
    );
  };

  const handleDeleteSettlement = async (
    debt: DebtRecord,
    settlement: DebtSettlement
  ) => {
    const linkedExpense = settlement.linkedExpenseId
      ? expenses.find((e) => e.id === settlement.linkedExpenseId)
      : undefined;

    if (isLocalMode) {
      applyLocalSnapshot(await localDeleteDebtSettlement(debt, settlement));
    } else {
      if (!uid) return;
      await deleteDebtSettlement(uid, debt, settlement);
    }

    const targetUid = uid;
    const localMode = isLocalMode;
    showUndoToast(
      t.undo.deletedOne(`${debt.personName} (${formatTaka(settlement.amount, lang)})`),
      async () => {
        if (localMode) {
          applyLocalSnapshot(
            await localRestoreDebtSettlement(debt, settlement, linkedExpense)
          );
        } else if (targetUid) {
          await restoreDebtSettlement(
            targetUid,
            debt,
            settlement,
            linkedExpense
          );
        }
      }
    );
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
      setSelectedMonth(getCurrentCycleKey(monthStartDay));
      return;
    }
    if (!uid) return;
    await seedSampleExpenses(uid, lang, sampleScope);
    setSelectedMonth(getCurrentCycleKey(monthStartDay));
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
      customCategories,
      recurringRules,
      savingsGoals,
    });
    return result.location === 'documents'
      ? t.settings.backupSavedDocs
      : t.settings.backupSavedDownload;
  };

  const handleRestoreBackup = async (
    backup: ParsedBackupData
  ): Promise<{ addedCount: number }> => {
    const scopedBackup: ParsedBackupData = EDITION_FEATURES.businessLedger
      ? backup
      : {
          ...backup,
          expenses: backup.expenses.filter((e) => e.accountScope === 'personal'),
          debts: backup.debts.filter((d) => d.accountScope === 'personal'),
          debtSettlements: backup.debtSettlements.filter(
            (s) => s.accountScope === 'personal'
          ),
          businessPersons: [],
          customCategories: backup.customCategories.filter(
            (c) => c.accountScope === 'personal'
          ),
          recurringRules: backup.recurringRules.filter(
            (r) => r.accountScope === 'personal'
          ),
          savingsGoals: backup.savingsGoals.filter(
            (g) => g.accountScope === 'personal'
          ),
        };

    if (isLocalMode) {
      const res = await restoreBackupToLocalDrive(scopedBackup);
      applyLocalSnapshot(res.snapshot);
      return { addedCount: res.addedCount };
    }

    if (!uid) return { addedCount: 0 };

    const res = await restoreBackupToCloud(uid, scopedBackup, {
      expenses: new Set(expenses.map((e) => e.id)),
      debts: new Set(debts.map((d) => d.id)),
      settlements: new Set(debtSettlements.map((s) => s.id)),
      persons: new Set(businessPersons.map((p) => p.id)),
      customCategories: new Set(customCategories.map((c) => c.id)),
      recurringRules: new Set(recurringRules.map((r) => r.id)),
      savingsGoals: new Set(savingsGoals.map((g) => g.id)),
    });

    if (scopedBackup.profile && profile) {
      const nextPersonal =
        typeof scopedBackup.profile.monthlyBudget === 'number'
          ? scopedBackup.profile.monthlyBudget
          : profile.monthlyBudget;
      const nextBusiness =
        typeof scopedBackup.profile.businessBudget === 'number'
          ? scopedBackup.profile.businessBudget
          : profile.businessBudget ?? getLedgerConfig('business').defaultBudget;
      const nextName =
        scopedBackup.profile.displayName || profile.displayName;
      await handleSaveSettings(nextPersonal, nextBusiness, nextName);
    }

    return res;
  };

  const handleMonthStartDayChange = (day: number) => {
    const saved = saveMonthStartDay(day);
    setMonthStartDayState(saved);
    setSelectedMonth(getCurrentCycleKey(saved));
  };

  const handleDefaultWalletChange = (wallet: PaymentMethod) => {
    const saved = saveDefaultWallet(wallet);
    setDefaultWalletState(saved);
  };

  const handleOptionalFeaturesChange = (next: OptionalFeaturesConfig) => {
    setOptionalFeatures(saveOptionalFeaturesConfig(next));
  };

  const handleReminderChange = async (next: DailyReminderConfig) => {
    const saved = saveDailyReminderConfig(next);
    setReminderConfigState(saved);
    return syncDailyReminderNotification(saved, {
      title: t.settings.reminderNotifTitle,
      body: t.settings.reminderNotifBody,
    });
  };

  const handleSetupOrChangePin = async (pin: string) => {
    const next = await setupOrUpdatePin(pin, { enableLock: true });
    setAppLockConfig(next);
    lastActivityAtRef.current = Date.now();
  };

  const handleDisableAppLock = async () => {
    const next = disableAppLock();
    setAppLockConfig(next);
    setIsAppLocked(false);
  };

  const handleToggleBiometric = async (enable: boolean) => {
    if (!enable) {
      const next = disableBiometricUnlock();
      setAppLockConfig(next);
      return { ok: true };
    }
    const res = await enableBiometricUnlock({
      title: t.settings.biometricPromptTitle,
      subtitle: t.settings.biometricPromptSubtitle,
      reason: t.settings.biometricPromptReason,
      cancelText: t.ledger.cancel,
    });
    setAppLockConfig(res.config);
    return { ok: res.ok, errorCode: res.errorCode };
  };

  const handleAutoLockChange = (seconds: AutoLockSeconds) => {
    const next = updateAutoLockTimer(seconds);
    setAppLockConfig(next);
    lastActivityAtRef.current = Date.now();
  };

  const handleCategoryDrilldown = (category: string) => {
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
    ...(showPersonalDebts
      ? [
          {
            id: 'personalDebts' as const,
            label: t.personalDebts.sectionTitle,
            icon: Handshake,
          },
        ]
      : []),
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

  const remoteUpdate = useMemo(
    () => resolveCurrentAppUpdate(releasesConfig, APP_VERSION),
    [releasesConfig]
  );
  const hasAppUpdate = remoteUpdate.available;
  const adminAuthorized = isAdminUser(user);

  useEffect(() => {
    const notif = releasesConfig.notification;
    if (
      notif.id &&
      remoteUpdate.available &&
      remoteUpdate.slot?.downloadUrl
    ) {
      void notifyNativeUpdateOnce(
        notif.id,
        notif.title || t.about.updateAvailableTitle,
        notif.message || t.about.updateAvailableRemoteDesc(remoteUpdate.latestVersion)
      );
    }
  }, [
    releasesConfig.notification,
    remoteUpdate.available,
    remoteUpdate.slot?.downloadUrl,
    remoteUpdate.latestVersion,
    t.about,
  ]);

  const handleDismissUpdateNotification = () => {
    const id = releasesConfig.notification.id;
    if (!id) return;
    dismissUpdateNotificationId(id);
    setDismissedUpdateNotifId(id);
  };

  const handleRefreshReleases = async () => {
    const next = await fetchAppReleasesOnce();
    setReleasesConfig(next);
  };

  const showUpdateNotificationToast = Boolean(
    releasesConfig.notification.id &&
      releasesConfig.notification.id !== dismissedUpdateNotifId &&
      remoteUpdate.available &&
      remoteUpdate.slot?.downloadUrl
  );

  return (
    <div className="relative h-full w-full overflow-hidden liquid-canvas flex flex-col lg:flex-row">
      <AmbientBackdrop variant="workspace" />

      {/* Desktop Sidebar */}
      <DesktopSidebar
        navItems={sidebarNavItems}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        displayName={displayName}
        scopeSubtitle={scopeSubtitle}
        isLocalMode={isLocalMode}
        hasSettingsBadge={hasAppUpdate}
        onSignOut={
          isLocalMode ? () => setConnectCloudOpen(true) : handleSignOutCloud
        }
      />

      {/* Main Content Shell (Viewport-Locked with Smooth Inner Scroll & Pinned Floating Navigation) */}
      <div className="relative flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <div
          ref={scrollAreaRef}
          className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden scroll-touch pb-[calc(7.5rem+var(--app-safe-bottom))] lg:pb-24"
        >
          <TopHeader
            activeTab={activeTab}
            activeTabLabel={activeTabLabel}
            greetingText={greetingText}
            scopeSubtitle={scopeSubtitle}
            showScopeSwitch={
              EDITION_FEATURES.scopeSwitcher && accountMode === 'both'
            }
            viewScope={viewScope}
            onScopeChange={setViewScope}
            selectedMonth={selectedMonth}
            monthOptions={monthOptions}
            monthStartDay={monthStartDay}
            onMonthChange={setSelectedMonth}
            globalSearch={globalSearch}
            onSearchChange={setGlobalSearch}
            userInitial={userInitial}
            onOpenSettings={() => setActiveTab('settings')}
          />

          <main className="grow w-full max-w-6xl mx-auto px-4 sm:px-6 xl:px-8 py-4 space-y-4 sm:space-y-5">
            {migratingLocal && (
              <div className="liquid-card text-[#2563EB] dark:text-[#60A5FA] rounded-2xl px-4 py-3 text-sm font-medium">
                {t.settings.migratingNotice}
              </div>
            )}

            {dataError && (
              <div className="liquid-card text-[#EF4444] dark:text-[#F87171] rounded-2xl px-4 py-3 text-sm">
                {t.common.loadError}
              </div>
            )}

            {dataLoading ? (
              <div className="space-y-5" aria-label={t.common.loading}>
                <div className="h-44 liquid-card rounded-[26px] animate-pulse" />
                <div className="grid grid-cols-2 gap-4">
                  <div className="h-24 liquid-card rounded-[22px] animate-pulse" />
                  <div className="h-24 liquid-card rounded-[22px] animate-pulse" />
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
                          heroMetric={heroMetric}
                          monthlyBudget={activeBudgetLimit}
                          monthExpenseTotal={metrics.totalExpense}
                          onOpenSettings={() => setActiveTab('settings')}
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

                    {/* Optional Recurring Rules Due Banner (Toggled in Settings) */}
                    {optionalFeatures.recurringTransactions && (
                      <RecurringDueBanner
                        dueRules={dueManualRecurringRules}
                        totalRulesCount={scopedRecurringRules.length}
                        busyRuleId={busyRecurringRuleId}
                        onApplyRule={handleApplyRecurringRule}
                        onSkipRule={handleSkipRecurringRule}
                        onOpenManager={() => setRecurringManagerOpen(true)}
                      />
                    )}

                    {/* Optional Personal Lending & Borrowing Summary (Toggled in Settings) */}
                    {showPersonalDebts && (
                      <PersonalDebtSummaryCard
                        metrics={personalDebtMetrics}
                        onAddNew={() => setPersonalDebtModalOpen(true)}
                        onManage={() => setActiveTab('personalDebts')}
                      />
                    )}

                    {/* Tablet-Only Quick Analytics Strip */}
                    <div className="max-md:hidden lg:hidden grid grid-cols-2 gap-4">
                      <ExpenseOverviewCard expenses={scopedTransactions} />
                      <TopCategoriesCard
                        expenses={monthTransactions}
                        accountScope={viewScope}
                        customCategories={customCategories}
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
                          monthStartDay={monthStartDay}
                          customCategories={customCategories}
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
                          customCategories={customCategories}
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
                    monthStartDay={monthStartDay}
                    customCategories={customCategories}
                    businessBalance={businessBalance}
                    debtMetrics={debtMetrics}
                    showDebtCard={showBusinessArea}
                    onOpenDebts={() => setActiveTab('debts')}
                    showPersonalDebts={showPersonalDebts}
                    personalDebtMetrics={personalDebtMetrics}
                    onOpenAddPersonalDebt={() => setPersonalDebtModalOpen(true)}
                    onOpenPersonalDebts={() => setActiveTab('personalDebts')}
                    showSavingsGoals={optionalFeatures.savingsGoals}
                    savingsGoals={scopedSavingsGoals}
                    onOpenAddGoal={() =>
                      setSavingsGoalModalState({
                        mode: 'create',
                        accountScope:
                          viewScope === 'business' ? 'business' : 'personal',
                      })
                    }
                    onDepositGoal={(goal) =>
                      setSavingsGoalModalState({
                        mode: 'adjust',
                        goal,
                        action: 'deposit',
                      })
                    }
                    onWithdrawGoal={(goal) =>
                      setSavingsGoalModalState({
                        mode: 'adjust',
                        goal,
                        action: 'withdraw',
                      })
                    }
                    onDeleteGoal={handleDeleteSavingsGoal}
                    onExportPdf={() =>
                      handleExportMonthlyPdf(monthTransactions)
                    }
                    onSelectCategory={handleCategoryDrilldown}
                    onSelectPaymentMethod={handlePaymentMethodDrilldown}
                    onAdjustWalletBalances={handleAdjustWalletBalances}
                    onSeeAllCategories={navigateToAllCategories}
                  />
                )}

                {activeTab === 'categories' && (
                  <ExpenseLedger
                    expenses={monthTransactions}
                    accountScope={viewScope}
                    totalAllExpensesCount={scopedTransactions.length}
                    selectedMonth={`${viewScope}-${selectedMonth}`}
                    monthStartDay={monthStartDay}
                    customCategories={customCategories}
                    categoryFilter={categoryFilter}
                    onCategoryFilterChange={setCategoryFilter}
                    paymentFilter={paymentFilter}
                    onPaymentFilterChange={setPaymentFilter}
                    externalSearchQuery={globalSearch}
                    onAddNew={handleOpenChooser}
                    onEdit={handleOpenEdit}
                    onDelete={handleDeleteExpense}
                    onDeleteMany={handleDeleteExpensesBatch}
                    onExportPdf={(filtered) => handleExportMonthlyPdf(filtered)}
                    onSeedSamples={handleSeedSamples}
                  />
                )}

                {EDITION_FEATURES.businessLedger && activeTab === 'debts' && (
                  <DebtManagementView
                    scopeMode="business"
                    businessBalance={businessBalance}
                    debts={businessDebts}
                    settlements={businessDebtSettlements}
                    persons={businessPersons}
                    onBackHome={() => setActiveTab('home')}
                    onOpenAddPerson={() => setAddPersonOpen(true)}
                    onOpenTrade={openBusinessTradeModal}
                    onOpenSettle={(debt) => setSettlingDebt(debt)}
                    onOpenPersonPayment={(target) => setPersonPayTarget(target)}
                    onDeleteDebt={handleDeleteDebt}
                    onDeleteSettlement={handleDeleteSettlement}
                    onDeletePerson={handleDeletePerson}
                  />
                )}

                {showPersonalDebts && activeTab === 'personalDebts' && (
                  <DebtManagementView
                    scopeMode="personal"
                    businessBalance={metrics.availableBalance}
                    debts={personalDebtsList}
                    settlements={personalDebtSettlements}
                    persons={[]}
                    onBackHome={() => setActiveTab('home')}
                    onOpenAddPerson={() => {}}
                    onOpenAddPersonalDebt={() => setPersonalDebtModalOpen(true)}
                    onOpenTrade={() => {}}
                    onOpenSettle={(debt) => setSettlingDebt(debt)}
                    onDeleteDebt={handleDeleteDebt}
                    onDeleteSettlement={handleDeleteSettlement}
                    onDeletePerson={async () => {}}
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
                    onConnectCloud={(intent) => setCloudAuthIntent(intent)}
                    onExportBackup={handleExportBackup}
                    onRestoreBackup={handleRestoreBackup}
                    reminderConfig={reminderConfig}
                    onReminderChange={handleReminderChange}
                    monthStartDay={monthStartDay}
                    onMonthStartDayChange={handleMonthStartDayChange}
                    defaultWallet={defaultWallet}
                    onDefaultWalletChange={handleDefaultWalletChange}
                    optionalFeatures={optionalFeatures}
                    onOptionalFeaturesChange={handleOptionalFeaturesChange}
                    appLockConfig={appLockConfig}
                    biometricCapability={biometricCapability}
                    onSetupOrChangePin={handleSetupOrChangePin}
                    onDisableAppLock={handleDisableAppLock}
                    onToggleBiometric={handleToggleBiometric}
                    onAutoLockChange={handleAutoLockChange}
                    isAdmin={adminAuthorized}
                    hasAppUpdate={hasAppUpdate}
                    onOpenApplications={() => setApplicationsModalOpen(true)}
                    onOpenAdminPanel={() => setAdminModalOpen(true)}
                    onOpenUpdateModal={() => setUpdateModalOpen(true)}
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
          hasSettingsBadge={hasAppUpdate}
        />
      </div>

      {/* Frosted Backdrop Blur when Radial '+' Menu Is Open */}
      <div
        className={`fixed inset-0 z-30 transition-all duration-300 apple-ease ${
          chooserOpen
            ? 'opacity-100 bg-[#0F172A]/18 dark:bg-black/45 backdrop-blur-[6px] pointer-events-auto'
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
        defaultWallet={defaultWallet}
        editingExpense={editingExpense}
        customCategories={customCategories}
        onOpenCustomCategoryModal={(txType, scope) =>
          setCustomCategoryModalState({ open: true, type: txType, scope })
        }
        showRecurringOption={optionalFeatures.recurringTransactions}
        onSaveRecurringRule={handleAddRecurringRule}
        monthStartDay={monthStartDay}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveExpense}
      />

      <TransferModal
        isOpen={transferModalOpen}
        accountMode={accountMode}
        initialScope={viewScope}
        defaultWallet={defaultWallet}
        expenses={expenses}
        editingTransfer={editingTransfer}
        onClose={() => setTransferModalOpen(false)}
        onSubmit={handleSaveExpense}
      />

      {/* Custom Categories Manager Modal */}
      <CustomCategoryModal
        isOpen={customCategoryModalState.open}
        accountScope={customCategoryModalState.scope}
        initialType={customCategoryModalState.type}
        categories={customCategories}
        onClose={() =>
          setCustomCategoryModalState((s) => ({ ...s, open: false }))
        }
        onAdd={handleAddCustomCategory}
        onDelete={handleDeleteCustomCategory}
      />

      {/* Optional Recurring Rules Manager Modal */}
      {optionalFeatures.recurringTransactions && (
        <RecurringManagerModal
          isOpen={recurringManagerOpen}
          accountMode={accountMode}
          initialScope={viewScope === 'business' ? 'business' : 'personal'}
          defaultWallet={defaultWallet}
          rules={recurringRules}
          customCategories={customCategories}
          onClose={() => setRecurringManagerOpen(false)}
          onAddRule={handleAddRecurringRule}
          onUpdateRule={handleUpdateRecurringRule}
          onDeleteRule={handleDeleteRecurringRule}
        />
      )}

      {/* Optional Personal Lending & Borrowing Modal */}
      {optionalFeatures.personalDebts && (
        <PersonalDebtModal
          isOpen={personalDebtModalOpen}
          defaultWallet={defaultWallet}
          savingsGoals={personalSavingsGoals}
          onClose={() => setPersonalDebtModalOpen(false)}
          onSubmit={handleAddPersonalDebt}
        />
      )}

      {/* Optional Savings Goals Modal */}
      {optionalFeatures.savingsGoals && (
        <SavingsGoalModal
          state={savingsGoalModalState}
          defaultWallet={defaultWallet}
          onClose={() => setSavingsGoalModalState(null)}
          onCreateGoal={handleCreateSavingsGoal}
          onAdjustGoal={handleAdjustSavingsGoal}
        />
      )}

      {/* Business Modals (Full Edition Only) */}
      {EDITION_FEATURES.businessLedger && (
        <>
          <BusinessTradeModal
            isOpen={tradeModalOpen}
            mode={tradeModalMode}
            initialPersonName={tradeInitialPerson}
            defaultWallet={defaultWallet}
            persons={businessPersons}
            debts={businessDebts}
            onClose={() => setTradeModalOpen(false)}
            onSubmit={handleRecordBusinessTrade}
          />

          <AddPersonModal
            isOpen={addPersonOpen}
            onClose={() => setAddPersonOpen(false)}
            onSubmit={handleAddPerson}
          />

          <PersonPaymentModal
            target={personPayTarget}
            debts={businessDebts}
            defaultWallet={defaultWallet}
            onClose={() => setPersonPayTarget(null)}
            onConfirm={handleConfirmPersonPayment}
          />
        </>
      )}

      {/* Debt Settlement Modal (Business or Personal Lending) */}
      {(EDITION_FEATURES.businessLedger || optionalFeatures.personalDebts) && (
        <DebtSettlementModal
          debt={settlingDebt}
          defaultWallet={defaultWallet}
          savingsGoals={personalSavingsGoals}
          onClose={() => setSettlingDebt(null)}
          onConfirm={handleConfirmSettlement}
        />
      )}

      {/* Cloud Auth Popup Modal (Sign In / Log In from Data Storage & Backup) */}
      <CloudAuthModal
        mode={cloudAuthIntent}
        onClose={() => setCloudAuthIntent(null)}
        pendingVerificationUser={user && !user.emailVerified ? user : null}
        onAuthSuccess={() => {
          setStoredStorageMode('cloud');
          setStorageModeState('cloud');
          setConnectCloudOpen(false);
          setCloudAuthIntent(null);
          setVerificationTick((n) => n + 1);
        }}
        onSignOutPending={async () => {
          await signOutUser();
        }}
      />

      {/* Web-Only Applications & Softwares Downloader */}
      {isWebBrowserOnly() && (
        <ApplicationsModal
          isOpen={applicationsModalOpen}
          onClose={() => setApplicationsModalOpen(false)}
          releasesConfig={releasesConfig}
          onRefreshReleases={handleRefreshReleases}
        />
      )}

      {/* Admin Panel (Strictly Verified Admin Only) */}
      {adminAuthorized && (
        <AdminPanelModal
          isOpen={adminModalOpen}
          onClose={() => setAdminModalOpen(false)}
          user={user}
          releasesConfig={releasesConfig}
        />
      )}

      {/* Check for Updates Modal */}
      <UpdateModal
        isOpen={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        releasesConfig={releasesConfig}
        onReleasesUpdated={setReleasesConfig}
        onDismissNotification={handleDismissUpdateNotification}
      />

      {/* Broadcast App Update Toast Notification */}
      {showUpdateNotificationToast && remoteUpdate.slot && (
        <UpdateNotificationToast
          notificationId={releasesConfig.notification.id}
          title={
            releasesConfig.notification.title || t.about.updateAvailableTitle
          }
          message={
            releasesConfig.notification.message ||
            t.about.updateAvailableRemoteDesc(remoteUpdate.latestVersion)
          }
          version={
            releasesConfig.notification.targetVersion ||
            remoteUpdate.latestVersion
          }
          downloadUrl={remoteUpdate.slot.downloadUrl}
          onDismiss={handleDismissUpdateNotification}
        />
      )}

      {/* Floating Delete Undo Notification */}
      {undoState && (
        <UndoToast
          toastKey={undoState.key}
          message={undoState.message}
          durationMs={6000}
          onUndo={handleUndoDelete}
          onDismiss={() => setUndoState(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <I18nProvider>
          <WorkspaceApp />
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
