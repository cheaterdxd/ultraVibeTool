import { memo } from 'react';
import {
  AppWindow,
  Check,
  Copy,
  ExternalLink,
  Pencil,
  Pin,
  Play,
  Square,
  Terminal,
} from 'lucide-react';
import { ProjectStatus, TerminalLine, VibeProject, ViewMode } from '../types/project';
import { isSafeWebUrl } from '../utils/launcher';
import { estimateAppMemoryMb } from '../utils/systemMetrics';
import {
  BentoVariant,
  buildProcessSparklineSeries,
  buildSimulatedLiveLogs,
  estimateApiRequestsPerSec,
  estimateAppCpuPercent,
  estimateEndpointProbe,
  getBentoVariant,
  getCategoryBadgeStyle,
  getProcessPid,
  getVisualPreviewKind,
  WebPreviewKind,
} from '../utils/bentoMetrics';
import { getLaunchTypeLabel, ProjectIconGlyph } from './ProjectIconGlyph';
import { BentoAreaChart, VisualPreviewFrame } from './BentoVisualPreviews';

interface ProjectCardProps {
  project: VibeProject;
  viewMode: ViewMode;
  bentoVariant?: BentoVariant;
  previewKind?: WebPreviewKind;
  colSpanClass?: string;
  sessionLines?: TerminalLine[];
  now?: Date;
  tick?: number;
  copiedId: string | null;
  onLaunch: (project: VibeProject) => void;
  onStop: (project: VibeProject) => void;
  onOpenConsole: (project: VibeProject) => void;
  onCopyCommand: (project: VibeProject) => void;
  onTogglePin: (project: VibeProject) => void;
  onEdit: (project: VibeProject) => void;
}

interface StandbyProjectStripProps {
  project: VibeProject;
  copiedId: string | null;
  onLaunch: (project: VibeProject) => void;
  onCopyCommand: (project: VibeProject) => void;
  onTogglePin: (project: VibeProject) => void;
  onEdit: (project: VibeProject) => void;
}

function StatusPulseDot({ status }: { status: ProjectStatus }) {
  if (status === 'running') {
    return (
      <span
        className="inline-flex h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-emerald-400/20 shadow-[0_0_8px_rgba(52,211,153,0.75)] shrink-0"
        title="Đang chạy"
        aria-label="Đang chạy"
      />
    );
  }
  if (status === 'error') {
    return (
      <span
        className="inline-flex h-2 w-2 rounded-full bg-rose-500 ring-2 ring-rose-500/20 shadow-[0_0_8px_rgba(244,63,94,0.7)] shrink-0"
        title="Lỗi"
        aria-label="Lỗi"
      />
    );
  }
  if (status === 'starting') {
    return (
      <span
        className="inline-flex h-2 w-2 rounded-full bg-amber-400 ring-2 ring-amber-400/25 shrink-0"
        title="Khởi động"
        aria-label="Khởi động"
      />
    );
  }
  return (
    <span
      className="inline-flex h-2 w-2 rounded-full bg-zinc-400 dark:bg-zinc-600 shrink-0"
      title="Tạm dừng"
      aria-label="Tạm dừng"
    />
  );
}

function HttpMethodBadge({ method }: { method: 'GET' | 'POST' | 'PUT' | 'ERR' }) {
  const tone =
    method === 'GET'
      ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/25'
      : method === 'POST'
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/25'
        : method === 'PUT'
          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/25'
          : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/25';

  return (
    <span
      className={`inline-flex items-center justify-center px-1.5 py-[1px] rounded border font-mono text-[9.5px] font-semibold leading-none tracking-wide shrink-0 ${tone}`}
    >
      {method}
    </span>
  );
}

export const StandbyProjectStrip = memo(function StandbyProjectStrip({
  project,
  copiedId,
  onLaunch,
  onCopyCommand,
  onTogglePin,
  onEdit,
}: StandbyProjectStripProps) {
  const badgeStyle = getCategoryBadgeStyle(project);
  const isCopied = copiedId === project.id;

  return (
    <article
      data-testid={`project-card-${project.id}`}
      className="group relative overflow-hidden h-14 px-3.5 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] border-t-white dark:border-t-white/[0.15] bg-gradient-to-b from-white to-zinc-50/90 dark:from-[#16161B] dark:to-[#0F0F13] hover:border-zinc-300 dark:hover:border-white/[0.18] dark:hover:from-[#1A1A21] dark:hover:to-[#121218] shadow-[0_2px_10px_rgba(15,23,42,0.04)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.32)] transition-colors flex items-center justify-between gap-3"
    >
      {/* Zero-Filter Pure Radial-Gradient Hover Glow */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        style={{ background: badgeStyle.ambientGlowStyle }}
      />

      {/* Pinned 2px Violet Glow Bar */}
      {project.pinned && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-5 top-0 h-[2px] bg-gradient-to-r from-transparent via-violet-500/85 to-transparent shadow-[0_0_10px_rgba(139,92,246,0.7)]"
        />
      )}

      {/* Left: Category-tinted squircle + Name + Mono Path */}
      <div className="relative flex items-center gap-3 min-w-0 flex-1">
        <div
          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${badgeStyle.containerClass}`}
        >
          <ProjectIconGlyph icon={project.icon} className="w-4 h-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <h3 className="font-display text-[13px] font-semibold text-zinc-950 dark:text-zinc-100 truncate">
              {project.name}
            </h3>
            {project.port && (
              <span className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                :{project.port}
              </span>
            )}
          </div>
          <code
            title={project.target}
            className="block font-mono text-[11px] text-zinc-500 dark:text-zinc-400 truncate"
          >
            {project.target}
          </code>
        </div>
      </div>

      {/* Right: Hidden-by-default Hover-Reveal Secondary Icons + Clean Launch CTA */}
      <div className="relative flex items-center gap-1.5 shrink-0">
        <div className="inline-flex items-center gap-0.5 opacity-0 max-w-0 overflow-hidden group-hover:opacity-100 group-hover:max-w-[96px] focus-within:opacity-100 focus-within:max-w-[96px] transition-all duration-150">
          <button
            type="button"
            onClick={() => onCopyCommand(project)}
            aria-label={`Sao chép lệnh của ${project.name}`}
            title="Sao chép lệnh / đường dẫn"
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onTogglePin(project)}
            aria-label={project.pinned ? `Bỏ ghim ${project.name}` : `Ghim ${project.name}`}
            aria-pressed={project.pinned}
            title={project.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
            className={`inline-flex items-center justify-center w-7 h-7 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              project.pinned
                ? 'text-violet-600 dark:text-violet-400 bg-violet-500/12'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.08]'
            }`}
          >
            <Pin className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(project)}
            aria-label={`Chỉnh sửa ${project.name}`}
            title="Chỉnh sửa dự án"
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onLaunch(project)}
          aria-label={`Khởi chạy ${project.name}`}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-900 dark:bg-white/[0.06] hover:bg-violet-600 dark:hover:bg-violet-600 hover:border-violet-500 text-white dark:text-zinc-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
          <span>Khởi chạy</span>
        </button>
      </div>
    </article>
  );
});

export const ProjectCard = memo(function ProjectCard({
  project,
  viewMode,
  bentoVariant,
  previewKind,
  colSpanClass = 'lg:col-span-6',
  sessionLines,
  now = new Date(),
  tick = 0,
  copiedId,
  onLaunch,
  onStop,
  onOpenConsole,
  onCopyCommand,
  onTogglePin,
  onEdit,
}: ProjectCardProps) {
  const badgeStyle = getCategoryBadgeStyle(project);
  const isCopied = copiedId === project.id;
  const safeHref =
    project.launchType === 'link' && isSafeWebUrl(project.target)
      ? project.target
      : undefined;

  const resolvedVariant = bentoVariant ?? getBentoVariant(project);
  const resolvedPreviewKind = previewKind ?? getVisualPreviewKind(project);

  const memMb = estimateAppMemoryMb(project);
  const cpuPct = estimateAppCpuPercent(project, tick);
  const pid = getProcessPid(project);
  const reqPerSec = estimateApiRequestsPerSec(project, tick);
  const sparkSeries = buildProcessSparklineSeries(project, tick, 20);
  const probe = estimateEndpointProbe(project, tick);
  const liveLogs =
    resolvedVariant === 'terminal' || resolvedVariant === 'api'
      ? buildSimulatedLiveLogs(project, sessionLines, now)
      : [];

  const renderPrimaryActions = () => {
    if (project.launchType === 'link') {
      return (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onLaunch(project)}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <AppWindow className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mở trong app</span>
          </button>
          {project.status === 'running' && (
            <button
              type="button"
              onClick={() => onStop(project)}
              aria-label={`Dừng ${project.name}`}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-500/25 bg-rose-50/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
              <span>Dừng</span>
            </button>
          )}
        </div>
      );
    }

    if (project.launchType === 'terminal' && project.status === 'running') {
      return (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenConsole(project)}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200/80 dark:hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Console</span>
          </button>
          <button
            type="button"
            onClick={() => onStop(project)}
            aria-label={`Dừng ${project.name}`}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-500/25 bg-rose-50/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
            <span>Dừng</span>
          </button>
        </div>
      );
    }

    if (project.launchType === 'exe') {
      return (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onLaunch(project)}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{project.status === 'running' ? 'Quản lý EXE' : 'Khởi chạy EXE'}</span>
          </button>
          {project.status === 'running' && (
            <button
              type="button"
              onClick={() => onStop(project)}
              aria-label={`Dừng ${project.name}`}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-500/25 bg-rose-50/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
              <span>Dừng</span>
            </button>
          )}
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onLaunch(project)}
        className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Chạy Terminal</span>
      </button>
    );
  };

  /* Hidden by default (`opacity-0 group-hover:opacity-100`) for razor-sharp resting UI */
  const renderSecondaryHoverActions = () => (
    <div className="inline-flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
      {safeHref && (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Mở ngoài trình duyệt cho ${project.name}`}
          title="Mở ngoài trình duyệt"
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.08] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      )}
      <button
        type="button"
        onClick={() => onCopyCommand(project)}
        aria-label={`Sao chép lệnh của ${project.name}`}
        title="Sao chép lệnh / đường dẫn"
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        {isCopied ? (
          <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
        ) : (
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={() => onTogglePin(project)}
        aria-label={project.pinned ? `Bỏ ghim ${project.name}` : `Ghim ${project.name}`}
        aria-pressed={project.pinned}
        title={project.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
        className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
          project.pinned
            ? 'text-violet-600 dark:text-violet-400 bg-violet-500/12'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.08]'
        }`}
      >
        <Pin className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onEdit(project)}
        aria-label={`Chỉnh sửa ${project.name}`}
        title="Chỉnh sửa dự án"
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );

  /* LIST VIEW MODE */
  if (viewMode === 'list') {
    return (
      <article
        data-testid={`project-card-${project.id}`}
        className="group relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 py-3 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] border-t-white dark:border-t-white/[0.15] bg-gradient-to-b from-white to-zinc-50/90 dark:from-[#16161B] dark:to-[#0F0F13] hover:border-zinc-300 dark:hover:border-white/[0.16] transition-all"
      >
        {project.pinned && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 top-0 h-[2px] bg-gradient-to-r from-transparent via-violet-500/80 to-transparent shadow-[0_0_10px_rgba(139,92,246,0.7)]"
          />
        )}

        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${badgeStyle.containerClass}`}
          >
            <ProjectIconGlyph icon={project.icon} className="w-4 h-4" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-white truncate">
                {project.name}
              </h2>
              <StatusPulseDot status={project.status} />
              <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">
                {project.status === 'running'
                  ? `PID ${pid}${project.port ? ` · :${project.port}` : ''}`
                  : project.status === 'error'
                    ? '502 ERR'
                    : 'Tạm dừng'}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
              <span>{getLaunchTypeLabel(project.launchType)}</span>
              <span aria-hidden="true">·</span>
              <span>{project.category}</span>
              <span aria-hidden="true">·</span>
              <code className="font-mono text-zinc-600 dark:text-zinc-300 truncate">
                {project.target}
              </code>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
          {renderPrimaryActions()}
          {renderSecondaryHoverActions()}
        </div>
      </article>
    );
  }

  /* FLAGSHIP ASYMMETRIC LIVE BENTO CARD */
  const mutedTelemetryTag =
    resolvedVariant === 'web'
      ? probe.healthy
        ? `PID ${pid} · ${probe.latencyMs}ms`
        : '502 ERR · offline'
      : resolvedVariant === 'api'
        ? `PID ${pid} · ${reqPerSec} req/s`
        : `PID ${pid} · ${probe.latencyMs}ms`;

  return (
    <article
      data-testid={`project-card-${project.id}`}
      className={`${colSpanClass} h-full group relative overflow-hidden flex flex-col justify-between p-4 sm:p-[18px] rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] border-t-white dark:border-t-white/[0.16] bg-gradient-to-b from-white to-zinc-50/90 dark:from-[#16161B] dark:to-[#0F0F13] hover:border-zinc-300 dark:hover:border-white/[0.16] dark:hover:border-t-white/[0.24] dark:hover:from-[#1A1A21] dark:hover:to-[#111116] shadow-[0_2px_14px_rgba(15,23,42,0.05)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.4)] transition-all`}
    >
      {/* Zero-Filter Pure Radial-Gradient Ambient Glow */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70 dark:opacity-100"
        style={{ background: badgeStyle.ambientGlowStyle }}
      />

      {/* Pinned 2px Violet Glow Bar */}
      {project.pinned && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-violet-500/85 to-transparent shadow-[0_0_12px_rgba(139,92,246,0.75)]"
        />
      )}

      {/* Top Header: Category Icon + Title + Tiny Glowing Pulse Dot + Subtle Muted Mono Tag */}
      <div className="relative flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${badgeStyle.containerClass}`}
          >
            <ProjectIconGlyph icon={project.icon} className="w-[17px] h-[17px]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-[15px] font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                {project.name}
              </h2>
              <StatusPulseDot status={project.status} />
            </div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              <span className="truncate">{project.category}</span>
              {project.port && (
                <>
                  <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                    ·
                  </span>
                  <span className="font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                    :{project.port}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <span
          className={`font-mono text-[10.5px] tabular-nums whitespace-nowrap shrink-0 pt-1 ${
            project.status === 'error'
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-zinc-400 dark:text-zinc-500'
          }`}
        >
          {mutedTelemetryTag}
        </span>
      </div>

      {/* Middle Rich Visual / Telemetry Body (Fills Center Cleanly — No Empty Voids) */}
      <div className="relative my-3.5 flex-1 flex flex-col justify-center">
        {/* Variant 1: Web / AI Card — Stylized Miniature UI Illustration */}
        {resolvedVariant === 'web' && (
          <div className="space-y-2.5">
            <VisualPreviewFrame
              kind={resolvedPreviewKind}
              url={project.target}
              probe={probe}
              isCopied={isCopied}
              onCopyUrl={() => onCopyCommand(project)}
              appName={project.name}
            />
            <p className="text-[11.5px] leading-snug text-zinc-500 dark:text-zinc-400 line-clamp-1">
              {project.description || 'Mở trực tiếp trong WebView tích hợp gọn nhẹ.'}
            </p>
          </div>
        )}

        {/* Variant 2: Live Terminal Card (Row 1 Col 5-9) — Rich Area Chart + RAM/CPU + 3-Line Log */}
        {resolvedVariant === 'terminal' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
              <span className="text-zinc-700 dark:text-zinc-200 font-medium">
                {memMb} MB <span className="text-zinc-400 dark:text-zinc-600">·</span>{' '}
                <span className="text-emerald-600 dark:text-emerald-400">{cpuPct.toFixed(1)}% CPU</span>
              </span>
              <code
                title={project.target}
                className="text-zinc-500 dark:text-zinc-400 truncate max-w-[55%]"
              >
                $ {project.target}
              </code>
            </div>

            <BentoAreaChart
              id={project.id}
              values={sparkSeries}
              strokeHex={project.status === 'error' ? '#FB7185' : badgeStyle.chartStrokeHex}
              fillTopHex={project.status === 'error' ? '#F43F5E' : badgeStyle.chartFillTopHex}
              label={`Biểu đồ tiến trình ${project.name}`}
            />

            <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50 dark:bg-[#070709] px-3 py-2 font-mono text-[10.5px] leading-relaxed space-y-1">
              {liveLogs.map((entry) => {
                const msgTone =
                  entry.level === 'err'
                    ? 'text-rose-600 dark:text-rose-400'
                    : entry.level === 'warn'
                      ? 'text-amber-600 dark:text-amber-400'
                      : entry.level === 'ok'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-zinc-600 dark:text-zinc-300';
                return (
                  <div key={entry.id} className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] text-zinc-400 dark:text-zinc-600 tabular-nums shrink-0">
                      {entry.timestamp}
                    </span>
                    {entry.httpMethod && <HttpMethodBadge method={entry.httpMethod} />}
                    <span className={`truncate ${msgTone}`}>{entry.message}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Variant 3: Wide API Telemetry Card (Row 2 Col 1-7) — Requests/sec Area Chart + GET/POST HTTP Logs */}
        {resolvedVariant === 'api' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold">
                  {reqPerSec} req/s
                </span>
                <span className="text-zinc-600 dark:text-zinc-300">
                  {memMb} MB · {cpuPct.toFixed(1)}% CPU
                </span>
              </div>
              <code
                title={project.target}
                className="text-zinc-500 dark:text-zinc-400 truncate"
              >
                $ {project.target}
              </code>
            </div>

            <BentoAreaChart
              id={`${project.id}-api`}
              values={sparkSeries}
              strokeHex="#34D399"
              fillTopHex="#10B981"
              label={`Biểu đồ lưu lượng yêu cầu ${project.name}`}
            />

            <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50 dark:bg-[#070709] px-3 py-2 font-mono text-[10.5px] leading-relaxed space-y-1.5">
              {liveLogs.map((entry) => (
                <div key={entry.id} className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-600 tabular-nums shrink-0">
                    {entry.timestamp}
                  </span>
                  {entry.httpMethod && <HttpMethodBadge method={entry.httpMethod} />}
                  <span className="truncate text-zinc-700 dark:text-zinc-200">
                    {entry.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Variant 4: Running Desktop / EXE Card */}
        {resolvedVariant === 'exe' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="text-zinc-700 dark:text-zinc-200 font-medium">
                {memMb} MB · {cpuPct.toFixed(1)}% CPU
              </span>
              <span className="text-zinc-400 dark:text-zinc-500">Windows Native</span>
            </div>
            <BentoAreaChart
              id={`${project.id}-exe`}
              values={sparkSeries}
              strokeHex={badgeStyle.chartStrokeHex}
              fillTopHex={badgeStyle.chartFillTopHex}
              label={`Biểu đồ tiến trình ${project.name}`}
            />
            <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50 dark:bg-[#070709] px-3 py-2">
              <code
                title={project.target}
                className="block font-mono text-[11px] text-zinc-700 dark:text-zinc-300 truncate"
              >
                {project.target}
              </code>
            </div>
          </div>
        )}
      </div>

      {/* Action Footer: Primary CTAs Always Visible + Hidden-at-Rest Secondary Controls */}
      <div className="relative pt-3 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2">
        {renderPrimaryActions()}
        {renderSecondaryHoverActions()}
      </div>
    </article>
  );
});
