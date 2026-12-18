import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Globe, X } from 'lucide-react';
import { APP_VERSION, IS_PERSONAL_EDITION } from '../config/edition';
import { useI18n } from '../i18n/translations';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DEVELOPER_NAME = 'MD Mehadi Hassan';
const GITHUB_URL = 'https://github.com/mdmehedihasan3580-coder';
const GITHUB_DISPLAY = 'github.com/mdmehedihasan3580-coder';
const PORTFOLIO_URL = 'https://the-mehedihasan.vercel.app';
const PORTFOLIO_DISPLAY = 'the-mehedihasan.vercel.app';

export function AboutModal({ isOpen, onClose }: AboutModalProps) {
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

  const tagline = IS_PERSONAL_EDITION
    ? t.about.taglinePersonal
    : t.about.taglineFull;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/35 dark:bg-black/65 backdrop-blur-md px-4 pt-[max(1rem,var(--app-safe-top))] pb-[max(1rem,var(--app-safe-bottom))]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.about.modalTitle}
    >
      <div
        className="w-full max-w-[400px] max-h-[90dvh] overflow-y-auto no-scrollbar liquid-modal rounded-[28px] p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            {t.about.modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modal.close}
            className="w-9 h-9 -mr-1 flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4">
          {/* App Identity Card */}
          <div className="liquid-subcard rounded-[20px] px-4 py-4 flex flex-col items-center text-center">
            <div className="about-icon-stage relative flex flex-col items-center">
              <div className="about-icon-float-3d relative w-14 h-14 rounded-[16px] overflow-hidden border border-white/60 dark:border-white/20">
                <img
                  src="/icon.svg"
                  alt={t.brand}
                  className="w-full h-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/35 via-transparent to-black/15"
                  aria-hidden="true"
                />
              </div>
              <div
                className="about-icon-ground-shadow mt-2 h-1.5 w-10 rounded-full bg-[#0F172A]/25 dark:bg-black/60 blur-[3px]"
                aria-hidden="true"
              />
            </div>
            <h3 className="mt-2 text-base font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              {t.brand}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
              {tagline}
            </p>
          </div>

          {/* App Information */}
          <div>
            <p className="px-1.5 mb-1.5 text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              {t.about.appInfoHeading}
            </p>
            <div className="liquid-subcard rounded-[18px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {t.about.versionLabel}
                </span>
                <span className="font-num text-sm font-semibold text-[#0284C7] dark:text-[#22D3EE]">
                  {APP_VERSION}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {t.about.developedByLabel}
                </span>
                <span className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] text-right">
                  {DEVELOPER_NAME}
                </span>
              </div>
            </div>
          </div>

          {/* Developer Profile */}
          <div>
            <p className="px-1.5 mb-1.5 text-xs font-medium text-[#6E6E73] dark:text-[#8E8E93]">
              {t.about.developerHeading}
            </p>
            <div className="space-y-2">
              {/* GitHub */}
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-subcard rounded-[18px] px-4 py-3 flex items-center gap-3 hover:bg-black/[0.03] dark:hover:bg-white/[0.06] active:scale-[0.99] transition-all cursor-pointer"
              >
                <div
                  className="w-9 h-9 rounded-xl bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] flex items-center justify-center shrink-0 shadow-sm"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 fill-current">
                    <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {t.about.githubLabel}
                  </p>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate mt-0.5">
                    {GITHUB_DISPLAY}
                  </p>
                </div>
                <ExternalLink
                  className="w-4 h-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
                  aria-hidden="true"
                />
              </a>

              {/* Portfolio Website */}
              <a
                href={PORTFOLIO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-subcard rounded-[18px] px-4 py-3 flex items-center gap-3 border border-[#0891B2]/25 dark:border-[#22D3EE]/30 hover:bg-[#0891B2]/[0.05] dark:hover:bg-[#22D3EE]/[0.07] active:scale-[0.99] transition-all cursor-pointer"
              >
                <div
                  className="w-9 h-9 rounded-xl bg-[#0891B2] dark:bg-[#06B6D4] text-white dark:text-[#082F49] flex items-center justify-center shrink-0 shadow-sm"
                  aria-hidden="true"
                >
                  <Globe className="w-4.5 h-4.5" strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {t.about.portfolioLabel}
                  </p>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate mt-0.5">
                    {PORTFOLIO_DISPLAY}
                  </p>
                </div>
                <ExternalLink
                  className="w-4 h-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
