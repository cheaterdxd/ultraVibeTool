import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import { ShellProfile, SystemMetrics } from '../types/project';

/**
 * Official Tauri v2 IPC + Event bridge with safe Web Preview fallback.
 * In compiled Tauri desktop builds, connects xterm.js directly to real Windows ConPTY
 * and Rust sysinfo sensors.
 */

declare global {
  interface Window {
    __TAURI_INTERNALS__?: {
      invoke?: unknown;
    };
  }
}

export function isTauriDesktop(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.__TAURI_INTERNALS__?.invoke === 'function'
  );
}

export async function syncNativeDockWindow(
  collapsed: boolean,
  itemCount: number
): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  try {
    await invoke('set_dock_mode', { collapsed, itemCount });
    return true;
  } catch (error) {
    console.error('Tauri set_dock_mode failed:', error);
    return false;
  }
}

export async function launchNativeExe(
  path: string,
  args: string
): Promise<{ launched: boolean; pid?: number; error?: string }> {
  if (!isTauriDesktop()) return { launched: false };
  try {
    const pid = await invoke<number>('launch_exe', { path, args });
    return { launched: true, pid };
  } catch (error) {
    return {
      launched: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Spawns a real interactive Windows ConPTY (or Unix PTY) session inside Tauri.
 */
export async function spawnNativePtySession(params: {
  sessionId: string;
  command: string;
  workingDir: string;
  shell: ShellProfile;
  cols: number;
  rows: number;
}): Promise<{ launched: boolean; pid?: number; error?: string }> {
  if (!isTauriDesktop()) return { launched: false };
  try {
    const pid = await invoke<number>('spawn_pty_session', params);
    return { launched: true, pid };
  } catch (error) {
    return {
      launched: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function writeNativePtyInput(
  sessionId: string,
  data: string
): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  try {
    await invoke('write_pty_input', { sessionId, data });
    return true;
  } catch {
    return false;
  }
}

export async function resizeNativePtySession(
  sessionId: string,
  cols: number,
  rows: number
): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  try {
    await invoke('resize_pty_session', { sessionId, cols, rows });
    return true;
  } catch {
    return false;
  }
}

export async function closeNativePtySession(sessionId: string): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  try {
    await invoke('close_pty_session', { sessionId });
    return true;
  } catch {
    return false;
  }
}

export interface PtyOutputPayload {
  sessionId: string;
  data: string;
}

export interface PtyExitPayload {
  sessionId: string;
}

export async function listenNativePtyOutput(
  handler: (payload: PtyOutputPayload) => void
): Promise<UnlistenFn | null> {
  if (!isTauriDesktop()) return null;
  return listen<PtyOutputPayload>('pty-output', (event) => {
    handler(event.payload);
  });
}

export async function listenNativePtyExit(
  handler: (payload: PtyExitPayload) => void
): Promise<UnlistenFn | null> {
  if (!isTauriDesktop()) return null;
  return listen<PtyExitPayload>('pty-exit', (event) => {
    handler(event.payload);
  });
}

/**
 * Opens a URL inside a lightweight native WebView2 / WKWebView window (no Chrome).
 */
export async function openInAppNativeWindow(
  projectId: string,
  title: string,
  url: string
): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  try {
    await invoke('open_in_app_window', { projectId, title, url });
    return true;
  } catch (error) {
    console.error('Tauri open_in_app_window failed:', error);
    return false;
  }
}

export async function openNativeExternalUrl(url: string): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  try {
    await invoke('open_external_url', { url });
    return true;
  } catch (error) {
    console.error('Tauri open_external_url failed:', error);
    return false;
  }
}

export async function fetchNativeSystemResources(): Promise<SystemMetrics | null> {
  if (!isTauriDesktop()) return null;
  try {
    const raw = await invoke<Omit<SystemMetrics, 'source'>>('get_system_resources');
    if (!raw) return null;
    return { ...raw, source: 'native' };
  } catch {
    return null;
  }
}
