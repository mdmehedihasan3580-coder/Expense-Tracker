import { Calendar, Search } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { ViewScope } from '../../types/expense';
import { formatCycleLabel } from '../../utils/format';
import { ScopeSwitch } from '../ScopeSwitch';
import { AppTabId } from './DesktopSidebar';

interface TopHeaderProps {
  activeTab: AppTabId;
  activeTabLabel: string;
  greetingText: string;
  greetingSubtitle?: string;
  scopeSubtitle: string;
  showScopeSwitch: boolean;
  viewScope: ViewScope;
  onScopeChange: (scope: ViewScope) => void;
  selectedMonth: string;
  monthOptions: string[];
  monthStartDay?: number;
  onMonthChange: (month: string) => void;
  globalSearch: string;
  onSearchChange: (query: string) => void;
  userInitial: string;
  onOpenSettings: () => void;
}

export function TopHeader({
  activeTab,
  activeTabLabel,
  greetingText,
  scopeSubtitle,
  showScopeSwitch,
  viewScope,
  onScopeChange,
  selectedMonth,
  monthOptions,
  monthStartDay = 1,
  onMonthChange,
  globalSearch,
  onSearchChange,
  userInitial,
  onOpenSettings,
}: TopHeaderProps) {
  const { lang, t } = useI18n();

  return (
    <>
      {/* Desktop Single-Row Top Bar */}
      <header className="max-lg:hidden flex items-center justify-between gap-4 max-w-6xl w-full mx-auto px-6 xl:px-8 pt-6 pb-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h1 className="text-2xl xl:text-[28px] font-bold tracking-tight text-[#0F172A] dark:text-[#F5F5F7] truncate">
            {activeTab === 'home' ? greetingText : activeTabLabel}
          </h1>
          {showScopeSwitch && (
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
              {scopeSubtitle}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 xl:gap-2.5 shrink-0">
          {showScopeSwitch && (
            <ScopeSwitch scope={viewScope} onChange={onScopeChange} />
          )}

          <div className="relative shrink-0">
            <Calendar
              className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10"
              aria-hidden="true"
            />
            <select
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              aria-label={t.header.selectMonth}
              className="h-9 pl-8 pr-3.5 text-xs font-medium text-[#0F172A] dark:text-[#F5F5F7] liquid-control rounded-full focus:outline-none cursor-pointer"
            >
              {monthOptions.map((mk) => (
                <option key={mk} value={mk}>
                  {formatCycleLabel(mk, lang, monthStartDay)}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-36 xl:w-56 shrink-0">
            <Search
              className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.header.searchPlaceholder}
              aria-label={t.ledger.searchLabel}
              className="w-full h-9 !min-h-0 pl-9 pr-3.5 text-xs text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] liquid-control rounded-full focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.nav.settings}
            className="relative w-9 h-9 rounded-full liquid-fab bg-[#14171F] dark:bg-[#F5F5F7] text-white dark:text-[#0F172A] text-xs font-semibold flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90 transition-opacity shadow-[0_6px_16px_rgba(15,23,42,0.18)] dark:shadow-[0_6px_18px_rgba(255,255,255,0.18)]"
          >
            {userInitial}
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Header with Safe-Area Top Inset */}
      <header className="lg:hidden px-4 sm:px-6 pt-[max(1.125rem,calc(var(--app-safe-top)+0.5rem))] pb-3 max-w-6xl w-full mx-auto flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#F5F5F7] truncate">
            {activeTab === 'home' ? t.brand : activeTabLabel}
          </h1>
          {showScopeSwitch && (
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
              {scopeSubtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {showScopeSwitch && (
            <ScopeSwitch
              scope={viewScope}
              onChange={onScopeChange}
              compact
            />
          )}

          <div className="relative">
            <select
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              aria-label={t.header.selectMonth}
              className="w-9 h-9 opacity-0 absolute inset-0 cursor-pointer z-10"
            >
              {monthOptions.map((mk) => (
                <option key={mk} value={mk}>
                  {formatCycleLabel(mk, lang, monthStartDay)}
                </option>
              ))}
            </select>
            <div className="w-9 h-9 rounded-full liquid-control flex items-center justify-center text-[#0F172A] dark:text-[#F5F5F7]">
              <Calendar className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
