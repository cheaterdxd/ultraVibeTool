import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  LaunchType,
  PROJECT_CATEGORIES,
  PROJECT_ICONS,
  ProjectCategory,
  ProjectDraft,
  ProjectIcon,
  ProjectStatus,
  VibeProject,
} from '../types/project';
import { ProjectValidationErrors, validateProjectInput } from '../utils/launcher';
import { ProjectIconGlyph } from './ProjectIconGlyph';

interface ProjectFormModalProps {
  open: boolean;
  editingProject: VibeProject | null;
  onClose: () => void;
  onSave: (draft: ProjectDraft, editingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const EMPTY_DRAFT: ProjectDraft = {
  name: '',
  description: '',
  launchType: 'terminal',
  target: '',
  workingDir: '',
  args: '',
  port: '',
  category: 'Web App',
  icon: 'terminal',
  status: 'idle',
  pinned: false,
};

export function ProjectFormModal({
  open,
  editingProject,
  onClose,
  onSave,
  onDelete,
}: ProjectFormModalProps) {
  const [draft, setDraft] = useState<ProjectDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<ProjectValidationErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setConfirmDelete(false);
    setSaving(false);
    if (editingProject) {
      setDraft({
        name: editingProject.name,
        description: editingProject.description,
        launchType: editingProject.launchType,
        target: editingProject.target,
        workingDir: editingProject.workingDir,
        args: editingProject.args,
        port: editingProject.port,
        category: editingProject.category,
        icon: editingProject.icon,
        status: editingProject.status,
        pinned: editingProject.pinned,
      });
    } else {
      setDraft(EMPTY_DRAFT);
    }
  }, [open, editingProject]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateProjectInput(draft);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setSaving(true);
    try {
      await onSave(draft, editingProject?.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingProject || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    try {
      await onDelete(editingProject.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const targetMeta =
    draft.launchType === 'terminal'
      ? { label: 'Lệnh Terminal', placeholder: 'npm run dev' }
      : draft.launchType === 'link'
        ? { label: 'Đường dẫn URL', placeholder: 'https://localhost:5173 hoặc https://app.dev' }
        : { label: 'Đường dẫn tệp EXE', placeholder: 'C:\\VibeApps\\MyTool\\MyTool.exe' };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#13161C] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#232834]">
          <h2
            id="project-form-title"
            className="font-display text-base font-semibold text-slate-950 dark:text-white"
          >
            {editingProject ? 'Chỉnh sửa dự án' : 'Thêm dự án Vibe Code mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng biểu mẫu dự án"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1C2029] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Project Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="field-project-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Tên dự án <span className="text-rose-500">*</span>
            </label>
            <input
              id="field-project-name"
              type="text"
              maxLength={BLUEPRINT_LIMITS.NAME_MAX}
              value={draft.name}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, name: e.target.value }));
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="Ví dụ: VibeDocs Studio"
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {errors.name && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {errors.name}
              </p>
            )}
          </div>

          {/* Launch Method Segmented Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Phương thức khởi chạy
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'terminal', label: 'Terminal' },
                  { id: 'link', label: 'Open Link' },
                  { id: 'exe', label: 'Khởi chạy EXE' },
                ] as { id: LaunchType; label: string }[]
              ).map((opt) => {
                const active = draft.launchType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setDraft((prev) => ({ ...prev, launchType: opt.id }));
                      if (errors.target) setErrors((prev) => ({ ...prev, target: undefined }));
                    }}
                    aria-pressed={active}
                    className={`h-10 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Command / URL / Exe Path */}
          <div className="space-y-1.5">
            <label
              htmlFor="field-project-target"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {targetMeta.label} <span className="text-rose-500">*</span>
            </label>
            <input
              id="field-project-target"
              type="text"
              maxLength={BLUEPRINT_LIMITS.TARGET_MAX}
              value={draft.target}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, target: e.target.value }));
                if (errors.target) setErrors((prev) => ({ ...prev, target: undefined }));
              }}
              placeholder={targetMeta.placeholder}
              className="w-full h-10 px-3 font-mono text-xs rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {errors.target && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {errors.target}
              </p>
            )}
          </div>

          {/* Conditional Secondary Field: Working Dir (Terminal) or CLI Args (EXE) */}
          {draft.launchType === 'terminal' && (
            <div className="space-y-1.5">
              <label
                htmlFor="field-project-workdir"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Thư mục làm việc (tùy chọn)
              </label>
              <input
                id="field-project-workdir"
                type="text"
                maxLength={BLUEPRINT_LIMITS.WORKING_DIR_MAX}
                value={draft.workingDir}
                onChange={(e) => setDraft((prev) => ({ ...prev, workingDir: e.target.value }))}
                placeholder="~/vibe-code/my-app"
                className="w-full h-10 px-3 font-mono text-xs rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {draft.launchType === 'exe' && (
            <div className="space-y-1.5">
              <label
                htmlFor="field-project-args"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Tham số khởi chạy (tùy chọn)
              </label>
              <input
                id="field-project-args"
                type="text"
                maxLength={BLUEPRINT_LIMITS.ARGS_MAX}
                value={draft.args}
                onChange={(e) => setDraft((prev) => ({ ...prev, args: e.target.value }))}
                placeholder="--tray --port=3000"
                className="w-full h-10 px-3 font-mono text-xs rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="field-project-desc"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Mô tả ngắn
            </label>
            <textarea
              id="field-project-desc"
              rows={2}
              maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
              value={draft.description}
              onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Mô tả chức năng chính của ứng dụng..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          {/* 3-Column Meta: Category, Status, Port */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="field-project-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Danh mục
              </label>
              <select
                id="field-project-category"
                value={draft.category}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, category: e.target.value as ProjectCategory }))
                }
                className="w-full h-10 px-3 text-xs rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {PROJECT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="field-project-status"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Trạng thái
              </label>
              <select
                id="field-project-status"
                value={draft.status}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, status: e.target.value as ProjectStatus }))
                }
                className="w-full h-10 px-3 text-xs rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="idle">Tạm dừng</option>
                <option value="running">Đang chạy</option>
                <option value="error">Lỗi</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="field-project-port"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Cổng (tùy chọn)
              </label>
              <input
                id="field-project-port"
                type="text"
                inputMode="numeric"
                maxLength={BLUEPRINT_LIMITS.PORT_MAX}
                value={draft.port}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, port: e.target.value }));
                  if (errors.port) setErrors((prev) => ({ ...prev, port: undefined }));
                }}
                placeholder="5173"
                className="w-full h-10 px-3 font-mono text-xs rounded-lg border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {errors.port && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.port}
                </p>
              )}
            </div>
          </div>

          {/* Icon Picker + Pin Checkbox */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Biểu tượng
              </span>
              <div className="flex items-center gap-1.5">
                {PROJECT_ICONS.map((icon) => {
                  const selected = draft.icon === icon;
                  return (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, icon: icon as ProjectIcon }))}
                      aria-label={`Chọn biểu tượng ${icon}`}
                      aria-pressed={selected}
                      className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                          : 'border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#0B0D11] text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <ProjectIconGlyph icon={icon} className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer pt-3 sm:pt-5">
              <input
                type="checkbox"
                checked={draft.pinned}
                onChange={(e) => setDraft((prev) => ({ ...prev, pinned: e.target.checked }))}
                className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 accent-indigo-600"
              />
              <span>Ghim lên đầu menu</span>
            </label>
          </div>

          {/* Footer Actions inside Form */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-[#232834]">
            <div>
              {editingProject && onDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{confirmDelete ? 'Nhấn lại để xác nhận xóa' : 'Xóa dự án'}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2A303E] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1C2029] transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Đang lưu...' : editingProject ? 'Lưu thay đổi' : 'Tạo dự án'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
