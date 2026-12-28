import { memo } from 'react';
import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
}

export const MetricCard = memo(function MetricCard({ icon: Icon, label, value }: MetricCardProps) {
  return (
    <div className="rounded-xl border border-white/35 bg-white/45 p-3 shadow-glow transition duration-300 hover:-translate-y-0.5 hover:bg-white/55 dark:border-white/10 dark:bg-slate-950/35 dark:hover:bg-slate-950/45">
      <div className="flex items-center gap-2.5">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/28 text-sky-700 dark:bg-white/10 dark:text-sky-200">
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-600 dark:text-slate-300">
            {label}
          </p>
          <p className="mt-0.5 truncate text-sm font-bold text-slate-950 dark:text-white sm:text-base">{value}</p>
        </div>
      </div>
    </div>
  );
});
