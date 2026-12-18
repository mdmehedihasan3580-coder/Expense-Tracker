import { Briefcase, Layers, User } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { ViewScope } from '../types/expense';

interface ScopeSwitchProps {
  scope: ViewScope;
  onChange: (scope: ViewScope) => void;
  compact?: boolean;
}

const CYCLE_ORDER: ViewScope[] = ['personal', 'business', 'both'];

export function ScopeSwitch({
  scope,
  onChange,
  compact = false,
}: ScopeSwitchProps) {
  const { lang, t } = useI18n();

  const handleCycle = () => {
    const idx = CYCLE_ORDER.indexOf(scope);
    const next = CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
    onChange(next);
  };

  const config =
    scope === 'personal'
      ? {
          Icon: User,
          label: t.scope.personal,
          shortLabel: t.scope.personal,
          stepNum: lang === 'bn' ? '১/৩' : '1/3',
          styleClass:
            'liquid-control text-[#0F172A] dark:text-[#F5F5F7]',
          iconWrapClass:
            'bg-[#DCFCE7] dark:bg-[#16A34A]/25 text-[#16A34A] dark:text-[#4ADE80]',
        }
      : scope === 'business'
        ? {
            Icon: Briefcase,
            label: t.scope.business,
            shortLabel: t.scope.business,
            stepNum: lang === 'bn' ? '২/৩' : '2/3',
            styleClass:
              'relative liquid-fab bg-[#14171F] dark:bg-[#2C313F] text-white',
            iconWrapClass: 'bg-white/15 text-[#FBBF24]',
          }
        : {
            Icon: Layers,
            label: t.scope.both,
            shortLabel: t.scope.bothShort,
            stepNum: lang === 'bn' ? '৩/৩' : '3/3',
            styleClass: 'relative liquid-fab bg-[#3B50E8] text-white',
            iconWrapClass: 'bg-white/20 text-white',
          };

  const Icon = config.Icon;

  return (
    <button
      type="button"
      onClick={handleCycle}
      title={t.scope.cycleTooltip}
      aria-label={`${t.scope.label}: ${config.label}`}
      className={`inline-flex items-center rounded-full shadow-2xs transition-all duration-200 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'h-9 pl-1.5 pr-3 gap-1.5 text-xs' : 'h-9 pl-1.5 pr-3.5 gap-2 text-xs'
      } font-semibold ${config.styleClass}`}
    >
      <span
        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${config.iconWrapClass}`}
        aria-hidden="true"
      >
        <Icon className="w-3.5 h-3.5" />
      </span>
      <span>{compact ? config.shortLabel : config.label}</span>
      <span
        className={`font-num text-[10px] font-medium opacity-70 ${
          compact ? 'max-[379px]:hidden inline' : 'inline'
        }`}
      >
        {config.stepNum}
      </span>
    </button>
  );
}
