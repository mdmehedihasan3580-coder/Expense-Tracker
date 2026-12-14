import { Language, Translations } from '../i18n/translations';
import { AccountScope, CategoryMeta, ExpenseCategory, ExpenseInput } from '../types/expense';
import {
  BUSINESS_ALL_CATEGORIES,
  BUSINESS_CATEGORY_LABELS,
  BUSINESS_DEFAULT_BUDGET,
  BUSINESS_DEFAULT_EXPENSE_CATEGORY,
  BUSINESS_DEFAULT_INCOME_CATEGORY,
  BUSINESS_EXPENSE_CATEGORIES,
  BUSINESS_INCOME_CATEGORIES,
  getBusinessSampleTransactions,
} from './businessLedger';
import {
  getPersonalSampleTransactions,
  PERSONAL_ALL_CATEGORIES,
  PERSONAL_CATEGORY_LABELS,
  PERSONAL_DEFAULT_BUDGET,
  PERSONAL_DEFAULT_EXPENSE_CATEGORY,
  PERSONAL_DEFAULT_INCOME_CATEGORY,
  PERSONAL_EXPENSE_CATEGORIES,
  PERSONAL_INCOME_CATEGORIES,
} from './personalLedger';

export interface ScopedLedgerConfig {
  scope: AccountScope;
  defaultBudget: number;
  defaultExpenseCategory: ExpenseCategory;
  defaultIncomeCategory: ExpenseCategory;
  expenseCategories: CategoryMeta[];
  incomeCategories: CategoryMeta[];
  allCategories: CategoryMeta[];
  categoryLabels: Record<Language, Partial<Record<ExpenseCategory, string>>>;
  getSampleTransactions: (lang: Language) => ExpenseInput[];
}

const PERSONAL_CONFIG: ScopedLedgerConfig = {
  scope: 'personal',
  defaultBudget: PERSONAL_DEFAULT_BUDGET,
  defaultExpenseCategory: PERSONAL_DEFAULT_EXPENSE_CATEGORY,
  defaultIncomeCategory: PERSONAL_DEFAULT_INCOME_CATEGORY,
  expenseCategories: PERSONAL_EXPENSE_CATEGORIES,
  incomeCategories: PERSONAL_INCOME_CATEGORIES,
  allCategories: PERSONAL_ALL_CATEGORIES,
  categoryLabels: PERSONAL_CATEGORY_LABELS,
  getSampleTransactions: getPersonalSampleTransactions,
};

const BUSINESS_CONFIG: ScopedLedgerConfig = {
  scope: 'business',
  defaultBudget: BUSINESS_DEFAULT_BUDGET,
  defaultExpenseCategory: BUSINESS_DEFAULT_EXPENSE_CATEGORY,
  defaultIncomeCategory: BUSINESS_DEFAULT_INCOME_CATEGORY,
  expenseCategories: BUSINESS_EXPENSE_CATEGORIES,
  incomeCategories: BUSINESS_INCOME_CATEGORIES,
  allCategories: BUSINESS_ALL_CATEGORIES,
  categoryLabels: BUSINESS_CATEGORY_LABELS,
  getSampleTransactions: getBusinessSampleTransactions,
};

export function getLedgerConfig(scope: AccountScope): ScopedLedgerConfig {
  return scope === 'business' ? BUSINESS_CONFIG : PERSONAL_CONFIG;
}

export function getScopedCategoryLabel(
  category: ExpenseCategory,
  scope: AccountScope,
  lang: Language,
  fallbackDict: Translations['categories']
): string {
  const scoped = getLedgerConfig(scope).categoryLabels[lang]?.[category];
  return scoped ?? fallbackDict[category] ?? category;
}
