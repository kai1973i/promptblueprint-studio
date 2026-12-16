import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastKind } from '../types';
import { cx } from '../lib/utils';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastsProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  return (
    <div
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.kind === 'success' ? CheckCircle2 : toast.kind === 'error' ? AlertCircle : Info;
        return (
          <div
            key={toast.id}
            role="status"
            className={cx(
              'pointer-events-auto flex w-full animate-toast-in items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-lift sm:w-auto sm:max-w-sm',
              toast.kind === 'success' && 'border-ink/10 bg-ink text-cream',
              toast.kind === 'error' && 'border-red-900/20 bg-[#3a1712] text-red-50',
              toast.kind === 'info' && 'border-ink/10 bg-cream text-ink',
            )}
          >
            <Icon
              size={18}
              strokeWidth={2.2}
              className={cx(
                'mt-0.5 shrink-0',
                toast.kind === 'success' && 'text-lime',
                toast.kind === 'error' && 'text-[#ff9a80]',
                toast.kind === 'info' && 'text-accent',
              )}
            />
            <span className="leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Benachrichtigung schließen"
              className="-mr-1 ml-1 mt-0.5 shrink-0 rounded-full p-1 opacity-60 transition hover:bg-white/10 hover:opacity-100"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
