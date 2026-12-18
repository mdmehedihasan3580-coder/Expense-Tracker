import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Sparkles, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { glassBadgeStyle } from '../utils/glassBadge';

interface UpdateNotificationToastProps {
  notificationId: string;
  title: string;
  message: string;
  version: string;
  downloadUrl: string;
  onDismiss: () => void;
}

export function UpdateNotificationToast({
  notificationId,
  title,
  message,
  version,
  downloadUrl,
  onDismiss,
}: UpdateNotificationToastProps) {
  const { t } = useI18n();
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    setEntered(false);
    const raf = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(raf);
  }, [notificationId]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[max(0.75rem,calc(var(--app-safe-top)+0.55rem))] inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[65] flex justify-center pointer-events-none"
    >
      <div
        className={`pointer-events-auto liquid-modal rounded-2xl overflow-hidden shadow-[0_14px_34px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_38px_rgba(0,0,0,0.65)] w-full max-w-md transition-all duration-300 apple-spring ${
          entered
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 -translate-y-7 scale-[0.96]'
        }`}
      >
        <div className="px-3.5 sm:px-4 py-3 flex items-start gap-3">
          <div
            className="w-9 h-9 rounded-xl liquid-icon-badge flex items-center justify-center shrink-0 mt-0.5"
            style={glassBadgeStyle('#0071E3', '#DBEAFE')}
            aria-hidden="true"
          >
            <Sparkles className="w-4 h-4" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                {title}
              </p>
              {version && (
                <span className="font-num text-[11px] font-bold text-[#0071E3] dark:text-[#60A5FA] shrink-0">
                  {version}
                </span>
              )}
            </div>
            {message && (
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#98989D] line-clamp-2">
                {message}
              </p>
            )}

            <div className="mt-2.5 flex items-center gap-2">
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onDismiss}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#3395FF] rounded-full transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.about.updateDownloadNewBtn}</span>
              </a>

              <button
                type="button"
                onClick={onDismiss}
                className="px-3 py-1.5 text-xs font-medium text-[#64748B] dark:text-[#98989D] hover:text-[#0F172A] dark:hover:text-white rounded-full transition-colors cursor-pointer"
              >
                {t.about.updateToastDismiss}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={t.modal.close}
            className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-full transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
