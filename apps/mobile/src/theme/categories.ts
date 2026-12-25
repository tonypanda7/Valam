export type CategoryKey =
  | 'FOOD'
  | 'TRANSPORT'
  | 'SHOPPING'
  | 'HEALTH'
  | 'UTILITIES'
  | 'ENTERTAINMENT'
  | 'SALARY'
  | 'INVESTMENT'
  | 'TRANSFER'
  | 'OTHER'
  | 'UNIDENTIFIED'

export const CATEGORY_META: Record<CategoryKey, { label: string; color: string }> = {
  FOOD: { label: 'Food & Dining', color: '#145944' },
  TRANSPORT: { label: 'Transport', color: '#407665' },
  SHOPPING: { label: 'Shopping', color: '#b37b30' },
  UTILITIES: { label: 'Utilities', color: '#2f807b' },
  HEALTH: { label: 'Health', color: '#107657' },
  ENTERTAINMENT: { label: 'Entertainment', color: '#ac6348' },
  SALARY: { label: 'Salary', color: '#16a34a' },
  INVESTMENT: { label: 'Investment', color: '#627853' },
  TRANSFER: { label: 'Transfer', color: '#0ea5e9' },
  OTHER: { label: 'Other', color: '#7a7a8a' },
  UNIDENTIFIED: { label: 'Unidentified', color: '#9a9aa5' },
}

// Matches backend's `validCategories` filter (everything except UNIDENTIFIED)
export const REVIEW_CATEGORIES = (Object.keys(CATEGORY_META) as CategoryKey[]).filter(
  (c) => c !== 'UNIDENTIFIED',
)

export function categoryMeta(category?: string) {
  const key = (category?.toUpperCase() as CategoryKey) || 'UNIDENTIFIED'
  return CATEGORY_META[key] ?? { label: category || 'Unidentified', color: '#64766d' }
}
