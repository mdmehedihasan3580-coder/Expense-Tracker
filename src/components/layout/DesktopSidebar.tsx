import { LucideIcon, LogIn, LogOut, Smartphone, Sprout, Wallet } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { isWebBrowserOnly } from '../../platform/capacitor';

export type AppTabId =
  | 'home'
  | 'stats'
  | 'categories'
  | 'debts'
  | 'personalDebts'
  | 'settings';

export interface SidebarNavItem {
  id: AppTabId;
  label: string;
  icon: LucideIcon;
}

interface DesktopSidebarProps {
  navItems: SidebarNavItem[];
  activeTab: AppTabId;
  onSelectTab: (tab: AppTabId) => void;
  displayName: string;
  scopeSubtitle: string;
  isLocalMode?: boolean;
  onOpenApplications?: () => void;
  onSignOut: () => Promise<void> | void;
}

export function DesktopSidebar({
  navItems,
  activeTab,
  onSelectTab,
  displayName,
  scopeSubtitle,
  isLocalMode = false,
  onOpenApplications,
  onSignOut,
}: DesktopSidebarProps) {
  const { t } = useI18n();
  const actionLabel = isLocalMode ? t.settings.switchAuthLabel : t.header.signOut;
  const showWebDownloads = isWebBrowserOnly() && Boolean(onOpenApplications);

  return (
    <aside className="max-lg:hidden relative z-10 flex lg:w-[232px] xl:w-[252px] shrink-0 h-full liquid-sidebar px-4 py-6 flex-col justify-between overflow-y-auto scroll-touch">
      <div className="space-y-8">
        {/* Brand Identity */}
        <div className="flex flex-col items-center text-center px-2 space-y-2.5">
          <div className="relative w-12 h-12 rounded-2xl liquid-fab bg-gradient-to-br from-[#1E293B] to-[#0F172A] dark:from-[#2A3347] dark:to-[#181E2C] text-white flex items-center justify-center shadow-[0_10px_24px_rgba(15,23,42,0.18)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.45)]">
            <Wallet className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-bold text-[#0F172A] dark:text-[#F5F5F7] tracking-tight">
              {t.brand}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">{t.tagline}</p>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="space-y-3">
          <nav aria-label="Main navigation" className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm rounded-full transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'liquid-control text-[#0F172A] dark:text-white font-semibold'
                      : 'text-[#64748B] dark:text-[#94A3B8] font-medium hover:text-[#0F172A] dark:hover:text-white hover:bg-white/45 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="flex-1 text-left">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Standalone Web-Only Applications & Softwares Section Below Settings */}
          {showWebDownloads && (
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={onOpenApplications}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm rounded-full transition-all cursor-pointer text-[#0071E3] dark:text-[#60A5FA] font-medium hover:bg-[#0071E3]/[0.08] dark:hover:bg-[#3B82F6]/15"
              >
                <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="flex-1 text-left truncate">
                  {t.settings.appsSectionRowLabel}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Motivational Card + User Footer */}
      <div className="space-y-3 pt-4">
        <div className="liquid-subcard rounded-[20px] p-4 space-y-2">
          <Sprout className="w-4 h-4 text-[#16A34A] dark:text-[#34D399]" aria-hidden="true" />
          <div className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1] leading-snug">
            <p>{t.greeting.motivationalLine1}</p>
            <p>{t.greeting.motivationalLine2}</p>
          </div>
        </div>

        <div className="flex items-center justify-between px-2 pt-1">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
              {displayName}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
              {scopeSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            aria-label={actionLabel}
            title={actionLabel}
            className={`p-2 rounded-full transition-colors cursor-pointer shrink-0 ${
              isLocalMode
                ? 'text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#EFF6FF] dark:hover:bg-[#3B82F6]/15'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#EF4444] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#EF4444]/15'
            }`}
          >
            {isLocalMode ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
