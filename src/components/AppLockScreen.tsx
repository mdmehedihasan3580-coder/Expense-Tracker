import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint, Lock, ScanFace } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  authenticateWithBiometric,
  BiometricCapability,
  verifyAppPin,
} from '../services/securityService';
import { AmbientBackdrop } from './layout/AmbientBackdrop';

interface AppLockScreenProps {
  biometricEnabled: boolean;
  biometricCapability: BiometricCapability;
  onUnlock: () => void;
  onForgotPinReset: () => Promise<void>;
}

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

export function AppLockScreen({
  biometricEnabled,
  biometricCapability,
  onUnlock,
  onForgotPinReset,
}: AppLockScreenProps) {
  const { t } = useI18n();
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [checking, setChecking] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [confirmForgot, setConfirmForgot] = useState(false);
  const [resetting, setResetting] = useState(false);
  const autoPromptDoneRef = useRef(false);

  const canUseBiometric = biometricEnabled && biometricCapability.available;

  const triggerBiometric = useCallback(async () => {
    if (!canUseBiometric || biometricBusy || checking) return;
    setBiometricBusy(true);
    setErrorMsg(null);
    try {
      const ok = await authenticateWithBiometric({
        title: t.settings.biometricPromptTitle,
        subtitle: t.settings.biometricPromptSubtitle,
        reason: t.settings.biometricPromptReason,
        cancelText: t.ledger.cancel,
      });
      if (ok) {
        onUnlock();
      }
    } finally {
      setBiometricBusy(false);
    }
  }, [
    canUseBiometric,
    biometricBusy,
    checking,
    t.settings.biometricPromptTitle,
    t.settings.biometricPromptSubtitle,
    t.settings.biometricPromptReason,
    t.ledger.cancel,
    onUnlock,
  ]);

  useEffect(() => {
    if (canUseBiometric && !autoPromptDoneRef.current) {
      autoPromptDoneRef.current = true;
      const timer = window.setTimeout(() => {
        void triggerBiometric();
      }, 180);
      return () => window.clearTimeout(timer);
    }
  }, [canUseBiometric, triggerBiometric]);

  const submitPin = useCallback(
    async (candidate: string) => {
      if (checking) return;
      setChecking(true);
      try {
        const ok = await verifyAppPin(candidate);
        if (ok) {
          setPin('');
          setErrorMsg(null);
          onUnlock();
        } else {
          setFailedAttempts((n) => n + 1);
          setErrorMsg(t.settings.pinWrongErr);
          setPin('');
        }
      } finally {
        setChecking(false);
      }
    },
    [checking, onUnlock, t.settings.pinWrongErr]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (checking || pin.length >= 4) return;
      setErrorMsg(null);
      const next = `${pin}${digit}`;
      setPin(next);
      if (next.length === 4) {
        void submitPin(next);
      }
    },
    [checking, pin, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (checking) return;
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  }, [checking]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmForgot) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmForgot, handleDigit, handleBackspace]);

  const BiometricIcon =
    biometricCapability.kind === 'face' ? ScanFace : Fingerprint;

  return (
    <div
      className="fixed inset-0 z-[100] liquid-lock-canvas overflow-hidden flex flex-col items-center justify-center px-6 pt-[max(1.5rem,var(--app-safe-top))] pb-[max(1.5rem,var(--app-safe-bottom))] select-none"
      role="dialog"
      aria-modal="true"
      aria-label={t.settings.lockTitle}
    >
      <AmbientBackdrop variant="lock" />

      <div className="relative z-10 w-full max-w-[320px] flex flex-col items-center text-center">
        {/* Lock Emblem */}
        <div className="w-12 h-12 rounded-2xl lock-glass-key flex items-center justify-center text-[#007AFF] dark:text-[#60A5FA] mb-4">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>

        <h1 className="text-xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
          {t.settings.lockTitle}
        </h1>
        <p className="text-xs text-[#6E6E73] dark:text-[#98A2B3] mt-1">
          {t.settings.lockSubtitle}
        </p>

        {/* 4 PIN Dots */}
        <div
          className="flex items-center justify-center gap-4 my-7"
          aria-hidden="true"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border-[1.5px] transition-all duration-150 ${
                  filled
                    ? 'bg-[#1D1D1F] dark:bg-white border-[#1D1D1F] dark:border-white scale-110 shadow-[0_0_10px_rgba(255,255,255,0.45)]'
                    : errorMsg
                      ? 'border-[#EF4444] dark:border-[#FF453A] bg-transparent'
                      : 'border-black/30 dark:border-white/45 bg-transparent'
                }`}
              />
            );
          })}
        </div>

        <div className="min-h-[20px] mb-3">
          {errorMsg && (
            <p className="text-xs font-medium text-[#EF4444] dark:text-[#FF6961]">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Liquid Glass Tactile Numeric Keypad */}
        <div className="grid grid-cols-3 gap-x-6 gap-y-4 w-full max-w-[264px]">
          {KEYPAD_ROWS.flat().map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={checking}
              onClick={() => handleDigit(digit)}
              className="lock-glass-key w-[74px] h-[74px] mx-auto rounded-full font-num text-[26px] font-medium text-[#1D1D1F] dark:text-white active:scale-95 transition-[transform,opacity] duration-150 flex items-center justify-center cursor-pointer"
            >
              {digit}
            </button>
          ))}

          {/* Bottom-left: Biometric button (when enabled) or empty spacer */}
          <div className="flex items-center justify-center">
            {canUseBiometric && (
              <button
                type="button"
                disabled={biometricBusy || checking}
                onClick={() => void triggerBiometric()}
                aria-label={t.settings.lockBiometricBtn}
                title={t.settings.lockBiometricBtn}
                className="lock-glass-key lock-glass-key-accent w-[74px] h-[74px] rounded-full text-[#007AFF] dark:text-[#60A5FA] active:scale-95 transition-[transform,opacity] duration-150 flex items-center justify-center cursor-pointer"
              >
                <BiometricIcon className="w-6 h-6" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* 0 */}
          <button
            type="button"
            disabled={checking}
            onClick={() => handleDigit('0')}
            className="lock-glass-key w-[74px] h-[74px] mx-auto rounded-full font-num text-[26px] font-medium text-[#1D1D1F] dark:text-white active:scale-95 transition-[transform,opacity] duration-150 flex items-center justify-center cursor-pointer"
          >
            0
          </button>

          {/* Backspace */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              disabled={checking || pin.length === 0}
              onClick={handleBackspace}
              aria-label="Backspace"
              className="w-[74px] h-[74px] rounded-full text-[#6E6E73] dark:text-[#CBD5E1] hover:text-[#1D1D1F] dark:hover:text-white active:scale-95 disabled:opacity-30 transition-all flex items-center justify-center cursor-pointer"
            >
              <Delete className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Forgot PIN safety option after 3 failed attempts */}
        {failedAttempts >= 3 && !confirmForgot && (
          <button
            type="button"
            onClick={() => setConfirmForgot(true)}
            className="mt-6 text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer"
          >
            {t.settings.lockForgotBtn}
          </button>
        )}

        {confirmForgot && (
          <div className="mt-6 p-4 rounded-2xl liquid-modal space-y-3 text-left">
            <p className="text-xs text-[#6E6E73] dark:text-[#CBD5E1] leading-relaxed">
              {t.settings.lockForgotDesc}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmForgot(false)}
                className="px-3 py-1.5 text-xs font-medium text-[#1D1D1F] dark:text-[#E5E5EA] bg-black/[0.05] dark:bg-white/[0.08] rounded-lg cursor-pointer"
              >
                {t.ledger.cancel}
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={async () => {
                  setResetting(true);
                  try {
                    await onForgotPinReset();
                  } finally {
                    setResetting(false);
                  }
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#EF4444] dark:bg-[#FF453A] rounded-lg cursor-pointer"
              >
                {t.settings.lockForgotConfirmBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
