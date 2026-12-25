<div align="center">
  <img src="assets/logo.svg" width="76" height="76" alt="Flutter Manager Logo" />
  <h1>Flutter Manager</h1>
  <p><strong>Native macOS Titlebar Run Capsule + 1:1 VS Code Debug Toolbar</strong> for Google Antigravity.</p>
  <p>
    <a href="https://star-evan.github.io/flutter-manager/"><strong>Live Site & Interactive Demo ↗</strong></a>
  </p>
</div>

---

## What it does

Flutter Manager pairs two complementary surfaces backed by a single zero-dependency Node engine:

1. **Native macOS Floating Titlebar Capsule (`hud/flutter-hud`)**
   - Docks directly onto Antigravity's top titlebar (via `CGWindowListCopyWindowInfo` — **no Accessibility permission required**).
   - Auto-detects Flutter workspaces (`pubspec.yaml` at root or `app/` / `mobile/` / `client/`) through Antigravity lifecycle hooks (`hooks.json`).
   - **Idle**: displays `project · device ⌄` and a one-click **`▶ Run`** capsule; switch target devices (`flutter devices --machine`) or projects from the dropdown.
   - **Running**: morphs in-place into a compact 1:1 VS Code debug bar (**Pause/Resume, Step Over/Into/Out when paused, ⚡ Hot Reload, ↻ Hot Restart, ⏹ Stop, 🔍 Widget Inspector**) plus **DevTools ↗**.
   - Auto-hides when switching to other apps or non-Flutter repositories; drag the `⋮⋮` grip to reposition, or toggle visibility from the macOS menu bar icon.

2. **Antigravity Side Pane & Global MCP App**
   - Mounted in Antigravity's left sidebar (**Flutter**) and right aux pane (`+` → **Flutter**).
   - Discovers every running `flutter run` / `flutter attach` / `dart development-service` process on your Mac, each with its own independent debug toolbar card, project path, VM Service status, and **Launch History** for one-click re-launch.

---

## Install

### Option 1: Antigravity CLI (`agy`)

```bash
agy plugin install https://github.com/star-evan/flutter-manager
```

### Option 2: Clone into Global Plugins Directory

```bash
git clone https://github.com/star-evan/flutter-manager.git ~/.gemini/config/plugins/flutter-manager
```

### Build & Start the macOS Titlebar Capsule

Requires macOS with Xcode Command Line Tools (`swiftc`).

```bash
chmod +x ~/.gemini/config/plugins/flutter-manager/hud/build.sh
~/.gemini/config/plugins/flutter-manager/hud/build.sh --run
```

Once built, entering any Flutter project in Antigravity automatically syncs the active workspace and starts the capsule if it isn't running.

---

## CLI Usage

The backend (`server/index.mjs`) also exposes a standalone CLI:

```bash
# Inspect running Flutter processes, active workspace & cached devices
node ~/.gemini/config/plugins/flutter-manager/server/index.mjs --cli status --refresh-devices=true

# Trigger Hot Reload / Hot Restart / Stop / Pause / Resume / Widget Inspector
node ~/.gemini/config/plugins/flutter-manager/server/index.mjs --cli action --pid=<PID> --action=hot_reload

# Launch a Flutter project directly
node ~/.gemini/config/plugins/flutter-manager/server/index.mjs --cli launch --cwd=/path/to/app --device=<DEVICE_ID>
```

---

## Structure

```text
flutter-manager/
├── plugin.json                 # Antigravity plugin manifest
├── mcp_config.json             # MCP App server entry
├── hooks.json                  # Workspace auto-detection lifecycle hooks
├── assets/logo.svg             # Monochrome linear vector icon
├── scripts/sync-workspace.mjs  # Detects pubspec.yaml & auto-starts HUD
├── server/
│   ├── index.mjs               # Zero-dep process discovery, VM Service RPC & CLI
│   └── app.html                # Single-file bundled MCP App UI
├── ui/                         # Source for the MCP App side pane UI
├── hud/
│   ├── main.swift              # Native macOS AppKit floating titlebar capsule (~317 KB)
│   └── build.sh                # One-command Swift compiler & launcher
├── skills/flutter-manager/     # Agent skill definition
└── docs/index.html             # Standalone landing page (GitHub Pages)
```

---

## License

[MIT](./LICENSE) © [star-evan](https://github.com/star-evan)
