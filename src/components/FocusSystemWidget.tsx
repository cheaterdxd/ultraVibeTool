import { memo } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { SystemMetrics } from '../types/project';
import { formatDurationClock } from '../utils/systemMetrics';
import { computeFocusProgressPercent } from '../utils/bentoMetrics';
import { LiveClock } from './LiveClock';

interface FocusSystemWidgetProps {
  metrics: SystemMetrics;
  runningCount: number;
  focusSeconds: number;
  focusActive: boolean;
  onToggleFocus: () => void;
  onResetFocus: () => void;
}

function barFillGradient(percent: number, defaultGradient: string): string {
  if (percent >= 80) return 'from-rose-500 to-orange-400';
  if (percent >= 65) return 'from-amber-500 to-yellow-400';
  return defaultGradient;
}

export const FocusSystemWidget = memo(function FocusSystemWidget({
  metrics,
  runningCount,
  focusSeconds,
  focusActive,
  onToggleFocus,
  onResetFocus,
}: FocusSystemWidgetProps) {
  const progressPct = computeFocusProgressPercent(focusSeconds);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const visualPct =
    focusActive || progressPct > 0 ? Math.max(4, progressPct) : 100;
  const dashOffset = circumference * (1 - visualPct / 100);

  return (
    <aside
      aria-label="Tập trung và giám sát tài nguyên hệ thống"
      data-testid="focus-system-widget"
      className="lg:col-span-3 h-full relative overflow-hidden rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] border-t-white dark:border-t-white/[0.16] bg-gradient-to-b from-white to-zinc-50/90 dark:from-[#16161B] dark:to-[#0F0F13] shadow-[0_2px_14px_rgba(15,23,42,0.05)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.4)] p-4 flex flex-col justify-between gap-3.5"
    >
      {/* Pure Radial-Gradient Ambient Light (Zero CSS blur filter cost) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 95% 0%, rgba(139, 92, 246, 0.16), rgba(236, 72, 153, 0.05) 45%, transparent 72%)',
        }}
      />

      {/* Top Row: Isolated 1s Clock */}
      <LiveClock variant="badge" />

      {/* Center: Circular SVG Progress Ring (Pure Vector Underlay Glow, Zero SVG Filter) */}
      <div className="relative flex flex-col items-center justify-center py-0.5">
        <div className="relative w-[108px] h-[108px] flex items-center justify-center">
          <svg
            viewBox="0 0 112 112"
            className="w-full h-full -rotate-90 overflow-visible"
            role="img"
            aria-label={`Tiến độ đồng hồ tập trung ${Math.round(progressPct)} phần trăm`}
          >
            <defs>
              <linearGradient id="focusRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#A78BFA" />
                <stop offset="55%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
            </defs>
            {/* Background Track */}
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="text-zinc-200/80 dark:text-white/[0.07]"
            />
            {/* Soft Vector Glow Halo (Replaces GPU drop-shadow filter) */}
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="url(#focusRingGrad)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              opacity={focusActive ? 0.22 : 0.08}
            />
            {/* Crisp Foreground Progress Ring */}
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="url(#focusRingGrad)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset,opacity] duration-500"
              opacity={focusActive || progressPct > 0 ? 1 : 0.45}
            />
          </svg>

          {/* Centered Countdown */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-[19px] font-bold tracking-tight text-zinc-950 dark:text-white tabular-nums leading-none">
              {formatDurationClock(focusSeconds)}
            </span>
            <span className="mt-1 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {focusActive ? 'Đang tập trung' : 'Pomodoro'}
            </span>
          </div>
        </div>

        {/* Compact Play/Pause & Reset Controls */}
        <div className="mt-2.5 flex items-center gap-1.5">
          <button
            type="button"
            data-testid="focus-pill"
            onClick={onToggleFocus}
            aria-pressed={focusActive}
            aria-label={
              focusActive
                ? 'Tạm dừng hẹn giờ tập trung'
                : 'Bắt đầu hẹn giờ tập trung 25 phút'
            }
            className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              focusActive
                ? 'bg-violet-500/20 text-violet-700 dark:text-violet-200 border border-violet-500/45 shadow-[0_0_12px_rgba(139,92,246,0.25)]'
                : 'bg-zinc-900 dark:bg-white/[0.08] hover:bg-violet-600 dark:hover:bg-violet-600 text-white dark:text-zinc-100 border border-transparent dark:border-white/[0.1]'
            }`}
          >
            {focusActive ? (
              <>
                <Pause className="w-3 h-3" aria-hidden="true" />
                <span>Tạm dừng</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>Bắt đầu</span>
              </>
            )}
          </button>

          {(focusActive || focusSeconds !== 25 * 60) && (
            <button
              type="button"
              onClick={onResetFocus}
              title="Đặt lại 25:00"
              aria-label="Đặt lại hẹn giờ tập trung"
              className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom: 3 Clean Horizontal System Bar Meters (CPU, RAM, Disk) */}
      <div
        data-testid="telemetry-bars"
        className="relative pt-2.5 border-t border-zinc-200/70 dark:border-white/[0.07] space-y-2"
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span className="text-zinc-500 dark:text-zinc-400">CPU</span>
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              {metrics.cpuPercent.toFixed(0)}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.07] overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-500 ${barFillGradient(
                metrics.cpuPercent,
                'from-violet-500 to-fuchsia-400'
              )}`}
              style={{ width: `${Math.max(8, Math.min(100, metrics.cpuPercent))}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span className="text-zinc-500 dark:text-zinc-400">RAM</span>
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              {metrics.memoryUsedGb.toFixed(1)}G
              <span className="text-zinc-400 dark:text-zinc-500">
                /{metrics.memoryTotalGb}G
              </span>
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.07] overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-500 ${barFillGradient(
                metrics.memoryPercent,
                'from-emerald-500 to-teal-400'
              )}`}
              style={{ width: `${Math.max(10, Math.min(100, metrics.memoryPercent))}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span className="text-zinc-500 dark:text-zinc-400">
              Ổ đĩa · {runningCount} chạy
            </span>
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              {metrics.diskUsedPercent}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.07] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-[width] duration-500"
              style={{ width: `${Math.max(10, Math.min(100, metrics.diskUsedPercent))}%` }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
});
