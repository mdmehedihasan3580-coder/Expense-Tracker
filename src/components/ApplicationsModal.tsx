import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  Layers,
  Monitor,
  Smartphone,
  TabletSmartphone,
  User,
  X,
} from 'lucide-react';
import {
  APP_DOWNLOAD_SLOTS,
  DownloadEdition,
  DownloadPlatform,
  getDownloadSlotKey,
  isValidHttpsDownloadUrl,
} from '../config/appDownloads';
import { useI18n } from '../i18n/translations';
import { glassBadgeStyle } from '../utils/glassBadge';

interface ApplicationsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PLATFORMS: Array<{
  id: DownloadPlatform;
  icon: typeof Smartphone;
  label: string;
}> = [
  { id: 'android', icon: Smartphone, label: 'Android' },
  { id: 'windows', icon: Monitor, label: 'Windows' },
  { id: 'ios', icon: TabletSmartphone, label: 'iOS' },
];

export function ApplicationsModal({ isOpen, onClose }: ApplicationsModalProps) {
  const { t } = useI18n();
  const [platform, setPlatform] = useState<DownloadPlatform>('android');
  const [edition, setEdition] = useState<DownloadEdition>('full');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const slotKey = getDownloadSlotKey(platform, edition);
  const slot = APP_DOWNLOAD_SLOTS[slotKey];
  const hasDownloadLink = isValidHttpsDownloadUrl(slot.downloadUrl);

  const platformLabel =
    platform === 'android'
      ? t.appsDownload.platformAndroid
      : platform === 'windows'
        ? t.appsDownload.platformWindows
        : t.appsDownload.platformIos;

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
                    <span>{p.label}</span>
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
                {slot.version}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                {t.appsDownload.fileLabel}
              </span>
              <span className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-[210px]">
                {slot.fileName}
              </span>
            </div>
          </div>

          {/* Status Hint */}
          <div className="px-1 text-xs">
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
          </div>

          {/* Download Action */}
          <div className="pt-1">
            {hasDownloadLink ? (
              <a
                href={slot.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#3395FF] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.appsDownload.downloadBtn}</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full min-h-[44px] px-4 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] text-[#8E8E93] text-sm font-semibold flex items-center justify-center gap-2 opacity-70 cursor-not-allowed"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.appsDownload.downloadBtn}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
