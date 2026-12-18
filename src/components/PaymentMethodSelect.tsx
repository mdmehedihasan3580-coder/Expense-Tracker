import { useEffect } from 'react';
import {
  Banknote,
  Check,
  ChevronDown,
  CreditCard,
  Landmark,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { PAYMENT_METHODS, PaymentMethod } from '../types/expense';

import { glassBadgeStyle } from '../utils/glassBadge';

interface MethodVisualMeta {
  bgTint: string;
  iconColor: string;
  Icon: typeof Banknote;
}

const METHOD_VISUALS: Record<PaymentMethod, MethodVisualMeta> = {
  cash: { bgTint: '#DCFCE7', iconColor: '#16A34A', Icon: Banknote },
  bkash: { bgTint: '#FCE7F3', iconColor: '#DB2777', Icon: Smartphone },
  nagad: { bgTint: '#FFEAD5', iconColor: '#EA580C', Icon: Zap },
  card: { bgTint: '#DBEAFE', iconColor: '#2563EB', Icon: CreditCard },
  bank: { bgTint: '#E0E7FF', iconColor: '#4F46E5', Icon: Landmark },
};

export function PaymentMethodIcon({
  method,
  size = 'md',
}: {
  method: PaymentMethod;
  size?: 'xs' | 'md';
}) {
  const meta = METHOD_VISUALS[method] ?? METHOD_VISUALS.cash;
  const Icon = meta.Icon;
  const boxSize = size === 'xs' ? 'w-5 h-5' : 'w-10 h-10';
  const iconSize = size === 'xs' ? 'w-3 h-3' : 'w-[18px] h-[18px]';

  return (
    <span
      className={`${boxSize} rounded-full liquid-icon-badge flex items-center justify-center shrink-0`}
      style={glassBadgeStyle(meta.iconColor, meta.bgTint)}
      aria-hidden="true"
    >
      <Icon className={iconSize} strokeWidth={1.9} />
    </span>
  );
}

interface PaymentMethodSelectProps {
  id?: string;
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PaymentMethodSelect({
  id = 'expense-method',
  value,
  onChange,
  isOpen,
  onOpenChange,
}: PaymentMethodSelectProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onOpenChange]);

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={() => onOpenChange(true)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className="w-full px-2.5 py-2 text-xs text-[#0F172A] dark:text-[#F5F5F7] liquid-subcard hover:brightness-105 rounded-xl flex items-center justify-between gap-2 transition-all cursor-pointer focus:outline-none"
      >
        <span className="flex items-center gap-2 min-w-0">
          <PaymentMethodIcon method={value} size="xs" />
          <span className="font-medium truncate">{t.paymentMethods[value]}</span>
        </span>
        <ChevronDown
          className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8] shrink-0"
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#0F172A]/20 dark:bg-black/55 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
          onClick={(e) => {
            e.stopPropagation();
            onOpenChange(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={t.modal.methodLabel}
        >
          <div
            className="liquid-modal rounded-[28px] w-full max-w-sm overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
              <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7]">
                {t.modal.methodLabel}
              </h3>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label={t.modal.close}
                className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div role="listbox" className="p-3 space-y-1.5 overflow-y-auto scroll-touch">
              {PAYMENT_METHODS.map((pm) => {
                const selected = value === pm.key;
                return (
                  <button
                    key={pm.key}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onChange(pm.key);
                      onOpenChange(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl transition-all cursor-pointer ${
                      selected
                        ? 'liquid-subcard'
                        : 'hover:bg-white/50 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <PaymentMethodIcon method={pm.key} size="md" />
                      <span
                        className={`text-sm truncate ${
                          selected
                            ? 'font-semibold text-[#0F172A] dark:text-white'
                            : 'font-medium text-[#334155] dark:text-[#CBD5E1]'
                        }`}
                      >
                        {t.paymentMethods[pm.key]}
                      </span>
                    </span>

                    {selected && (
                      <span className="w-6 h-6 rounded-full bg-[#14171F] dark:bg-[#0A84FF] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
