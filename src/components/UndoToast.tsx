import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { formatNum } from '../utils/format';

interface UndoToastProps {
  toastKey: string;
  message: string;
  durationMs?: number;
  onUndo: () => Promise<void>;
  onDismiss: () => void;
}

export function UndoToast({
  toastKey,
  message,
  durationMs = 6000,
  onUndo,
  onDismiss,
}: UndoToastProps) {
  const { lang, t } = useI18n();
  const [undoing, setUndoing] = useState(false);
  const [entered, setEntered] = useState(false);
  const [barStarted, setBarStarted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(1, Math.ceil(durationMs / 1000))
  );

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const undoingRef = useRef(undoing);
  undoingRef.current = undoing;

  useEffect(() => {
    setEntered(false);
    setBarStarted(false);
    setUndoing(false);

    const startTime = Date.now();
    setSecondsLeft(Math.max(1, Math.ceil(durationMs / 1000)));

    const raf1 = window.requestAnimationFrame(() => {
      setEntered(true);
      window.requestAnimationFrame(() => setBarStarted(true));
    });

    const interval = window.setInterval(() => {
      if (undoingRef.current) return;
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, durationMs - elapsed);
      setSecondsLeft(Math.max(0, Math.ceil(remaining / 1000)));
    }, 150);

    const timer = window.setTimeout(() => {
      if (!undoingRef.current) {
        onDismissRef.current();
      }
    }, durationMs);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, [toastKey, durationMs]);

  const handleUndo = async () => {
    if (undoing) return;
    setUndoing(true);
    try {
      await onUndo();
    } finally {
      setUndoing(false);
      onDismissRef.current();
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[max(0.75rem,calc(var(--app-safe-top)+0.55rem))] inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[70] flex justify-center pointer-events-none"
    >
      <div
        className={`pointer-events-auto liquid-modal rounded-2xl overflow-hidden shadow-[0_14px_34px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_38px_rgba(0,0,0,0.65)] w-full max-w-md transition-all duration-300 apple-spring ${
          entered
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 -translate-y-7 scale-[0.96]'
        }`}
      >
        <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center min-w-[2.1rem] h-7 px-2 rounded-full bg-[#3B50E8]/12 dark:bg-[#0A84FF]/20 text-[#3B50E8] dark:text-[#60A5FA] font-num text-xs font-bold shrink-0">
              {t.undo.secondsLeft(formatNum(secondsLeft, lang))}
            </span>
            <p className="text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F5F5F7] truncate">
              {message}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void handleUndo()}
              disabled={undoing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#3B50E8] dark:bg-[#0A84FF] hover:opacity-90 disabled:opacity-60 rounded-full transition-all cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.undo.undoBtn}</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              disabled={undoing}
              aria-label={t.modal.close}
              className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white rounded-full transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="h-1 w-full bg-black/[0.06] dark:bg-white/[0.08]">
          <div
            className="h-full bg-[#3B50E8] dark:bg-[#0A84FF]"
            style={{
              width: barStarted ? '0%' : '100%',
              transition: `width ${durationMs}ms linear`,
            }}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
