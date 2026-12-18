import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FileText, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { glassBadgeStyle } from '../utils/glassBadge';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TermsModal({ isOpen, onClose }: TermsModalProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/35 dark:bg-black/65 backdrop-blur-md px-4 pt-[max(1rem,var(--app-safe-top))] pb-[max(1rem,var(--app-safe-bottom))]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.about.termsModalTitle}
    >
      <div
        className="w-full max-w-[440px] max-h-[88dvh] flex flex-col liquid-modal rounded-[28px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5 pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl liquid-icon-badge flex items-center justify-center shrink-0"
              style={glassBadgeStyle('#4F46E5', '#E0E7FF')}
              aria-hidden="true"
            >
              <FileText className="w-4 h-4" strokeWidth={1.9} />
            </div>
            <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
              {t.about.termsModalTitle}
            </h2>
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto scroll-touch px-5 sm:px-6 py-4 space-y-3">
          {t.about.termsItems.map((item) => (
            <div
              key={item.title}
              className="liquid-subcard rounded-[16px] px-4 py-3.5 space-y-1.5"
            >
              <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {item.title}
              </h3>
              <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                {item.body}
              </p>
            </div>
          ))}

          <p className="pt-1 text-center text-[11px] font-medium text-[#8E8E93] dark:text-[#8E8E93]">
            {t.about.termsFooter}
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] bg-white/40 dark:bg-white/[0.02] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#3395FF] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {t.about.termsCloseBtn}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
