import { AppState, Category, Wallet } from '../types/finance';
import { getNowDhaka } from './money';

export const STORAGE_KEY = 'my_daily_hisab_state_v1';
const CURRENT_VERSION = 1;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function createDefaultWallets(nowIso: string): Wallet[] {
  return [
    { id: 'wallet_cash', name: 'Cash', kind: 'cash', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
    { id: 'wallet_bank', name: 'Bank', kind: 'bank', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
    { id: 'wallet_bkash', name: 'bKash', kind: 'bkash', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
    { id: 'wallet_nagad', name: 'Nagad', kind: 'nagad', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
    { id: 'wallet_rocket', name: 'Rocket', kind: 'rocket', openingBalancePoisha: 0, archived: false, createdAt: nowIso },
  ];
}

export function createDefaultCategories(): Category[] {
  return [
    // Income
    { id: 'cat_salary', name: 'Salary', nameBn: 'বেতন', type: 'income', icon: 'Briefcase' },
    { id: 'cat_business', name: 'Business', nameBn: 'ব্যবসা', type: 'income', icon: 'Store' },
    { id: 'cat_freelance', name: 'Freelance', nameBn: 'ফ্রিল্যান্স', type: 'income', icon: 'Laptop' },
    { id: 'cat_gift', name: 'Gift / Bonus', nameBn: 'উপহার / বোনাস', type: 'income', icon: 'Gift' },
    { id: 'cat_investment', name: 'Investment', nameBn: 'বিনিয়োগ', type: 'income', icon: 'TrendingUp' },
    { id: 'cat_other_income', name: 'Other Income', nameBn: 'অন্যান্য আয়', type: 'income', icon: 'PlusCircle' },
    // Expense
    { id: 'cat_food', name: 'Food & Dining', nameBn: 'খাবার', type: 'expense', icon: 'Utensils' },
    { id: 'cat_groceries', name: 'Groceries / Bazar', nameBn: 'বাজার', type: 'expense', icon: 'ShoppingBasket' },
    { id: 'cat_transport', name: 'Transport', nameBn: 'যাতায়াত', type: 'expense', icon: 'Bus' },
    { id: 'cat_bills', name: 'Bills & Utilities', nameBn: 'বিল ও ইউটিলিটি', type: 'expense', icon: 'Zap' },
    { id: 'cat_rent', name: 'House Rent', nameBn: 'বাসা ভাড়া', type: 'expense', icon: 'Home' },
    { id: 'cat_health', name: 'Health & Medicine', nameBn: 'স্বাস্থ্য ও ঔষধ', type: 'expense', icon: 'HeartPulse' },
    { id: 'cat_shopping', name: 'Shopping', nameBn: 'কেনাকাটা', type: 'expense', icon: 'ShoppingBag' },
    { id: 'cat_education', name: 'Education', nameBn: 'শিক্ষা', type: 'expense', icon: 'GraduationCap' },
    { id: 'cat_mobile', name: 'Mobile & Internet', nameBn: 'মোবাইল ও ইন্টারনেট', type: 'expense', icon: 'Smartphone' },
    { id: 'cat_other_expense', name: 'Other Expense', nameBn: 'অন্যান্য ব্যয়', type: 'expense', icon: 'MoreHorizontal' },
  ];
}
