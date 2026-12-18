import {
  ArrowLeftRight,
  Briefcase,
  Bus,
  Car,
  Film,
  Gem,
  Gift,
  GraduationCap,
  Handshake,
  HeartPulse,
  Home,
  Laptop,
  MoreHorizontal,
  PartyPopper,
  Plane,
  Repeat,
  ShoppingCart,
  Ticket,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  AccountScope,
  CATEGORY_MAP,
  ExpenseCategory,
  TransactionType,
} from '../types/expense';
import { glassBadgeStyle } from '../utils/glassBadge';

export function CategoryIcon({
  category,
  title = '',
  type,
  debtId,
  accountScope,
  size = 'md',
  onAccent = false,
}: {
  category: ExpenseCategory;
  title?: string;
  type?: TransactionType;
  debtId?: string;
  accountScope?: AccountScope;
  size?: 'sm' | 'md';
  onAccent?: boolean;
}) {
  const meta = CATEGORY_MAP[category] ?? CATEGORY_MAP.other;
  const lowerTitle = title.trim().toLowerCase();
  const isUtility =
    lowerTitle.includes('bill') ||
    lowerTitle.includes('electric') ||
    lowerTitle.includes('wifi') ||
    lowerTitle.includes('বিদ্যুৎ') ||
    lowerTitle.includes('বিল');

  const isDebtGiven =
    lowerTitle.startsWith('বাকি প্রদান:') ||
    lowerTitle.startsWith('debt given:') ||
    lowerTitle.startsWith('বাকি পরিশোধ:') ||
    lowerTitle.startsWith('debt paid:') ||
    (Boolean(debtId) &&
      type === 'expense' &&
      (category === 'other' || accountScope === 'personal'));

  const isDebtTaken =
    !isDebtGiven &&
    (lowerTitle.startsWith('নগদ ধার গ্রহণ:') ||
      lowerTitle.startsWith('loan received:') ||
      lowerTitle.startsWith('debt taken:') ||
      (accountScope !== 'business' &&
        (lowerTitle.startsWith('বাকি আদায়:') ||
          lowerTitle.startsWith('বাকি আদায়:') ||
          lowerTitle.startsWith('debt collected:'))) ||
      (Boolean(debtId) &&
        type === 'income' &&
        (category === 'other_income' || accountScope === 'personal')));

  const boxSize = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-[19px] h-[19px]';
  const strokeWidth = 1.9;

  const badgeColors = isDebtGiven
    ? { iconColor: '#DC2626', bgTint: '#FEE2E2' }
    : isDebtTaken
      ? { iconColor: '#16A34A', bgTint: '#DCFCE7' }
      : { iconColor: meta.iconColor, bgTint: meta.bgTint };

  const renderIcon = () => {
    if (isDebtGiven || isDebtTaken) {
      return <Handshake className={iconSize} strokeWidth={strokeWidth} />;
    }
    if (category === 'housing' && isUtility) {
      return <Zap className={iconSize} strokeWidth={strokeWidth} />;
    }
    switch (category) {
      case 'food':
        return <Utensils className={iconSize} strokeWidth={strokeWidth} />;
      case 'shopping':
        return <ShoppingCart className={iconSize} strokeWidth={strokeWidth} />;
      case 'internet_bill':
        return <Wifi className={iconSize} strokeWidth={strokeWidth} />;
      case 'electricity_bill':
        return <Zap className={iconSize} strokeWidth={strokeWidth} />;
      case 'rent':
      case 'housing':
        return <Home className={iconSize} strokeWidth={strokeWidth} />;
      case 'commute':
        return <Bus className={iconSize} strokeWidth={strokeWidth} />;
      case 'travel':
        return <Plane className={iconSize} strokeWidth={strokeWidth} />;
      case 'event':
        return <PartyPopper className={iconSize} strokeWidth={strokeWidth} />;
      case 'transport':
        return <Car className={iconSize} strokeWidth={strokeWidth} />;
      case 'health':
        return <HeartPulse className={iconSize} strokeWidth={strokeWidth} />;
      case 'education':
        return <GraduationCap className={iconSize} strokeWidth={strokeWidth} />;
      case 'entertainment':
        return <Film className={iconSize} strokeWidth={strokeWidth} />;
      case 'salary':
        return <Wallet className={iconSize} strokeWidth={strokeWidth} />;
      case 'freelance':
        return <Laptop className={iconSize} strokeWidth={strokeWidth} />;
      case 'business':
        return <Briefcase className={iconSize} strokeWidth={strokeWidth} />;
      case 'unipin':
        return <Ticket className={iconSize} strokeWidth={strokeWidth} />;
      case 'diamond':
        return <Gem className={iconSize} strokeWidth={strokeWidth} />;
      case 'subscription':
        return <Repeat className={iconSize} strokeWidth={strokeWidth} />;
      case 'investment':
        return <TrendingUp className={iconSize} strokeWidth={strokeWidth} />;
      case 'gift':
        return <Gift className={iconSize} strokeWidth={strokeWidth} />;
      case 'transfer':
        return <ArrowLeftRight className={iconSize} strokeWidth={strokeWidth} />;
      default:
        return <MoreHorizontal className={iconSize} strokeWidth={strokeWidth} />;
    }
  };

  return (
    <div
      className={`${boxSize} rounded-full liquid-icon-badge ${
        onAccent ? 'liquid-icon-badge-on-accent' : ''
      } flex items-center justify-center shrink-0`}
      style={
        onAccent
          ? undefined
          : glassBadgeStyle(badgeColors.iconColor, badgeColors.bgTint)
      }
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
}
