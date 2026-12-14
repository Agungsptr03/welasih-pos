'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './posRevision.module.css';

export default function AccountProfilePopover({
  user,
  shiftStatus = '',
  onLogout,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const displayName = user?.name || user?.username || 'Staf Welasih';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'W';
  const roleLabel = user?.role === 'admin' ? 'Admin' : 'Kasir';

  return (
    <div ref={containerRef} className={styles.profileWrap}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Profil ${displayName}`}
        className={styles.avatarBtn}
      >
        {initial}
      </button>

      {open && (
        <div role="menu" className={styles.popover}>
          <div className={styles.popoverHeader}>
            <p className={styles.popoverName}>{displayName}</p>
            <p className={styles.popoverRole}>Peran: {roleLabel}</p>
            {shiftStatus ? (
              <p className={styles.popoverShift}>{shiftStatus}</p>
            ) : null}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              if (typeof onLogout === 'function') onLogout();
            }}
            className={styles.logoutBtn}
          >
            <span>Keluar Akun</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}