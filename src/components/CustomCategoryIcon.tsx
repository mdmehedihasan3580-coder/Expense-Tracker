import {
  BookOpen,
  Briefcase,
  Car,
  Coffee,
  Gift,
  Heart,
  Home,
  ShoppingBag,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react';
import { CustomCategoryIconKey } from '../types/expense';
import { glassBadgeStyle } from '../utils/glassBadge';

export const CUSTOM_ICON_OPTIONS: CustomCategoryIconKey[] = [
  'tag',
  'coffee',
  'utensils',
  'shopping',
  'car',
  'home',
  'zap',
  'wifi',
  'heart',
  'book',
  'gift',
  'briefcase',
  'wallet',
  'trending',
];

export const CUSTOM_COLOR_PRESETS: string[] = [
  '#3B50E8',
  '#16A34A',
  '#EF4444',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#0D9488',
  '#475569',
];

export function CustomCategoryIcon({
  icon,
  color,
  size = 'md',
  onAccent = false,
}: {
  icon: CustomCategoryIconKey;
  color: string;
  size?: 'sm' | 'md';
  onAccent?: boolean;
}) {
  const boxSize = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-[19px] h-[19px]';
  const strokeWidth = 1.9;

  const renderIcon = () => {
    switch (icon) {
      case 'coffee':
        return <Coffee className={iconSize} strokeWidth={strokeWidth} />;
      case 'utensils':
        return <Utensils className={iconSize} strokeWidth={strokeWidth} />;
      case 'shopping':
        return <ShoppingBag className={iconSize} strokeWidth={strokeWidth} />;
      case 'car':
        return <Car className={iconSize} strokeWidth={strokeWidth} />;
      case 'home':
        return <Home className={iconSize} strokeWidth={strokeWidth} />;
      case 'zap':
        return <Zap className={iconSize} strokeWidth={strokeWidth} />;
      case 'wifi':
        return <Wifi className={iconSize} strokeWidth={strokeWidth} />;
      case 'heart':
        return <Heart className={iconSize} strokeWidth={strokeWidth} />;
      case 'book':
        return <BookOpen className={iconSize} strokeWidth={strokeWidth} />;
      case 'gift':
        return <Gift className={iconSize} strokeWidth={strokeWidth} />;
      case 'briefcase':
        return <Briefcase className={iconSize} strokeWidth={strokeWidth} />;
      case 'wallet':
        return <Wallet className={iconSize} strokeWidth={strokeWidth} />;
      case 'trending':
        return <TrendingUp className={iconSize} strokeWidth={strokeWidth} />;
      case 'tag':
      default:
        return <Tag className={iconSize} strokeWidth={strokeWidth} />;
    }
  };

  return (
    <div
      className={`${boxSize} rounded-full liquid-icon-badge ${
        onAccent ? 'liquid-icon-badge-on-accent' : ''
      } flex items-center justify-center shrink-0`}
      style={onAccent ? undefined : glassBadgeStyle(color)}
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
}
