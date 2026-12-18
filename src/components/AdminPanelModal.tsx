import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { User } from 'firebase/auth';
import {
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Link2,
  Monitor,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  TabletSmartphone,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  AdminUsersSummary,
  AppReleasesConfig,
  fetchAdminUsersSummary,
  getReleaseSlotKey,
  hasValidHttpsUrl,
  isAdminUser,
  ReleaseEdition,
  ReleasePlatform,
  ReleaseSlot,
  ReleaseSlotKey,
  saveAppReleaseSlots,
  sendUpdateBroadcastNotification,
  uploadInstallerToStorage,
} from '../services/releaseService';
import { formatNum } from '../utils/format';
import { glassBadgeStyle } from '../utils/glassBadge';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  releasesConfig: AppReleasesConfig;
}

const PLATFORM_TABS: Array<{ id: ReleasePlatform; icon: typeof Smartphone }> = [
  { id: 'android', icon: Smartphone },
  { id: 'windows', icon: Monitor },
  { id: 'ios', icon: TabletSmartphone },
];

export function AdminPanelModal({
  isOpen,
  onClose,
  user,
  releasesConfig,
}: AdminPanelModalProps) {
  const { lang, t } = useI18n();
  const [usersSummary, setUsersSummary] = useState<AdminUsersSummary | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersExpanded, setUsersExpanded] = useState(false);

  const [selectedPlatform, setSelectedPlatform] =
    useState<ReleasePlatform>('android');
  const [draftSlots, setDraftSlots] = useState<Record<ReleaseSlotKey, ReleaseSlot>>(
    releasesConfig.slots
  );

  const [uploadingSlot, setUploadingSlot] = useState<ReleaseSlotKey | null>(null);
  const [uploadPct, setUploadPct] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [savingLinks, setSavingLinks] = useState(false);
  const [linksSavedNotice, setLinksSavedNotice] = useState(false);
  const [linksError, setLinksError] = useState<string | null>(null);

  const [notifTitle, setNotifTitle] = useState(
    releasesConfig.notification.title || ''
  );
  const [notifMessage, setNotifMessage] = useState(
    releasesConfig.notification.message || ''
  );
  const [notifVersion, setNotifVersion] = useState(
    releasesConfig.notification.targetVersion ||
      releasesConfig.slots.android_full.version ||
      'v1.0.1'
  );
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifSentNotice, setNotifSentNotice] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);

  const authorized = isAdminUser(user);

  const loadUsers = useCallback(async () => {
    if (!authorized) return;
    setLoadingUsers(true);
    try {
      const summary = await fetchAdminUsersSummary();
      setUsersSummary(summary);
    } catch {
      // ignore transient errors; count stays nullable
    } finally {
      setLoadingUsers(false);
    }
  }, [authorized]);

  useEffect(() => {
    if (!isOpen || !authorized) return;
    setDraftSlots(releasesConfig.slots);
    setLinksSavedNotice(false);
    setLinksError(null);
    setNotifSentNotice(false);
    setNotifError(null);
    setUploadError(null);
    void loadUsers();
  }, [isOpen, authorized, releasesConfig, loadUsers]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !authorized || !user) return null;

  const updateSlotField = (
    slotKey: ReleaseSlotKey,
    patch: Partial<ReleaseSlot>
  ) => {
    setDraftSlots((prev) => ({
      ...prev,
      [slotKey]: {
        ...prev[slotKey],
        ...patch,
        updatedAtMs: Date.now(),
      },
    }));
  };

  const handleInstallerUpload = async (
    slotKey: ReleaseSlotKey,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setUploadingSlot(slotKey);
    setUploadPct(0);
    try {
      const downloadUrl = await uploadInstallerToStorage(
        slotKey,
        file,
        (pct) => setUploadPct(pct)
      );
      updateSlotField(slotKey, {
        downloadUrl,
        fileName: file.name.slice(0, 180),
      });
    } catch {
      setUploadError(t.adminPanel.uploadPermissionErr);
    } finally {
      setUploadingSlot(null);
    }
  };

  const validateDraftSlots = (): boolean => {
    for (const slot of Object.values(draftSlots)) {
      const u = slot.downloadUrl.trim();
      if (u && !hasValidHttpsUrl(u)) {
        return false;
      }
    }
    return true;
  };

  const handleSaveLinks = async () => {
    if (savingLinks) return;
    setLinksError(null);
    setLinksSavedNotice(false);

    if (!validateDraftSlots()) {
      setLinksError(t.adminPanel.invalidUrlErr);
      return;
    }

    setSavingLinks(true);
    try {
      await saveAppReleaseSlots(user, draftSlots, releasesConfig.notification);
      setLinksSavedNotice(true);
      window.setTimeout(() => setLinksSavedNotice(false), 3500);
    } catch (err) {
      setLinksError(err instanceof Error ? err.message : t.adminPanel.invalidUrlErr);
    } finally {
      setSavingLinks(false);
    }
  };

  const handleSendNotification = async () => {
    if (sendingNotif) return;
    setNotifError(null);
    setNotifSentNotice(false);

    if (!validateDraftSlots()) {
      setNotifError(t.adminPanel.invalidUrlErr);
      return;
    }

    if (!notifTitle.trim() || !notifMessage.trim() || !notifVersion.trim()) {
      setNotifError(t.adminPanel.notifyErrEmpty);
      return;
    }

    setSendingNotif(true);
    try {
      await sendUpdateBroadcastNotification(user, draftSlots, {
        title: notifTitle,
        message: notifMessage,
        targetVersion: notifVersion,
      });
      setNotifSentNotice(true);
      window.setTimeout(() => setNotifSentNotice(false), 4500);
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : t.settings.errSave);
    } finally {
      setSendingNotif(false);
    }
  };

  const editions: ReleaseEdition[] = ['personal', 'full'];

  const acceptByPlatform =
    selectedPlatform === 'android'
      ? '.apk'
      : selectedPlatform === 'windows'
        ? '.exe,.msi'
        : '.ipa';

  const lastSentFormatted =
    releasesConfig.notification.sentAtMs > 0
      ? new Date(releasesConfig.notification.sentAtMs).toLocaleString(
          lang === 'bn' ? 'bn-BD' : 'en-US',
          {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }
        )
      : null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/35 dark:bg-black/65 backdrop-blur-md px-4 pt-[max(1rem,var(--app-safe-top))] pb-[max(1rem,var(--app-safe-bottom))]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.adminPanel.modalTitle}
    >
      <div
        className="w-full max-w-[540px] max-h-[90dvh] overflow-y-auto no-scrollbar liquid-modal rounded-[28px] p-5 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl liquid-icon-badge flex items-center justify-center shrink-0"
              style={glassBadgeStyle('#4F46E5', '#E0E7FF')}
              aria-hidden="true"
            >
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {t.adminPanel.modalTitle}
              </h2>
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate">
                {user.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.modal.close}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* 1. Users Overview */}
        <div className="liquid-subcard rounded-[20px] overflow-hidden">
          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl liquid-icon-badge flex items-center justify-center shrink-0"
                style={glassBadgeStyle('#007AFF', '#DBEAFE')}
                aria-hidden="true"
              >
                <Users className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                  {t.adminPanel.totalUsersLabel}
                </p>
                <p className="font-num text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                  {usersSummary
                    ? formatNum(usersSummary.totalUsers, lang)
                    : '—'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void loadUsers()}
                disabled={loadingUsers}
                aria-label="Refresh users"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loadingUsers ? 'animate-spin' : ''}`}
                />
              </button>
              <button
                type="button"
                onClick={() => setUsersExpanded((v) => !v)}
                className="min-h-[40px] px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{t.adminPanel.recentUsersTitle}</span>
                {usersExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {usersExpanded && (
            <div className="border-t border-black/[0.06] dark:border-white/[0.08] max-h-48 overflow-y-auto divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {!usersSummary || usersSummary.recentUsers.length === 0 ? (
                <p className="px-4 py-3 text-xs text-[#8E8E93]">
                  {t.adminPanel.noRecentUsers}
                </p>
              ) : (
                usersSummary.recentUsers.map((u) => (
                  <div
                    key={u.uid}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                        {u.displayName}
                      </p>
                      <p className="text-[11px] text-[#8E8E93] font-num truncate">
                        {u.uid.slice(0, 12)}…
                      </p>
                    </div>
                    <span className="text-[11px] text-[#6E6E73] dark:text-[#98989D] shrink-0">
                      {u.createdAtMs > 0
                        ? new Date(u.createdAtMs).toLocaleDateString(
                            lang === 'bn' ? 'bn-BD' : 'en-US',
                            { month: 'short', day: 'numeric' }
                          )
                        : '—'}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* 2. Platform Release Links & File Uploads */}
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5 p-1 liquid-subcard rounded-2xl">
            {PLATFORM_TABS.map((p) => {
              const Icon = p.icon;
              const active = selectedPlatform === p.id;
              const label =
                p.id === 'android'
                  ? t.adminPanel.platformAndroid
                  : p.id === 'windows'
                    ? t.adminPanel.platformWindows
                    : t.adminPanel.platformIos;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlatform(p.id)}
                  className={`min-h-[42px] px-2 py-1.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#2C313F] text-[#1D1D1F] dark:text-white shadow-xs'
                      : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          <p className="px-1 text-[11px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
            {t.adminPanel.uploadHint}
          </p>

          {uploadError && (
            <p className="px-3 py-2 rounded-xl bg-[#FEF3C7] dark:bg-[#D97706]/15 text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
              {uploadError}
            </p>
          )}

          {/* Personal & Full Slot Editors */}
          <div className="space-y-3">
            {editions.map((ed) => {
              const slotKey = getReleaseSlotKey(selectedPlatform, ed);
              const slot = draftSlots[slotKey];
              const isUploadingThis = uploadingSlot === slotKey;
              const heading =
                ed === 'personal'
                  ? t.adminPanel.editionPersonalHeading
                  : t.adminPanel.editionFullHeading;

              return (
                <div
                  key={slotKey}
                  className="liquid-subcard rounded-[20px] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {heading}
                    </h3>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.16] text-[11px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isUploadingThis
                          ? t.adminPanel.uploadingProgress(
                              formatNum(uploadPct, lang)
                            )
                          : t.adminPanel.uploadFileBtn}
                      </span>
                      <input
                        type="file"
                        accept={acceptByPlatform}
                        disabled={uploadingSlot !== null}
                        onChange={(e) => void handleInstallerUpload(slotKey, e)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                        {t.adminPanel.versionLabel}
                      </label>
                      <input
                        type="text"
                        maxLength={32}
                        placeholder={t.adminPanel.versionPlaceholder}
                        value={slot.version}
                        onChange={(e) =>
                          updateSlotField(slotKey, { version: e.target.value })
                        }
                        className="w-full px-3 py-2 font-num text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                        {t.adminPanel.fileNameLabel}
                      </label>
                      <input
                        type="text"
                        maxLength={180}
                        placeholder={t.adminPanel.fileNamePlaceholder}
                        value={slot.fileName}
                        onChange={(e) =>
                          updateSlotField(slotKey, { fileName: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-1 text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                      <Link2 className="w-3 h-3" aria-hidden="true" />
                      <span>{t.adminPanel.linkLabel}</span>
                    </label>
                    <input
                      type="url"
                      maxLength={1000}
                      placeholder={t.adminPanel.linkPlaceholder}
                      value={slot.downloadUrl}
                      onChange={(e) =>
                        updateSlotField(slotKey, { downloadUrl: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                      {t.adminPanel.notesLabel}
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      placeholder={t.adminPanel.notesPlaceholder}
                      value={slot.notes}
                      onChange={(e) =>
                        updateSlotField(slotKey, { notes: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {linksError && (
            <p className="text-xs font-medium text-[#EF4444] dark:text-[#FF6961] px-1">
              {linksError}
            </p>
          )}
          {linksSavedNotice && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] dark:text-[#30D158] px-1">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{t.adminPanel.linksSavedMsg}</span>
            </p>
          )}

          <button
            type="button"
            disabled={savingLinks || uploadingSlot !== null}
            onClick={() => void handleSaveLinks()}
            className="w-full min-h-[44px] rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#3395FF] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>
              {savingLinks
                ? t.adminPanel.savingLinksBtn
                : t.adminPanel.saveLinksBtn}
            </span>
          </button>
        </div>

        {/* 3. Broadcast Update Notification */}
        <div className="liquid-subcard rounded-[20px] p-4 space-y-3 border border-[#0071E3]/20 dark:border-[#0A84FF]/25">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BellRing
                className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]"
                aria-hidden="true"
              />
              <h3 className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {t.adminPanel.notifySectionTitle}
              </h3>
            </div>
            {lastSentFormatted && (
              <span className="text-[11px] text-[#8E8E93]">
                {t.adminPanel.lastSentPrefix} {lastSentFormatted}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                {t.adminPanel.notifyTitleLabel}
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder={t.adminPanel.notifyTitlePlaceholder}
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                {t.adminPanel.notifyVersionLabel}
              </label>
              <input
                type="text"
                maxLength={32}
                placeholder="v1.0.1"
                value={notifVersion}
                onChange={(e) => setNotifVersion(e.target.value)}
                className="w-full px-3 py-2 font-num text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
              {t.adminPanel.notifyMessageLabel}
            </label>
            <textarea
              rows={2}
              maxLength={400}
              placeholder={t.adminPanel.notifyMessagePlaceholder}
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              className="w-full px-3 py-2 text-xs text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F4F6FA] dark:bg-[#1F2430] border border-black/[0.06] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-[#007AFF] dark:focus:border-[#0A84FF] resize-none"
            />
          </div>

          {notifError && (
            <p className="text-xs font-medium text-[#EF4444] dark:text-[#FF6961]">
              {notifError}
            </p>
          )}
          {notifSentNotice && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] dark:text-[#30D158]">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{t.adminPanel.notifySentMsg}</span>
            </p>
          )}

          <button
            type="button"
            disabled={sendingNotif}
            onClick={() => void handleSendNotification()}
            className="w-full min-h-[44px] rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] dark:bg-[#6366F1] dark:hover:bg-[#818CF8] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <BellRing className="w-4 h-4" aria-hidden="true" />
            <span>
              {sendingNotif
                ? t.adminPanel.sendingNotifyBtn
                : t.adminPanel.sendNotifyBtn}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
