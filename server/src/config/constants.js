const EXPENSE_CATEGORIES = [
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

const STATEMENT_CATEGORIES = [
  ...EXPENSE_CATEGORIES,
  'Salary',
  'Other',
];

const ALL_CATEGORIES = STATEMENT_CATEGORIES;

const PDF_UNREADABLE_ERROR =
  "I couldn't read this PDF. Upload a text-based statement or enter your details manually.";

module.exports = {
  EXPENSE_CATEGORIES,
  STATEMENT_CATEGORIES,
  ALL_CATEGORIES,
  PDF_UNREADABLE_ERROR,
};
