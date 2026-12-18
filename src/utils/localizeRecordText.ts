import { BUSINESS_CATEGORY_LABELS } from '../config/businessLedger';
import { getScopedCategoryLabel } from '../config/ledgerRegistry';
import { PERSONAL_CATEGORY_LABELS } from '../config/personalLedger';
import { Language, Translations } from '../i18n/translations';
import {
  AccountScope,
  CustomCategory,
  Expense,
  ExpenseCategory,
  PaymentMethod,
  RecurringRule,
} from '../types/expense';

const WALLET_SYNONYMS: Array<{ method: PaymentMethod; tokens: string[] }> = [
  { method: 'cash', tokens: ['cash', 'ক্যাশ', 'ক্যাশ (cash)'] },
  { method: 'bkash', tokens: ['bkash', 'বিকাশ', 'বিকাশ (bkash)'] },
  { method: 'nagad', tokens: ['nagad', 'নগদ', 'নগদ (nagad)'] },
  { method: 'card', tokens: ['card', 'কার্ড', 'কার্ড (card)'] },
  { method: 'bank', tokens: ['bank', 'ব্যাংক', 'ব্যাংক (bank)'] },
];

function resolveWalletMethod(raw: string): PaymentMethod | null {
  const norm = raw.trim().toLowerCase();
  for (const entry of WALLET_SYNONYMS) {
    if (entry.tokens.includes(norm)) return entry.method;
  }
  return null;
}

function getShortWalletName(method: PaymentMethod, t: Translations): string {
  return (t.paymentMethods[method] ?? method).split(' (')[0];
}

// Build reverse lookup map of all built-in localized category labels -> ExpenseCategory
const CATEGORY_LABEL_TO_KEY: Map<string, ExpenseCategory> = (() => {
  const map = new Map<string, ExpenseCategory>();
  const register = (dict: Partial<Record<ExpenseCategory, string>>) => {
    for (const [k, v] of Object.entries(dict)) {
      if (v) {
        map.set(v.trim().toLowerCase(), k as ExpenseCategory);
      }
    }
  };
  register(PERSONAL_CATEGORY_LABELS.bn);
  register(PERSONAL_CATEGORY_LABELS.en);
  register(BUSINESS_CATEGORY_LABELS.bn);
  register(BUSINESS_CATEGORY_LABELS.en);
  // Common variants
  map.set('other', 'other');
  map.set('others', 'other');
  map.set('shopping / supplies', 'shopping');
  map.set('কেনাকাটা / মালামাল', 'shopping');
  map.set('bills & rent', 'housing');
  map.set('ভাড়া ও ইউটিলিটি', 'housing');
  map.set('travel & delivery', 'transport');
  map.set('যাতায়াত ও ডেলিভারি', 'transport');
  map.set('education / training', 'education');
  map.set('শিক্ষা / প্রশিক্ষণ', 'education');
  map.set('entertainment / ads', 'entertainment');
  map.set('বিনোদন / প্রচারণা', 'entertainment');
  map.set('bonus / commission', 'gift');
  map.set('বোনাস / কমিশন', 'gift');
  return map;
})();

const BUILT_IN_TRADE_ITEMS: Array<{ bn: string; en: string; tokens: string[] }> = [
  { bn: 'ইউনিপিন', en: 'UniPin', tokens: ['unipin', 'ইউনিপিন'] },
  { bn: 'ডায়মন্ড', en: 'Diamond', tokens: ['diamond', 'ডায়মন্ড', 'ডায়মন্ড'] },
  { bn: 'সাবস্ক্রিপশন', en: 'Subscription', tokens: ['subscription', 'সাবস্ক্রিপশন'] },
  { bn: 'অন্যান্য', en: 'Other', tokens: ['other', 'others', 'অন্যান্য'] },
];

export function localizeDebtItemTitle(itemTitle: string, lang: Language): string {
  const trimmed = itemTitle.trim();
  const norm = trimmed.toLowerCase();
  for (const item of BUILT_IN_TRADE_ITEMS) {
    if (item.tokens.includes(norm)) {
      return lang === 'bn' ? item.bn : item.en;
    }
  }
  return itemTitle;
}

export function localizeDebtPersonName(personName: string, lang: Language): string {
  const trimmed = personName.trim();
  if (trimmed === 'নগদ ক্রয়' || trimmed === 'Cash Purchase') {
    return lang === 'bn' ? 'নগদ ক্রয়' : 'Cash Purchase';
  }
  if (trimmed === 'নগদ বিক্রি' || trimmed === 'Cash Sale') {
    return lang === 'bn' ? 'নগদ বিক্রি' : 'Cash Sale';
  }
  return personName;
}

export function localizeCategoryTitle(
  rawTitle: string,
  category: ExpenseCategory,
  accountScope: AccountScope,
  lang: Language,
  t: Translations
): string | null {
  const trimmed = rawTitle.trim();
  if (!trimmed) return null;
  const norm = trimmed.toLowerCase();

  // Check if rawTitle matches the item's own category labels first
  const ownLabels = [
    PERSONAL_CATEGORY_LABELS.bn[category],
    PERSONAL_CATEGORY_LABELS.en[category],
    BUSINESS_CATEGORY_LABELS.bn[category],
    BUSINESS_CATEGORY_LABELS.en[category],
  ]
    .filter((v): v is string => Boolean(v))
    .map((v) => v.trim().toLowerCase());

  if (ownLabels.includes(norm)) {
    return getScopedCategoryLabel(category, accountScope, lang, t.categories);
  }

  const matchedCat = CATEGORY_LABEL_TO_KEY.get(norm);
  if (matchedCat) {
    return getScopedCategoryLabel(matchedCat, accountScope, lang, t.categories);
  }

  return null;
}

export function localizeExpenseTitle(
  expense: Pick<
    Expense,
    | 'title'
    | 'category'
    | 'accountScope'
    | 'type'
    | 'customCategoryId'
    | 'customCategoryName'
  >,
  lang: Language,
  t: Translations,
  customCategories: CustomCategory[] = []
): string {
  const raw = expense.title.trim();
  if (!raw) return '';

  // Custom category: preserve user-defined category name
  if (expense.customCategoryId || expense.customCategoryName) {
    const linkedCustom = expense.customCategoryId
      ? customCategories.find((c) => c.id === expense.customCategoryId)
      : undefined;
    const customName = linkedCustom?.name || expense.customCategoryName;
    if (customName && raw === customName.trim()) {
      return customName;
    }
  }

  // 1. Built-in sample business trade titles
  if (raw === 'ইউনিপিন বিক্রি' || raw === 'UniPin Sale') {
    return lang === 'bn' ? 'ইউনিপিন বিক্রি' : 'UniPin Sale';
  }
  if (raw === 'ইউনিপিন ক্রয়' || raw === 'UniPin Purchase') {
    return lang === 'bn' ? 'ইউনিপিন ক্রয়' : 'UniPin Purchase';
  }

  // 2. Built-in category label
  const localizedCat = localizeCategoryTitle(
    raw,
    expense.category,
    expense.accountScope,
    lang,
    t
  );
  if (localizedCat) {
    return localizedCat;
  }

  // 3. Allowance & Wallet Transfer titles
  const allowanceSameMatch = raw.match(/^(?:এলাউন্স|Allowance)\s*\(([^)]+)\)$/i);
  if (allowanceSameMatch) {
    const method = resolveWalletMethod(allowanceSameMatch[1]);
    if (method) {
      return `${t.ledger.typeAllowance} (${getShortWalletName(method, t)})`;
    }
  }

  const allowanceArrowMatch = raw.match(/^(?:এলাউন্স|Allowance):\s*(.+?)\s*→\s*(.+)$/i);
  if (allowanceArrowMatch) {
    const fromM = resolveWalletMethod(allowanceArrowMatch[1]);
    const toM = resolveWalletMethod(allowanceArrowMatch[2]);
    if (fromM && toM) {
      return `${t.ledger.typeAllowance}: ${getShortWalletName(fromM, t)} → ${getShortWalletName(toM, t)}`;
    }
  }

  const transferMatch = raw.match(/^(.+?)\s*→\s*(.+)$/);
  if (transferMatch) {
    const fromM = resolveWalletMethod(transferMatch[1]);
    const toM = resolveWalletMethod(transferMatch[2]);
    if (fromM && toM) {
      return `${getShortWalletName(fromM, t)} → ${getShortWalletName(toM, t)}`;
    }
  }

  // 4. Wallet Opening & Adjustment titles
  const openingMatch = raw.match(/^(?:প্রারম্ভিক ব্যালেন্স|Opening Balance)\s*·\s*(.+)$/);
  if (openingMatch) {
    const m = resolveWalletMethod(openingMatch[1]);
    if (m) {
      return t.wallets.openingBalanceTitle(t.paymentMethods[m]);
    }
  }

  const adjustMatch = raw.match(/^(?:ব্যালেন্স সমন্বয়|Balance Adjustment)\s*·\s*(.+)$/);
  if (adjustMatch) {
    const m = resolveWalletMethod(adjustMatch[1]);
    if (m) {
      return t.wallets.adjustBalanceTitle(t.paymentMethods[m]);
    }
  }

  // 5. Savings Deposit / Withdraw ledger titles
  const savingsMatch = raw.match(/^(.+?)\s*\((জমা|Deposit|উত্তোলন|Withdraw)\)$/);
  if (savingsMatch) {
    const goalName = savingsMatch[1];
    const isDeposit = savingsMatch[2] === 'জমা' || savingsMatch[2] === 'Deposit';
    const actionLabel = (isDeposit ? t.savings.depositBtn : t.savings.withdrawBtn).replace(
      /^[+−\s]+/,
      ''
    );
    return `${goalName} (${actionLabel})`;
  }

  // 6. Debt & Trade prefixed titles
  const debtGivenMatch = raw.match(/^(?:বাকি প্রদান|Debt Given):\s*(.+?)\s*\(([^)]+)\)$/);
  if (debtGivenMatch) {
    const prefix = lang === 'bn' ? 'বাকি প্রদান' : 'Debt Given';
    return `${prefix}: ${localizeDebtPersonName(debtGivenMatch[1], lang)} (${localizeDebtItemTitle(debtGivenMatch[2], lang)})`;
  }

  const loanRecMatch = raw.match(/^(?:নগদ ধার গ্রহণ|Loan Received):\s*(.+?)\s*\(([^)]+)\)$/);
  if (loanRecMatch) {
    const prefix = lang === 'bn' ? 'নগদ ধার গ্রহণ' : 'Loan Received';
    return `${prefix}: ${localizeDebtPersonName(loanRecMatch[1], lang)} (${localizeDebtItemTitle(loanRecMatch[2], lang)})`;
  }

  const purchaseMatch = raw.match(/^(?:পণ্য ক্রয়|Purchase):\s*(.+?)\s*\(([^)]+)\)$/);
  if (purchaseMatch) {
    const prefix = lang === 'bn' ? 'পণ্য ক্রয়' : 'Purchase';
    return `${prefix}: ${localizeDebtItemTitle(purchaseMatch[1], lang)} (${localizeDebtPersonName(purchaseMatch[2], lang)})`;
  }

  const cashSaleMatch = raw.match(/^(?:নগদ বিক্রি|Cash Sale):\s*(.+?)\s*\(([^)]+)\)$/);
  if (cashSaleMatch) {
    const prefix = lang === 'bn' ? 'নগদ বিক্রি' : 'Cash Sale';
    return `${prefix}: ${localizeDebtItemTitle(cashSaleMatch[1], lang)} (${localizeDebtPersonName(cashSaleMatch[2], lang)})`;
  }

  const debtCollectedMatch = raw.match(/^(?:বাকি আদায়|Debt Collected):\s*(.+)$/);
  if (debtCollectedMatch) {
    const prefix = lang === 'bn' ? 'বাকি আদায়' : 'Debt Collected';
    return `${prefix}: ${localizeDebtPersonName(debtCollectedMatch[1], lang)}`;
  }

  const debtPaidMatch = raw.match(/^(?:বাকি পরিশোধ|Debt Paid):\s*(.+)$/);
  if (debtPaidMatch) {
    const prefix = lang === 'bn' ? 'বাকি পরিশোধ' : 'Debt Paid';
    return `${prefix}: ${localizeDebtPersonName(debtPaidMatch[1], lang)}`;
  }

  // 7. Quick Business Trade cash entries (`UniPin Sell · Person`)
  const quickTradeMatch = raw.match(/^(.+?)\s+(ক্রয়|বিক্রি|Buy|Sell)(?:\s+·\s+(.+))?$/);
  if (quickTradeMatch) {
    const itemNorm = quickTradeMatch[1].trim().toLowerCase();
    const isBuiltInItem = BUILT_IN_TRADE_ITEMS.some((i) => i.tokens.includes(itemNorm));
    if (isBuiltInItem) {
      const itemText = localizeDebtItemTitle(quickTradeMatch[1], lang);
      const isBuyAction = quickTradeMatch[2] === 'ক্রয়' || quickTradeMatch[2] === 'Buy';
      const actionText = isBuyAction
        ? lang === 'bn'
          ? 'ক্রয়'
          : 'Buy'
        : lang === 'bn'
          ? 'বিক্রি'
          : 'Sell';
      const personPart = quickTradeMatch[3]
        ? ` · ${localizeDebtPersonName(quickTradeMatch[3], lang)}`
        : '';
      return `${itemText} ${actionText}${personPart}`;
    }
  }

  return expense.title;
}

export function localizeExpenseNote(
  note: string | undefined,
  t: Translations
): string {
  if (!note) return '';
  const manualMatch = note.trim().match(/^(?:ম্যানুয়াল সমন্বয়|Manual balance):\s*(.+?)\s*→\s*(.+)$/);
  if (manualMatch) {
    return t.wallets.adjustNote(manualMatch[1], manualMatch[2]);
  }
  return note;
}

export function localizeRecurringTitle(
  rule: Pick<RecurringRule, 'title' | 'category' | 'accountScope' | 'customCategoryId' | 'customCategoryName'>,
  lang: Language,
  t: Translations,
  customCategories: CustomCategory[] = []
): string {
  if (rule.customCategoryId || rule.customCategoryName) {
    const linked = rule.customCategoryId
      ? customCategories.find((c) => c.id === rule.customCategoryId)
      : undefined;
    const customName = linked?.name || rule.customCategoryName;
    if (customName && rule.title.trim() === customName.trim()) {
      return customName;
    }
  }
  return (
    localizeCategoryTitle(rule.title, rule.category, rule.accountScope, lang, t) ??
    rule.title
  );
}
