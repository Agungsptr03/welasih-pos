export const DRINK_CATEGORIES = ['Signature', 'Kopi', 'Non-Kopi'];

export const DEFAULT_STORE_POS_PREFS = {
  enableTableNumber: false,
  defaultBigSizePriceDelta: 5000,
  defaultBigSizeRecipeMultiplier: 1.35,
  takeawayPackagingFee: 2000,
};

export function isDrinkCategory(category, categoryList = null) {
  const clean = String(category || '').trim();
  if (!clean) return false;
  if (Array.isArray(categoryList) && categoryList.length > 0) {
    const matched = categoryList.find(
      (c) => String(c?.name || '').trim().toLowerCase() === clean.toLowerCase()
    );
    if (matched) return matched.station === 'bar';
  }
  return DRINK_CATEGORIES.some((d) => d.toLowerCase() === clean.toLowerCase());
}

export function normalizePackagingFee(rawValue, fallback = DEFAULT_STORE_POS_PREFS.takeawayPackagingFee) {
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0 || num > 100000) {
    return fallback;
  }
  return Math.round(num);
}

export function getCupSizeOptions(product, categoryList = null) {
  if (!product || !isDrinkCategory(product.category, categoryList)) {
    return [];
  }
  const rawDelta = Number(product.bigSizePriceDelta);
  const bigDelta = Number.isFinite(rawDelta) && rawDelta >= 0 && rawDelta <= 100000
    ? Math.round(rawDelta)
    : DEFAULT_STORE_POS_PREFS.defaultBigSizePriceDelta;

  const rawMult = Number(product.bigSizeRecipeMultiplier);
  const bigMultiplier = Number.isFinite(rawMult) && rawMult >= 1 && rawMult <= 3
    ? rawMult
    : DEFAULT_STORE_POS_PREFS.defaultBigSizeRecipeMultiplier;

  return [
    { id: 'regular', label: 'Regular', priceDelta: 0, recipeMultiplier: 1 },
    { id: 'big', label: 'Big Size', priceDelta: bigDelta, recipeMultiplier: bigMultiplier },
  ];
}

export function formatRupiah(amount) {
  const safe = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function resolveOrderLabel({
  orderType,
  enableTableNumber = false,
  tableNumber = '',
  guestLabel = '',
}) {
  if (String(orderType || '').toLowerCase() !== 'dine-in') {
    return '';
  }
  const raw = enableTableNumber ? tableNumber : guestLabel;
  return String(raw || '').trim().slice(0, 40);
}