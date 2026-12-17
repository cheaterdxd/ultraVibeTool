import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import { VibeProject, WebViewTab } from '../types/project';
import { isSafeWebUrl } from '../utils/launcher';

interface InAppWebViewProps {
  tabs: WebViewTab[];
  activeProjectId: string | null;
  linkProjects: VibeProject[];
  onSelectTab: (projectId: string) => void;
  onCloseTab: (projectId: string) => void;
  onReloadTab: (projectId: string) => void;
  onOpenProjectInView: (project: VibeProject) => void;
  onOpenAdHocUrl: (url: string) => void;
}

export function InAppWebView({
  tabs,
  activeProjectId,
  linkProjects,
  onSelectTab,
  onCloseTab,
  onReloadTab,
  onOpenProjectInView,
  onOpenAdHocUrl,
}: InAppWebViewProps) {
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const activeTab =
    tabs.find((t) => t.projectId === activeProjectId) ?? tabs[0] ?? null;

  const handleOpenCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlInput.trim();
    const normalized =
      raw && !raw.startsWith('http://') && !raw.startsWith('https://')
        ? `https://${raw}`
        : raw;

    if (!isSafeWebUrl(normalized)) {
      setUrlError('Vui lòng nhập URL hợp lệ (http:// hoặc https://).');
      return;
    }

    setUrlError(null);
    onOpenAdHocUrl(normalized);
    setUrlInput('');
  };

  const handleCopyUrl = async () => {
    if (!activeTab) return;
    try {
      await navigator.clipboard.writeText(activeTab.url);
    } catch {
      // Ignore headless clipboard restriction
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <section
      aria-label="Trình duyệt WebView tích hợp trong ứng dụng"
      data-testid="in-app-webview-container"
      className="flex-1 min-h-0 h-full rounded-xl border border-slate-200 dark:border-[#232834] bg-white dark:bg-[#13161C] overflow-hidden flex flex-col"
    >
      <h1 className="sr-only">WebView tích hợp</h1>

      {/* Single Unified 40px Top Bar: Tabs + Inline Omnibox + Minimal Actions */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-2.5 py-1.5 border-b border-slate-200 dark:border-[#212633] bg-slate-50/90 dark:bg-[#121620] shrink-0">
        {/* Left: Tabs (when open) */}
        {tabs.length > 0 && (
          <div className="flex items-center gap-1 overflow-x-auto min-w-0 max-w-full sm:max-w-[42%]">
            {tabs.map((tab) => {
              const selected = activeTab && tab.projectId === activeTab.projectId;
              return (
                <div
                  key={tab.projectId}
                  title={tab.url}
                  className={`inline-flex items-center gap-1 pl-2.5 pr-1 h-7 rounded-md text-xs font-medium transition-colors shrink-0 ${
                    selected
                      ? 'bg-white dark:bg-[#202736] text-slate-950 dark:text-white border border-slate-200 dark:border-[#2E3648]'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-[#181D29]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTab(tab.projectId)}
                    className="inline-flex items-center gap-1.5 max-w-[140px] truncate cursor-pointer focus-visible:outline-none"
                  >
                    <Globe className="w-3 h-3 text-indigo-500 shrink-0" aria-hidden="true" />
                    <span className="truncate">{tab.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCloseTab(tab.projectId)}
                    aria-label={`Đóng tab ${tab.title}`}
                    title="Đóng tab này"
                    className="inline-flex items-center justify-center w-4 h-4 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#2E374B] cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Center: Compact Inline URL Omnibox */}
        <form
          onSubmit={handleOpenCustomUrl}
          className="flex items-center gap-1.5 flex-1 min-w-[200px]"
        >
          <label htmlFor="webview-quick-url" className="sr-only">
            Nhập URL mở nhanh trong WebView
          </label>
          <input
            id="webview-quick-url"
            type="text"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (urlError) setUrlError(null);
            }}
            placeholder={activeTab ? activeTab.url : 'Nhập URL (http://localhost:5173 hoặc https://...) rồi nhấn Enter'}
            className="flex-1 min-w-0 h-7 px-2.5 font-mono text-xs rounded-md border border-slate-200 dark:border-[#272F40] bg-white dark:bg-[#0B0E14] text-slate-950 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            title="Mở địa chỉ URL trong tab WebView mới"
            className="inline-flex items-center gap-1 h-7 px-2.5 text-xs font-medium rounded-md bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Mở</span>
          </button>
        </form>

        {/* Right: Minimal Icon Controls (only when a tab is active) */}
        {activeTab && (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onReloadTab(activeTab.projectId)}
              aria-label={`Tải lại ${activeTab.title}`}
              title="Tải lại trang hiện tại"
              className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#1E232E] cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleCopyUrl}
              aria-label="Sao chép địa chỉ URL"
              title="Sao chép địa chỉ URL hiện tại"
              className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#1E232E] cursor-pointer"
            >
              {copiedUrl ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
            {isSafeWebUrl(activeTab.url) && (
              <a
                href={activeTab.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Mở ${activeTab.title} ngoài trình duyệt`}
                title="Mở ngoài trình duyệt nếu trang chặn nhúng iframe"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#1E232E]"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>

      {urlError && (
        <div
          role="alert"
          className="px-3 py-1 border-b border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-600 dark:text-rose-400 shrink-0"
        >
          {urlError}
        </div>
      )}

      {/* Full-Height Workspace Body */}
      {!activeTab ? (
        <div className="flex-1 min-h-0 p-8 flex flex-col items-center justify-center text-center gap-4">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-[#262C39] bg-slate-50 dark:bg-[#181C24] flex items-center justify-center text-slate-500 dark:text-slate-400">
            <Globe className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Chưa có ứng dụng web nào đang mở
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Chọn nhanh một dự án Open Link bên dưới hoặc nhập URL vào thanh phía trên để mở trong khung gọn nhẹ.
            </p>
          </div>
          {linkProjects.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {linkProjects.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onOpenProjectInView(proj)}
                  className="inline-flex items-center gap-2 h-8 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#2A303E] bg-slate-50 dark:bg-[#181C24] text-slate-800 dark:text-slate-100 hover:border-indigo-500 transition-colors cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                  <span>{proj.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-0 w-full bg-white dark:bg-[#0B0D11]">
          <iframe
            key={`${activeTab.projectId}-${activeTab.reloadKey}`}
            src={activeTab.url}
            title={`Ứng dụng nhúng ${activeTab.title}`}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            referrerPolicy="no-referrer"
            className="w-full h-full border-0 bg-white"
          />
        </div>
      )}
    </section>
  );
}
