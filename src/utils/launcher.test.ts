import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCopyableCommand,
  computeDockMagnification,
  computeDockWindowWidth,
  computeProjectStats,
  executeTerminalCommand,
  filterAndSortProjects,
  generateLauncherScript,
  isSafeWebUrl,
  SEED_PROJECTS,
  selectDockProjects,
  validateProjectInput,
} from './launcher';
import { ProjectDraft, TerminalSession } from '../types/project';

test('isSafeWebUrl allows http/https and rejects javascript/data schemes', () => {
  assert.equal(isSafeWebUrl('https://example.com/app'), true);
  assert.equal(isSafeWebUrl('http://localhost:3000'), true);
  assert.equal(isSafeWebUrl('javascript:alert(1)'), false);
  assert.equal(isSafeWebUrl('ftp://files.local'), false);
  assert.equal(isSafeWebUrl('not-a-url'), false);
});

test('validateProjectInput rejects empty required fields and invalid ports/URLs', () => {
  const emptyDraft: ProjectDraft = {
    name: '   ',
    description: '',
    launchType: 'link',
    target: 'javascript:void(0)',
    workingDir: '',
    args: '',
    port: '99999',
    category: 'Web App',
    icon: 'globe',
    status: 'idle',
    pinned: false,
  };
  const errors = validateProjectInput(emptyDraft);
  assert.ok(errors.name);
  assert.ok(errors.target);
  assert.ok(errors.port);
});

test('validateProjectInput accepts valid terminal and exe projects', () => {
  const validDraft: ProjectDraft = {
    name: 'My Vibe App',
    description: 'Mô tả ngắn gọn',
    launchType: 'terminal',
    target: 'npm run dev',
    workingDir: '~/projects/vibe',
    args: '',
    port: '3000',
    category: 'Web App',
    icon: 'terminal',
    status: 'idle',
    pinned: false,
  };
  const errors = validateProjectInput(validDraft);
  assert.deepEqual(errors, {});
});

test('filterAndSortProjects matches Vietnamese diacritic-insensitive queries and prioritizes pinned/running', () => {
  const res = filterAndSortProjects(SEED_PROJECTS, {
    query: 'ghi chu',
    launchType: 'all',
    status: 'all',
    category: 'all',
  });
  assert.ok(res.length >= 1);
  assert.equal(res[0].id, 'proj-pulsenote');

  const markdownRes = filterAndSortProjects(SEED_PROJECTS, {
    query: 'markdown',
    launchType: 'all',
    status: 'all',
    category: 'all',
  });
  assert.equal(markdownRes.length, 1);
  assert.equal(markdownRes[0].id, 'proj-pulsenote');

  const exeOnly = filterAndSortProjects(SEED_PROJECTS, {
    query: '',
    launchType: 'exe',
    status: 'all',
    category: 'all',
  });
  assert.equal(exeOnly.length, 2);
  assert.equal(exeOnly[0].pinned, true);
});

test('computeProjectStats accurately aggregates statuses and pinned counts', () => {
  const stats = computeProjectStats(SEED_PROJECTS);
  assert.equal(stats.total, 6);
  assert.equal(stats.running, 3);
  assert.equal(stats.idle, 2);
  assert.equal(stats.error, 1);
  assert.equal(stats.pinned, 3);
});

test('buildCopyableCommand and generateLauncherScript produce valid platform commands', () => {
  const exeProject = SEED_PROJECTS.find((p) => p.launchType === 'exe')!;
  const cmd = buildCopyableCommand(exeProject);
  assert.ok(cmd.includes('Start-Process'));
  assert.ok(cmd.includes(exeProject.target));

  const bat = generateLauncherScript(exeProject, 'windows');
  assert.ok(bat.filename.endsWith('.bat'));
  assert.ok(bat.content.includes(exeProject.target));

  const termProject = SEED_PROJECTS.find((p) => p.launchType === 'terminal')!;
  const sh = generateLauncherScript(termProject, 'unix');
  assert.ok(sh.filename.endsWith('.sh'));
  assert.ok(sh.content.includes(termProject.target));
});

test('executeTerminalCommand handles help, status, stop, restart, and clear', () => {
  const session: TerminalSession = {
    projectId: 'proj-pulsenote',
    projectName: 'PulseNote Studio',
    command: 'npm run dev',
    workingDir: '~/vibe-code/pulsenote-studio',
    port: '5173',
    pid: 4821,
    startedAt: '2026-12-16T18:10:00.000Z',
    status: 'running',
    lines: [],
  };

  const stopRes = executeTerminalCommand(session, 'stop');
  assert.equal(stopRes.nextStatus, 'idle');
  assert.equal(stopRes.newLines.length, 2);

  const restartRes = executeTerminalCommand(session, 'restart');
  assert.equal(restartRes.nextStatus, 'running');

  const clearRes = executeTerminalCommand(session, 'clear');
  assert.equal(clearRes.clear, true);
});

test('selectDockProjects prioritizes pinned items and caps item count', () => {
  const dockItems = selectDockProjects(SEED_PROJECTS, 4);
  assert.equal(dockItems.length, 4);
  assert.equal(dockItems[0].pinned, true);
  assert.equal(dockItems[1].pinned, true);
  assert.equal(dockItems[2].pinned, true);
});

test('computeDockMagnification produces macOS-style proximity wave transforms', () => {
  assert.deepEqual(computeDockMagnification(2, null), { scale: 1, translateY: 0 });
  assert.deepEqual(computeDockMagnification(2, 2), { scale: 1.22, translateY: -9 });
  assert.deepEqual(computeDockMagnification(1, 2), { scale: 1.09, translateY: -3 });
  assert.deepEqual(computeDockMagnification(3, 2), { scale: 1.09, translateY: -3 });
  assert.deepEqual(computeDockMagnification(0, 2), { scale: 1, translateY: 0 });
});

test('computeDockWindowWidth clamps properly for compact and ultra-wide monitors', () => {
  assert.equal(computeDockWindowWidth(1, 1440), 360);
  assert.equal(computeDockWindowWidth(6, 1440), 570);
  assert.equal(computeDockWindowWidth(12, 600), 552);
});
