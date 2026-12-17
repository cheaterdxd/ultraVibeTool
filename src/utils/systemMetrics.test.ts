import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSparklinePoints,
  estimateAppMemoryMb,
  estimateBrowserSystemMetrics,
  formatDurationClock,
  formatUptime,
} from './systemMetrics';
import { SEED_PROJECTS } from './launcher';

test('formatDurationClock formats focus timer seconds cleanly', () => {
  assert.equal(formatDurationClock(1500), '25:00');
  assert.equal(formatDurationClock(65), '01:05');
  assert.equal(formatDurationClock(-5), '00:00');
});

test('formatUptime formats minutes and hours cleanly', () => {
  assert.equal(formatUptime(180), '3p');
  assert.equal(formatUptime(3720), '1g 2p');
});

test('estimateBrowserSystemMetrics scales with running project count within valid bounds', () => {
  const low = estimateBrowserSystemMetrics(0, 1, { cores: 8, deviceMemoryGb: 16 });
  const high = estimateBrowserSystemMetrics(5, 1, { cores: 8, deviceMemoryGb: 16 });

  assert.equal(low.source, 'browser');
  assert.equal(low.cpuCores, 8);
  assert.equal(low.memoryTotalGb, 16);
  assert.ok(high.cpuPercent > low.cpuPercent);
  assert.ok(high.memoryUsedGb > low.memoryUsedGb);
  assert.ok(high.cpuPercent <= 96 && low.cpuPercent >= 2);
});

test('estimateAppMemoryMb returns zero for stopped apps and positive MB for running apps', () => {
  const running = SEED_PROJECTS.find((p) => p.status === 'running')!;
  const idle = SEED_PROJECTS.find((p) => p.status === 'idle')!;
  assert.ok(estimateAppMemoryMb(running) > 0);
  assert.equal(estimateAppMemoryMb(idle), 0);
});

test('buildSparklinePoints builds valid SVG coordinates clamped to 0..100', () => {
  const pts = buildSparklinePoints([0, 50, 100], 100, 40);
  assert.equal(pts, '0.0,40.0 50.0,20.0 100.0,0.0');
  assert.equal(buildSparklinePoints([], 100, 40), '');
});
