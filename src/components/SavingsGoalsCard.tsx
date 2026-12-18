import { useState } from 'react';
import { Calendar, CheckCircle2, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { useTheme } from '../theme/theme';
import { SavingsGoal } from '../types/expense';
import {
  formatDateLabel,
  formatNum,
  formatTaka,
  MASKED_TAKA,
} from '../utils/format';
import { glassBadgeStyle } from '../utils/glassBadge';

interface SavingsGoalsCardProps {
  goals: SavingsGoal[];
  onAddNew: () => void;
  onDeposit: (goal: SavingsGoal) => void;
  onWithdraw: (goal: SavingsGoal) => void;
  onDeleteGoal: (goalId: string) => Promise<void>;
}

export function SavingsGoalsCard({
  goals,
  onAddNew,
  onDeposit,
  onWithdraw,
  onDeleteGoal,
}: SavingsGoalsCardProps) {
  const { lang, t } = useI18n();
  const { hideAmounts } = useTheme();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  return (
    <div className="liquid-card rounded-[22px] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
            style={glassBadgeStyle('#10B981', '#D1FAE5')}
            aria-hidden="true"
          >
            <PiggyBank className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
            {t.savings.sectionTitle}
          </h2>
        </div>

        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#10B981] hover:bg-[#059669] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.savings.addBtn}</span>
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="liquid-subcard rounded-2xl p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
            {t.savings.emptyTitle}
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
            {t.savings.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {goals.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
            const completed = goal.savedAmount >= goal.targetAmount;
            const isConfirming = confirmId === goal.id;
            const isDeleting = deletingId === goal.id;

            return (
              <div
                key={goal.id}
                className="liquid-subcard rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
                      style={glassBadgeStyle(goal.color)}
                      aria-hidden="true"
                    >
                      <PiggyBank className="w-4 h-4" strokeWidth={1.9} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                        {goal.title}
                      </p>
                      {goal.targetDate && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-num text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                          <Calendar className="w-3 h-3" aria-hidden="true" />
                          <span>{formatDateLabel(goal.targetDate, lang)}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {isConfirming ? (
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={async () => {
                          setDeletingId(goal.id);
                          try {
                            await onDeleteGoal(goal.id);
                            setConfirmId(null);
                          } finally {
                            setDeletingId(null);
                          }
                        }}
                        className="px-2 py-1 text-[11px] font-semibold text-white bg-[#EF4444] rounded-full cursor-pointer"
                      >
                        {t.ledger.confirmDelete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="px-2 py-1 text-[11px] text-[#64748B] dark:text-[#94A3B8] cursor-pointer"
                      >
                        {t.ledger.cancel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(goal.id)}
                      aria-label={t.ledger.deleteBtn}
                      className="p-1.5 text-[#94A3B8] hover:text-[#EF4444] dark:hover:text-[#F87171] rounded-full transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div
                    className={`flex items-center justify-between gap-2 font-num ${
                      hideAmounts ? 'text-[10.5px] sm:text-xs tracking-tight' : 'text-xs'
                    }`}
                  >
                    <span className="font-bold text-[#0F172A] dark:text-[#F5F5F7] whitespace-nowrap">
                      {hideAmounts
                        ? MASKED_TAKA
                        : formatTaka(goal.savedAmount, lang)}{' '}
                      <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">
                        /{' '}
                        {hideAmounts
                          ? MASKED_TAKA
                          : formatTaka(goal.targetAmount, lang)}
                      </span>
                    </span>
                    <span className="font-semibold shrink-0" style={{ color: goal.color }}>
                      {formatNum(pct, lang)}%
                    </span>
                  </div>

                  <div className="w-full h-2 bg-black/[0.06] dark:bg-white/[0.08] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(pct > 0 ? 4 : 0, pct)}%`,
                        backgroundColor: goal.color,
                      }}
                    />
                  </div>

                  <div
                    className={`flex items-center justify-between gap-2 font-num ${
                      hideAmounts ? 'text-[10.5px] sm:text-[11px] tracking-tight' : 'text-[11px]'
                    }`}
                  >
                    {completed ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.savings.completedBadge}</span>
                      </span>
                    ) : (
                      <span className="text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                        {t.savings.remainingLabel}:{' '}
                        {hideAmounts ? MASKED_TAKA : formatTaka(remaining, lang)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onDeposit(goal)}
                    className="flex-1 py-1.5 text-xs font-semibold text-[#16A34A] dark:text-[#4ADE80] bg-[#DCFCE7]/80 dark:bg-[#16A34A]/15 hover:opacity-90 rounded-full transition-opacity cursor-pointer"
                  >
                    {t.savings.depositBtn}
                  </button>
                  <button
                    type="button"
                    disabled={goal.savedAmount <= 0}
                    onClick={() => onWithdraw(goal)}
                    className="flex-1 py-1.5 text-xs font-semibold text-[#64748B] dark:text-[#CBD5E1] bg-black/[0.05] dark:bg-white/[0.08] hover:opacity-90 disabled:opacity-40 rounded-full transition-opacity cursor-pointer"
                  >
                    {t.savings.withdrawBtn}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
