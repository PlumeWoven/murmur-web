// Walks through the web app in WebKit, the engine Safari uses, at the size of an iPhone and without sound.
// walk <address> <steps.js> <folder for pictures>. The steps are JavaScript; a line "//shot name" takes a picture, and "//press x y" and "//release x y" are a real press, which scripts can't make.
import AppKit
import WebKit
@MainActor final class Walk: NSObject, WKNavigationDelegate, WKScriptMessageHandler, WKUIDelegate {
    let w: WKWebView, win: NSWindow; var loaded: CheckedContinuation<Void, Never>?; var bad = 0
    init(_ width: Double, _ height: Double) {
        let c = WKWebViewConfiguration(); c.mediaTypesRequiringUserActionForPlayback = []
        c.websiteDataStore = ProcessInfo.processInfo.environment["KEEP"] == nil ? .nonPersistent() : .default()
        c.userContentController.addUserScript(WKUserScript(source: "for(const k of ['error','warn'])console[k]=(o=>(...a)=>{webkit.messageHandlers.log.postMessage(k+': '+a.map(x=>x?.stack?x+' '+x.stack:x).join(' '));o(...a)})(console[k]);addEventListener('error',e=>webkit.messageHandlers.log.postMessage('error: '+e.message+' '+e.filename+':'+e.lineno));addEventListener('unhandledrejection',e=>webkit.messageHandlers.log.postMessage('error: unhandled '+e.reason+' '+(e.reason?.stack||'')))", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        w = WKWebView(frame: NSRect(x: 0, y: 0, width: width, height: height), configuration: c)
        win = NSWindow(contentRect: NSRect(x: -4000, y: 0, width: width, height: height), styleMask: .borderless, backing: .buffered, defer: false)
        super.init()
        c.userContentController.addUserScript(WKUserScript(source: "(() => { const m = HTMLMediaElement.prototype, set = Object.getOwnPropertyDescriptor(m, 'muted').set, play = m.play; m.play = function () { set.call(this, true); return play.call(this) }; Object.defineProperty(m, 'muted', { get: Object.getOwnPropertyDescriptor(m, 'muted').get, set() { set.call(this, true) } }); if (self.speechSynthesis) { const speak = SpeechSynthesis.prototype.speak; SpeechSynthesis.prototype.speak = function (u) { u.volume = 0; speak.call(this, u) } } })()", injectionTime: .atDocumentStart, forMainFrameOnly: false))
        c.userContentController.add(self, name: "log"); w.navigationDelegate = self; w.uiDelegate = self
        w.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1"
        // Silent twice over. The page itself is muted (the plain number 1; an NSNumber would arrive as an address), and nothing in it may start a sound that isn't muted.
        let mute = Selector(("_setPageMuted:")); if w.responds(to: mute) { typealias F = @convention(c) (AnyObject, Selector, UInt) -> Void; unsafeBitCast(w.method(for: mute), to: F.self)(w, mute, 1) }
        // Off the screen, but not put to sleep for it.
        let hidden = Selector(("_setWindowOcclusionDetectionEnabled:")); if w.responds(to: hidden) { typealias F = @convention(c) (AnyObject, Selector, Bool) -> Void; unsafeBitCast(w.method(for: hidden), to: F.self)(w, hidden, false) } else { print("  [may be slowed down]") }
        win.contentView = w; win.orderBack(nil)
    }
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) { let t = "\(m.body)"; if t.hasPrefix("error") { bad += 1 }; print("  [\(t)]") }
    func webView(_ v: WKWebView, didFinish n: WKNavigation!) { loaded?.resume(); loaded = nil }
    func webView(_ v: WKWebView, didFail n: WKNavigation!, withError e: Error) { print("  [failed \(e)]"); loaded?.resume(); loaded = nil }
    func webView(_ v: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { print("  [failed \(e)]"); bad += 1; loaded?.resume(); loaded = nil }
    func webView(_ v: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo) async -> Bool { true }
    func go(_ u: String) async { await withCheckedContinuation { loaded = $0; w.load(URLRequest(url: URL(string: u)!)) } }
    /// The window as it is really drawn: ordinary pictures leave out the colours of highlights.
    func shot(_ to: String) async {
        typealias F = @convention(c) (CGRect, UInt32, UInt32, UInt32) -> Unmanaged<CGImage>?
        if let f = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGWindowListCreateImage"), let i = unsafeBitCast(f, to: F.self)(.null, 8, UInt32(win.windowNumber), 1)?.takeRetainedValue(), i.width > 100 { try? NSBitmapImageRep(cgImage: i).representation(using: .png, properties: [:])!.write(to: URL(filePath: to)); return }
        print("  [plain picture]"); let c = WKSnapshotConfiguration(); c.afterScreenUpdates = true
        if let i = try? await w.takeSnapshot(configuration: c), let t = i.tiffRepresentation, let b = NSBitmapImageRep(data: t) { try? b.representation(using: .png, properties: [:])!.write(to: URL(filePath: to)) } else { print("  [no picture]") } }
}
setvbuf(stdout, nil, _IOLBF, 0)
let a = CommandLine.arguments, app = NSApplication.shared, awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .latencyCritical], reason: "testing"); app.setActivationPolicy(.accessory)
Task { @MainActor in
    let e = ProcessInfo.processInfo.environment, size = (e["SIZE"] ?? "402x874").split(separator: "x").map { Double($0)! }, k = Walk(size[0], size[1])
    if e["DARK"] != nil { k.win.appearance = NSAppearance(named: .darkAqua) } else { k.win.appearance = NSAppearance(named: .aqua) }
    await k.go(a[1])
    let helpers = (try? String(contentsOfFile: URL(filePath: a[2]).deletingLastPathComponent().appending(path: "helpers.js").path, encoding: .utf8)) ?? ""
    nonisolated(unsafe) var part = ""
    @MainActor func run() async { if part.allSatisfy(\.isWhitespace) { return }; let s = part; part = ""
        do { if let r = try await k.w.callAsyncJavaScript(helpers + s, contentWorld: .page), !(r is NSNull) { print("  → \(r)") } }
        catch { k.bad += 1; print("FAILED: \((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error)\n   in: \(s.prefix(300))"); await k.shot(a[3] + "/failed.png"); exit(1) } }
    for l in try String(contentsOfFile: a[2], encoding: .utf8).components(separatedBy: "\n") {
        if l.hasPrefix("//shot ") { await run(); try? await Task.sleep(for: .milliseconds(450)); await k.shot(a[3] + "/" + l.dropFirst(7) + ".png") }
        else if l.hasPrefix("//step") { await run(); print(l.dropFirst(6)) }
        else if l.hasPrefix("//press ") || l.hasPrefix("//release ") { await run(); let n = l.split(separator: " ").compactMap { Double($0) }, down = l.hasPrefix("//press")
            let v = NSEvent.mouseEvent(with: down ? .leftMouseDown : .leftMouseUp, location: NSPoint(x: n[0], y: k.w.frame.height - n[1]), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: k.win.windowNumber, context: nil, eventNumber: 1, clickCount: 1, pressure: down ? 1 : 0)!; if down { k.w.mouseDown(with: v) } else { k.w.mouseUp(with: v) }; try? await Task.sleep(for: .milliseconds(300)) }
        else if l.hasPrefix("//reload") { await run(); await k.go(k.w.url!.absoluteString) }
        else if l.hasPrefix("//wait ") { await run(); try? await Task.sleep(for: .seconds(Double(l.dropFirst(7))!)) }
        else { part += l + "\n" }
    }
    await run(); print(k.bad == 0 ? "ALL GOOD" : "\(k.bad) PROBLEMS"); exit(k.bad == 0 ? 0 : 1)
}
DispatchQueue.main.asyncAfter(deadline: .now() + (Double(ProcessInfo.processInfo.environment["LIMIT"] ?? "60")!)) { print("TOOK TOO LONG"); exit(1) }
app.run()
