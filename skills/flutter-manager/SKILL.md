---
name: flutter-manager
description: 查看和管理本机正在运行的所有 Flutter 进程，支持 1:1 复刻 VS Code 悬浮调试工具栏（Pause/Continue、Step Over/Into/Out、Hot Reload、Hot Restart、Stop、Widget Inspector）。当用户要求打开 Flutter 管理器、查看运行的 Flutter 进程、或对 Flutter 进程做热重载/热重启/停止/调试控制时使用。
---

# Flutter Manager

本插件提供两套互补界面：
1. **侧边栏 / 全局栏 MCP App**（1:1 复刻 VS Code Flutter 悬浮调试工具栏），可实时发现本机所有运行中的 `flutter run` / `dart development-service` 进程并直接控制。
2. **macOS 原生顶栏悬浮胶囊（`hud/flutter-hud`）**：自动吸附在 Antigravity 窗口顶栏右侧；检测到 Flutter 项目（`pubspec.yaml`）时直接显示 `▶ Run` 与设备选择，运行中自动切换为紧凑型 1:1 调试控制条，切出 Antigravity 自动隐藏，并在系统菜单栏提供开关与位置重置。

## 可用工具

- 调用 `flutter-manager_flutter-manager` MCP server 的 `open_flutter_manager` 工具即可在侧边栏打开可视化管理面板，同时返回当前所有运行中 Flutter 进程的摘要。
- 也可通过命令行快速查看、启停悬浮条或触发操作：

```bash
# 启动外部 macOS 顶栏悬浮胶囊（单实例，自动吸附 Antigravity）
nohup ~/.gemini/config/plugins/flutter-manager/hud/flutter-hud >/dev/null 2>&1 &

# 查看当前运行的 Flutter 进程、活跃 Flutter 工作区与设备列表
node ~/.gemini/config/plugins/flutter-manager/server/index.mjs --cli status --refresh-devices=true

# 对指定 PID 执行 hot_reload / hot_restart / stop / pause / resume / toggle_inspector
node ~/.gemini/config/plugins/flutter-manager/server/index.mjs --cli action --pid=<PID> --action=hot_reload
```
