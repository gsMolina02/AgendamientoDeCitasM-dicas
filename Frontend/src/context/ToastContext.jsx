import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState({ visible: false, text: '', type: 'success' });
  const timerRef = useRef(null);

  const showToast = useCallback((text, type = 'success') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ visible: true, text, type });
    timerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 4200);
  }, []);

  const borderClass =
    toast.type === 'success'
      ? 'border-clinical-500/40'
      : toast.type === 'error'
        ? 'border-coral-500/40'
        : 'border-oxford-700';

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className={`fixed bottom-5 right-5 z-[60] transition-all duration-300 pointer-events-none max-w-sm ${
          toast.visible ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0'
        }`}
      >
        <div className={`bg-oxford-900 text-white p-3.5 rounded-2xl shadow-2xl border ${borderClass} flex items-center gap-3`}>
          <span className="shrink-0">
            {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-clinical-400" />}
            {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-coral-500" />}
            {toast.type === 'info' && <Info className="w-5 h-5 text-clinical-400" />}
          </span>
          <p className="text-xs text-slate-200 font-medium leading-snug">{toast.text}</p>
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
