import { memo, useEffect, useState } from 'react';
import { formatWorkspaceDateTime } from '../utils/systemMetrics';

interface LiveClockProps {
  variant: 'badge' | 'inline';
}

/**
 * Isolated 1-second clock leaf component so time ticks never re-render App or Bento cards.
 */
export const LiveClock = memo(function LiveClock({ variant }: LiveClockProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const { time, dateLabel } = formatWorkspaceDateTime(now);

  if (variant === 'badge') {
    return (
      <div className="relative flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Focus &amp; Hệ thống
          </div>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-500 capitalize truncate">
            {dateLabel}
          </div>
        </div>
        <span className="font-mono text-xs font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums shrink-0 px-2 py-0.5 rounded-md bg-zinc-100/90 dark:bg-white/[0.05] border border-zinc-200/70 dark:border-white/[0.07]">
          {time}
        </span>
      </div>
    );
  }

  return (
    <div className="hidden xl:flex items-center gap-1.5 min-w-0 pr-0.5">
      <span
        title={dateLabel}
        className="font-mono font-medium text-zinc-800 dark:text-zinc-200 tabular-nums whitespace-nowrap"
      >
        {time}
      </span>
      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
        ·
      </span>
      <span className="text-zinc-500 dark:text-zinc-400 capitalize whitespace-nowrap">
        {dateLabel}
      </span>
    </div>
  );
});
