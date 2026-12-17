import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  CornerDownLeft,
  Globe,
  Maximize2,
  Moon,
  PanelBottomClose,
  Play,
  Plus,
  Search,
  Square,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import { VibeProject } from '../types/project';
import { filterAndSortProjects } from '../utils/launcher';
import { getCategoryBadgeStyle } from '../utils/bentoMetrics';
import { getLaunchTypeLabel, ProjectIconGlyph } from './ProjectIconGlyph';

interface QuickSearchPaletteProps {
  open: boolean;
  projects: VibeProject[];
  theme: 'dark' | 'light';
  dockCollapsed: boolean;
  onClose: () => void;
  onLaunchProject: (project: VibeProject) => void;
  onStopProject: (project: VibeProject) => void;
  onOpenConsole: (project: VibeProject) => void;
  onAddProject: () => void;
  onToggleTheme: () => void;
  onToggleDockMode: () => void;
  onOpenWebViewTab: () => void;
  onOpenTerminalTab: () => void;
  onStopAllRunning: () => void;
}

type PaletteEntry =
  | { kind: 'project'; id: string; project: VibeProject }
  | {
      kind: 'command';
      id: string;
      label: string;
      hint: string;
      icon: 'plus' | 'theme' | 'dock' | 'webview' | 'terminal' | 'stop';
      run: () => void;
    };

export function QuickSearchPalette({
  open,
  projects,
  theme,
  dockCollapsed,
  onClose,
  onLaunchProject,
  onStopProject,
  onOpenConsole,
  onAddProject,
  onToggleTheme,
  onToggleDockMode,
  onOpenWebViewTab,
  onOpenTerminalTab,
  onStopAllRunning,
}: QuickSearchPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const matchedProjects = filterAndSortProjects(projects, {
      query,
      launchType: 'all',
      status: 'all',
      category: 'all',
    }).slice(0, 8);

    const projectItems: PaletteEntry[] = matchedProjects.map((project) => ({
      kind: 'project',
      id: `proj-${project.id}`,
      project,
    }));

    const runningCount = projects.filter((p) => p.status === 'running').length;
    const allCommands: PaletteEntry[] = [
      {
        kind: 'command',
        id: 'cmd-add',
        label: 'Thêm dự án mới',
        hint: 'Tạo lối tắt terminal, link hoặc exe',
        icon: 'plus',
        run: onAddProject,
      },
      {
        kind: 'command',
        id: 'cmd-dock',
        label: dockCollapsed ? 'Mở rộng màn hình quản trị' : 'Thu gọn thành thanh Dock nổi',
        hint: 'Phím tắt Alt+D · Chuyển chế độ Extend / Collapse',
        icon: 'dock',
        run: onToggleDockMode,
      },
      {
        kind: 'command',
        id: 'cmd-theme',
        label: theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối',
        hint: 'Đổi Dark / Light mode',
        icon: 'theme',
        run: onToggleTheme,
      },
      {
        kind: 'command',
        id: 'cmd-webview',
        label: 'Mở WebView tích hợp',
        hint: 'Mở ứng dụng web gọn nhẹ không cần Chrome',
        icon: 'webview',
        run: onOpenWebViewTab,
      },
      {
        kind: 'command',
        id: 'cmd-terminal',
        label: 'Mở màn hình Terminal',
        hint: 'Quản lý đa phiên PowerShell / CMD / WSL',
        icon: 'terminal',
        run: onOpenTerminalTab,
      },
    ];

    if (runningCount > 0) {
      allCommands.push({
        kind: 'command',
        id: 'cmd-stop-all',
        label: `Dừng tất cả dự án đang chạy (${runningCount})`,
        hint: 'Đưa toàn bộ về trạng thái Sẵn sàng khởi chạy',
        icon: 'stop',
        run: onStopAllRunning,
      });
    }

    const q = query.trim().toLowerCase();
    const filteredCommands = q
      ? allCommands.filter(
          (c) =>
            c.kind === 'command' &&
            (c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q))
        )
      : allCommands;

    return [...projectItems, ...filteredCommands];
  }, [
    projects,
    query,
    theme,
    dockCollapsed,
    onAddProject,
    onToggleTheme,
    onToggleDockMode,
    onOpenWebViewTab,
    onOpenTerminalTab,
    onStopAllRunning,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const executeEntry = (entry: PaletteEntry) => {
    onClose();
    if (entry.kind === 'project') {
      if (entry.project.launchType === 'terminal' && entry.project.status === 'running') {
        onOpenConsole(entry.project);
      } else {
        onLaunchProject(entry.project);
      }
    } else {
      entry.run();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (entries.length ? (prev + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (entries.length ? (prev - 1 + entries.length) % entries.length : 0));
    } else if (e.key === 'Enter' && entries[activeIndex]) {
      e.preventDefault();
      executeEntry(entries[activeIndex]);
    }
  };

  const firstCommandIdx = entries.findIndex((e) => e.kind === 'command');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh ứng dụng và lệnh"
      data-testid="command-palette"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[11vh] px-4 bg-black/65 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-zinc-200 dark:border-white/[0.12] bg-white/95 dark:bg-[#111114]/92 backdrop-blur-xl shadow-[0_28px_72px_rgba(0,0,0,0.48)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Raycast Top Input Row */}
        <div className="flex items-center gap-3 px-4 h-14 border-b border-zinc-200/80 dark:border-white/[0.08]">
          <Search className="w-4 h-4 text-violet-500 shrink-0" aria-hidden="true" />
          <label htmlFor="quick-search-input" className="sr-only">
            Tìm nhanh dự án hoặc lệnh
          </label>
          <input
            ref={inputRef}
            id="quick-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhanh app, cổng :3001, lệnh, hoặc thao tác nhanh..."
            className="flex-1 bg-transparent text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#070709] text-zinc-500 dark:text-zinc-400">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tìm kiếm nhanh"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[56vh] overflow-y-auto p-2" role="listbox" aria-label="Kết quả tìm kiếm">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Không tìm thấy dự án hay lệnh phù hợp với &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {entries.map((entry, idx) => {
                const selected = idx === activeIndex;
                const showCommandHeader = idx === firstCommandIdx;

                if (entry.kind === 'project') {
                  const p = entry.project;
                  const badgeStyle = getCategoryBadgeStyle(p);
                  const isRunning = p.status === 'running';

                  return (
                    <li
                      key={entry.id}
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl transition-colors ${
                        selected
                          ? 'bg-violet-500/12 dark:bg-violet-500/15 ring-1 ring-inset ring-violet-500/30'
                          : 'hover:bg-zinc-100/70 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => executeEntry(entry)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer focus:outline-none"
                      >
                        <div
                          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${badgeStyle.containerClass}`}
                        >
                          <ProjectIconGlyph icon={p.icon} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-medium text-zinc-950 dark:text-zinc-100 truncate">
                              {p.name}
                            </span>
                            {isRunning && (
                              <span
                                className="inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400 ring-2 ring-emerald-400/20 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            {p.port && (
                              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                                :{p.port}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {getLaunchTypeLabel(p.launchType)} ·{' '}
                            <span className="font-mono">{p.target}</span>
                          </div>
                        </div>
                      </button>

                      {/* Direct Raycast Quick Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        {p.launchType === 'link' ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onLaunchProject(p);
                            }}
                            className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#070709] text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-violet-500/40 hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                          >
                            <AppWindow className="w-3 h-3" aria-hidden="true" />
                            <span>WebView</span>
                          </button>
                        ) : p.launchType === 'terminal' && isRunning ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenConsole(p);
                            }}
                            className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#070709] text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-violet-500/40 hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                          >
                            <Terminal className="w-3 h-3" aria-hidden="true" />
                            <span>Console</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onLaunchProject(p);
                            }}
                            className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#070709] text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-violet-500/40 hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                            <span>Chạy</span>
                          </button>
                        )}

                        {isRunning && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onStopProject(p);
                            }}
                            aria-label={`Dừng ${p.name}`}
                            className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-rose-200 dark:border-rose-500/25 bg-rose-50/70 dark:bg-rose-500/10 text-[11px] font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
                          >
                            <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                            <span>Dừng</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                }

                return (
                  <React.Fragment key={entry.id}>
                    {showCommandHeader && (
                      <li
                        aria-hidden="true"
                        className="px-2.5 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500"
                      >
                        Lệnh nhanh hệ thống
                      </li>
                    )}
                    <li role="option" aria-selected={selected}>
                      <button
                        type="button"
                        onClick={() => executeEntry(entry)}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl transition-colors cursor-pointer ${
                          selected
                            ? 'bg-violet-500/12 dark:bg-violet-500/15 ring-1 ring-inset ring-violet-500/30 text-zinc-950 dark:text-white'
                            : 'hover:bg-zinc-100/70 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-100 dark:bg-[#070709] flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0">
                            {entry.icon === 'plus' && <Plus className="w-4 h-4" aria-hidden="true" />}
                            {entry.icon === 'dock' &&
                              (dockCollapsed ? (
                                <Maximize2 className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <PanelBottomClose className="w-4 h-4" aria-hidden="true" />
                              ))}
                            {entry.icon === 'theme' &&
                              (theme === 'dark' ? (
                                <Sun className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <Moon className="w-4 h-4" aria-hidden="true" />
                              ))}
                            {entry.icon === 'webview' && (
                              <Globe className="w-4 h-4" aria-hidden="true" />
                            )}
                            {entry.icon === 'terminal' && (
                              <Terminal className="w-4 h-4" aria-hidden="true" />
                            )}
                            {entry.icon === 'stop' && (
                              <Square className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0 text-left">
                            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {entry.label}
                            </div>
                            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                              {entry.hint}
                            </div>
                          </div>
                        </div>
                        <CornerDownLeft className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
                      </button>
                    </li>
                  </React.Fragment>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Shortcut Legend */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-zinc-200/80 dark:border-white/[0.08] text-[11px] text-zinc-500 dark:text-zinc-400 bg-zinc-50/80 dark:bg-[#070709]/80">
          <div className="flex items-center gap-3 font-mono">
            <span>↑↓ Chọn</span>
            <span>Enter Thực thi</span>
            <span>Esc Đóng</span>
          </div>
          <span className="font-mono text-zinc-400 dark:text-zinc-500">Ctrl+K / /</span>
        </div>
      </div>
    </div>
  );
}
