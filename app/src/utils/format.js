export function formatINR(value, { signed = false, kind } = {}) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  });

  if (kind === 'income') return `+₹${formatted}`;
  if (kind === 'expense') return `-₹${formatted}`;
  if (signed && num > 0) return `+₹${formatted}`;
  if (num < 0) return `-₹${formatted}`;
  return `₹${formatted}`;
}

export const CATEGORY_META = {
  Rent: { icon: 'home-outline', tint: '#E8F4F8', iconColor: '#1E6B7B' },
  Groceries: { icon: 'basket-outline', tint: '#E6F8F1', iconColor: '#16795B' },
  Transport: { icon: 'car-outline', tint: '#EEF2FF', iconColor: '#3B5BDB' },
  Bills: { icon: 'receipt-outline', tint: '#FFF4E5', iconColor: '#B85D00' },
  Subscriptions: { icon: 'repeat-outline', tint: '#F3E8FF', iconColor: '#6D28D9' },
  Shopping: { icon: 'bag-handle-outline', tint: '#FCE7F3', iconColor: '#BE185D' },
  Dining: { icon: 'restaurant-outline', tint: '#FFECE8', iconColor: '#C94227' },
  Healthcare: { icon: 'medkit-outline', tint: '#E0F7FA', iconColor: '#00796B' },
  Entertainment: { icon: 'film-outline', tint: '#FEF3C7', iconColor: '#92400E' },
  Salary: { icon: 'cash-outline', tint: '#DFF8F1', iconColor: '#127A5D' },
  Other: { icon: 'grid-outline', tint: '#F1EFEA', iconColor: '#4A5D57' },
};

export function getCategoryMeta(category) {
  return CATEGORY_META[category] || CATEGORY_META.Other;
}
