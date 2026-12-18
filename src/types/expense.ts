export type TransactionType = 'expense' | 'income' | 'transfer' | 'allowance';

export type AccountScope = 'personal' | 'business';

export type ViewScope = 'personal' | 'business' | 'both';

export type AccountMode = 'both' | 'personal' | 'business';

export type ExpenseCategory =
  | 'food'
  | 'shopping'
  | 'internet_bill'
  | 'electricity_bill'
  | 'rent'
  | 'commute'
  | 'travel'
  | 'event'
  | 'housing'
  | 'transport'
  | 'health'
  | 'education'
  | 'entertainment'
  | 'other'
  | 'salary'
  | 'freelance'
  | 'business'
  | 'unipin'
  | 'diamond'
  | 'subscription'
  | 'investment'
  | 'gift'
  | 'other_income'
  | 'transfer';

export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'card' | 'bank';

export type CustomCategoryIconKey =
  | 'tag'
  | 'coffee'
  | 'utensils'
  | 'shopping'
  | 'car'
  | 'home'
  | 'zap'
  | 'wifi'
  | 'heart'
  | 'book'
  | 'gift'
  | 'briefcase'
  | 'wallet'
  | 'trending';

export interface CustomCategory {
  id: string;
  ownerId: string;
  accountScope: AccountScope;
  type: 'expense' | 'income';
  name: string;
  icon: CustomCategoryIconKey;
  color: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomCategoryInput {
  accountScope: AccountScope;
  type: 'expense' | 'income';
  name: string;
  icon: CustomCategoryIconKey;
  color: string;
}

export interface RecurringRule {
  id: string;
  ownerId: string;
  accountScope: AccountScope;
  type: 'expense' | 'income';
  title: string;
  amount: number;
  category: ExpenseCategory;
  customCategoryId?: string;
  customCategoryName?: string;
  paymentMethod: PaymentMethod;
  dayOfMonth: number; // 1..28
  enabled: boolean;
  autoAdd: boolean;
  lastAppliedCycle?: string; // YYYY-MM
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecurringRuleInput {
  accountScope: AccountScope;
  type: 'expense' | 'income';
  title: string;
  amount: number;
  category: ExpenseCategory;
  customCategoryId?: string;
  customCategoryName?: string;
  paymentMethod: PaymentMethod;
  dayOfMonth: number;
  enabled: boolean;
  autoAdd: boolean;
  lastAppliedCycle?: string;
  note?: string;
}

export interface SavingsGoal {
  id: string;
  ownerId: string;
  accountScope: AccountScope;
  title: string;
  targetAmount: number;
  savedAmount: number;
  color: string;
  targetDate?: string; // YYYY-MM-DD
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavingsGoalInput {
  accountScope: AccountScope;
  title: string;
  targetAmount: number;
  savedAmount?: number;
  color: string;
  targetDate?: string;
  note?: string;
}

export interface Expense {
  id: string;
  ownerId: string;
  accountScope: AccountScope;
  toAccountScope?: AccountScope;
  type: TransactionType;
  title: string;
  amount: number;
  category: ExpenseCategory;
  customCategoryId?: string;
  customCategoryName?: string;
  paymentMethod: PaymentMethod;
  toPaymentMethod?: PaymentMethod;
  debtId?: string;
  expenseDate: string; // YYYY-MM-DD
  transactionTime?: string; // HH:MM
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseInput {
  accountScope: AccountScope;
  toAccountScope?: AccountScope;
  type: TransactionType;
  title: string;
  amount: number;
  category: ExpenseCategory;
  customCategoryId?: string;
  customCategoryName?: string;
  paymentMethod: PaymentMethod;
  toPaymentMethod?: PaymentMethod;
  debtId?: string;
  expenseDate: string;
  transactionTime?: string;
  note?: string;
}

export type DebtDirection = 'receivable' | 'payable';
export type DebtFundingMode = 'credit' | 'wallet';
export type PersonalFundingSource = 'budget' | 'savings' | 'other';
export type DebtStatus = 'open' | 'partial' | 'settled';

export interface DebtRecord {
  id: string;
  ownerId: string;
  accountScope: AccountScope;
  direction: DebtDirection;
  fundingMode: DebtFundingMode;
  fundingSource?: PersonalFundingSource;
  linkedSavingsGoalId?: string;
  linkedSavingsGoalTitle?: string;
  personName: string;
  itemTitle: string;
  totalAmount: number;
  paidAmount: number;
  costAmount?: number;
  linkedDebtId?: string;
  paymentMethod?: PaymentMethod;
  linkedExpenseId?: string;
  debtDate: string; // YYYY-MM-DD
  status: DebtStatus;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DebtCreateInput {
  accountScope: AccountScope;
  direction: DebtDirection;
  fundingMode: DebtFundingMode;
  fundingSource?: PersonalFundingSource;
  linkedSavingsGoalId?: string;
  linkedSavingsGoalTitle?: string;
  personName: string;
  itemTitle: string;
  totalAmount: number;
  costAmount?: number;
  linkedDebtId?: string;
  paymentMethod?: PaymentMethod;
  debtDate: string;
  note?: string;
}

export interface TradeDealInput {
  accountScope: AccountScope;
  itemTitle: string;
  supplierName: string;
  buyCost: number;
  supplierFundingMode: DebtFundingMode;
  supplierPaymentMethod: PaymentMethod;
  customerName: string;
  sellPrice: number;
  customerFundingMode: DebtFundingMode;
  customerPaymentMethod: PaymentMethod;
  dealDate: string;
  note?: string;
}

export interface DebtSettlement {
  id: string;
  ownerId: string;
  debtId: string;
  accountScope: AccountScope;
  direction: DebtDirection;
  amount: number;
  paymentMethod: PaymentMethod;
  affectWallet: boolean;
  restoreSavings?: boolean;
  linkedSavingsGoalId?: string;
  linkedExpenseId?: string;
  settlementDate: string; // YYYY-MM-DD
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DebtSettlementInput {
  debtId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  affectWallet: boolean;
  restoreSavings?: boolean;
  settlementDate: string;
  note?: string;
}

export interface PersonFifoPaymentTarget {
  personName: string;
  direction: DebtDirection;
}

export interface PersonFifoPaymentInput {
  personName: string;
  direction: DebtDirection;
  amount: number;
  paymentMethod: PaymentMethod;
  affectWallet: boolean;
  settlementDate: string;
  note?: string;
}

export type BusinessPersonRole = 'customer' | 'supplier' | 'both';

export interface BusinessPerson {
  id: string;
  ownerId: string;
  name: string;
  role: BusinessPersonRole;
  phone?: string;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessPersonInput {
  name: string;
  role: BusinessPersonRole;
  phone?: string;
  note?: string;
}

export type BusinessTradeMode = 'buy' | 'sell';
export type BusinessItemOption = 'unipin' | 'diamond' | 'subscription' | 'other';

export interface BusinessTradeInput {
  mode: BusinessTradeMode;
  amount: number;
  itemOption: BusinessItemOption;
  customItemTitle?: string;
  fundingMode: DebtFundingMode;
  paymentMethod: PaymentMethod;
  personName: string;
  costAmount?: number;
  tradeDate: string;
  note?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  monthlyBudget: number;
  businessBudget?: number;
  currency: 'BDT';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const BLUEPRINT_LIMITS = {
  ID_MAX_LEN: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DISPLAY_NAME_MAX_LEN: 100,
  PERSON_NAME_MAX_LEN: 100,
  PHONE_MAX_LEN: 30,
  TITLE_MAX_LEN: 120,
  CUSTOM_CATEGORY_NAME_MAX_LEN: 50,
  GOAL_TITLE_MAX_LEN: 100,
  NOTE_MAX_LEN: 300,
  MAX_AMOUNT: 100000000,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  TIME_PATTERN: /^\d{2}:\d{2}$/,
  CYCLE_PATTERN: /^\d{4}-\d{2}$/,
} as const;

export interface CategoryMeta {
  key: ExpenseCategory;
  type: TransactionType;
  barColor: string;
  bgTint: string;
  iconColor: string;
}

export const EXPENSE_ONLY_CATEGORIES: CategoryMeta[] = [
  { key: 'food', type: 'expense', barColor: '#60A5FA', bgTint: '#FFEAD5', iconColor: '#EA580C' },
  { key: 'shopping', type: 'expense', barColor: '#FBBF24', bgTint: '#DBEAFE', iconColor: '#2563EB' },
  { key: 'internet_bill', type: 'expense', barColor: '#38BDF8', bgTint: '#DCEEFF', iconColor: '#0284C7' },
  { key: 'electricity_bill', type: 'expense', barColor: '#F59E0B', bgTint: '#FEF0C7', iconColor: '#D97706' },
  { key: 'rent', type: 'expense', barColor: '#818CF8', bgTint: '#F3E8FF', iconColor: '#7C3AED' },
  { key: 'commute', type: 'expense', barColor: '#34D399', bgTint: '#CCFBF1', iconColor: '#0D9488' },
  { key: 'travel', type: 'expense', barColor: '#2DD4BF', bgTint: '#CCFBF1', iconColor: '#0F766E' },
  { key: 'event', type: 'expense', barColor: '#F472B6', bgTint: '#FCE7F3', iconColor: '#DB2777' },
  { key: 'housing', type: 'expense', barColor: '#818CF8', bgTint: '#EDE9FE', iconColor: '#7C3AED' },
  { key: 'transport', type: 'expense', barColor: '#34D399', bgTint: '#D1FAE5', iconColor: '#059669' },
  { key: 'health', type: 'expense', barColor: '#F87171', bgTint: '#FEF2F2', iconColor: '#DC2626' },
  { key: 'education', type: 'expense', barColor: '#6366F1', bgTint: '#EEF2FF', iconColor: '#4F46E5' },
  { key: 'entertainment', type: 'expense', barColor: '#C084FC', bgTint: '#FAF5FF', iconColor: '#9333EA' },
  { key: 'other', type: 'expense', barColor: '#A78BFA', bgTint: '#F1F5F9', iconColor: '#475569' },
];

export const INCOME_ONLY_CATEGORIES: CategoryMeta[] = [
  { key: 'salary', type: 'income', barColor: '#22C55E', bgTint: '#DCFCE7', iconColor: '#16A34A' },
  { key: 'freelance', type: 'income', barColor: '#10B981', bgTint: '#D1FAE5', iconColor: '#059669' },
  { key: 'business', type: 'income', barColor: '#0EA5E9', bgTint: '#E0F2FE', iconColor: '#0284C7' },
  { key: 'unipin', type: 'expense', barColor: '#6366F1', bgTint: '#EEF2FF', iconColor: '#3B50E8' },
  { key: 'diamond', type: 'income', barColor: '#06B6D4', bgTint: '#ECFEFF', iconColor: '#0891B2' },
  { key: 'subscription', type: 'income', barColor: '#8B5CF6', bgTint: '#F5F3FF', iconColor: '#7C3AED' },
  { key: 'investment', type: 'income', barColor: '#6366F1', bgTint: '#EEF2FF', iconColor: '#4F46E5' },
  { key: 'gift', type: 'income', barColor: '#EC4899', bgTint: '#FCE7F3', iconColor: '#DB2777' },
  { key: 'other_income', type: 'income', barColor: '#14B8A6', bgTint: '#CCFBF1', iconColor: '#0D9488' },
];

export const TRANSFER_CATEGORY_META: CategoryMeta = {
  key: 'transfer',
  type: 'transfer',
  barColor: '#4F46E5',
  bgTint: '#EEF2FF',
  iconColor: '#4F46E5',
};

export const ALL_CATEGORIES: CategoryMeta[] = [
  ...EXPENSE_ONLY_CATEGORIES,
  ...INCOME_ONLY_CATEGORIES,
  TRANSFER_CATEGORY_META,
];

export const CATEGORY_MAP: Record<ExpenseCategory, CategoryMeta> =
  ALL_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.key] = item;
      return acc;
    },
    {} as Record<ExpenseCategory, CategoryMeta>
  );

export const PAYMENT_METHODS: { key: PaymentMethod }[] = [
  { key: 'cash' },
  { key: 'bkash' },
  { key: 'nagad' },
  { key: 'card' },
  { key: 'bank' },
];
