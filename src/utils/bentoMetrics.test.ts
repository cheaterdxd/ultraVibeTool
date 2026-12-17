import test from 'node:test';
import assert from 'node:assert/strict';
import { VibeProject } from '../types/project';
import {
  assignBentoColumnSpans,
  assignMissionBentoLayout,
  buildAreaChartGeometry,
  buildProcessSparklineSeries,
  buildSimulatedLiveLogs,
  computeFocusProgressPercent,
  estimateApiRequestsPerSec,
  estimateAppCpuPercent,
  estimateEndpointProbe,
  getCategoryBadgeStyle,
  getVisualPreviewKind,
  partitionProjectsIntoTiers,
} from './bentoMetrics';

function makeProject(overrides: Partial<VibeProject>): VibeProject {
  return {
    id: 'p1',
    name: 'Demo',
    description: 'Desc',
    launchType: 'terminal',
    target: 'npm run dev',
    workingDir: '~/demo',
    args: '',
    port: '5173',
    category: 'Web App',
    icon: 'terminal',
    status: 'running',
    pinned: false,
    launchCount: 10,
    lastLaunchedAt: new Date().toISOString(),
    ...overrides,
  };
}

test('partitionProjectsIntoTiers splits active vs standby and keeps pinned first', () => {
  const list = [
    makeProject({ id: 'idle-1', status: 'idle', pinned: false, launchCount: 30 }),
    makeProject({ id: 'idle-pin', status: 'idle', pinned: true, launchCount: 5 }),
    makeProject({ id: 'run-1', status: 'running', pinned: false, launchCount: 50 }),
    makeProject({ id: 'err-pin', status: 'error', pinned: true, launchCount: 2 }),
  ];

  const { active, standby } = partitionProjectsIntoTiers(list);
  assert.deepEqual(
    active.map((p) => p.id),
    ['err-pin', 'run-1']
  );
  assert.deepEqual(
    standby.map((p) => p.id),
    ['idle-pin', 'idle-1']
  );
});

test('assignMissionBentoLayout builds 4+5 (+3 widget) Row 1 and 7+5 Row 2', () => {
  const pulse = makeProject({ id: 'pulse', name: 'PulseNote Studio', launchType: 'terminal', category: 'Web App', pinned: true });
  const pixel = makeProject({ id: 'pixel', name: 'PixelForge AI', launchType: 'link', category: 'AI Tool', pinned: true });
  const api = makeProject({ id: 'api', name: 'VibeAPI Gateway', launchType: 'terminal', category: 'API' });
  const schema = makeProject({ id: 'schema', name: 'SchemaMap Live', launchType: 'link', category: 'Web App', status: 'error' });

  const layout = assignMissionBentoLayout([pulse, pixel, api, schema]);
  assert.equal(layout.row1.length, 2);
  assert.equal(layout.row1[0].project.id, 'pixel');
  assert.equal(layout.row1[0].colSpanClass, 'lg:col-span-4');
  assert.equal(layout.row1[0].previewKind, 'sprite');
  assert.equal(layout.row1[1].project.id, 'pulse');
  assert.equal(layout.row1[1].colSpanClass, 'lg:col-span-5');

  assert.equal(layout.rest.length, 2);
  assert.equal(layout.rest[0].project.id, 'api');
  assert.equal(layout.rest[0].colSpanClass, 'lg:col-span-7');
  assert.equal(layout.rest[0].variant, 'api');
  assert.equal(layout.rest[1].project.id, 'schema');
  assert.equal(layout.rest[1].colSpanClass, 'lg:col-span-5');
  assert.equal(layout.rest[1].previewKind, 'erd');
});

test('assignBentoColumnSpans pairs terminal (7 cols) with web (5 cols) cleanly into 12-col rows', () => {
  const term = makeProject({ id: 't1', launchType: 'terminal', category: 'API' });
  const web = makeProject({ id: 'w1', launchType: 'link', category: 'AI Tool' });
  const solo = makeProject({ id: 'w2', launchType: 'link', category: 'Web App' });

  const layout = assignBentoColumnSpans([term, web, solo]);
  assert.equal(layout[0].colSpanClass, 'lg:col-span-7');
  assert.equal(layout[1].colSpanClass, 'lg:col-span-5');
  assert.equal(layout[2].colSpanClass, 'lg:col-span-12');
});

test('getCategoryBadgeStyle and getVisualPreviewKind classify categories accurately', () => {
  assert.match(
    getCategoryBadgeStyle(makeProject({ category: 'AI Tool', launchType: 'link' })).containerClass,
    /violet/
  );
  assert.match(
    getCategoryBadgeStyle(makeProject({ category: 'API', launchType: 'terminal' })).containerClass,
    /emerald/
  );
  assert.match(
    getCategoryBadgeStyle(makeProject({ category: 'Web App', launchType: 'link' })).containerClass,
    /sky/
  );
  assert.match(
    getCategoryBadgeStyle(makeProject({ category: 'Desktop', launchType: 'exe' })).containerClass,
    /amber/
  );

  assert.equal(getVisualPreviewKind(makeProject({ name: 'PixelForge AI', category: 'AI Tool' })), 'sprite');
  assert.equal(getVisualPreviewKind(makeProject({ name: 'SchemaMap Live', description: 'SQL migration' })), 'erd');
  assert.equal(getVisualPreviewKind(makeProject({ name: 'Internal Docs', category: 'Web App', description: 'Docs' })), 'webapp');
});

test('area chart geometry, API HTTP logs, and telemetry estimators produce valid outputs', () => {
  const runningApi = makeProject({ id: 'api-1', category: 'API', launchType: 'terminal', status: 'running' });
  const series = buildProcessSparklineSeries(runningApi, 5);
  assert.equal(series.length, 20);
  assert.ok(series.every((n) => n >= 12 && n <= 94));

  const geom = buildAreaChartGeometry(series, 240, 56);
  assert.ok(geom.linePath.startsWith('M 0 '));
  assert.ok(geom.areaPath.endsWith('Z'));
  assert.ok(geom.lastX === 240);

  const apiLogs = buildSimulatedLiveLogs(runningApi, undefined, new Date());
  assert.equal(apiLogs.length, 3);
  assert.equal(apiLogs[0].httpMethod, 'GET');
  assert.equal(apiLogs[1].httpMethod, 'POST');

  assert.ok(estimateAppCpuPercent(runningApi, 2) > 0);
  assert.ok(estimateApiRequestsPerSec(runningApi, 2) >= 12);

  const okProbe = estimateEndpointProbe(
    makeProject({ id: 'web-1', launchType: 'link', status: 'running', port: '3001' }),
    3
  );
  assert.equal(okProbe.healthy, true);
  assert.equal(okProbe.statusCode, 200);
  assert.ok(okProbe.latencyMs >= 6);

  const errProbe = estimateEndpointProbe(
    makeProject({ id: 'web-2', launchType: 'link', status: 'error' }),
    3
  );
  assert.equal(errProbe.healthy, false);
  assert.equal(errProbe.statusCode, 502);

  assert.equal(computeFocusProgressPercent(1500, 1500), 0);
  assert.equal(computeFocusProgressPercent(750, 1500), 50);
  assert.equal(computeFocusProgressPercent(0, 1500), 100);
});
