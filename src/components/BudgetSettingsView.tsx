import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Briefcase,
  Calendar,
  Check,
  ChevronRight,
  Cloud,
  Download,
  FileText,
  Fingerprint,
  Globe,
  Handshake,
  HardDrive,
  Info,
  KeyRound,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  Moon,
  PiggyBank,
  RefreshCw,
  Repeat,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Sun,
  Timer,
  Upload,
  User,
  Wallet,
} from 'lucide-react';
import { BUSINESS_DEFAULT_BUDGET } from '../config/businessLedger';
import {
  APP_VERSION,
  EDITION_FEATURES,
  getEditionLabel,
  IS_PERSONAL_EDITION,
} from '../config/edition';
import { useI18n } from '../i18n/translations';
import {
  DailyReminderConfig,
  OptionalFeaturesConfig,
  ReminderSyncResult,
} from '../services/preferencesService';
import {
  parseAndValidateBackupJson,
  ParsedBackupData,
} from '../services/localDriveService';
import {
  AppLockConfig,
  AutoLockSeconds,
  BiometricCapability,
} from '../services/securityService';
import { useTheme } from '../theme/theme';
import {
  AccountMode,
  BLUEPRINT_LIMITS,
  PaymentMethod,
  UserProfile,
} from '../types/expense';
import { formatNum } from '../utils/format';
import { glassBadgeStyle } from '../utils/glassBadge';
import { isWebBrowserOnly } from '../platform/capacitor';
import { AboutModal } from './AboutModal';
import { CloudAuthIntent } from './CloudAuthModal';
import { LanguageSwitch } from './LanguageSwitch';
import { PinModalMode, PinSetupModal } from './PinSetupModal';
import { TermsModal } from './TermsModal';

interface BudgetSettingsViewProps {
  profile: UserProfile;
  userEmail: string | null;
  storageMode: 'cloud' | 'local';
  accountMode: AccountMode;
  onModeChange: (mode: AccountMode) => void;
  onSave: (
    monthlyBudget: number,
    businessBudget: number,
    displayName: string
  ) => Promise<void>;
  onSignOut: () => Promise<void>;
  onConnectCloud: (intent: CloudAuthIntent) => void;
  onExportBackup: () => Promise<string | null>;
  onRestoreBackup: (backup: ParsedBackupData) => Promise<{ addedCount: number }>;
  reminderConfig: DailyReminderConfig;
  onReminderChange: (next: DailyReminderConfig) => Promise<ReminderSyncResult>;
  monthStartDay: number;
  onMonthStartDayChange: (day: number) => void;
  defaultWallet: PaymentMethod;
  onDefaultWalletChange: (wallet: PaymentMethod) => void;
  optionalFeatures: OptionalFeaturesConfig;
  onOptionalFeaturesChange: (next: OptionalFeaturesConfig) => void;
  appLockConfig: AppLockConfig;
  biometricCapability: BiometricCapability;
  onSetupOrChangePin: (pin: string) => Promise<void>;
  onDisableAppLock: () => Promise<void>;
  onToggleBiometric: (
    enable: boolean
  ) => Promise<{ ok: boolean; errorCode?: 'unavailable' | 'failed' }>;
  onAutoLockChange: (seconds: AutoLockSeconds) => void;
  isAdmin?: boolean;
  hasAppUpdate?: boolean;
  onOpenApplications?: () => void;
  onOpenAdminPanel?: () => void;
  onOpenUpdateModal?: () => void;
}

const MONTH_START_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);
const WALLET_OPTIONS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'card', 'bank'];

function AppleToggleSwitch({
  checked,
  label,
  disabled = false,
  onToggle,
}: {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/40 ${
        checked ? 'bg-[#34C759]' : 'bg-[#E5E5EA] dark:bg-[#39393D]'
      }`}
    >
      <span
        className={`inline-block h-[20px] w-[20px] transform rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-200 ${
          checked ? 'translate-x-[20px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="px-4 mb-2 text-[13px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
      {children}
    </h2>
  );
}

export function BudgetSettingsView({
  profile,
  userEmail,
  storageMode,
  accountMode,
  onModeChange,
  onSave,
  onSignOut,
  onConnectCloud,
  onExportBackup,
  onRestoreBackup,
  reminderConfig,
  onReminderChange,
  monthStartDay,
  onMonthStartDayChange,
  defaultWallet,
  onDefaultWalletChange,
  optionalFeatures,
  onOptionalFeaturesChange,
  appLockConfig,
  biometricCapability,
  onSetupOrChangePin,
  onDisableAppLock,
  onToggleBiometric,
  onAutoLockChange,
  isAdmin = false,
  hasAppUpdate = false,
  onOpenApplications,
  onOpenAdminPanel,
  onOpenUpdateModal,
}: BudgetSettingsViewProps) {
  const { lang, t } = useI18n();
  const { theme, setTheme, heroMetric, setHeroMetric } = useTheme();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [personalBudget, setPersonalBudget] = useState(
    String(profile.monthlyBudget)
  );
  const [businessBudget, setBusinessBudget] = useState(
    String(profile.businessBudget ?? BUSINESS_DEFAULT_BUDGET)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [prefSavedNotice, setPrefSavedNotice] = useState(false);
  const [reminderPermWarning, setReminderPermWarning] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<PinModalMode | null>(null);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricError, setBiometricError] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<ParsedBackupData | null>(
    null
  );
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setPersonalBudget(String(profile.monthlyBudget));
    setBusinessBudget(String(profile.businessBudget ?? BUSINESS_DEFAULT_BUDGET));
  }, [profile.displayName, profile.monthlyBudget, profile.businessBudget]);

  const effectiveMode: AccountMode = IS_PERSONAL_EDITION ? 'personal' : accountMode;
  const isBoth = effectiveMode === 'both';
  const isPersonalOn = effectiveMode === 'both' || effectiveMode === 'personal';
  const isBusinessOn = effectiveMode === 'both' || effectiveMode === 'business';

  const flashPrefSaved = () => {
    setPrefSavedNotice(true);
    window.setTimeout(() => setPrefSavedNotice(false), 2000);
  };

  const handleToggleBoth = () => {
    onModeChange(isBoth ? 'personal' : 'both');
  };

  const handleTogglePersonal = () => {
    if (accountMode === 'both') {
      onModeChange('business');
    } else if (accountMode === 'business') {
      onModeChange('both');
    } else {
      onModeChange('business');
    }
  };

  const handleToggleBusiness = () => {
    if (accountMode === 'both') {
      onModeChange('personal');
    } else if (accountMode === 'personal') {
      onModeChange('both');
    } else {
      onModeChange('personal');
    }
  };

  const handleSelectHeroMetric = (next: 'balance' | 'budget') => {
    setHeroMetric(next);
    flashPrefSaved();
  };

  const handleReminderToggle = async () => {
    setReminderPermWarning(false);
    const res = await onReminderChange({
      ...reminderConfig,
      enabled: !reminderConfig.enabled,
    });
    if (res.permissionDenied) {
      setReminderPermWarning(true);
    }
  };

  const handleReminderTimeChange = async (nextTime: string) => {
    if (!/^\d{2}:\d{2}$/.test(nextTime)) return;
    setReminderPermWarning(false);
    const res = await onReminderChange({
      ...reminderConfig,
      time: nextTime,
    });
    if (res.permissionDenied) {
      setReminderPermWarning(true);
    }
  };

  const handleBiometricSwitch = async () => {
    if (biometricBusy) return;
    setBiometricError(null);
    setBiometricBusy(true);
    try {
      const res = await onToggleBiometric(!appLockConfig.biometricEnabled);
      if (!res.ok) {
        setBiometricError(
          res.errorCode === 'unavailable'
            ? t.settings.biometricUnavailable
            : t.settings.biometricFailed
        );
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleSelectBackupFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupNotice(null);
    setBackupError(null);
    setPendingBackup(null);

    try {
      const text = await file.text();
      const parsed = parseAndValidateBackupJson(text);
      setPendingBackup(parsed);
    } catch {
      setBackupError(t.settings.restoreInvalidErr);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup || restoring) return;
    setRestoring(true);
    setBackupError(null);
    setBackupNotice(null);
    try {
      const res = await onRestoreBackup(pendingBackup);
      setPendingBackup(null);
      setBackupNotice(
        res.addedCount > 0
          ? t.settings.restoreSuccess(formatNum(res.addedCount, lang))
          : t.settings.restoreNoneAdded
      );
      window.setTimeout(() => setBackupNotice(null), 5000);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : t.settings.errSave);
    } finally {
      setRestoring(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const parsedPersonal = Number(personalBudget);
    const parsedBusiness = Number(businessBudget);
    const trimmedName = displayName.trim();

    if (!trimmedName) {
      setError(t.settings.errName);
      return;
    }
    if (
      !Number.isFinite(parsedPersonal) ||
      parsedPersonal < 0 ||
      parsedPersonal > BLUEPRINT_LIMITS.MAX_AMOUNT ||
      !Number.isFinite(parsedBusiness) ||
      parsedBusiness < 0 ||
      parsedBusiness > BLUEPRINT_LIMITS.MAX_AMOUNT
    ) {
      setError(t.settings.errBudget);
      return;
    }

    setSaving(true);
    try {
      await onSave(parsedPersonal, parsedBusiness, trimmedName);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.settings.errSave);
    } finally {
      setSaving(false);
    }
  };

  const BiometricIcon =
    biometricCapability.kind === 'face' ? ScanFace : Fingerprint;

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-4">
      {/* 1. Appearance & Home Display (Apple Inset Grouped Card) */}
      <section>
        <div className="flex items-center justify-between px-4 mb-2">
          <h2 className="text-[13px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
            {t.settings.appearanceSectionTitle}
          </h2>
          {prefSavedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A] dark:text-[#30D158]">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.settings.preferencesSaved}</span>
            </span>
          )}
        </div>

        <div className="liquid-card rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
          {/* Theme Switch (Light / Dark) */}
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={
                  theme === 'dark'
                    ? glassBadgeStyle('#4F46E5', '#E0E7FF')
                    : glassBadgeStyle('#EA580C', '#FEF3C7')
                }
                aria-hidden="true"
              >
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4" strokeWidth={1.9} />
                ) : (
                  <Sun className="w-4 h-4" strokeWidth={1.9} />
                )}
              </div>
              <span className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.settings.themeLabel}
              </span>
            </div>

            <div
              role="group"
              aria-label={t.settings.themeLabel}
              className="inline-flex items-center p-0.5 liquid-subcard rounded-lg shrink-0"
            >
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[6px] transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white text-[#1D1D1F] shadow-xs'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.settings.themeLight}</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[6px] transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#2C313F] text-white shadow-xs'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.settings.themeDark}</span>
              </button>
            </div>
          </div>

          {/* Home Hero Card Display Selector (Balance vs Remaining Budget) */}
          <div className="px-4 py-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                  style={glassBadgeStyle('#007AFF', '#DBEAFE')}
                  aria-hidden="true"
                >
                  <LayoutGrid className="w-4 h-4" strokeWidth={1.9} />
                </div>
                <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  {t.settings.heroDisplayLabel}
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label={t.settings.heroDisplayLabel}
              className="grid grid-cols-2 p-0.5 liquid-subcard rounded-xl"
            >
              <button
                type="button"
                onClick={() => handleSelectHeroMetric('balance')}
                className={`py-1.5 px-2.5 text-xs font-medium rounded-[9px] transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  heroMetric === 'balance'
                    ? 'bg-white dark:bg-[#2C313F] text-[#1D1D1F] dark:text-white shadow-xs'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {t.settings.heroDisplayBalance}
              </button>
              <button
                type="button"
                onClick={() => handleSelectHeroMetric('budget')}
                className={`py-1.5 px-2.5 text-xs font-medium rounded-[9px] transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  heroMetric === 'budget'
                    ? 'bg-white dark:bg-[#2C313F] text-[#1D1D1F] dark:text-white shadow-xs'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {t.settings.heroDisplayBudget}
              </button>
            </div>
          </div>

          {/* Language Switch */}
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#5856D6', '#E0E7FF')}
                aria-hidden="true"
              >
                <Globe className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <span className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.settings.languageSectionTitle}
              </span>
            </div>
            <LanguageSwitch compact />
          </div>
        </div>
      </section>

      {/* 2. Preferences (Reminder, Month Start Date, Default Wallet) */}
      <section>
        <SectionLabel>{t.settings.preferencesSectionTitle}</SectionLabel>
        <div className="liquid-card rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
          {/* Daily Reminder */}
          <div className="px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                  style={glassBadgeStyle('#EF4444', '#FEE2E2')}
                  aria-hidden="true"
                >
                  <Bell className="w-4 h-4" strokeWidth={1.9} />
                </div>
                <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  {t.settings.reminderLabel}
                </p>
              </div>
              <AppleToggleSwitch
                checked={reminderConfig.enabled}
                label={t.settings.reminderLabel}
                onToggle={() => void handleReminderToggle()}
              />
            </div>

            {reminderConfig.enabled && (
              <div className="flex items-center justify-between gap-3 pl-11">
                <label
                  htmlFor="reminder-time"
                  className="text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]"
                >
                  {t.settings.reminderTimeLabel}
                </label>
                <input
                  id="reminder-time"
                  type="time"
                  value={reminderConfig.time}
                  onChange={(e) => void handleReminderTimeChange(e.target.value)}
                  className="px-2.5 py-1 font-num text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-lg focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
                />
              </div>
            )}

            {reminderPermWarning && (
              <p className="pl-11 text-xs font-medium text-[#D97706] dark:text-[#FF9F0A]">
                {t.settings.reminderPermDenied}
              </p>
            )}
          </div>

          {/* Month Start Date */}
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#D97706', '#FEF3C7')}
                aria-hidden="true"
              >
                <Calendar className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <label
                htmlFor="month-start-day"
                className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate"
              >
                {t.settings.monthStartDayLabel}
              </label>
            </div>
            <select
              id="month-start-day"
              value={monthStartDay}
              onChange={(e) => {
                onMonthStartDayChange(Number(e.target.value));
                flashPrefSaved();
              }}
              className="max-w-[165px] px-2.5 py-1 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-lg focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF] cursor-pointer"
            >
              {MONTH_START_DAYS.map((d) => (
                <option key={d} value={d}>
                  {t.settings.monthStartDayOption(formatNum(d, lang))}
                </option>
              ))}
            </select>
          </div>

          {/* Default Wallet */}
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#16A34A', '#DCFCE7')}
                aria-hidden="true"
              >
                <Wallet className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <label
                htmlFor="default-wallet-select"
                className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate"
              >
                {t.settings.defaultWalletLabel}
              </label>
            </div>
            <select
              id="default-wallet-select"
              value={defaultWallet}
              onChange={(e) => {
                onDefaultWalletChange(e.target.value as PaymentMethod);
                flashPrefSaved();
              }}
              className="max-w-[165px] px-2.5 py-1 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-lg focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF] cursor-pointer"
            >
              {WALLET_OPTIONS.map((pm) => (
                <option key={pm} value={pm}>
                  {t.paymentMethods[pm]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 2B. Optional Features (Recurring #1, Personal Debts #3, Savings Goals #7 — Default OFF) */}
      <section>
        <SectionLabel>{t.settings.optionalFeaturesSectionTitle}</SectionLabel>

        <div className="liquid-card rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
          {/* #1 Recurring Transactions */}
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#007AFF', '#DBEAFE')}
                aria-hidden="true"
              >
                <Repeat className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.settings.featureRecurringLabel}
              </p>
            </div>
            <AppleToggleSwitch
              checked={optionalFeatures.recurringTransactions}
              label={t.settings.featureRecurringLabel}
              onToggle={() => {
                onOptionalFeaturesChange({
                  ...optionalFeatures,
                  recurringTransactions: !optionalFeatures.recurringTransactions,
                });
                flashPrefSaved();
              }}
            />
          </div>

          {/* #3 Personal Lending & Borrowing */}
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#D97706', '#FEF3C7')}
                aria-hidden="true"
              >
                <Handshake className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.settings.featurePersonalDebtsLabel}
              </p>
            </div>
            <AppleToggleSwitch
              checked={optionalFeatures.personalDebts}
              label={t.settings.featurePersonalDebtsLabel}
              onToggle={() => {
                onOptionalFeaturesChange({
                  ...optionalFeatures,
                  personalDebts: !optionalFeatures.personalDebts,
                });
                flashPrefSaved();
              }}
            />
          </div>

          {/* #7 Savings Goals */}
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#10B981', '#D1FAE5')}
                aria-hidden="true"
              >
                <PiggyBank className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.settings.featureSavingsGoalsLabel}
              </p>
            </div>
            <AppleToggleSwitch
              checked={optionalFeatures.savingsGoals}
              label={t.settings.featureSavingsGoalsLabel}
              onToggle={() => {
                onOptionalFeaturesChange({
                  ...optionalFeatures,
                  savingsGoals: !optionalFeatures.savingsGoals,
                });
                flashPrefSaved();
              }}
            />
          </div>
        </div>
      </section>

      {/* 3. Security & App Lock */}
      <section>
        <SectionLabel>{t.settings.securitySectionTitle}</SectionLabel>
        <div className="liquid-card rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
          {/* App Lock (PIN) Switch */}
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#5856D6', '#E0E7FF')}
                aria-hidden="true"
              >
                <Lock className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.settings.appLockLabel}
              </p>
            </div>
            <AppleToggleSwitch
              checked={appLockConfig.enabled}
              label={t.settings.appLockLabel}
              onToggle={() => {
                setBiometricError(null);
                setPinModalMode(appLockConfig.enabled ? 'disable' : 'setup');
              }}
            />
          </div>

          {appLockConfig.enabled && (
            <>
              {/* Change PIN */}
              <button
                type="button"
                onClick={() => {
                  setBiometricError(null);
                  setPinModalMode('change');
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                    style={glassBadgeStyle('#475569', '#E2E8F0')}
                    aria-hidden="true"
                  >
                    <KeyRound className="w-4 h-4" strokeWidth={1.9} />
                  </div>
                  <span className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {t.settings.changePinBtn}
                  </span>
                </div>
                <ChevronRight
                  className="w-4 h-4 text-[#8E8E93] shrink-0"
                  aria-hidden="true"
                />
              </button>

              {/* Fingerprint / Face Unlock */}
              <div className="px-4 py-3 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                      style={glassBadgeStyle('#007AFF', '#DBEAFE')}
                      aria-hidden="true"
                    >
                      <BiometricIcon className="w-4 h-4" strokeWidth={1.9} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {t.settings.biometricLabel}
                      </p>
                      {!biometricCapability.available && (
                        <p className="text-xs text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                          {t.settings.biometricUnavailable}
                        </p>
                      )}
                    </div>
                  </div>
                  <AppleToggleSwitch
                    checked={appLockConfig.biometricEnabled}
                    label={t.settings.biometricLabel}
                    disabled={biometricBusy}
                    onToggle={() => void handleBiometricSwitch()}
                  />
                </div>
                {biometricError && (
                  <p className="pl-11 text-xs font-medium text-[#EF4444] dark:text-[#FF6961]">
                    {biometricError}
                  </p>
                )}
              </div>

              {/* Auto-Lock Timer */}
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                    style={glassBadgeStyle('#64748B', '#E2E8F0')}
                    aria-hidden="true"
                  >
                    <Timer className="w-4 h-4" strokeWidth={1.9} />
                  </div>
                  <label
                    htmlFor="auto-lock-select"
                    className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate"
                  >
                    {t.settings.autoLockLabel}
                  </label>
                </div>
                <select
                  id="auto-lock-select"
                  value={appLockConfig.autoLockSeconds}
                  onChange={(e) => {
                    onAutoLockChange(Number(e.target.value) as AutoLockSeconds);
                    flashPrefSaved();
                  }}
                  className="max-w-[165px] px-2.5 py-1 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-lg focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF] cursor-pointer"
                >
                  <option value={15}>{t.settings.autoLock15s}</option>
                  <option value={30}>{t.settings.autoLock30s}</option>
                  <option value={60}>{t.settings.autoLock1m}</option>
                  <option value={120}>{t.settings.autoLock2m}</option>
                  <option value={300}>{t.settings.autoLock5m}</option>
                  <option value={0}>{t.settings.autoLockCloseOnly}</option>
                </select>
              </div>
            </>
          )}
        </div>
      </section>

      {/* 4. Profile & Monthly Budgets */}
      <section>
        <SectionLabel>{t.settings.title}</SectionLabel>
        <form
          onSubmit={handleSubmit}
          className="liquid-card rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden"
        >
          {/* Display Name */}
          <div className="px-4 py-3 space-y-1.5">
            <label
              htmlFor="profile-name"
              className="block text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]"
            >
              {t.settings.nameLabel}
            </label>
            <input
              id="profile-name"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX_LEN}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:bg-white dark:focus:bg-[#252A38] focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
            />
          </div>

          {/* Personal Budget */}
          {isPersonalOn && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="personal-budget"
                  className="text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]"
                >
                  {t.settings.personalBudgetLabel}
                </label>
                <span className="text-[11px] text-[#8E8E93] truncate">
                  {t.scope.personal}
                </span>
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-num text-sm font-semibold text-[#8E8E93]">
                  ৳
                </span>
                <input
                  id="personal-budget"
                  type="number"
                  min="0"
                  max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                  step="100"
                  required
                  value={personalBudget}
                  onChange={(e) => setPersonalBudget(e.target.value)}
                  className="w-full pl-8 pr-4 py-2 font-num text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:bg-white dark:focus:bg-[#252A38] focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
                />
              </div>
            </div>
          )}

          {/* Business Budget */}
          {isBusinessOn && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="business-budget"
                  className="text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]"
                >
                  {t.settings.businessBudgetLabel}
                </label>
                <span className="text-[11px] text-[#8E8E93] truncate">
                  {t.scope.business}
                </span>
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-num text-sm font-semibold text-[#8E8E93]">
                  ৳
                </span>
                <input
                  id="business-budget"
                  type="number"
                  min="0"
                  max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                  step="100"
                  required
                  value={businessBudget}
                  onChange={(e) => setBusinessBudget(e.target.value)}
                  className="w-full pl-8 pr-4 py-2 font-num text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:bg-white dark:focus:bg-[#252A38] focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="px-4 py-2.5 bg-[#FEF2F2] dark:bg-[#FF453A]/10">
              <p className="text-xs font-medium text-[#EF4444] dark:text-[#FF6961]">
                {error}
              </p>
            </div>
          )}

          {/* Save Footer Row */}
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-white/45 dark:bg-white/[0.03]">
            <div className="min-w-0 text-xs text-[#6E6E73] dark:text-[#8E8E93] truncate">
              {savedNotice && (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#16A34A] dark:text-[#30D158]">
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>{t.settings.savedNotice}</span>
                </span>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#3395FF] disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saving ? t.settings.saving : t.settings.saveBtn}
            </button>
          </div>
        </form>
      </section>

      {/* 5. Account Mode (Full Edition Only) */}
      {!IS_PERSONAL_EDITION && (
        <section>
          <SectionLabel>{t.settings.modeSectionTitle}</SectionLabel>
          <div className="liquid-card rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
            {/* Both */}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                  style={glassBadgeStyle('#007AFF', '#DBEAFE')}
                  aria-hidden="true"
                >
                  <Layers className="w-4 h-4" strokeWidth={1.9} />
                </div>
                <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  {t.settings.modeBoth}
                </p>
              </div>
              <AppleToggleSwitch
                checked={isBoth}
                label={t.settings.modeBoth}
                onToggle={handleToggleBoth}
              />
            </div>

            {/* Personal */}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                  style={glassBadgeStyle('#16A34A', '#DCFCE7')}
                  aria-hidden="true"
                >
                  <User className="w-4 h-4" strokeWidth={1.9} />
                </div>
                <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  {t.settings.modePersonal}
                </p>
              </div>
              <AppleToggleSwitch
                checked={isPersonalOn}
                label={t.settings.modePersonal}
                onToggle={handleTogglePersonal}
              />
            </div>

            {/* Business */}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                  style={glassBadgeStyle('#D97706', '#FEF3C7')}
                  aria-hidden="true"
                >
                  <Briefcase className="w-4 h-4" strokeWidth={1.9} />
                </div>
                <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  {t.settings.modeBusiness}
                </p>
              </div>
              <AppleToggleSwitch
                checked={isBusinessOn}
                label={t.settings.modeBusiness}
                onToggle={handleToggleBusiness}
              />
            </div>
          </div>
        </section>
      )}

      {/* 6. Data Storage & Backup */}
      <section>
        <SectionLabel>{t.settings.storageSectionTitle}</SectionLabel>
        <div className="space-y-2.5">
          {/* Shape 1: Storage Status & Sign In / Log In Pill Bar */}
          <div className="liquid-card rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                    style={
                      storageMode === 'cloud'
                        ? glassBadgeStyle('#007AFF', '#DBEAFE')
                        : glassBadgeStyle('#475569', '#E2E8F0')
                    }
                    aria-hidden="true"
                  >
                    {storageMode === 'cloud' ? (
                      <Cloud className="w-4 h-4" strokeWidth={1.9} />
                    ) : (
                      <HardDrive className="w-4 h-4" strokeWidth={1.9} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      title={
                        storageMode === 'cloud'
                          ? userEmail ?? 'Google'
                          : t.settings.localUserLabel
                      }
                      className="text-[13px] sm:text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate"
                    >
                      {storageMode === 'cloud'
                        ? userEmail ?? 'Google'
                        : t.settings.localUserLabel}
                    </p>
                    <p className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] mt-0.5 truncate">
                      {getEditionLabel(lang)}
                    </p>
                  </div>
                </div>

                <span
                  className="relative flex h-2.5 w-2.5 shrink-0 mr-1"
                  title={t.settings.activeStatus}
                  aria-label={t.settings.activeStatus}
                >
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-70" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.55)]" />
                </span>
              </div>

              {backupNotice && (
                <p className="text-xs font-medium text-[#16A34A] dark:text-[#30D158] pt-0.5">
                  {backupNotice}
                </p>
              )}
              {backupError && (
                <p className="text-xs font-medium text-[#EF4444] dark:text-[#FF6961] pt-0.5">
                  {backupError}
                </p>
              )}
            </div>

            {storageMode === 'local' && (
              <div className="px-4 py-2.5">
                <div className="p-1 liquid-subcard rounded-full grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => onConnectCloud('signup')}
                    className="w-full py-1.5 px-3 text-xs font-semibold text-[#0071E3] dark:text-[#60A5FA] bg-white/85 dark:bg-white/[0.1] hover:bg-white dark:hover:bg-white/[0.16] rounded-full shadow-2xs transition-all cursor-pointer text-center whitespace-nowrap"
                  >
                    {t.settings.signInBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onConnectCloud('login')}
                    className="w-full py-1.5 px-3 text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#2593FF] rounded-full shadow-[0_3px_10px_rgba(0,122,255,0.28)] transition-all cursor-pointer text-center whitespace-nowrap"
                  >
                    {t.settings.logInBtn}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Shape 2: Backup & Restore Card Below */}
          <div className="liquid-card rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
            {/* Export Backup */}
            <button
              type="button"
              disabled={exporting || restoring}
              onClick={async () => {
                setExporting(true);
                setBackupNotice(null);
                setBackupError(null);
                try {
                  const msg = await onExportBackup();
                  if (msg) {
                    setBackupNotice(msg);
                    window.setTimeout(() => setBackupNotice(null), 4000);
                  }
                } finally {
                  setExporting(false);
                }
              }}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.02] dark:hover:bg-white/[0.03] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-[10px] bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center shrink-0">
                  <Download
                    className="w-4 h-4 text-[#475569] dark:text-[#98989D]"
                    aria-hidden="true"
                  />
                </div>
                <span className="truncate">{t.settings.exportBackupBtn}</span>
              </div>
              <ChevronRight
                className="w-4 h-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
                aria-hidden="true"
              />
            </button>

            {/* Restore Backup */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleSelectBackupFile(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={exporting || restoring}
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.02] dark:hover:bg-white/[0.03] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-[10px] bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center shrink-0">
                    <Upload
                      className="w-4 h-4 text-[#475569] dark:text-[#98989D]"
                      aria-hidden="true"
                    />
                  </div>
                  <span className="truncate">{t.settings.restoreBackupBtn}</span>
                </div>
                <ChevronRight
                  className="w-4 h-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
                  aria-hidden="true"
                />
              </button>

              {pendingBackup && (
                <div className="mx-4 mb-3 p-3 rounded-xl liquid-subcard space-y-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {t.settings.restorePreviewTitle}
                    </p>
                    <p className="text-xs text-[#6E6E73] dark:text-[#8E8E93] mt-0.5 font-num">
                      {t.settings.restorePreviewCounts(
                        formatNum(pendingBackup.expenses.length, lang),
                        formatNum(
                          EDITION_FEATURES.businessLedger
                            ? pendingBackup.debts.length
                            : pendingBackup.debts.filter((d) => d.accountScope === 'personal').length,
                          lang
                        ),
                        formatNum(
                          EDITION_FEATURES.businessLedger
                            ? pendingBackup.businessPersons.length
                            : 0,
                          lang
                        )
                      )}
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => setPendingBackup(null)}
                      className="px-3 py-1 text-xs font-medium text-[#1D1D1F] dark:text-[#E5E5EA] bg-black/[0.06] dark:bg-white/[0.08] rounded-lg cursor-pointer"
                    >
                      {t.ledger.cancel}
                    </button>
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => void handleConfirmRestore()}
                      className="px-3 py-1 text-xs font-semibold text-white bg-[#0071E3] dark:bg-[#0A84FF] disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      {restoring
                        ? t.settings.restoringBtn
                        : t.settings.restoreConfirmBtn}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {storageMode === 'cloud' && (
              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm font-medium text-[#EF4444] dark:text-[#FF453A] hover:bg-[#FEF2F2]/60 dark:hover:bg-[#FF453A]/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.header.signOut}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 7. App & More */}
      <section>
        <SectionLabel>{t.about.sectionTitle}</SectionLabel>
        <div className="liquid-card rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
          {/* About App */}
          <button
            type="button"
            onClick={() => setAboutModalOpen(true)}
            className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#0891B2', '#CFFAFE')}
                aria-hidden="true"
              >
                <Info className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <span className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.about.rowLabel}
              </span>
            </div>
            <ChevronRight
              className="w-4 h-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
              aria-hidden="true"
            />
          </button>

          {/* Terms & Conditions */}
          <button
            type="button"
            onClick={() => setTermsModalOpen(true)}
            className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#4F46E5', '#E0E7FF')}
                aria-hidden="true"
              >
                <FileText className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <span className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.about.termsRowLabel}
              </span>
            </div>
            <ChevronRight
              className="w-4 h-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
              aria-hidden="true"
            />
          </button>

          {/* Applications & Softwares (Strictly Web Browser Only) */}
          {isWebBrowserOnly() && onOpenApplications && (
            <button
              type="button"
              onClick={onOpenApplications}
              className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                  style={glassBadgeStyle('#0071E3', '#DBEAFE')}
                  aria-hidden="true"
                >
                  <Smartphone className="w-4 h-4" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {t.settings.appsSectionRowLabel}
                  </p>
                  <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate">
                    {t.settings.appsSectionRowSubtitle}
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-4 h-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
                aria-hidden="true"
              />
            </button>
          )}

          {/* Check for Updates */}
          <button
            type="button"
            onClick={() => onOpenUpdateModal?.()}
            className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#059669', '#D1FAE5')}
                aria-hidden="true"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <span className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.about.updateRowLabel}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {hasAppUpdate && (
                <span className="px-2 py-0.5 rounded-full bg-[#FF3B30] text-white text-[10px] font-bold tracking-wide">
                  {t.about.updateNewBadge}
                </span>
              )}
              <span className="font-num text-xs font-medium text-[#8E8E93] dark:text-[#98989D]">
                {APP_VERSION}
              </span>
              <ChevronRight
                className="w-4 h-4 text-[#8E8E93] dark:text-[#98989D]"
                aria-hidden="true"
              />
            </div>
          </button>
        </div>
      </section>

      {/* 8. Admin Panel (Strictly Verified Admin Only) */}
      {isAdmin && onOpenAdminPanel && (
        <section>
          <SectionLabel>{t.settings.adminSectionTitle}</SectionLabel>
          <div className="liquid-card rounded-[20px] overflow-hidden">
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded-[10px] liquid-icon-badge flex items-center justify-center shrink-0"
                  style={glassBadgeStyle('#4F46E5', '#E0E7FF')}
                  aria-hidden="true"
                >
                  <ShieldCheck className="w-4 h-4" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {t.settings.adminRowLabel}
                  </p>
                  <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate">
                    {t.settings.adminRowSubtitle}
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-4 h-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>
      )}

      <PinSetupModal
        mode={pinModalMode}
        onClose={() => setPinModalMode(null)}
        onSaveNewPin={onSetupOrChangePin}
        onConfirmDisable={onDisableAppLock}
      />

      <AboutModal
        isOpen={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
      />

      <TermsModal
        isOpen={termsModalOpen}
        onClose={() => setTermsModalOpen(false)}
      />
    </div>
  );
}

