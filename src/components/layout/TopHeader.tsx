import { Calendar, Search } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { ViewScope } from '../../types/expense';
import { formatMonthLabel } from '../../utils/format';
import { ScopeSwitch } from '../ScopeSwitch';
import { AppTabId } from './DesktopSidebar';

interface TopHeaderProps {
  activeTab: AppTabId;
  activeTabLabel: string;
  greetingText: string;
  greetingSubtitle: string;
  scopeSubtitle: string;
  showScopeSwitch: boolean;
  viewScope: ViewScope;
  onScopeChange: (scope: ViewScope) => void;
  selectedMonth: string;
  monthOptions: string[];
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
  greetingSubtitle,
  scopeSubtitle,
  showScopeSwitch,
  viewScope,
  onScopeChange,
  selectedMonth,
  monthOptions,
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
          <h1 className="text-2xl xl:text-[28px] font-bold tracking-tight text-[#0F172A] truncate">
            {activeTab === 'home' ? greetingText : activeTabLabel}
          </h1>
          <p className="text-sm text-[#64748B] truncate">
            {activeTab === 'home' ? greetingSubtitle : scopeSubtitle}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 xl:gap-2.5 shrink-0">
          {showScopeSwitch && (
            <ScopeSwitch scope={viewScope} onChange={onScopeChange} />
          )}

          <div className="relative shrink-0">
            <Calendar
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <select
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              aria-label={t.header.selectMonth}
              className="h-9 pl-8 pr-3.5 text-xs font-medium text-[#0F172A] bg-white border border-black/[0.06] rounded-full focus:outline-none focus:border-[#2563EB] cursor-pointer shadow-2xs"
            >
              {monthOptions.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthLabel(mk, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-36 xl:w-56 shrink-0">
            <Search
              className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.header.searchPlaceholder}
              aria-label={t.ledger.searchLabel}
              className="w-full h-9 !min-h-0 pl-9 pr-3.5 text-xs text-[#0F172A] bg-white border border-black/[0.06] rounded-full focus:outline-none focus:border-[#2563EB] shadow-2xs"
            />
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.nav.settings}
            className="w-9 h-9 rounded-full bg-[#14171F] text-white text-xs font-semibold flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
          >
            {userInitial}
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Header with Safe-Area Top Inset */}
      <header className="lg:hidden px-4 sm:px-6 pt-[max(1.125rem,calc(var(--app-safe-top)+0.5rem))] pb-3 max-w-6xl w-full mx-auto flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A] truncate">
            {activeTab === 'home' ? t.brand : activeTabLabel}
          </h1>
          <p className="text-[11px] text-[#64748B] mt-0.5 truncate">
            {scopeSubtitle}
          </p>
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
                  {formatMonthLabel(mk, lang)}
                </option>
              ))}
            </select>
            <div className="w-9 h-9 rounded-full bg-white border border-black/[0.06] flex items-center justify-center text-[#0F172A] shadow-2xs">
              <Calendar className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
