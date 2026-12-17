import React from 'react';
import { Plus } from 'lucide-react';
import { ActiveTab } from '../types/project';

interface AppHeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onAddProject: () => void;
  statusSlot?: React.ReactNode;
}

export function AppHeader({
  activeTab,
  onSelectTab,
  onAddProject,
  statusSlot,
}: AppHeaderProps) {
  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'apps', label: 'Ứng dụng' },
    { id: 'webview', label: 'WebView' },
    { id: 'terminal', label: 'Terminal' },
    { id: 'logs', label: 'Nhật ký' },
  ];

  const isWorkspaceCanvas = activeTab === 'terminal' || activeTab === 'webview';

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/90 dark:border-white/[0.08] bg-[#FAFAFA]/88 dark:bg-[#09090B]/88 backdrop-blur-md shrink-0">
      <div
        className={`${
          isWorkspaceCanvas ? 'w-full px-3 sm:px-4' : 'max-w-[1400px] mx-auto px-3 sm:px-5'
        } h-11 flex items-center justify-between gap-2 sm:gap-4`}
      >
        {/* Left: Brand Wordmark + Divider + 4 Single-Line Nav Links */}
        <div className="flex items-center gap-2 sm:gap-5 min-w-0">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('apps');
            }}
            className="inline-flex items-center gap-1.5 sm:gap-2 font-display text-[14px] sm:text-base font-bold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded"
          >
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-violet-500 shadow-[0_0_10px_rgba(139,92,246,0.75)]"
            />
            <span>VibeDock</span>
          </a>

          <span
            aria-hidden="true"
            className="hidden sm:block h-4 w-px bg-zinc-200 dark:bg-white/[0.1] shrink-0"
          />

          <nav aria-label="Điều hướng chính" className="flex items-center gap-2 sm:gap-5">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-11 inline-flex items-center text-[11px] sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded ${
                    isActive
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 bottom-0 h-[2px] bg-gradient-to-r from-violet-500/80 via-violet-500 to-violet-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Integrated Clock · Focus Pill · System Telemetry Pill + Primary Action */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {statusSlot}
          <button
            type="button"
            onClick={onAddProject}
            aria-label="Thêm dự án"
            title="Thêm dự án mới vào VibeDock"
            className="inline-flex items-center justify-center sm:gap-1.5 w-7 h-7 sm:w-auto sm:h-7 sm:px-3 text-xs font-medium text-white bg-violet-600 hover:bg-violet-500 active:bg-violet-700 rounded-md shadow-[0_1px_12px_rgba(139,92,246,0.28)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Thêm dự án</span>
          </button>
        </div>
      </div>
    </header>
  );
}
