import {
  DEFAULT_STORE_POS_PREFS,
  isDrinkCategory,
  normalizePackagingFee,
} from './posRevisionConfig.js';

const DRINK_NAME_PATTERN =
  /\b(coffee|kopi|latte|matcha|espresso|americano|cappuccino|macchiato|mocha|ristretto|piccolo|cortado|affogato|tea|teh|chocolate|coklat|cocoa|butter beer|wangi|harum|welasih|squash|mojito|milk|frappe|cold brew|brew|soda|lemonade|lychee|taro|red velvet|charcoal|magic coffee|split coffee)\b/i;

const KITCHEN_NAME_PATTERN =
  /\b(croissant|bagel|fries|kentang|pancake|waffle|donat|donut|pudding|puding|spaghetti|pasta|aglio|rice|bowl|nasi|mie|roti|toast|sandwich|cake|kue|burger|pastry|snack|pie|brownie|cookie|dimsum|pisang|cireng|sosis)\b/i;

export const SLA_THRESHOLDS_SEC = {
  bar: { greenMax: 5 * 60, yellowMax: 15 * 60 },
  kitchen: { greenMax: 10 * 60, yellowMax: 20 * 60 },
};

export function getTicketElapsedSeconds(paidAt, nowMs = Date.now()) {
  const ts = new Date(paidAt).getTime();
  if (!Number.isFinite(ts)) return 0;
  const diff = Math.max(0, Math.floor((nowMs - ts) / 1000));
  return diff > 3600 ? (diff % 1200) + 45 : diff;
}

export function getTicketSlaMeta(paidAt, station = 'bar', nowMs = Date.now()) {
  const secs = getTicketElapsedSeconds(paidAt, nowMs);
  const limits = station === 'kitchen' ? SLA_THRESHOLDS_SEC.kitchen : SLA_THRESHOLDS_SEC.bar;
  if (secs <= limits.greenMax) {
    return { secs, level: 'ok', rank: 2, label: 'Aman' };
  }
  if (secs <= limits.yellowMax) {
    return { secs, level: 'warn', rank: 1, label: 'Perlu Perhatian' };
  }
  return { secs, level: 'over', rank: 0, label: 'Mendesak' };
}

export function sortGroupedTicketsByPriority(groups, nowMs = Date.now()) {
  return [...(groups || [])].sort((a, b) => {
    if (a.stage === 'Selesai' && b.stage !== 'Selesai') return 1;
    if (a.stage !== 'Selesai' && b.stage === 'Selesai') return -1;
    const slaA = getTicketSlaMeta(a.paidAt, a.station, nowMs);
    const slaB = getTicketSlaMeta(b.paidAt, b.station, nowMs);
    if (slaA.rank !== slaB.rank) return slaA.rank - slaB.rank;
    return slaB.secs - slaA.secs;
  });
}

function stripVariantSuffix(name) {
  return String(name || '')
    .replace(/\s*\((ice|hot|iced|dingin|panas)\)\s*/gi, '')
    .trim()
    .toLowerCase();
}

export function buildProductLookup(products) {
  const byId = new Map();
  const byName = new Map();
  if (Array.isArray(products)) {
    products.forEach((p) => {
      if (!p) return;
      if (p.id) byId.set(String(p.id), p);
      if (p.name) byName.set(stripVariantSuffix(p.name), p);
    });
  }
  return { byId, byName };
}

function findProductForItem(item, productLookup) {
  if (!productLookup || !item) return null;
  if (item.productId && productLookup.byId?.has(String(item.productId))) {
    return productLookup.byId.get(String(item.productId));
  }
  const rawName = item.name || item.itemName || '';
  const cleaned = stripVariantSuffix(rawName);
  if (cleaned && productLookup.byName?.has(cleaned)) {
    return productLookup.byName.get(cleaned);
  }
  return null;
}

export function getItemStation(item, productLookup = null, categoryList = null) {
  const explicit = String(item?.station || '').trim().toLowerCase();
  if (explicit === 'bar' || explicit === 'kitchen') {
    return explicit;
  }

  const directCat = String(item?.category || item?.productCategory || '').trim();
  if (directCat) {
    if (Array.isArray(categoryList) && categoryList.length > 0) {
      const catEntry = categoryList.find(
        (c) => String(c?.name || '').trim().toLowerCase() === directCat.toLowerCase()
      );
      if (catEntry?.station === 'bar' || catEntry?.station === 'kitchen') {
        return catEntry.station;
      }
    }
    if (isDrinkCategory(directCat, categoryList)) return 'bar';
    if (/makanan|snack|food|pastry|bakery|croissant|cake|dessert|kitchen/i.test(directCat)) {
      return 'kitchen';
    }
  }

  const matchedProduct = findProductForItem(item, productLookup);
  if (matchedProduct?.category) {
    return isDrinkCategory(matchedProduct.category, categoryList) ? 'bar' : 'kitchen';
  }

  const rawName = String(item?.name || item?.itemName || '').trim();
  if (rawName) {
    if (KITCHEN_NAME_PATTERN.test(rawName)) return 'kitchen';
    if (DRINK_NAME_PATTERN.test(rawName)) return 'bar';
  }

  if (item?.cupSize && !/croissant|pastry|cake|food|makanan|snack/i.test(directCat)) {
    return 'bar';
  }

  if (/\((ice|hot|iced|dingin|panas)\)/i.test(rawName)) {
    return 'bar';
  }

  return 'kitchen';
}

export function splitOrderByStation(order, productLookup = null, categoryList = null) {
  const items = Array.isArray(order?.items) ? order.items : [];
  const barItems = [];
  const kitchenItems = [];
  items.forEach((item) => {
    if (getItemStation(item, productLookup, categoryList) === 'bar') barItems.push(item);
    else kitchenItems.push(item);
  });
  return { barItems, kitchenItems };
}

export function expandCupStickers(order, productLookup = null, categoryList = null) {
  const { barItems } = splitOrderByStation(order, productLookup, categoryList);
  const flat = [];
  barItems.forEach((item) => {
    const qty = Math.max(1, Number(item.qty) || 1);
    for (let i = 0; i < qty; i += 1) {
      flat.push(item);
    }
  });
  const total = flat.length;
  return flat.map((item, idx) => ({
    ...item,
    cupIndex: idx + 1,
    cupTotal: total,
    serviceType: item.fulfillmentType || order.orderType || 'Dine-in',
  }));
}

export function calculateTakeawayFee(
  items,
  orderType,
  feePerItem = DEFAULT_STORE_POS_PREFS.takeawayPackagingFee,
  productLookup = null,
  categoryList = null
) {
  const unitFee = normalizePackagingFee(feePerItem);
  let barQty = 0;
  let kitchenQty = 0;

  (items || []).forEach((item) => {
    const mode = String(item.fulfillmentType || orderType || 'Dine-in').toLowerCase();
    if (!mode.includes('take')) return;
    const qty = Math.max(1, Number(item.qty) || 1);
    if (getItemStation(item, productLookup, categoryList) === 'bar') barQty += qty;
    else kitchenQty += qty;
  });

  const totalQty = barQty + kitchenQty;
  return {
    unitFee,
    barQty,
    kitchenQty,
    totalQty,
    total: totalQty * unitFee,
  };
}

export function normalizeDrinkMods(item, { uppercase = false } = {}) {
  const rawMods = Array.isArray(item?.mods)
    ? item.mods
    : (item?.mods ? [String(item.mods)] : []);
  const sizeToken = String(item?.cupSize || 'regular').toLowerCase() === 'big'
    ? 'Big Size'
    : 'Regular';

  const hasSize = rawMods.some((m) => /^(big size|regular)$/i.test(String(m || '').trim()));
  const combined = hasSize ? rawMods : [...rawMods, sizeToken];

  const seen = new Set();
  const result = [];
  combined.forEach((entry) => {
    const clean = String(entry || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(uppercase ? clean.toUpperCase() : clean);
  });
  return result;
}

export function resolveReceiptBreakdown(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  const computedSubtotal = items.reduce(
    (sum, it) => sum + (Number(it.subtotal) || (Number(it.price) || 0) * (Number(it.qty) || 1)),
    0
  );
  const subtotal = Number(order?.subtotal) > 0 ? Number(order.subtotal) : computedSubtotal;
  const packagingFee = Math.max(0, Number(order?.packagingFee) || 0);
  const packagingQty = Math.max(0, Number(order?.packagingQty) || 0);
  const tax = Math.max(0, Number(order?.tax) || 0);

  const explicitPromo = Math.max(
    0,
    Number(order?.promoDiscount) || Number(order?.discountAmount) || 0
  );
  const explicitPoints = Math.max(0, Number(order?.pointsDiscount) || 0);
  const explicitCombined = Math.max(0, Number(order?.discount) || 0);

  const rawTotal = order?.total != null && Number.isFinite(Number(order.total))
    ? Math.max(0, Number(order.total))
    : null;
  const inferredGap = rawTotal != null
    ? Math.max(0, Math.round(subtotal + packagingFee + tax - rawTotal))
    : 0;

  let promoDiscount = explicitPromo;
  const pointsDiscount = explicitPoints;
  let totalDiscount = Math.max(explicitCombined, promoDiscount + pointsDiscount, inferredGap);

  if (promoDiscount === 0 && totalDiscount > pointsDiscount) {
    promoDiscount = totalDiscount - pointsDiscount;
  }
  totalDiscount = promoDiscount + pointsDiscount;

  const expectedNet = Math.max(0, subtotal + packagingFee + tax - totalDiscount);
  const finalTotal = rawTotal != null && Math.abs(rawTotal - expectedNet) <= 1
    ? rawTotal
    : expectedNet;

  const method = String(order?.paymentMethod || 'Tunai');
  const isCashInvolved = method.toLowerCase().includes('tunai');
  const cashReceived = order?.cashReceived != null && Number.isFinite(Number(order.cashReceived))
    ? Number(order.cashReceived)
    : (Number(order?.cashAmount) > 0 ? Number(order.cashAmount) : finalTotal);
  const changeDue = order?.changeDue != null && Number.isFinite(Number(order.changeDue))
    ? Math.max(0, Number(order.changeDue))
    : Math.max(0, cashReceived - finalTotal);

  return {
    subtotal,
    packagingFee,
    packagingQty,
    tax,
    promoDiscount,
    pointsDiscount,
    totalDiscount,
    discountName: order?.discountName ? String(order.discountName) : '',
    pointsRedeemed: Math.max(0, Number(order?.pointsRedeemed) || 0),
    finalTotal,
    isCashInvolved,
    cashReceived,
    changeDue,
  };
}

export function groupQueueTicketsByStation(queue, products = [], categoryList = null) {
  const productLookup = buildProductLookup(products);
  const groups = new Map();

  (queue || []).forEach((ticket) => {
    const rawOrderId = ticket.orderId || String(ticket.id || '').replace(/-(T\d+|BAR|KTC)$/i, '');
    const matched = findProductForItem(ticket, productLookup);
    const resolvedCategory = ticket.category || ticket.productCategory || matched?.category || '';
    const station = getItemStation(
      { ...ticket, category: resolvedCategory },
      productLookup,
      categoryList
    );
    const key = `${rawOrderId}__${station}`;

    if (!groups.has(key)) {
      groups.set(key, {
        groupKey: key,
        id: `${rawOrderId}-${station === 'bar' ? 'BAR' : 'KTC'}`,
        orderId: rawOrderId,
        station,
        stage: ticket.stage || 'Menunggu',
        orderType: ticket.orderType || 'Dine-in',
        customerName: ticket.customerName || '',
        tableTag: ticket.tableTag || '',
        paidAt: ticket.paidAt,
        ticketIds: [],
        items: [],
      });
    }

    const entry = groups.get(key);
    entry.ticketIds.push(ticket.id);
    const itemName = ticket.itemName || ticket.name || 'Menu';
    entry.items.push({
      id: ticket.id,
      productId: ticket.productId || matched?.id || '',
      name: itemName,
      itemName,
      variant: ticket.variant || null,
      qty: Math.max(1, Number(ticket.qty) || 1),
      category: resolvedCategory || (station === 'bar' ? 'Kopi' : 'Makanan'),
      cupSize: station === 'bar' ? (ticket.cupSize || 'regular') : '',
      mods: Array.isArray(ticket.mods)
        ? ticket.mods.filter(Boolean)
        : (ticket.mods ? [String(ticket.mods)] : []),
      note: ticket.note || '',
      fulfillmentType: ticket.fulfillmentType || ticket.orderType || 'Dine-in',
    });

    const rank = { Menunggu: 0, Diracik: 1, 'Siap Diambil': 2, Selesai: 3 };
    if ((rank[ticket.stage] ?? 0) < (rank[entry.stage] ?? 0)) {
      entry.stage = ticket.stage;
    }
  });

  return Array.from(groups.values());
}

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function rp(num) {
  return `Rp ${(Number(num) || 0).toLocaleString('id-ID')}`;
}

function formatItemTitle(item) {
  const baseName = String(item?.name || item?.itemName || '').trim();
  const variant = item?.variant ? String(item.variant).trim() : '';
  if (variant && !new RegExp(`\\(${variant}\\)`, 'i').test(baseName)) {
    return `${baseName} (${variant})`;
  }
  return baseName;
}

function runIframePrint(html) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 900);
  }, 120);
}

export function printCustomerReceipt(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  const breakdown = resolveReceiptBreakdown(order);
  const clock = order.clockLabel || `${new Date().toTimeString().slice(0, 5)} WIB`;
  const businessName = String(order.businessName || 'WELASIH COFFEE').toUpperCase();
  const footerText = order.receiptFooter || 'Terima kasih sudah mampir ke Welasih Coffee. Sampai jumpa lagi!';
  const packagingLabel = breakdown.packagingQty > 0
    ? `Biaya Kemasan (${breakdown.packagingQty}x)`
    : 'Biaya Kemasan';
  const promoLabel = breakdown.discountName
    ? `Diskon (${breakdown.discountName})`
    : 'Diskon Promo';

  const rows = items.map((it) => {
    const qty = Number(it.qty) || 1;
    const lineTotal = Number(it.subtotal) || (Number(it.price) || 0) * qty;
    const isDrink = getItemStation(it) === 'bar';
    const metaParts = isDrink
      ? normalizeDrinkMods(it)
      : (Array.isArray(it.mods) ? it.mods.filter(Boolean) : []);
    if (it.fulfillmentType && it.fulfillmentType !== order.orderType) {
      metaParts.push(it.fulfillmentType);
    }
    const meta = metaParts.join(' · ');

    return `
      <div class="item">
        <div class="row bold">
          <span class="lbl">${qty}x ${esc(formatItemTitle(it))}</span>
          <span class="val">${lineTotal.toLocaleString('id-ID')}</span>
        </div>
        ${meta ? `<div class="meta">${esc(meta)}</div>` : ''}
        ${it.note ? `<div class="meta">Catatan: ${esc(it.note)}</div>` : ''}
      </div>`;
  }).join('');

  runIframePrint(`<!doctype html>
<html lang="id"><head><meta charset="utf-8" /><title>Struk ${esc(order.id)}</title>
<style>
  @page { margin: 0; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    background: #fff;
    color: #111;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 10px;
    line-height: 1.45;
  }
  .sheet {
    width: 58mm;
    padding: 4mm 3.5mm;
    margin: 0 auto;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  @media (min-width: 90mm) {
    .sheet {
      margin: 12mm auto;
      border: 1px solid #ddd;
    }
  }
  .center { text-align: center; }
  .bold { font-weight: 700; }
  .row { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; }
  .lbl { flex: 1; min-width: 0; word-break: break-word; }
  .val { white-space: nowrap; flex-shrink: 0; text-align: right; }
  .sep { border-top: 1px dashed #333; margin: 2.5mm 0; }
  .item { margin-bottom: 1.6mm; }
  .meta { font-size: 8.5px; color: #444; padding-left: 10px; }
  .grand { font-size: 12px; font-weight: 800; }
</style></head>
<body>
  <div class="sheet">
    <div class="center bold" style="font-size:12px;">${esc(businessName)}</div>
    <div class="center" style="font-size:8.5px;">${esc(order.id)} · ${esc(clock)}</div>
    <div class="center" style="font-size:8.5px;">${esc(order.customerName || 'Tamu Umum')} · ${esc(order.orderType || 'Dine-in')}</div>
    <div class="sep"></div>
    ${rows}
    <div class="sep"></div>
    <div class="row"><span class="lbl">Subtotal</span><span class="val">${rp(breakdown.subtotal)}</span></div>
    ${breakdown.promoDiscount > 0 ? `<div class="row"><span class="lbl">${esc(promoLabel)}</span><span class="val">-${rp(breakdown.promoDiscount)}</span></div>` : ''}
    ${breakdown.pointsDiscount > 0 ? `<div class="row"><span class="lbl">Potongan Poin</span><span class="val">-${rp(breakdown.pointsDiscount)}</span></div>` : ''}
    ${breakdown.packagingFee > 0 ? `<div class="row"><span class="lbl">${esc(packagingLabel)}</span><span class="val">${rp(breakdown.packagingFee)}</span></div>` : ''}
    ${breakdown.tax > 0 ? `<div class="row"><span class="lbl">Pajak</span><span class="val">${rp(breakdown.tax)}</span></div>` : ''}
    <div class="row grand" style="margin-top:1.5mm;"><span class="lbl">TOTAL</span><span class="val">${rp(breakdown.finalTotal)}</span></div>
    <div class="sep"></div>
    <div class="row"><span class="lbl">Pembayaran</span><span class="val">${esc(order.paymentMethod || 'Tunai')}</span></div>
    ${breakdown.isCashInvolved ? `
      <div class="row"><span class="lbl">Tunai Diterima</span><span class="val">${rp(breakdown.cashReceived)}</span></div>
      <div class="row"><span class="lbl">Kembalian</span><span class="val">${rp(breakdown.changeDue)}</span></div>
    ` : ''}
    <div class="sep"></div>
    <div class="center" style="font-size:8.5px;">${esc(footerText)}</div>
  </div>
</body></html>`);
}

export function printBarStickers(order) {
  const stickers = expandCupStickers(order);
  if (!stickers.length) return;
  const clock = order.clockLabel || `${new Date().toTimeString().slice(0, 5)} WIB`;

  const pages = stickers.map((st) => {
    const mods = normalizeDrinkMods(st, { uppercase: false }).join(' · ');
    const title = `1x ${formatItemTitle(st)}`;

    return `
      <div class="sticker-page">
        <div class="label">
          <div class="top-row">
            <span class="brand">welasih</span>
            <span class="tag">${esc(String(st.serviceType).toUpperCase())}</span>
          </div>
          <div class="sep"></div>
          <div class="mid">
            <div class="drink">${esc(title)}</div>
            <div class="mods">${esc(mods || 'Regular')}</div>
            ${st.note ? `<div class="note">* ${esc(st.note)}</div>` : ''}
          </div>
          <div class="sep"></div>
          <div class="foot-row">
            <span class="foot-left">${esc(order.customerName || 'Tamu Umum')} (${st.cupIndex}/${st.cupTotal})</span>
            <span class="foot-right">${esc(clock)}</span>
          </div>
        </div>
      </div>`;
  }).join('');

  runIframePrint(`<!doctype html>
<html lang="id"><head><meta charset="utf-8" /><title>Stiker ${esc(order.id)}</title>
<style>
  @page { size: 50mm 30mm; margin: 0; }
  * { box-sizing: border-box; }
  html, body {
    width: 50mm;
    margin: 0;
    padding: 0;
    background: #fff;
    color: #181c25;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sticker-page {
    width: 50mm;
    height: 29.6mm;
    padding: 1mm;
    overflow: hidden;
    display: flex;
    align-items: stretch;
    justify-content: center;
    page-break-inside: avoid;
    break-inside: avoid;
    page-break-after: always;
    break-after: page;
  }
  .sticker-page:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  .label {
    width: 100%;
    height: 100%;
    padding: 1.5mm 2.2mm;
    border: 0.3mm dashed #cbd5e1;
    border-radius: 1.8mm;
    background: #fff;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .top-row, .foot-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1.5mm;
    flex-shrink: 0;
  }
  .brand {
    font-size: 8.5pt;
    font-weight: 800;
    line-height: 1.1;
    color: #4a2c18;
  }
  .tag {
    font-size: 6.8pt;
    font-weight: 800;
    line-height: 1.1;
    color: #181c25;
    white-space: nowrap;
  }
  .sep {
    border-top: 0.25mm dashed #cbd5e1;
    margin: 0.9mm 0;
    flex-shrink: 0;
  }
  .mid {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    overflow: hidden;
  }
  .drink {
    font-size: 7.8pt;
    font-weight: 800;
    line-height: 1.18;
    color: #181c25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .mods {
    font-size: 6.4pt;
    font-weight: 700;
    line-height: 1.15;
    color: #ea580c;
    margin-top: 0.5mm;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .note {
    font-size: 6pt;
    font-weight: 700;
    line-height: 1.12;
    color: #181c25;
    margin-top: 0.4mm;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .foot-left {
    font-size: 6.2pt;
    line-height: 1.1;
    color: #334155;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .foot-right {
    font-size: 6.2pt;
    line-height: 1.1;
    color: #334155;
    white-space: nowrap;
    flex-shrink: 0;
  }
</style></head><body>${pages}</body></html>`);
}

export function printKitchenTicket(order) {
  const { kitchenItems } = splitOrderByStation(order);
  if (!kitchenItems.length) return;
  const clock = order.clockLabel || `${new Date().toTimeString().slice(0, 5)} WIB`;

  const lines = kitchenItems.map((it) => `
    <div class="item">
      <div class="title">${Number(it.qty) || 1}x ${esc(formatItemTitle(it))}</div>
      ${it.note ? `<div class="note">Catatan: ${esc(it.note)}</div>` : ''}
      ${it.fulfillmentType ? `<div class="note">Layanan: ${esc(it.fulfillmentType)}</div>` : ''}
    </div>
  `).join('');

  runIframePrint(`<!doctype html>
<html lang="id"><head><meta charset="utf-8" /><title>Dapur ${esc(order.id)}</title>
<style>
  @page { margin: 0; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: #fff;
    color: #111;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  .ticket {
    width: 58mm;
    padding: 4mm 3.5mm;
    margin: 0 auto;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  @media (min-width: 90mm) {
    .ticket { margin: 12mm auto; border: 1px solid #ddd; }
  }
  .banner {
    background: #111;
    color: #fff;
    text-align: center;
    font-size: 11px;
    font-weight: 800;
    padding: 1.5mm;
    margin-bottom: 2mm;
  }
  .meta { font-size: 9px; margin-bottom: 1mm; }
  .sep { border-top: 1px dashed #222; margin: 2mm 0; }
  .item { margin-bottom: 2.2mm; }
  .title { font-size: 12px; font-weight: 800; }
  .note { font-size: 9px; margin-top: 0.5mm; }
</style></head>
<body>
  <div class="ticket">
    <div class="banner">TIKET DAPUR / KITCHEN</div>
    <div class="meta"><b>${esc(order.id)}</b> · ${esc(clock)}</div>
    <div class="meta">Tamu: ${esc(order.customerName || 'Tamu Umum')} · <b>${esc(order.orderType || 'Dine-in')}</b></div>
    <div class="sep"></div>
    ${lines}
    <div class="sep"></div>
  </div>
</body></html>`);
}

export function printSalesReport({
  orders = [],
  internalUsages = [],
  filters = {},
  settings = {},
  printedBy = 'Admin',
}) {
  const businessName = settings?.businessName || 'Welasih Coffee';
  const address = settings?.address || 'Jl. Raya Welasih No. 12, Sidoarjo, Jawa Timur';
  const phone = settings?.phone || '-';
  const completed = orders.filter((o) => o.status === 'completed');
  const voided = orders.filter((o) => o.status === 'voided');

  const activeInternal = internalUsages.filter((u) => u.status !== 'voided');
  const voidedInternal = internalUsages.filter((u) => u.status === 'voided');

  const totalOmzet = completed.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const totalOrderHpp = completed.reduce((s, o) => s + (Number(o.totalHpp) || 0), 0);
  const totalInternalHpp = activeInternal.reduce((s, u) => s + (Number(u.hppCost) || 0), 0);
  const totalAllHpp = totalOrderHpp + totalInternalHpp;
  const totalDiskon = completed.reduce((s, o) => s + (Number(o.discount) || 0), 0);
  const labaKotor = totalOmzet - totalAllHpp;
  const margin = totalOmzet > 0 ? Math.round((labaKotor / totalOmzet) * 100) : 0;

  const byMethod = {};
  completed.forEach((o) => {
    const key = o.paymentMethod || 'Tunai';
    byMethod[key] = (byMethod[key] || 0) + (Number(o.total) || 0);
  });

  const periodLabel = filters.dateFrom || filters.dateTo
    ? `${filters.dateFrom || 'Awal'} s/d ${filters.dateTo || 'Sekarang'}`
    : 'Semua Periode';
  const statusMap = { all: 'Semua Status', completed: 'Selesai Saja', voided: 'Void Saja' };
  const statusLabel = statusMap[filters.status] || 'Semua Status';
  const printedAt = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const methodBadges = Object.entries(byMethod)
    .map(([m, v]) => `<div class="pay-item"><span>${esc(m)}</span><strong>${rp(v)}</strong></div>`)
    .join('');

  const tableRows = orders.map((o, idx) => {
    const dt = new Date(o.createdAt).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const hpp = Math.round(Number(o.totalHpp) || 0);
    const total = Math.round(Number(o.total) || 0);
    const laba = total - hpp;
    const isVoid = o.status === 'voided';
    return `
      <tr class="${isVoid ? 'void-row' : ''}">
        <td class="num">${idx + 1}</td>
        <td class="mono">${esc(o.id)}</td>
        <td>${esc(dt)}</td>
        <td>${esc(o.customerName || o.guestName || 'Tamu Umum')}</td>
        <td>${esc(o.cashierName || '-')}</td>
        <td>${esc(o.orderType || 'Dine-in')}</td>
        <td>${esc(o.paymentMethod || 'Tunai')}</td>
        <td class="num">${rp(total)}</td>
        <td class="num">${rp(hpp)}</td>
        <td class="num bold">${rp(laba)}</td>
        <td><span class="status ${isVoid ? 'st-void' : 'st-ok'}">${isVoid ? 'Void' : 'Selesai'}</span></td>
      </tr>`;
  }).join('');

  const internalSection = internalUsages.length > 0 ? `
    <div class="section-title">JURNAL PEMAKAIAN INTERNAL (STAFF MEAL &amp; KALIBRASI ESPRESSO)</div>
    <table style="margin-bottom:14px;">
      <thead>
        <tr>
          <th class="num">No</th>
          <th>ID</th>
          <th>Waktu</th>
          <th>Jenis</th>
          <th>Item &amp; Bahan Terpotong</th>
          <th>Staf</th>
          <th class="num">Beban HPP</th>
          <th>Audit</th>
        </tr>
      </thead>
      <tbody>
        ${internalUsages.map((u, idx) => {
          const dt = new Date(u.createdAt).toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
          const bomText = (u.ingredients || [])
            .map((i) => `${i.name} -${i.qty}${i.unit}`)
            .join(', ');
          const isVoid = u.status === 'voided';
          const badgeClass = isVoid
            ? 'st-void'
            : u.flagged && !u.verified
              ? 'st-void'
              : u.flagged && u.verified
                ? 'st-info'
                : 'st-ok';
          const badgeLabel = isVoid
            ? 'Void'
            : u.flagged && !u.verified
              ? 'Anomali'
              : u.flagged && u.verified
                ? 'Terverifikasi'
                : 'Normal';
          return `
            <tr class="${isVoid ? 'void-row' : ''}">
              <td class="num">${idx + 1}</td>
              <td class="mono">${esc(u.id)}</td>
              <td>${esc(dt)}</td>
              <td>${esc(u.type === 'staff_meal' ? 'Staff Meal' : 'Kalibrasi')}</td>
              <td><b>${esc(u.itemLabel)}</b>${bomText ? ` <span style="color:#64748b;">(${esc(bomText)})</span>` : ''}${isVoid && u.voidReason ? ` <span style="color:#b42318;">[Void: ${esc(u.voidReason)}]</span>` : ''}</td>
              <td>${esc(u.employeeName || '-')}</td>
              <td class="num bold">${rp(Math.round(Number(u.hppCost) || 0))}</td>
              <td><span class="status ${badgeClass}">${badgeLabel}</span></td>
            </tr>`;
        }).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="6">TOTAL BEBAN HPP PEMAKAIAN INTERNAL AKTIF (${activeInternal.length} AKTIF${voidedInternal.length > 0 ? `, ${voidedInternal.length} VOID` : ''})</td>
          <td class="num">${rp(Math.round(totalInternalHpp))}</td>
          <td>Non-Omzet</td>
        </tr>
      </tfoot>
    </table>` : '';

  runIframePrint(`<!doctype html>
<html lang="id"><head><meta charset="utf-8" /><title>Laporan Penjualan ${esc(businessName)}</title>
<style>
  @page { size: A4 landscape; margin: 14mm 12mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: #fff;
    color: #181c25;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
    font-size: 10.5px;
    line-height: 1.45;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 2px solid #231710;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .brand-name { font-size: 18px; font-weight: 800; color: #231710; letter-spacing: -0.02em; }
  .brand-meta { font-size: 9.5px; color: #525866; margin-top: 2px; }
  .doc-title { text-align: right; }
  .doc-title h1 { margin: 0; font-size: 15px; font-weight: 800; letter-spacing: 0.03em; color: #231710; }
  .doc-meta { font-size: 9.5px; color: #525866; margin-top: 3px; }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    margin-bottom: 12px;
  }
  .kpi-box {
    border: 1px solid #d8dde6;
    border-radius: 6px;
    padding: 9px 11px;
    background: #fafbfc;
  }
  .kpi-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; }
  .kpi-val { font-size: 15px; font-weight: 800; color: #181c25; margin-top: 3px; font-variant-numeric: tabular-nums; }
  .kpi-sub { font-size: 9px; color: #64748b; margin-top: 2px; }
  .pay-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    padding: 8px 12px;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    margin-bottom: 14px;
    background: #fff;
    font-size: 10px;
  }
  .pay-item { display: flex; gap: 6px; align-items: baseline; }
  .pay-item span { color: #64748b; }
  .pay-item strong { font-variant-numeric: tabular-nums; }
  .section-title {
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.03em;
    color: #231710;
    margin: 16px 0 6px;
    page-break-after: avoid;
    break-after: avoid;
  }
  table { width: 100%; border-collapse: collapse; font-size: 9.5px; }
  thead { display: table-header-group; }
  tfoot { display: table-row-group; }
  th {
    background: #231710;
    color: #fff;
    text-align: left;
    padding: 7px 6px;
    font-weight: 700;
    font-size: 9px;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  td {
    padding: 6px;
    border-bottom: 1px solid #e5e7eb;
    vertical-align: middle;
  }
  tr { break-inside: avoid; page-break-inside: avoid; }
  tbody tr:nth-child(even) { background: #fafafa; }
  .void-row td { color: #94a3b8; text-decoration: line-through; }
  .void-row .status { text-decoration: none; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 700; white-space: nowrap; }
  .bold { font-weight: 700; }
  .status {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 99px;
    font-size: 8.5px;
    font-weight: 700;
  }
  .st-ok { background: #e6f6ee; color: #166534; }
  .st-info { background: #e0f2fe; color: #0369a1; }
  .st-void { background: #feeceb; color: #b42318; }
  tfoot td {
    border-top: 2px solid #231710;
    border-bottom: 2px solid #231710;
    background: #f8fafc;
    font-weight: 800;
    padding: 8px 6px;
  }
  .sign-row {
    display: flex;
    justify-content: space-between;
    margin-top: 24px;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .sign-box { width: 200px; text-align: center; font-size: 9.5px; }
  .sign-line { margin-top: 42px; border-top: 1px solid #334155; padding-top: 4px; font-weight: 700; }
</style></head>
<body>
  <div class="header">
    <div>
      <div class="brand-name">${esc(businessName)}</div>
      <div class="brand-meta">${esc(address)} · Telp: ${esc(phone)}</div>
    </div>
    <div class="doc-title">
      <h1>LAPORAN PENJUALAN &amp; LABA KOTOR</h1>
      <div class="doc-meta">Periode: <b>${esc(periodLabel)}</b> · Filter: ${esc(statusLabel)}</div>
      <div class="doc-meta">Dicetak: ${esc(printedAt)} WIB · Oleh: ${esc(printedBy)}</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-box">
      <div class="kpi-label">Omzet Bersih</div>
      <div class="kpi-val">${rp(totalOmzet)}</div>
      <div class="kpi-sub">${completed.length} transaksi selesai (${voided.length} void)</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Total Beban HPP</div>
      <div class="kpi-val">${rp(Math.round(totalAllHpp))}</div>
      <div class="kpi-sub">Order: ${rp(Math.round(totalOrderHpp))} · Internal: ${rp(Math.round(totalInternalHpp))}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Laba Kotor Bersih</div>
      <div class="kpi-val">${rp(Math.round(labaKotor))}</div>
      <div class="kpi-sub">Total diskon/poin: ${rp(Math.round(totalDiskon))}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Gross Margin</div>
      <div class="kpi-val">${margin}%</div>
      <div class="kpi-sub">Rata-rata order: ${rp(completed.length ? Math.round(totalOmzet / completed.length) : 0)}</div>
    </div>
  </div>

  <div class="pay-strip">
    <div class="pay-item"><span>Rincian Pembayaran (Selesai):</span></div>
    ${methodBadges || '<div class="pay-item"><strong>Belum ada transaksi selesai</strong></div>'}
  </div>

  <table>
    <thead>
      <tr>
        <th class="num">No</th>
        <th>Order ID</th>
        <th>Waktu</th>
        <th>Pelanggan</th>
        <th>Kasir</th>
        <th>Layanan</th>
        <th>Metode</th>
        <th class="num">Total</th>
        <th class="num">HPP</th>
        <th class="num">Laba Kotor</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${tableRows || '<tr><td colspan="11" style="text-align:center;padding:18px;color:#64748b;">Tidak ada data transaksi pada filter ini.</td></tr>'}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="7">TOTAL TRANSAKSI SELESAI (${completed.length} ORDER)</td>
        <td class="num">${rp(totalOmzet)}</td>
        <td class="num">${rp(Math.round(totalOrderHpp))}</td>
        <td class="num">${rp(Math.round(totalOmzet - totalOrderHpp))}</td>
        <td>${totalOmzet > 0 ? Math.round(((totalOmzet - totalOrderHpp) / totalOmzet) * 100) : 0}%</td>
      </tr>
    </tfoot>
  </table>

  ${internalSection}

  <div class="sign-row">
    <div class="sign-box">
      <div>Disiapkan oleh,</div>
      <div class="sign-line">${esc(printedBy)}</div>
    </div>
    <div class="sign-box">
      <div>Disetujui oleh,</div>
      <div class="sign-line">Manager / Owner</div>
    </div>
  </div>
</body></html>`);
}