'use client';
import { useEffect, useState } from 'react';
import { CheckCircle, XCircle, Info } from 'lucide-react';

let addToast;

export function toast(message, type = 'info') {
  if (addToast) addToast({ message, type, id: Date.now() });
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    addToast = (t) => {
      setToasts(prev => [...prev, t]);
      setTimeout(() => setToasts(prev => prev.filter(x => x.id !== t.id)), 3500);
    };
    return () => { addToast = null; };
  }, []);

  if (!toasts.length) return null;

  const icons = { success: <CheckCircle size={18} color="var(--success)" />, error: <XCircle size={18} color="var(--danger)" />, info: <Info size={18} color="var(--primary)" /> };

  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          {icons[t.type] || icons.info}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
