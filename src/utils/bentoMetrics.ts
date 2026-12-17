import { TerminalLine, VibeProject } from '../types/project';

export interface BentoTierPartition {
  active: VibeProject[];
  standby: VibeProject[];
}

export type BentoVariant = 'terminal' | 'api' | 'web' | 'exe';
export type WebPreviewKind = 'sprite' | 'erd' | 'webapp';

export interface BentoItemLayout {
  project: VibeProject;
  colSpanClass: string;
  variant: BentoVariant;
  previewKind?: WebPreviewKind;
}

export interface MissionBentoLayout {
  row1: BentoItemLayout[];
  rest: BentoItemLayout[];
}

export interface CategoryBadgeStyle {
  containerClass: string;
  sparklineStroke: string;
  accentTextClass: string;
  ambientGlowStyle: string;
  chartStrokeHex: string;
  chartFillTopHex: string;
}

export interface EndpointProbe {
  latencyMs: number;
  statusCode: number;
  statusText: string;
  healthy: boolean;
}

export interface SimulatedLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'ok' | 'warn' | 'err';
  httpMethod?: 'GET' | 'POST' | 'PUT' | 'ERR';
  message: string;
}

export interface AreaChartGeometry {
  linePath: string;
  areaPath: string;
  lastX: number;
  lastY: number;
}

/**
 * Splits visible projects into Tier 1 (Active / Running / Error) and Tier 2 (Standby / Idle),
 * keeping pinned items first within each tier.
 */
export function partitionProjectsIntoTiers(
  projects: VibeProject[]
): BentoTierPartition {
  const active: VibeProject[] = [];
  const standby: VibeProject[] = [];

  for (const project of projects) {
    if (project.status === 'idle') {
      standby.push(project);
    } else {
      active.push(project);
    }
  }

  const sortTier = (a: VibeProject, b: VibeProject) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.status !== b.status) {
      if (a.status === 'running') return -1;
      if (b.status === 'running') return 1;
    }
    return b.launchCount - a.launchCount;
  };

  active.sort(sortTier);
  standby.sort(sortTier);

  return { active, standby };
}

export function getBentoVariant(project: VibeProject): BentoVariant {
  if (project.category === 'API') return 'api';
  if (project.launchType === 'terminal') return 'terminal';
  if (project.launchType === 'link') return 'web';
  return 'exe';
}

export function getVisualPreviewKind(project: VibeProject): WebPreviewKind {
  const haystack = `${project.name} ${project.description} ${project.category}`.toLowerCase();
  if (
    haystack.includes('schema') ||
    haystack.includes('sql') ||
    haystack.includes('cơ sở dữ liệu') ||
    haystack.includes('database') ||
    haystack.includes('erd')
  ) {
    return 'erd';
  }
  if (
    haystack.includes('pixel') ||
    haystack.includes('sprite') ||
    project.category === 'AI Tool'
  ) {
    return 'sprite';
  }
  return 'webapp';
}

/**
 * Legacy helper kept for backward compatibility and Row 2+ pairing:
 * pairs wide terminal/api cards (7 cols) with web/exe cards (5 cols).
 */
export function assignBentoColumnSpans(
  activeProjects: VibeProject[]
): BentoItemLayout[] {
  const result: BentoItemLayout[] = [];
  let i = 0;

  while (i < activeProjects.length) {
    const current = activeProjects[i];
    const next = activeProjects[i + 1];
    const v1 = getBentoVariant(current);

    if (!next) {
      result.push({
        project: current,
        colSpanClass: 'lg:col-span-12',
        variant: v1,
        previewKind: v1 === 'web' ? getVisualPreviewKind(current) : undefined,
      });
      break;
    }

    const v2 = getBentoVariant(next);
    const v1Wide = v1 === 'terminal' || v1 === 'api';
    const v2Wide = v2 === 'terminal' || v2 === 'api';

    if (v1Wide && !v2Wide) {
      result.push({
        project: current,
        colSpanClass: 'lg:col-span-7',
        variant: v1,
      });
      result.push({
        project: next,
        colSpanClass: 'lg:col-span-5',
        variant: v2,
        previewKind: v2 === 'web' ? getVisualPreviewKind(next) : undefined,
      });
    } else if (!v1Wide && v2Wide) {
      result.push({
        project: current,
        colSpanClass: 'lg:col-span-5',
        variant: v1,
        previewKind: v1 === 'web' ? getVisualPreviewKind(current) : undefined,
      });
      result.push({
        project: next,
        colSpanClass: 'lg:col-span-7',
        variant: v2,
      });
    } else {
      result.push({
        project: current,
        colSpanClass: 'lg:col-span-6',
        variant: v1,
        previewKind: v1 === 'web' ? getVisualPreviewKind(current) : undefined,
      });
      result.push({
        project: next,
        colSpanClass: 'lg:col-span-6',
        variant: v2,
        previewKind: v2 === 'web' ? getVisualPreviewKind(next) : undefined,
      });
    }

    i += 2;
  }

  return result;
}

/**
 * Builds the flagship asymmetric Mission Control 12-column Bento layout:
 * - Row 1: Col 1-4 (Web/AI Hero Visual Card) + Col 5-9 (Live Terminal Area Chart Card) + Col 10-12 (Focus & System Bento Widget)
 * - Row 2+: Asymmetric 7 + 5 rows (Wide API Telemetry + Visual Web Preview)
 */
export function assignMissionBentoLayout(
  activeProjects: VibeProject[]
): MissionBentoLayout {
  if (activeProjects.length === 0) {
    return { row1: [], rest: [] };
  }

  if (activeProjects.length === 1) {
    const only = activeProjects[0];
    const variant = getBentoVariant(only);
    return {
      row1: [
        {
          project: only,
          colSpanClass: 'lg:col-span-9',
          variant,
          previewKind: variant === 'web' ? getVisualPreviewKind(only) : undefined,
        },
      ],
      rest: [],
    };
  }

  // Pick a top Web/AI visual card for Col 1-4 and a top Terminal card for Col 5-9
  const heroWebIndex = activeProjects.findIndex((p) => getBentoVariant(p) === 'web');
  const heroTerminalIndex = activeProjects.findIndex((p) => {
    const v = getBentoVariant(p);
    return v === 'terminal' || v === 'api';
  });

  let col1Project: VibeProject;
  let col2Project: VibeProject;
  const usedIds = new Set<string>();

  if (heroWebIndex !== -1 && heroTerminalIndex !== -1 && heroWebIndex !== heroTerminalIndex) {
    col1Project = activeProjects[heroWebIndex];
    col2Project = activeProjects[heroTerminalIndex];
  } else {
    col1Project = activeProjects[0];
    col2Project = activeProjects[1];
  }

  usedIds.add(col1Project.id);
  usedIds.add(col2Project.id);

  const v1 = getBentoVariant(col1Project);
  const v2 = getBentoVariant(col2Project);

  const row1: BentoItemLayout[] = [
    {
      project: col1Project,
      colSpanClass: 'lg:col-span-4',
      variant: v1,
      previewKind: v1 === 'web' ? getVisualPreviewKind(col1Project) : undefined,
    },
    {
      project: col2Project,
      colSpanClass: 'lg:col-span-5',
      variant: v2,
      previewKind: v2 === 'web' ? getVisualPreviewKind(col2Project) : undefined,
    },
  ];

  const remaining = activeProjects.filter((p) => !usedIds.has(p.id));
  const rest = assignBentoColumnSpans(remaining);

  return { row1, rest };
}

/**
 * Returns category-tinted squircle badge classes, ambient corner glow, and SVG chart accent colors.
 */
export function getCategoryBadgeStyle(project: VibeProject): CategoryBadgeStyle {
  if (project.category === 'AI Tool') {
    return {
      containerClass:
        'bg-violet-500/12 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/25',
      sparklineStroke: 'text-violet-500 dark:text-violet-400',
      accentTextClass: 'text-violet-600 dark:text-violet-400',
      ambientGlowStyle:
        'radial-gradient(ellipse 65% 58% at 0% 0%, rgba(139, 92, 246, 0.16), rgba(236, 72, 153, 0.05) 42%, transparent 72%)',
      chartStrokeHex: '#A78BFA',
      chartFillTopHex: '#8B5CF6',
    };
  }
  if (
    project.category === 'API' ||
    project.category === 'CLI / Script' ||
    project.launchType === 'terminal'
  ) {
    return {
      containerClass:
        'bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
      sparklineStroke: 'text-emerald-500 dark:text-emerald-400',
      accentTextClass: 'text-emerald-600 dark:text-emerald-400',
      ambientGlowStyle:
        'radial-gradient(ellipse 65% 58% at 0% 0%, rgba(16, 185, 129, 0.15), rgba(20, 184, 166, 0.04) 44%, transparent 72%)',
      chartStrokeHex: '#34D399',
      chartFillTopHex: '#10B981',
    };
  }
  if (project.category === 'Desktop' || project.launchType === 'exe') {
    return {
      containerClass:
        'bg-amber-500/12 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25',
      sparklineStroke: 'text-amber-500 dark:text-amber-400',
      accentTextClass: 'text-amber-600 dark:text-amber-400',
      ambientGlowStyle:
        'radial-gradient(ellipse 60% 58% at 0% 0%, rgba(245, 158, 11, 0.14), transparent 70%)',
      chartStrokeHex: '#FBBF24',
      chartFillTopHex: '#F59E0B',
    };
  }
  return {
    containerClass:
      'bg-sky-500/12 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/25',
    sparklineStroke: 'text-sky-500 dark:text-sky-400',
    accentTextClass: 'text-sky-600 dark:text-sky-400',
    ambientGlowStyle:
      'radial-gradient(ellipse 65% 58% at 0% 0%, rgba(56, 189, 248, 0.15), rgba(59, 130, 246, 0.05) 44%, transparent 72%)',
    chartStrokeHex: '#38BDF8',
    chartFillTopHex: '#0EA5E9',
  };
}

/**
 * Generates a rich 20-point process activity / throughput trend for SVG Area Charts.
 */
export function buildProcessSparklineSeries(
  project: VibeProject,
  tick: number,
  pointCount = 20
): number[] {
  const seed = project.id
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const points: number[] = [];

  for (let i = 0; i < pointCount; i++) {
    const phase = (tick + i + (seed % 11)) * 0.48;
    const base =
      project.status === 'error'
        ? 72
        : project.category === 'API'
          ? 52
          : project.launchType === 'terminal'
            ? 46
            : 36;
    const wave =
      Math.sin(phase) * 18 +
      Math.cos(phase * 0.7 + (seed % 7)) * 12 +
      Math.sin(phase * 1.6) * 7;
    const value = Math.max(12, Math.min(94, Math.round(base + wave)));
    points.push(value);
  }

  return points;
}

/**
 * Builds smooth cubic SVG stroke & filled area paths for high-craft Area Charts.
 */
export function buildAreaChartGeometry(
  values: number[],
  width: number,
  height: number
): AreaChartGeometry {
  if (values.length === 0) {
    return { linePath: '', areaPath: '', lastX: 0, lastY: height };
  }

  const padTop = 4;
  const padBottom = 3;
  const usableH = Math.max(1, height - padTop - padBottom);
  const stepX = values.length > 1 ? width / (values.length - 1) : 0;

  const coords = values.map((val, idx) => {
    const clamped = Math.max(0, Math.min(100, val));
    const x = Math.round(idx * stepX * 10) / 10;
    const y = Math.round((padTop + (1 - clamped / 100) * usableH) * 10) / 10;
    return { x, y };
  });

  if (coords.length === 1) {
    const p = coords[0];
    return {
      linePath: `M 0 ${p.y} L ${width} ${p.y}`,
      areaPath: `M 0 ${p.y} L ${width} ${p.y} L ${width} ${height} L 0 ${height} Z`,
      lastX: width,
      lastY: p.y,
    };
  }

  let linePath = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const curr = coords[i];
    const next = coords[i + 1];
    const midX = Math.round(((curr.x + next.x) / 2) * 10) / 10;
    linePath += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
  }

  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x} ${height} L ${coords[0].x} ${height} Z`;

  return {
    linePath,
    areaPath,
    lastX: last.x,
    lastY: last.y,
  };
}

export function getProcessPid(project: VibeProject): number {
  const hash = project.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 7, 0);
  return 4100 + (hash % 890);
}

export function estimateAppCpuPercent(project: VibeProject, tick: number): number {
  if (project.status === 'idle') return 0;
  const seed = project.name.length * 1.3;
  const base = project.category === 'API' ? 3.2 : project.launchType === 'terminal' ? 2.4 : 1.5;
  const wave = Math.sin(tick * 0.5 + seed) * 0.7;
  return Math.max(0.4, Math.round((base + wave) * 10) / 10);
}

export function estimateApiRequestsPerSec(project: VibeProject, tick: number): number {
  if (project.status !== 'running') return 0;
  const seed = project.name.length * 5;
  const wave = Math.round(Math.sin(tick * 0.65 + seed) * 14 + Math.cos(tick * 0.35) * 8);
  return Math.max(12, 48 + wave);
}

/**
 * Produces the last 3 concise, timestamped terminal log entries for embedded Live Bento cards.
 * API projects automatically receive crisp HTTP method badges (GET / POST / PUT / ERR).
 */
export function buildSimulatedLiveLogs(
  project: VibeProject,
  sessionLines: TerminalLine[] | undefined,
  now: Date
): SimulatedLogEntry[] {
  const fmt = (offsetSec: number) => {
    const d = new Date(now.getTime() - offsetSec * 1000);
    return d.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  const tickBucket = Math.floor(now.getSeconds() / 4);

  if (project.category === 'API' && project.status === 'running') {
    return [
      {
        id: `${project.id}-api-1`,
        timestamp: fmt(9),
        level: 'ok',
        httpMethod: 'GET',
        message: `/api/v1/workspaces/sync  200 OK · ${11 + (tickBucket % 7)}ms`,
      },
      {
        id: `${project.id}-api-2`,
        timestamp: fmt(4),
        level: 'ok',
        httpMethod: 'POST',
        message: `/api/v1/agents/dispatch  201 Created · ${24 + (tickBucket % 11)}ms`,
      },
      {
        id: `${project.id}-api-3`,
        timestamp: fmt(1),
        level: 'info',
        httpMethod: 'GET',
        message: `/api/v1/health/metrics  200 OK · ${6 + (tickBucket % 5)}ms`,
      },
    ];
  }

  if (sessionLines && sessionLines.length >= 3) {
    return sessionLines.slice(-3).map((line) => ({
      id: line.id,
      timestamp: line.timestamp,
      level:
        line.kind === 'error'
          ? 'err'
          : line.kind === 'success'
            ? 'ok'
            : 'info',
      message: line.text,
    }));
  }

  if (project.status === 'error') {
    return [
      { id: `${project.id}-l1`, timestamp: fmt(14), level: 'info', message: `$ ${project.target}` },
      { id: `${project.id}-l2`, timestamp: fmt(8), level: 'warn', message: `Đang thử kết nối lại cổng :${project.port || '3000'}...` },
      { id: `${project.id}-l3`, timestamp: fmt(2), level: 'err', httpMethod: 'ERR', message: 'EADDRINUSE / Tiến trình dừng đột ngột (exit 1)' },
    ];
  }

  const portLabel = project.port ? `http://localhost:${project.port}` : 'ConPTY stream';
  const pid = getProcessPid(project);

  return [
    {
      id: `${project.id}-l1`,
      timestamp: fmt(22),
      level: 'info',
      message: `→ ${project.workingDir || '~/workspace'} $ ${project.target}`,
    },
    {
      id: `${project.id}-l2`,
      timestamp: fmt(8),
      level: 'ok',
      message: `Ready on ${portLabel} (PID ${pid})`,
    },
    {
      id: `${project.id}-l3`,
      timestamp: fmt(1),
      level: 'ok',
      message: `HMR hot-reloaded module · ${13 + (tickBucket % 8)}ms`,
    },
  ];
}

/**
 * Estimates a deterministic live latency and HTTP status badge for Web/AI Link Bento cards.
 */
export function estimateEndpointProbe(
  project: VibeProject,
  tick: number
): EndpointProbe {
  if (project.status === 'error') {
    return {
      latencyMs: 0,
      statusCode: 502,
      statusText: '502 ERR',
      healthy: false,
    };
  }

  const seed = project.name.length * 3 + (project.port ? Number(project.port) % 13 : 5);
  const jitter = Math.round(Math.sin(tick * 0.6 + seed) * 3);
  const latencyMs = Math.max(6, 11 + (seed % 9) + jitter);

  return {
    latencyMs,
    statusCode: 200,
    statusText: '200 OK',
    healthy: true,
  };
}

/**
 * Computes Pomodoro focus progress percentage (0..100) for circular ring & top progress bar.
 */
export function computeFocusProgressPercent(
  remainingSeconds: number,
  totalSeconds = 25 * 60
): number {
  if (totalSeconds <= 0) return 0;
  const elapsed = Math.max(0, Math.min(totalSeconds, totalSeconds - remainingSeconds));
  return Math.round((elapsed / totalSeconds) * 1000) / 10;
}
