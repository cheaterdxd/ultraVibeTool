import { AgentPresetId, ShellProfile } from '../types/project';

export interface PreviewPtyState {
  shell: ShellProfile;
  cwd: string;
  sshHost: string | null;
  activeAgent: 'claude' | 'codex' | 'agy' | null;
}

export interface PreviewPtyResult {
  output: string;
  clear?: boolean;
  nextState: PreviewPtyState;
}

const ANSI = {
  reset: '\x1b[0m',
  dim: '\x1b[90m',
  cyan: '\x1b[36m',
  indigo: '\x1b[38;5;105m',
  green: '\x1b[32m',
  amber: '\x1b[33m',
  rose: '\x1b[31m',
  bold: '\x1b[1m',
};

const SAFE_SSH_TARGET = /^[a-zA-Z0-9._-]+(@[a-zA-Z0-9.-]+)?(\s+-p\s+[0-9]{1,5})?$/;

/**
 * Validates an SSH destination (e.g. `dev@192.168.1.20` or `root@prod -p 2222`)
 * and rejects shell metacharacters.
 */
export function sanitizeSshTarget(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 140) return null;
  if (!SAFE_SSH_TARGET.test(trimmed)) return null;
  return trimmed;
}

/**
 * Builds preset metadata and startup command for AI coding agents & SSH sessions.
 */
export function buildAgentPreset(
  preset: AgentPresetId,
  rawSshTarget?: string
): { title: string; command: string; workingDir: string } {
  switch (preset) {
    case 'codex':
      return {
        title: 'Codex CLI',
        command: 'codex',
        workingDir: 'C:\\VibeProjects',
      };
    case 'claude':
      return {
        title: 'Claude CLI',
        command: 'claude',
        workingDir: 'C:\\VibeProjects',
      };
    case 'agy':
      return {
        title: 'Agy CLI',
        command: 'agy',
        workingDir: 'C:\\VibeProjects',
      };
    case 'ssh-claude': {
      const safeTarget = sanitizeSshTarget(rawSshTarget ?? '') ?? 'dev@vibe-box';
      const hostLabel = safeTarget.split(/\s+/)[0];
      return {
        title: `SSH · ${hostLabel}`,
        command: `ssh -t ${safeTarget} "claude"`,
        workingDir: 'C:\\VibeProjects',
      };
    }
    case 'shell':
    default:
      return {
        title: 'Shell mới',
        command: '',
        workingDir: 'C:\\VibeProjects',
      };
  }
}

export function getShellLabel(shell: ShellProfile): string {
  if (shell === 'cmd') return 'CMD (nhẹ nhất)';
  if (shell === 'powershell') return 'PowerShell';
  return 'WSL / Bash';
}

export function formatShellPrompt(state: PreviewPtyState): string {
  if (state.activeAgent) {
    const badge =
      state.activeAgent === 'claude'
        ? `${ANSI.amber}claude${ANSI.reset}`
        : state.activeAgent === 'codex'
          ? `${ANSI.green}codex${ANSI.reset}`
          : `${ANSI.indigo}agy${ANSI.reset}`;
    const hostSuffix = state.sshHost ? `${ANSI.dim}@${state.sshHost}${ANSI.reset}` : '';
    return `${badge}${hostSuffix}${ANSI.dim} › ${ANSI.reset}`;
  }

  if (state.sshHost) {
    return `${ANSI.green}${state.sshHost}${ANSI.reset}:${ANSI.cyan}~${ANSI.reset}$ `;
  }

  if (state.shell === 'powershell') {
    return `${ANSI.cyan}PS ${state.cwd}>${ANSI.reset} `;
  }
  if (state.shell === 'wsl') {
    return `${ANSI.green}vibe@wsl${ANSI.reset}:${ANSI.cyan}~/workspace${ANSI.reset}$ `;
  }
  return `${ANSI.cyan}${state.cwd}>${ANSI.reset} `;
}

export function inferInitialPreviewState(
  shell: ShellProfile,
  workingDir: string,
  startupCommand: string
): { state: PreviewPtyState; bootBanner: string } {
  const cwd = workingDir.trim() || 'C:\\VibeProjects';
  const trimmed = startupCommand.trim();
  const baseState: PreviewPtyState = {
    shell,
    cwd,
    sshHost: null,
    activeAgent: null,
  };

  const lines: string[] = [
    `${ANSI.dim}[VibeDock ConPTY · ${shell.toUpperCase()} · xterm-256color]${ANSI.reset}`,
  ];

  if (!trimmed) {
    lines.push(
      `${ANSI.dim}Gõ trực tiếp lệnh (codex, claude, agy, ssh user@host, help) hoặc dùng trên Windows Tauri để gắn ConPTY thật.${ANSI.reset}`
    );
    return {
      state: baseState,
      bootBanner: `${lines.join('\r\n')}\r\n`,
    };
  }

  const execRes = executePreviewPtyLine(trimmed, baseState);
  lines.push(`${formatShellPrompt(baseState)}${trimmed}`);
  if (execRes.output) {
    lines.push(execRes.output.replace(/\r?\n$/, ''));
  }

  return {
    state: execRes.nextState,
    bootBanner: `${lines.join('\r\n')}\r\n`,
  };
}

/**
 * Interactive preview PTY command handler so Web Preview lets users test
 * multi-agent flows (`codex`, `claude`, `agy`, `ssh user@host -> claude`) cleanly.
 */
export function executePreviewPtyLine(
  rawLine: string,
  state: PreviewPtyState
): PreviewPtyResult {
  const line = rawLine.trim();
  if (!line) {
    return { output: '', nextState: state };
  }

  const lower = line.toLowerCase();

  if (lower === 'clear' || lower === 'cls') {
    return { output: '', clear: true, nextState: state };
  }

  if (lower === 'exit' || lower === 'quit') {
    if (state.activeAgent) {
      const closed = state.activeAgent;
      return {
        output: `${ANSI.dim}Đã thoát phiên ${closed}.${ANSI.reset}\r\n`,
        nextState: { ...state, activeAgent: null },
      };
    }
    if (state.sshHost) {
      const host = state.sshHost;
      return {
        output: `${ANSI.dim}Connection to ${host} closed.${ANSI.reset}\r\n`,
        nextState: { ...state, sshHost: null },
      };
    }
    return {
      output: `${ANSI.dim}Phiên shell đang ở cấp gốc. Dùng nút Đóng tab để kết thúc phiên.${ANSI.reset}\r\n`,
      nextState: state,
    };
  }

  // Inside an active coding agent REPL (claude / codex / agy)
  if (state.activeAgent) {
    if (lower === '/help' || lower === 'help') {
      return {
        output: `${ANSI.dim}[${state.activeAgent}] Lệnh nhanh: /status, /clear, exit (hoặc Ctrl+C để quay lại shell).${ANSI.reset}\r\n`,
        nextState: state,
      };
    }
    if (lower === '/clear') {
      return { output: '', clear: true, nextState: state };
    }
    return {
      output: `${ANSI.indigo}●${ANSI.reset} ${ANSI.bold}${state.activeAgent}${ANSI.reset} ${ANSI.dim}(preview PTY)${ANSI.reset}: Đã nhận prompt "${line}". Trên bản desktop Tauri Windows, phím gõ này sẽ chạy thẳng vào CLI thật qua ConPTY.\r\n`,
      nextState: state,
    };
  }

  // SSH command: e.g. `ssh dev@server` or `ssh -t dev@server "claude"`
  if (lower.startsWith('ssh ')) {
    const rest = line.slice(4).trim();
    const quotedMatch = rest.match(/^(?:-t\s+)?([a-zA-Z0-9._@-]+(?:\s+-p\s+\d+)?)(?:\s+["']?(.+?)["']?)?$/);
    const host = quotedMatch?.[1]?.split(/\s+/)[0] || 'remote-server';
    const remoteCmd = quotedMatch?.[2]?.trim().toLowerCase() || '';

    const sshState: PreviewPtyState = {
      ...state,
      sshHost: host,
      activeAgent: null,
    };

    if (remoteCmd === 'claude' || remoteCmd === 'codex' || remoteCmd === 'agy') {
      return {
        output: `${ANSI.green}✓ SSH đã kết nối tới ${host}${ANSI.reset}\r\n${ANSI.amber}▸ Khởi chạy ${remoteCmd} CLI từ xa (PTY tương tác)...${ANSI.reset}\r\n${ANSI.dim}Gõ prompt hoặc 'exit' để thoát về SSH shell.${ANSI.reset}\r\n`,
        nextState: { ...sshState, activeAgent: remoteCmd },
      };
    }

    return {
      output: `${ANSI.green}✓ SSH đã kết nối tới ${host}${ANSI.reset}\r\n${ANSI.dim}Bạn đã ở trong shell từ xa. Thử gõ 'claude', 'codex' hoặc 'exit' để ngắt kết nối.${ANSI.reset}\r\n`,
      nextState: sshState,
    };
  }

  // Direct coding agent launch: claude / codex / agy
  if (lower === 'claude' || lower.startsWith('claude ')) {
    return {
      output: `${ANSI.amber}▸ Claude CLI sẵn sàng${state.sshHost ? ` trên ${state.sshHost}` : ''}${ANSI.reset} ${ANSI.dim}(gõ prompt hoặc 'exit' / Ctrl+C)${ANSI.reset}\r\n`,
      nextState: { ...state, activeAgent: 'claude' },
    };
  }

  if (lower === 'codex' || lower.startsWith('codex ')) {
    return {
      output: `${ANSI.green}▸ Codex CLI sẵn sàng${state.sshHost ? ` trên ${state.sshHost}` : ''}${ANSI.reset} ${ANSI.dim}(gõ prompt hoặc 'exit' / Ctrl+C)${ANSI.reset}\r\n`,
      nextState: { ...state, activeAgent: 'codex' },
    };
  }

  if (lower === 'agy' || lower.startsWith('agy ')) {
    return {
      output: `${ANSI.indigo}▸ Agy CLI sẵn sàng${state.sshHost ? ` trên ${state.sshHost}` : ''}${ANSI.reset} ${ANSI.dim}(gõ prompt hoặc 'exit' / Ctrl+C)${ANSI.reset}\r\n`,
      nextState: { ...state, activeAgent: 'agy' },
    };
  }

  if (lower === 'help') {
    return {
      output: [
        `${ANSI.bold}Lệnh tương tác hỗ trợ:${ANSI.reset}`,
        `  ${ANSI.green}codex${ANSI.reset} / ${ANSI.amber}claude${ANSI.reset} / ${ANSI.indigo}agy${ANSI.reset}   Khởi chạy agent CLI trực tiếp`,
        `  ${ANSI.cyan}ssh user@host${ANSI.reset}             Kết nối SSH rồi gõ claude/codex`,
        `  ${ANSI.cyan}pwd${ANSI.reset} · ${ANSI.cyan}status${ANSI.reset} · ${ANSI.cyan}clear${ANSI.reset} · ${ANSI.cyan}exit${ANSI.reset}`,
      ].join('\r\n') + '\r\n',
      nextState: state,
    };
  }

  if (lower === 'pwd') {
    return {
      output: `${state.sshHost ? `/home/${state.sshHost.split('@')[0]}/workspace` : state.cwd}\r\n`,
      nextState: state,
    };
  }

  if (lower === 'status') {
    return {
      output: `${ANSI.green}● PTY hoạt động${ANSI.reset} · Shell: ${state.shell.toUpperCase()} · Host: ${state.sshHost ?? 'local'}\r\n`,
      nextState: state,
    };
  }

  return {
    output: `${ANSI.green}✓${ANSI.reset} Đang thực thi: ${ANSI.cyan}${line}${ANSI.reset} ${ANSI.dim}(trên bản desktop Tauri Windows lệnh này chạy thật trong ConPTY)${ANSI.reset}\r\n`,
    nextState: state,
  };
}

/**
 * Strictly bounds per-session output buffer size so long-running AI agents never bloat RAM.
 */
export function trimTerminalTextBuffer(
  existing: string,
  incoming: string,
  maxChars = 64_000
): string {
  const combined = existing + incoming;
  if (combined.length <= maxChars) return combined;
  return combined.slice(combined.length - maxChars);
}
