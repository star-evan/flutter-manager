import Cocoa
import Foundation

// MARK: - Data Models

struct FlutterProcess: Codable {
    let id: String
    let pid: Int?
    let ddsPid: Int?
    let name: String
    let deviceName: String
    let deviceId: String?
    let operatingSystem: String?
    let cwd: String?
    let cwdShort: String?
    let targetRelative: String?
    let mode: String?
    let vmServiceUri: String?
    let isolateId: String?
    let devtoolsUrl: String?
    let vmConnected: Bool?
    let paused: Bool?
    let inspectorAvailable: Bool?
    let inspectorEnabled: Bool?
    let canSignal: Bool?
    let canDebug: Bool?
    let canStep: Bool?
}

struct LaunchingItem: Codable {
    let key: String
    let name: String
    let deviceName: String
    let cwd: String?
    let pid: Int
    let alive: Bool
}

struct HistoryEntry: Codable {
    let key: String
    let name: String
    let cwd: String
    let cwdShort: String?
    let target: String?
    let targetRelative: String?
    let deviceId: String?
    let deviceName: String?
    let operatingSystem: String?
    let mode: String?
    let isRunning: Bool?
    let isLaunching: Bool?
}

struct FlutterProjectInfo: Codable {
    let name: String
    let cwd: String
    let cwdShort: String?
    let target: String?
    let targetRelative: String?
}

struct ActiveWorkspace: Codable {
    let workspacePaths: [String]?
    let cwd: String?
    let flutterProject: FlutterProjectInfo?
    let updatedAt: String?
}

struct FlutterDevice: Codable {
    let id: String
    let name: String
    let targetPlatform: String?
    let emulator: Bool?
    let sdk: String?
}

struct StatusPayload: Codable {
    let processes: [FlutterProcess]
    let history: [HistoryEntry]
    let launching: [LaunchingItem]
    let activeWorkspace: ActiveWorkspace?
    let devices: [FlutterDevice]
}

struct HudPrefs: Codable {
    var customOffsetX: Double? // relative to Antigravity window right edge (winMaxX - pillMaxX)
    var customOffsetY: Double? // relative to Antigravity window top edge (pillTop - winTop in CG coords)
    var alwaysShow: Bool = false
    var selectedDeviceId: String?
    var selectedProjectCwd: String?
}

// MARK: - Antigravity Theme Palette

struct AGTheme {
    let isDark: Bool

    var surface: NSColor {
        isDark
            ? NSColor(srgbRed: 0.133, green: 0.141, blue: 0.161, alpha: 0.96)
            : NSColor(srgbRed: 1.0, green: 1.0, blue: 1.0, alpha: 0.98)
    }

    var border: NSColor {
        isDark
            ? NSColor(white: 1.0, alpha: 0.11)
            : NSColor(white: 0.0, alpha: 0.09)
    }

    var hairline: NSColor {
        isDark
            ? NSColor(white: 1.0, alpha: 0.09)
            : NSColor(white: 0.0, alpha: 0.075)
    }

    var hoverFill: NSColor {
        isDark
            ? NSColor(white: 1.0, alpha: 0.08)
            : NSColor(white: 0.0, alpha: 0.05)
    }

    var textPrimary: NSColor {
        isDark
            ? NSColor(srgbRed: 0.93, green: 0.94, blue: 0.96, alpha: 1.0)
            : NSColor(srgbRed: 0.12, green: 0.13, blue: 0.16, alpha: 1.0)
    }

    var textSecondary: NSColor {
        isDark
            ? NSColor(srgbRed: 0.61, green: 0.64, blue: 0.69, alpha: 1.0)
            : NSColor(srgbRed: 0.42, green: 0.45, blue: 0.50, alpha: 1.0)
    }

    var textMuted: NSColor {
        isDark
            ? NSColor(white: 1.0, alpha: 0.28)
            : NSColor(white: 0.0, alpha: 0.24)
    }

    // Antigravity signature primary pill button (matches composer black/white action button)
    var primaryBtnBg: NSColor {
        isDark
            ? NSColor(srgbRed: 0.95, green: 0.96, blue: 0.97, alpha: 1.0)
            : NSColor(srgbRed: 0.11, green: 0.12, blue: 0.14, alpha: 1.0)
    }

    var primaryBtnHoverBg: NSColor {
        isDark
            ? NSColor(srgbRed: 0.86, green: 0.88, blue: 0.90, alpha: 1.0)
            : NSColor(srgbRed: 0.20, green: 0.22, blue: 0.26, alpha: 1.0)
    }

    var primaryBtnFg: NSColor {
        isDark
            ? NSColor(srgbRed: 0.10, green: 0.11, blue: 0.13, alpha: 1.0)
            : NSColor(white: 1.0, alpha: 1.0)
    }

    // Refined desaturated semantic tints (VS Code semantics, Antigravity restraint)
    var blue: NSColor {
        isDark
            ? NSColor(srgbRed: 0.38, green: 0.65, blue: 0.98, alpha: 1.0)
            : NSColor(srgbRed: 0.15, green: 0.39, blue: 0.92, alpha: 1.0)
    }

    var amber: NSColor {
        isDark
            ? NSColor(srgbRed: 0.96, green: 0.72, blue: 0.26, alpha: 1.0)
            : NSColor(srgbRed: 0.85, green: 0.47, blue: 0.02, alpha: 1.0)
    }

    var green: NSColor {
        isDark
            ? NSColor(srgbRed: 0.29, green: 0.82, blue: 0.50, alpha: 1.0)
            : NSColor(srgbRed: 0.09, green: 0.64, blue: 0.29, alpha: 1.0)
    }

    var red: NSColor {
        isDark
            ? NSColor(srgbRed: 0.97, green: 0.44, blue: 0.44, alpha: 1.0)
            : NSColor(srgbRed: 0.86, green: 0.15, blue: 0.15, alpha: 1.0)
    }

    var shadowOpacity: Float { isDark ? 0.30 : 0.07 }
}

// MARK: - Paths & Helper

final class Paths {
    static let home = FileManager.default.homeDirectoryForCurrentUser.path
    static let pluginRoot = "\(home)/.gemini/config/plugins/flutter-manager"
    static let serverScript = "\(pluginRoot)/server/index.mjs"
    static let dataDir = "\(home)/.gemini/antigravity/plugin_data/flutter-manager"
    static let prefsPath = "\(dataDir)/hud-prefs.json"
    static let pidPath = "\(dataDir)/hud.pid"

    static func resolveNodeBin() -> String {
        let candidates = [
            "/opt/homebrew/bin/node",
            "/usr/local/bin/node",
            "\(home)/.nvm/current/bin/node",
            "/usr/bin/node",
        ]
        for c in candidates where FileManager.default.isExecutableFile(atPath: c) {
            return c
        }
        return "/usr/bin/env"
    }
}

// MARK: - Custom Non-Activating Panel & Views

final class FloatingHudPanel: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

final class AppearanceAwareView: NSView {
    var onAppearanceChange: (() -> Void)?
    override func viewDidChangeEffectiveAppearance() {
        super.viewDidChangeEffectiveAppearance()
        onAppearanceChange?()
    }
}

final class DragGripView: NSView {
    var onDragDelta: ((CGFloat, CGFloat) -> Void)?
    var onDragEnd: (() -> Void)?
    var dotColor: NSColor = NSColor.tertiaryLabelColor
    var hoverDotColor: NSColor = NSColor.secondaryLabelColor

    private var lastScreenPoint: NSPoint?
    private var tracking: NSTrackingArea?
    private var isHovered = false

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        wantsLayer = true
    }

    required init?(coder: NSCoder) { fatalError() }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        if let t = tracking { removeTrackingArea(t) }
        tracking = NSTrackingArea(
            rect: bounds,
            options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(tracking!)
    }

    override func mouseEntered(with event: NSEvent) {
        isHovered = true
        needsDisplay = true
    }

    override func mouseExited(with event: NSEvent) {
        isHovered = false
        needsDisplay = true
    }

    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        (isHovered ? hoverDotColor : dotColor).setFill()
        let cols: [CGFloat] = [4.5, 8.0]
        let rows: [CGFloat] = [10.0, 14.0, 18.0]
        for x in cols {
            for y in rows {
                let rect = NSRect(x: x - 0.9, y: y - 0.9, width: 1.8, height: 1.8)
                NSBezierPath(ovalIn: rect).fill()
            }
        }
    }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .openHand)
    }

    override func mouseDown(with event: NSEvent) {
        lastScreenPoint = NSEvent.mouseLocation
        NSCursor.closedHand.push()
    }

    override func mouseDragged(with event: NSEvent) {
        guard let prev = lastScreenPoint else { return }
        let cur = NSEvent.mouseLocation
        let dx = cur.x - prev.x
        let dy = cur.y - prev.y
        lastScreenPoint = cur
        onDragDelta?(dx, dy)
    }

    override func mouseUp(with event: NSEvent) {
        lastScreenPoint = nil
        NSCursor.pop()
        onDragEnd?()
    }
}

final class PillButton: NSButton {
    private var tracking: NSTrackingArea?
    private var isHovered = false
    var normalFill: NSColor = .clear
    var hoverFill: NSColor = NSColor.labelColor.withAlphaComponent(0.06)
    var activeFill: NSColor? = nil
    var cornerRadiusValue: CGFloat = 11
    var horizontalPadding: CGFloat = 0

    override var intrinsicContentSize: NSSize {
        let base = super.intrinsicContentSize
        if horizontalPadding > 0 {
            return NSSize(width: base.width + horizontalPadding * 2, height: base.height)
        }
        return base
    }

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        isBordered = false
        wantsLayer = true
        focusRingType = .none
        imagePosition = .imageOnly
    }

    required init?(coder: NSCoder) { fatalError() }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        if let t = tracking { removeTrackingArea(t) }
        tracking = NSTrackingArea(
            rect: bounds,
            options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(tracking!)
    }

    override func mouseEntered(with event: NSEvent) {
        isHovered = true
        refreshStyle()
    }

    override func mouseExited(with event: NSEvent) {
        isHovered = false
        refreshStyle()
    }

    func refreshStyle() {
        layer?.cornerRadius = cornerRadiusValue
        if let active = activeFill {
            layer?.backgroundColor = active.cgColor
        } else if isHovered && isEnabled {
            layer?.backgroundColor = hoverFill.cgColor
        } else {
            layer?.backgroundColor = normalFill.cgColor
        }
    }
}

// MARK: - App Controller

final class FlutterHudController: NSObject, NSApplicationDelegate {
    private var panel: FloatingHudPanel!
    private var rootView: AppearanceAwareView!
    private var pillCard: NSView!
    private var stackView: NSStackView!
    private var statusItem: NSStatusItem!

    private var pollTimer: Timer?
    private var windowTimer: Timer?
    private var deviceRefreshCounter = 0

    private var status: StatusPayload?
    private var selectedProcId: String?
    private var busy = false
    private var prefs = HudPrefs()
    private var lastAntigravityRect: CGRect?
    private var isDragging = false
    private var isMenuOpen = false

    private let pillHeight: CGFloat = 28
    private let shadowPad: CGFloat = 6

    private let cliQueue = DispatchQueue(label: "flutter-hud.cli", qos: .userInitiated)

    private var theme: AGTheme {
        let appearance = rootView?.effectiveAppearance ?? NSApp.effectiveAppearance
        let match = appearance.bestMatch(from: [.darkAqua, .aqua])
        return AGTheme(isDark: match == .darkAqua)
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        ensureSingleInstance()
        loadPrefs()
        setupStatusBar()
        setupPanel()
        setupWorkspaceObservers()

        fetchStatus(refreshDevices: true)

        pollTimer = Timer.scheduledTimer(withTimeInterval: 2.2, repeats: true) { [weak self] _ in
            guard let self else { return }
            self.deviceRefreshCounter += 1
            let shouldRefreshDevices = (self.deviceRefreshCounter % 12 == 0)
            self.fetchStatus(refreshDevices: shouldRefreshDevices)
        }

        windowTimer = Timer.scheduledTimer(withTimeInterval: 0.22, repeats: true) { [weak self] _ in
            self?.syncWindowPositionAndVisibility()
        }
    }

    func applicationWillTerminate(_ notification: Notification) {
        try? FileManager.default.removeItem(atPath: Paths.pidPath)
    }

    private func ensureSingleInstance() {
        try? FileManager.default.createDirectory(atPath: Paths.dataDir, withIntermediateDirectories: true)
        if let raw = try? String(contentsOfFile: Paths.pidPath, encoding: .utf8),
           let oldPid = Int32(raw.trimmingCharacters(in: .whitespacesAndNewlines)),
           oldPid > 0, oldPid != getpid() {
            kill(oldPid, SIGTERM)
            usleep(120_000)
        }
        try? "\(getpid())\n".write(toFile: Paths.pidPath, atomically: true, encoding: .utf8)
    }

    private func loadPrefs() {
        guard let data = try? Data(contentsOf: URL(fileURLWithPath: Paths.prefsPath)),
              let decoded = try? JSONDecoder().decode(HudPrefs.self, from: data) else { return }
        prefs = decoded
    }

    private func savePrefs() {
        try? FileManager.default.createDirectory(atPath: Paths.dataDir, withIntermediateDirectories: true)
        if let data = try? JSONEncoder().encode(prefs) {
            try? data.write(to: URL(fileURLWithPath: Paths.prefsPath), options: .atomic)
        }
    }

    // MARK: - Menu Bar Icon

    private func setupStatusBar() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let btn = statusItem.button {
            if let img = NSImage(systemSymbolName: "bolt.horizontal.circle", accessibilityDescription: "Flutter HUD") {
                img.isTemplate = true
                btn.image = img
            } else {
                btn.title = "F"
            }
            btn.toolTip = "Flutter 顶栏悬浮条"
        }
        rebuildStatusBarMenu()
    }

    private func rebuildStatusBarMenu() {
        let menu = NSMenu()
        let procCount = status?.processes.count ?? 0
        let projName = resolveTargetProject()?.name ?? "No Flutter Project"

        let header = NSMenuItem(
            title: procCount > 0 ? "Flutter · \(procCount) Running" : "Flutter · \(projName)",
            action: nil,
            keyEquivalent: ""
        )
        header.isEnabled = false
        menu.addItem(header)
        menu.addItem(.separator())

        let autoItem = NSMenuItem(
            title: prefs.alwaysShow ? "显示模式：始终在 Antigravity 显示" : "显示模式：非 Flutter 仓库自动隐藏",
            action: #selector(toggleAlwaysShow),
            keyEquivalent: ""
        )
        autoItem.target = self
        menu.addItem(autoItem)

        let refreshDev = NSMenuItem(title: "刷新设备列表 (flutter devices)", action: #selector(actionRefreshDevices), keyEquivalent: "")
        refreshDev.target = self
        menu.addItem(refreshDev)

        let resetPos = NSMenuItem(title: "重置悬浮条位置（顶栏默认位）", action: #selector(actionResetPosition), keyEquivalent: "")
        resetPos.target = self
        menu.addItem(resetPos)

        menu.addItem(.separator())

        let quit = NSMenuItem(title: "退出 Flutter 悬浮条", action: #selector(actionQuit), keyEquivalent: "q")
        quit.target = self
        menu.addItem(quit)

        statusItem.menu = menu
    }

    @objc private func toggleAlwaysShow() {
        prefs.alwaysShow.toggle()
        savePrefs()
        rebuildStatusBarMenu()
        syncWindowPositionAndVisibility()
    }

    @objc private func actionRefreshDevices() {
        fetchStatus(refreshDevices: true)
    }

    @objc private func actionResetPosition() {
        prefs.customOffsetX = nil
        prefs.customOffsetY = nil
        savePrefs()
        syncWindowPositionAndVisibility()
    }

    @objc private func actionQuit() {
        NSApp.terminate(nil)
    }

    // MARK: - Floating Panel Setup

    private func setupPanel() {
        let totalH = pillHeight + shadowPad * 2
        let rect = NSRect(x: 800, y: 800, width: 220 + shadowPad * 2, height: totalH)
        panel = FloatingHudPanel(
            contentRect: rect,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        panel.level = .floating
        panel.isOpaque = false
        panel.backgroundColor = .clear
        // Disable heavy macOS window shadow; draw an Antigravity-grade micro shadow on pillCard instead
        panel.hasShadow = false
        panel.hidesOnDeactivate = false
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .transient]
        panel.ignoresMouseEvents = false

        rootView = AppearanceAwareView(frame: rect)
        rootView.wantsLayer = true
        rootView.layer?.backgroundColor = NSColor.clear.cgColor
        panel.contentView = rootView

        pillCard = NSView()
        pillCard.wantsLayer = true
        pillCard.translatesAutoresizingMaskIntoConstraints = false
        rootView.addSubview(pillCard)

        stackView = NSStackView()
        stackView.orientation = .horizontal
        stackView.alignment = .centerY
        stackView.spacing = 2
        stackView.edgeInsets = NSEdgeInsets(top: 0, left: 6, bottom: 0, right: 4)
        stackView.translatesAutoresizingMaskIntoConstraints = false
        pillCard.addSubview(stackView)

        NSLayoutConstraint.activate([
            pillCard.leadingAnchor.constraint(equalTo: rootView.leadingAnchor, constant: shadowPad),
            pillCard.trailingAnchor.constraint(equalTo: rootView.trailingAnchor, constant: -shadowPad),
            pillCard.topAnchor.constraint(equalTo: rootView.topAnchor, constant: shadowPad),
            pillCard.bottomAnchor.constraint(equalTo: rootView.bottomAnchor, constant: -shadowPad),
            pillCard.heightAnchor.constraint(equalToConstant: pillHeight),

            stackView.leadingAnchor.constraint(equalTo: pillCard.leadingAnchor),
            stackView.trailingAnchor.constraint(equalTo: pillCard.trailingAnchor),
            stackView.topAnchor.constraint(equalTo: pillCard.topAnchor),
            stackView.bottomAnchor.constraint(equalTo: pillCard.bottomAnchor),
        ])

        rootView.onAppearanceChange = { [weak self] in
            self?.renderHud()
        }

        renderHud()
    }

    private func applyPillSurfaceStyle() {
        let t = theme
        guard let layer = pillCard.layer else { return }
        layer.backgroundColor = t.surface.cgColor
        layer.cornerRadius = pillHeight / 2.0
        layer.borderWidth = 1.0
        layer.borderColor = t.border.cgColor
        layer.masksToBounds = false
        layer.shadowColor = NSColor.black.cgColor
        layer.shadowOpacity = t.shadowOpacity
        layer.shadowRadius = 4.0
        layer.shadowOffset = CGSize(width: 0, height: -1)
    }

    private func setupWorkspaceObservers() {
        let nc = NSWorkspace.shared.notificationCenter
        nc.addObserver(self, selector: #selector(activeAppChanged), name: NSWorkspace.didActivateApplicationNotification, object: nil)
        nc.addObserver(self, selector: #selector(activeAppChanged), name: NSWorkspace.didDeactivateApplicationNotification, object: nil)
    }

    @objc private func activeAppChanged() {
        syncWindowPositionAndVisibility()
    }

    // MARK: - Window Tracking

    private func isAntigravityOrSelfActive() -> Bool {
        if isMenuOpen || isDragging { return true }
        guard let front = NSWorkspace.shared.frontmostApplication else { return false }
        let name = (front.localizedName ?? "").lowercased()
        let bundle = (front.bundleIdentifier ?? "").lowercased()
        if front.processIdentifier == getpid() { return true }
        return name.contains("antigravity") || bundle.contains("antigravity")
    }

    private func findAntigravityWindowBounds() -> CGRect? {
        let opts: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
        guard let list = CGWindowListCopyWindowInfo(opts, kCGNullWindowID) as? [[String: Any]] else {
            return nil
        }
        var best: CGRect?
        var bestArea: CGFloat = 0
        for w in list {
            let owner = (w[kCGWindowOwnerName as String] as? String ?? "").lowercased()
            let layer = w[kCGWindowLayer as String] as? Int ?? -1
            guard layer == 0, owner.contains("antigravity") else { continue }
            guard let dict = w[kCGWindowBounds as String] as? [String: Any],
                  let x = dict["X"] as? CGFloat,
                  let y = dict["Y"] as? CGFloat,
                  let width = dict["Width"] as? CGFloat,
                  let height = dict["Height"] as? CGFloat else { continue }
            if width < 400 || height < 250 { continue }
            let area = width * height
            if area > bestArea {
                bestArea = area
                best = CGRect(x: x, y: y, width: width, height: height)
            }
        }
        return best
    }

    private func shouldDisplayHud() -> Bool {
        guard isAntigravityOrSelfActive() else { return false }
        guard let st = status else { return true }
        if !st.processes.isEmpty || !st.launching.isEmpty { return true }
        if st.activeWorkspace?.flutterProject != nil { return true }
        if prefs.alwaysShow { return resolveTargetProject() != nil }
        let hasNonFlutterWorkspace = !(st.activeWorkspace?.workspacePaths ?? []).isEmpty
        if hasNonFlutterWorkspace { return false }
        return resolveTargetProject() != nil
    }

    private func syncWindowPositionAndVisibility() {
        guard !isDragging else { return }

        guard shouldDisplayHud(), let agRect = findAntigravityWindowBounds() else {
            if panel.isVisible {
                panel.orderOut(nil)
            }
            return
        }

        lastAntigravityRect = agRect
        let primaryScreenHeight = NSScreen.screens.first?.frame.height ?? 1080
        let panelW = panel.frame.width
        let panelH = panel.frame.height
        let visiblePillW = panelW - shadowPad * 2

        let cgPillMaxX: CGFloat
        let cgPillTopY: CGFloat
        if let ox = prefs.customOffsetX, let oy = prefs.customOffsetY {
            cgPillMaxX = agRect.maxX - CGFloat(ox)
            cgPillTopY = agRect.minY + CGFloat(oy)
        } else {
            let defaultRatio: CGFloat = agRect.width >= 1200 ? 0.650 : 0.84
            cgPillMaxX = agRect.minX + agRect.width * defaultRatio
            cgPillTopY = agRect.minY + 6
        }

        let clampedPillX = max(agRect.minX + 12, min(cgPillMaxX - visiblePillW, agRect.maxX - visiblePillW - 12))
        let clampedPillY = max(agRect.minY + 4, min(cgPillTopY, agRect.maxY - pillHeight - 8))

        let panelCgX = clampedPillX - shadowPad
        let panelCgY = clampedPillY - shadowPad
        let appKitY = primaryScreenHeight - panelCgY - panelH
        let targetOrigin = NSPoint(x: round(panelCgX), y: round(appKitY))

        if abs(panel.frame.origin.x - targetOrigin.x) > 0.5 ||
            abs(panel.frame.origin.y - targetOrigin.y) > 0.5 {
            panel.setFrameOrigin(targetOrigin)
        }

        if !panel.isVisible {
            panel.orderFrontRegardless()
        }
    }

    // MARK: - State Helpers

    private func resolveTargetProject() -> FlutterProjectInfo? {
        if let cwd = prefs.selectedProjectCwd {
            if let ws = status?.activeWorkspace?.flutterProject, ws.cwd == cwd {
                return ws
            }
            if let h = status?.history.first(where: { $0.cwd == cwd }) {
                return FlutterProjectInfo(
                    name: h.name,
                    cwd: h.cwd,
                    cwdShort: h.cwdShort,
                    target: h.target,
                    targetRelative: h.targetRelative
                )
            }
        }
        if let ws = status?.activeWorkspace?.flutterProject {
            return ws
        }
        if let h = status?.history.first {
            return FlutterProjectInfo(
                name: h.name,
                cwd: h.cwd,
                cwdShort: h.cwdShort,
                target: h.target,
                targetRelative: h.targetRelative
            )
        }
        return nil
    }

    private func resolveSelectedDevice() -> FlutterDevice? {
        let devices = status?.devices ?? []
        if let prefId = prefs.selectedDeviceId, let hit = devices.first(where: { $0.id == prefId }) {
            return hit
        }
        if let proj = resolveTargetProject(),
           let hist = status?.history.first(where: { $0.cwd == proj.cwd }),
           let devId = hist.deviceId,
           let hit = devices.first(where: { $0.id == devId }) {
            return hit
        }
        if let mobile = devices.first(where: { ($0.targetPlatform ?? "").contains("ios") || ($0.targetPlatform ?? "").contains("android") }) {
            return mobile
        }
        return devices.first
    }

    private func resolveActiveProcess() -> FlutterProcess? {
        guard let procs = status?.processes, !procs.isEmpty else { return nil }
        if let sel = selectedProcId, let hit = procs.first(where: { $0.id == sel }) {
            return hit
        }
        return procs.first
    }

    // MARK: - Rendering

    private func renderHud() {
        applyPillSurfaceStyle()
        let t = theme

        for v in stackView.arrangedSubviews {
            stackView.removeArrangedSubview(v)
            v.removeFromSuperview()
        }

        // 1. Subtle 6-dot drag grip
        let grip = DragGripView(frame: NSRect(x: 0, y: 0, width: 12, height: pillHeight))
        grip.dotColor = t.textMuted
        grip.hoverDotColor = t.textSecondary
        grip.translatesAutoresizingMaskIntoConstraints = false
        grip.widthAnchor.constraint(equalToConstant: 12).isActive = true
        grip.heightAnchor.constraint(equalToConstant: pillHeight).isActive = true
        grip.toolTip = "拖动调整位置"
        grip.onDragDelta = { [weak self] dx, dy in
            guard let self else { return }
            self.isDragging = true
            var f = self.panel.frame
            f.origin.x += dx
            f.origin.y += dy
            self.panel.setFrameOrigin(f.origin)
        }
        grip.onDragEnd = { [weak self] in
            guard let self else { return }
            self.isDragging = false
            if let agRect = self.lastAntigravityRect {
                let screenH = NSScreen.screens.first?.frame.height ?? 1080
                let pillMaxX = self.panel.frame.maxX - self.shadowPad
                let pillCgTop = screenH - (self.panel.frame.maxY - self.shadowPad)
                self.prefs.customOffsetX = Double(agRect.maxX - pillMaxX)
                self.prefs.customOffsetY = Double(pillCgTop - agRect.minY)
                self.savePrefs()
            }
        }
        stackView.addArrangedSubview(grip)

        if let proc = resolveActiveProcess() {
            renderRunningToolbar(proc, theme: t)
        } else if let launching = status?.launching.first(where: { $0.alive }) {
            renderLaunchingBar(launching, theme: t)
        } else if let project = resolveTargetProject() {
            renderRunLauncher(project, theme: t)
        } else {
            let lbl = makeLabel("Flutter", color: t.textSecondary, size: 12, weight: .regular)
            stackView.addArrangedSubview(lbl)
        }

        stackView.layoutSubtreeIfNeeded()
        let fitting = stackView.fittingSize
        let newPillW = max(120, ceil(fitting.width))
        let newPanelW = newPillW + shadowPad * 2
        let newPanelH = pillHeight + shadowPad * 2

        if abs(panel.frame.width - newPanelW) > 0.5 || abs(panel.frame.height - newPanelH) > 0.5 {
            let oldMaxX = panel.frame.maxX
            let newFrame = NSRect(x: oldMaxX - newPanelW, y: panel.frame.origin.y, width: newPanelW, height: newPanelH)
            panel.setFrame(newFrame, display: true)
        }
        syncWindowPositionAndVisibility()
    }

    private func renderRunLauncher(_ project: FlutterProjectInfo, theme t: AGTheme) {
        let device = resolveSelectedDevice()

        // Left selector chip: project · device ⌄ (clean Antigravity quiet text style)
        let selectorBtn = PillButton(frame: .zero)
        selectorBtn.translatesAutoresizingMaskIntoConstraints = false
        selectorBtn.heightAnchor.constraint(equalToConstant: 22).isActive = true
        selectorBtn.cornerRadiusValue = 11
        selectorBtn.horizontalPadding = 7
        selectorBtn.hoverFill = t.hoverFill
        selectorBtn.imagePosition = .imageTrailing
        selectorBtn.imageHugsTitle = true
        selectorBtn.image = makeSymbol("chevron.down", size: 8.5, weight: .semibold, color: t.textSecondary)

        let devName = device?.name ?? "Device"
        let attr = NSMutableAttributedString(
            string: "\(project.name)",
            attributes: [
                .font: NSFont.systemFont(ofSize: 12, weight: .medium),
                .foregroundColor: t.textPrimary,
            ]
        )
        attr.append(NSAttributedString(
            string: " · \(devName) ",
            attributes: [
                .font: NSFont.systemFont(ofSize: 11.5, weight: .regular),
                .foregroundColor: t.textSecondary,
            ]
        ))
        selectorBtn.attributedTitle = attr
        selectorBtn.toolTip = "切换目标设备或 Flutter 项目 (\(project.cwdShort ?? project.cwd))"
        selectorBtn.target = self
        selectorBtn.action = #selector(actionOpenDeviceMenu(_:))
        selectorBtn.refreshStyle()
        stackView.addArrangedSubview(selectorBtn)

        // Right primary action pill: ▶ Run (Antigravity monochrome dark/light capsule)
        let runBtn = PillButton(frame: .zero)
        runBtn.translatesAutoresizingMaskIntoConstraints = false
        runBtn.heightAnchor.constraint(equalToConstant: 22).isActive = true
        runBtn.cornerRadiusValue = 11
        runBtn.horizontalPadding = 10
        runBtn.normalFill = t.primaryBtnBg
        runBtn.hoverFill = t.primaryBtnHoverBg
        runBtn.isEnabled = !busy
        runBtn.imagePosition = .imageLeading
        runBtn.imageHugsTitle = true
        runBtn.image = makeSymbol("play.fill", size: 9, weight: .bold, color: t.primaryBtnFg)
        runBtn.attributedTitle = NSAttributedString(
            string: "  Run",
            attributes: [
                .font: NSFont.systemFont(ofSize: 11.5, weight: .medium),
                .foregroundColor: t.primaryBtnFg,
            ]
        )
        runBtn.contentTintColor = t.primaryBtnFg
        runBtn.toolTip = "在 \(devName) 启动 \(project.name)"
        runBtn.target = self
        runBtn.action = #selector(actionLaunchCurrent)
        runBtn.refreshStyle()
        stackView.addArrangedSubview(runBtn)
        stackView.setCustomSpacing(6, after: selectorBtn)
    }

    private func renderLaunchingBar(_ item: LaunchingItem, theme t: AGTheme) {
        let dot = makeStatusDot(color: t.amber)
        stackView.addArrangedSubview(dot)
        stackView.setCustomSpacing(5, after: dot)

        let lbl = makeLabel("Starting \(item.name)…", color: t.textPrimary, size: 12, weight: .medium)
        stackView.addArrangedSubview(lbl)
        stackView.setCustomSpacing(6, after: lbl)

        let stopBtn = makeIconButton(
            symbol: "stop.fill",
            size: 10.5,
            tint: t.red,
            hoverFill: t.hoverFill,
            tooltip: "取消启动 (PID \(item.pid))",
            enabled: !busy,
            action: #selector(actionCancelLaunch(_:))
        )
        stopBtn.tag = item.pid
        stackView.addArrangedSubview(stopBtn)
    }

    private func renderRunningToolbar(_ proc: FlutterProcess, theme t: AGTheme) {
        let isPaused = proc.paused ?? false
        let canDebug = proc.canDebug ?? false
        let canStep = proc.canStep ?? false
        let canSignal = (proc.canSignal ?? false) || canDebug
        let inspectorOn = proc.inspectorEnabled ?? false
        let canInspect = canDebug && (proc.inspectorAvailable ?? false) && !isPaused

        // Process selector chip: ● shop_app ⌄
        let procBtn = PillButton(frame: .zero)
        procBtn.translatesAutoresizingMaskIntoConstraints = false
        procBtn.heightAnchor.constraint(equalToConstant: 22).isActive = true
        procBtn.cornerRadiusValue = 11
        procBtn.hoverFill = t.hoverFill
        procBtn.imagePosition = .imageLeading
        procBtn.imageHugsTitle = true
        let dotColor = isPaused ? t.amber : ((proc.vmConnected ?? false) ? t.green : t.textSecondary)
        procBtn.image = makeDotImage(color: dotColor, diameter: 6.5)

        let extraCount = (status?.processes.count ?? 1) > 1 ? " · \(status!.processes.count)" : ""
        let attr = NSMutableAttributedString(
            string: " \(proc.name)\(extraCount) ",
            attributes: [
                .font: NSFont.systemFont(ofSize: 12, weight: .medium),
                .foregroundColor: t.textPrimary,
            ]
        )
        procBtn.attributedTitle = attr
        procBtn.toolTip = "\(proc.name) · \(proc.deviceName) · PID \(proc.pid ?? proc.ddsPid ?? 0)"
        procBtn.target = self
        procBtn.action = #selector(actionOpenProcessMenu(_:))
        procBtn.refreshStyle()
        stackView.addArrangedSubview(procBtn)

        let div = makeDivider(color: t.hairline)
        stackView.addArrangedSubview(div)
        stackView.setCustomSpacing(4, after: procBtn)
        stackView.setCustomSpacing(4, after: div)

        // Pause / Continue
        let pauseBtn = makeIconButton(
            symbol: isPaused ? "play.fill" : "pause.fill",
            size: 11,
            tint: t.blue,
            hoverFill: t.hoverFill,
            tooltip: isPaused ? "Continue (Resume)" : "Pause",
            enabled: canDebug && !busy,
            action: #selector(actionDebugTool(_:))
        )
        pauseBtn.identifier = NSUserInterfaceItemIdentifier(isPaused ? "resume" : "pause")
        stackView.addArrangedSubview(pauseBtn)

        if canStep {
            let over = makeIconButton(symbol: "arrow.uturn.right", size: 11, tint: t.blue, hoverFill: t.hoverFill, tooltip: "Step Over", enabled: !busy, action: #selector(actionDebugTool(_:)))
            over.identifier = NSUserInterfaceItemIdentifier("step_over")
            stackView.addArrangedSubview(over)

            let into = makeIconButton(symbol: "arrow.down.to.line", size: 11, tint: t.blue, hoverFill: t.hoverFill, tooltip: "Step Into", enabled: !busy, action: #selector(actionDebugTool(_:)))
            into.identifier = NSUserInterfaceItemIdentifier("step_into")
            stackView.addArrangedSubview(into)

            let out = makeIconButton(symbol: "arrow.up.to.line", size: 11, tint: t.blue, hoverFill: t.hoverFill, tooltip: "Step Out", enabled: !busy, action: #selector(actionDebugTool(_:)))
            out.identifier = NSUserInterfaceItemIdentifier("step_out")
            stackView.addArrangedSubview(out)
        }

        // Hot Reload ⚡
        let reloadBtn = makeIconButton(
            symbol: "bolt.fill",
            size: 11.5,
            tint: t.amber,
            hoverFill: t.hoverFill,
            tooltip: "Hot Reload (SIGUSR1)",
            enabled: canSignal && !busy,
            action: #selector(actionDebugTool(_:))
        )
        reloadBtn.identifier = NSUserInterfaceItemIdentifier("hot_reload")
        stackView.addArrangedSubview(reloadBtn)

        // Hot Restart ↻
        let restartBtn = makeIconButton(
            symbol: "arrow.clockwise",
            size: 11.5,
            tint: t.green,
            hoverFill: t.hoverFill,
            tooltip: "Hot Restart (SIGUSR2)",
            enabled: canSignal && !busy,
            action: #selector(actionDebugTool(_:))
        )
        restartBtn.identifier = NSUserInterfaceItemIdentifier("hot_restart")
        stackView.addArrangedSubview(restartBtn)

        // Stop ⏹
        let stopBtn = makeIconButton(
            symbol: "stop.fill",
            size: 10.5,
            tint: t.red,
            hoverFill: t.hoverFill,
            tooltip: "Stop (SIGTERM)",
            enabled: canSignal && !busy,
            action: #selector(actionDebugTool(_:))
        )
        stopBtn.identifier = NSUserInterfaceItemIdentifier("stop")
        stackView.addArrangedSubview(stopBtn)

        // Widget Inspector 🔍
        let inspBtn = makeIconButton(
            symbol: "viewfinder",
            size: 12,
            tint: inspectorOn ? t.blue : t.textSecondary,
            hoverFill: t.hoverFill,
            tooltip: inspectorOn ? "关闭 Widget Inspector" : "打开 Widget Inspector",
            enabled: canInspect && !busy,
            action: #selector(actionDebugTool(_:))
        )
        inspBtn.identifier = NSUserInterfaceItemIdentifier("toggle_inspector")
        if inspectorOn {
            inspBtn.activeFill = t.blue.withAlphaComponent(0.14)
            inspBtn.refreshStyle()
        }
        stackView.addArrangedSubview(inspBtn)
    }

    // MARK: - UI Factory Helpers

    private func makeLabel(_ text: String, color: NSColor, size: CGFloat, weight: NSFont.Weight) -> NSTextField {
        let tf = NSTextField(labelWithString: text)
        tf.font = NSFont.systemFont(ofSize: size, weight: weight)
        tf.textColor = color
        tf.lineBreakMode = .byTruncatingTail
        return tf
    }

    private func makeDivider(color: NSColor) -> NSView {
        let v = NSView()
        v.wantsLayer = true
        v.layer?.backgroundColor = color.cgColor
        v.translatesAutoresizingMaskIntoConstraints = false
        v.widthAnchor.constraint(equalToConstant: 1).isActive = true
        v.heightAnchor.constraint(equalToConstant: 12).isActive = true
        return v
    }

    private func makeStatusDot(color: NSColor) -> NSView {
        let v = NSView()
        v.wantsLayer = true
        v.layer?.backgroundColor = color.cgColor
        v.layer?.cornerRadius = 3.25
        v.translatesAutoresizingMaskIntoConstraints = false
        v.widthAnchor.constraint(equalToConstant: 6.5).isActive = true
        v.heightAnchor.constraint(equalToConstant: 6.5).isActive = true
        return v
    }

    private func makeDotImage(color: NSColor, diameter: CGFloat) -> NSImage {
        let img = NSImage(size: NSSize(width: diameter + 4, height: diameter))
        img.lockFocus()
        color.setFill()
        NSBezierPath(ovalIn: NSRect(x: 4, y: 0, width: diameter, height: diameter)).fill()
        img.unlockFocus()
        return img
    }

    private func makeSymbol(_ name: String, size: CGFloat, weight: NSFont.Weight, color: NSColor) -> NSImage? {
        let cfg = NSImage.SymbolConfiguration(pointSize: size, weight: weight)
            .applying(NSImage.SymbolConfiguration(paletteColors: [color]))
        return NSImage(systemSymbolName: name, accessibilityDescription: nil)?.withSymbolConfiguration(cfg)
    }

    private func makeIconButton(
        symbol: String,
        size: CGFloat,
        tint: NSColor,
        hoverFill: NSColor,
        tooltip: String,
        enabled: Bool,
        action: Selector
    ) -> PillButton {
        let btn = PillButton(frame: .zero)
        btn.translatesAutoresizingMaskIntoConstraints = false
        btn.widthAnchor.constraint(equalToConstant: 22).isActive = true
        btn.heightAnchor.constraint(equalToConstant: 22).isActive = true
        btn.cornerRadiusValue = 11
        btn.hoverFill = hoverFill
        btn.isEnabled = enabled
        let col = enabled ? tint : theme.textMuted
        btn.image = makeSymbol(symbol, size: size, weight: .semibold, color: col)
        btn.toolTip = tooltip
        btn.target = self
        btn.action = action
        btn.refreshStyle()
        return btn
    }

    // MARK: - Actions

    @objc private func actionLaunchCurrent() {
        guard !busy, let proj = resolveTargetProject() else { return }
        let device = resolveSelectedDevice()
        var args = ["--cli", "launch", "--cwd=\(proj.cwd)", "--name=\(proj.name)"]
        if let dev = device {
            args.append("--device=\(dev.id)")
            args.append("--deviceName=\(dev.name)")
        }
        runCliMutation(args)
    }

    @objc private func actionCancelLaunch(_ sender: NSButton) {
        guard !busy, sender.tag > 0 else { return }
        runCliMutation(["--cli", "stop-launch", "--pid=\(sender.tag)"])
    }

    @objc private func actionDebugTool(_ sender: NSButton) {
        guard !busy, let proc = resolveActiveProcess(), let act = sender.identifier?.rawValue else { return }
        var args = ["--cli", "action", "--id=\(proc.id)", "--action=\(act)"]
        if let pid = proc.pid {
            args.append("--pid=\(pid)")
        }
        runCliMutation(args)
    }

    @objc private func actionOpenDeviceMenu(_ sender: NSButton) {
        let menu = NSMenu()
        let selectedDev = resolveSelectedDevice()
        let devices = status?.devices ?? []

        let devHeader = NSMenuItem(title: "目标设备", action: nil, keyEquivalent: "")
        devHeader.isEnabled = false
        menu.addItem(devHeader)

        if devices.isEmpty {
            let none = NSMenuItem(title: "未检测到设备（点下方刷新）", action: nil, keyEquivalent: "")
            none.isEnabled = false
            menu.addItem(none)
        } else {
            for dev in devices {
                let plat = dev.targetPlatform.map { " (\($0))" } ?? ""
                let item = NSMenuItem(title: "\(dev.name)\(plat)", action: #selector(selectDeviceItem(_:)), keyEquivalent: "")
                item.target = self
                item.representedObject = dev.id
                if dev.id == selectedDev?.id { item.state = .on }
                menu.addItem(item)
            }
        }

        let refreshItem = NSMenuItem(title: "刷新设备列表…", action: #selector(actionRefreshDevices), keyEquivalent: "")
        refreshItem.target = self
        menu.addItem(refreshItem)

        var projects: [FlutterProjectInfo] = []
        var seen = Set<String>()
        if let ws = status?.activeWorkspace?.flutterProject {
            projects.append(ws)
            seen.insert(ws.cwd)
        }
        for h in status?.history ?? [] where !seen.contains(h.cwd) {
            projects.append(FlutterProjectInfo(name: h.name, cwd: h.cwd, cwdShort: h.cwdShort, target: h.target, targetRelative: h.targetRelative))
            seen.insert(h.cwd)
        }
        if projects.count > 1 {
            menu.addItem(.separator())
            let projHeader = NSMenuItem(title: "切换 Flutter 项目", action: nil, keyEquivalent: "")
            projHeader.isEnabled = false
            menu.addItem(projHeader)
            let curProj = resolveTargetProject()
            for p in projects {
                let item = NSMenuItem(title: "\(p.name) · \(p.cwdShort ?? p.cwd)", action: #selector(selectProjectItem(_:)), keyEquivalent: "")
                item.target = self
                item.representedObject = p.cwd
                if p.cwd == curProj?.cwd { item.state = .on }
                menu.addItem(item)
            }
        }

        isMenuOpen = true
        menu.popUp(positioning: nil, at: NSPoint(x: 0, y: sender.bounds.height + 4), in: sender)
        isMenuOpen = false
    }

    @objc private func actionOpenProcessMenu(_ sender: NSButton) {
        let menu = NSMenu()
        let active = resolveActiveProcess()

        let header = NSMenuItem(title: "运行中的 Flutter 进程", action: nil, keyEquivalent: "")
        header.isEnabled = false
        menu.addItem(header)

        for p in status?.processes ?? [] {
            let stateText = (p.paused ?? false) ? "Paused" : "Running"
            let item = NSMenuItem(
                title: "\(p.name) · \(p.deviceName) · \(stateText)",
                action: #selector(selectProcessItem(_:)),
                keyEquivalent: ""
            )
            item.target = self
            item.representedObject = p.id
            if p.id == active?.id { item.state = .on }
            menu.addItem(item)
        }

        if let urlStr = active?.devtoolsUrl, !urlStr.isEmpty {
            menu.addItem(.separator())
            let dt = NSMenuItem(title: "打开 Flutter DevTools ↗", action: #selector(openDevToolsItem(_:)), keyEquivalent: "")
            dt.target = self
            dt.representedObject = urlStr
            menu.addItem(dt)
        }

        if let proj = resolveTargetProject(),
           !(status?.processes.contains(where: { $0.cwd == proj.cwd }) ?? false) {
            menu.addItem(.separator())
            let launchOther = NSMenuItem(title: "▶ 再启动 \(proj.name)", action: #selector(actionLaunchCurrent), keyEquivalent: "")
            launchOther.target = self
            menu.addItem(launchOther)
        }

        menu.addItem(.separator())
        let reset = NSMenuItem(title: "重置悬浮条位置", action: #selector(actionResetPosition), keyEquivalent: "")
        reset.target = self
        menu.addItem(reset)

        isMenuOpen = true
        menu.popUp(positioning: nil, at: NSPoint(x: 0, y: sender.bounds.height + 4), in: sender)
        isMenuOpen = false
    }

    @objc private func selectDeviceItem(_ sender: NSMenuItem) {
        guard let devId = sender.representedObject as? String else { return }
        prefs.selectedDeviceId = devId
        savePrefs()
        renderHud()
    }

    @objc private func selectProjectItem(_ sender: NSMenuItem) {
        guard let cwd = sender.representedObject as? String else { return }
        prefs.selectedProjectCwd = cwd
        savePrefs()
        renderHud()
    }

    @objc private func selectProcessItem(_ sender: NSMenuItem) {
        guard let id = sender.representedObject as? String else { return }
        selectedProcId = id
        renderHud()
    }

    @objc private func openDevToolsItem(_ sender: NSMenuItem) {
        guard let urlStr = sender.representedObject as? String, let url = URL(string: urlStr) else { return }
        NSWorkspace.shared.open(url)
    }

    // MARK: - Backend CLI Bridge

    private func runNode(_ args: [String], completion: @escaping (Data?) -> Void) {
        cliQueue.async {
            let proc = Process()
            let nodeBin = Paths.resolveNodeBin()
            if nodeBin == "/usr/bin/env" {
                proc.executableURL = URL(fileURLWithPath: "/usr/bin/env")
                proc.arguments = ["node", Paths.serverScript] + args
            } else {
                proc.executableURL = URL(fileURLWithPath: nodeBin)
                proc.arguments = [Paths.serverScript] + args
            }
            let pipe = Pipe()
            proc.standardOutput = pipe
            proc.standardError = FileHandle.nullDevice
            do {
                try proc.run()
                let data = pipe.fileHandleForReading.readDataToEndOfFile()
                proc.waitUntilExit()
                DispatchQueue.main.async {
                    completion(proc.terminationStatus == 0 ? data : nil)
                }
            } catch {
                DispatchQueue.main.async { completion(nil) }
            }
        }
    }

    private func fetchStatus(refreshDevices: Bool) {
        var args = ["--cli", "status"]
        if refreshDevices { args.append("--refresh-devices=true") }
        runNode(args) { [weak self] data in
            guard let self, let data else { return }
            if let decoded = try? JSONDecoder().decode(StatusPayload.self, from: data) {
                self.status = decoded
                self.rebuildStatusBarMenu()
                self.renderHud()
            }
        }
    }

    private func runCliMutation(_ args: [String]) {
        busy = true
        renderHud()
        runNode(args) { [weak self] _ in
            guard let self else { return }
            self.busy = false
            self.fetchStatus(refreshDevices: false)
        }
    }
}

// MARK: - Entry

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let delegate = FlutterHudController()
app.delegate = delegate
app.run()
