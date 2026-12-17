import {
  ActivityLog,
  BLUEPRINT_LIMITS,
  LaunchType,
  ProjectCategory,
  ProjectDraft,
  ProjectStatus,
  TerminalLine,
  TerminalSession,
  VibeProject,
} from '../types/project';

export interface ProjectValidationErrors {
  name?: string;
  description?: string;
  target?: string;
  workingDir?: string;
  args?: string;
  port?: string;
}

export interface ProjectStats {
  total: number;
  running: number;
  idle: number;
  error: number;
  starting: number;
  pinned: number;
}

export interface FilterCriteria {
  query: string;
  launchType: 'all' | LaunchType;
  status: 'all' | ProjectStatus;
  category: 'all' | ProjectCategory;
}

/**
 * Validates that a URL uses an allowed web scheme (http/https) to prevent javascript: injection.
 */
export function isSafeWebUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates a ProjectDraft strictly against firebase-blueprint.json boundaries and patterns.
 */
export function validateProjectInput(draft: ProjectDraft): ProjectValidationErrors {
  const errors: ProjectValidationErrors = {};

  const name = draft.name.trim();
  if (!name) {
    errors.name = 'Vui lòng nhập tên dự án.';
  } else if (name.length > BLUEPRINT_LIMITS.NAME_MAX) {
    errors.name = `Tên dự án tối đa ${BLUEPRINT_LIMITS.NAME_MAX} ký tự.`;
  }

  const description = draft.description.trim();
  if (description.length > BLUEPRINT_LIMITS.DESCRIPTION_MAX) {
    errors.description = `Mô tả tối đa ${BLUEPRINT_LIMITS.DESCRIPTION_MAX} ký tự.`;
  }

  const target = draft.target.trim();
  if (!target) {
    if (draft.launchType === 'terminal') {
      errors.target = 'Vui lòng nhập lệnh terminal (vd: npm run dev).';
    } else if (draft.launchType === 'link') {
      errors.target = 'Vui lòng nhập đường dẫn URL (https:// hoặc http://).';
    } else {
      errors.target = 'Vui lòng nhập đường dẫn tệp .exe (vd: C:\\Apps\\tool.exe).';
    }
  } else if (target.length > BLUEPRINT_LIMITS.TARGET_MAX) {
    errors.target = `Giá trị tối đa ${BLUEPRINT_LIMITS.TARGET_MAX} ký tự.`;
  } else if (draft.launchType === 'link' && !isSafeWebUrl(target)) {
    errors.target = 'URL không hợp lệ. Chỉ chấp nhận http:// hoặc https://.';
  }

  if (draft.workingDir.trim().length > BLUEPRINT_LIMITS.WORKING_DIR_MAX) {
    errors.workingDir = `Thư mục làm việc tối đa ${BLUEPRINT_LIMITS.WORKING_DIR_MAX} ký tự.`;
  }

  if (draft.args.trim().length > BLUEPRINT_LIMITS.ARGS_MAX) {
    errors.args = `Tham số tối đa ${BLUEPRINT_LIMITS.ARGS_MAX} ký tự.`;
  }

  const port = draft.port.trim();
  if (port && !BLUEPRINT_LIMITS.PORT_PATTERN.test(port)) {
    errors.port = 'Cổng phải là số từ 1 đến 65535.';
  } else if (port) {
    const portNum = Number(port);
    if (portNum < 1 || portNum > 65535) {
      errors.port = 'Cổng phải nằm trong khoảng 1–65535.';
    }
  }

  return errors;
}

export function sanitizeProjectDraft(draft: ProjectDraft): ProjectDraft {
  return {
    name: draft.name.trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX),
    description: draft.description.trim().slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX),
    launchType: draft.launchType,
    target: draft.target.trim().slice(0, BLUEPRINT_LIMITS.TARGET_MAX),
    workingDir: draft.workingDir.trim().slice(0, BLUEPRINT_LIMITS.WORKING_DIR_MAX),
    args: draft.args.trim().slice(0, BLUEPRINT_LIMITS.ARGS_MAX),
    port: draft.port.trim().slice(0, BLUEPRINT_LIMITS.PORT_MAX),
    category: draft.category,
    icon: draft.icon,
    status: draft.status,
    pinned: Boolean(draft.pinned),
  };
}

/**
 * Strips diacritics so Vietnamese quick-search works smoothly with or without accents.
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

/**
 * Scores a project against a search query (0 = no match, higher = better match).
 */
export function scoreProjectMatch(project: VibeProject, rawQuery: string): number {
  const q = normalizeText(rawQuery);
  if (!q) return 1;

  const name = normalizeText(project.name);
  const desc = normalizeText(project.description);
  const target = normalizeText(project.target);
  const cat = normalizeText(project.category);
  const type = normalizeText(project.launchType);
  const port = normalizeText(project.port);

  let score = 0;
  if (name === q) score += 120;
  else if (name.startsWith(q)) score += 90;
  else if (name.includes(q)) score += 65;

  if (target.includes(q)) score += 45;
  if (port && port.includes(q)) score += 40;
  if (type.includes(q)) score += 35;
  if (cat.includes(q)) score += 30;
  if (desc.includes(q)) score += 20;

  // Multi-word token matching
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const haystack = `${name} ${desc} ${target} ${cat} ${type} ${port}`;
    const allMatch = tokens.every((t) => haystack.includes(t));
    if (allMatch) score += 50;
  }

  return score;
}

/**
 * Filters and ranks projects: pinned first, then running, then relevance/alphabetical.
 */
export function filterAndSortProjects(
  projects: VibeProject[],
  criteria: FilterCriteria
): VibeProject[] {
  const hasQuery = criteria.query.trim().length > 0;

  const matched = projects
    .filter((p) => {
      if (criteria.launchType !== 'all' && p.launchType !== criteria.launchType) return false;
      if (criteria.status !== 'all' && p.status !== criteria.status) return false;
      if (criteria.category !== 'all' && p.category !== criteria.category) return false;
      if (hasQuery && scoreProjectMatch(p, criteria.query) === 0) return false;
      return true;
    })
    .map((p) => ({
      project: p,
      score: hasQuery ? scoreProjectMatch(p, criteria.query) : 0,
    }));

  matched.sort((a, b) => {
    if (hasQuery && b.score !== a.score) return b.score - a.score;
    if (a.project.pinned !== b.project.pinned) return a.project.pinned ? -1 : 1;
    const statusOrder: Record<ProjectStatus, number> = {
      running: 0,
      starting: 1,
      error: 2,
      idle: 3,
    };
    if (statusOrder[a.project.status] !== statusOrder[b.project.status]) {
      return statusOrder[a.project.status] - statusOrder[b.project.status];
    }
    return a.project.name.localeCompare(b.project.name, 'vi');
  });

  return matched.map((m) => m.project);
}

export function computeProjectStats(projects: VibeProject[]): ProjectStats {
  return projects.reduce<ProjectStats>(
    (acc, p) => {
      acc.total += 1;
      acc[p.status] += 1;
      if (p.pinned) acc.pinned += 1;
      return acc;
    },
    { total: 0, running: 0, idle: 0, error: 0, starting: 0, pinned: 0 }
  );
}

/**
 * Selects ordered projects for the floating Dock: pinned first, then running, then remaining up to maxCount.
 */
export function selectDockProjects(projects: VibeProject[], maxCount = 10): VibeProject[] {
  const ordered = filterAndSortProjects(projects, {
    query: '',
    launchType: 'all',
    status: 'all',
    category: 'all',
  });
  return ordered.slice(0, Math.max(1, maxCount));
}

export interface DockTransform {
  scale: number;
  translateY: number;
}

/**
 * Computes macOS-style proximity wave magnification using compositor-only transform values.
 */
export function computeDockMagnification(
  index: number,
  hoveredIndex: number | null
): DockTransform {
  if (hoveredIndex === null) {
    return { scale: 1, translateY: 0 };
  }
  const distance = Math.abs(index - hoveredIndex);
  if (distance === 0) {
    return { scale: 1.22, translateY: -9 };
  }
  if (distance === 1) {
    return { scale: 1.09, translateY: -3 };
  }
  return { scale: 1, translateY: 0 };
}

/**
 * Mirrors the Tauri Rust floating dock window width formula.
 */
export function computeDockWindowWidth(itemCount: number, screenWidth: number): number {
  const clampedItems = Math.max(1, Math.min(12, Math.floor(itemCount)));
  const raw = clampedItems * 60 + 210;
  const maxAllowed = Math.max(360, screenWidth - 48);
  return Math.max(360, Math.min(raw, maxAllowed));
}

/**
 * Builds a copy-ready command string for local OS terminals (PowerShell / Bash).
 */
export function buildCopyableCommand(project: VibeProject): string {
  if (project.launchType === 'link') {
    return project.target;
  }
  if (project.launchType === 'exe') {
    const escapedPath = project.target.replace(/"/g, '\\"');
    return project.args.trim()
      ? `Start-Process -FilePath "${escapedPath}" -ArgumentList "${project.args.trim()}"`
      : `Start-Process -FilePath "${escapedPath}"`;
  }
  if (project.workingDir.trim()) {
    return `cd "${project.workingDir.trim()}" && ${project.target}`;
  }
  return project.target;
}

/**
 * Generates a downloadable launcher script (.bat for Windows or .sh for macOS/Linux).
 */
export function generateLauncherScript(
  project: VibeProject,
  platform: 'windows' | 'unix'
): { filename: string; content: string } {
  const safeSlug =
    normalizeText(project.name)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'vibe-app';

  if (platform === 'windows') {
    const lines = ['@echo off', 'chcp 65001 >nul', `title ${project.name}`];
    if (project.launchType === 'exe') {
      const argPart = project.args.trim() ? ` ${project.args.trim()}` : '';
      lines.push(`echo Dang khoi chay ${project.name}...`);
      lines.push(`start "" "${project.target}"${argPart}`);
    } else if (project.launchType === 'link') {
      lines.push(`start "" "${project.target}"`);
    } else {
      if (project.workingDir.trim()) {
        lines.push(`cd /d "${project.workingDir.trim()}"`);
      }
      lines.push(`echo Dang chay: ${project.target}`);
      lines.push(project.target);
      lines.push('pause');
    }
    return {
      filename: `launch-${safeSlug}.bat`,
      content: lines.join('\r\n') + '\r\n',
    };
  }

  const lines = ['#!/usr/bin/env bash', 'set -euo pipefail', `echo "Starting ${project.name}..."`];
  if (project.launchType === 'link') {
    lines.push(`open "${project.target}" 2>/dev/null || xdg-open "${project.target}"`);
  } else if (project.launchType === 'exe') {
    const argPart = project.args.trim() ? ` ${project.args.trim()}` : '';
    lines.push(`"${project.target}"${argPart}`);
  } else {
    if (project.workingDir.trim()) {
      lines.push(`cd "${project.workingDir.trim()}"`);
    }
    lines.push(project.target);
  }
  return {
    filename: `launch-${safeSlug}.sh`,
    content: lines.join('\n') + '\n',
  };
}

export function formatClockTime(isoOrDate: string | Date = new Date()): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return date.toLocaleTimeString('vi-VN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function createTerminalBootLines(project: VibeProject, pid: number): TerminalLine[] {
  const now = formatClockTime();
  const dir = project.workingDir.trim() || '~/vibe-projects';
  const lines: TerminalLine[] = [
    {
      id: `${pid}-1`,
      timestamp: now,
      kind: 'command',
      text: `${dir} $ ${project.target}`,
    },
    {
      id: `${pid}-2`,
      timestamp: now,
      kind: 'info',
      text: `[VibeDock] Khởi tạo tiến trình PID ${pid} cho "${project.name}"...`,
    },
  ];

  if (project.port) {
    lines.push({
      id: `${pid}-3`,
      timestamp: now,
      kind: 'success',
      text: `Sẵn sàng tại http://localhost:${project.port} (trạng thái: Đang chạy)`,
    });
  } else {
    lines.push({
      id: `${pid}-3`,
      timestamp: now,
      kind: 'success',
      text: `Tiến trình đang hoạt động ổn định. Gõ "help" để xem lệnh điều khiển.`,
    });
  }

  return lines;
}

export interface TerminalCommandResult {
  newLines: TerminalLine[];
  clear?: boolean;
  nextStatus?: ProjectStatus;
}

export function executeTerminalCommand(
  session: TerminalSession,
  rawInput: string
): TerminalCommandResult {
  const cmd = rawInput.trim();
  const now = formatClockTime();
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (!cmd) return { newLines: [] };

  const commandEcho: TerminalLine = {
    id: `${uid}-cmd`,
    timestamp: now,
    kind: 'command',
    text: `${session.workingDir || '~/vibe-projects'} $ ${cmd}`,
  };

  const lower = cmd.toLowerCase();

  if (lower === 'clear' || lower === 'cls') {
    return { clear: true, newLines: [] };
  }

  if (lower === 'help') {
    return {
      newLines: [
        commandEcho,
        {
          id: `${uid}-out`,
          timestamp: now,
          kind: 'info',
          text: 'Lệnh hỗ trợ: status · restart · stop · pwd · clear · echo <text>',
        },
      ],
    };
  }

  if (lower === 'status') {
    const portInfo = session.port ? ` | Port :${session.port}` : '';
    return {
      newLines: [
        commandEcho,
        {
          id: `${uid}-out`,
          timestamp: now,
          kind: 'output',
          text: `App: ${session.projectName} | PID: ${session.pid} | Trạng thái: ${session.status}${portInfo}`,
        },
      ],
    };
  }

  if (lower === 'pwd') {
    return {
      newLines: [
        commandEcho,
        {
          id: `${uid}-out`,
          timestamp: now,
          kind: 'output',
          text: session.workingDir || '~/vibe-projects',
        },
      ],
    };
  }

  if (lower === 'stop' || lower === 'exit') {
    return {
      nextStatus: 'idle',
      newLines: [
        commandEcho,
        {
          id: `${uid}-out`,
          timestamp: now,
          kind: 'info',
          text: `Đã gửi SIGINT tới PID ${session.pid}. Tiến trình đã dừng.`,
        },
      ],
    };
  }

  if (lower === 'restart') {
    return {
      nextStatus: 'running',
      newLines: [
        commandEcho,
        {
          id: `${uid}-out`,
          timestamp: now,
          kind: 'success',
          text: `Đã khởi động lại "${session.command}" thành công.`,
        },
      ],
    };
  }

  if (lower.startsWith('echo ')) {
    return {
      newLines: [
        commandEcho,
        {
          id: `${uid}-out`,
          timestamp: now,
          kind: 'output',
          text: cmd.slice(5),
        },
      ],
    };
  }

  return {
    newLines: [
      commandEcho,
      {
        id: `${uid}-out`,
        timestamp: now,
        kind: 'output',
        text: `Đã ghi nhận lệnh "${cmd}". Gõ "help" để xem các lệnh điều khiển tích hợp.`,
      },
    ],
  };
}

export const SEED_PROJECTS: VibeProject[] = [
  {
    id: 'proj-pulsenote',
    name: 'PulseNote Studio',
    description: 'Trình ghi chú Markdown cục bộ tích hợp tìm kiếm tức thời và đồng bộ git.',
    launchType: 'terminal',
    target: 'npm run dev',
    workingDir: '~/vibe-code/pulsenote-studio',
    args: '',
    port: '5173',
    category: 'Web App',
    icon: 'terminal',
    status: 'running',
    pinned: true,
    launchCount: 42,
    lastLaunchedAt: '2026-12-16T18:10:00.000Z',
  },
  {
    id: 'proj-pixelforge',
    name: 'PixelForge AI',
    description: 'Công cụ nén, cắt và tạo sprite sheet tự động cho game 2D trực tiếp trên trình duyệt.',
    launchType: 'link',
    target: 'https://pixelforge.local.dev',
    workingDir: '',
    args: '',
    port: '3001',
    category: 'AI Tool',
    icon: 'globe',
    status: 'running',
    pinned: true,
    launchCount: 28,
    lastLaunchedAt: '2026-12-16T17:45:00.000Z',
  },
  {
    id: 'proj-promptvault',
    name: 'PromptVault Desktop',
    description: 'Ứng dụng desktop gọn nhẹ lưu trữ thư viện system prompt và phím tắt chèn nhanh.',
    launchType: 'exe',
    target: 'C:\\VibeApps\\PromptVault\\PromptVault.exe',
    workingDir: '',
    args: '--tray --theme=dark',
    port: '',
    category: 'Desktop',
    icon: 'cpu',
    status: 'idle',
    pinned: true,
    launchCount: 19,
    lastLaunchedAt: '2026-12-15T21:30:00.000Z',
  },
  {
    id: 'proj-vibeapi',
    name: 'VibeAPI Gateway',
    description: 'Proxy cục bộ định tuyến request, ghi log JSON và giới hạn tần suất cho các dự án test.',
    launchType: 'terminal',
    target: 'pnpm start:watch',
    workingDir: '~/vibe-code/vibe-api-gateway',
    args: '',
    port: '8080',
    category: 'API',
    icon: 'zap',
    status: 'running',
    pinned: false,
    launchCount: 64,
    lastLaunchedAt: '2026-12-16T16:05:00.000Z',
  },
  {
    id: 'proj-localclip',
    name: 'LocalClip Transcriber',
    description: 'Tiện ích chuyển đổi ghi âm và video màn hình thành văn bản ngoại tuyến bằng Whisper.',
    launchType: 'exe',
    target: 'C:\\VibeApps\\LocalClip\\LocalClip.exe',
    workingDir: '',
    args: '--model=small --lang=vi',
    port: '',
    category: 'AI Tool',
    icon: 'box',
    status: 'idle',
    pinned: false,
    launchCount: 11,
    lastLaunchedAt: '2026-12-14T14:20:00.000Z',
  },
  {
    id: 'proj-schemamap',
    name: 'SchemaMap Live',
    description: 'Trình trực quan hóa sơ đồ cơ sở dữ liệu và xuất migration SQL chỉ với một cú nhấp.',
    launchType: 'link',
    target: 'http://localhost:4173',
    workingDir: '',
    args: '',
    port: '4173',
    category: 'Web App',
    icon: 'layers',
    status: 'error',
    pinned: false,
    launchCount: 15,
    lastLaunchedAt: '2026-12-16T11:15:00.000Z',
  },
];

export const SEED_LOGS: ActivityLog[] = [
  {
    id: 'log-1',
    projectId: 'proj-pulsenote',
    projectName: 'PulseNote Studio',
    launchType: 'terminal',
    action: 'start',
    detail: 'Khởi chạy terminal: npm run dev (cổng :5173)',
    createdAt: '2026-12-16T18:10:00.000Z',
  },
  {
    id: 'log-2',
    projectId: 'proj-pixelforge',
    projectName: 'PixelForge AI',
    launchType: 'link',
    action: 'open',
    detail: 'Mở liên kết https://pixelforge.local.dev',
    createdAt: '2026-12-16T17:45:00.000Z',
  },
  {
    id: 'log-3',
    projectId: 'proj-vibeapi',
    projectName: 'VibeAPI Gateway',
    launchType: 'terminal',
    action: 'start',
    detail: 'Khởi chạy terminal: pnpm start:watch (cổng :8080)',
    createdAt: '2026-12-16T16:05:00.000Z',
  },
  {
    id: 'log-4',
    projectId: 'proj-schemamap',
    projectName: 'SchemaMap Live',
    launchType: 'link',
    action: 'error',
    detail: 'Cổng :4173 không phản hồi — đánh dấu trạng thái Lỗi',
    createdAt: '2026-12-16T11:15:00.000Z',
  },
];
