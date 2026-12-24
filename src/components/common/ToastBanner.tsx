import { useEffect } from 'react';
import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function ToastBanner() {
  const toast = useStudioStore((s) => s.toast);
  const clearToast = useStudioStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(clearToast, 2600);
    return () => window.clearTimeout(t);
  }, [toast, clearToast]);

  if (!toast) return null;

  const toneClass =
    toast.tone === 'success'
      ? 'border-[#3CC68B]/40 bg-[#14201B] text-[#D8F7E8]'
      : toast.tone === 'warn'
        ? 'border-[#DF5A49]/40 bg-[#241614] text-[#FCDCD7]'
        : 'border-white/15 bg-[#1F2229] text-[#F2F0EB]';

  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 px-4">
      <div
        role="status"
        className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium shadow-2xl backdrop-blur-md ${toneClass}`}
      >
        {toast.tone === 'success' ? (
          <CheckCircle2 className="h-4 w-4 text-[#3CC68B]" />
        ) : toast.tone === 'warn' ? (
          <AlertTriangle className="h-4 w-4 text-[#DF5A49]" />
        ) : (
          <Info className="h-4 w-4 text-[#E8A33D]" />
        )}
        <span className="whitespace-nowrap">{toast.message}</span>
      </div>
    </div>
  );
}
