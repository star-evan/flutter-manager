import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const app = new App({ name: 'Flutter Manager', version: '1.1.0' }, {});

const state = {
  processes: [],
  history: [],
  launching: [],
  autoRefresh: true,
  busyKey: null, // `${procId}:${action}` or `launch:${historyKey}`
  statusText: 'Ready',
  statusKind: 'idle',
  updatedAt: '',
  timer: null,
};

// 1:1 VS Code Flutter Debug Toolbar SVG icons
const ICONS = {
  grip: `<svg width="11" height="15" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true">
    <circle cx="3.5" cy="3.5" r="1.25"/><circle cx="8.5" cy="3.5" r="1.25"/>
    <circle cx="3.5" cy="8" r="1.25"/><circle cx="8.5" cy="8" r="1.25"/>
    <circle cx="3.5" cy="12.5" r="1.25"/><circle cx="8.5" cy="12.5" r="1.25"/>
  </svg>`,
  pause: `<svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <rect x="4.5" y="2.5" width="2.2" height="13" rx="0.9" fill="currentColor"/>
    <rect x="11.3" y="2.5" width="2.2" height="13" rx="0.9" fill="currentColor"/>
  </svg>`,
  resume: `<svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <rect x="3" y="3" width="2" height="12" rx="0.8" fill="currentColor"/>
    <path d="M7.2 3.4a.8.8 0 0 1 1.24-.67l6.6 4.6a.8.8 0 0 1 0 1.34l-6.6 4.6a.8.8 0 0 1-1.24-.67V3.4z" fill="currentColor"/>
  </svg>`,
  stepOver: `<svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M3.2 9.4A5.8 5.8 0 0 1 13.8 6.4" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M10.4 6.5h3.7V2.8" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="9" cy="13.5" r="2.1" fill="currentColor"/>
  </svg>`,
  stepInto: `<svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M9 2.4v7.6" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M5.4 6.8L9 10.4l3.6-3.6" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="9" cy="14.2" r="2.1" fill="currentColor"/>
  </svg>`,
  stepOut: `<svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M9 10.6V3" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
    <path d="M5.4 6.2L9 2.6l3.6 3.6" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="9" cy="14.2" r="2.1" fill="currentColor"/>
  </svg>`,
  hotReload: `<svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M10.1 1.8L4.2 10h4.3l-1 6.2 6.3-8.4H9.5l.6-6z" fill="currentColor"/>
  </svg>`,
  hotRestart: `<svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M4.6 5.6A5.8 5.8 0 1 1 3.7 11.4" stroke="currentColor" stroke-width="1.95" stroke-linecap="round"/>
    <path d="M3.3 2.7v3.9h3.9" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  stop: `<svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <rect x="3.5" y="3.5" width="11" height="11" rx="1.6" stroke="currentColor" stroke-width="2"/>
  </svg>`,
  inspector: `<svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M2.6 5.8V3.6a1 1 0 0 1 1-1h2.2M12.2 2.6h2.2a1 1 0 0 1 1 1v2.2M15.4 12.2v2.2a1 1 0 0 1-1 1h-2.2M5.8 15.4H3.6a1 1 0 0 1-1-1v-2.2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
    <circle cx="8.3" cy="8.3" r="2.9" stroke="currentColor" stroke-width="1.7"/>
    <path d="M10.5 10.5l2.4 2.4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
  </svg>`,
  play: `<svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
    <path d="M2.5 1.8a.6.6 0 0 1 .92-.5l6.8 4.2a.6.6 0 0 1 0 1l-6.8 4.2a.6.6 0 0 1-.92-.5V1.8z"/>
  </svg>`,
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function syncSnapshot(data) {
  if (!data) return;
  if (Array.isArray(data.processes)) state.processes = data.processes;
  if (Array.isArray(data.history)) state.history = data.history;
  if (Array.isArray(data.launching)) state.launching = data.launching;
  if (data.updatedAt) state.updatedAt = data.updatedAt;
}

function setStatus(text, kind = 'idle') {
  state.statusText = text;
  state.statusKind = kind;
}

function renderToolbarPill(p) {
  const canDebug = Boolean(p.canDebug);
  const canStep = Boolean(p.canStep);
  const canReload = Boolean(p.canSignal || p.canDebug);
  const canStop = Boolean(p.canSignal || p.canDebug);
  const canInspect = Boolean(p.canDebug && p.inspectorAvailable && !p.paused);
  const isPaused = Boolean(p.paused);
  const inspectorOn = Boolean(p.inspectorEnabled);
  const pauseAction = isPaused ? 'resume' : 'pause';

  const isBusy = (act) => state.busyKey === `${p.id}:${act}`;

  return `
    <div class="pill-wrap">
      <div class="debug-pill" role="toolbar" aria-label="Debug toolbar for ${escapeHtml(p.name)}">
        <span class="pill-grip" title="Flutter Debug Toolbar">${ICONS.grip}</span>
        <button
          class="pill-btn is-blue ${isBusy(pauseAction) ? 'busy' : ''}"
          type="button"
          data-proc-id="${escapeHtml(p.id)}"
          data-action="${pauseAction}"
          title="${isPaused ? 'Continue (F5)' : 'Pause (F6)'}"
          ${canDebug ? '' : 'disabled'}
        >${isPaused ? ICONS.resume : ICONS.pause}</button>
        <button
          class="pill-btn is-blue ${isBusy('step_over') ? 'busy' : ''}"
          type="button"
          data-proc-id="${escapeHtml(p.id)}"
          data-action="step_over"
          title="Step Over (F10)"
          ${canStep ? '' : 'disabled'}
        >${ICONS.stepOver}</button>
        <button
          class="pill-btn is-blue ${isBusy('step_into') ? 'busy' : ''}"
          type="button"
          data-proc-id="${escapeHtml(p.id)}"
          data-action="step_into"
          title="Step Into (F11)"
          ${canStep ? '' : 'disabled'}
        >${ICONS.stepInto}</button>
        <button
          class="pill-btn is-blue ${isBusy('step_out') ? 'busy' : ''}"
          type="button"
          data-proc-id="${escapeHtml(p.id)}"
          data-action="step_out"
          title="Step Out (Shift+F11)"
          ${canStep ? '' : 'disabled'}
        >${ICONS.stepOut}</button>
        <button
          class="pill-btn is-amber ${isBusy('hot_reload') ? 'busy' : ''}"
          type="button"
          data-proc-id="${escapeHtml(p.id)}"
          data-action="hot_reload"
          title="Hot Reload (⌘F5 / SIGUSR1)"
          ${canReload ? '' : 'disabled'}
        >${ICONS.hotReload}</button>
        <button
          class="pill-btn is-green ${isBusy('hot_restart') ? 'spin-once' : ''}"
          type="button"
          data-proc-id="${escapeHtml(p.id)}"
          data-action="hot_restart"
          title="Hot Restart (⇧⌘F5 / SIGUSR2)"
          ${canReload ? '' : 'disabled'}
        >${ICONS.hotRestart}</button>
        <button
          class="pill-btn is-red ${isBusy('stop') ? 'busy' : ''}"
          type="button"
          data-proc-id="${escapeHtml(p.id)}"
          data-action="stop"
          title="Stop (⇧F5 / SIGTERM)"
          ${canStop ? '' : 'disabled'}
        >${ICONS.stop}</button>
        <button
          class="pill-btn is-blue ${inspectorOn ? 'is-active' : ''} ${isBusy('toggle_inspector') ? 'busy' : ''}"
          type="button"
          data-proc-id="${escapeHtml(p.id)}"
          data-action="toggle_inspector"
          title="${inspectorOn ? 'Disable Widget Inspector' : 'Toggle Widget Inspector'}"
          aria-pressed="${inspectorOn ? 'true' : 'false'}"
          ${canInspect ? '' : 'disabled'}
        >${ICONS.inspector}</button>
      </div>
    </div>
  `;
}

function renderProcessBox(p) {
  const dotClass = p.paused ? 'paused' : p.vmConnected ? '' : 'idle';
  const statusLabel = p.paused ? 'Paused' : p.vmConnected ? 'Running' : 'Signal-only';
  const deviceLabel = `${p.deviceName}${p.operatingSystem ? ` · ${p.operatingSystem}` : ''}`;

  return `
    <div class="proc-box">
      <div class="proc-top">
        <div class="proc-title-group">
          <span class="status-dot ${dotClass}"></span>
          <span class="proc-name">${escapeHtml(p.name)}</span>
          <span class="tag-pill">${escapeHtml(deviceLabel)}</span>
          ${p.paused ? `<span class="tag-pill paused">Paused</span>` : ''}
          ${p.inspectorEnabled ? `<span class="tag-pill inspector">Inspector</span>` : ''}
        </div>
        ${
          p.devtoolsUrl
            ? `<button class="link-btn" type="button" data-open-devtools="${escapeHtml(p.devtoolsUrl)}" title="Open Flutter DevTools">DevTools ↗</button>`
            : ''
        }
      </div>

      ${
        p.cwdShort || p.targetRelative
          ? `
        <div class="proc-path-block">
          ${
            p.cwdShort
              ? `<div class="path-line"><span class="path-label">Path</span><span>${escapeHtml(p.cwdShort)}</span></div>`
              : ''
          }
          ${
            p.targetRelative
              ? `<div class="path-line"><span class="path-label">Entry</span><span>${escapeHtml(p.targetRelative)}</span></div>`
              : ''
          }
        </div>
      `
          : ''
      }

      <div class="proc-meta">
        <span>PID ${escapeHtml(p.pid || p.ddsPid)}</span>
        <span>${escapeHtml(statusLabel)}</span>
        <span>${escapeHtml(p.mode)}</span>
        ${p.flavor ? `<span>flavor: ${escapeHtml(p.flavor)}</span>` : ''}
        ${p.uptime ? `<span>${escapeHtml(p.uptime)}</span>` : ''}
      </div>

      ${renderToolbarPill(p)}
    </div>
  `;
}

function renderLaunchingBox(item) {
  return `
    <div class="launching-box">
      <div class="proc-top">
        <div class="proc-title-group">
          <span class="status-dot launching"></span>
          <span class="proc-name">${escapeHtml(item.name)}</span>
          <span class="tag-pill">${escapeHtml(item.deviceName)}</span>
          <span class="tag-pill paused">${item.alive ? 'Starting…' : 'Exited'}</span>
        </div>
        <span class="proc-meta">PID ${escapeHtml(item.pid)}</span>
      </div>
      <div class="history-path">${escapeHtml(item.cwdShort)}</div>
      ${item.logTail ? `<div class="log-tail">${escapeHtml(item.logTail)}</div>` : ''}
    </div>
  `;
}

function renderHistoryCard(entry) {
  const isBusy = state.busyKey === `launch:${entry.key}`;
  const deviceLabel = `${entry.deviceName}${entry.operatingSystem ? ` · ${entry.operatingSystem}` : ''}`;
  const relTime = formatRelativeTime(entry.lastSeenAt || entry.lastLaunchedAt);

  let rightAction = '';
  if (entry.isRunning) {
    rightAction = `<span class="tag-pill running">Running</span>`;
  } else if (entry.isLaunching || isBusy) {
    rightAction = `<span class="tag-pill paused">Starting…</span>`;
  } else {
    rightAction = `
      <button class="launch-btn" type="button" data-launch-key="${escapeHtml(entry.key)}" title="Launch flutter run">
        ${ICONS.play}<span>Launch</span>
      </button>
    `;
  }

  return `
    <div class="history-card">
      <div class="history-info">
        <div class="history-top">
          <span class="history-name">${escapeHtml(entry.name)}</span>
          <span class="tag-pill">${escapeHtml(deviceLabel)}</span>
          <span class="tag-pill">${escapeHtml(entry.mode)}</span>
          ${entry.flavor ? `<span class="tag-pill">${escapeHtml(entry.flavor)}</span>` : ''}
        </div>
        <div class="history-path">${escapeHtml(entry.cwdShort || entry.cwd)}</div>
        <div class="history-meta">
          <span>${escapeHtml(entry.targetRelative || 'lib/main.dart')}</span>
          ${relTime ? `<span>Last seen ${escapeHtml(relTime)}</span>` : ''}
        </div>
      </div>
      <div class="history-actions">
        ${rightAction}
        <button class="remove-btn" type="button" data-delete-key="${escapeHtml(entry.key)}" title="Remove from history">×</button>
      </div>
    </div>
  `;
}

function render() {
  const root = document.getElementById('app');

  const runningHtml =
    state.processes.length || state.launching.length
      ? `
        <div class="card-stack">
          ${state.processes.map(renderProcessBox).join('')}
          ${state.launching.map(renderLaunchingBox).join('')}
        </div>
      `
      : `
        <div class="empty-state">
          <div class="empty-title">No running Flutter processes</div>
          <div class="empty-sub">Launch one from Recent Launches below, or run <code>flutter run</code> anywhere on this Mac.</div>
        </div>
      `;

  const historySectionHtml = state.history.length
    ? `
      <div class="section">
        <div class="section-header">
          <div class="section-title">
            <span>Launch History</span>
            <span class="count-badge">${state.history.length}</span>
          </div>
        </div>
        <div class="card-stack">
          ${state.history.map(renderHistoryCard).join('')}
        </div>
      </div>
    `
    : '';

  const timeStr = state.updatedAt
    ? new Date(state.updatedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '';

  root.innerHTML = `
    <div class="app-shell">
      <div class="section">
        <div class="section-header">
          <div class="section-title">
            <span>Running Flutter</span>
            <span class="count-badge">${state.processes.length}</span>
          </div>
          <div class="header-actions">
            <button class="mini-btn ${state.autoRefresh ? 'active' : ''}" type="button" data-toggle-auto="true">
              ${state.autoRefresh ? '● Live' : '○ Paused'}
            </button>
            <button class="mini-btn" type="button" data-refresh="true">Refresh</button>
          </div>
        </div>
        ${runningHtml}
      </div>

      ${historySectionHtml}

      <div class="status-bar ${state.statusKind === 'error' ? 'is-error' : state.statusKind === 'ok' ? 'is-ok' : ''}">
        <span>${escapeHtml(state.statusText)}</span>
        <span>${escapeHtml(timeStr)}</span>
      </div>
    </div>
  `;

  bindEvents(root);
}

function bindEvents(root) {
  root.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const procId = btn.getAttribute('data-proc-id');
      const action = btn.getAttribute('data-action');
      if (procId && action) runAction(procId, action);
    });
  });

  root.querySelectorAll('[data-open-devtools]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const url = btn.getAttribute('data-open-devtools');
      if (!url) return;
      try {
        await app.openLink({ url });
        setStatus('Opened Flutter DevTools', 'ok');
      } catch (err) {
        setStatus(`Open DevTools failed: ${err?.message || err}`, 'error');
      }
      render();
    });
  });

  root.querySelectorAll('[data-launch-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-launch-key');
      if (key) launchFromHistory(key);
    });
  });

  root.querySelectorAll('[data-delete-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-delete-key');
      if (key) deleteHistory(key);
    });
  });

  const refreshBtn = root.querySelector('[data-refresh]');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => refreshProcesses(true));
  }

  const autoBtn = root.querySelector('[data-toggle-auto]');
  if (autoBtn) {
    autoBtn.addEventListener('click', () => {
      state.autoRefresh = !state.autoRefresh;
      schedulePolling();
      render();
    });
  }
}

async function refreshProcesses(manual = false) {
  try {
    const res = await app.callServerTool({
      name: 'list_flutter_processes',
      arguments: {},
    });
    if (res?.structuredContent) {
      syncSnapshot(res.structuredContent);
      if (manual) setStatus(`Refreshed · ${state.processes.length} running`, 'ok');
      render();
    }
  } catch (err) {
    if (manual) {
      setStatus(`Refresh failed: ${err?.message || err}`, 'error');
      render();
    }
  }
}

async function runAction(procId, action) {
  const proc = state.processes.find((p) => p.id === procId);
  if (!proc || state.busyKey) return;
  state.busyKey = `${procId}:${action}`;
  render();
  try {
    const res = await app.callServerTool({
      name: 'flutter_action',
      arguments: {
        id: proc.id,
        pid: proc.pid ?? undefined,
        ddsPid: proc.ddsPid ?? undefined,
        vmServiceUri: proc.vmServiceUri || undefined,
        isolateId: proc.isolateId || undefined,
        action,
      },
    });
    const sc = res?.structuredContent;
    if (res?.isError || sc?.ok === false) {
      setStatus(sc?.error || res?.content?.[0]?.text || 'Action failed', 'error');
    } else if (sc) {
      syncSnapshot(sc);
      setStatus(sc.message || `Done: ${action}`, 'ok');
    }
  } catch (err) {
    setStatus(`Error: ${err?.message || err}`, 'error');
  } finally {
    state.busyKey = null;
    render();
  }
}

async function launchFromHistory(key) {
  if (state.busyKey) return;
  state.busyKey = `launch:${key}`;
  render();
  try {
    const res = await app.callServerTool({
      name: 'launch_flutter_session',
      arguments: { key },
    });
    const sc = res?.structuredContent;
    if (res?.isError || sc?.ok === false) {
      setStatus(sc?.error || res?.content?.[0]?.text || 'Launch failed', 'error');
    } else if (sc) {
      syncSnapshot(sc);
      setStatus(sc.message || 'Launched Flutter session', 'ok');
    }
  } catch (err) {
    setStatus(`Launch error: ${err?.message || err}`, 'error');
  } finally {
    state.busyKey = null;
    render();
  }
}

async function deleteHistory(key) {
  if (state.busyKey) return;
  state.busyKey = `delete:${key}`;
  try {
    const res = await app.callServerTool({
      name: 'delete_history_entry',
      arguments: { key },
    });
    const sc = res?.structuredContent;
    if (sc) {
      syncSnapshot(sc);
      setStatus('Removed launch record', 'ok');
    }
  } catch (err) {
    setStatus(`Remove error: ${err?.message || err}`, 'error');
  } finally {
    state.busyKey = null;
    render();
  }
}

function schedulePolling() {
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }
  if (state.autoRefresh) {
    state.timer = setInterval(() => {
      if (!state.busyKey) refreshProcesses(false);
    }, 2500);
  }
}

function applyTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.setAttribute('data-theme', ctx.theme);
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
}

app.ontoolinput = () => {
  render();
};

app.ontoolresult = (result) => {
  if (result?.structuredContent) {
    syncSnapshot(result.structuredContent);
    setStatus(
      `${state.processes.length} running · ${state.history.length} saved`,
      'ok',
    );
    render();
  }
};

app.onhostcontextchanged = (ctx) => {
  applyTheme(ctx);
};

async function boot() {
  render();
  await app.connect();
  applyTheme(app.getHostContext());
  schedulePolling();
  if (!state.processes.length && !state.history.length) {
    await refreshProcesses(false);
  }
}

boot().catch((err) => {
  setStatus(`Init error: ${err?.message || err}`, 'error');
  render();
});
