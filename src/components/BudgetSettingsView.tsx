import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Check,
  Cloud,
  Download,
  HardDrive,
  Layers,
  LogIn,
  LogOut,
  User,
} from 'lucide-react';
import { BUSINESS_DEFAULT_BUDGET } from '../config/businessLedger';
import { getEditionLabel, IS_PERSONAL_EDITION } from '../config/edition';
import { useI18n } from '../i18n/translations';
import { AccountMode, BLUEPRINT_LIMITS, UserProfile } from '../types/expense';
import { formatTaka } from '../utils/format';
import { LanguageSwitch } from './LanguageSwitch';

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
  onConnectCloud: () => void;
  onExportBackup: () => Promise<string | null>;
}

const BUDGET_PRESETS = [15000, 25000, 50000, 100000];

function ToggleSwitch({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 ${
        checked ? 'bg-[#16A34A]' : 'bg-[#CBD5E1]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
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
}: BudgetSettingsViewProps) {
  const { lang, t } = useI18n();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [personalBudget, setPersonalBudget] = useState(
    String(profile.monthlyBudget)
  );
  const [businessBudget, setBusinessBudget] = useState(
    String(profile.businessBudget ?? BUSINESS_DEFAULT_BUDGET)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setPersonalBudget(String(profile.monthlyBudget));
    setBusinessBudget(String(profile.businessBudget ?? BUSINESS_DEFAULT_BUDGET));
  }, [profile.displayName, profile.monthlyBudget, profile.businessBudget]);

  const effectiveMode: AccountMode = IS_PERSONAL_EDITION ? 'personal' : accountMode;
  const isBoth = effectiveMode === 'both';
  const isPersonalOn = effectiveMode === 'both' || effectiveMode === 'personal';
  const isBusinessOn = effectiveMode === 'both' || effectiveMode === 'business';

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
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.settings.errSave);
    } finally {
      setSaving(false);
    }
  };

  const budgetSubtitle =
    effectiveMode === 'personal'
      ? t.settings.subtitleSinglePersonal
      : effectiveMode === 'business'
        ? t.settings.subtitleSingleBusiness
        : t.settings.subtitle;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-5 space-y-5">
        {/* Mode Section (Both / Personal / Business) — Full Edition Only */}
        {!IS_PERSONAL_EDITION && (
          <div className="bg-white border border-black/[0.04] rounded-[24px] p-5 sm:p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-4">
            <div className="border-b border-black/[0.05] pb-3.5">
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                {t.settings.modeSectionTitle}
              </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              {t.settings.modeSectionDesc}
            </p>
          </div>

          <div className="divide-y divide-black/[0.05]">
            {/* Both Toggle */}
            <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {t.settings.modeBoth}
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {t.settings.modeBothDesc}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={isBoth}
                label={t.settings.modeBoth}
                onToggle={handleToggleBoth}
              />
            </div>

            {/* Personal Toggle */}
            <div className="flex items-center justify-between gap-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {t.settings.modePersonal}
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {t.settings.modePersonalDesc}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={isPersonalOn}
                label={t.settings.modePersonal}
                onToggle={handleTogglePersonal}
              />
            </div>

            {/* Business Toggle */}
            <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                  <Briefcase className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {t.settings.modeBusiness}
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {t.settings.modeBusinessDesc}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={isBusinessOn}
                label={t.settings.modeBusiness}
                onToggle={handleToggleBusiness}
              />
            </div>
          </div>
        </div>
        )}

        {/* Language Switch Card */}
        <div className="bg-white border border-black/[0.04] rounded-[24px] p-5 sm:p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-start xl:items-center justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              {t.settings.languageSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              {t.settings.languageSectionDesc}
            </p>
          </div>
          <LanguageSwitch />
        </div>

        {/* Account & Storage Card */}
        <div className="bg-white border border-black/[0.04] rounded-[24px] p-5 sm:p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                  storageMode === 'cloud'
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {storageMode === 'cloud' ? (
                  <Cloud className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <HardDrive className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  {t.settings.storageSectionTitle}
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5 truncate">
                  {storageMode === 'cloud'
                    ? `${t.settings.connectedEmail}: ${userEmail ?? 'Google'}`
                    : t.settings.localUserLabel}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-medium text-[#94A3B8] shrink-0">
              {getEditionLabel(lang)}
            </span>
          </div>

          <p className="text-xs text-[#64748B] leading-relaxed">
            {storageMode === 'cloud'
              ? t.settings.storageCloudDesc
              : t.settings.storageLocalDesc}
          </p>

          {backupNotice && (
            <p className="text-xs text-[#16A34A] bg-[#F0FDF4] border border-[#16A34A]/20 rounded-xl px-3 py-2">
              {backupNotice}
            </p>
          )}

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 pt-1">
            {storageMode === 'local' && (
              <button
                type="button"
                onClick={onConnectCloud}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#14171F] hover:bg-[#1E293B] rounded-2xl transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.settings.connectGoogleBtn}</span>
              </button>
            )}

            <button
              type="button"
              disabled={exporting}
              onClick={async () => {
                setExporting(true);
                setBackupNotice(null);
                try {
                  const msg = await onExportBackup();
                  if (msg) {
                    setBackupNotice(msg);
                    setTimeout(() => setBackupNotice(null), 4000);
                  }
                } finally {
                  setExporting(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-black/[0.06] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.settings.exportBackupBtn}</span>
            </button>

            {storageMode === 'cloud' && (
              <button
                type="button"
                onClick={onSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#EF4444] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-2xl transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.header.signOut}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Budget & Profile Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white border border-black/[0.04] rounded-[24px] p-5 sm:p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] space-y-6"
      >
        <div className="border-b border-black/[0.05] pb-4">
          <h2 className="text-[15px] font-semibold text-[#0F172A]">
            {t.settings.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">{budgetSubtitle}</p>
        </div>

        <div>
          <label
            htmlFor="profile-name"
            className="block text-xs font-medium text-[#64748B] mb-1.5"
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
            className="w-full px-4 py-2.5 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-2xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
          />
        </div>

        <div
          className={`grid grid-cols-1 ${
            isBoth ? 'sm:grid-cols-2' : ''
          } gap-5`}
        >
          {isPersonalOn && (
            <div>
              <label
                htmlFor="personal-budget"
                className="block text-xs font-medium text-[#64748B] mb-1.5"
              >
                {t.settings.personalBudgetLabel}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-num text-base font-semibold text-[#94A3B8]">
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
                  className="w-full pl-9 pr-4 py-2.5 font-num text-lg font-semibold text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-2xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPersonalBudget(String(preset))}
                    className="px-2.5 py-1 font-num text-[11px] font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {formatTaka(preset, lang)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isBusinessOn && (
            <div>
              <label
                htmlFor="business-budget"
                className="block text-xs font-medium text-[#64748B] mb-1.5"
              >
                {t.settings.businessBudgetLabel}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-num text-base font-semibold text-[#94A3B8]">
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
                  className="w-full pl-9 pr-4 py-2.5 font-num text-lg font-semibold text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-2xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBusinessBudget(String(preset))}
                    className="px-2.5 py-1 font-num text-[11px] font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {formatTaka(preset, lang)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {error && (
          <p className="text-sm text-[#EF4444] bg-[#FEF2F2] border border-[#EF4444]/20 rounded-xl px-3.5 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-black/[0.05]">
          <div className="text-sm text-[#16A34A] flex items-center gap-1.5">
            {savedNotice && (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{t.settings.savedNotice}</span>
              </>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-[#14171F] hover:bg-[#1E293B] disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saving ? t.settings.saving : t.settings.saveBtn}
          </button>
        </div>
      </form>
    </div>
  );
}
