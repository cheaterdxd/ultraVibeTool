import { useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import { ActivityLog, LogAction } from '../types/project';
import { formatClockTime } from '../utils/launcher';
import { getLaunchTypeLabel } from './ProjectIconGlyph';

interface ActivityLogViewProps {
  logs: ActivityLog[];
  onClearLogs: () => Promise<void>;
}

const ACTION_LABELS: Record<LogAction, { text: string; tone: string }> = {
  start: { text: 'Khởi chạy', tone: 'text-emerald-600 dark:text-emerald-400' },
  stop: { text: 'Dừng', tone: 'text-slate-600 dark:text-slate-400' },
  open: { text: 'Mở liên kết', tone: 'text-indigo-600 dark:text-indigo-400' },
  copy: { text: 'Sao chép', tone: 'text-slate-600 dark:text-slate-300' },
  script: { text: 'Tải script', tone: 'text-slate-600 dark:text-slate-300' },
  error: { text: 'Lỗi', tone: 'text-rose-600 dark:text-rose-400' },
};

export function ActivityLogView({ logs, onClearLogs }: ActivityLogViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleClear = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    await onClearLogs();
    setConfirmClear(false);
  };

  return (
    <section aria-label="Nhật ký hoạt động" className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Nhật ký hoạt động
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {logs.length} sự kiện gần nhất
          </p>
        </div>

        {logs.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#232834] bg-white dark:bg-[#13161C] text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-900 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{confirmClear ? 'Xác nhận xóa nhật ký' : 'Xóa nhật ký'}</span>
          </button>
        )}
      </div>

      {logs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-[#232834] bg-white dark:bg-[#13161C] p-10 text-center space-y-2.5">
          <div className="w-10 h-10 mx-auto rounded-lg border border-slate-200 dark:border-[#262C39] bg-slate-50 dark:bg-[#181C24] flex items-center justify-center text-slate-400">
            <History className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Chưa có lịch sử hoạt động
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Mọi thao tác khởi chạy terminal, mở liên kết hoặc chạy tệp EXE sẽ được ghi nhận tại đây.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-[#232834] bg-white dark:bg-[#13161C] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#232834] text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 whitespace-nowrap">Thời gian</th>
                <th className="py-3 px-4 whitespace-nowrap">Dự án</th>
                <th className="py-3 px-4 whitespace-nowrap">Phương thức</th>
                <th className="py-3 px-4 whitespace-nowrap">Hành động</th>
                <th className="py-3 px-4">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E232E] text-sm">
              {logs.map((entry) => {
                const actionMeta = ACTION_LABELS[entry.action] ?? ACTION_LABELS.start;
                return (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-[#181C24] transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {formatClockTime(entry.createdAt)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {entry.projectName}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {getLaunchTypeLabel(entry.launchType)}
                    </td>
                    <td className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${actionMeta.tone}`}>
                      {actionMeta.text}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 font-mono">
                      {entry.detail}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
