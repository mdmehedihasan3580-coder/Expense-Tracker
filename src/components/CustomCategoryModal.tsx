import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  AccountScope,
  BLUEPRINT_LIMITS,
  CustomCategory,
  CustomCategoryIconKey,
  CustomCategoryInput,
} from '../types/expense';
import {
  CUSTOM_COLOR_PRESETS,
  CUSTOM_ICON_OPTIONS,
  CustomCategoryIcon,
} from './CustomCategoryIcon';

interface CustomCategoryModalProps {
  isOpen: boolean;
  accountScope: AccountScope;
  initialType?: 'expense' | 'income';
  categories: CustomCategory[];
  onClose: () => void;
  onAdd: (input: CustomCategoryInput) => Promise<CustomCategory | void>;
  onDelete: (id: string) => Promise<void>;
}

export function CustomCategoryModal({
  isOpen,
  accountScope,
  initialType = 'expense',
  categories,
  onClose,
  onAdd,
  onDelete,
}: CustomCategoryModalProps) {
  const { t } = useI18n();
  const [txType, setTxType] = useState<'expense' | 'income'>(initialType);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<CustomCategoryIconKey>('tag');
  const [color, setColor] = useState<string>(CUSTOM_COLOR_PRESETS[0]);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTxType(initialType);
    setName('');
    setIcon('tag');
    setColor(CUSTOM_COLOR_PRESETS[0]);
    setError(null);
  }, [isOpen, initialType]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, saving, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const matchingList = categories.filter(
    (c) => c.accountScope === accountScope && c.type === txType
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t.customCategory.errName);
      return;
    }
    setSaving(true);
    try {
      await onAdd({
        accountScope,
        type: txType,
        name: trimmed.slice(0, BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN),
        icon,
        color,
      });
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.modal.errGeneric);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/25 dark:bg-black/60 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-category-modal-title"
    >
      <div
        className="liquid-modal rounded-[28px] w-full max-w-md overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 pt-4 pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2
              id="custom-category-modal-title"
              className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7]"
            >
              {t.customCategory.manageTitle}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              {accountScope === 'business' ? t.scope.business : t.scope.personal}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t.modal.close}
            className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 scroll-touch">
          {/* Expense / Income Type Switch */}
          <div className="grid grid-cols-2 gap-2 p-1 liquid-subcard rounded-2xl">
            <button
              type="button"
              onClick={() => setTxType('expense')}
              className={`py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                txType === 'expense'
                  ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {t.modal.typeExpense}
            </button>
            <button
              type="button"
              onClick={() => setTxType('income')}
              className={`py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                txType === 'income'
                  ? 'bg-[#16A34A] text-white shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {t.modal.typeIncome}
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center gap-3">
              <CustomCategoryIcon icon={icon} color={color} size="md" />
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="custom-cat-name"
                  className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
                >
                  {t.customCategory.nameLabel}
                </label>
                <input
                  id="custom-cat-name"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.CUSTOM_CATEGORY_NAME_MAX_LEN}
                  placeholder={t.customCategory.namePlaceholder}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/70 dark:bg-[#1F2430]/80 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:border-[#2563EB] dark:focus:border-[#0A84FF]"
                />
              </div>
            </div>

            {/* Icon Grid */}
            <div>
              <span className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-2">
                {t.customCategory.iconLabel}
              </span>
              <div className="grid grid-cols-7 gap-2">
                {CUSTOM_ICON_OPTIONS.map((opt) => {
                  const active = icon === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setIcon(opt)}
                      className={`p-1 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                        active
                          ? 'ring-2 ring-[#3B50E8] dark:ring-[#60A5FA] scale-105'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      <CustomCategoryIcon icon={opt} color={color} size="sm" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Presets */}
            <div>
              <span className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-2">
                {t.customCategory.colorLabel}
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                {CUSTOM_COLOR_PRESETS.map((hex) => {
                  const active = color === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      aria-label={hex}
                      className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                        active
                          ? 'ring-2 ring-offset-2 ring-[#0F172A] dark:ring-white dark:ring-offset-[#161922] scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>

            {error && (
              <p className="text-xs text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#14171F] dark:bg-[#0A84FF] hover:opacity-90 disabled:opacity-60 rounded-full transition-all cursor-pointer"
            >
              {saving ? t.modal.saving : t.customCategory.saveBtn}
            </button>
          </form>

          {/* Existing Custom Categories */}
          <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
            {matchingList.length === 0 ? (
              <p className="text-xs text-center text-[#94A3B8] dark:text-[#64748B] py-3">
                {t.customCategory.emptyDesc}
              </p>
            ) : (
              <div className="space-y-2">
                {matchingList.map((cat) => (
                  <div
                    key={cat.id}
                    className="liquid-subcard rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CustomCategoryIcon icon={cat.icon} color={cat.color} size="sm" />
                      <span className="text-sm font-medium text-[#0F172A] dark:text-[#F5F5F7] truncate">
                        {cat.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(cat.id)}
                      disabled={deletingId === cat.id}
                      aria-label={t.ledger.deleteBtn}
                      className="p-1.5 text-[#94A3B8] hover:text-[#EF4444] dark:hover:text-[#F87171] rounded-full transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
