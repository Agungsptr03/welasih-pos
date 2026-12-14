'use client';
import { useEffect, useState } from 'react';
import { CheckCircle, XCircle, Info, AlertTriangle } from 'lucide-react';

let _addToast;

export function toast(message, type = 'info') {
  if (_addToast) _addToast({ message, type, id: Date.now() + Math.random() });
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    _addToast = (t) => {
      setToasts(prev => [...prev.slice(-4), t]);
      setTimeout(() => setToasts(prev => prev.filter(x => x.id !== t.id)), 3500);
    };
    return () => { _addToast = null; };
  }, []);

  if (!toasts.length) return null;

  const icons = {
    success: <CheckCircle size={16} strokeWidth={1.75} color="var(--success)" />,
    error:   <XCircle    size={16} strokeWidth={1.75} color="var(--danger)" />,
    warning: <AlertTriangle size={16} strokeWidth={1.75} color="var(--warning)" />,
    info:    <Info       size={16} strokeWidth={1.75} color="var(--accent)" />,
  };

  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          {icons[t.type] || icons.info}
          <span style={{ fontSize: 13, lineHeight: 1.4 }}>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
