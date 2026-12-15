import React, { useEffect, useState } from 'react';
import { Phone, UserPlus, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import {
  BLUEPRINT_LIMITS,
  BusinessPersonInput,
  BusinessPersonRole,
} from '../types/expense';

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/20 backdrop-blur-md px-3 pt-[max(0.75rem,calc(var(--app-safe-top)+0.5rem))] pb-[max(0.75rem,calc(var(--app-safe-bottom)+0.5rem))] sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-person-modal-title"
    >
      <div
        className="bg-white/95 backdrop-blur-xl border border-white/70 rounded-[28px] w-full max-w-md shadow-[0_24px_64px_rgba(15,23,42,0.18)] overflow-hidden max-h-[calc(100dvh-2rem-var(--app-safe-top)-var(--app-safe-bottom))] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-black/[0.06] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#EEF2FF] text-[#3B50E8] flex items-center justify-center">
              <UserPlus className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2
              id="add-person-modal-title"
              className="text-base sm:text-lg font-semibold text-[#0F172A]"
            >
              {t.personModal.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t.modal.close}
            className="p-2 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto scroll-touch">
          <div>
            <label
              htmlFor="person-name"
              className="block text-xs font-medium text-[#64748B] mb-1.5"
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
              className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-xl focus:outline-none focus:bg-white focus:border-[#3B50E8]"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#64748B] mb-1.5">
              {t.personModal.roleLabel}
            </span>
            <div className="grid grid-cols-3 p-1 bg-[#F1F5F9] rounded-full gap-1">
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
                      ? 'bg-[#14171F] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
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
              className="block text-xs font-medium text-[#64748B] mb-1.5"
            >
              {t.personModal.phoneLabel}
            </label>
            <div className="relative">
              <Phone
                className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="person-phone"
                type="tel"
                maxLength={BLUEPRINT_LIMITS.PHONE_MAX_LEN}
                placeholder={t.personModal.phonePlaceholder}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 font-num text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-xl focus:outline-none focus:bg-white focus:border-[#3B50E8]"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-[#EF4444] bg-[#FEF2F2] border border-[#EF4444]/20 rounded-xl px-3.5 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-full transition-colors cursor-pointer"
            >
              {t.ledger.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 text-sm font-medium text-white bg-[#14171F] hover:bg-[#1E293B] disabled:opacity-60 rounded-full transition-colors cursor-pointer"
            >
              {saving ? t.modal.saving : t.personModal.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
