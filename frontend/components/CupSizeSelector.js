'use client';

import { formatRupiah, getCupSizeOptions } from '../lib/posRevisionConfig';
import styles from './posRevision.module.css';

export default function CupSizeSelector({
  product,
  value = 'regular',
  onChange,
}) {
  const options = getCupSizeOptions(product);
  if (options.length === 0) {
    return null;
  }

  return (
    <div className={styles.cupWrap}>
      <p className={styles.cupHeading}>Ukuran Gelas</p>
      <div className={styles.cupGrid}>
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                if (typeof onChange === 'function') onChange(opt.id, opt);
              }}
              aria-pressed={active}
              className={`${styles.cupBtn} ${active ? styles.cupBtnActive : ''}`}
            >
              <span>{opt.label}</span>
              <span className={`${styles.cupDelta} ${active ? styles.cupDeltaActive : ''}`}>
                {opt.priceDelta > 0 ? `+${formatRupiah(opt.priceDelta)}` : 'Standar'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}