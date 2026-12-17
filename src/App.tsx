import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FolderPlus, Plus, RotateCcw } from 'lucide-react';
import {
  ActiveTab,
  AgentPresetId,
  LaunchType,
  ProjectDraft,
  ProjectStatus,
  ShellProfile,
  TerminalSession,
  VibeProject,
  ViewMode,
  WebViewTab,
} from './types/project';
import {
  buildCopyableCommand,
  computeProjectStats,
  createTerminalBootLines,
  filterAndSortProjects,
  formatClockTime,
  generateLauncherScript,
  isSafeWebUrl,
} from './utils/launcher';
import { buildAgentPreset, trimTerminalTextBuffer } from './utils/ptySession';
import {
  assignMissionBentoLayout,
  computeFocusProgressPercent,
  partitionProjectsIntoTiers,
} from './utils/bentoMetrics';
import { useProjectsStore } from './hooks/useProjectsStore';
import { useSystemMonitor } from './hooks/useSystemMonitor';
import { AppHeader } from './components/AppHeader';
import { WorkspaceStatusBar } from './components/WorkspaceStatusBar';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { ProjectCard, StandbyProjectStrip } from './components/ProjectCard';
import { FocusSystemWidget } from './components/FocusSystemWidget';
import { QuickSearchPalette } from './components/QuickSearchPalette';
import { TerminalWorkspace } from './components/TerminalWorkspace';
import { InAppWebView } from './components/InAppWebView';
import { ExeLauncherModal } from './components/ExeLauncherModal';
import { ProjectFormModal } from './components/ProjectFormModal';
import { ActivityLogView } from './components/ActivityLogView';
import { FloatingDock } from './components/FloatingDock';
import {
  closeNativePtySession,
  isTauriDesktop,
  launchNativeExe,
  listenNativePtyExit,
  listenNativePtyOutput,
  openInAppNativeWindow,
  spawnNativePtySession,
  syncNativeDockWindow,
} from './utils/tauriBridge';

const THEME_STORAGE_KEY = 'vibedock.theme.v1';
const DOCK_MODE_STORAGE_KEY = 'vibedock.dockMode.v1';
const SHELL_STORAGE_KEY = 'vibedock.shell.v1';

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage read error
  }
  return 'dark';
}

function triggerFileDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function App() {
  const store = useProjectsStore();

  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DOCK_MODE_STORAGE_KEY) === 'collapsed';
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('apps');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [launchFilter, setLaunchFilter] = useState<'all' | LaunchType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<VibeProject | null>(null);
  const [exeProjectId, setExeProjectId] = useState<string | null>(null);

  const [terminalSessions, setTerminalSessions] = useState<TerminalSession[]>([]);
  const [activeTerminalId, setActiveTerminalId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [shellProfile, setShellProfile] = useState<ShellProfile>(() => {
    try {
      const saved = window.localStorage.getItem(SHELL_STORAGE_KEY);
      if (saved === 'cmd' || saved === 'powershell' || saved === 'wsl') return saved;
    } catch {
      // Ignore storage error
    }
    // Default to cmd.exe (~3 MB) for minimal RAM footprint on Windows
    return 'cmd';
  });

  const [webViewTabs, setWebViewTabs] = useState<WebViewTab[]>([]);
  const [activeWebViewId, setActiveWebViewId] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Bounded 64KB ring-buffers & live Tauri ConPTY event subscribers per session
  const ptyBuffersRef = useRef<Map<string, string>>(new Map());
  const ptySubscribersRef = useRef<Map<string, Set<(chunk: string) => void>>>(new Map());

  const appendSessionBuffer = useCallback((sessionId: string, chunk: string) => {
    const prev = ptyBuffersRef.current.get(sessionId) ?? '';
    ptyBuffersRef.current.set(sessionId, trimTerminalTextBuffer(prev, chunk));
  }, []);

  const getSessionBuffer = useCallback((sessionId: string) => {
    return ptyBuffersRef.current.get(sessionId);
  }, []);

  const subscribePtyStream = useCallback(
    (sessionId: string, listener: (chunk: string) => void) => {
      let set = ptySubscribersRef.current.get(sessionId);
      if (!set) {
        set = new Set();
        ptySubscribersRef.current.set(sessionId, set);
      }
      set.add(listener);
      return () => {
        set?.delete(listener);
        if (set && set.size === 0) {
          ptySubscribersRef.current.delete(sessionId);
        }
      };
    },
    []
  );

  // Listen to real Windows ConPTY stdout/stderr & exit events from Tauri v2 backend
  useEffect(() => {
    if (!isTauriDesktop()) return;
    let active = true;
    let unlistenOut: (() => void) | null = null;
    let unlistenExit: (() => void) | null = null;

    void listenNativePtyOutput(({ sessionId, data }) => {
      if (!active) return;
      appendSessionBuffer(sessionId, data);
      const listeners = ptySubscribersRef.current.get(sessionId);
      listeners?.forEach((fn) => fn(data));
    }).then((fn) => {
      if (active) unlistenOut = fn;
      else fn?.();
    });

    void listenNativePtyExit(({ sessionId }) => {
      if (!active) return;
      const exitMsg = '\r\n\x1b[90m[VibeDock ConPTY] Phiên tiến trình đã kết thúc.\x1b[0m\r\n';
      appendSessionBuffer(sessionId, exitMsg);
      ptySubscribersRef.current.get(sessionId)?.forEach((fn) => fn(exitMsg));
      setTerminalSessions((prev) =>
        prev.map((s) => (s.projectId === sessionId ? { ...s, status: 'idle' } : s))
      );
    }).then((fn) => {
      if (active) unlistenExit = fn;
      else fn?.();
    });

    return () => {
      active = false;
      unlistenOut?.();
      unlistenExit?.();
    };
  }, [appendSessionBuffer]);

  // Persist Windows / WSL Shell preference
  useEffect(() => {
    try {
      window.localStorage.setItem(SHELL_STORAGE_KEY, shellProfile);
    } catch {
      // Ignore storage error
    }
  }, [shellProfile]);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  // Sync Extend / Collapse Dock mode to localStorage and Tauri native window geometry
  useEffect(() => {
    try {
      window.localStorage.setItem(
        DOCK_MODE_STORAGE_KEY,
        dockCollapsed ? 'collapsed' : 'extended'
      );
    } catch {
      // Ignore storage error
    }
    if (isTauriDesktop()) {
      document.documentElement.style.background = dockCollapsed ? 'transparent' : '';
      document.body.style.background = dockCollapsed ? 'transparent' : '';
      void syncNativeDockWindow(dockCollapsed, Math.min(store.projects.length || 1, 10));
    }
  }, [dockCollapsed, store.projects.length]);

  // Pre-populate terminal sessions for already-running terminal projects on first load
  useEffect(() => {
    setTerminalSessions((prev) => {
      if (prev.length > 0) return prev;
      const runningTerminals = store.projects.filter(
        (p) => p.launchType === 'terminal' && p.status === 'running'
      );
      if (runningTerminals.length === 0) return prev;
      return runningTerminals.map((p, index) => {
        const pid = 4120 + index * 37;
        return {
          projectId: p.id,
          projectName: p.name,
          command: p.target,
          workingDir: p.workingDir,
          port: p.port,
          pid,
          startedAt: p.lastLaunchedAt || new Date().toISOString(),
          status: p.status,
          lines: createTerminalBootLines(p, pid),
        };
      });
    });
  }, [store.projects]);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  // Global keyboard shortcuts: Ctrl+K / Cmd+K, Alt+D (Extend/Collapse Dock), or '/'
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDockCollapsed((prev) => !prev);
        return;
      }
      if (
        e.key === '/' &&
        !paletteOpen &&
        !formOpen &&
        !exeProjectId &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen, formOpen, exeProjectId]);

  const stats = useMemo(() => computeProjectStats(store.projects), [store.projects]);
  const monitor = useSystemMonitor(stats.running, dockCollapsed);

  const runningProjects = useMemo(
    () => store.projects.filter((p) => p.status === 'running'),
    [store.projects]
  );

  const linkProjects = useMemo(
    () => store.projects.filter((p) => p.launchType === 'link'),
    [store.projects]
  );

  const visibleProjects = useMemo(
    () =>
      filterAndSortProjects(store.projects, {
        query: '',
        launchType: launchFilter,
        status: statusFilter,
        category: 'all',
      }),
    [store.projects, launchFilter, statusFilter]
  );

  const bentoTiers = useMemo(
    () => partitionProjectsIntoTiers(visibleProjects),
    [visibleProjects]
  );

  const missionLayout = useMemo(
    () => assignMissionBentoLayout(bentoTiers.active),
    [bentoTiers.active]
  );

  const sessionLinesByProject = useMemo(() => {
    const map = new Map<string, TerminalSession['lines']>();
    for (const s of terminalSessions) {
      map.set(s.projectId, s.lines);
    }
    return map;
  }, [terminalSessions]);

  const liveTick = monitor.sampleTick;
  const focusProgressPercent = computeFocusProgressPercent(monitor.focusSeconds);
  const showFocusProgressBar = monitor.focusActive || monitor.focusSeconds < 25 * 60;

  const handleEditProject = useCallback((project: VibeProject) => {
    setEditingProject(project);
    setFormOpen(true);
  }, []);

  const activeExeProject = useMemo(
    () => store.projects.find((p) => p.id === exeProjectId) ?? null,
    [store.projects, exeProjectId]
  );

  const openOrStartTerminal = useCallback(
    async (project: VibeProject, openDrawerOnLaunch = true) => {
      ptyBuffersRef.current.delete(project.id);
      const nativeRes = await spawnNativePtySession({
        sessionId: project.id,
        command: project.target,
        workingDir: project.workingDir,
        shell: shellProfile,
        cols: 110,
        rows: 26,
      });
      const pid = nativeRes.pid ?? 4200 + Math.floor(Math.random() * 4800);
      const bootLines = createTerminalBootLines(project, pid);

      setTerminalSessions((prev) => {
        const exists = prev.find((s) => s.projectId === project.id);
        if (exists) {
          return prev.map((s) =>
            s.projectId === project.id
              ? {
                  ...s,
                  projectName: project.name,
                  command: project.target,
                  workingDir: project.workingDir,
                  port: project.port,
                  pid,
                  status: 'running',
                  lines: [...s.lines, ...bootLines].slice(-80),
                }
              : s
          );
        }
        return [
          {
            projectId: project.id,
            projectName: project.name,
            command: project.target,
            workingDir: project.workingDir,
            port: project.port,
            pid,
            startedAt: new Date().toISOString(),
            status: 'running',
            lines: bootLines,
          },
          ...prev,
        ];
      });

      setActiveTerminalId(project.id);
      if (openDrawerOnLaunch && (activeTab === 'apps' || dockCollapsed)) {
        setDrawerOpen(true);
      }

      await store.updateProjectRuntime(project, 'running', true);
      const shellLabel =
        shellProfile === 'powershell' ? 'PowerShell' : shellProfile === 'cmd' ? 'CMD' : 'WSL';
      await store.recordLog({
        projectId: project.id,
        projectName: project.name,
        launchType: 'terminal',
        action: 'start',
        detail: nativeRes.launched
          ? `ConPTY ${shellLabel} (PID ${pid}): ${project.target}`
          : `Khởi chạy ${shellLabel} PTY: ${project.target}${project.port ? ` (:${project.port})` : ''}`,
      });
      showNotice(
        nativeRes.launched
          ? `Đã mở ConPTY ${shellLabel} cho ${project.name}`
          : `Đã mở ${project.name} trong Terminal (${shellLabel})`
      );
    },
    [activeTab, dockCollapsed, shellProfile, store, showNotice]
  );

  const handleSpawnAgentSession = useCallback(
    async (preset: AgentPresetId, sshTarget?: string) => {
      const cfg = buildAgentPreset(preset, sshTarget);
      const sessionId = `agent-${preset}-${Date.now()}`;
      const nativeRes = await spawnNativePtySession({
        sessionId,
        command: cfg.command,
        workingDir: cfg.workingDir,
        shell: shellProfile,
        cols: 110,
        rows: 26,
      });
      const pid = nativeRes.pid ?? 5200 + Math.floor(Math.random() * 4000);

      setTerminalSessions((prev) => [
        {
          projectId: sessionId,
          projectName: cfg.title,
          command: cfg.command,
          workingDir: cfg.workingDir,
          port: '',
          pid,
          startedAt: new Date().toISOString(),
          status: 'running',
          lines: [],
        },
        ...prev,
      ]);
      setActiveTerminalId(sessionId);
      setActiveTab('terminal');
      showNotice(`Đã mở phiên ${cfg.title} (${shellProfile.toUpperCase()} ConPTY)`);
    },
    [shellProfile, showNotice]
  );

  const handleCloseTerminalSession = useCallback(
    async (sessionId: string) => {
      await closeNativePtySession(sessionId);
      ptyBuffersRef.current.delete(sessionId);
      setTerminalSessions((prev) => {
        const next = prev.filter((s) => s.projectId !== sessionId);
        setActiveTerminalId((curr) =>
          curr === sessionId ? (next[0]?.projectId ?? null) : curr
        );
        return next;
      });
      const proj = store.projects.find((p) => p.id === sessionId);
      if (proj && proj.status === 'running') {
        await store.updateProjectRuntime(proj, 'idle', false);
      }
    },
    [store]
  );

  const openProjectInWebView = useCallback(
    async (project: VibeProject) => {
      const safeUrl = isSafeWebUrl(project.target) ? project.target : '';
      if (!safeUrl) {
        showNotice(`URL không hợp lệ cho ${project.name}`);
        return;
      }

      // In compiled Tauri v2 desktop app, open a dedicated lightweight native WebView2 window (no Chrome)
      if (isTauriDesktop()) {
        const openedNative = await openInAppNativeWindow(project.id, project.name, safeUrl);
        if (openedNative) {
          await store.updateProjectRuntime(project, 'running', true);
          await store.recordLog({
            projectId: project.id,
            projectName: project.name,
            launchType: 'link',
            action: 'open',
            detail: `Mở cửa sổ WebView2 gọn nhẹ: ${safeUrl}`,
          });
          showNotice(`Đã mở ${project.name} bằng WebView gọn nhẹ`);
          return;
        }
      }

      // Web / Embedded Workspace WebView tab
      setWebViewTabs((prev) => {
        const exists = prev.some((t) => t.projectId === project.id);
        if (exists) {
          return prev.map((t) =>
            t.projectId === project.id
              ? { ...t, title: project.name, url: safeUrl, port: project.port }
              : t
          );
        }
        return [
          {
            projectId: project.id,
            title: project.name,
            url: safeUrl,
            port: project.port,
            reloadKey: 1,
          },
          ...prev,
        ];
      });
      setActiveWebViewId(project.id);
      setDockCollapsed(false);
      setActiveTab('webview');

      await store.updateProjectRuntime(project, 'running', true);
      await store.recordLog({
        projectId: project.id,
        projectName: project.name,
        launchType: 'link',
        action: 'open',
        detail: `Mở trong WebView tích hợp: ${safeUrl}`,
      });
      showNotice(`Đã mở ${project.name} trong WebView`);
    },
    [store, showNotice]
  );

  const handleOpenAdHocUrl = useCallback(
    (url: string) => {
      if (!isSafeWebUrl(url)) return;
      const tabId = `custom-${Date.now()}`;
      let title = url;
      let port = '';
      try {
        const parsed = new URL(url);
        title = parsed.host || url;
        port = parsed.port || '';
      } catch {
        // Keep raw url
      }
      if (isTauriDesktop()) {
        void openInAppNativeWindow(tabId, title, url);
        showNotice(`Đã mở ${title} bằng WebView gọn nhẹ`);
        return;
      }
      setWebViewTabs((prev) => [
        { projectId: tabId, title, url, port, reloadKey: 1 },
        ...prev,
      ]);
      setActiveWebViewId(tabId);
      setActiveTab('webview');
      showNotice(`Đã mở ${title} trong WebView`);
    },
    [showNotice]
  );

  const handleCloseWebViewTab = useCallback((projectId: string) => {
    setWebViewTabs((prev) => {
      const next = prev.filter((t) => t.projectId !== projectId);
      setActiveWebViewId((curr) =>
        curr === projectId ? (next[0]?.projectId ?? null) : curr
      );
      return next;
    });
  }, []);

  const handleReloadWebViewTab = useCallback((projectId: string) => {
    setWebViewTabs((prev) =>
      prev.map((t) =>
        t.projectId === projectId ? { ...t, reloadKey: t.reloadKey + 1 } : t
      )
    );
  }, []);

  const handleLaunchProject = useCallback(
    async (project: VibeProject) => {
      if (project.launchType === 'terminal') {
        await openOrStartTerminal(project);
        return;
      }

      if (project.launchType === 'link') {
        await openProjectInWebView(project);
        return;
      }

      // Inside Tauri Desktop, launch the real .exe natively first
      if (isTauriDesktop()) {
        const nativeRes = await launchNativeExe(project.target, project.args);
        if (nativeRes.launched) {
          await store.updateProjectRuntime(project, 'running', true);
          await store.recordLog({
            projectId: project.id,
            projectName: project.name,
            launchType: 'exe',
            action: 'start',
            detail: `Chạy tệp EXE (PID ${nativeRes.pid ?? 'native'}): ${project.target}`,
          });
          showNotice(`Đã khởi chạy ${project.name}`);
          return;
        }
        if (nativeRes.error) {
          showNotice(nativeRes.error);
        }
      }

      // Web Preview fallback: open dedicated local EXE launcher modal
      setExeProjectId(project.id);
    },
    [openOrStartTerminal, openProjectInWebView, store, showNotice]
  );

  const handleStopProject = useCallback(
    async (project: VibeProject) => {
      if (project.launchType === 'terminal') {
        await closeNativePtySession(project.id);
      }
      await store.updateProjectRuntime(project, 'idle', false);
      setTerminalSessions((prev) =>
        prev.map((s) =>
          s.projectId === project.id
            ? {
                ...s,
                status: 'idle',
                lines: [
                  ...s.lines,
                  {
                    id: `stop-${Date.now()}`,
                    timestamp: formatClockTime(),
                    kind: 'info',
                    text: `[VibeDock] Đã dừng tiến trình PID ${s.pid}.`,
                  },
                ],
              }
            : s
        )
      );
      await store.recordLog({
        projectId: project.id,
        projectName: project.name,
        launchType: project.launchType,
        action: 'stop',
        detail: `Đã dừng tiến trình ${project.name}`,
      });
      showNotice(`Đã dừng ${project.name}`);
    },
    [store, showNotice]
  );

  const handleOpenConsole = useCallback(
    (project: VibeProject) => {
      setTerminalSessions((prev) => {
        if (prev.some((s) => s.projectId === project.id)) return prev;
        const pid = 4500 + Math.floor(Math.random() * 2000);
        return [
          {
            projectId: project.id,
            projectName: project.name,
            command: project.target,
            workingDir: project.workingDir,
            port: project.port,
            pid,
            startedAt: project.lastLaunchedAt || new Date().toISOString(),
            status: project.status,
            lines: createTerminalBootLines(project, pid),
          },
          ...prev,
        ];
      });
      setActiveTerminalId(project.id);
      setDrawerOpen(true);
    },
    []
  );

  const handleCopyCommand = useCallback(
    async (project: VibeProject) => {
      const cmd = buildCopyableCommand(project);
      try {
        await navigator.clipboard.writeText(cmd);
      } catch {
        // Fallback when clipboard permission is unavailable in headless mode
      }
      setCopiedId(project.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === project.id ? null : curr)), 1800);
      await store.recordLog({
        projectId: project.id,
        projectName: project.name,
        launchType: project.launchType,
        action: 'copy',
        detail: `Sao chép: ${cmd}`,
      });
      showNotice(`Đã sao chép lệnh của ${project.name}`);
    },
    [store, showNotice]
  );

  const handleDownloadScript = useCallback(
    async (project: VibeProject, platform: 'windows' | 'unix') => {
      const { filename, content } = generateLauncherScript(project, platform);
      triggerFileDownload(filename, content);
      await store.recordLog({
        projectId: project.id,
        projectName: project.name,
        launchType: project.launchType,
        action: 'script',
        detail: `Tải tập lệnh khởi chạy ${filename}`,
      });
      showNotice(`Đã tải ${filename}`);
    },
    [store, showNotice]
  );

  const handleRestartSessionById = useCallback(
    async (sessionId: string) => {
      const proj = store.projects.find((p) => p.id === sessionId);
      if (proj) {
        await openOrStartTerminal(proj);
        return;
      }
      const existing = terminalSessions.find((s) => s.projectId === sessionId);
      if (!existing) return;
      ptyBuffersRef.current.delete(sessionId);
      const nativeRes = await spawnNativePtySession({
        sessionId,
        command: existing.command,
        workingDir: existing.workingDir,
        shell: shellProfile,
        cols: 110,
        rows: 26,
      });
      const nextPid = nativeRes.pid ?? 5200 + Math.floor(Math.random() * 4000);
      setTerminalSessions((prev) =>
        prev.map((s) =>
          s.projectId === sessionId ? { ...s, pid: nextPid, status: 'running' } : s
        )
      );
      showNotice(`Đã khởi động lại phiên ${existing.projectName}`);
    },
    [store.projects, terminalSessions, openOrStartTerminal, shellProfile, showNotice]
  );

  const handleStopSessionById = useCallback(
    async (sessionId: string) => {
      const proj = store.projects.find((p) => p.id === sessionId);
      if (proj) {
        await handleStopProject(proj);
        return;
      }
      await closeNativePtySession(sessionId);
      setTerminalSessions((prev) =>
        prev.map((s) => (s.projectId === sessionId ? { ...s, status: 'idle' } : s))
      );
      showNotice('Đã dừng phiên Agent PTY');
    },
    [store.projects, handleStopProject, showNotice]
  );

  const handleCopySessionCommandById = useCallback(
    async (sessionId: string) => {
      const proj = store.projects.find((p) => p.id === sessionId);
      if (proj) {
        await handleCopyCommand(proj);
        return;
      }
      const existing = terminalSessions.find((s) => s.projectId === sessionId);
      if (!existing?.command) return;
      try {
        await navigator.clipboard.writeText(existing.command);
      } catch {
        // Ignore clipboard restriction
      }
      showNotice(`Đã sao chép lệnh ${existing.command}`);
    },
    [store.projects, terminalSessions, handleCopyCommand, showNotice]
  );

  const handleToggleExeRunning = useCallback(
    async (project: VibeProject) => {
      if (project.status === 'running') {
        await handleStopProject(project);
      } else {
        await store.updateProjectRuntime(project, 'running', true);
        await store.recordLog({
          projectId: project.id,
          projectName: project.name,
          launchType: 'exe',
          action: 'start',
          detail: `Khởi chạy tệp EXE: ${project.target}`,
        });
        showNotice(`Đánh dấu ${project.name} đang chạy`);
      }
    },
    [handleStopProject, store, showNotice]
  );

  const handleStopAllRunning = useCallback(async () => {
    const running = store.projects.filter((p) => p.status === 'running');
    for (const p of running) {
      await handleStopProject(p);
    }
    showNotice(`Đã dừng ${running.length} dự án đang chạy`);
  }, [store.projects, handleStopProject, showNotice]);

  const handleStartAllTerminals = useCallback(async () => {
    const terminalProjects = store.projects.filter((p) => p.launchType === 'terminal');
    if (terminalProjects.length === 0) {
      showNotice('Chưa có dự án Terminal nào để khởi chạy');
      return;
    }
    for (const proj of terminalProjects) {
      await openOrStartTerminal(proj, false);
    }
    showNotice(`Đã khởi chạy đồng thời ${terminalProjects.length} phiên Terminal`);
  }, [store.projects, openOrStartTerminal, showNotice]);

  const handleStopAllTerminals = useCallback(async () => {
    const runningTerminals = store.projects.filter(
      (p) => p.launchType === 'terminal' && p.status === 'running'
    );
    for (const proj of runningTerminals) {
      await handleStopProject(proj);
    }
    showNotice(`Đã dừng ${runningTerminals.length} phiên Terminal`);
  }, [store.projects, handleStopProject, showNotice]);

  const handleSaveProject = useCallback(
    async (draft: ProjectDraft, editingId?: string) => {
      if (editingId) {
        await store.updateProject(editingId, draft);
        showNotice(`Đã cập nhật ${draft.name}`);
      } else {
        const created = await store.createProject(draft);
        showNotice(`Đã thêm dự án ${created.name}`);
      }
    },
    [store, showNotice]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      const existing = store.projects.find((p) => p.id === id);
      await store.deleteProject(id);
      setTerminalSessions((prev) => prev.filter((s) => s.projectId !== id));
      if (existing) {
        showNotice(`Đã xóa dự án ${existing.name}`);
      }
    },
    [store, showNotice]
  );

  const resetFilters = () => {
    setLaunchFilter('all');
    setStatusFilter('all');
  };

  const sharedOverlays = (
    <>
      {/* Subtle Floating Action Notice */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 sm:right-5 z-40 px-4 py-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.12] bg-white/95 dark:bg-[#111114]/95 backdrop-blur-md text-xs font-medium text-zinc-900 dark:text-zinc-100 shadow-xl ${
            dockCollapsed ? 'top-14' : 'bottom-5'
          }`}
        >
          {notice}
        </div>
      )}

      {/* Raycast-style Keyboard Command Palette */}
      <QuickSearchPalette
        open={paletteOpen}
        projects={store.projects}
        theme={theme}
        dockCollapsed={dockCollapsed}
        onClose={() => setPaletteOpen(false)}
        onLaunchProject={(p) => void handleLaunchProject(p)}
        onStopProject={(p) => void handleStopProject(p)}
        onOpenConsole={(p) => handleOpenConsole(p)}
        onAddProject={() => {
          setEditingProject(null);
          setFormOpen(true);
        }}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onToggleDockMode={() => setDockCollapsed((prev) => !prev)}
        onOpenWebViewTab={() => {
          setDockCollapsed(false);
          setActiveTab('webview');
        }}
        onOpenTerminalTab={() => {
          setDockCollapsed(false);
          setActiveTab('terminal');
        }}
        onStopAllRunning={() => void handleStopAllRunning()}
      />

      {/* Local EXE Launcher Modal */}
      <ExeLauncherModal
        project={activeExeProject}
        onClose={() => setExeProjectId(null)}
        onToggleRunning={(p) => void handleToggleExeRunning(p)}
        onCopyCommand={(p) => void handleCopyCommand(p)}
        onDownloadBat={(p) => void handleDownloadScript(p, 'windows')}
      />

      {/* Add / Edit Project Modal */}
      <ProjectFormModal
        open={formOpen}
        editingProject={editingProject}
        onClose={() => setFormOpen(false)}
        onSave={handleSaveProject}
        onDelete={handleDeleteProject}
      />
    </>
  );

  if (dockCollapsed) {
    return (
      <>
        <FloatingDock
          projects={store.projects}
          stats={stats}
          metrics={monitor.metrics}
          theme={theme}
          shellProfile={shellProfile}
          terminalSessions={terminalSessions}
          activeTerminalId={activeTerminalId}
          miniTerminalOpen={drawerOpen}
          onExpand={() => setDockCollapsed(false)}
          onLaunchProject={(p) => void handleLaunchProject(p)}
          onOpenQuickSearch={() => setPaletteOpen(true)}
          onAddProject={() => {
            setEditingProject(null);
            setFormOpen(true);
          }}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onShellProfileChange={setShellProfile}
          onSelectSession={setActiveTerminalId}
          onCloseSession={(id) => void handleCloseTerminalSession(id)}
          onRestartSession={(id) => void handleRestartSessionById(id)}
          onStopSession={(id) => void handleStopSessionById(id)}
          onCopySessionCommand={(id) => void handleCopySessionCommandById(id)}
          onDownloadScript={(projectId, platform) => {
            const proj = store.projects.find((p) => p.id === projectId);
            if (proj) void handleDownloadScript(proj, platform);
          }}
          onCloseMiniTerminal={() => setDrawerOpen(false)}
          subscribeStream={subscribePtyStream}
          getSessionBuffer={getSessionBuffer}
          onAppendSessionBuffer={appendSessionBuffer}
        />
        {sharedOverlays}
      </>
    );
  }

  const isWorkspaceCanvas = activeTab === 'terminal' || activeTab === 'webview';

  return (
    <div
      id="top"
      className={`${
        isWorkspaceCanvas ? 'h-screen overflow-hidden' : 'min-h-screen'
      } flex flex-col bg-[#FAFAFA] dark:bg-[#09090B] mission-spotlight text-zinc-900 dark:text-zinc-100`}
    >
      {/* Top-Edge Viewport Pomodoro Progress Bar */}
      {showFocusProgressBar && (
        <div
          aria-hidden="true"
          data-testid="focus-progress-bar"
          className="fixed top-0 inset-x-0 z-50 h-[2px] bg-violet-500/15 pointer-events-none"
        >
          <div
            className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-violet-500 shadow-[0_0_8px_rgba(139,92,246,0.85)] transition-[width] duration-700 ease-linear"
            style={{ width: `${Math.max(monitor.focusActive ? 2 : 0, focusProgressPercent)}%` }}
          />
        </div>
      )}

      <AppHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onAddProject={() => {
          setEditingProject(null);
          setFormOpen(true);
        }}
        statusSlot={
          activeTab === 'apps' ? undefined : (
            <WorkspaceStatusBar
              metrics={monitor.metrics}
              cpuHistory={monitor.cpuHistory}
              memHistory={monitor.memHistory}
              runningProjects={runningProjects}
              focusSeconds={monitor.focusSeconds}
              focusActive={monitor.focusActive}
              onToggleFocus={monitor.toggleFocusTimer}
              onResetFocus={monitor.resetFocusTimer}
              onStopProject={(p) => void handleStopProject(p)}
            />
          )
        }
      />

      <main
        className={
          isWorkspaceCanvas
            ? 'flex-1 min-h-0 w-full p-2 sm:p-2.5 flex flex-col'
            : 'flex-1 w-full max-w-[1400px] mx-auto px-3 sm:px-5 py-4 space-y-3.5'
        }
      >
        {store.authError && (
          <div
            role="alert"
            className="px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 shrink-0 mb-2"
          >
            {store.authError}
          </div>
        )}

        {activeTab === 'apps' && (
          <>
            <WorkspaceToolbar
              stats={stats}
              launchFilter={launchFilter}
              onLaunchFilterChange={setLaunchFilter}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              theme={theme}
              onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              onOpenQuickSearch={() => setPaletteOpen(true)}
              onCollapseDock={() => setDockCollapsed(true)}
              user={store.user}
              authBusy={store.authBusy}
              onSignIn={store.signInWithGoogle}
              onSignOut={store.signOutUser}
            />

            {/* Main Mission Control Live Bento & Standby Workspace */}
            {store.loadingCloud ? (
              <div
                aria-busy="true"
                aria-label="Đang tải danh sách dự án"
                className="grid grid-cols-1 lg:grid-cols-12 gap-3.5"
              >
                {[7, 5, 5, 7].map((span, i) => (
                  <div
                    key={i}
                    className={`${
                      span === 7 ? 'lg:col-span-7' : 'lg:col-span-5'
                    } h-52 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 space-y-3.5`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-white/[0.06]" />
                      <div className="space-y-2 flex-1">
                        <div className="h-4 w-32 rounded bg-zinc-100 dark:bg-white/[0.06]" />
                        <div className="h-3 w-24 rounded bg-zinc-100 dark:bg-white/[0.06]" />
                      </div>
                    </div>
                    <div className="h-20 rounded-lg bg-zinc-100 dark:bg-[#070709]" />
                    <div className="h-8 rounded bg-zinc-100 dark:bg-white/[0.06]" />
                  </div>
                ))}
              </div>
            ) : store.projects.length === 0 ? (
              <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-10 text-center space-y-4">
                <div className="w-11 h-11 mx-auto rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#070709] flex items-center justify-center text-zinc-500">
                  <FolderPlus className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                    Chưa có dự án nào trong không gian này
                  </h2>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                    Thêm dự án đầu tiên để khởi chạy qua terminal, mở liên kết hoặc tệp EXE chỉ với một cú nhấp.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProject(null);
                      setFormOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Thêm dự án đầu tiên</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void store.seedSampleProjectsToCloud()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-zinc-200 dark:border-white/[0.1] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <span>Nạp 6 dự án mẫu</span>
                  </button>
                </div>
              </div>
            ) : visibleProjects.length === 0 ? (
              <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-10 text-center space-y-3">
                <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                  Không có dự án phù hợp với bộ lọc hiện tại
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Thử đặt lại bộ lọc phương thức khởi chạy hoặc trạng thái hoạt động.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-white/[0.1] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Đặt lại bộ lọc</span>
                </button>
              </div>
            ) : viewMode === 'list' ? (
              <section
                aria-label="Danh sách ứng dụng Vibe Code"
                data-testid="project-grid"
                className="flex flex-col gap-2"
              >
                {visibleProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    viewMode="list"
                    now={monitor.sampleTime}
                    tick={liveTick}
                    sessionLines={sessionLinesByProject.get(project.id)}
                    copiedId={copiedId}
                    onLaunch={handleLaunchProject}
                    onStop={handleStopProject}
                    onOpenConsole={handleOpenConsole}
                    onCopyCommand={handleCopyCommand}
                    onTogglePin={store.togglePinProject}
                    onEdit={handleEditProject}
                  />
                ))}
              </section>
            ) : (
              <div data-testid="project-grid" className="space-y-5">
                {/* Tier 1: True Asymmetric 12-Column Live Bento (Row 1: 4+5+3, Row 2: 7+5) */}
                {(bentoTiers.active.length > 0 || (launchFilter === 'all' && statusFilter === 'all')) && (
                <section aria-label="Ứng dụng đang hoạt động" data-testid="tier-active" className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-flex rounded-full h-2 w-2 bg-emerald-400 ring-2 ring-emerald-400/20"
                      />
                      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Đang hoạt động
                      </h2>
                      <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                        {bentoTiers.active.length}
                      </span>
                    </div>
                  </div>

                  {/* Row 1 (4 + 5 + 3) & Row 2+ (7 + 5) in Unified 12-Column Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
                    {missionLayout.row1.map(({ project, colSpanClass, variant, previewKind }) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        viewMode="grid"
                        bentoVariant={variant}
                        previewKind={previewKind}
                        colSpanClass={colSpanClass}
                        sessionLines={sessionLinesByProject.get(project.id)}
                        now={monitor.sampleTime}
                        tick={liveTick}
                        copiedId={copiedId}
                        onLaunch={handleLaunchProject}
                        onStop={handleStopProject}
                        onOpenConsole={handleOpenConsole}
                        onCopyCommand={handleCopyCommand}
                        onTogglePin={store.togglePinProject}
                        onEdit={handleEditProject}
                      />
                    ))}

                    {/* Col 10-12: Dedicated Focus & System Bento Widget */}
                    <FocusSystemWidget
                      metrics={monitor.metrics}
                      runningCount={stats.running}
                      focusSeconds={monitor.focusSeconds}
                      focusActive={monitor.focusActive}
                      onToggleFocus={monitor.toggleFocusTimer}
                      onResetFocus={monitor.resetFocusTimer}
                    />

                    {/* Row 2+: Wide 7-Col API Telemetry + 5-Col Visual Web Preview */}
                    {missionLayout.rest.map(({ project, colSpanClass, variant, previewKind }) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        viewMode="grid"
                        bentoVariant={variant}
                        previewKind={previewKind}
                        colSpanClass={colSpanClass}
                        sessionLines={sessionLinesByProject.get(project.id)}
                        now={monitor.sampleTime}
                        tick={liveTick}
                        copiedId={copiedId}
                        onLaunch={handleLaunchProject}
                        onStop={handleStopProject}
                        onOpenConsole={handleOpenConsole}
                        onCopyCommand={handleCopyCommand}
                        onTogglePin={store.togglePinProject}
                        onEdit={handleEditProject}
                      />
                    ))}
                  </div>
                </section>
                )}

                {/* Row 3: Standby / Stopped Apps (Full width, 2-column sleek 56px launch strips) */}
                {bentoTiers.standby.length > 0 && (
                  <section aria-label="Sẵn sàng khởi chạy" data-testid="tier-standby" className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-zinc-400 dark:bg-zinc-600"
                        />
                        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Sẵn sàng khởi chạy
                        </h2>
                        <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                          {bentoTiers.standby.length}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {bentoTiers.standby.map((project) => (
                        <StandbyProjectStrip
                          key={project.id}
                          project={project}
                          copiedId={copiedId}
                          onLaunch={handleLaunchProject}
                          onCopyCommand={handleCopyCommand}
                          onTogglePin={store.togglePinProject}
                          onEdit={handleEditProject}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* Inline Expandable Terminal Drawer on Home Screen */}
            {drawerOpen && terminalSessions.length > 0 && (
              <div className="pt-1">
                <TerminalWorkspace
                  sessions={terminalSessions}
                  activeProjectId={activeTerminalId}
                  mode="drawer"
                  shellProfile={shellProfile}
                  onShellProfileChange={setShellProfile}
                  onSelectSession={setActiveTerminalId}
                  onCloseSession={(id) => void handleCloseTerminalSession(id)}
                  onRestartSession={(id) => void handleRestartSessionById(id)}
                  onStopSession={(id) => void handleStopSessionById(id)}
                  onCopySessionCommand={(id) => void handleCopySessionCommandById(id)}
                  onDownloadScript={(projectId, platform) => {
                    const proj = store.projects.find((p) => p.id === projectId);
                    if (proj) void handleDownloadScript(proj, platform);
                  }}
                  onCloseDrawer={() => setDrawerOpen(false)}
                  subscribeStream={subscribePtyStream}
                  getSessionBuffer={getSessionBuffer}
                  onAppendSessionBuffer={appendSessionBuffer}
                />
              </div>
            )}
          </>
        )}

        {activeTab === 'webview' && (
          <InAppWebView
            tabs={webViewTabs}
            activeProjectId={activeWebViewId}
            linkProjects={linkProjects}
            onSelectTab={setActiveWebViewId}
            onCloseTab={handleCloseWebViewTab}
            onReloadTab={handleReloadWebViewTab}
            onOpenProjectInView={(p) => void openProjectInWebView(p)}
            onOpenAdHocUrl={handleOpenAdHocUrl}
          />
        )}

        {activeTab === 'terminal' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <h1 className="sr-only">Terminal ConPTY & Đa tác nhân AI</h1>
            <TerminalWorkspace
              sessions={terminalSessions}
              activeProjectId={activeTerminalId}
              mode="full"
              shellProfile={shellProfile}
              onShellProfileChange={setShellProfile}
              onSelectSession={setActiveTerminalId}
              onSpawnAgentSession={(preset, ssh) => void handleSpawnAgentSession(preset, ssh)}
              onCloseSession={(id) => void handleCloseTerminalSession(id)}
              onRestartSession={(id) => void handleRestartSessionById(id)}
              onStopSession={(id) => void handleStopSessionById(id)}
              onStartAllTerminals={() => void handleStartAllTerminals()}
              onStopAllTerminals={() => void handleStopAllTerminals()}
              onCopySessionCommand={(id) => void handleCopySessionCommandById(id)}
              onDownloadScript={(projectId, platform) => {
                const proj = store.projects.find((p) => p.id === projectId);
                if (proj) void handleDownloadScript(proj, platform);
              }}
              subscribeStream={subscribePtyStream}
              getSessionBuffer={getSessionBuffer}
              onAppendSessionBuffer={appendSessionBuffer}
            />
          </div>
        )}

        {activeTab === 'logs' && (
          <ActivityLogView logs={store.logs} onClearLogs={store.clearLogs} />
        )}
      </main>

      {/* Quiet Minimal Footer (Hidden on full-viewport Terminal/WebView workspaces) */}
      {!isWorkspaceCanvas && (
        <footer className="border-t border-zinc-200/80 dark:border-white/[0.06] mt-6">
          <div className="max-w-[1400px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-500">
            <span>VibeDock · Trình quản trị ứng dụng Vibe Code</span>
            <div className="flex items-center gap-2.5">
              <span className="font-mono">Ctrl+K tìm nhanh · Alt+D thu gọn Dock</span>
              <span aria-hidden="true">·</span>
              <span>{store.isCloudSynced ? 'Đã đồng bộ Cloud' : 'Lưu cục bộ trên trình duyệt'}</span>
            </div>
          </div>
        </footer>
      )}

      {sharedOverlays}
    </div>
  );
}
