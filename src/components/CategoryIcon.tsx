import React from 'react';
import {
  Briefcase,
  Store,
  Laptop,
  Gift,
  TrendingUp,
  PlusCircle,
  Utensils,
  ShoppingBasket,
  Bus,
  Zap,
  Home,
  HeartPulse,
  ShoppingBag,
  GraduationCap,
  Smartphone,
  MoreHorizontal,
  Tag,
  ArrowLeftRight,
  Wallet as WalletIcon,
  Landmark,
  Banknote,
} from 'lucide-react';
import { WalletKind } from '../types/finance';

export function CategoryIcon({ icon, className = 'w-5 h-5' }: { icon?: string; className?: string }) {
  switch (icon) {
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'Store':
      return <Store className={className} />;
    case 'Laptop':
      return <Laptop className={className} />;
    case 'Gift':
      return <Gift className={className} />;
    case 'TrendingUp':
      return <TrendingUp className={className} />;
    case 'PlusCircle':
      return <PlusCircle className={className} />;
    case 'Utensils':
      return <Utensils className={className} />;
    case 'ShoppingBasket':
      return <ShoppingBasket className={className} />;
    case 'Bus':
      return <Bus className={className} />;
    case 'Zap':
      return <Zap className={className} />;
    case 'Home':
      return <Home className={className} />;
    case 'HeartPulse':
      return <HeartPulse className={className} />;
    case 'ShoppingBag':
      return <ShoppingBag className={className} />;
    case 'GraduationCap':
      return <GraduationCap className={className} />;
    case 'Smartphone':
      return <Smartphone className={className} />;
    case 'MoreHorizontal':
      return <MoreHorizontal className={className} />;
    case 'Transfer':
      return <ArrowLeftRight className={className} />;
    default:
      return <Tag className={className} />;
  }
}

export function WalletKindIcon({ kind, className = 'w-5 h-5' }: { kind: WalletKind; className?: string }) {
  switch (kind) {
    case 'cash':
      return <Banknote className={className} />;
    case 'bank':
      return <Landmark className={className} />;
    case 'bkash':
    case 'nagad':
    case 'rocket':
      return <Smartphone className={className} />;
    default:
      return <WalletIcon className={className} />;
  }
}
