const DRINK_CATEGORIES = ['Signature', 'Kopi', 'Non-Kopi'];

const DEFAULT_CUP_SIZES = Object.freeze({
  regular: Object.freeze({
    id: 'regular',
    label: 'Regular',
    priceDelta: 0,
    recipeMultiplier: 1,
  }),
  big: Object.freeze({
    id: 'big',
    label: 'Big Size',
    priceDelta: 5000,
    recipeMultiplier: 1.35,
  }),
});

function isDrinkCategory(category) {
  return DRINK_CATEGORIES.includes(String(category || '').trim());
}

function toSafeNumber(value, fallback, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  if (num < min || num > max) return fallback;
  return num;
}

function normalizeCupSize(rawSize, category, productOverrides = {}) {
  if (!isDrinkCategory(category)) {
    return {
      id: 'regular',
      label: 'Regular',
      priceDelta: 0,
      recipeMultiplier: 1,
      applicable: false,
    };
  }

  const normalized = String(rawSize || 'regular').trim().toLowerCase();
  if (normalized !== 'big') {
    return {
      ...DEFAULT_CUP_SIZES.regular,
      applicable: true,
    };
  }

  const priceDelta = toSafeNumber(
    productOverrides.bigSizePriceDelta,
    DEFAULT_CUP_SIZES.big.priceDelta,
    0,
    100000
  );
  const recipeMultiplier = toSafeNumber(
    productOverrides.bigSizeRecipeMultiplier,
    DEFAULT_CUP_SIZES.big.recipeMultiplier,
    1,
    3
  );

  return {
    id: 'big',
    label: 'Big Size',
    priceDelta: Math.round(priceDelta),
    recipeMultiplier,
    applicable: true,
  };
}

function scaleRecipeForCupSize(recipeItems, cupSizeMeta) {
  const multiplier = cupSizeMeta && Number.isFinite(cupSizeMeta.recipeMultiplier)
    ? cupSizeMeta.recipeMultiplier
    : 1;
  if (!Array.isArray(recipeItems)) return [];
  return recipeItems.map((item) => ({
    ...item,
    qty: Math.round(Number(item.qty || 0) * multiplier * 100) / 100,
  }));
}

module.exports = {
  DRINK_CATEGORIES,
  DEFAULT_CUP_SIZES,
  isDrinkCategory,
  normalizeCupSize,
  scaleRecipeForCupSize,
};