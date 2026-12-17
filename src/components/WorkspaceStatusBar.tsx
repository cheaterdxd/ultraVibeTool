import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Pause,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import { SystemMetrics, VibeProject } from '../types/project';
import {
  buildSparklinePoints,
  estimateAppMemoryMb,
  formatDurationClock,
  formatUptime,
} from '../utils/systemMetrics';

import { LiveClock } from './LiveClock';

interface WorkspaceStatusBarProps {
  metrics: SystemMetrics;
  cpuHistory: number[];
  memHistory: number[];
  runningProjects: VibeProject[];
  focusSeconds: number;
  focusActive: boolean;
  onToggleFocus: () => void;
  onResetFocus: () => void;
  onStopProject: (project: VibeProject) => void;
}

function metricTextTone(percent: number): string {
  if (percent >= 80) return 'text-rose-600 dark:text-rose-400';
  if (percent >= 60) return 'text-amber-600 dark:text-amber-400';
  return 'text-zinc-900 dark:text-zinc-100';
}

function metricBarTone(percent: number, defaultClass: string): string {
  if (percent >= 80) return 'bg-rose-500';
  if (percent >= 60) return 'bg-amber-500';
  return defaultClass;
}

export function WorkspaceStatusBar({
  metrics,
  cpuHistory,
  memHistory,
  runningProjects,
  focusSeconds,
  focusActive,
  onToggleFocus,
  onResetFocus,
  onStopProject,
}: WorkspaceStatusBarProps) {
  const [expanded, setExpanded] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!expanded) return;
    const onMouseDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [expanded]);

  const cpuPoints = buildSparklinePoints(cpuHistory, 220, 40);
  const memPoints = buildSparklinePoints(memHistory, 220, 40);

  return (
    <div
      aria-label="Ngày giờ và giám sát tài nguyên hệ thống"
      data-testid="workspace-status-bar"
      className="hidden md:flex items-center gap-2 text-[11px] shrink-0"
    >
      {/* Isolated Live Clock + Date (xl+) */}
      <LiveClock variant="inline" />

      {/* Interactive Focus Pill (Pomodoro 25:00) */}
      <div className="hidden lg:inline-flex items-center gap-1 shrink-0">
        <button
          type="button"
          data-testid="focus-pill"
          onClick={onToggleFocus}
          title={focusActive ? 'Tạm dừng đồng hồ tập trung Pomodoro' : 'Bắt đầu phiên tập trung 25 phút'}
          aria-label={focusActive ? 'Tạm dừng hẹn giờ tập trung' : 'Bắt đầu hẹn giờ tập trung 25 phút'}
          aria-pressed={focusActive}
          className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border font-mono tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
            focusActive
              ? 'border-violet-500/45 bg-violet-500/15 text-violet-700 dark:text-violet-300 shadow-[0_0_12px_rgba(139,92,246,0.25)]'
              : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.16] hover:text-zinc-950 dark:hover:text-white'
          }`}
        >
          {focusActive ? (
            <span
              className="inline-flex rounded-full h-2 w-2 bg-violet-500 ring-2 ring-violet-400/30 shrink-0"
              aria-hidden="true"
            />
          ) : null}
          {focusActive ? (
            <Pause className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          ) : (
            <Play className="w-2.5 h-2.5 shrink-0 text-violet-500 dark:text-violet-400" aria-hidden="true" />
          )}
          <span className="font-medium">{formatDurationClock(focusSeconds)}</span>
        </button>

        {(focusActive || focusSeconds !== 25 * 60) && (
          <button
            type="button"
            onClick={onResetFocus}
            title="Đặt lại 25:00"
            aria-label="Đặt lại hẹn giờ tập trung"
            className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:border-zinc-300 dark:hover:border-white/[0.16] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Unified System Telemetry Pill with Micro Progress Bars + Popover */}
      <div className="relative shrink-0" ref={popoverRef}>
        <button
          type="button"
          data-testid="telemetry-pill"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Thu gọn chi tiết tài nguyên hệ thống' : 'Xem chi tiết tài nguyên hệ thống'}
          title="Bấm để xem biểu đồ CPU, RAM, ổ đĩa và các tiến trình đang chạy"
          className={`inline-flex items-center gap-2.5 h-7 px-2.5 rounded-full border font-mono tabular-nums transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
            expanded
              ? 'border-violet-500/40 bg-violet-500/10 text-zinc-950 dark:text-white'
              : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] text-zinc-500 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-white/[0.16] hover:text-zinc-900 dark:hover:text-zinc-100'
          }`}
        >
          {/* CPU Segment + Micro-bar */}
          <span className="inline-flex items-center gap-1.5">
            <span>CPU</span>
            <strong className={`font-semibold ${metricTextTone(metrics.cpuPercent)}`}>
              {metrics.cpuPercent.toFixed(0)}%
            </strong>
            <span
              aria-hidden="true"
              className="w-5 h-1 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden"
            >
              <span
                className={`block h-full rounded-full transition-[width] duration-300 ${metricBarTone(
                  metrics.cpuPercent,
                  'bg-violet-500'
                )}`}
                style={{ width: `${Math.max(8, Math.min(100, metrics.cpuPercent))}%` }}
              />
            </span>
          </span>

          <span aria-hidden="true" className="h-3 w-px bg-zinc-200 dark:bg-white/[0.08]" />

          {/* RAM Segment + Micro-bar */}
          <span className="inline-flex items-center gap-1.5">
            <span>RAM</span>
            <strong className={`font-semibold ${metricTextTone(metrics.memoryPercent)}`}>
              {metrics.memoryUsedGb.toFixed(1)}/{metrics.memoryTotalGb}G
            </strong>
            <span
              aria-hidden="true"
              className="w-5 h-1 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden"
            >
              <span
                className={`block h-full rounded-full transition-[width] duration-300 ${metricBarTone(
                  metrics.memoryPercent,
                  'bg-emerald-500'
                )}`}
                style={{ width: `${Math.max(8, Math.min(100, metrics.memoryPercent))}%` }}
              />
            </span>
          </span>

          {/* Disk Segment + Micro-bar (xl+) */}
          <span aria-hidden="true" className="hidden xl:block h-3 w-px bg-zinc-200 dark:bg-white/[0.08]" />
          <span className="hidden xl:inline-flex items-center gap-1.5">
            <span>Ổ</span>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
              {metrics.diskUsedPercent}%
            </strong>
            <span
              aria-hidden="true"
              className="w-4 h-1 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden"
            >
              <span
                className="block h-full rounded-full bg-sky-500"
                style={{ width: `${Math.max(8, Math.min(100, metrics.diskUsedPercent))}%` }}
              />
            </span>
          </span>

          <ChevronDown
            className={`w-3 h-3 text-zinc-400 transition-transform ${
              expanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {/* Floating Overlay Telemetry Panel */}
        {expanded && (
          <div
            data-testid="resource-monitor-popover"
            className="absolute right-0 top-full mt-2 z-50 w-[min(92vw,760px)] rounded-xl border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#111114] shadow-2xl p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3.5"
          >
            {/* CPU Sparkline */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  CPU ({metrics.cpuCores} luồng)
                </span>
                <span className="font-mono font-semibold text-zinc-950 dark:text-white tabular-nums">
                  {metrics.cpuPercent.toFixed(1)}%
                </span>
              </div>
              <div className="h-12 rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50 dark:bg-[#070709] px-2 py-1 flex items-center">
                <svg
                  viewBox="0 0 220 40"
                  className="w-full h-full overflow-visible"
                  role="img"
                  aria-label={`Biểu đồ tải CPU hiện tại ${metrics.cpuPercent.toFixed(1)} phần trăm`}
                >
                  <polyline
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-violet-500"
                    points={cpuPoints}
                  />
                </svg>
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                <span>Uptime {formatUptime(metrics.uptimeSeconds)}</span>
                <span>{metrics.source === 'native' ? 'Native Tauri' : 'Trình duyệt'}</span>
              </div>
            </div>

            {/* RAM Sparkline */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">RAM</span>
                <span className="font-mono font-semibold text-zinc-950 dark:text-white tabular-nums">
                  {metrics.memoryUsedGb.toFixed(1)}/{metrics.memoryTotalGb} GB ({metrics.memoryPercent}%)
                </span>
              </div>
              <div className="h-12 rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50 dark:bg-[#070709] px-2 py-1 flex items-center">
                <svg
                  viewBox="0 0 220 40"
                  className="w-full h-full overflow-visible"
                  role="img"
                  aria-label={`Biểu đồ bộ nhớ RAM hiện tại ${metrics.memoryPercent} phần trăm`}
                >
                  <polyline
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-emerald-500"
                    points={memPoints}
                  />
                </svg>
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                <span>Ổ đĩa {metrics.diskUsedPercent}%</span>
                <span>{runningProjects.length} app chạy</span>
              </div>
            </div>

            {/* Active Processes */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Đang hoạt động
                </span>
                <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {runningProjects.length} tiến trình
                </span>
              </div>
              {runningProjects.length === 0 ? (
                <div className="h-12 rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50 dark:bg-[#070709] flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
                  Không có dự án nào đang chạy.
                </div>
              ) : (
                <ul className="max-h-20 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-white/[0.06] rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50 dark:bg-[#070709]">
                  {runningProjects.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1 text-xs"
                    >
                      <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                        {p.name}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          ~{estimateAppMemoryMb(p)}M
                        </span>
                        <button
                          type="button"
                          onClick={() => onStopProject(p)}
                          aria-label={`Dừng tiến trình ${p.name}`}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                          <span>Dừng</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
