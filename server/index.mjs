#!/usr/bin/env node
import { execFile, spawn } from 'node:child_process';
import {
  chmodSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_URI = 'ui://flutter-manager/app.html';
const APP_HTML_PATH = process.env.FLUTTER_MANAGER_APP_HTML || join(__dirname, 'app.html');

function parseArg(prefix, fallback) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

const DEFAULT_DATA_DIR = join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'flutter-manager');
const DATA_DIR = parseArg('--data_dir=', process.env.PLUGIN_DATA || DEFAULT_DATA_DIR);
const HISTORY_PATH = join(DATA_DIR, 'history.json');
const LAUNCHING_PATH = join(DATA_DIR, 'launching.json');
const ACTIVE_WORKSPACE_PATH = join(DATA_DIR, 'active-workspace.json');
const DEVICES_CACHE_PATH = join(DATA_DIR, 'devices-cache.json');
const LOGS_DIR = join(DATA_DIR, 'logs');
mkdirSync(LOGS_DIR, { recursive: true });

// Track sessions recently launched (persisted so CLI/HUD/MCP share state)
function loadLaunches() {
  const raw = loadJson(LAUNCHING_PATH, { items: {} });
  return new Map(Object.entries(raw?.items || {}));
}

function saveLaunches(map) {
  saveJsonAtomic(LAUNCHING_PATH, {
    updatedAt: new Date().toISOString(),
    items: Object.fromEntries(map.entries()),
  });
}

function loadActiveWorkspace() {
  const raw = loadJson(ACTIVE_WORKSPACE_PATH, null);
  if (!raw || typeof raw !== 'object') return null;
  if (raw.flutterProject?.cwd && !existsSync(raw.flutterProject.cwd)) {
    return { ...raw, flutterProject: null };
  }
  return raw;
}

function makeCleanFlutterEnv(flutterBin) {
  const env = { ...process.env };
  for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy']) {
    delete env[k];
  }
  const extraPath = [dirname(flutterBin), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin'];
  env.PATH = `${extraPath.join(':')}:${env.PATH || ''}`;
  return env;
}

export async function listFlutterDevices(forceRefresh = false) {
  const cached = loadJson(DEVICES_CACHE_PATH, null);
  if (!forceRefresh && cached?.updatedAt && Array.isArray(cached.devices)) {
    const age = Date.now() - Date.parse(cached.updatedAt);
    if (age >= 0 && age < 25_000) {
      return cached;
    }
  }
  const flutterBin = resolveFlutterBin();
  try {
    const { stdout } = await execFileAsync(flutterBin, ['devices', '--machine'], {
      env: makeCleanFlutterEnv(flutterBin),
      timeout: 15000,
      maxBuffer: 2 * 1024 * 1024,
    });
    const rawOut = stdout.trim();
    const startIdx = rawOut.indexOf('[');
    const parsed = JSON.parse(startIdx >= 0 ? rawOut.slice(startIdx) : '[]');
    const devices = (Array.isArray(parsed) ? parsed : [])
      .filter((d) => d && d.isSupported !== false)
      .map((d) => ({
        id: String(d.id || ''),
        name: String(d.name || d.id || 'Device'),
        targetPlatform: String(d.targetPlatform || ''),
        emulator: Boolean(d.emulator),
        sdk: String(d.sdk || ''),
      }));
    const payload = { devices, updatedAt: new Date().toISOString() };
    saveJsonAtomic(DEVICES_CACHE_PATH, payload);
    return payload;
  } catch {
    return cached?.devices ? cached : { devices: [], updatedAt: new Date().toISOString() };
  }
}

function loadJson(path, fallback) {
  try {
    if (!existsSync(path)) return fallback;
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

function saveJsonAtomic(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
  try {
    chmodSync(tmp, 0o600);
  } catch {}
  renameSync(tmp, path);
}

function loadHistory() {
  const raw = loadJson(HISTORY_PATH, { entries: [] });
  return Array.isArray(raw?.entries) ? raw.entries : [];
}

function saveHistory(entries) {
  saveJsonAtomic(HISTORY_PATH, {
    version: 1,
    updatedAt: new Date().toISOString(),
    entries: entries.slice(0, 30),
  });
}

function contractHome(fullPath) {
  if (!fullPath) return '';
  const home = homedir();
  if (fullPath === home) return '~';
  if (fullPath.startsWith(`${home}/`)) return `~/${fullPath.slice(home.length + 1)}`;
  return fullPath;
}

function extractFlag(cmd, names) {
  for (const name of names) {
    const eqRe = new RegExp(`(?:^|\\s)${name}=([^\\s]+)`);
    const eqMatch = cmd.match(eqRe);
    if (eqMatch) return eqMatch[1];
    const spRe = new RegExp(`(?:^|\\s)${name}\\s+([^\\s-]+(?:[^\\s]*))`);
    const spMatch = cmd.match(spRe);
    if (spMatch) return spMatch[1];
  }
  return '';
}

function extractRepeatedFlags(cmd, flagName) {
  const out = [];
  const re = new RegExp(`(?:^|\\s)${flagName}(?:=|\\s+)([^\\s]+)`, 'g');
  let m;
  while ((m = re.exec(cmd)) !== null) {
    if (m[1]) out.push(m[1]);
  }
  return out;
}

function extractAppName(cmd) {
  const m = cmd.match(/--app-name=(.+?)(?:\s+--[a-z-]+|$)/);
  return m ? m[1].trim() : '';
}

function parseAppNameMeta(appName) {
  const deviceMatch = appName.match(/Device:\s*([^-]+?)(?:\s*-|$)/i);
  const pkgMatch = appName.match(/Package:\s*(.+?)$/i);
  return {
    deviceName: deviceMatch ? deviceMatch[1].trim() : '',
    packageName: pkgMatch ? pkgMatch[1].trim() : '',
  };
}

function normalizeVmUri(uri) {
  if (!uri) return '';
  let u = uri.trim();
  if (u.startsWith('ws://')) u = `http://${u.slice(5)}`;
  if (u.startsWith('wss://')) u = `https://${u.slice(6)}`;
  if (u.endsWith('/ws')) u = u.slice(0, -2);
  if (!u.endsWith('/')) u += '/';
  return u;
}

function makeHistoryKey({ cwd, targetRelative, deviceId, deviceName, mode, flavor }) {
  return [
    cwd || '',
    targetRelative || 'lib/main.dart',
    deviceId || deviceName || 'default',
    mode || 'debug',
    flavor || '',
  ].join('::');
}

function safeFileSlug(str) {
  return String(str || 'session')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 80);
}

function resolveFlutterBin() {
  const candidates = [
    process.env.FLUTTER_BIN,
    '/opt/homebrew/bin/flutter',
    '/opt/homebrew/share/flutter/bin/flutter',
    '/usr/local/bin/flutter',
    join(homedir(), 'flutter', 'bin', 'flutter'),
    join(homedir(), 'fvm', 'default', 'bin', 'flutter'),
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return 'flutter';
}

function isPidAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readLogTail(logPath, maxLines = 4) {
  try {
    if (!logPath || !existsSync(logPath)) return '';
    const text = readFileSync(logPath, 'utf8');
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.slice(-maxLines).join('\n');
  } catch {
    return '';
  }
}

async function getCwds(pids) {
  const map = new Map();
  if (!pids.length) return map;
  try {
    const { stdout } = await execFileAsync(
      'lsof',
      ['-a', '-d', 'cwd', '-Fn', '-p', pids.join(',')],
      { timeout: 1500, maxBuffer: 1024 * 1024 },
    );
    let currentPid = null;
    for (const line of stdout.split('\n')) {
      if (line.startsWith('p')) {
        currentPid = Number(line.slice(1));
      } else if (line.startsWith('n') && currentPid) {
        map.set(currentPid, line.slice(1));
      }
    }
  } catch {}
  return map;
}

async function vmRpc(vmServiceUri, method, params = {}, timeoutMs = 1200) {
  const base = normalizeVmUri(vmServiceUri);
  if (!base) throw new Error('No VM Service URI available');
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) qs.set(k, String(v));
  }
  const url = `${base}${method}${qs.toString() ? `?${qs.toString()}` : ''}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    throw new Error(`VM Service HTTP ${res.status} on ${method}`);
  }
  const data = await res.json();
  if (data.error) {
    const msg = data.error.data?.details || data.error.message || JSON.stringify(data.error);
    throw new Error(msg);
  }
  return data.result;
}

async function probeVmService(vmServiceUri) {
  const info = {
    vmConnected: false,
    operatingSystem: '',
    isolateId: '',
    isolateName: '',
    paused: false,
    pauseKind: '',
    inspectorAvailable: false,
    inspectorEnabled: false,
  };
  if (!vmServiceUri) return info;
  try {
    const vm = await vmRpc(vmServiceUri, 'getVM', {}, 900);
    info.vmConnected = true;
    info.operatingSystem = vm?.operatingSystem || '';
    const isolates = Array.isArray(vm?.isolates) ? vm.isolates : [];
    const mainIso = isolates.find((i) => i.name === 'main') || isolates[0];
    if (!mainIso?.id) return info;

    info.isolateId = mainIso.id;
    info.isolateName = mainIso.name || 'main';

    const iso = await vmRpc(vmServiceUri, 'getIsolate', { isolateId: mainIso.id }, 900);
    const kind = iso?.pauseEvent?.kind || '';
    info.pauseKind = kind;
    info.paused = Boolean(kind && kind.startsWith('Pause'));

    const rpcs = Array.isArray(iso?.extensionRPCs) ? iso.extensionRPCs : [];
    info.inspectorAvailable = rpcs.includes('ext.flutter.inspector.show');
    if (info.inspectorAvailable) {
      try {
        const insp = await vmRpc(
          vmServiceUri,
          'ext.flutter.inspector.show',
          { isolateId: mainIso.id },
          700,
        );
        info.inspectorEnabled = insp?.enabled === 'true' || insp?.enabled === true;
      } catch {}
    }
  } catch {}
  return info;
}

function upsertHistoryFromSessions(sessions) {
  const entries = loadHistory();
  const byKey = new Map(entries.map((e) => [e.key, e]));
  let changed = false;
  const now = new Date().toISOString();

  for (const s of sessions) {
    if (s.kind !== 'run' || !s.cwd) continue;
    const prev = byKey.get(s.historyKey);
    const next = {
      key: s.historyKey,
      name: s.name,
      packageName: s.packageName,
      cwd: s.cwd,
      cwdShort: s.cwdShort,
      target: s.target || '',
      targetRelative: s.targetRelative || 'lib/main.dart',
      deviceId: s.deviceId || '',
      deviceName: s.deviceName || s.deviceId || 'Default Device',
      operatingSystem: s.operatingSystem || prev?.operatingSystem || '',
      mode: s.mode || 'debug',
      flavor: s.flavor || '',
      dartDefines: s.dartDefines || [],
      lastSeenAt: now,
      lastLaunchedAt: prev?.lastLaunchedAt || now,
    };
    if (
      !prev ||
      prev.name !== next.name ||
      prev.deviceName !== next.deviceName ||
      prev.operatingSystem !== next.operatingSystem ||
      prev.target !== next.target ||
      !prev.lastSeenAt ||
      Date.now() - Date.parse(prev.lastSeenAt) > 60_000
    ) {
      byKey.set(s.historyKey, next);
      changed = true;
    }
  }

  const merged = Array.from(byKey.values()).sort(
    (a, b) => Date.parse(b.lastSeenAt || b.lastLaunchedAt || 0) - Date.parse(a.lastSeenAt || a.lastLaunchedAt || 0),
  );
  if (changed) saveHistory(merged);
  return merged;
}

export async function discoverFlutterProcesses() {
  const { stdout } = await execFileAsync('ps', ['-eo', 'pid=,ppid=,etime=,command='], {
    timeout: 2000,
    maxBuffer: 4 * 1024 * 1024,
  });

  const allProcs = [];
  const ppidMap = new Map();
  for (const rawLine of stdout.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = line.match(/^(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/);
    if (!m) continue;
    const proc = {
      pid: Number(m[1]),
      ppid: Number(m[2]),
      etime: m[3],
      command: m[4],
    };
    allProcs.push(proc);
    ppidMap.set(proc.pid, proc.ppid);
  }

  const runProcs = allProcs.filter(
    (p) =>
      p.command.includes('flutter_tools.snapshot') &&
      /(?:\s|^)(?:run|attach)(?:\s|$)/.test(p.command.split('flutter_tools.snapshot')[1] || ''),
  );
  const ddsProcs = allProcs.filter(
    (p) => p.command.includes('development-service') && p.command.includes('--vm-service-uri='),
  );

  const runByPid = new Map(runProcs.map((p) => [p.pid, p]));
  const ddsByRunPid = new Map();
  const orphanDds = [];

  for (const dds of ddsProcs) {
    let cur = dds.ppid;
    let matchedRunPid = null;
    for (let depth = 0; depth < 6 && cur > 1; depth += 1) {
      if (runByPid.has(cur)) {
        matchedRunPid = cur;
        break;
      }
      cur = ppidMap.get(cur) || 0;
    }
    if (matchedRunPid) {
      ddsByRunPid.set(matchedRunPid, dds);
    } else {
      orphanDds.push(dds);
    }
  }

  const cwds = await getCwds(runProcs.map((p) => p.pid));

  const rawSessions = [];
  for (const run of runProcs) {
    const dds = ddsByRunPid.get(run.pid) || null;
    const cmd = run.command;
    const afterSnap = cmd.split('flutter_tools.snapshot')[1] || '';
    const isAttach = /\battach\b/.test(afterSnap);
    const deviceId = extractFlag(cmd, ['-d', '--device-id']);
    const target = extractFlag(cmd, ['--target', '-t']);
    const flavor = extractFlag(cmd, ['--flavor']);
    const dartDefines = extractRepeatedFlags(cmd, '--dart-define');
    const devtoolsAddr =
      (dds ? extractFlag(dds.command, ['--devtools-server-address']) : '') ||
      extractFlag(cmd, ['--devtools-server-address']);
    const vmServiceUri = dds ? normalizeVmUri(extractFlag(dds.command, ['--vm-service-uri'])) : '';
    const appName = dds ? extractAppName(dds.command) : '';
    const { deviceName, packageName } = parseAppNameMeta(appName);
    const cwd = cwds.get(run.pid) || '';
    const mode = cmd.includes('--release')
      ? 'release'
      : cmd.includes('--profile')
        ? 'profile'
        : 'debug';

    const targetRelative =
      target && cwd && target.startsWith(cwd)
        ? relative(cwd, target)
        : target
          ? target.split('/').slice(-2).join('/')
          : 'lib/main.dart';

    const fallbackName =
      packageName ||
      (cwd ? basename(cwd) : '') ||
      (target ? basename(dirname(dirname(target))) : '') ||
      `flutter-${run.pid}`;

    const historyKey = makeHistoryKey({
      cwd,
      targetRelative,
      deviceId,
      deviceName,
      mode,
      flavor,
    });

    rawSessions.push({
      id: `pid-${run.pid}`,
      historyKey,
      pid: run.pid,
      ddsPid: dds ? dds.pid : null,
      kind: isAttach ? 'attach' : 'run',
      mode,
      flavor,
      dartDefines,
      machineMode: cmd.includes('--machine'),
      name: fallbackName,
      packageName: packageName || fallbackName,
      deviceName: deviceName || deviceId || 'Default Device',
      deviceId,
      target,
      targetRelative,
      cwd,
      cwdShort: contractHome(cwd),
      uptime: String(run.etime || '').trim(),
      vmServiceUri,
      devtoolsServerAddress: devtoolsAddr,
      devtoolsUrl:
        devtoolsAddr && vmServiceUri
          ? `${devtoolsAddr.replace(/\/$/, '')}/?uri=${encodeURIComponent(vmServiceUri)}`
          : '',
    });
  }

  for (const dds of orphanDds) {
    const vmServiceUri = normalizeVmUri(extractFlag(dds.command, ['--vm-service-uri']));
    const devtoolsAddr = extractFlag(dds.command, ['--devtools-server-address']);
    const appName = extractAppName(dds.command);
    const { deviceName, packageName } = parseAppNameMeta(appName);
    rawSessions.push({
      id: `dds-${dds.pid}`,
      historyKey: '',
      pid: null,
      ddsPid: dds.pid,
      kind: 'dds',
      mode: 'debug',
      flavor: '',
      dartDefines: [],
      machineMode: false,
      name: packageName || `flutter-dds-${dds.pid}`,
      packageName: packageName || `dds-${dds.pid}`,
      deviceName: deviceName || 'Attached Device',
      deviceId: '',
      target: '',
      targetRelative: '',
      cwd: '',
      cwdShort: '',
      uptime: String(dds.etime || '').trim(),
      vmServiceUri,
      devtoolsServerAddress: devtoolsAddr,
      devtoolsUrl:
        devtoolsAddr && vmServiceUri
          ? `${devtoolsAddr.replace(/\/$/, '')}/?uri=${encodeURIComponent(vmServiceUri)}`
          : '',
    });
  }

  const enriched = await Promise.all(
    rawSessions.map(async (s) => {
      const vm = await probeVmService(s.vmServiceUri);
      return {
        ...s,
        ...vm,
        canSignal: Boolean(s.pid),
        canDebug: Boolean(vm.vmConnected && vm.isolateId),
        canStep: Boolean(vm.vmConnected && vm.isolateId && vm.paused),
      };
    }),
  );

  enriched.sort((a, b) => (b.pid || b.ddsPid || 0) - (a.pid || a.ddsPid || 0));

  const runningKeys = new Set(enriched.map((p) => p.historyKey).filter(Boolean));
  const historyRaw = upsertHistoryFromSessions(enriched);

  // Clean up completed or dead recent launches
  const recentLaunches = loadLaunches();
  let launchesChanged = false;
  const launching = [];
  for (const [key, info] of recentLaunches.entries()) {
    if (runningKeys.has(key)) {
      recentLaunches.delete(key);
      launchesChanged = true;
      continue;
    }
    const alive = isPidAlive(info.pid);
    const ageMs = Date.now() - info.startedAt;
    if (!alive && ageMs > 15_000) {
      recentLaunches.delete(key);
      launchesChanged = true;
      continue;
    }
    launching.push({
      ...info,
      alive,
      logTail: readLogTail(info.logPath, 3),
    });
  }
  if (launchesChanged) saveLaunches(recentLaunches);

  const launchingKeys = new Set(launching.filter((l) => l.alive).map((l) => l.key));
  const history = historyRaw.map((entry) => ({
    ...entry,
    isRunning: runningKeys.has(entry.key),
    isLaunching: launchingKeys.has(entry.key),
  }));

  return {
    processes: enriched,
    count: enriched.length,
    history,
    launching,
    updatedAt: new Date().toISOString(),
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function executeFlutterAction(args = {}) {
  const action = String(args.action || '').trim().toLowerCase();
  if (!action) throw new Error('Missing action');

  const snapshot = await discoverFlutterProcesses();
  const target =
    snapshot.processes.find((p) => args.id && p.id === args.id) ||
    snapshot.processes.find((p) => args.pid && p.pid === Number(args.pid)) ||
    snapshot.processes.find((p) => args.ddsPid && p.ddsPid === Number(args.ddsPid)) ||
    snapshot.processes.find((p) => args.vmServiceUri && p.vmServiceUri === normalizeVmUri(args.vmServiceUri)) ||
    null;

  const pid = target?.pid ?? (args.pid ? Number(args.pid) : null);
  const vmServiceUri = target?.vmServiceUri || normalizeVmUri(args.vmServiceUri || '');
  const isolateId = target?.isolateId || args.isolateId || '';
  const label = target ? `${target.name} (${target.deviceName})` : `PID ${pid || '?'}`;

  let message = '';

  if (action === 'hot_reload') {
    if (pid) {
      process.kill(pid, 'SIGUSR1');
      message = `Hot Reload (SIGUSR1) → ${label}`;
    } else if (vmServiceUri && isolateId) {
      await vmRpc(vmServiceUri, 'ext.flutter.reassemble', { isolateId }, 3000);
      message = `Reassemble → ${label}`;
    } else {
      throw new Error(`Cannot Hot Reload ${label}: no PID or VM Service`);
    }
    await sleep(150);
  } else if (action === 'hot_restart') {
    if (pid) {
      process.kill(pid, 'SIGUSR2');
      message = `Hot Restart (SIGUSR2) → ${label}`;
    } else if (vmServiceUri && isolateId) {
      await vmRpc(vmServiceUri, 'ext.flutter.reassemble', { isolateId }, 3000);
      message = `Reassemble → ${label}`;
    } else {
      throw new Error(`Cannot Hot Restart ${label}: no PID or VM Service`);
    }
    await sleep(200);
  } else if (action === 'stop') {
    if (pid) {
      process.kill(pid, 'SIGTERM');
      message = `Stopped (SIGTERM) ${label}`;
    } else if (vmServiceUri && isolateId) {
      try {
        await vmRpc(vmServiceUri, 'ext.flutter.exit', { isolateId }, 1500);
      } catch {}
      message = `Exit requested → ${label}`;
    } else {
      throw new Error(`Cannot Stop ${label}: no PID or VM Service`);
    }
    await sleep(300);
  } else if (action === 'pause') {
    if (!vmServiceUri || !isolateId) throw new Error(`VM Service not connected for ${label}`);
    await vmRpc(vmServiceUri, 'pause', { isolateId }, 2000);
    message = `Paused ${label}`;
    await sleep(120);
  } else if (action === 'resume') {
    if (!vmServiceUri || !isolateId) throw new Error(`VM Service not connected for ${label}`);
    await vmRpc(vmServiceUri, 'resume', { isolateId }, 2000);
    message = `Resumed ${label}`;
    await sleep(120);
  } else if (action === 'step_over') {
    if (!vmServiceUri || !isolateId) throw new Error(`VM Service not connected for ${label}`);
    try {
      await vmRpc(vmServiceUri, 'resume', { isolateId, step: 'OverAsyncSuspension' }, 2000);
    } catch {
      await vmRpc(vmServiceUri, 'resume', { isolateId, step: 'Over' }, 2000);
    }
    message = `Step Over → ${label}`;
    await sleep(120);
  } else if (action === 'step_into') {
    if (!vmServiceUri || !isolateId) throw new Error(`VM Service not connected for ${label}`);
    await vmRpc(vmServiceUri, 'resume', { isolateId, step: 'Into' }, 2000);
    message = `Step Into → ${label}`;
    await sleep(120);
  } else if (action === 'step_out') {
    if (!vmServiceUri || !isolateId) throw new Error(`VM Service not connected for ${label}`);
    await vmRpc(vmServiceUri, 'resume', { isolateId, step: 'Out' }, 2000);
    message = `Step Out → ${label}`;
    await sleep(120);
  } else if (action === 'toggle_inspector') {
    if (!vmServiceUri || !isolateId) throw new Error(`VM Service not connected for ${label}`);
    const nextEnabled =
      typeof args.enabled === 'boolean' ? args.enabled : !(target?.inspectorEnabled ?? false);
    await vmRpc(
      vmServiceUri,
      'ext.flutter.inspector.show',
      { isolateId, enabled: String(nextEnabled) },
      2000,
    );
    message = `Widget Inspector ${nextEnabled ? 'ON' : 'OFF'} → ${label}`;
    await sleep(100);
  } else {
    throw new Error(`Unsupported action: ${action}`);
  }

  const nextSnapshot = await discoverFlutterProcesses();
  return {
    ok: true,
    action,
    message,
    ...nextSnapshot,
  };
}

export async function launchFlutterSession(args = {}) {
  const entries = loadHistory();
  const cachedDevices = loadJson(DEVICES_CACHE_PATH, { devices: [] })?.devices || [];
  const matchedDevice = args.deviceId
    ? cachedDevices.find((d) => d.id === args.deviceId)
    : null;
  const entry =
    (args.key && entries.find((e) => e.key === args.key)) ||
    (args.cwd
      ? {
          key: makeHistoryKey({
            cwd: args.cwd,
            targetRelative: args.targetRelative || 'lib/main.dart',
            deviceId: args.deviceId || '',
            deviceName: args.deviceName || matchedDevice?.name || '',
            mode: args.mode || 'debug',
            flavor: args.flavor || '',
          }),
          name: args.name || basename(args.cwd),
          cwd: args.cwd,
          cwdShort: contractHome(args.cwd),
          target: args.target || '',
          targetRelative: args.targetRelative || 'lib/main.dart',
          deviceId: args.deviceId || '',
          deviceName: args.deviceName || matchedDevice?.name || args.deviceId || 'Default Device',
          operatingSystem: matchedDevice?.targetPlatform || '',
          mode: args.mode || 'debug',
          flavor: args.flavor || '',
          dartDefines: Array.isArray(args.dartDefines) ? args.dartDefines : [],
        }
      : null);

  if (!entry || !entry.cwd) {
    throw new Error('Launch record not found or missing working directory');
  }
  if (!existsSync(entry.cwd)) {
    throw new Error(`Project directory does not exist: ${entry.cwd}`);
  }

  const flutterBin = resolveFlutterBin();
  const runArgs = ['run'];
  if (entry.deviceId) runArgs.push('-d', entry.deviceId);
  if (entry.target && existsSync(entry.target)) {
    runArgs.push('-t', entry.target);
  } else if (entry.targetRelative && entry.targetRelative !== 'lib/main.dart') {
    runArgs.push('-t', entry.targetRelative);
  }
  if (entry.mode === 'profile') runArgs.push('--profile');
  if (entry.mode === 'release') runArgs.push('--release');
  if (entry.flavor) runArgs.push('--flavor', entry.flavor);
  for (const def of entry.dartDefines || []) {
    runArgs.push(`--dart-define=${def}`);
  }

  const env = makeCleanFlutterEnv(flutterBin);

  const logPath = join(LOGS_DIR, `${safeFileSlug(entry.name)}_${Date.now()}.log`);
  const logFd = openSync(logPath, 'w');
  let child;
  try {
    child = spawn(flutterBin, runArgs, {
      cwd: entry.cwd,
      env,
      detached: true,
      stdio: ['ignore', logFd, logFd],
    });
    child.unref();
  } finally {
    closeSync(logFd);
  }

  const recentLaunches = loadLaunches();
  recentLaunches.set(entry.key, {
    key: entry.key,
    name: entry.name,
    deviceName: entry.deviceName,
    cwd: entry.cwd,
    cwdShort: entry.cwdShort || contractHome(entry.cwd),
    pid: child.pid,
    logPath,
    startedAt: Date.now(),
  });
  saveLaunches(recentLaunches);

  // Upsert launch record into history immediately
  const nowIso = new Date().toISOString();
  const hasExisting = entries.some((e) => e.key === entry.key);
  const updatedEntries = hasExisting
    ? entries.map((e) => (e.key === entry.key ? { ...e, lastLaunchedAt: nowIso } : e))
    : [{ ...entry, lastSeenAt: nowIso, lastLaunchedAt: nowIso }, ...entries];
  saveHistory(updatedEntries);

  await sleep(350);
  const snapshot = await discoverFlutterProcesses();
  return {
    ok: true,
    launchedPid: child.pid,
    logPath,
    message: `Launching ${entry.name} (${entry.deviceName})…`,
    ...snapshot,
  };
}

export async function stopLaunchingProcess(pid) {
  const numPid = Number(pid);
  if (numPid > 0) {
    try {
      process.kill(numPid, 'SIGTERM');
    } catch {}
  }
  const recentLaunches = loadLaunches();
  for (const [key, info] of recentLaunches.entries()) {
    if (info.pid === numPid) recentLaunches.delete(key);
  }
  saveLaunches(recentLaunches);
  await sleep(200);
  const snapshot = await discoverFlutterProcesses();
  return { ok: true, message: `Cancelled launch (PID ${numPid})`, ...snapshot };
}

export async function deleteHistoryEntry(args = {}) {
  const key = String(args.key || '');
  if (!key) throw new Error('Missing history key');
  const entries = loadHistory().filter((e) => e.key !== key);
  saveHistory(entries);
  const recentLaunches = loadLaunches();
  if (recentLaunches.delete(key)) saveLaunches(recentLaunches);
  const snapshot = await discoverFlutterProcesses();
  return {
    ok: true,
    message: 'Removed launch record',
    ...snapshot,
  };
}

function formatSummary(snapshot) {
  const lines = [];
  if (!snapshot.processes.length) {
    lines.push('当前没有正在运行的 Flutter 进程。');
  } else {
    lines.push(`当前运行中的 Flutter 进程（${snapshot.count} 个）：`);
    for (const p of snapshot.processes) {
      const state = p.paused ? 'Paused' : p.vmConnected ? 'Running' : 'Signal-only';
      const os = p.operatingSystem ? ` (${p.operatingSystem})` : '';
      lines.push(
        `- **${p.name}** · ${p.deviceName}${os} · PID ${p.pid || p.ddsPid} · ${state} · ${p.cwdShort || p.targetRelative}`,
      );
    }
  }
  if (snapshot.history?.length) {
    lines.push(`\n已保存启动记录：${snapshot.history.length} 条`);
  }
  return lines.join('\n');
}

const APP_ONLY_UI = { visibility: ['app'] };

const TOOLS = [
  {
    name: 'open_flutter_manager',
    title: 'Flutter Manager',
    description:
      'Open the Flutter Manager UI with per-process 1:1 VS Code debug toolbars and launch history.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Flutter' },
          { type: 'global', title: 'Flutter' },
        ],
      },
    },
  },
  {
    name: 'list_flutter_processes',
    title: 'List Flutter Processes',
    description: 'Discover all running local Flutter processes, VM Service state, and launch history.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
    _meta: { ui: APP_ONLY_UI },
  },
  {
    name: 'flutter_action',
    title: 'Run Flutter Debug Action',
    description:
      'Execute a Flutter debug toolbar action (pause, resume, step_over, step_into, step_out, hot_reload, hot_restart, stop, toggle_inspector).',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        pid: { type: 'number' },
        ddsPid: { type: 'number' },
        vmServiceUri: { type: 'string' },
        isolateId: { type: 'string' },
        action: {
          type: 'string',
          enum: [
            'pause',
            'resume',
            'step_over',
            'step_into',
            'step_out',
            'hot_reload',
            'hot_restart',
            'stop',
            'toggle_inspector',
          ],
        },
        enabled: { type: 'boolean' },
      },
      required: ['action'],
    },
    _meta: { ui: APP_ONLY_UI },
  },
  {
    name: 'launch_flutter_session',
    title: 'Launch Flutter Session From History',
    description: 'Launch a saved Flutter run configuration in the background.',
    inputSchema: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        cwd: { type: 'string' },
        deviceId: { type: 'string' },
        target: { type: 'string' },
        mode: { type: 'string' },
      },
    },
    _meta: { ui: APP_ONLY_UI },
  },
  {
    name: 'delete_history_entry',
    title: 'Delete Launch History Entry',
    description: 'Remove a saved Flutter launch configuration from history.',
    inputSchema: {
      type: 'object',
      properties: {
        key: { type: 'string' },
      },
      required: ['key'],
    },
    _meta: { ui: APP_ONLY_UI },
  },
];

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

async function handleRequest(req) {
  const { id, method, params = {} } = req;
  try {
    if (method === 'initialize') {
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params.protocolVersion || '2025-03-26',
          capabilities: {
            tools: { listChanged: false },
            resources: { listChanged: false, subscribe: false },
          },
          serverInfo: { name: 'flutter-manager', version: '1.1.0' },
        },
      });
    }
    if (id === undefined || id === null) return;
    if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    if (method === 'resources/templates/list') {
      return send({ jsonrpc: '2.0', id, result: { resourceTemplates: [] } });
    }
    if (method === 'resources/list') {
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: APP_URI,
              name: 'Flutter Manager',
              description: 'Per-process 1:1 VS Code Flutter debug toolbars and launch history',
              mimeType: 'text/html;profile=mcp-app',
              _meta: { ui: { prefersBorder: false } },
            },
          ],
        },
      });
    }
    if (method === 'resources/read') {
      if (params.uri !== APP_URI) {
        return send({
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Unknown resource: ${params.uri}` },
        });
      }
      if (!existsSync(APP_HTML_PATH)) {
        return send({
          jsonrpc: '2.0',
          id,
          error: { code: -32603, message: `App HTML missing: ${APP_HTML_PATH}` },
        });
      }
      const html = readFileSync(APP_HTML_PATH, 'utf8');
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri: APP_URI,
              mimeType: 'text/html;profile=mcp-app',
              text: html,
              _meta: { ui: { prefersBorder: false } },
            },
          ],
        },
      });
    }
    if (method === 'tools/call') {
      const name = params.name;
      const args = params.arguments || {};
      if (name === 'open_flutter_manager' || name === 'list_flutter_processes') {
        const snapshot = await discoverFlutterProcesses();
        return send({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: formatSummary(snapshot) }],
            structuredContent: snapshot,
          },
        });
      }
      if (name === 'flutter_action') {
        const res = await executeFlutterAction(args);
        return send({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: res.message }],
            structuredContent: res,
          },
        });
      }
      if (name === 'launch_flutter_session') {
        const res = await launchFlutterSession(args);
        return send({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: res.message }],
            structuredContent: res,
          },
        });
      }
      if (name === 'delete_history_entry') {
        const res = await deleteHistoryEntry(args);
        return send({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: res.message }],
            structuredContent: res,
          },
        });
      }
      return send({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${name}` },
      });
    }
    return send({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    if (id !== undefined && id !== null) {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: `Error: ${err?.message || String(err)}` }],
          structuredContent: { ok: false, error: err?.message || String(err) },
        },
      });
    }
  }
}

async function runCli(argv) {
  const sub = (argv[0] && !argv[0].startsWith('--') ? argv[0] : 'list').toLowerCase();
  const kv = Object.fromEntries(
    argv
      .filter((a) => a.startsWith('--'))
      .map((a) => {
        const eq = a.indexOf('=');
        return eq > 0 ? [a.slice(2, eq), a.slice(eq + 1)] : [a.slice(2), 'true'];
      }),
  );
  if (sub === 'action') {
    const res = await executeFlutterAction({
      pid: kv.pid ? Number(kv.pid) : undefined,
      id: kv.id,
      action: kv.action,
      enabled: kv.enabled !== undefined ? kv.enabled === 'true' : undefined,
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (sub === 'launch') {
    const res = await launchFlutterSession({
      key: kv.key,
      cwd: kv.cwd,
      name: kv.name,
      deviceId: kv.device,
      deviceName: kv.deviceName,
      target: kv.target,
      mode: kv.mode,
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (sub === 'stop-launch') {
    const res = await stopLaunchingProcess(kv.pid);
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (sub === 'devices') {
    const res = await listFlutterDevices(kv.refresh !== 'false');
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (sub === 'status') {
    const snapshot = await discoverFlutterProcesses();
    const activeWorkspace = loadActiveWorkspace();
    const cachedDev = loadJson(DEVICES_CACHE_PATH, { devices: [], updatedAt: '' });
    const devices =
      kv['refresh-devices'] === 'true'
        ? (await listFlutterDevices(true)).devices
        : Array.isArray(cachedDev?.devices)
          ? cachedDev.devices
          : [];
    console.log(
      JSON.stringify({
        ...snapshot,
        activeWorkspace,
        devices,
      }),
    );
    return;
  }
  const snapshot = await discoverFlutterProcesses();
  if (kv.json === 'true') {
    console.log(JSON.stringify(snapshot, null, 2));
  } else {
    console.log(formatSummary(snapshot));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cliIdx = process.argv.indexOf('--cli');
  if (cliIdx >= 0) {
    runCli(process.argv.slice(cliIdx + 1)).catch((e) => {
      console.error(e?.message || e);
      process.exit(1);
    });
  } else {
    const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        handleRequest(JSON.parse(trimmed));
      } catch {}
    });
  }
}
