export type AppEdition = 'personal' | 'full';

const rawEdition = String(import.meta.env?.VITE_APP_EDITION ?? 'full')
  .trim()
  .toLowerCase();

const rawVersion = String(import.meta.env?.VITE_APP_VERSION ?? '').trim();

export const APP_VERSION = rawVersion
  ? rawVersion.startsWith('v')
    ? rawVersion
    : `v${rawVersion}`
  : 'v1.0.0';

export const APP_EDITION: AppEdition =
  rawEdition === 'personal' ? 'personal' : 'full';

export const IS_PERSONAL_EDITION = APP_EDITION === 'personal';
export const IS_FULL_EDITION = APP_EDITION === 'full';

export const EDITION_FEATURES = {
  businessLedger: IS_FULL_EDITION,
  scopeSwitcher: IS_FULL_EDITION,
  ownerAllowance: IS_FULL_EDITION,
} as const;

export function getEditionDisplayName(lang: 'bn' | 'en'): string {
  if (IS_PERSONAL_EDITION) {
    return lang === 'bn' ? 'হিসাবখাতা ব্যক্তিগত' : 'Expense Track Personal';
  }
  return lang === 'bn' ? 'হিসাবখাতা' : 'Expense Track';
}

export function getEditionLabel(lang: 'bn' | 'en'): string {
  if (IS_PERSONAL_EDITION) {
    return lang === 'bn' ? 'ব্যক্তিগত সংস্করণ' : 'Personal Edition';
  }
  return lang === 'bn' ? 'সম্পূর্ণ সংস্করণ (ব্যক্তিগত + ব্যবসা)' : 'Full Edition (Personal + Business)';
}
