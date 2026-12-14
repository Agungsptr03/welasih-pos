export const MENU_MEDIA = {
  'p-001': { vol: '220 ml', badge: 'Best Seller', unsplash: '1461023058943-07fcbe16d735', q: 'iced coffee milk latte glass' },
  'p-003': { vol: '240 ml', badge: 'Signature',   unsplash: '1517701550927-30cf4ba1dba5', q: 'iced coconut cream coffee' },
  'p-005': { vol: '240 ml', badge: 'Refreshing',  unsplash: '1499638673689-79a0b5115d87', q: 'iced berry peach drink glass' },
  'p-007': { vol: '250 ml', badge: 'Signature',   unsplash: '1572490122747-3968b75cc699', q: 'cream foam cold brew glass' },
  'p-009': { vol: '180 ml', badge: 'Double Ristretto', unsplash: '1534778101976-62847782c213', q: 'flat white latte art cup' },
  'p-010': { vol: '200 ml', badge: 'Dual Shot',   unsplash: '1509042239860-f550ce710b93', q: 'espresso milk coffee cup' },
  'p-011': { vol: '220 ml', badge: null,          unsplash: '1572442388796-11668a67e53d', q: 'cappuccino white ceramic cup' },
  'p-012': { vol: '200 ml', badge: '0 Kalori',    unsplash: '1514432324607-a09d9b4aefdd', q: 'americano black coffee cup' },
  'p-013': { vol: '220 ml', badge: 'Citrus Espresso', unsplash: '1495474472287-4d71bcdd2085', q: 'iced espresso tonic lime' },
  'p-014': { vol: '220 ml', badge: 'Populer',     unsplash: '1485808191679-5f86510681a2', q: 'iced spanish condensed milk latte' },
  'p-016': { vol: '220 ml', badge: null,          unsplash: '1541167760496-1628856ab772', q: 'salted caramel latte art' },
  'p-018': { vol: '240 ml', badge: null,          unsplash: '1578314675249-a6910f80cc4e', q: 'iced caramel macchiato layered' },
  'p-020': { vol: '200 ml', badge: 'Bold',        unsplash: '1511920170033-f8396924c348', q: 'dirty latte layered espresso' },
  'p-021': { vol: '240 ml', badge: 'Fusion',      unsplash: '1536256263959-770b48d82b0a', q: 'iced matcha espresso layered' },
  'p-022': { vol: '240 ml', badge: 'Favorit',     unsplash: '1515823064-d6e0c04616a7',     q: 'strawberry matcha latte iced' },
  'p-023': { vol: '250 ml', badge: null,          unsplash: '1563805042-7684c019e1cb',     q: 'matcha ice cream float' },
  'p-024': { vol: '240 ml', badge: null,          unsplash: '1582793988951-9aed5509eb97', q: 'matcha coconut water drink' },
  'p-025': { vol: '220 ml', badge: 'Populer',     unsplash: '1515823064-d6e0c04616a7',     q: 'hot matcha green tea latte' },
  'p-027': { vol: '220 ml', badge: null,          unsplash: '1577968897966-3d4325b36b61', q: 'charcoal black sesame latte' },
  'p-029': { vol: '240 ml', badge: 'Creamy',      unsplash: '1542990253-0d0f5be5f0ed',     q: 'iced chocolate drink cream' },
  'p-031': { vol: '250 ml', badge: 'Segar',       unsplash: '1556679343-c7306c1976bc',     q: 'iced peach tea glass' },
  'p-033': { vol: '250 ml', badge: null,          unsplash: '1513558161293-cdaf765ed2fd', q: 'watermelon iced tea drink' },
  'p-041': { vol: '85 g',   badge: 'Fresh Baked', unsplash: '1555507036-ab1f4038808a',     q: 'butter croissant pastry plate' },
  'p-042': { vol: '140 g',  badge: null,          unsplash: '1509440159596-0249088772ff', q: 'toasted bagel cream cheese' },
  'p-043': { vol: '180 g',  badge: 'Sharing',     unsplash: '1576107232684-1279f390859f', q: 'crispy french fries basket' },
  'p-044': { vol: '260 g',  badge: null,          unsplash: '1563379926898-05f4575a45d8', q: 'spaghetti aglio olio pasta' },
  'p-045': { vol: '320 g',  badge: 'Mengenyangkan', unsplash: '1546069901-ba9599a7e63c',   q: 'grilled chicken rice bowl' },
  'p-046': { vol: '210 g',  badge: 'Sweet',       unsplash: '1567620905732-2d1ec7ab7445', q: 'fluffy maple syrup pancakes' },
  'p-047': { vol: '90 g',   badge: null,          unsplash: '1551024601-bec78aea704b',     q: 'sugar glazed donut pastry' },
  'p-048': { vol: '150 g',  badge: 'Lembut',      unsplash: '1488477181946-6428a0291777', q: 'caramel flan custard pudding' },
  'p-049': { vol: '195 g',  badge: 'Chef Pick',   unsplash: '1530610476181-d83430b64dcd', q: 'croissant sandwich chicken cheese' },
};

export function getProductPhoto(product) {
  if (!product) return '/welasih-logo.jpg';
  if (product.imageUrl) return product.imageUrl;
  const m = MENU_MEDIA[product.id];
  if (m) return `/menu/${product.id}.jpg`;
  return `https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=500&q=80`;
}

export function getProductRemoteFallback(product) {
  const m = product && MENU_MEDIA[product.id];
  const id = m ? m.unsplash : '1509042239860-f550ce710b93';
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=500&q=80`;
}

export function getProductVolume(product) {
  if (!product) return '200 ml';
  const m = MENU_MEDIA[product.id];
  if (m && m.vol) return m.vol;
  return product.category === 'Makanan' ? '180 g' : '220 ml';
}

export function getProductHighlight(product) {
  const m = product && MENU_MEDIA[product.id];
  return m ? m.badge : null;
}
