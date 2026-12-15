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
}

export function FloatingBottomDock({
  mobileNavItems,
  activeTab,
  onSelectTab,
  chooserOpen,
  onChooserOpenChange,
  onSelectTransactionType,
  onSelectBusinessAction,
}: FloatingBottomDockProps) {
  const fabContextMode = activeTab === 'debts' ? 'business' : 'default';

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
        {/* Dock Shape Backdrop with Smooth Center Cradle Cutout (z-10 masks bottom of z-[5] radial arc) */}
        <div
          className="pointer-events-none absolute inset-0 z-10 flex items-stretch drop-shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
          aria-hidden="true"
        >
          <div className="flex-1 bg-white rounded-l-[26px] -mr-px" />
          <svg
            viewBox="0 0 128 64"
            className="w-[128px] h-16 shrink-0"
            fill="none"
          >
            <path
              d="M 0 0 L 12 0 C 34 0 32 36 64 36 C 96 36 94 0 116 0 L 128 0 L 128 64 L 0 64 Z"
              fill="#FFFFFF"
            />
          </svg>
          <div className="flex-1 bg-white rounded-r-[26px] -ml-px" />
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
                  onClick={() => onSelectTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] py-1 text-[10px] min-[390px]:text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active ? 'text-[#3B50E8]' : 'text-[#94A3B8]'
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
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] py-1 text-[10px] min-[390px]:text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active ? 'text-[#3B50E8]' : 'text-[#94A3B8]'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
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
