import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Columns2,
  Copy,
  Download,
  Play,
  Plus,
  RotateCw,
  Square,
  Terminal as TerminalIcon,
  Wrench,
  X,
} from 'lucide-react';
import { AgentPresetId, ShellProfile, TerminalSession } from '../types/project';
import { sanitizeSshTarget } from '../utils/ptySession';
import { XtermPane } from './XtermPane';

interface TerminalWorkspaceProps {
  sessions: TerminalSession[];
  activeProjectId: string | null;
  mode: 'drawer' | 'full';
  shellProfile: ShellProfile;
  onShellProfileChange: (next: ShellProfile) => void;
  onSelectSession: (projectId: string) => void;
  onSpawnAgentSession?: (preset: AgentPresetId, sshTarget?: string) => void;
  onCloseSession?: (projectId: string) => void;
  onRestartSession: (projectId: string) => void;
  onStopSession: (projectId: string) => void;
  onStartAllTerminals?: () => void;
  onStopAllTerminals?: () => void;
  onCopySessionCommand: (projectId: string) => void;
  onDownloadScript: (projectId: string, platform: 'windows' | 'unix') => void;
  onCloseDrawer?: () => void;
  subscribeStream?: (
    sessionId: string,
    listener: (chunk: string) => void
  ) => () => void;
  getSessionBuffer?: (sessionId: string) => string | undefined;
  onAppendSessionBuffer?: (sessionId: string, chunk: string) => void;
}

const SHELL_OPTIONS: { id: ShellProfile; label: string }[] = [
  { id: 'cmd', label: 'CMD (nhẹ)' },
  { id: 'powershell', label: 'PowerShell' },
  { id: 'wsl', label: 'WSL / Bash' },
];

export function TerminalWorkspace({
  sessions,
  activeProjectId,
  mode,
  shellProfile,
  onShellProfileChange,
  onSelectSession,
  onSpawnAgentSession,
  onCloseSession,
  onRestartSession,
  onStopSession,
  onStartAllTerminals,
  onStopAllTerminals,
  onCopySessionCommand,
  onDownloadScript,
  onCloseDrawer,
  subscribeStream,
  getSessionBuffer,
  onAppendSessionBuffer,
}: TerminalWorkspaceProps) {
  const [copied, setCopied] = useState(false);
  const [splitView, setSplitView] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [agentMenuOpen, setAgentMenuOpen] = useState(false);
  const [sshPromptOpen, setSshPromptOpen] = useState(false);
  const [sshInput, setSshInput] = useState('dev@vibe-box');
  const [sshError, setSshError] = useState<string | null>(null);

  const sendersRef = useRef<Map<string, (data: string) => void>>(new Map());
  const toolsMenuRef = useRef<HTMLDivElement>(null);
  const agentMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toolsMenuOpen && !agentMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (toolsMenuOpen && toolsMenuRef.current && !toolsMenuRef.current.contains(target)) {
        setToolsMenuOpen(false);
      }
      if (agentMenuOpen && agentMenuRef.current && !agentMenuRef.current.contains(target)) {
        setAgentMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToolsMenuOpen(false);
        setAgentMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [toolsMenuOpen, agentMenuOpen]);

  const activeSession =
    sessions.find((s) => s.projectId === activeProjectId) ?? sessions[0] ?? null;
  const secondarySession =
    splitView && sessions.length > 1
      ? sessions.find((s) => s.projectId !== activeSession?.projectId) ?? null
      : null;

  const registerSender = (
    sessionId: string,
    sender: ((data: string) => void) | null
  ) => {
    if (sender) {
      sendersRef.current.set(sessionId, sender);
    } else {
      sendersRef.current.delete(sessionId);
    }
  };

  const handleSendCtrlC = () => {
    if (!activeSession) return;
    const sender = sendersRef.current.get(activeSession.projectId);
    sender?.('\x03');
  };

  const handleSshSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeSshTarget(sshInput);
    if (!clean) {
      setSshError('Định dạng SSH hợp lệ: user@host hoặc user@ip -p 2222');
      return;
    }
    setSshError(null);
    setSshPromptOpen(false);
    onSpawnAgentSession?.('ssh-claude', clean);
  };

  if (!activeSession) {
    return (
      <div
        className={`rounded-xl border border-slate-200 dark:border-[#232834] bg-white dark:bg-[#13161C] p-8 text-center flex flex-col items-center justify-center gap-4 ${
          mode === 'full' ? 'flex-1 min-h-0' : ''
        }`}
      >
        <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-[#262C39] bg-slate-50 dark:bg-[#181C24] flex items-center justify-center text-slate-500 dark:text-slate-400">
          <TerminalIcon className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Chưa có phiên Terminal / Agent nào đang mở
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Chọn nhanh một AI CLI Agent hoặc khởi chạy các dự án Terminal đã lưu.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {onSpawnAgentSession && (
            <>
              <button
                type="button"
                onClick={() => onSpawnAgentSession('codex')}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Codex CLI</span>
              </button>
              <button
                type="button"
                onClick={() => onSpawnAgentSession('claude')}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2A303E] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#1C2029] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Claude CLI</span>
              </button>
              <button
                type="button"
                onClick={() => onSpawnAgentSession('agy')}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2A303E] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#1C2029] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Agy CLI</span>
              </button>
              <button
                type="button"
                onClick={() => onSpawnAgentSession('ssh-claude', sshInput)}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2A303E] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#1C2029] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>SSH → Claude</span>
              </button>
            </>
          )}
          {onStartAllTerminals && (
            <button
              type="button"
              onClick={onStartAllTerminals}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2A303E] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1C2029] transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chạy tất cả dự án</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleCopy = () => {
    onCopySessionCommand(activeSession.projectId);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section
      aria-label="Bảng điều khiển Terminal ConPTY đa tác nhân"
      data-testid="terminal-workspace"
      className={`rounded-xl border border-slate-200 dark:border-[#232834] bg-[#0B0E14] text-slate-100 flex flex-col ${
        mode === 'full' ? 'flex-1 min-h-0 h-full' : ''
      }`}
    >
      {/* Single Unified 40px Bar: Tabs + Compact '+ Agent' Dropdown + Shell + Split + Tools Dropdown */}
      <div className="rounded-t-xl flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-[#212633] bg-[#121620] shrink-0">
        {/* Left: Scrollable Session Tabs + Compact '+ Agent' Menu Trigger */}
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <div className="flex items-center gap-1 overflow-x-auto min-w-0">
            {sessions.map((session) => {
              const isActive = session.projectId === activeSession.projectId;
              return (
                <div
                  key={session.projectId}
                  title={`${session.projectName} · PID ${session.pid}${session.command ? ` · ${session.command}` : ''}`}
                  className={`inline-flex items-center gap-1 pl-2.5 pr-1 h-7 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#202736] text-white'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#181D29]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSession(session.projectId)}
                    className="inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        session.status === 'running'
                          ? 'bg-emerald-400'
                          : session.status === 'error'
                            ? 'bg-rose-400'
                            : 'bg-slate-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="max-w-[140px] truncate">{session.projectName}</span>
                    {session.port && (
                      <span className="font-mono text-[10.5px] text-slate-400 tabular-nums">
                        :{session.port}
                      </span>
                    )}
                  </button>
                  {onCloseSession && (
                    <button
                      type="button"
                      onClick={() => onCloseSession(session.projectId)}
                      aria-label={`Đóng phiên ${session.projectName}`}
                      title="Đóng tab và dừng phiên này"
                      className="inline-flex items-center justify-center w-4 h-4 rounded text-slate-500 hover:text-white hover:bg-[#2E374B] ml-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Compact '+ Agent' Dropdown (replaces full-width Quick Agent row) */}
          {mode === 'full' && onSpawnAgentSession && (
            <div className="relative shrink-0" ref={agentMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setAgentMenuOpen((prev) => !prev);
                  setToolsMenuOpen(false);
                }}
                aria-haspopup="menu"
                aria-expanded={agentMenuOpen}
                title="Mở nhanh tab mới với Codex CLI, Claude CLI, Agy CLI, SSH → Claude hoặc Shell trống"
                className={`inline-flex items-center gap-1 h-7 px-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  agentMenuOpen
                    ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                    : 'border-[#272F40] bg-[#161B26] text-slate-200 hover:border-indigo-500/50 hover:text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
                <span>Agent</span>
                <ChevronDown
                  className={`w-3 h-3 text-slate-400 transition-transform ${
                    agentMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {agentMenuOpen && (
                <div
                  role="menu"
                  aria-label="Mở nhanh Agent CLI"
                  data-testid="terminal-agent-menu"
                  className="absolute left-0 top-full mt-1.5 z-40 w-64 rounded-xl border border-[#283042] bg-[#141821] shadow-2xl py-1.5 text-left"
                >
                  <div className="px-3 py-1 text-[11px] font-medium text-slate-400 border-b border-[#1F2533]">
                    Mở tab ConPTY mới
                  </div>
                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSpawnAgentSession('codex');
                        setAgentMenuOpen(false);
                      }}
                      title="Mở tab mới và khởi chạy codex CLI"
                      className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-[#1E2432] transition-colors cursor-pointer text-left"
                    >
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100">Codex CLI</div>
                        <div className="text-[11px] text-slate-400">Tác nhân lập trình OpenAI Codex</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSpawnAgentSession('claude');
                        setAgentMenuOpen(false);
                      }}
                      title="Mở tab mới và khởi chạy claude CLI"
                      className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-[#1E2432] transition-colors cursor-pointer text-left"
                    >
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100">Claude CLI</div>
                        <div className="text-[11px] text-slate-400">Chạy Claude Code trực tiếp trên máy</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSpawnAgentSession('agy');
                        setAgentMenuOpen(false);
                      }}
                      title="Mở tab mới và khởi chạy agy CLI"
                      className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-[#1E2432] transition-colors cursor-pointer text-left"
                    >
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100">Agy CLI</div>
                        <div className="text-[11px] text-slate-400">Chạy Agy Agent CLI trong phiên mới</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAgentMenuOpen(false);
                        setSshPromptOpen(true);
                        setSshError(null);
                      }}
                      title="Kết nối SSH tới máy chủ từ xa và gọi Claude CLI"
                      className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-[#1E2432] transition-colors cursor-pointer text-left"
                    >
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100">SSH → Claude</div>
                        <div className="text-[11px] text-slate-400">SSH sang VPS/server rồi chạy claude</div>
                      </div>
                    </button>
                    <div className="my-1 border-t border-[#1F2533]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSpawnAgentSession('shell');
                        setAgentMenuOpen(false);
                      }}
                      title="Mở một phiên Shell trống theo cấu hình hiện tại"
                      className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-[#1E2432] transition-colors cursor-pointer text-left"
                    >
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-200">Shell trống</div>
                        <div className="text-[11px] text-slate-400">Mở nhanh {shellProfile.toUpperCase()} sạch</div>
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Shell Profile + Split View + Single Tools Dropdown */}
        <div className="flex items-center gap-1.5 shrink-0">
          <label className="sr-only" htmlFor={`shell-select-${mode}`}>
            Chọn loại Shell
          </label>
          <select
            id={`shell-select-${mode}`}
            value={shellProfile}
            onChange={(e) => onShellProfileChange(e.target.value as ShellProfile)}
            title="Chọn loại vỏ Shell cho phiên mới (CMD nhẹ nhất ~3 MB, PowerShell hoặc WSL)"
            className="h-7 px-2 text-xs font-mono rounded-md border border-[#272F40] bg-[#0E1117] text-slate-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {SHELL_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          {mode === 'full' && sessions.length > 1 && (
            <button
              type="button"
              onClick={() => setSplitView((prev) => !prev)}
              aria-pressed={splitView}
              title="Chia đôi màn hình để chạy và theo dõi song song 2 Agent / Terminal"
              className={`inline-flex items-center gap-1.5 h-7 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                splitView
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-[#1F2533]'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Chia đôi</span>
            </button>
          )}

          {/* Consolidated Tools Dropdown Menu with Tooltips & Clear Descriptions */}
          <div className="relative" ref={toolsMenuRef}>
            <button
              type="button"
              onClick={() => {
                setToolsMenuOpen((prev) => !prev);
                setAgentMenuOpen(false);
              }}
              aria-haspopup="menu"
              aria-expanded={toolsMenuOpen}
              title="Mở menu công cụ điều khiển phiên Terminal (Ctrl+C, chạy lại, dừng, sao chép, .bat, chạy/dừng hàng loạt)"
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                toolsMenuOpen
                  ? 'border-indigo-500/60 bg-[#1F2533] text-white'
                  : 'border-[#272F40] bg-[#0E1117] text-slate-200 hover:bg-[#1F2533] hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>Công cụ</span>
              <ChevronDown
                className={`w-3 h-3 text-slate-400 transition-transform ${
                  toolsMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {toolsMenuOpen && (
              <div
                role="menu"
                aria-label="Công cụ điều khiển Terminal"
                data-testid="terminal-tools-menu"
                className="absolute right-0 top-full mt-1.5 z-40 w-72 rounded-xl border border-[#283042] bg-[#141821] shadow-2xl py-1.5 text-left"
              >
                <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400 border-b border-[#1F2533] truncate">
                  {activeSession.projectName} · PID {activeSession.pid}
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleSendCtrlC();
                      setToolsMenuOpen(false);
                    }}
                    title="Gửi tín hiệu ngắt Ctrl+C vào phiên hiện tại để hủy lệnh hoặc dừng agent mà không đóng shell"
                    className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-[#1E2432] transition-colors cursor-pointer text-left"
                  >
                    <span className="mt-0.5 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0">
                      ^C
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-100">Gửi Ctrl+C</div>
                      <div className="text-[11px] text-slate-400 leading-snug">
                        Ngắt lệnh hoặc agent đang chạy, vẫn giữ mở shell
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onRestartSession(activeSession.projectId);
                      setToolsMenuOpen(false);
                    }}
                    title="Tắt tiến trình cũ của tab này và khởi chạy lại phiên PTY mới từ đầu"
                    className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-[#1E2432] transition-colors cursor-pointer text-left"
                  >
                    <RotateCw className="w-3.5 h-3.5 mt-0.5 text-slate-300 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-100">Chạy lại phiên</div>
                      <div className="text-[11px] text-slate-400 leading-snug">
                        Khởi động mới lại tiến trình của tab đang chọn
                      </div>
                    </div>
                  </button>

                  {activeSession.status === 'running' && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onStopSession(activeSession.projectId);
                        setToolsMenuOpen(false);
                      }}
                      title="Dừng hẳn tiến trình của tab này (diệt cả cây tiến trình con trên Windows)"
                      className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-rose-950/40 transition-colors cursor-pointer text-left"
                    >
                      <Square className="w-3.5 h-3.5 mt-0.5 text-rose-400 fill-current shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-rose-300">Dừng phiên này</div>
                        <div className="text-[11px] text-slate-400 leading-snug">
                          Tắt hẳn tiến trình và toàn bộ tiến trình con
                        </div>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleCopy();
                      setToolsMenuOpen(false);
                    }}
                    title="Sao chép câu lệnh khởi chạy của tab hiện tại vào clipboard"
                    className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-[#1E2432] transition-colors cursor-pointer text-left"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 mt-0.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 mt-0.5 text-slate-300 shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-100">
                        {copied ? 'Đã sao chép lệnh' : 'Sao chép lệnh'}
                      </div>
                      <div className="text-[11px] text-slate-400 leading-snug">
                        Chép nhanh lệnh khởi chạy của phiên vào clipboard
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onDownloadScript(activeSession.projectId, 'windows');
                      setToolsMenuOpen(false);
                    }}
                    title="Xuất câu lệnh của tab hiện tại ra tệp .bat để chạy độc lập trên Windows"
                    className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-[#1E2432] transition-colors cursor-pointer text-left"
                  >
                    <Download className="w-3.5 h-3.5 mt-0.5 text-slate-300 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-100">Xuất file .bat (Windows)</div>
                      <div className="text-[11px] text-slate-400 leading-snug">
                        Tải tệp kịch bản .bat để bấm chạy trực tiếp ngoài máy
                      </div>
                    </div>
                  </button>
                </div>

                {mode === 'full' && (onStartAllTerminals || onStopAllTerminals) && (
                  <>
                    <div className="px-3 py-1 text-[11px] font-medium text-slate-400 border-y border-[#1F2533]">
                      Hàng loạt dự án Terminal
                    </div>
                    <div className="py-1">
                      {onStartAllTerminals && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onStartAllTerminals();
                            setToolsMenuOpen(false);
                          }}
                          title="Khởi chạy đồng thời tất cả dự án loại Terminal đã lưu ở trang chủ"
                          className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-emerald-950/35 transition-colors cursor-pointer text-left"
                        >
                          <Play className="w-3.5 h-3.5 mt-0.5 text-emerald-400 fill-current shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-emerald-300">Chạy tất cả dự án</div>
                            <div className="text-[11px] text-slate-400 leading-snug">
                              Bật cùng lúc mọi dự án Terminal đã lưu
                            </div>
                          </div>
                        </button>
                      )}
                      {onStopAllTerminals && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onStopAllTerminals();
                            setToolsMenuOpen(false);
                          }}
                          title="Dừng toàn bộ các phiên dự án Terminal đang chạy để giải phóng RAM/CPU"
                          className="w-full px-3 py-1.5 flex items-start gap-2.5 hover:bg-rose-950/40 transition-colors cursor-pointer text-left"
                        >
                          <Square className="w-3.5 h-3.5 mt-0.5 text-rose-400 fill-current shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-rose-300">Dừng tất cả dự án</div>
                            <div className="text-[11px] text-slate-400 leading-snug">
                              Tắt toàn bộ phiên đang chạy để giải phóng RAM
                            </div>
                          </div>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {mode === 'drawer' && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Đóng bảng Terminal"
              title="Thu gọn bảng Terminal"
              className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-white hover:bg-[#1F2533] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Inline SSH Target Bar (appears only when SSH -> Claude is chosen) */}
      {sshPromptOpen && onSpawnAgentSession && (
        <form
          onSubmit={handleSshSubmit}
          className="px-3 py-1.5 border-b border-[#1E2430] bg-[#10151E] flex flex-wrap items-center gap-2 text-xs shrink-0"
        >
          <label htmlFor="ssh-agent-target" className="text-slate-300 font-mono shrink-0">
            ssh -t
          </label>
          <input
            id="ssh-agent-target"
            type="text"
            value={sshInput}
            onChange={(e) => {
              setSshInput(e.target.value);
              if (sshError) setSshError(null);
            }}
            placeholder="user@192.168.1.20 hoặc user@host -p 2222"
            className="flex-1 min-w-[200px] h-7 px-2.5 font-mono text-xs rounded-md border border-[#2A3346] bg-[#0B0E14] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <span className="font-mono text-slate-400 shrink-0">&quot;claude&quot;</span>
          <button
            type="submit"
            className="h-7 px-3 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors cursor-pointer"
          >
            Kết nối
          </button>
          <button
            type="button"
            onClick={() => setSshPromptOpen(false)}
            className="h-7 px-2 rounded-md text-slate-400 hover:text-white cursor-pointer"
          >
            Hủy
          </button>
          {sshError && (
            <span role="alert" className="w-full text-[11px] text-rose-400">
              {sshError}
            </span>
          )}
        </form>
      )}

      {/* Single or Side-by-Side Split Real xterm.js Panes — fills 100% remaining height */}
      <div
        className={`rounded-b-xl overflow-hidden flex-1 min-h-0 ${
          secondarySession
            ? 'grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#212633]'
            : 'flex flex-col'
        }`}
      >
        <XtermPane
          key={activeSession.projectId}
          session={activeSession}
          mode={mode}
          shellProfile={shellProfile}
          showPaneHeader={Boolean(secondarySession) || mode === 'drawer'}
          subscribeStream={subscribeStream}
          initialBuffer={getSessionBuffer?.(activeSession.projectId)}
          onAppendBuffer={onAppendSessionBuffer}
          onRegisterSender={registerSender}
        />
        {secondarySession && (
          <XtermPane
            key={secondarySession.projectId}
            session={secondarySession}
            mode={mode}
            shellProfile={shellProfile}
            showPaneHeader
            subscribeStream={subscribeStream}
            initialBuffer={getSessionBuffer?.(secondarySession.projectId)}
            onAppendBuffer={onAppendSessionBuffer}
            onRegisterSender={registerSender}
          />
        )}
      </div>
    </section>
  );
}
