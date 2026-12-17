import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { ShellProfile, TerminalSession } from '../types/project';
import {
  executePreviewPtyLine,
  formatShellPrompt,
  inferInitialPreviewState,
  PreviewPtyState,
} from '../utils/ptySession';
import {
  isTauriDesktop,
  resizeNativePtySession,
  writeNativePtyInput,
} from '../utils/tauriBridge';

interface XtermPaneProps {
  session: TerminalSession;
  mode: 'drawer' | 'full';
  shellProfile: ShellProfile;
  showPaneHeader?: boolean;
  /** External raw stream chunks (from Tauri pty-output or quick Ctrl+C) */
  subscribeStream?: (
    sessionId: string,
    listener: (chunk: string) => void
  ) => () => void;
  /** Cached output replay when switching back to a tab */
  initialBuffer?: string;
  onAppendBuffer?: (sessionId: string, chunk: string) => void;
  onRegisterSender?: (
    sessionId: string,
    sender: ((data: string) => void) | null
  ) => void;
}

const XTERM_THEME = {
  background: '#0B0E14',
  foreground: '#E2E8F0',
  cursor: '#818CF8',
  cursorAccent: '#0B0E14',
  selectionBackground: 'rgba(99, 102, 241, 0.32)',
  black: '#1E232E',
  red: '#FB7185',
  green: '#34D399',
  yellow: '#FBBF24',
  blue: '#60A5FA',
  magenta: '#A78BFA',
  cyan: '#22D3EE',
  white: '#E2E8F0',
  brightBlack: '#64748B',
  brightRed: '#FDA4AF',
  brightGreen: '#6EE7B7',
  brightYellow: '#FDE68A',
  brightBlue: '#93C5FD',
  brightMagenta: '#C4B5FD',
  brightCyan: '#67E8F9',
  brightWhite: '#F8FAFC',
};

export function XtermPane({
  session,
  mode,
  shellProfile,
  showPaneHeader = false,
  subscribeStream,
  initialBuffer,
  onAppendBuffer,
  onRegisterSender,
}: XtermPaneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const previewStateRef = useRef<PreviewPtyState>({
    shell: shellProfile,
    cwd: session.workingDir || 'C:\\VibeProjects',
    sshHost: null,
    activeAgent: null,
  });

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const nativeTauri = isTauriDesktop();
    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'bar',
      fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      fontSize: 12.5,
      lineHeight: 1.4,
      scrollback: 1500, // Hard scrollback cap keeps memory low across multiple AI agents
      convertEol: !nativeTauri,
      theme: XTERM_THEME,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(container);

    const safeFit = () => {
      try {
        fitAddon.fit();
        if (nativeTauri && term.cols > 0 && term.rows > 0) {
          void resizeNativePtySession(session.projectId, term.cols, term.rows);
        }
      } catch {
        // Ignore fit before layout paint
      }
    };

    // Initial layout fit
    requestAnimationFrame(safeFit);

    let lineBuffer = '';
    const history: string[] = [];
    let historyCursor = -1;

    const writeAndCache = (chunk: string) => {
      term.write(chunk);
      onAppendBuffer?.(session.projectId, chunk);
    };

    // Replay cached output if returning to an existing tab, otherwise initialize banner
    if (initialBuffer) {
      term.write(initialBuffer);
      // Sync preview state from startup command if needed
      const inferred = inferInitialPreviewState(
        shellProfile,
        session.workingDir,
        session.command
      );
      previewStateRef.current = inferred.state;
    } else if (!nativeTauri) {
      const { state, bootBanner } = inferInitialPreviewState(
        shellProfile,
        session.workingDir,
        session.command
      );
      previewStateRef.current = state;
      writeAndCache(bootBanner + formatShellPrompt(state));
    } else {
      term.write(
        `\x1b[90m[VibeDock ConPTY · ${shellProfile.toUpperCase()} · PID ${session.pid}]\x1b[0m\r\n`
      );
    }

    const handleInteractiveInput = (data: string) => {
      if (nativeTauri) {
        void writeNativePtyInput(session.projectId, data);
        return;
      }

      // Ctrl+C interrupt in Preview PTY
      if (data === '\x03') {
        lineBuffer = '';
        if (previewStateRef.current.activeAgent) {
          const closed = previewStateRef.current.activeAgent;
          previewStateRef.current = {
            ...previewStateRef.current,
            activeAgent: null,
          };
          writeAndCache(
            `^C\r\n\x1b[90mĐã ngắt ${closed} bằng Ctrl+C.\x1b[0m\r\n${formatShellPrompt(
              previewStateRef.current
            )}`
          );
        } else {
          writeAndCache(`^C\r\n${formatShellPrompt(previewStateRef.current)}`);
        }
        return;
      }

      // Ctrl+L clear screen
      if (data === '\x0c') {
        term.clear();
        writeAndCache(formatShellPrompt(previewStateRef.current));
        return;
      }

      // Enter key
      if (data === '\r' || data === '\n') {
        const submitted = lineBuffer;
        lineBuffer = '';
        historyCursor = -1;
        if (submitted.trim()) {
          history.unshift(submitted.trim());
          if (history.length > 30) history.pop();
        }
        writeAndCache('\r\n');
        const res = executePreviewPtyLine(submitted, previewStateRef.current);
        previewStateRef.current = res.nextState;
        if (res.clear) {
          term.clear();
        } else if (res.output) {
          writeAndCache(res.output);
        }
        writeAndCache(formatShellPrompt(previewStateRef.current));
        return;
      }

      // Backspace
      if (data === '\x7f' || data === '\b') {
        if (lineBuffer.length > 0) {
          lineBuffer = lineBuffer.slice(0, -1);
          term.write('\b \b');
        }
        return;
      }

      // Up / Down arrow command history in preview mode
      if (data === '\x1b[A') {
        if (history.length > 0) {
          historyCursor = Math.min(history.length - 1, historyCursor + 1);
          const nextCmd = history[historyCursor] ?? '';
          term.write('\r\x1b[K' + formatShellPrompt(previewStateRef.current) + nextCmd);
          lineBuffer = nextCmd;
        }
        return;
      }
      if (data === '\x1b[B') {
        if (historyCursor > 0) {
          historyCursor -= 1;
          const nextCmd = history[historyCursor] ?? '';
          term.write('\r\x1b[K' + formatShellPrompt(previewStateRef.current) + nextCmd);
          lineBuffer = nextCmd;
        } else if (historyCursor === 0) {
          historyCursor = -1;
          term.write('\r\x1b[K' + formatShellPrompt(previewStateRef.current));
          lineBuffer = '';
        }
        return;
      }

      // Ignore other raw escape sequences in preview mode
      if (data.startsWith('\x1b')) return;

      // Printable text / pasted multi-char input
      const clean = data.replace(/\r?\n/g, ' ');
      lineBuffer += clean;
      term.write(clean);
    };

    const dataDisposable = term.onData(handleInteractiveInput);

    // Subscribe to live Tauri ConPTY output stream
    const unsubStream = subscribeStream?.(session.projectId, (chunk) => {
      term.write(chunk);
    });

    // Register programmatic sender (for quick Ctrl+C or preset command injection)
    onRegisterSender?.(session.projectId, handleInteractiveInput);

    // Observe container resize (window resize or Split View toggle)
    const resizeObserver = new ResizeObserver(() => {
      safeFit();
    });
    resizeObserver.observe(container);

    return () => {
      onRegisterSender?.(session.projectId, null);
      unsubStream?.();
      resizeObserver.disconnect();
      dataDisposable.dispose();
      term.dispose();
    };
  }, [session.projectId, session.pid, shellProfile]);

  return (
    <div className="flex flex-col min-w-0 min-h-0 h-full bg-[#0B0E14]">
      {/* Compact Pane Strip — Shown only in Split View or Drawer to maximize single-pane terminal space */}
      {showPaneHeader && (
        <div className="px-3 py-1 border-b border-[#1A1F2B] bg-[#0E1117] flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                session.status === 'running' ? 'bg-emerald-400' : 'bg-slate-500'
              }`}
              aria-hidden="true"
            />
            <span className="font-medium text-slate-200 truncate">{session.projectName}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="shrink-0">PID {session.pid}</span>
            {session.command && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="text-slate-300 truncate">{session.command}</span>
              </>
            )}
          </div>
          <span className="text-slate-500 shrink-0 uppercase">{shellProfile}</span>
        </div>
      )}

      {/* Real xterm.js Canvas */}
      <div
        ref={hostRef}
        data-testid={`xterm-canvas-${session.projectId}`}
        className={`w-full px-3 py-2 ${
          mode === 'drawer' ? 'h-60' : 'flex-1 min-h-0'
        }`}
      />
    </div>
  );
}
