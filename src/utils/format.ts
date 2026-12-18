import { getScopedCategoryLabel } from '../config/ledgerRegistry';
import { Language, Translations } from '../i18n/translations';
import { CustomCategory, Expense } from '../types/expense';
import {
  localizeExpenseNote,
  localizeExpenseTitle,
} from './localizeRecordText';

const BANGLA_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const ENGLISH_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const ENGLISH_MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)] ?? d);
}

export function formatNum(value: string | number, lang: Language): string {
  return lang === 'bn' ? toBanglaDigits(value) : String(value);
}

export function formatTakaNumber(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.abs(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: safe % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: safe % 1 !== 0 ? 2 : 0,
  }).format(safe);
}

export const MASKED_NUMBER = '******';
export const MASKED_TAKA = '৳ ******';

export function formatTaka(
  amount: number,
  _lang: Language = 'en',
  showSign = false,
  type?: 'expense' | 'income' | 'transfer' | 'allowance'
): string {
  const numStr = formatTakaNumber(amount);
  if (showSign && type) {
    if (type === 'transfer' || type === 'allowance') return `৳ ${numStr}`;
    return type === 'income' ? `+৳ ${numStr}` : `-৳ ${numStr}`;
  }
  if (amount < 0) {
    return `-৳ ${numStr}`;
  }
  return `৳ ${numStr}`;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateString(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeString(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getCycleKeyForDate(dateStr: string, startDay = 1): string {
  const safeDay =
    Number.isInteger(startDay) && startDay >= 1 && startDay <= 28 ? startDay : 1;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return getCurrentMonthKey();
  }
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (safeDay === 1 || d >= safeDay) {
    return `${yStr}-${mStr}`;
  }
  const prev = new Date(y, m - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

export function getCurrentCycleKey(startDay = 1): string {
  return getCycleKeyForDate(getTodayDateString(), startDay);
}

export function getRecentMonthKeys(count = 6, startDay = 1): string[] {
  const keys: string[] = [];
  const currentKey = getCurrentCycleKey(startDay);
  const [cyStr, cmStr] = currentKey.split('-');
  const cy = Number(cyStr);
  const cm = Number(cmStr) - 1;
  for (let i = 0; i < count; i++) {
    const dt = new Date(cy, cm - i, 1);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    keys.push(`${y}-${m}`);
  }
  return keys;
}

export function getCycleDateRange(
  cycleKey: string,
  startDay = 1
): { start: string; end: string } {
  const safeDay =
    Number.isInteger(startDay) && startDay >= 1 && startDay <= 28 ? startDay : 1;
  const [yStr, mStr] = cycleKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || 1) - 1;
  if (safeDay === 1) {
    const startDt = new Date(y, m, 1);
    const endDt = new Date(y, m + 1, 0);
    return {
      start: `${startDt.getFullYear()}-${String(startDt.getMonth() + 1).padStart(2, '0')}-${String(startDt.getDate()).padStart(2, '0')}`,
      end: `${endDt.getFullYear()}-${String(endDt.getMonth() + 1).padStart(2, '0')}-${String(endDt.getDate()).padStart(2, '0')}`,
    };
  }
  const startDt = new Date(y, m, safeDay);
  const endDt = new Date(y, m + 1, safeDay - 1);
  return {
    start: `${startDt.getFullYear()}-${String(startDt.getMonth() + 1).padStart(2, '0')}-${String(startDt.getDate()).padStart(2, '0')}`,
    end: `${endDt.getFullYear()}-${String(endDt.getMonth() + 1).padStart(2, '0')}-${String(endDt.getDate()).padStart(2, '0')}`,
  };
}

export function formatMonthLabel(monthKey: string, lang: Language): string {
  if (monthKey === 'all') {
    return lang === 'bn' ? 'সকল মাস' : 'All Months';
  }
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  if (lang === 'en') {
    const mName = ENGLISH_MONTHS_FULL[monthIdx] ?? monthStr;
    return `${mName} ${yearStr}`;
  }
  const monthName = BANGLA_MONTHS[monthIdx] ?? monthStr;
  return `${monthName} ${toBanglaDigits(yearStr)}`;
}

export function formatCycleLabel(
  cycleKey: string,
  lang: Language,
  startDay = 1
): string {
  if (cycleKey === 'all' || startDay <= 1) {
    return formatMonthLabel(cycleKey, lang);
  }
  const { start, end } = getCycleDateRange(cycleKey, startDay);
  return `${formatShortDay(start, lang)} – ${formatShortDay(end, lang)}`;
}

export function formatTime12h(timeStr: string | undefined, lang: Language): string {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? (lang === 'bn' ? 'PM' : 'PM') : (lang === 'bn' ? 'AM' : 'AM');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const formatted = `${h12}:${mStr} ${period}`;
  return lang === 'bn' ? toBanglaDigits(formatted) : formatted;
}

export function formatRelativeDateTime(
  dateStr: string,
  timeStr: string | undefined,
  lang: Language,
  t: Translations
): string {
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

  let dayPart = formatDateLabel(dateStr, lang);
  if (dateStr === today) {
    dayPart = t.ledger.today;
  } else if (dateStr === yesterday) {
    dayPart = t.ledger.yesterday;
  }

  const timeFormatted = formatTime12h(timeStr, lang);
  return timeFormatted ? `${dayPart}, ${timeFormatted}` : dayPart;
}

export function formatDateLabel(dateStr: string, lang: Language): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  const monthIdx = Number(m) - 1;
  if (lang === 'en') {
    const mName = ENGLISH_MONTHS[monthIdx] ?? m;
    return `${Number(d)} ${mName} ${y}`;
  }
  const monthName = BANGLA_MONTHS[monthIdx] ?? m;
  return `${toBanglaDigits(Number(d))} ${monthName}, ${toBanglaDigits(y)}`;
}

export function formatShortDay(dateStr: string, lang: Language): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [, m, d] = parts;
  const monthIdx = Number(m) - 1;
  if (lang === 'en') {
    const mName = ENGLISH_MONTHS[monthIdx] ?? m;
    return `${mName} ${Number(d)}`;
  }
  const monthName = BANGLA_MONTHS[monthIdx] ?? m;
  return `${toBanglaDigits(Number(d))} ${monthName}`;
}

export function getWeekStartDateString(): string {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day;
  const start = new Date(now.getFullYear(), now.getMonth(), diff);
  const y = start.getFullYear();
  const m = String(start.getMonth() + 1).padStart(2, '0');
  const d = String(start.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDaysDateString(daysAgo: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekdayShort(dateStr: string, lang: Language): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const idx = dt.getDay();
  const enDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const bnDays = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
  return lang === 'bn' ? bnDays[idx] : enDays[idx];
}

export function exportExpensesCsv(
  expenses: Expense[],
  monthKey: string,
  t: Translations,
  lang: Language = 'bn',
  customCategories: CustomCategory[] = []
): void {
  const customMap = new Map(customCategories.map((c) => [c.id, c]));
  const headers = [
    'Date',
    'Time',
    'Account',
    'Type',
    'Title',
    'Category',
    'Payment Method',
    'Amount (BDT)',
    'Note',
  ];
  const rows = expenses.map((exp) => {
    const typeText =
      exp.type === 'income'
        ? 'Income'
        : exp.type === 'transfer'
          ? 'Transfer'
          : exp.type === 'allowance'
            ? 'Allowance'
            : 'Expense';
    const methodText =
      (exp.type === 'transfer' || exp.type === 'allowance') && exp.toPaymentMethod
        ? `${t.paymentMethods[exp.paymentMethod] ?? exp.paymentMethod} -> ${t.paymentMethods[exp.toPaymentMethod] ?? exp.toPaymentMethod}`
        : t.paymentMethods[exp.paymentMethod] ?? exp.paymentMethod;
    const catName =
      (exp.customCategoryId ? customMap.get(exp.customCategoryId)?.name : undefined) ||
      exp.customCategoryName ||
      getScopedCategoryLabel(exp.category, exp.accountScope, lang, t.categories);
    const displayTitle = localizeExpenseTitle(
      exp,
      lang,
      t,
      customCategories
    );
    const displayNote = localizeExpenseNote(exp.note, t);
    return [
      exp.expenseDate,
      exp.transactionTime ?? '',
      exp.type === 'allowance'
        ? 'Business -> Personal'
        : exp.accountScope === 'business'
          ? 'Business'
          : 'Personal',
      typeText,
      `"${displayTitle.replace(/"/g, '""')}"`,
      `"${catName.replace(/"/g, '""')}"`,
      `"${methodText.replace(/"/g, '""')}"`,
      String(exp.amount),
      `"${displayNote.replace(/"/g, '""')}"`,
    ];
  });

  const csvContent =
    '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `expense-track-${monthKey}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
