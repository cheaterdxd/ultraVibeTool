import { Check, Copy } from 'lucide-react';
import {
  buildAreaChartGeometry,
  EndpointProbe,
  WebPreviewKind,
} from '../utils/bentoMetrics';

interface BentoAreaChartProps {
  id: string;
  values: number[];
  strokeHex: string;
  fillTopHex: string;
  label: string;
  height?: number;
}

export function BentoAreaChart({
  id,
  values,
  strokeHex,
  fillTopHex,
  label,
  height = 58,
}: BentoAreaChartProps) {
  const width = 280;
  const { linePath, areaPath, lastX, lastY } = buildAreaChartGeometry(
    values,
    width,
    height
  );
  const gradId = `area-grad-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div className="relative rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50/90 dark:bg-[#070709] px-2.5 pt-2 pb-1 overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full h-[54px] overflow-visible block"
        role="img"
        aria-label={label}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillTopHex} stopOpacity="0.34" />
            <stop offset="65%" stopColor={fillTopHex} stopOpacity="0.09" />
            <stop offset="100%" stopColor={fillTopHex} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal reference hairlines */}
        <line
          x1="0"
          y1={Math.round(height * 0.3)}
          x2={width}
          y2={Math.round(height * 0.3)}
          stroke="currentColor"
          strokeDasharray="3 4"
          strokeWidth="0.75"
          className="text-zinc-200 dark:text-white/[0.06]"
        />
        <line
          x1="0"
          y1={Math.round(height * 0.68)}
          x2={width}
          y2={Math.round(height * 0.68)}
          stroke="currentColor"
          strokeDasharray="3 4"
          strokeWidth="0.75"
          className="text-zinc-200 dark:text-white/[0.06]"
        />

        {/* Smooth Gradient Area Fill */}
        <path d={areaPath} fill={`url(#${gradId})`} />

        {/* Zero-Filter Vector Glow Underlay */}
        <path
          d={linePath}
          fill="none"
          stroke={strokeHex}
          strokeWidth="5"
          strokeOpacity="0.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Crisp Foreground Line Stroke */}
        <path
          d={linePath}
          fill="none"
          stroke={strokeHex}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Live End-Point Beacon */}
        <circle cx={lastX} cy={lastY} r="5.5" fill={strokeHex} opacity="0.22" />
        <circle cx={lastX} cy={lastY} r="2.5" fill={strokeHex} />
      </svg>
    </div>
  );
}

interface VisualPreviewFrameProps {
  kind: WebPreviewKind;
  url: string;
  probe: EndpointProbe;
  isCopied: boolean;
  onCopyUrl: () => void;
  appName: string;
}

/**
 * Miniature stylized Sprite-Sheet Editor UI for PixelForge AI
 */
function SpriteSheetIllustration() {
  // Stylized glowing 8x7 pixel gem/bot sprite coordinates [col, row, fill]
  const pixels: [number, number, string][] = [
    [2, 0, '#C084FC'], [3, 0, '#E879F9'], [4, 0, '#E879F9'], [5, 0, '#C084FC'],
    [1, 1, '#A855F7'], [2, 1, '#F0ABFC'], [3, 1, '#F472B6'], [4, 1, '#F472B6'], [5, 1, '#F0ABFC'], [6, 1, '#A855F7'],
    [1, 2, '#7C3AED'], [2, 2, '#38BDF8'], [3, 2, '#E0F2FE'], [4, 2, '#C084FC'], [5, 2, '#38BDF8'], [6, 2, '#7C3AED'],
    [1, 3, '#6D28D9'], [2, 3, '#A855F7'], [3, 3, '#F472B6'], [4, 3, '#F472B6'], [5, 3, '#A855F7'], [6, 3, '#6D28D9'],
    [2, 4, '#8B5CF6'], [3, 4, '#E879F9'], [4, 4, '#E879F9'], [5, 4, '#8B5CF6'],
    [2, 5, '#5B21B6'], [3, 5, '#A855F7'], [4, 5, '#A855F7'], [5, 5, '#5B21B6'],
    [1, 6, '#38BDF8'], [2, 6, '#7C3AED'], [5, 6, '#7C3AED'], [6, 6, '#38BDF8'],
  ];

  return (
    <div className="relative h-[126px] w-full bg-[#09090E] overflow-hidden flex">
      {/* Subtle ambient magenta/violet studio glow behind canvas */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 52% 48%, rgba(168, 85, 247, 0.24), rgba(236, 72, 153, 0.1) 42%, transparent 72%)',
        }}
      />

      {/* Left Mini Tool Strip */}
      <div className="relative z-10 w-8 border-r border-white/[0.06] bg-[#0D0D14]/90 py-2 flex flex-col items-center gap-1.5 shrink-0">
        <span className="w-4 h-4 rounded bg-violet-500/25 border border-violet-400/50 flex items-center justify-center">
          <span className="w-1.5 h-1.5 rounded-xs bg-violet-300" />
        </span>
        <span className="w-4 h-4 rounded bg-white/[0.05] border border-white/[0.08]" />
        <span className="w-4 h-4 rounded bg-white/[0.05] border border-white/[0.08]" />
        <span className="w-4 h-4 rounded bg-pink-500/20 border border-pink-400/35 mt-auto" />
      </div>

      {/* Center Checkered Sprite Grid Canvas */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-2">
        <svg
          viewBox="0 0 120 96"
          className="w-full h-full max-w-[140px]"
          role="img"
          aria-label="Minh họa trình chỉnh sửa Sprite Sheet PixelForge AI"
        >
          {/* Pixel Grid Backdrop */}
          <rect
            x="16"
            y="8"
            width="88"
            height="78"
            rx="6"
            fill="#12121A"
            stroke="rgba(167,139,250,0.32)"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          {/* Subtle grid lines */}
          {[27, 38, 49, 60, 71, 82, 93].map((x) => (
            <line key={`vx-${x}`} x1={x} y1="8" x2={x} y2="86" stroke="rgba(255,255,255,0.04)" strokeWidth="0.7" />
          ))}
          {[19, 30, 41, 52, 63, 74].map((y) => (
            <line key={`hy-${y}`} x1="16" y1={y} x2="104" y2={y} stroke="rgba(255,255,255,0.04)" strokeWidth="0.7" />
          ))}

          {/* Glowing Pixel Sprite Blocks */}
          {pixels.map(([col, row, fill], i) => (
            <rect
              key={i}
              x={22 + col * 9.5}
              y={14 + row * 9.5}
              width="8.5"
              height="8.5"
              rx="1.5"
              fill={fill}
            />
          ))}

          {/* Corner Selection Handles */}
          <rect x="14" y="6" width="4" height="4" rx="1" fill="#C084FC" />
          <rect x="102" y="6" width="4" height="4" rx="1" fill="#C084FC" />
          <rect x="14" y="84" width="4" height="4" rx="1" fill="#F472B6" />
          <rect x="102" y="84" width="4" height="4" rx="1" fill="#F472B6" />
        </svg>
      </div>

      {/* Right Mini Sprite Frames & Palette */}
      <div className="relative z-10 w-16 border-l border-white/[0.06] bg-[#0D0D14]/85 p-2 flex flex-col justify-between shrink-0">
        <div className="space-y-1">
          <div className="text-[8px] font-mono uppercase tracking-wider text-zinc-500">
            Frames
          </div>
          <div className="h-5 rounded border border-violet-400/50 bg-violet-500/15 flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-xs bg-gradient-to-br from-violet-400 to-pink-400" />
          </div>
          <div className="h-5 rounded border border-white/[0.07] bg-white/[0.03] flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-xs bg-violet-500/40" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <span className="h-2.5 rounded-xs bg-violet-400" />
          <span className="h-2.5 rounded-xs bg-pink-400" />
          <span className="h-2.5 rounded-xs bg-sky-400" />
        </div>
      </div>
    </div>
  );
}

/**
 * Miniature SQL ERD Node Diagram SVG for SchemaMap Live
 */
function SchemaErdIllustration({ healthy }: { healthy: boolean }) {
  const accent = '#38BDF8';
  const secondary = '#22D3EE';

  return (
    <div
      className="relative h-[126px] w-full bg-[#080A10] overflow-hidden flex items-center justify-center"
      style={{
        backgroundImage:
          'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
        backgroundSize: '12px 12px',
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(14, 165, 233, 0.18), transparent 72%)',
        }}
      />

      <svg
        viewBox="0 0 320 120"
        className="relative z-10 w-full h-full px-2"
        role="img"
        aria-label="Minh họa sơ đồ thực thể SQL ERD của SchemaMap Live"
      >
        {/* Zero-Filter Glowing Curved Relation Lines */}
        <path
          d="M 102 44 C 136 44, 144 30, 182 30"
          fill="none"
          stroke={accent}
          strokeWidth="4.5"
          strokeOpacity="0.2"
        />
        <path
          d="M 102 44 C 136 44, 144 30, 182 30"
          fill="none"
          stroke={accent}
          strokeWidth="1.6"
        />
        <path
          d="M 102 64 C 142 64, 148 86, 182 86"
          fill="none"
          stroke={secondary}
          strokeWidth="4"
          strokeOpacity="0.16"
        />
        <path
          d="M 102 64 C 142 64, 148 86, 182 86"
          fill="none"
          stroke={secondary}
          strokeWidth="1.5"
          strokeDasharray="4 2.5"
        />
        <circle cx="102" cy="44" r="2.5" fill={accent} />
        <circle cx="182" cy="30" r="2.5" fill={accent} />
        <circle cx="102" cy="64" r="2.5" fill={secondary} />
        <circle cx="182" cy="86" r="2.5" fill={secondary} />

        {/* Table Node 1: users */}
        <g transform="translate(14, 22)">
          <rect
            width="88"
            height="68"
            rx="7"
            fill="#111520"
            stroke="rgba(56,189,248,0.4)"
            strokeWidth="1"
          />
          <rect width="88" height="19" rx="7" fill="rgba(56,189,248,0.16)" />
          <text x="8" y="13" fill="#E0F2FE" fontSize="8.5" fontFamily="monospace" fontWeight="700">
            users
          </text>
          <text x="8" y="32" fill="#38BDF8" fontSize="7.5" fontFamily="monospace">
            PK id: uuid
          </text>
          <text x="8" y="45" fill="#94A3B8" fontSize="7.5" fontFamily="monospace">
            email: text
          </text>
          <text x="8" y="58" fill="#94A3B8" fontSize="7.5" fontFamily="monospace">
            role: enum
          </text>
        </g>

        {/* Table Node 2: projects */}
        <g transform="translate(182, 10)">
          <rect
            width="120"
            height="48"
            rx="7"
            fill="#111520"
            stroke="rgba(56,189,248,0.35)"
            strokeWidth="1"
          />
          <rect width="120" height="17" rx="7" fill="rgba(56,189,248,0.14)" />
          <text x="8" y="11.5" fill="#E0F2FE" fontSize="8" fontFamily="monospace" fontWeight="700">
            projects
          </text>
          <text x="8" y="29" fill="#38BDF8" fontSize="7.5" fontFamily="monospace">
            FK owner_id → users
          </text>
          <text x="8" y="41" fill="#94A3B8" fontSize="7.5" fontFamily="monospace">
            port: int · status
          </text>
        </g>

        {/* Table Node 3: migrations */}
        <g transform="translate(182, 66)">
          <rect
            width="120"
            height="44"
            rx="7"
            fill="#111520"
            stroke={healthy ? 'rgba(34,211,238,0.32)' : 'rgba(251,113,133,0.4)'}
            strokeWidth="1"
          />
          <rect
            width="120"
            height="16"
            rx="7"
            fill={healthy ? 'rgba(34,211,238,0.12)' : 'rgba(251,113,133,0.16)'}
          />
          <text x="8" y="11" fill="#F1F5F9" fontSize="8" fontFamily="monospace" fontWeight="700">
            migrations
          </text>
          <text x="8" y="28" fill="#94A3B8" fontSize="7.5" fontFamily="monospace">
            version: v042_init
          </text>
          <text x="8" y="38" fill={accent} fontSize="7.5" fontFamily="monospace">
            {healthy ? 'synced · 3 tables' : 'reconnect :4173...'}
          </text>
        </g>
      </svg>
    </div>
  );
}

/**
 * Fallback Stylized Miniature Web App Dashboard Preview
 */
function GenericWebAppIllustration() {
  return (
    <div className="relative h-[126px] w-full bg-[#090B10] overflow-hidden p-3 flex gap-2.5">
      <div className="w-12 rounded-lg border border-white/[0.06] bg-white/[0.02] p-1.5 space-y-1.5 shrink-0">
        <div className="h-2 w-7 rounded bg-sky-400/50" />
        <div className="h-1.5 w-full rounded bg-white/[0.08]" />
        <div className="h-1.5 w-4/5 rounded bg-white/[0.06]" />
        <div className="h-1.5 w-3/5 rounded bg-white/[0.06]" />
      </div>
      <div className="flex-1 flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-1.5">
          <div className="h-8 rounded-md border border-sky-400/20 bg-sky-500/10" />
          <div className="h-8 rounded-md border border-violet-400/20 bg-violet-500/10" />
          <div className="h-8 rounded-md border border-emerald-400/20 bg-emerald-500/10" />
        </div>
        <div className="flex-1 rounded-md border border-white/[0.06] bg-white/[0.02] p-2 flex items-end gap-1.5">
          {[36, 58, 44, 78, 62, 90, 72].map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t bg-gradient-to-t from-sky-500/40 to-cyan-300/70"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function VisualPreviewFrame({
  kind,
  url,
  probe,
  isCopied,
  onCopyUrl,
  appName,
}: VisualPreviewFrameProps) {
  return (
    <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-900 dark:bg-[#070709] overflow-hidden shadow-inner">
      {/* Mini Browser Top Chrome */}
      <div className="h-7 px-2.5 bg-zinc-900/95 dark:bg-[#0D0D12] border-b border-white/[0.06] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-2 h-2 rounded-full bg-rose-400/70 shrink-0" aria-hidden="true" />
          <span className="w-2 h-2 rounded-full bg-amber-400/70 shrink-0" aria-hidden="true" />
          <span className="w-2 h-2 rounded-full bg-emerald-400/70 shrink-0" aria-hidden="true" />
          <code
            title={url}
            className="ml-1.5 font-mono text-[10.5px] text-zinc-400 truncate"
          >
            {url.replace(/^https?:\/\//, '')}
          </code>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`font-mono text-[10px] font-medium tabular-nums ${
              probe.healthy ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {probe.healthy ? `${probe.latencyMs}ms · 200` : probe.statusText}
          </span>
          <button
            type="button"
            onClick={onCopyUrl}
            aria-label={`Sao chép URL ${appName}`}
            title="Sao chép nhanh URL"
            className="inline-flex items-center justify-center w-5 h-5 rounded text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            {isCopied ? (
              <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-3 h-3" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Stylized Miniature App Preview Canvas */}
      {kind === 'sprite' && <SpriteSheetIllustration />}
      {kind === 'erd' && <SchemaErdIllustration healthy={probe.healthy} />}
      {kind === 'webapp' && <GenericWebAppIllustration />}
    </div>
  );
}
