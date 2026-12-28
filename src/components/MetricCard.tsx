import { memo } from 'react';
import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
}

export const MetricCard = memo(function MetricCard({ icon: Icon, label, value }: MetricCardProps) {
  return (
    <div className="rounded-2xl border border-white/35 bg-white/45 p-4 shadow-glow transition duration-300 hover:-translate-y-1 hover:bg-white/55 dark:border-white/10 dark:bg-slate-950/35 dark:hover:bg-slate-950/45">
      <div className="flex items-start gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-white/28 text-sky-700 dark:bg-white/10 dark:text-sky-200">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600 dark:text-slate-300">
            {label}
          </p>
          <p className="mt-1 text-lg font-bold text-slate-950 dark:text-white">{value}</p>
        </div>
      </div>
    </div>
  );
});
