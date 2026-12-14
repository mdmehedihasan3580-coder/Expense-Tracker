import {
  ArrowLeftRight,
  Briefcase,
  Bus,
  Car,
  Film,
  Gem,
  Gift,
  GraduationCap,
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
import { CATEGORY_MAP, ExpenseCategory } from '../types/expense';

export function CategoryIcon({
  category,
  title = '',
  size = 'md',
}: {
  category: ExpenseCategory;
  title?: string;
  size?: 'sm' | 'md';
}) {
  const meta = CATEGORY_MAP[category] ?? CATEGORY_MAP.other;
  const lowerTitle = title.toLowerCase();
  const isUtility =
    lowerTitle.includes('bill') ||
    lowerTitle.includes('electric') ||
    lowerTitle.includes('wifi') ||
    lowerTitle.includes('বিদ্যুৎ') ||
    lowerTitle.includes('বিল');

  const boxSize = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  const renderIcon = () => {
    if (category === 'housing' && isUtility) {
      return <Zap className={iconSize} style={{ color: meta.iconColor }} />;
    }
    switch (category) {
      case 'food':
        return <Utensils className={iconSize} style={{ color: meta.iconColor }} />;
      case 'shopping':
        return <ShoppingCart className={iconSize} style={{ color: meta.iconColor }} />;
      case 'internet_bill':
        return <Wifi className={iconSize} style={{ color: meta.iconColor }} />;
      case 'electricity_bill':
        return <Zap className={iconSize} style={{ color: meta.iconColor }} />;
      case 'rent':
      case 'housing':
        return <Home className={iconSize} style={{ color: meta.iconColor }} />;
      case 'commute':
        return <Bus className={iconSize} style={{ color: meta.iconColor }} />;
      case 'travel':
        return <Plane className={iconSize} style={{ color: meta.iconColor }} />;
      case 'event':
        return <PartyPopper className={iconSize} style={{ color: meta.iconColor }} />;
      case 'transport':
        return <Car className={iconSize} style={{ color: meta.iconColor }} />;
      case 'health':
        return <HeartPulse className={iconSize} style={{ color: meta.iconColor }} />;
      case 'education':
        return <GraduationCap className={iconSize} style={{ color: meta.iconColor }} />;
      case 'entertainment':
        return <Film className={iconSize} style={{ color: meta.iconColor }} />;
      case 'salary':
        return <Wallet className={iconSize} style={{ color: meta.iconColor }} />;
      case 'freelance':
        return <Laptop className={iconSize} style={{ color: meta.iconColor }} />;
      case 'business':
        return <Briefcase className={iconSize} style={{ color: meta.iconColor }} />;
      case 'unipin':
        return <Ticket className={iconSize} style={{ color: meta.iconColor }} />;
      case 'diamond':
        return <Gem className={iconSize} style={{ color: meta.iconColor }} />;
      case 'subscription':
        return <Repeat className={iconSize} style={{ color: meta.iconColor }} />;
      case 'investment':
        return <TrendingUp className={iconSize} style={{ color: meta.iconColor }} />;
      case 'gift':
        return <Gift className={iconSize} style={{ color: meta.iconColor }} />;
      case 'transfer':
        return <ArrowLeftRight className={iconSize} style={{ color: meta.iconColor }} />;
      default:
        return <MoreHorizontal className={iconSize} style={{ color: meta.iconColor }} />;
    }
  };

  return (
    <div
      className={`${boxSize} rounded-full flex items-center justify-center shrink-0`}
      style={{ backgroundColor: meta.bgTint }}
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
}
