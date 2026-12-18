import { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { verifyAppPin } from '../services/securityService';
import { glassBadgeStyle } from '../utils/glassBadge';

export type PinModalMode = 'setup' | 'change' | 'disable';

interface PinSetupModalProps {
  mode: PinModalMode | null;
  onClose: () => void;
  onSaveNewPin: (pin: string) => Promise<void>;
  onConfirmDisable: () => Promise<void>;
}

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

export function PinSetupModal({
  mode,
  onClose,
  onSaveNewPin,
  onConfirmDisable,
}: PinSetupModalProps) {
  const { t } = useI18n();
  const [step, setStep] = useState<'verify' | 'enter' | 'confirm'>('enter');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!mode) return;
    setPin('');
    setFirstPin('');
    setErrorMsg(null);
    setBusy(false);
    setStep(mode === 'setup' ? 'enter' : 'verify');
  }, [mode]);

  const handleCompletePin = useCallback(
    async (completed: string) => {
      if (!mode || busy) return;
      if (step === 'verify') {
        setBusy(true);
        try {
          const valid = await verifyAppPin(completed);
          if (!valid) {
            setErrorMsg(t.settings.pinWrongErr);
            setPin('');
            return;
          }
          if (mode === 'disable') {
            await onConfirmDisable();
            onClose();
            return;
          }
          setPin('');
          setErrorMsg(null);
          setStep('enter');
        } finally {
          setBusy(false);
        }
        return;
      }

      if (step === 'enter') {
        setFirstPin(completed);
        setPin('');
        setErrorMsg(null);
        setStep('confirm');
        return;
      }

      if (completed !== firstPin) {
        setErrorMsg(t.settings.pinMismatchErr);
        setPin('');
        setFirstPin('');
        setStep('enter');
        return;
      }

      setBusy(true);
      try {
        await onSaveNewPin(completed);
        onClose();
      } finally {
        setBusy(false);
      }
    },
    [
      mode,
      busy,
      step,
      firstPin,
      t.settings.pinWrongErr,
      t.settings.pinMismatchErr,
      onConfirmDisable,
      onSaveNewPin,
      onClose,
    ]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (busy || pin.length >= 4) return;
      setErrorMsg(null);
      const next = `${pin}${digit}`;
      setPin(next);
      if (next.length === 4) {
        void handleCompletePin(next);
      }
    },
    [busy, pin, handleCompletePin]
  );

  const handleBackspace = useCallback(() => {
    if (busy) return;
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  }, [busy]);

  useEffect(() => {
    if (!mode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      } else if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, busy, onClose, handleDigit, handleBackspace]);

  if (!mode) return null;

  const heading =
    step === 'verify'
      ? mode === 'disable'
        ? t.settings.pinDisableTitle
        : t.settings.pinVerifyCurrentTitle
      : step === 'confirm'
        ? t.settings.pinConfirmTitle
        : mode === 'change'
          ? t.settings.pinChangeTitle
          : t.settings.pinSetupTitle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/25 dark:bg-black/60 backdrop-blur-md px-4 pt-[max(1rem,var(--app-safe-top))] pb-[max(1rem,var(--app-safe-bottom))]"
      onClick={() => !busy && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div
        className="w-full max-w-[340px] liquid-modal rounded-[28px] p-6 select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div
            className="w-9 h-9 rounded-xl liquid-icon-badge flex items-center justify-center shrink-0"
            style={glassBadgeStyle('#007AFF', '#DBEAFE')}
            aria-hidden="true"
          >
            <Lock className="w-4 h-4" strokeWidth={1.9} />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={t.modal.close}
            className="p-2 text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2 className="text-center text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
          {heading}
        </h2>

        {/* 4 PIN Dots */}
        <div className="flex items-center justify-center gap-4 my-6" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border transition-all duration-150 ${
                  filled
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF] border-[#0071E3] dark:border-[#0A84FF] scale-110'
                    : errorMsg
                      ? 'border-[#EF4444] dark:border-[#FF453A]'
                      : 'border-black/25 dark:border-white/25'
                }`}
              />
            );
          })}
        </div>

        <div className="min-h-[18px] mb-3 text-center">
          {errorMsg && (
            <p className="text-xs font-medium text-[#EF4444] dark:text-[#FF6961]">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-x-4 gap-y-3 max-w-[236px] mx-auto">
          {KEYPAD_ROWS.flat().map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={busy}
              onClick={() => handleDigit(digit)}
              className="lock-glass-key w-16 h-16 mx-auto rounded-full active:scale-95 font-num text-xl font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition-[transform,opacity] flex items-center justify-center cursor-pointer"
            >
              {digit}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDigit('0')}
            className="lock-glass-key w-16 h-16 mx-auto rounded-full active:scale-95 font-num text-xl font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition-[transform,opacity] flex items-center justify-center cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            disabled={busy || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Backspace"
            className="w-16 h-16 mx-auto rounded-full text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white active:scale-95 disabled:opacity-35 transition-all flex items-center justify-center cursor-pointer"
          >
            <Delete className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
