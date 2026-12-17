import {
  Cloud,
  LayoutGrid,
  List,
  LogOut,
  Moon,
  PanelBottomClose,
  Search,
  Sun,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { LaunchType, ProjectStatus, ViewMode } from '../types/project';
import { ProjectStats } from '../utils/launcher';

interface WorkspaceToolbarProps {
  stats: ProjectStats;
  launchFilter: 'all' | LaunchType;
  onLaunchFilterChange: (next: 'all' | LaunchType) => void;
  statusFilter: 'all' | ProjectStatus;
  onStatusFilterChange: (next: 'all' | ProjectStatus) => void;
  viewMode: ViewMode;
  onViewModeChange: (next: ViewMode) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenQuickSearch: () => void;
  onCollapseDock: () => void;
  user: User | null;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function WorkspaceToolbar({
  stats,
  launchFilter,
  onLaunchFilterChange,
  statusFilter,
  onStatusFilterChange,
  viewMode,
  onViewModeChange,
  theme,
  onToggleTheme,
  onOpenQuickSearch,
  onCollapseDock,
  user,
  authBusy,
  onSignIn,
  onSignOut,
}: WorkspaceToolbarProps) {
  const launchOptions: { id: 'all' | LaunchType; label: string }[] = [
    { id: 'all', label: 'Tất cả' },
    { id: 'terminal', label: 'Terminal' },
    { id: 'link', label: 'Open Link' },
    { id: 'exe', label: 'EXE' },
  ];

  return (
    <section aria-label="Thanh điều khiển không gian làm việc" className="space-y-3">
      {/* Clean Header Row: Breathing Title + Live Stats + Compact Icon Utilities */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="font-display text-xl sm:text-[22px] font-bold tracking-tight text-zinc-950 dark:text-zinc-50 [text-wrap:balance]">
            Không gian dự án
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
            <span>
              <strong className="font-semibold text-zinc-800 dark:text-zinc-200">{stats.total}</strong>{' '}
              app
            </span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <strong className="font-semibold">{stats.running}</strong> đang chạy
            </span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
            <span>
              <strong className="font-semibold text-zinc-700 dark:text-zinc-300">{stats.idle}</strong>{' '}
              dừng
            </span>
            {stats.error > 0 && (
              <>
                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                <span className="text-rose-600 dark:text-rose-400">
                  <strong className="font-semibold">{stats.error}</strong> lỗi
                </span>
              </>
            )}
          </div>
        </div>

        {/* Secondary Utilities: Compact Icon + Hover Tooltip Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCollapseDock}
            title="Thu gọn Dock (Alt+D)"
            aria-label="Thu gọn Dock"
            className="group relative inline-flex items-center justify-center w-8 h-8 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.16] hover:bg-zinc-50 dark:hover:bg-[#141419] hover:text-violet-600 dark:hover:text-violet-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <PanelBottomClose className="w-4 h-4" aria-hidden="true" />
            <span
              role="tooltip"
              className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 z-30 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap bg-zinc-900 dark:bg-zinc-800 text-zinc-100 border border-white/10 shadow-lg"
            >
              Thu gọn Dock (Alt+D)
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Sáng — Chuyển sang giao diện sáng' : 'Tối — Chuyển sang giao diện tối'}
            aria-label={theme === 'dark' ? 'Sáng' : 'Tối'}
            className="group relative inline-flex items-center justify-center w-8 h-8 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.16] hover:bg-zinc-50 dark:hover:bg-[#141419] hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
            <span
              role="tooltip"
              className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 z-30 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap bg-zinc-900 dark:bg-zinc-800 text-zinc-100 border border-white/10 shadow-lg"
            >
              {theme === 'dark' ? 'Chuyển giao diện Sáng' : 'Chuyển giao diện Tối'}
            </span>
          </button>

          {user ? (
            <div className="inline-flex items-center gap-1.5 h-8 pl-2.5 pr-1 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114]">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 max-w-[110px] truncate">
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                title="Đăng xuất tài khoản đồng bộ"
                aria-label="Đăng xuất tài khoản đồng bộ"
                className="inline-flex items-center justify-center w-6 h-6 rounded text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              title="Đồng bộ Cloud — Đăng nhập Google để lưu danh sách dự án"
              aria-label="Đồng bộ Cloud"
              className="group relative inline-flex items-center justify-center w-8 h-8 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.16] hover:bg-zinc-50 dark:hover:bg-[#141419] hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <Cloud className="w-4 h-4" aria-hidden="true" />
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 z-30 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap bg-zinc-900 dark:bg-zinc-800 text-zinc-100 border border-white/10 shadow-lg"
              >
                {authBusy ? 'Đang kết nối...' : 'Đồng bộ Cloud'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Raycast Quick-Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onOpenQuickSearch}
          aria-label="Mở tìm kiếm nhanh bằng phím tắt Ctrl K"
          className="group flex items-center justify-between gap-2.5 w-full md:max-w-xs h-8 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] hover:border-zinc-300 dark:hover:border-white/[0.16] hover:bg-zinc-50/70 dark:hover:bg-[#141419] text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <span className="inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 truncate">
            <Search
              className="w-3.5 h-3.5 shrink-0 text-zinc-400 dark:text-zinc-500 group-hover:text-violet-500 dark:group-hover:text-violet-400 transition-colors"
              aria-hidden="true"
            />
            <span className="truncate">Tìm nhanh app, lệnh, cổng...</span>
          </span>
          <kbd className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#070709] text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
            Ctrl K
          </kbd>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Lọc theo phương thức khởi chạy"
            className="inline-flex items-center p-0.5 rounded-lg bg-zinc-200/70 dark:bg-[#111114] border border-zinc-200/60 dark:border-white/[0.08] max-w-full overflow-x-auto"
          >
            {launchOptions.map((opt) => {
              const active = launchFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onLaunchFilterChange(opt.id)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    active
                      ? 'bg-white dark:bg-white/[0.1] text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <label className="sr-only" htmlFor="status-filter-select">
            Lọc theo trạng thái
          </label>
          <select
            id="status-filter-select"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as 'all' | ProjectStatus)}
            className="h-8 px-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.16] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="running">Đang chạy</option>
            <option value="idle">Tạm dừng</option>
            <option value="error">Lỗi</option>
          </select>

          <div
            role="group"
            aria-label="Chế độ hiển thị"
            className="inline-flex items-center p-0.5 rounded-lg bg-zinc-200/70 dark:bg-[#111114] border border-zinc-200/60 dark:border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              aria-label="Hiển thị dạng lưới"
              aria-pressed={viewMode === 'grid'}
              className={`p-1 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-white/[0.1] text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              aria-label="Hiển thị dạng danh sách"
              aria-pressed={viewMode === 'list'}
              className={`p-1 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-white/[0.1] text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
