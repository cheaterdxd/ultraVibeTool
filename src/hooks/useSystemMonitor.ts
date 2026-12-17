import { useCallback, useEffect, useRef, useState } from 'react';
import { SystemMetrics } from '../types/project';
import { estimateBrowserSystemMetrics } from '../utils/systemMetrics';
import { fetchNativeSystemResources } from '../utils/tauriBridge';

const DEFAULT_FOCUS_SECONDS = 25 * 60;
const HISTORY_LENGTH = 24;

function readBrowserHardwareHints(): {
  cores?: number;
  deviceMemoryGb?: number;
  jsHeapUsedMb?: number;
} {
  if (typeof navigator === 'undefined') return {};
  const nav = navigator as Navigator & { deviceMemory?: number };
  const perf = performance as Performance & {
    memory?: { usedJSHeapSize?: number };
  };
  return {
    cores: nav.hardwareConcurrency,
    deviceMemoryGb: nav.deviceMemory,
    jsHeapUsedMb: perf.memory?.usedJSHeapSize
      ? Math.round(perf.memory.usedJSHeapSize / (1024 * 1024))
      : undefined,
  };
}

export function useSystemMonitor(runningCount: number, dockCollapsed = false) {
  const [sampleTick, setSampleTick] = useState<number>(1);
  const [sampleTime, setSampleTime] = useState<Date>(() => new Date());
  const [metrics, setMetrics] = useState<SystemMetrics>(() =>
    estimateBrowserSystemMetrics(runningCount, 1, readBrowserHardwareHints())
  );
  const [cpuHistory, setCpuHistory] = useState<number[]>(() => {
    const hints = readBrowserHardwareHints();
    return Array.from({ length: 12 }, (_, idx) =>
      estimateBrowserSystemMetrics(runningCount, idx + 1, hints).cpuPercent
    );
  });
  const [memHistory, setMemHistory] = useState<number[]>(() => {
    const hints = readBrowserHardwareHints();
    return Array.from({ length: 12 }, (_, idx) =>
      estimateBrowserSystemMetrics(runningCount, idx + 1, hints).memoryPercent
    );
  });

  // Focus sprint timer (25:00) — interval runs ONLY when focusActive is true
  const [focusSeconds, setFocusSeconds] = useState<number>(DEFAULT_FOCUS_SECONDS);
  const [focusActive, setFocusActive] = useState<boolean>(false);

  const runningRef = useRef(runningCount);
  runningRef.current = runningCount;
  const tickRef = useRef(12);

  // Only tick every 1s when Pomodoro focus timer is actively running (0 idle wakeups)
  useEffect(() => {
    if (!focusActive) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setFocusSeconds((prev) => {
        if (prev <= 1) {
          setFocusActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [focusActive]);

  // Low-overhead system resource polling (4s active / 8s collapsed, paused when hidden)
  useEffect(() => {
    let active = true;

    const sample = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      tickRef.current += 1;
      const nativeMetrics = await fetchNativeSystemResources();
      if (!active) return;

      const next =
        nativeMetrics ??
        estimateBrowserSystemMetrics(
          runningRef.current,
          tickRef.current,
          readBrowserHardwareHints()
        );

      setSampleTick(tickRef.current);
      setSampleTime(new Date());
      setMetrics(next);
      setCpuHistory((prev) => [...prev, next.cpuPercent].slice(-HISTORY_LENGTH));
      setMemHistory((prev) => [...prev, next.memoryPercent].slice(-HISTORY_LENGTH));
    };

    void sample();
    const interval = window.setInterval(() => {
      void sample();
    }, dockCollapsed ? 8000 : 4000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [dockCollapsed]);

  const toggleFocusTimer = useCallback(() => {
    setFocusSeconds((prev) => (prev === 0 ? DEFAULT_FOCUS_SECONDS : prev));
    setFocusActive((prev) => !prev);
  }, []);

  const resetFocusTimer = useCallback(() => {
    setFocusActive(false);
    setFocusSeconds(DEFAULT_FOCUS_SECONDS);
  }, []);

  return {
    sampleTick,
    sampleTime,
    metrics,
    cpuHistory,
    memHistory,
    focusSeconds,
    focusActive,
    toggleFocusTimer,
    resetFocusTimer,
  };
}
