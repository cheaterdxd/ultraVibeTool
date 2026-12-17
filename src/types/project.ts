export type LaunchType = 'terminal' | 'link' | 'exe';

export type ProjectStatus = 'running' | 'idle' | 'error' | 'starting';

export type ProjectCategory = 'Web App' | 'AI Tool' | 'Desktop' | 'CLI / Script' | 'API';

export type ProjectIcon =
  | 'terminal'
  | 'globe'
  | 'cpu'
  | 'code'
  | 'layers'
  | 'zap'
  | 'folder'
  | 'box';

export type LogAction = 'start' | 'stop' | 'open' | 'copy' | 'script' | 'error';

export type ActiveTab = 'apps' | 'webview' | 'terminal' | 'logs';

export type ViewMode = 'grid' | 'list';

export type ShellProfile = 'cmd' | 'powershell' | 'wsl';

export type AgentPresetId = 'codex' | 'claude' | 'agy' | 'ssh-claude' | 'shell';

export interface SystemMetrics {
  cpuPercent: number;
  memoryUsedGb: number;
  memoryTotalGb: number;
  memoryPercent: number;
  diskUsedPercent: number;
  cpuCores: number;
  uptimeSeconds: number;
  source: 'native' | 'browser';
}

export interface WebViewTab {
  projectId: string;
  title: string;
  url: string;
  port: string;
  reloadKey: number;
}

export interface VibeProject {
  id: string;
  ownerId?: string;
  name: string;
  description: string;
  launchType: LaunchType;
  target: string;
  workingDir: string;
  args: string;
  port: string;
  category: ProjectCategory;
  icon: ProjectIcon;
  status: ProjectStatus;
  pinned: boolean;
  launchCount: number;
  lastLaunchedAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectDraft {
  name: string;
  description: string;
  launchType: LaunchType;
  target: string;
  workingDir: string;
  args: string;
  port: string;
  category: ProjectCategory;
  icon: ProjectIcon;
  status: ProjectStatus;
  pinned: boolean;
}

export interface ActivityLog {
  id: string;
  ownerId?: string;
  projectId: string;
  projectName: string;
  launchType: LaunchType;
  action: LogAction;
  detail: string;
  createdAt: string;
}

export interface TerminalLine {
  id: string;
  timestamp: string;
  kind: 'info' | 'command' | 'success' | 'error' | 'output';
  text: string;
}

export interface TerminalSession {
  projectId: string;
  projectName: string;
  command: string;
  workingDir: string;
  port: string;
  pid: number;
  startedAt: string;
  status: ProjectStatus;
  lines: TerminalLine[];
}

export const BLUEPRINT_LIMITS = {
  NAME_MAX: 80,
  DESCRIPTION_MAX: 240,
  TARGET_MAX: 500,
  WORKING_DIR_MAX: 300,
  ARGS_MAX: 300,
  PORT_MAX: 5,
  PORT_PATTERN: /^$|^[0-9]{1,5}$/,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DETAIL_MAX: 300,
} as const;

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Web App',
  'AI Tool',
  'Desktop',
  'CLI / Script',
  'API',
];

export const PROJECT_ICONS: ProjectIcon[] = [
  'terminal',
  'globe',
  'cpu',
  'code',
  'layers',
  'zap',
  'folder',
  'box',
];
