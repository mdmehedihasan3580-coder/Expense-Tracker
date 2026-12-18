import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  Layers,
  Monitor,
  RefreshCw,
  Smartphone,
  TabletSmartphone,
  User,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  AppReleasesConfig,
  getReleaseSlotKey,
  hasValidHttpsUrl,
  ReleaseEdition,
  ReleasePlatform,
} from '../services/releaseService';
import { glassBadgeStyle } from '../utils/glassBadge';

interface ApplicationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  releasesConfig: AppReleasesConfig;
  onRefreshReleases: () => Promise<void>;
}

const PLATFORMS: Array<{
  id: ReleasePlatform;
  icon: typeof Smartphone;
  accent: string;
  tint: string;
}> = [
  { id: 'android', icon: Smartphone, accent: '#16A34A', tint: '#DCFCE7' },
  { id: 'windows', icon: Monitor, accent: '#0071E3', tint: '#DBEAFE' },
  { id: 'ios', icon: TabletSmartphone, accent: '#5856D6', tint: '#E0E7FF' },
];

export function ApplicationsModal({
  isOpen,
  onClose,
  releasesConfig,
  onRefreshReleases,
}: ApplicationsModalProps) {
  const { lang, t } = useI18n();
  const [platform, setPlatform] = useState<ReleasePlatform>('android');
  const [edition, setEdition] = useState<ReleaseEdition>('full');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const slotKey = getReleaseSlotKey(platform, edition);
  const slot = releasesConfig.slots[slotKey];
  const hasDownloadLink = hasValidHttpsUrl(slot?.downloadUrl ?? '');

  const platformLabel =
    platform === 'android'
      ? t.appsDownload.platformAndroid
      : platform === 'windows'
        ? t.appsDownload.platformWindows
        : t.appsDownload.platformIos;

  const handleRefresh = async () => {
    if (checking) return;
    setChecking(true);
    try {
      await onRefreshReleases();
    } finally {
      setChecking(false);
    }
  };

  const formattedUpdatedAt =
    slot && slot.updatedAtMs > 0
      ? new Date(slot.updatedAtMs).toLocaleDateString(
          lang === 'bn' ? 'bn-BD' : 'en-US',
          { year: 'numeric', month: 'short', day: 'numeric' }
        )
      : null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/35 dark:bg-black/65 backdrop-blur-md px-4 pt-[max(1rem,var(--app-safe-top))] pb-[max(1rem,var(--app-safe-bottom))]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.appsDownload.modalTitle}
    >
      <div
        className="w-full max-w-[440px] max-h-[90dvh] overflow-y-auto no-scrollbar liquid-modal rounded-[28px] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {t.appsDownload.modalTitle}
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-relaxed">
              {t.appsDownload.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modal.close}
            className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Platform Selector */}
          <div>
            <p className="px-1 mb-1.5 text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              {t.appsDownload.platformLabel}
            </p>
            <div className="grid grid-cols-3 gap-1.5 p-1 liquid-subcard rounded-2xl">
              {PLATFORMS.map((p) => {
                const Icon = p.icon;
                const active = platform === p.id;
                const label =
                  p.id === 'android'
                    ? 'Android'
                    : p.id === 'windows'
                      ? 'Windows'
                      : 'iOS';
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlatform(p.id)}
                    className={`min-h-[44px] px-2 py-2 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#2C313F] text-[#1D1D1F] dark:text-white shadow-xs'
                        : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Edition Selector */}
          <div>
            <p className="px-1 mb-1.5 text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              {t.appsDownload.editionLabel}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEdition('personal')}
                className={`p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                  edition === 'personal'
                    ? 'bg-[#0071E3]/[0.08] dark:bg-[#0A84FF]/15 border-[#0071E3]/45 dark:border-[#0A84FF]/55'
                    : 'liquid-subcard border-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className="w-7 h-7 rounded-lg liquid-icon-badge flex items-center justify-center shrink-0"
                    style={glassBadgeStyle('#16A34A', '#DCFCE7')}
                  >
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {t.appsDownload.editionPersonal}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-[#6E6E73] dark:text-[#98989D]">
                  {t.appsDownload.editionPersonalDesc}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setEdition('full')}
                className={`p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                  edition === 'full'
                    ? 'bg-[#0071E3]/[0.08] dark:bg-[#0A84FF]/15 border-[#0071E3]/45 dark:border-[#0A84FF]/55'
                    : 'liquid-subcard border-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className="w-7 h-7 rounded-lg liquid-icon-badge flex items-center justify-center shrink-0"
                    style={glassBadgeStyle('#007AFF', '#DBEAFE')}
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {t.appsDownload.editionFull}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-[#6E6E73] dark:text-[#98989D]">
                  {t.appsDownload.editionFullDesc}
                </p>
              </button>
            </div>
          </div>

          {/* Selected Build Summary */}
          <div className="liquid-subcard rounded-[20px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                {t.about.updatePlatformLabel}
              </span>
              <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {platformLabel}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                {t.appsDownload.latestVersionLabel}
              </span>
              <span className="font-num text-sm font-semibold text-[#0284C7] dark:text-[#22D3EE]">
                {slot?.version || 'v1.0.0'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                {t.appsDownload.fileLabel}
              </span>
              <span className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-[210px]">
                {slot?.fileName || '—'}
              </span>
            </div>
            {slot?.notes && (
              <div className="px-4 py-3 space-y-1">
                <p className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                  {t.appsDownload.notesLabel}
                </p>
                <p className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7] leading-relaxed">
                  {slot.notes}
                </p>
              </div>
            )}
          </div>

          {/* Status Hint */}
          <div className="flex items-center justify-between gap-2 px-1 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 font-medium ${
                hasDownloadLink
                  ? 'text-[#059669] dark:text-[#34D399]'
                  : 'text-[#D97706] dark:text-[#FBBF24]'
              }`}
            >
              {hasDownloadLink && (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {hasDownloadLink
                  ? t.appsDownload.linkReadyNote
                  : t.appsDownload.linkMissingNote}
              </span>
            </span>
            {formattedUpdatedAt && (
              <span className="text-[11px] text-[#8E8E93] shrink-0">
                {t.appsDownload.lastUpdatedPrefix} {formattedUpdatedAt}
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            {hasDownloadLink ? (
              <a
                href={slot.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#3395FF] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.appsDownload.downloadBtn}</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] text-[#8E8E93] text-sm font-semibold flex items-center justify-center gap-2 opacity-70 cursor-not-allowed"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.appsDownload.downloadBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={checking}
              className="min-h-[44px] px-4 rounded-xl liquid-subcard hover:bg-black/[0.04] dark:hover:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {checking
                  ? t.appsDownload.checkingBtn
                  : t.appsDownload.checkUpdateBtn}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
