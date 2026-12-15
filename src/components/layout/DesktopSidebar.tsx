import { LucideIcon, LogIn, LogOut, Sprout, Wallet } from 'lucide-react';
import { useI18n } from '../../i18n/translations';

export type AppTabId = 'home' | 'stats' | 'categories' | 'debts' | 'settings';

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
  onSignOut: () => Promise<void> | void;
}

export function DesktopSidebar({
  navItems,
  activeTab,
  onSelectTab,
  displayName,
  scopeSubtitle,
  isLocalMode = false,
  onSignOut,
}: DesktopSidebarProps) {
  const { t } = useI18n();
  const actionLabel = isLocalMode ? t.settings.switchAuthLabel : t.header.signOut;

  return (
    <aside className="max-lg:hidden flex lg:w-[232px] xl:w-[252px] shrink-0 h-full bg-white border-r border-black/[0.05] px-4 py-6 flex-col justify-between overflow-y-auto scroll-touch">
      <div className="space-y-8">
        {/* Brand Identity */}
        <div className="flex flex-col items-center text-center px-2 space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#14171F] text-white flex items-center justify-center shadow-[0_6px_18px_rgba(15,23,42,0.16)]">
            <Wallet className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-bold text-[#0F172A] tracking-tight">
              {t.brand}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">{t.tagline}</p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Main navigation" className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#F1F5F9] text-[#0F172A] font-semibold'
                    : 'text-[#64748B] font-medium hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Motivational Card + User Footer */}
      <div className="space-y-3 pt-4">
        <div className="bg-gradient-to-br from-[#F4F6FC] to-[#EEF2FF]/80 border border-black/[0.03] rounded-[20px] p-4 space-y-2">
          <Sprout className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
          <div className="text-xs font-medium text-[#334155] leading-snug">
            <p>{t.greeting.motivationalLine1}</p>
            <p>{t.greeting.motivationalLine2}</p>
          </div>
        </div>

        <div className="flex items-center justify-between px-2 pt-1">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0F172A] truncate">
              {displayName}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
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
                ? 'text-[#2563EB] hover:bg-[#EFF6FF]'
                : 'text-[#64748B] hover:text-[#EF4444] hover:bg-[#FEF2F2]'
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
