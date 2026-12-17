import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAgentPreset,
  executePreviewPtyLine,
  inferInitialPreviewState,
  sanitizeSshTarget,
  trimTerminalTextBuffer,
} from './ptySession';

test('sanitizeSshTarget accepts valid SSH targets and rejects shell injection', () => {
  assert.equal(sanitizeSshTarget('dev@192.168.1.10'), 'dev@192.168.1.10');
  assert.equal(sanitizeSshTarget('root@prod.server -p 2222'), 'root@prod.server -p 2222');
  assert.equal(sanitizeSshTarget('dev@box; rm -rf /'), null);
  assert.equal(sanitizeSshTarget('dev@box && calc'), null);
  assert.equal(sanitizeSshTarget(''), null);
});

test('buildAgentPreset generates expected commands for codex, claude, agy, and ssh-claude', () => {
  assert.equal(buildAgentPreset('codex').command, 'codex');
  assert.equal(buildAgentPreset('claude').command, 'claude');
  assert.equal(buildAgentPreset('agy').command, 'agy');
  assert.equal(
    buildAgentPreset('ssh-claude', 'dev@gpu-box').command,
    'ssh -t dev@gpu-box "claude"'
  );
  // Invalid SSH input falls back cleanly to safe default
  assert.equal(
    buildAgentPreset('ssh-claude', 'bad;whoami').command,
    'ssh -t dev@vibe-box "claude"'
  );
});

test('executePreviewPtyLine supports SSH into remote host then launching claude CLI and exiting cleanly', () => {
  const initial = inferInitialPreviewState('cmd', 'C:\\VibeProjects', '').state;

  const sshRes = executePreviewPtyLine('ssh dev@gpu-node', initial);
  assert.equal(sshRes.nextState.sshHost, 'dev@gpu-node');
  assert.equal(sshRes.nextState.activeAgent, null);

  const claudeRes = executePreviewPtyLine('claude', sshRes.nextState);
  assert.equal(claudeRes.nextState.sshHost, 'dev@gpu-node');
  assert.equal(claudeRes.nextState.activeAgent, 'claude');

  const exitAgent = executePreviewPtyLine('exit', claudeRes.nextState);
  assert.equal(exitAgent.nextState.activeAgent, null);
  assert.equal(exitAgent.nextState.sshHost, 'dev@gpu-node');

  const exitSsh = executePreviewPtyLine('exit', exitAgent.nextState);
  assert.equal(exitSsh.nextState.sshHost, null);
});

test('trimTerminalTextBuffer enforces strict upper memory cap', () => {
  const trimmed = trimTerminalTextBuffer('abcdef', 'ghijkl', 8);
  assert.equal(trimmed, 'efghijkl');
  assert.equal(trimmed.length, 8);
});
