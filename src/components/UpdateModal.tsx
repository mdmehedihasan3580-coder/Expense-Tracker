import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';
import { APP_VERSION, getEditionLabel } from '../config/edition';
import { useI18n } from '../i18n/translations';
import {
  getCurrentRuntimePlatform,
  isInstalledApp,
} from '../platform/capacitor';
import {
  AppReleasesConfig,
  fetchAppReleasesOnce,
  resolveCurrentAppUpdate,
} from '../services/releaseService';
import { glassBadgeStyle } from '../utils/glassBadge';

interface UpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  releasesConfig: AppReleasesConfig;
  onReleasesUpdated?: (next: AppReleasesConfig) => void;
  onDismissNotification?: () => void;
}

type UpdateCheckStatus = 'checking' | 'latest' | 'available' | 'offline';

export function UpdateModal({
  isOpen,
  onClose,
  releasesConfig,
  onReleasesUpdated,
  onDismissNotification,
}: UpdateModalProps) {
  const { lang, t } = useI18n();
  const [status, setStatus] = useState<UpdateCheckStatus>('checking');
  const [liveConfig, setLiveConfig] = useState<AppReleasesConfig>(releasesConfig);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setLiveConfig(releasesConfig);
  }, [releasesConfig]);

  const runCheck = useCallback(async () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setStatus('checking');
    waitingWorkerRef.current = null;

    const startedAt = Date.now();
    const isOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;
    let nextStatus: UpdateCheckStatus = isOffline ? 'offline' : 'latest';

    if (!isOffline) {
      try {
        const fetched = await fetchAppReleasesOnce();
        setLiveConfig(fetched);
        onReleasesUpdated?.(fetched);

        const remoteCheck = resolveCurrentAppUpdate(fetched, APP_VERSION);
        if (remoteCheck.available) {
          nextStatus = 'available';
        }
      } catch {
        // fallback to existing releasesConfig + SW check
        const fallbackCheck = resolveCurrentAppUpdate(
          releasesConfig,
          APP_VERSION
        );
        if (fallbackCheck.available) {
          nextStatus = 'available';
        }
      }

      if (
        nextStatus !== 'available' &&
        !isInstalledApp() &&
        typeof navigator !== 'undefined' &&
        'serviceWorker' in navigator
      ) {
        try {
          const registrations =
            await navigator.serviceWorker.getRegistrations();
          for (const reg of registrations) {
            await reg.update();
            if (reg.waiting) {
              waitingWorkerRef.current = reg.waiting;
              nextStatus = 'available';
              break;
            }
          }
        } catch {
          // ignore SW unavailability
        }
      }
    }

    const elapsed = Date.now() - startedAt;
    const remainingDelay = Math.max(0, 420 - elapsed);
    timerRef.current = window.setTimeout(() => {
      setStatus(nextStatus);
    }, remainingDelay);
  }, [onReleasesUpdated, releasesConfig]);

  useEffect(() => {
    if (!isOpen) return;
    void runCheck();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isOpen, onClose, runCheck]);

  const remoteUpdate = resolveCurrentAppUpdate(liveConfig, APP_VERSION);

  const handleApplySwUpdate = () => {
    const waiting = waitingWorkerRef.current;
    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  };

  if (!isOpen) return null;

  const runtimePlatform = getCurrentRuntimePlatform();
  const platformName =
    runtimePlatform === 'android'
      ? t.appsDownload.platformAndroid
      : runtimePlatform === 'windows'
        ? t.appsDownload.platformWindows
        : runtimePlatform === 'ios'
          ? t.appsDownload.platformIos
          : 'Web Browser';

  const hasRemoteUpdate =
    status === 'available' && remoteUpdate.available && remoteUpdate.slot;

  const badgeStyle =
    status === 'offline'
      ? glassBadgeStyle('#D97706', '#FEF3C7')
      : status === 'available'
        ? glassBadgeStyle('#007AFF', '#DBEAFE')
        : glassBadgeStyle('#059669', '#D1FAE5');

  const statusHeadline =
    status === 'checking'
      ? t.about.updateChecking
      : status === 'available'
        ? t.about.updateAvailableTitle
        : status === 'offline'
          ? t.about.updateOfflineTitle
          : t.about.updateUpToDateTitle;

  const statusDescription =
    status === 'checking'
      ? null
      : hasRemoteUpdate
        ? t.about.updateAvailableRemoteDesc(remoteUpdate.latestVersion)
        : status === 'available'
          ? t.about.updateAvailableDesc
          : status === 'offline'
            ? t.about.updateOfflineDesc
            : t.about.updateUpToDateDesc;

  const statusShortLabel =
    status === 'available'
      ? t.about.updateStatusReady
      : status === 'offline'
        ? t.about.updateStatusOffline
        : t.about.updateStatusLatest;

  const releaseNotes =
    remoteUpdate.slot?.notes ||
    (liveConfig.notification.id &&
    liveConfig.notification.targetVersion === remoteUpdate.latestVersion
      ? liveConfig.notification.message
      : '');

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/35 dark:bg-black/65 backdrop-blur-md px-4 pt-[max(1rem,var(--app-safe-top))] pb-[max(1rem,var(--app-safe-bottom))]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.about.updateModalTitle}
    >
      <div
        className="w-full max-w-[390px] max-h-[90dvh] overflow-y-auto no-scrollbar liquid-modal rounded-[28px] p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            {t.about.updateModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modal.close}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Status Card */}
        <div className="liquid-subcard rounded-[20px] px-5 py-6 flex flex-col items-center text-center">
          <div
            className="w-14 h-14 rounded-2xl liquid-icon-badge flex items-center justify-center"
            style={badgeStyle}
            aria-hidden="true"
          >
            {status === 'checking' ? (
              <RefreshCw className="w-6 h-6 animate-spin" strokeWidth={2} />
            ) : status === 'available' ? (
              <Download className="w-6 h-6" strokeWidth={2} />
            ) : status === 'offline' ? (
              <WifiOff className="w-6 h-6" strokeWidth={2} />
            ) : (
              <CheckCircle2 className="w-6 h-6" strokeWidth={2} />
            )}
          </div>

          <h3 className="mt-3.5 text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            {statusHeadline}
          </h3>
          {statusDescription && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#98989D] max-w-[290px]">
              {statusDescription}
            </p>
          )}
        </div>

        {/* Version Details */}
        <div className="mt-4 liquid-subcard rounded-[18px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
              {t.about.updatePlatformLabel}
            </span>
            <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {platformName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
              {t.about.updateVersionLabel}
            </span>
            <span className="font-num text-sm font-semibold text-[#0284C7] dark:text-[#22D3EE]">
              {APP_VERSION}
            </span>
          </div>
          {hasRemoteUpdate && (
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                {t.about.updateLatestVersionLabel}
              </span>
              <span className="font-num text-sm font-semibold text-[#059669] dark:text-[#34D399]">
                {remoteUpdate.latestVersion}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
              {t.about.updateEditionLabel}
            </span>
            <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] text-right">
              {getEditionLabel(lang)}
            </span>
          </div>
          {status !== 'checking' && (
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                {t.about.updateStatusLabel}
              </span>
              <span
                className={`text-xs font-semibold ${
                  status === 'offline'
                    ? 'text-[#D97706] dark:text-[#FBBF24]'
                    : status === 'available'
                      ? 'text-[#0071E3] dark:text-[#0A84FF]'
                      : 'text-[#059669] dark:text-[#34D399]'
                }`}
              >
                {statusShortLabel}
              </span>
            </div>
          )}
          {hasRemoteUpdate && releaseNotes && (
            <div className="px-4 py-3 space-y-1">
              <p className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                {t.about.updateReleaseNotesLabel}
              </p>
              <p className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7] leading-relaxed">
                {releaseNotes}
              </p>
            </div>
          )}
        </div>

        {/* Action Button */}
        <div className="mt-4 space-y-2">
          {hasRemoteUpdate && remoteUpdate.slot ? (
            <a
              href={remoteUpdate.slot.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onDismissNotification?.()}
              className="w-full min-h-[44px] rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#3395FF] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{t.about.updateDownloadNewBtn}</span>
            </a>
          ) : status === 'available' ? (
            <button
              type="button"
              onClick={handleApplySwUpdate}
              className="w-full min-h-[44px] rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#3395FF] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{t.about.updateReloadBtn}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={status === 'checking'}
              onClick={() => void runCheck()}
              className="w-full min-h-[44px] rounded-xl bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.15] disabled:opacity-55 text-[#1D1D1F] dark:text-[#F5F5F7] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${status === 'checking' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{t.about.updateCheckAgainBtn}</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
