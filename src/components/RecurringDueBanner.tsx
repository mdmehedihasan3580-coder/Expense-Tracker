import { Check, Repeat, Settings2, SkipForward } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { useTheme } from '../theme/theme';
import { RecurringRule } from '../types/expense';
import { formatNum, formatTaka, MASKED_TAKA } from '../utils/format';
import { glassBadgeStyle } from '../utils/glassBadge';
import { localizeRecurringTitle } from '../utils/localizeRecordText';

interface RecurringDueBannerProps {
  dueRules: RecurringRule[];
  totalRulesCount: number;
  busyRuleId: string | null;
  onApplyRule: (rule: RecurringRule) => Promise<void>;
  onSkipRule: (rule: RecurringRule) => Promise<void>;
  onOpenManager: () => void;
}

export function RecurringDueBanner({
  dueRules,
  totalRulesCount,
  busyRuleId,
  onApplyRule,
  onSkipRule,
  onOpenManager,
}: RecurringDueBannerProps) {
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();

  if (dueRules.length === 0) {
    return (
      <div className="liquid-card rounded-[20px] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
            style={glassBadgeStyle('#3B50E8', '#E0E7FF')}
            aria-hidden="true"
          >
            <Repeat className="w-4 h-4" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
              {t.recurring.sectionTitle}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-num truncate">
              {totalRulesCount === 0
                ? t.recurring.emptyTitle
                : `${formatNum(totalRulesCount, lang)} · ${t.recurring.activeLabel}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenManager}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F5F5F7] liquid-control hover:opacity-90 rounded-full whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Settings2 className="w-3.5 h-3.5 text-[#3B50E8] dark:text-[#60A5FA]" aria-hidden="true" />
          <span>{t.recurring.manageBtn}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="liquid-card rounded-[22px] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
            style={glassBadgeStyle('#3B50E8', '#E0E7FF')}
            aria-hidden="true"
          >
            <Repeat className="w-4 h-4" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
              {t.recurring.dueTitle}
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] font-num truncate">
              {t.recurring.dueSubtitle(formatNum(dueRules.length, lang))}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenManager}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F5F5F7] liquid-control hover:opacity-90 rounded-full whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.recurring.manageBtn}</span>
        </button>
      </div>

      <div className="space-y-2">
        {dueRules.map((rule) => {
          const isBusy = busyRuleId === rule.id;
          const isIncome = rule.type === 'income';
          return (
            <div
              key={rule.id}
              className="liquid-subcard rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                  {localizeRecurringTitle(rule, lang, t)}
                </p>
                <p className="text-xs font-num text-[#64748B] dark:text-[#94A3B8] truncate">
                  <span
                    className={`whitespace-nowrap ${
                      hideAmounts ? 'text-[11px] sm:text-xs tracking-tight' : ''
                    } ${
                      isIncome
                        ? 'text-[#16A34A] dark:text-[#4ADE80] font-semibold'
                        : 'text-[#EF4444] dark:text-[#F87171] font-semibold'
                    }`}
                  >
                    {hideAmounts
                      ? MASKED_TAKA
                      : formatTaka(rule.amount, lang, true, rule.type)}
                  </span>
                  {' · '}
                  {t.paymentMethods[rule.paymentMethod]}
                  {' · '}
                  {t.recurring.dayOption(formatNum(rule.dayOfMonth, lang))}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onSkipRule(rule)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white bg-white/60 dark:bg-white/[0.06] rounded-full transition-colors cursor-pointer disabled:opacity-50"
                >
                  <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.recurring.skipBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onApplyRule(rule)}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#16A34A] hover:bg-[#15803D] rounded-full transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.recurring.applyNowBtn}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
