'use client';

import { formatRupiah } from '../lib/posRevisionConfig';
import styles from './posRevision.module.css';

export function CartCustomerControls({
  orderType = 'dine-in',
  enableTableNumber = false,
  tableNumber = '',
  guestLabel = '',
  onChangeTableOrGuest,
  selectedCustomer = null,
  onOpenCustomerPicker,
}) {
  const isDineIn = String(orderType).toLowerCase() === 'dine-in';
  const useTableField = isDineIn && enableTableNumber;

  return (
    <div className={styles.customerStack}>
      <input
        type="text"
        value={useTableField ? tableNumber : guestLabel}
        maxLength={40}
        onChange={(event) => {
          if (typeof onChangeTableOrGuest === 'function') {
            onChangeTableOrGuest(event.target.value);
          }
        }}
        placeholder={
          useTableField
            ? 'Nomor meja (opsional)'
            : 'Nama panggilan / antrean (opsional)'
        }
        aria-label={
          useTableField
            ? 'Nomor meja opsional'
            : 'Nama panggilan atau antrean opsional'
        }
        className={styles.guestInput}
      />

      <button
        type="button"
        onClick={onOpenCustomerPicker}
        className={styles.memberBtn}
      >
        <span className={styles.memberName}>
          {selectedCustomer?.name ? selectedCustomer.name : 'Tamu (Umum)'}
        </span>
        <span className={styles.memberAction}>
          {selectedCustomer ? 'Ganti' : 'Pilih Member'}
        </span>
      </button>
    </div>
  );
}

export function CartPromoCard({
  appliedDiscount = null,
  discountAmount = 0,
  onOpenPromoPicker,
  onClearPromo,
}) {
  if (appliedDiscount) {
    return (
      <div className={styles.promoActiveCard}>
        <button
          type="button"
          onClick={onOpenPromoPicker}
          className={styles.promoActiveMain}
        >
          <p className={styles.promoActiveTitle}>
            {appliedDiscount.name || appliedDiscount.code || 'Promo Aktif'}
          </p>
          <p className={styles.promoActiveSub}>
            Hemat {formatRupiah(discountAmount)}
          </p>
        </button>
        <button
          type="button"
          onClick={onClearPromo}
          className={styles.promoClearBtn}
        >
          Hapus
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpenPromoPicker}
      className={styles.promoCardBtn}
    >
      <span>Pilih Promo atau Voucher</span>
      <span aria-hidden="true" className={styles.promoChevron}>
        &rsaquo;
      </span>
    </button>
  );
}