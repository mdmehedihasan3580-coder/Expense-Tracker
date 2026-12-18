import { BusinessTradeMode, TransactionType } from '../../types/expense';
import { FloatingActionPillFab } from '../FloatingActionPillFab';
import { AppTabId, SidebarNavItem } from './DesktopSidebar';

interface FloatingBottomDockProps {
  mobileNavItems: SidebarNavItem[];
  activeTab: AppTabId;
  onSelectTab: (tab: AppTabId) => void;
  chooserOpen: boolean;
  onChooserOpenChange: (open: boolean) => void;
  onSelectTransactionType: (type: TransactionType) => void;
  onSelectBusinessAction: (mode: BusinessTradeMode) => void;
  hasSettingsBadge?: boolean;
}

const DOCK_NOTCH_MASK_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 64'%3E%3Cpath d='M0 0 H12 C34 0 32 36 64 36 C96 36 94 0 116 0 H128 V64 H0 Z' fill='black'/%3E%3C/svg%3E")`;
const DOCK_MASK_IMAGE = `${DOCK_NOTCH_MASK_SVG}, linear-gradient(#000, #000), linear-gradient(#000, #000)`;

export function FloatingBottomDock({
  mobileNavItems,
  activeTab,
  onSelectTab,
  chooserOpen,
  onChooserOpenChange,
  onSelectTransactionType,
  onSelectBusinessAction,
  hasSettingsBadge = false,
}: FloatingBottomDockProps) {
  const fabContextMode = activeTab === 'debts' ? 'business' : 'default';

  const handleSelectNavTab = (tab: AppTabId) => {
    if (chooserOpen) {
      onChooserOpenChange(false);
    }
    onSelectTab(tab);
  };

  return (
    <>
      {/* Desktop Floating Center '+' FAB (Always Pinned at Bottom Center of Workspace) */}
      <div className="max-lg:hidden flex pointer-events-none absolute bottom-5 inset-x-0 justify-center z-40">
        <div className="pointer-events-auto">
          <FloatingActionPillFab
            variant="desktop"
            isOpen={chooserOpen}
            onOpenChange={onChooserOpenChange}
            contextMode={fabContextMode}
            onSelectBusinessAction={onSelectBusinessAction}
            onSelect={onSelectTransactionType}
          />
        </div>
      </div>

      {/* Mobile & Tablet Floating Bottom Curved Notch Navigation Dock */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden absolute bottom-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-lg z-40 h-16"
      >
        {/* Dock Shape Backdrop with Smooth Center Cradle Cutout (Single Masked Surface -> Zero Seams) */}
        <div
          className="pointer-events-none absolute inset-0 z-10 drop-shadow-[0_12px_30px_rgba(15,23,42,0.12)] dark:drop-shadow-[0_16px_36px_rgba(0,0,0,0.62)]"
          aria-hidden="true"
        >
          <div
            className="absolute inset-0 rounded-[26px] liquid-dock-surface"
            style={{
              maskImage: DOCK_MASK_IMAGE,
              WebkitMaskImage: DOCK_MASK_IMAGE,
              maskPosition: 'center top, left top, right top',
              WebkitMaskPosition: 'center top, left top, right top',
              maskSize: '128px 64px, calc(50% - 62px) 100%, calc(50% - 62px) 100%',
              WebkitMaskSize:
                '128px 64px, calc(50% - 62px) 100%, calc(50% - 62px) 100%',
              maskRepeat: 'no-repeat, no-repeat, no-repeat',
              WebkitMaskRepeat: 'no-repeat, no-repeat, no-repeat',
            }}
          />

          {/* Crisp Specular Perimeter Stroke (No Filled Overlap) */}
          <div className="relative h-full w-full flex items-stretch">
            <div className="flex-1 border-l border-t border-b border-white/95 dark:border-white/[0.18] rounded-l-[26px]" />
            <svg viewBox="0 0 128 64" className="w-[128px] h-16 shrink-0" fill="none">
              <path
                d="M 0 0.65 L 12 0.65 C 34 0.65 32 36.25 64 36.25 C 96 36.25 94 0.65 116 0.65 L 128 0.65"
                className="stroke-white/95 dark:stroke-white/[0.2]"
                strokeWidth="1.25"
              />
              <path
                d="M 0 63.35 L 128 63.35"
                className="stroke-white/85 dark:stroke-white/[0.14]"
                strokeWidth="1"
              />
            </svg>
            <div className="flex-1 border-r border-t border-b border-white/95 dark:border-white/[0.18] rounded-r-[26px]" />
          </div>
        </div>

        {/* Borderless Solid Gradient Center '+' FAB & Radial Arc Menu */}
        <FloatingActionPillFab
          variant="mobile"
          isOpen={chooserOpen}
          onOpenChange={onChooserOpenChange}
          contextMode={fabContextMode}
          onSelectBusinessAction={onSelectBusinessAction}
          onSelect={onSelectTransactionType}
        />

        {/* Navigation Items */}
        <div className="relative z-10 h-full flex items-center justify-between px-2">
          <div className="flex-1 flex items-center justify-around">
            {mobileNavItems.slice(0, 2).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNavTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] py-1 text-[10px] min-[390px]:text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'text-[#3B50E8] dark:text-[#60A5FA]'
                      : 'text-[#94A3B8] dark:text-[#8E8E93]'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="w-[74px] shrink-0" aria-hidden="true" />

          <div className="flex-1 flex items-center justify-around">
            {mobileNavItems.slice(2).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const showBadge = item.id === 'settings' && hasSettingsBadge;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNavTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] py-1 text-[10px] min-[390px]:text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'text-[#3B50E8] dark:text-[#60A5FA]'
                      : 'text-[#94A3B8] dark:text-[#8E8E93]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                    {showBadge && (
                      <span
                        className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#FF3B30] ring-2 ring-white dark:ring-[#181C26]"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}
