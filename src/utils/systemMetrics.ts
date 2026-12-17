import { SystemMetrics, VibeProject } from '../types/project';

/**
 * Formats seconds into compact Vietnamese uptime or focus timer strings.
 */
export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatUptime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hours > 0) return `${hours}g ${mins}p`;
  return `${mins}p`;
}

/**
 * Computes a deterministic, realistic browser-mode estimate based on active running projects
 * and available navigator hardware hints when running outside Tauri Desktop.
 */
export function estimateBrowserSystemMetrics(
  runningCount: number,
  tick: number,
  hardwareHints?: { cores?: number; deviceMemoryGb?: number; jsHeapUsedMb?: number }
): SystemMetrics {
  const cpuCores = Math.max(2, hardwareHints?.cores ?? 8);
  const memoryTotalGb = Math.max(4, hardwareHints?.deviceMemoryGb ?? 16);

  // Subtle natural wave + active workspace workload
  const wave = Math.sin(tick * 0.7) * 2.4 + Math.cos(tick * 0.35) * 1.4;
  const baseCpu = 6 + runningCount * 5.2 + wave;
  const cpuPercent = Math.round(Math.max(2, Math.min(96, baseCpu)) * 10) / 10;

  const heapGb = hardwareHints?.jsHeapUsedMb ? hardwareHints.jsHeapUsedMb / 1024 : 0.18;
  const baseMem = Math.min(
    memoryTotalGb * 0.88,
    memoryTotalGb * 0.28 + runningCount * 0.42 + heapGb + Math.sin(tick * 0.4) * 0.08
  );
  const memoryUsedGb = Math.round(Math.max(0.8, baseMem) * 10) / 10;
  const memoryPercent = Math.round((memoryUsedGb / memoryTotalGb) * 100);

  return {
    cpuPercent,
    memoryUsedGb,
    memoryTotalGb,
    memoryPercent: Math.max(5, Math.min(98, memoryPercent)),
    diskUsedPercent: 54,
    cpuCores,
    uptimeSeconds: tick * 2,
    source: 'browser',
  };
}

/**
 * Estimates per-app memory footprint (MB) for the process breakdown table.
 */
export function estimateAppMemoryMb(project: VibeProject): number {
  if (project.status !== 'running') return 0;
  if (project.launchType === 'terminal') return 145 + (project.name.length % 5) * 18;
  if (project.launchType === 'exe') return 190 + (project.name.length % 4) * 24;
  return 68 + (project.name.length % 4) * 14;
}

/**
 * Builds an SVG polyline points string for a bounded 0-100 percentage history series.
 */
export function buildSparklinePoints(
  values: number[],
  width: number,
  height: number
): string {
  if (values.length === 0) return '';
  if (values.length === 1) {
    const y = height - (Math.max(0, Math.min(100, values[0])) / 100) * height;
    return `0,${y.toFixed(1)} ${width},${y.toFixed(1)}`;
  }

  const step = width / (values.length - 1);
  return values
    .map((val, idx) => {
      const clamped = Math.max(0, Math.min(100, val));
      const x = idx * step;
      const y = height - (clamped / 100) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/**
 * Formats Vietnamese date & time pieces for the Workspace Date/Time Bar.
 */
export function formatWorkspaceDateTime(date: Date): {
  time: string;
  dateLabel: string;
} {
  const time = date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const dateLabel = date.toLocaleDateString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return { time, dateLabel };
}
