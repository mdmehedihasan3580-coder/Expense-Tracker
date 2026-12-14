import { CATEGORY_MAP, CategoryMeta, ExpenseCategory, ExpenseInput } from '../types/expense';
import { getTodayDateString, shiftDaysDateString } from '../utils/format';

export const BUSINESS_DEFAULT_BUDGET = 50000;
export const BUSINESS_DEFAULT_EXPENSE_CATEGORY: ExpenseCategory = 'unipin';
export const BUSINESS_DEFAULT_INCOME_CATEGORY: ExpenseCategory = 'unipin';

export const BUSINESS_EXPENSE_CATEGORY_KEYS: ExpenseCategory[] = [
  'unipin',
  'diamond',
  'subscription',
  'other',
];

export const BUSINESS_INCOME_CATEGORY_KEYS: ExpenseCategory[] = [
  'unipin',
  'diamond',
  'subscription',
  'other_income',
];

export const BUSINESS_EXPENSE_CATEGORIES: CategoryMeta[] = BUSINESS_EXPENSE_CATEGORY_KEYS.map(
  (key) => CATEGORY_MAP[key]
);

export const BUSINESS_INCOME_CATEGORIES: CategoryMeta[] = BUSINESS_INCOME_CATEGORY_KEYS.map(
  (key) => CATEGORY_MAP[key]
);

export const BUSINESS_ALL_CATEGORIES: CategoryMeta[] = [
  ...BUSINESS_EXPENSE_CATEGORIES,
  ...BUSINESS_INCOME_CATEGORIES,
];

export const BUSINESS_CATEGORY_LABELS: Record<'bn' | 'en', Partial<Record<ExpenseCategory, string>>> = {
  bn: {
    unipin: 'ইউনিপিন',
    diamond: 'ডায়মন্ড',
    subscription: 'সাবস্ক্রিপশন',
    shopping: 'মালামাল ও স্টক',
    housing: 'দোকান ভাড়া ও ইউটিলিটি',
    transport: 'কুরিয়ার ও ডেলিভারি',
    entertainment: 'মার্কেটিং ও প্রচারণা',
    education: 'কর্মী ও প্রশিক্ষণ',
    food: 'আপ্যায়ন ও খাবার',
    other: 'অন্যান্য খরচ',
    business: 'ব্যবসায়িক বিক্রি',
    freelance: 'সার্ভিস ও ক্লায়েন্ট',
    investment: 'মূলধন ও বিনিয়োগ',
    gift: 'কমিশন ও বোনাস',
    other_income: 'অন্যান্য আয়',
  },
  en: {
    unipin: 'UniPin',
    diamond: 'Diamond',
    subscription: 'Subscription',
    shopping: 'Inventory & Supplies',
    housing: 'Shop Rent & Utilities',
    transport: 'Courier & Delivery',
    entertainment: 'Marketing & Ads',
    education: 'Staff & Training',
    food: 'Meals & Hospitality',
    other: 'Other Expenses',
    business: 'Sales & Revenue',
    freelance: 'Client Services',
    investment: 'Capital & Investment',
    gift: 'Commission & Bonus',
    other_income: 'Other Income',
  },
};

export function getBusinessSampleTransactions(lang: 'bn' | 'en'): ExpenseInput[] {
  const today = getTodayDateString();
  if (lang === 'en') {
    return [
      {
        accountScope: 'business',
        type: 'income',
        title: 'UniPin Sale',
        amount: 4500,
        category: 'unipin',
        paymentMethod: 'bkash',
        expenseDate: today,
        transactionTime: '17:30',
      },
      {
        accountScope: 'business',
        type: 'expense',
        title: 'UniPin Purchase',
        amount: 4000,
        category: 'unipin',
        paymentMethod: 'bank',
        expenseDate: today,
        transactionTime: '14:15',
      },
      {
        accountScope: 'business',
        type: 'income',
        title: 'UniPin Sale',
        amount: 2200,
        category: 'unipin',
        paymentMethod: 'nagad',
        expenseDate: shiftDaysDateString(1),
        transactionTime: '13:20',
      },
    ];
  }

  return [
    {
      accountScope: 'business',
      type: 'income',
      title: 'ইউনিপিন বিক্রি',
      amount: 4500,
      category: 'unipin',
      paymentMethod: 'bkash',
      expenseDate: today,
      transactionTime: '17:30',
    },
    {
      accountScope: 'business',
      type: 'expense',
      title: 'ইউনিপিন ক্রয়',
      amount: 4000,
      category: 'unipin',
      paymentMethod: 'bank',
      expenseDate: today,
      transactionTime: '14:15',
    },
    {
      accountScope: 'business',
      type: 'income',
      title: 'ইউনিপিন বিক্রি',
      amount: 2200,
      category: 'unipin',
      paymentMethod: 'nagad',
      expenseDate: shiftDaysDateString(1),
      transactionTime: '13:20',
    },
  ];
}
