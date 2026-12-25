#!/usr/bin/env node
import { spawn } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const HUD_BIN = join(__dirname, '..', 'hud', 'flutter-hud');

const DATA_DIR =
  process.env.PLUGIN_DATA ||
  join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'flutter-manager');
const ACTIVE_WORKSPACE_PATH = join(DATA_DIR, 'active-workspace.json');

function contractHome(fullPath) {
  if (!fullPath) return '';
  const home = homedir();
  if (fullPath === home) return '~';
  if (fullPath.startsWith(`${home}/`)) return `~/${fullPath.slice(home.length + 1)}`;
  return fullPath;
}

function parseFlutterPubspec(dir) {
  const pubspecPath = join(dir, 'pubspec.yaml');
  if (!existsSync(pubspecPath)) return null;
  try {
    const content = readFileSync(pubspecPath, 'utf8');
    if (!/(?:^|\n)\s*sdk:\s*flutter\b/m.test(content) && !/(?:^|\n)flutter:\s*(?:\n|$)/m.test(content)) {
      return null;
    }
    const nameMatch = content.match(/^(?:name)\s*:\s*['"]?([a-zA-Z0-9_.-]+)['"]?/m);
    const name = nameMatch ? nameMatch[1].trim() : basename(dir);
    const mainDart = join(dir, 'lib', 'main.dart');
    return {
      name,
      cwd: dir,
      cwdShort: contractHome(dir),
      target: existsSync(mainDart) ? mainDart : '',
      targetRelative: existsSync(mainDart) ? 'lib/main.dart' : '',
    };
  } catch {
    return null;
  }
}

function detectFlutterProject(workspaceDir) {
  if (!workspaceDir || !existsSync(workspaceDir)) return null;
  const direct = parseFlutterPubspec(workspaceDir);
  if (direct) return direct;

  // Check common Flutter subdir names first, then any 1-level child dir
  const preferred = ['app', 'mobile', 'client', 'flutter', 'frontend'];
  for (const sub of preferred) {
    const hit = parseFlutterPubspec(join(workspaceDir, sub));
    if (hit) return hit;
  }
  try {
    const entries = readdirSync(workspaceDir);
    for (const entry of entries) {
      if (entry.startsWith('.') || entry === 'node_modules' || preferred.includes(entry)) continue;
      const full = join(workspaceDir, entry);
      try {
        if (!statSync(full).isDirectory()) continue;
      } catch {
        continue;
      }
      const hit = parseFlutterPubspec(full);
      if (hit) return hit;
    }
  } catch {}
  return null;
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

let rawStdin = '';
try {
  rawStdin = readFileSync(0, 'utf8');
} catch {}

let payload = {};
try {
  if (rawStdin.trim()) payload = JSON.parse(rawStdin);
} catch {}

const workspacePaths = Array.isArray(payload.workspacePaths)
  ? payload.workspacePaths.filter((p) => typeof p === 'string' && p.length > 0)
  : [];
const cwd = typeof payload.cwd === 'string' ? payload.cwd : '';

const candidates = [...workspacePaths];
if (cwd && !candidates.includes(cwd)) candidates.push(cwd);

let flutterProject = null;
for (const dir of candidates) {
  // Ignore Antigravity internal brain/scratch dirs
  if (dir.includes('/.gemini/antigravity/brain/')) continue;
  const hit = detectFlutterProject(dir);
  if (hit) {
    flutterProject = hit;
    break;
  }
}

try {
  saveJsonAtomic(ACTIVE_WORKSPACE_PATH, {
    conversationId: payload.conversationId || '',
    workspacePaths,
    cwd,
    flutterProject,
    updatedAt: new Date().toISOString(),
  });
} catch {}

// Auto-start native HUD when entering a Flutter workspace if not already running
if (flutterProject && existsSync(HUD_BIN)) {
  const pidPath = join(DATA_DIR, 'hud.pid');
  let alive = false;
  try {
    if (existsSync(pidPath)) {
      const pid = Number(readFileSync(pidPath, 'utf8').trim());
      if (pid > 0) {
        process.kill(pid, 0);
        alive = true;
      }
    }
  } catch {}
  if (!alive) {
    try {
      const child = spawn(HUD_BIN, [], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    } catch {}
  }
}

process.stdout.write('{}\n');
