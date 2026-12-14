import { CATEGORY_MAP, CategoryMeta, ExpenseCategory, ExpenseInput } from '../types/expense';
import { getTodayDateString, shiftDaysDateString } from '../utils/format';

export const PERSONAL_DEFAULT_BUDGET = 25000;
export const PERSONAL_DEFAULT_EXPENSE_CATEGORY: ExpenseCategory = 'food';
export const PERSONAL_DEFAULT_INCOME_CATEGORY: ExpenseCategory = 'salary';

export const PERSONAL_EXPENSE_CATEGORY_KEYS: ExpenseCategory[] = [
  'food',
  'shopping',
  'internet_bill',
  'electricity_bill',
  'rent',
  'commute',
  'travel',
  'event',
  'health',
  'education',
  'entertainment',
  'other',
];

export const PERSONAL_INCOME_CATEGORY_KEYS: ExpenseCategory[] = [
  'salary',
  'freelance',
  'investment',
  'gift',
  'other_income',
];

export const PERSONAL_EXPENSE_CATEGORIES: CategoryMeta[] = PERSONAL_EXPENSE_CATEGORY_KEYS.map(
  (key) => CATEGORY_MAP[key]
);

export const PERSONAL_INCOME_CATEGORIES: CategoryMeta[] = PERSONAL_INCOME_CATEGORY_KEYS.map(
  (key) => CATEGORY_MAP[key]
);

export const PERSONAL_ALL_CATEGORIES: CategoryMeta[] = [
  ...PERSONAL_EXPENSE_CATEGORIES,
  ...PERSONAL_INCOME_CATEGORIES,
];

export const PERSONAL_CATEGORY_LABELS: Record<'bn' | 'en', Partial<Record<ExpenseCategory, string>>> = {
  bn: {
    food: 'খাবার ও ডাইনিং',
    shopping: 'কেনাকাটা',
    internet_bill: 'ইন্টারনেট বিল',
    electricity_bill: 'বিদ্যুৎ বিল',
    rent: 'বাসা ভাড়া',
    commute: 'দৈনিক যাতায়াত ও ভাড়া',
    travel: 'ভ্রমণ ও ট্যুর',
    event: 'ইভেন্ট ও অনুষ্ঠান',
    housing: 'ভাড়া ও বিল (পূর্বের)',
    transport: 'যাতায়াত (পূর্বের)',
    health: 'স্বাস্থ্য',
    education: 'শিক্ষা',
    entertainment: 'বিনোদন',
    other: 'অন্যান্য',
    salary: 'বেতন',
    freelance: 'ফ্রিল্যান্সিং',
    business: 'ব্যবসা',
    investment: 'বিনিয়োগ',
    gift: 'উপহার ও বোনাস',
    other_income: 'অন্যান্য আয়',
  },
  en: {
    food: 'Food & Dining',
    shopping: 'Shopping',
    internet_bill: 'Internet Bill',
    electricity_bill: 'Electricity Bill',
    rent: 'House Rent',
    commute: 'Commute & Fare',
    travel: 'Travel & Trips',
    event: 'Event',
    housing: 'Bills & Rent (Legacy)',
    transport: 'Transport (Legacy)',
    health: 'Health',
    education: 'Education',
    entertainment: 'Entertainment',
    other: 'Others',
    salary: 'Salary',
    freelance: 'Freelance',
    business: 'Business',
    investment: 'Investment',
    gift: 'Gift & Bonus',
    other_income: 'Other Income',
  },
};

export function getPersonalSampleTransactions(lang: 'bn' | 'en'): ExpenseInput[] {
  const today = getTodayDateString();
  if (lang === 'en') {
    return [
      {
        accountScope: 'personal',
        type: 'expense',
        title: 'Food & Dining',
        amount: 250,
        category: 'food',
        paymentMethod: 'bkash',
        expenseDate: today,
        transactionTime: '21:20',
      },
      {
        accountScope: 'personal',
        type: 'expense',
        title: 'Internet Bill',
        amount: 800,
        category: 'internet_bill',
        paymentMethod: 'bkash',
        expenseDate: today,
        transactionTime: '18:05',
      },
      {
        accountScope: 'personal',
        type: 'income',
        title: 'Salary',
        amount: 25000,
        category: 'salary',
        paymentMethod: 'bank',
        expenseDate: today,
        transactionTime: '09:00',
      },
      {
        accountScope: 'personal',
        type: 'expense',
        title: 'Electricity Bill',
        amount: 1500,
        category: 'electricity_bill',
        paymentMethod: 'bkash',
        expenseDate: shiftDaysDateString(1),
        transactionTime: '19:30',
      },
      {
        accountScope: 'personal',
        type: 'expense',
        title: 'Commute & Fare',
        amount: 180,
        category: 'commute',
        paymentMethod: 'cash',
        expenseDate: shiftDaysDateString(2),
        transactionTime: '18:10',
      },
      {
        accountScope: 'personal',
        type: 'expense',
        title: 'House Rent',
        amount: 7000,
        category: 'rent',
        paymentMethod: 'bank',
        expenseDate: shiftDaysDateString(4),
        transactionTime: '10:00',
      },
    ];
  }

  return [
    {
      accountScope: 'personal',
      type: 'expense',
      title: 'খাবার ও ডাইনিং',
      amount: 250,
      category: 'food',
      paymentMethod: 'bkash',
      expenseDate: today,
      transactionTime: '21:20',
    },
    {
      accountScope: 'personal',
      type: 'expense',
      title: 'ইন্টারনেট বিল',
      amount: 800,
      category: 'internet_bill',
      paymentMethod: 'bkash',
      expenseDate: today,
      transactionTime: '18:05',
    },
    {
      accountScope: 'personal',
      type: 'income',
      title: 'বেতন',
      amount: 25000,
      category: 'salary',
      paymentMethod: 'bank',
      expenseDate: today,
      transactionTime: '09:00',
    },
    {
      accountScope: 'personal',
      type: 'expense',
      title: 'বিদ্যুৎ বিল',
      amount: 1500,
      category: 'electricity_bill',
      paymentMethod: 'bkash',
      expenseDate: shiftDaysDateString(1),
      transactionTime: '19:30',
    },
    {
      accountScope: 'personal',
      type: 'expense',
      title: 'দৈনিক যাতায়াত ও ভাড়া',
      amount: 180,
      category: 'commute',
      paymentMethod: 'cash',
      expenseDate: shiftDaysDateString(2),
      transactionTime: '18:10',
    },
    {
      accountScope: 'personal',
      type: 'expense',
      title: 'বাসা ভাড়া',
      amount: 7000,
      category: 'rent',
      paymentMethod: 'bank',
      expenseDate: shiftDaysDateString(4),
      transactionTime: '10:00',
    },
  ];
}
