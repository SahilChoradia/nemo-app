export const API_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://192.168.1.2:4000';

export const EXPENSE_CATEGORIES = [
  'Rent',
  'Groceries',
  'Transport',
  'Bills',
  'Subscriptions',
  'Shopping',
  'Dining',
  'Healthcare',
  'Entertainment',
];

export const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, 'Salary', 'Other'];

export const AGE_RANGES = ['18-24', '25-34', '35-44', '45-54', '55+'];

export const EMPLOYMENT_OPTIONS = [
  'Full-time',
  'Part-time',
  'Self-employed',
  'Student',
  'Between jobs',
];

export const PAY_FREQUENCIES = ['Monthly', 'Bi-weekly', 'Weekly', 'Irregular'];

export const GOAL_CHIPS = [
  'Emergency fund',
  'Pay off debt',
  'Save for travel',
  'Buy a home',
  'Invest monthly',
  'Track every rupee',
];

export const CHALLENGE_CHIPS = [
  'Dining out too often',
  'Subscription creep',
  'Impulse shopping',
  'Irregular income',
  'Unexpected bills',
  'Saving consistently',
];

export const CHAT_SUGGESTIONS = [
  'Where is most of my money going this month?',
  'Which categories are closest to their limit?',
  'How much can I safely save this month?',
  'What subscriptions am I paying for?',
];
