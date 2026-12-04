import type { ReactNode } from 'react';

export function MetricCard({
  label,
  value,
  hint,
  onClick,
  accent,
}: {
  label: string;
  value: string | number;
  hint?: string;
  onClick?: () => void;
  accent?: 'emerald' | 'amber' | 'default';
}) {
  const valueClass =
    accent === 'emerald'
      ? 'text-[#0F4C3A]'
      : accent === 'amber'
      ? 'text-amber-700'
      : 'text-slate-900';

  const content = (
    <>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`font-mono-tabular text-2xl font-bold mt-1 ${valueClass}`}>{value}</div>
      {hint && <div className="text-xs text-[#0F4C3A] font-medium mt-2">{hint}</div>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="text-left bg-white border border-[#E5E2DC] hover:border-[#0F4C3A] rounded-xl p-5 transition-colors cursor-pointer w-full"
      >
        {content}
      </button>
    );
  }

  return <div className="bg-white border border-[#E5E2DC] rounded-xl p-5">{content}</div>;
}

export function EmptyState({
  icon,
  message,
  action,
}: {
  icon: ReactNode;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="p-10 bg-white border border-[#E5E2DC] rounded-xl text-center text-sm text-slate-600 space-y-3">
      <div className="flex justify-center text-slate-300">{icon}</div>
      <p>{message}</p>
      {action && <div>{action}</div>}
    </div>
  );
}
