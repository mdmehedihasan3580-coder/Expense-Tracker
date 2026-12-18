import React, { useEffect, useState } from 'react';
import { Phone, UserPlus, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  BLUEPRINT_LIMITS,
  BusinessPersonInput,
  BusinessPersonRole,
} from '../types/expense';
import { glassBadgeStyle } from '../utils/glassBadge';

interface AddPersonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: BusinessPersonInput) => Promise<void>;
}

export function AddPersonModal({
  isOpen,
  onClose,
  onSubmit,
}: AddPersonModalProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [role, setRole] = useState<BusinessPersonRole>('customer');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setRole('customer');
    setPhone('');
    setNote('');
    setError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    if (!cleanName) {
      setError(t.personModal.errName);
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: cleanName,
        role,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.modal.errGeneric);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/20 dark:bg-black/55 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-person-modal-title"
    >
      <div
        className="liquid-modal rounded-[28px] w-full max-w-md overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-full liquid-icon-badge flex items-center justify-center shrink-0"
              style={glassBadgeStyle('#3B50E8', '#E0E7FF')}
              aria-hidden="true"
            >
              <UserPlus className="w-4 h-4" strokeWidth={1.9} />
            </div>
            <h2
              id="add-person-modal-title"
              className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-[#F5F5F7]"
            >
              {t.personModal.title}
            </h2>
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

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto scroll-touch">
          <div>
            <label
              htmlFor="person-name"
              className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
            >
              {t.personModal.nameLabel}
            </label>
            <input
              id="person-name"
              type="text"
              required
              autoFocus
              maxLength={BLUEPRINT_LIMITS.PERSON_NAME_MAX_LEN}
              placeholder={t.personModal.namePlaceholder}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5">
              {t.personModal.roleLabel}
            </span>
            <div className="grid grid-cols-3 p-1 liquid-subcard rounded-full gap-1">
              {(
                [
                  ['customer', t.personModal.roleCustomer],
                  ['supplier', t.personModal.roleSupplier],
                  ['both', t.personModal.roleBoth],
                ] as [BusinessPersonRole, string][]
              ).map(([r, label]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`py-2 px-2 text-[11px] sm:text-xs font-semibold rounded-full transition-all cursor-pointer truncate ${
                    role === r
                      ? 'bg-[#14171F] dark:bg-[#0A84FF] text-white shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="person-phone"
              className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
            >
              {t.personModal.phoneLabel}
            </label>
            <div className="relative">
              <Phone
                className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="person-phone"
                type="tel"
                maxLength={BLUEPRINT_LIMITS.PHONE_MAX_LEN}
                placeholder={t.personModal.phonePlaceholder}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 font-num text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/65 dark:bg-[#1F2430]/75 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white/95 dark:focus:bg-[#232836]/90 focus:border-[#3B50E8] dark:focus:border-[#0A84FF]"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3.5 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="liquid-control px-4 py-2 text-sm font-medium text-[#334155] dark:text-[#E2E8F0] hover:brightness-105 rounded-full transition-all cursor-pointer"
            >
              {t.ledger.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 text-sm font-medium text-white bg-[#14171F] dark:bg-[#0A84FF] hover:bg-[#1E293B] dark:hover:bg-[#2593FF] disabled:opacity-60 rounded-full transition-colors cursor-pointer"
            >
              {saving ? t.modal.saving : t.personModal.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
