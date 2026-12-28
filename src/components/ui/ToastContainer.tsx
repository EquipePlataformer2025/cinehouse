import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useUIStore } from '@/stores/useUIStore';

export function ToastContainer() {
  const toasts = useUIStore((s) => s.toasts);
  const removeToast = useUIStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 right-4 z-[90] flex flex-col gap-2 md:bottom-6 md:right-6 max-w-sm w-[calc(100%-2rem)]"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'success'
            ? CheckCircle2
            : toast.variant === 'error'
              ? AlertCircle
              : Info;
        const accent =
          toast.variant === 'success'
            ? 'border-emerald-500/40 text-emerald-400'
            : toast.variant === 'error'
              ? 'border-red-500/40 text-red-400'
              : 'border-border text-white';

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-xl border bg-surface/95 px-4 py-3 text-sm shadow-cinema backdrop-blur-md animate-fade-in ${accent}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1 text-white">{toast.message}</span>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="text-muted hover:text-white transition-colors"
              aria-label="Fechar notificação"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
