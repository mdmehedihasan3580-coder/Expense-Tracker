import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Plus,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { BusinessTradeMode, TransactionType } from '../types/expense';

export type FabActionKey = TransactionType | BusinessTradeMode;

interface FloatingActionPillFabProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (type: TransactionType) => void;
  contextMode?: 'default' | 'business';
  onSelectBusinessAction?: (mode: BusinessTradeMode) => void;
  variant: 'mobile' | 'desktop';
}

interface RadialOptionConfig {
  key: FabActionKey;
  label: string;
  dx: number;
  dy: number;
  staggerMs: number;
  gradientClass: string;
  shadowStyle: string;
  Icon: typeof ArrowUpRight;
}

export function FloatingActionPillFab({
  isOpen,
  onOpenChange,
  onSelect,
  contextMode = 'default',
  onSelectBusinessAction,
  variant,
}: FloatingActionPillFabProps) {
  const { t } = useI18n();
  const [isPressing, setIsPressing] = useState(false);
  const [hoveredOption, setHoveredOption] = useState<FabActionKey | null>(null);

  const holdTimerRef = useRef<number | null>(null);
  const pressStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const didHoldOpenRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const hoveredOptionRef = useRef<FabActionKey | null>(null);
  const optionRefs = useRef<Partial<Record<FabActionKey, HTMLButtonElement | null>>>({});

  const options: RadialOptionConfig[] =
    contextMode === 'business'
      ? [
          {
            key: 'buy',
            label: t.businessTrade.buyFabLabel,
            dx: -48,
            dy: -58,
            staggerMs: 0,
            gradientClass: 'bg-gradient-to-br from-[#FB7185] to-[#F43F5E]',
            shadowStyle: '0 8px 22px rgba(244, 63, 94, 0.36)',
            Icon: ArrowUpRight,
          },
          {
            key: 'sell',
            label: t.businessTrade.sellFabLabel,
            dx: 48,
            dy: -58,
            staggerMs: 45,
            gradientClass: 'bg-gradient-to-br from-[#34D399] to-[#10B981]',
            shadowStyle: '0 8px 22px rgba(16, 185, 129, 0.36)',
            Icon: ArrowDownLeft,
          },
        ]
      : [
          {
            key: 'expense',
            label: t.ledger.typeExpense,
            dx: -60,
            dy: -42,
            staggerMs: 0,
            gradientClass: 'bg-gradient-to-br from-[#FB7185] to-[#F43F5E]',
            shadowStyle: '0 8px 22px rgba(244, 63, 94, 0.36)',
            Icon: ArrowUpRight,
          },
          {
            key: 'income',
            label: t.ledger.typeIncome,
            dx: 0,
            dy: -76,
            staggerMs: 35,
            gradientClass: 'bg-gradient-to-br from-[#34D399] to-[#10B981]',
            shadowStyle: '0 8px 22px rgba(16, 185, 129, 0.36)',
            Icon: ArrowDownLeft,
          },
          {
            key: 'transfer',
            label: t.ledger.typeTransfer,
            dx: 60,
            dy: -42,
            staggerMs: 70,
            gradientClass: 'bg-gradient-to-br from-[#5B6CF9] to-[#3B50E8]',
            shadowStyle: '0 8px 22px rgba(59, 80, 232, 0.38)',
            Icon: ArrowLeftRight,
          },
        ];

  const triggerSelection = (key: FabActionKey) => {
    onOpenChange(false);
    if (key === 'buy' || key === 'sell') {
      onSelectBusinessAction?.(key);
    } else {
      onSelect(key);
    }
  };

  const updateHoveredFromPoint = (clientX: number, clientY: number) => {
    const keys: FabActionKey[] =
      contextMode === 'business'
        ? ['buy', 'sell']
        : ['expense', 'income', 'transfer'];
    let matched: FabActionKey | null = null;
    for (const key of keys) {
      const el = optionRefs.current[key];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const pad = 12;
      if (
        clientX >= rect.left - pad &&
        clientX <= rect.right + pad &&
        clientY >= rect.top - pad - 10 &&
        clientY <= rect.bottom + pad
      ) {
        matched = key;
        break;
      }
    }
    if (hoveredOptionRef.current !== matched) {
      hoveredOptionRef.current = matched;
      setHoveredOption(matched);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      hoveredOptionRef.current = null;
      setHoveredOption(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    if (!isPressing) return;

    const handlePointerMove = (ev: PointerEvent) => {
      if (!didHoldOpenRef.current && pressStartPosRef.current) {
        const dy = pressStartPosRef.current.y - ev.clientY;
        const dx = Math.abs(ev.clientX - pressStartPosRef.current.x);
        if (!isOpen && (dy > 14 || dx > 16)) {
          if (holdTimerRef.current) {
            window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          didHoldOpenRef.current = true;
          onOpenChange(true);
        }
      }

      if (isOpen || didHoldOpenRef.current) {
        updateHoveredFromPoint(ev.clientX, ev.clientY);
      }
    };

    const handlePointerEnd = () => {
      if (holdTimerRef.current) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      setIsPressing(false);
      pressStartPosRef.current = null;

      const selected = hoveredOptionRef.current;
      if (didHoldOpenRef.current || selected) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 120);
      }

      if (selected) {
        hoveredOptionRef.current = null;
        setHoveredOption(null);
        onOpenChange(false);
        if (selected === 'buy' || selected === 'sell') {
          onSelectBusinessAction?.(selected);
        } else {
          onSelect(selected);
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [isPressing, isOpen, contextMode, onOpenChange, onSelect, onSelectBusinessAction]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) {
        window.clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  const handleFabPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    pressStartPosRef.current = { x: e.clientX, y: e.clientY };
    didHoldOpenRef.current = false;
    suppressNextClickRef.current = false;
    hoveredOptionRef.current = null;
    setHoveredOption(null);
    setIsPressing(true);

    if (!isOpen) {
      holdTimerRef.current = window.setTimeout(() => {
        didHoldOpenRef.current = true;
        onOpenChange(true);
      }, 200);
    }
  };

  const handleFabClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      e.preventDefault();
      return;
    }
    onOpenChange(!isOpen);
  };

  const hoveredConfig = hoveredOption
    ? options.find((o) => o.key === hoveredOption)
    : null;

  const fabButton = (
    <button
      type="button"
      onPointerDown={handleFabPointerDown}
      onClick={handleFabClick}
      aria-expanded={isOpen}
      aria-haspopup="menu"
      aria-label={isOpen ? t.modal.close : t.chooser.title}
      className={
        variant === 'mobile'
          ? 'liquid-fab relative w-[52px] h-[52px] rounded-full bg-gradient-to-br from-[#5B6CF9] to-[#3B50E8] text-white flex items-center justify-center shadow-[0_10px_28px_rgba(59,80,232,0.44),0_0_18px_rgba(96,165,250,0.3)] active:scale-95 transition-all duration-200 cursor-pointer touch-none select-none'
          : 'liquid-fab relative w-12 h-12 rounded-full bg-[#14171F] dark:bg-[#0A84FF] hover:bg-[#1E293B] dark:hover:bg-[#2593FF] text-white flex items-center justify-center shadow-[0_8px_24px_rgba(15,23,42,0.3)] dark:shadow-[0_10px_28px_rgba(10,132,255,0.42)] active:scale-95 transition-all duration-200 hover:scale-105 cursor-pointer touch-none select-none'
      }
    >
      <Plus
        className={`${
          variant === 'mobile' ? 'w-6 h-6' : 'w-5 h-5'
        } transition-transform duration-300 apple-spring ${
          isOpen ? 'rotate-45' : 'rotate-0'
        }`}
        strokeWidth={variant === 'mobile' ? 2.5 : 2.2}
        aria-hidden="true"
      />
    </button>
  );

  const radialButtons = options.map((opt) => {
    const Icon = opt.Icon;
    const isHighlighted = hoveredOption === opt.key;
    const transformValue = isOpen
      ? `translate3d(${opt.dx}px, ${opt.dy}px, 0) scale(${isHighlighted ? 1.2 : 1})`
      : 'translate3d(0px, 14px, 0) scale(0.32)';

    return (
      <button
        key={opt.key}
        ref={(el) => {
          optionRefs.current[opt.key] = el;
        }}
        type="button"
        role="menuitem"
        aria-label={opt.label}
        tabIndex={isOpen ? 0 : -1}
        onMouseEnter={() => {
          hoveredOptionRef.current = opt.key;
          setHoveredOption(opt.key);
        }}
        onMouseLeave={() => {
          if (!isPressing) {
            hoveredOptionRef.current = null;
            setHoveredOption(null);
          }
        }}
        onClick={() => triggerSelection(opt.key)}
        style={{
          transform: transformValue,
          transitionDelay: isOpen ? `${opt.staggerMs}ms` : '0ms',
          boxShadow: isHighlighted
            ? `${opt.shadowStyle}, 0 0 0 3px rgba(255,255,255,0.92)`
            : opt.shadowStyle,
        }}
        className={`liquid-fab absolute left-0 top-0 -ml-6 -mt-6 w-12 h-12 rounded-full ${opt.gradientClass} text-white flex items-center justify-center transition-all duration-300 apple-spring cursor-pointer select-none ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <Icon className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
      </button>
    );
  });

  if (variant === 'mobile') {
    return (
      <>
        <div
          role="menu"
          aria-label={t.chooser.title}
          aria-hidden={!isOpen}
          style={{ clipPath: 'inset(-220px -120px 0px -120px)' }}
          className="absolute inset-0 z-[5] pointer-events-none"
        >
          <div className="absolute left-1/2 top-[2px]">
            <div
              style={{
                maskImage:
                  'radial-gradient(circle, transparent 36px, black 37px)',
                WebkitMaskImage:
                  'radial-gradient(circle, transparent 36px, black 37px)',
              }}
              className={`absolute -left-[112px] -top-[112px] w-[224px] h-[224px] rounded-full bg-white/88 dark:bg-[#1C202B]/90 backdrop-blur-2xl border border-white/95 dark:border-white/[0.16] shadow-[0_12px_40px_rgba(15,23,42,0.14)] dark:shadow-[0_14px_42px_rgba(0,0,0,0.5)] transform-gpu transition-all duration-300 apple-spring ${
                isOpen
                  ? 'opacity-100 scale-100 translate-y-0'
                  : 'opacity-0 scale-[0.28] translate-y-6'
              }`}
            />

            <div
              className={`absolute -left-[38px] -top-[38px] w-[76px] h-[76px] rounded-full border border-white/85 dark:border-white/[0.15] pointer-events-none transition-all duration-300 apple-spring ${
                isOpen ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
              }`}
            />

            <div
              className={`absolute left-0 -top-[136px] -translate-x-1/2 pointer-events-none transition-all duration-200 apple-ease ${
                isOpen && hoveredConfig
                  ? 'opacity-100 translate-y-0 scale-100'
                  : 'opacity-0 translate-y-2 scale-95'
              }`}
            >
              {hoveredConfig && (
                <span className="inline-block px-3.5 py-1 rounded-full bg-[#0F172A]/85 backdrop-blur-md text-white text-xs font-semibold shadow-lg whitespace-nowrap">
                  {hoveredConfig.label}
                </span>
              )}
            </div>

            {radialButtons}
          </div>
        </div>

        <div className="absolute left-1/2 -translate-x-1/2 -top-[24px] z-20">
          {fabButton}
        </div>
      </>
    );
  }

  return (
    <div className="relative z-30 flex items-center justify-center">
      <div
        role="menu"
        aria-label={t.chooser.title}
        aria-hidden={!isOpen}
        className="absolute left-1/2 top-1/2 pointer-events-none"
      >
        <div
          style={{
            maskImage:
              'radial-gradient(circle at 50% 108px, transparent 34px, black 35px)',
            WebkitMaskImage:
              'radial-gradient(circle at 50% 108px, transparent 34px, black 35px)',
          }}
          className={`absolute -left-[112px] -top-[108px] w-[224px] h-[142px] rounded-t-[112px] rounded-b-[42px] bg-white/88 dark:bg-[#1C202B]/92 backdrop-blur-2xl border border-white/95 dark:border-white/[0.16] shadow-[0_14px_42px_rgba(15,23,42,0.16)] dark:shadow-[0_14px_42px_rgba(0,0,0,0.5)] transform-gpu transition-all duration-300 apple-spring ${
            isOpen
              ? 'opacity-100 scale-100 translate-y-0'
              : 'opacity-0 scale-[0.3] translate-y-6'
          }`}
        />

        <div
          className={`absolute left-0 -top-[136px] -translate-x-1/2 pointer-events-none transition-all duration-200 apple-ease ${
            isOpen && hoveredConfig
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-2 scale-95'
          }`}
        >
          {hoveredConfig && (
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#0F172A]/85 backdrop-blur-md text-white text-xs font-semibold shadow-lg whitespace-nowrap">
              {hoveredConfig.label}
            </span>
          )}
        </div>

        {radialButtons}
      </div>

      <div className="relative z-20">{fabButton}</div>
    </div>
  );
}
