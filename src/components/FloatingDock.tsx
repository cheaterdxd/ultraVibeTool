import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GripVertical,
  Maximize2,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import {
  LaunchType,
  ShellProfile,
  SystemMetrics,
  TerminalSession,
  VibeProject,
} from '../types/project';
import {
  computeDockMagnification,
  ProjectStats,
  selectDockProjects,
} from '../utils/launcher';
import { isTauriDesktop } from '../utils/tauriBridge';
import { getLaunchTypeLabel, ProjectIconGlyph } from './ProjectIconGlyph';
import { TerminalWorkspace } from './TerminalWorkspace';

interface FloatingDockProps {
  projects: VibeProject[];
  stats: ProjectStats;
  metrics: SystemMetrics;
  theme: 'dark' | 'light';
  shellProfile: ShellProfile;
  terminalSessions: TerminalSession[];
  activeTerminalId: string | null;
  miniTerminalOpen: boolean;
  onExpand: () => void;
  onLaunchProject: (project: VibeProject) => void;
  onOpenQuickSearch: () => void;
  onAddProject: () => void;
  onToggleTheme: () => void;
  onShellProfileChange: (next: ShellProfile) => void;
  onSelectSession: (projectId: string) => void;
  onCloseSession: (projectId: string) => void;
  onRestartSession: (projectId: string) => void;
  onStopSession: (projectId: string) => void;
  onCopySessionCommand: (projectId: string) => void;
  onDownloadScript: (projectId: string, platform: 'windows' | 'unix') => void;
  onCloseMiniTerminal: () => void;
  subscribeStream?: (sessionId: string, listener: (chunk: string) => void) => () => void;
  getSessionBuffer?: (sessionId: string) => string | undefined;
  onAppendSessionBuffer?: (sessionId: string, chunk: string) => void;
}

const TILE_TINT: Record<LaunchType, string> = {
  terminal:
    'bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 border-slate-300/70 dark:border-white/[0.12]',
  link:
    'bg-indigo-500/[0.06] dark:bg-indigo-400/[0.10] text-indigo-700 dark:text-indigo-200 border-indigo-200/80 dark:border-indigo-400/20',
  exe:
    'bg-emerald-500/[0.06] dark:bg-emerald-400/[0.10] text-emerald-700 dark:text-emerald-200 border-emerald-200/80 dark:border-emerald-400/20',
};

function formatDesktopClock(now: Date): { time: string; date: string } {
  const time = now.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const date = now.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  });
  return { time, date };
}

export function FloatingDock({
  projects,
  stats,
  metrics,
  theme,
  shellProfile,
  terminalSessions,
  activeTerminalId,
  miniTerminalOpen,
  onExpand,
  onLaunchProject,
  onOpenQuickSearch,
  onAddProject,
  onToggleTheme,
  onShellProfileChange,
  onSelectSession,
  onCloseSession,
  onRestartSession,
  onStopSession,
  onCopySessionCommand,
  onDownloadScript,
  onCloseMiniTerminal,
  subscribeStream,
  getSessionBuffer,
  onAppendSessionBuffer,
}: FloatingDockProps) {
  const nativeTauri = isTauriDesktop();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());

  // Free drag offset for web preview so the user can float the dock anywhere
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const dockProjects = useMemo(() => selectDockProjects(projects, 10), [projects]);
  const clock = useMemo(() => formatDesktopClock(now), [now]);

  const handleGripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (nativeTauri) return; // Tauri uses native data-tauri-drag-region
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handleGripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setOffset({
      x: Math.max(-420, Math.min(420, dragStateRef.current.originX + dx)),
      y: Math.max(-520, Math.min(24, dragStateRef.current.originY + dy)),
    });
  };

  const handleGripPointerUp = () => {
    dragStateRef.current = null;
  };

  const statusText = (status: VibeProject['status']) =>
    status === 'running'
      ? 'Đang chạy'
      : status === 'error'
        ? 'Lỗi'
        : status === 'starting'
          ? 'Khởi động'
          : 'Tạm dừng';

  const hoveredProject = hoveredIndex !== null ? dockProjects[hoveredIndex] ?? null : null;

  return (
    <div
      data-testid="floating-dock-stage"
      className={
        nativeTauri
          ? 'min-h-screen w-full bg-transparent flex items-end justify-center pb-3 px-3 select-none overflow-hidden'
          : 'relative min-h-screen w-full overflow-hidden flex flex-col justify-between bg-[#EEF1F6] dark:bg-[#080A0F] text-slate-900 dark:text-slate-100 select-none'
      }
    >
      {/* Calm Architectural Ambient Desktop Stage (Web Preview only; transparent in Tauri) */}
      {!nativeTauri && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-90 dark:opacity-100"
            style={{
              backgroundImage:
                theme === 'dark'
                  ? 'radial-gradient(60% 45% at 50% 100%, rgba(99, 102, 241, 0.14) 0%, rgba(15, 23, 42, 0) 70%), radial-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px)'
                  : 'radial-gradient(60% 45% at 50% 100%, rgba(79, 70, 229, 0.08) 0%, rgba(238, 241, 246, 0) 70%), radial-gradient(rgba(15, 23, 42, 0.07) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 24px 24px',
            }}
          />

          {/* Quiet Minimal Desktop Top Bar */}
          <header className="relative z-10 w-full max-w-[1280px] mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
                VibeDock
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                /
              </span>
              <span className="truncate">Chế độ Dock nổi · Tauri Ready</span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 shrink-0 tabular-nums">
              <span className="hidden md:inline font-mono text-slate-500 dark:text-slate-400">
                CPU {metrics.cpuPercent.toFixed(0)}% · RAM {metrics.memoryUsedGb.toFixed(1)} GB
              </span>
              <span className="hidden md:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline text-emerald-600 dark:text-emerald-400 font-medium">
                {stats.running} đang chạy
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {clock.time}
              </span>
              <button
                type="button"
                onClick={onExpand}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300/80 dark:border-white/[0.1] bg-white/75 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/[0.1] text-slate-800 dark:text-slate-100 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mở rộng</span>
              </button>
            </div>
          </header>

          {/* Center Calm Desktop Space (or Compact Floating Terminal Popover when opened from Dock) */}
          <main className="relative z-10 flex-1 w-full max-w-3xl mx-auto px-4 flex flex-col items-center justify-center py-6">
            {miniTerminalOpen && terminalSessions.length > 0 ? (
              <div className="w-full shadow-2xl rounded-xl">
                <TerminalWorkspace
                  sessions={terminalSessions}
                  activeProjectId={activeTerminalId}
                  mode="drawer"
                  shellProfile={shellProfile}
                  onShellProfileChange={onShellProfileChange}
                  onSelectSession={onSelectSession}
                  onCloseSession={onCloseSession}
                  onRestartSession={onRestartSession}
                  onStopSession={onStopSession}
                  onCopySessionCommand={onCopySessionCommand}
                  onDownloadScript={onDownloadScript}
                  onCloseDrawer={onCloseMiniTerminal}
                  subscribeStream={subscribeStream}
                  getSessionBuffer={getSessionBuffer}
                  onAppendSessionBuffer={onAppendSessionBuffer}
                />
              </div>
            ) : (
              <div className="text-center space-y-2.5 max-w-md">
                <div className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-slate-900/90 dark:text-white/90 tabular-nums">
                  {clock.time}
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 capitalize">
                  {clock.date} · {stats.total} ứng dụng · {stats.running} đang hoạt động
                </p>
                <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  CPU {metrics.cpuPercent.toFixed(0)}% · RAM {metrics.memoryUsedGb.toFixed(1)}/{metrics.memoryTotalGb} GB · Ổ đĩa {metrics.diskUsedPercent}%
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 pt-1">
                  Di chuột lên thanh Dock bên dưới để khởi chạy nhanh, kéo tay cầm trái để di chuyển, hoặc nhấn{' '}
                  <kbd className="font-mono px-1.5 py-0.5 rounded border border-slate-300/80 dark:border-white/10 bg-white/60 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300">
                    Alt+D
                  </kbd>{' '}
                  để mở rộng.
                </p>
              </div>
            )}
          </main>
        </>
      )}

      {/* Floating macOS-Style Glass Dock Container */}
      <div
        className={
          nativeTauri
            ? 'relative flex flex-col items-center'
            : 'relative z-20 w-full flex justify-center pb-5 px-3'
        }
      >
        <div
          style={
            !nativeTauri && (offset.x !== 0 || offset.y !== 0)
              ? { transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }
              : undefined
          }
          className="relative max-w-full flex flex-col items-center"
        >
          {/* Floating Crisp Label Tooltip above the hovered Dock item */}
          <div
            aria-live="polite"
            className={`pointer-events-none mb-2.5 h-7 flex items-center transition-opacity duration-150 ${
              hoveredProject ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {hoveredProject && (
              <div className="px-3 py-1 rounded-lg border border-slate-200/90 dark:border-white/[0.12] bg-white/95 dark:bg-[#171B24]/95 backdrop-blur-xl shadow-lg text-xs text-slate-800 dark:text-slate-100 whitespace-nowrap flex items-center gap-2">
                <span className="font-medium">{hoveredProject.name}</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {getLaunchTypeLabel(hoveredProject.launchType)}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span
                  className={
                    hoveredProject.status === 'running'
                      ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                      : hoveredProject.status === 'error'
                        ? 'text-rose-600 dark:text-rose-400 font-medium'
                        : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {statusText(hoveredProject.status)}
                </span>
              </div>
            )}
          </div>

          {/* The Frosted Glass Dock Bar */}
          <nav
            aria-label="Thanh Dock ứng dụng lơ lửng"
            data-testid="floating-dock-bar"
            onMouseLeave={() => setHoveredIndex(null)}
            className="max-w-[calc(100vw-24px)] flex items-center gap-1.5 sm:gap-2 px-2.5 py-2.5 rounded-[22px] border border-slate-200/90 dark:border-white/[0.12] bg-white/82 dark:bg-[#141821]/84 backdrop-blur-2xl shadow-[0_20px_50px_-14px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.78)]"
          >
            {/* Drag Handle (native Tauri drag region or web free-float drag grip) */}
            <div
              data-tauri-drag-region
              role="presentation"
              title="Kéo để di chuyển thanh Dock (nhấp đúp để đặt lại giữa)"
              onPointerDown={handleGripPointerDown}
              onPointerMove={handleGripPointerMove}
              onPointerUp={handleGripPointerUp}
              onDoubleClick={() => setOffset({ x: 0, y: 0 })}
              className="hidden sm:flex items-center justify-center w-5 h-11 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing shrink-0"
            >
              <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
            </div>

            {/* App Icon Strip (overflow-visible on desktop so macOS hover lift never clips) */}
            <div className="flex items-end gap-2 sm:gap-2.5 overflow-x-auto sm:overflow-visible px-1 pt-3 -mt-3 pb-0.5">
              {dockProjects.map((project, idx) => {
                const { scale, translateY } = computeDockMagnification(idx, hoveredIndex);
                const isRunning = project.status === 'running';
                const isError = project.status === 'error';

                const tileStyle: React.CSSProperties = {
                  transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
                  transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
                };

                const tileClass = `relative flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-[14px] border ${TILE_TINT[project.launchType]} shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer`;

                return (
                  <div
                    key={project.id}
                    className="flex flex-col items-center gap-1.5 shrink-0"
                    onMouseEnter={() => setHoveredIndex(idx)}
                  >
                    <button
                      type="button"
                      onClick={() => onLaunchProject(project)}
                      onFocus={() => setHoveredIndex(idx)}
                      onBlur={() => setHoveredIndex(null)}
                      aria-label={`${project.launchType === 'link' ? 'Mở trong app' : 'Khởi chạy'} ${project.name} (${statusText(project.status)})`}
                      style={tileStyle}
                      className={tileClass}
                    >
                      <ProjectIconGlyph icon={project.icon} className="w-5 h-5" />
                    </button>

                    {/* macOS-authentic subtle running/error dot under active apps */}
                    <span
                      aria-hidden="true"
                      className={`w-1.5 h-1.5 rounded-full ${
                        isRunning
                          ? 'bg-emerald-500'
                          : isError
                            ? 'bg-rose-500'
                            : 'bg-transparent'
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            {/* Crisp 1px Vertical Hairline Divider */}
            <div
              aria-hidden="true"
              className="w-px h-9 bg-slate-200 dark:bg-white/[0.12] mx-0.5 shrink-0"
            />

            {/* Dock System Utility Controls */}
            <div className="flex items-center gap-1.5 shrink-0 pb-2.5">
              <button
                type="button"
                onClick={onOpenQuickSearch}
                aria-label="Tìm kiếm nhanh từ thanh Dock (Ctrl K)"
                title="Tìm nhanh (Ctrl+K)"
                className="inline-flex items-center justify-center w-11 h-11 rounded-[14px] border border-slate-200/80 dark:border-white/[0.1] bg-slate-100/80 dark:bg-white/[0.05] text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.12] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onAddProject}
                aria-label="Thêm dự án mới từ thanh Dock"
                title="Thêm dự án"
                className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-[14px] border border-slate-200/80 dark:border-white/[0.1] bg-slate-100/80 dark:bg-white/[0.05] text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.12] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                title={theme === 'dark' ? 'Chế độ Sáng' : 'Chế độ Tối'}
                className="inline-flex items-center justify-center w-11 h-11 rounded-[14px] border border-slate-200/80 dark:border-white/[0.1] bg-slate-100/80 dark:bg-white/[0.05] text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.12] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              {/* Focal Accent CTA: Expand back to Full Dashboard */}
              <button
                type="button"
                onClick={onExpand}
                aria-label="Mở rộng sang màn hình quản trị đầy đủ"
                title="Mở rộng (Alt+D)"
                className="inline-flex items-center justify-center w-11 h-11 rounded-[14px] bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}
