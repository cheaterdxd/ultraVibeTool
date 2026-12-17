import { useState } from 'react';
import { Check, Copy, Download, Play, Square, X } from 'lucide-react';
import { VibeProject } from '../types/project';
import { buildCopyableCommand } from '../utils/launcher';

interface ExeLauncherModalProps {
  project: VibeProject | null;
  onClose: () => void;
  onToggleRunning: (project: VibeProject) => void;
  onCopyCommand: (project: VibeProject) => void;
  onDownloadBat: (project: VibeProject) => void;
}

export function ExeLauncherModal({
  project,
  onClose,
  onToggleRunning,
  onCopyCommand,
  onDownloadBat,
}: ExeLauncherModalProps) {
  const [copied, setCopied] = useState(false);

  if (!project) return null;

  const psCommand = buildCopyableCommand(project);
  const isRunning = project.status === 'running';

  const handleCopy = () => {
    onCopyCommand(project);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exe-launcher-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#13161C] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-[#232834]">
          <div>
            <h2
              id="exe-launcher-title"
              className="font-display text-base font-semibold text-slate-950 dark:text-white"
            >
              Khởi chạy tệp EXE · {project.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Trạng thái hiện tại:{' '}
              <span
                className={
                  isRunning
                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                    : 'text-slate-700 dark:text-slate-300 font-medium'
                }
              >
                {isRunning ? 'Đang chạy' : 'Tạm dừng'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại khởi chạy EXE"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1C2029] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Đường dẫn tệp thực thi
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0D11] border border-slate-200 dark:border-[#232834] font-mono text-xs text-slate-800 dark:text-slate-200 break-all">
              {project.target}
              {project.args ? ` ${project.args}` : ''}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Lệnh PowerShell khởi chạy nhanh
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0D11] border border-slate-200 dark:border-[#232834] font-mono text-xs text-slate-700 dark:text-slate-300 break-all">
              {psCommand}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Vì trình duyệt giới hạn chạy trực tiếp tệp hệ thống cục bộ, bạn có thể tải tệp <code className="font-mono">.bat</code> để nhấp đúp mở ngay trên Windows hoặc sao chép lệnh PowerShell ở trên.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-t border-slate-200 dark:border-[#232834] bg-slate-50/70 dark:bg-[#0F1218]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#161A22] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E232E] transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Đã sao chép' : 'Chép PowerShell'}</span>
            </button>

            <button
              type="button"
              onClick={() => onDownloadBat(project)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#161A22] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E232E] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tải tệp .bat</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleRunning(project)}
            className={`inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              isRunning
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
            }`}
          >
            {isRunning ? (
              <>
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>Đánh dấu đã dừng</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đánh dấu đang chạy</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
