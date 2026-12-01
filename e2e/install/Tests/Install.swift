import XCTest
import Vision
import UIKit

final class GolfInstall: XCTestCase {
    @MainActor
    func testInstallFromSafariAndOpenFromHomeScreen() throws {
        continueAfterFailure = false
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.activate()
        let home = safari.staticTexts["나의 라운드"]
        XCTAssertTrue(home.waitForExistence(timeout: 35), safari.debugDescription)
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let shareQuery = NSPredicate(format: "identifier == 'ShareButton' OR label IN[c] %@",
                                     ["Share", "Share…", "Share..."])
        func shareControl() -> XCUIElement? {
            for app in [safari, springboard] {
                let matches = app.descendants(matching: .any).matching(shareQuery)
                if let target = matches.allElementsBoundByIndex.first(where: { $0.isHittable && !$0.frame.isEmpty }) {
                    return target
                }
            }
            return nil
        }
        func waitForShare() -> XCUIElement? {
            let deadline = Date(timeIntervalSinceNow: 4)
            repeat {
                if let control = shareControl() { return control }
                RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.2))
            } while Date() < deadline
            return nil
        }
        // This onboarding popover intercepts taps on the toolbar until its own Close is tapped.
        let tip = safari.otherElements["TipView"].firstMatch
        if tip.waitForExistence(timeout: 3),
           tip.staticTexts["View Bookmarks, Share Menu, and Open Tabs"].exists {
            let close = tip.buttons["Close"].firstMatch
            XCTAssertTrue(close.waitForExistence(timeout: 4), tip.debugDescription)
            close.tap()
            let dismissed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: tip)
            XCTAssertEqual(XCTWaiter.wait(for: [dismissed], timeout: 5), .completed, safari.debugDescription)
        }
        let pageMenu = safari.otherElements["PageFormatMenu"].firstMatch
        let toolbarMore = safari.buttons.matching(NSPredicate(
            format: "label == 'More' AND identifier != 'MoreMenuItem'"
        )).firstMatch
        var share = shareControl()
        // On a fresh phone the first toolbar tap can dismiss Safari's onboarding tip.
        for _ in 0..<2 {
            guard share == nil, !pageMenu.exists, toolbarMore.exists, toolbarMore.isHittable else { break }
            toolbarMore.tap()
            share = waitForShare()
        }
        if share == nil {
            let pageButton = safari.buttons["PageFormatMenuButton"].firstMatch
            if !pageMenu.exists, pageButton.exists, pageButton.isHittable {
                pageButton.tap()
            }
            if pageMenu.waitForExistence(timeout: 4) {
                let more = pageMenu.buttons["MoreMenuItem"].firstMatch
                if more.exists && more.isHittable { more.tap() }
                share = waitForShare()
            }
        }
        guard let share else {
            let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            attachment.name = "Safari controls at share step"
            attachment.lifetime = .keepAlways
            self.add(attachment)
            XCTFail("Share action unavailable. " + safari.debugDescription + springboard.debugDescription)
            return
        }
        share.tap()
        func sheetAction(_ labels: [String]) -> XCUIElement? {
            for app in [safari, springboard] {
                let query = app.descendants(matching: .any).matching(NSPredicate(format: "label IN %@", labels))
                if let item = query.allElementsBoundByIndex.first(where: { $0.isHittable && !$0.frame.isEmpty }) {
                    return item
                }
            }
            return nil
        }
        let sheet = safari.descendants(matching: .any)["ShareSheet.RemoteContainerView"].firstMatch
        _ = sheet.waitForExistence(timeout: 8)
        // Some Safari share popovers expose only their remote container to XCTest.
        // Read real visible labels inside that container when accessibility has no action.
        func visibleLabel(_ labels: [String]) throws -> XCUICoordinate? {
            guard sheet.exists, !sheet.frame.isEmpty, safari.frame.contains(sheet.frame),
                  let image = sheet.screenshot().image.cgImage else { return nil }
            let recognition = VNRecognizeTextRequest()
            recognition.recognitionLevel = .accurate
            recognition.recognitionLanguages = ["en-US"]
            try VNImageRequestHandler(cgImage: image, options: [:]).perform([recognition])
            for observation in recognition.results ?? [] {
                guard let phrase = observation.topCandidates(1).first,
                      phrase.confidence >= 0.8,
                      labels.contains(where: { phrase.string.caseInsensitiveCompare($0) == .orderedSame })
                else { continue }
                let box = observation.boundingBox
                return sheet.coordinate(withNormalizedOffset: CGVector(dx: box.midX, dy: 1 - box.midY))
            }
            return nil
        }
        func tapAction(_ labels: [String]) throws -> Bool {
            if let element = sheetAction(labels) {
                element.tap()
                return true
            }
            if let coordinate = try visibleLabel(labels) {
                coordinate.tap()
                return true
            }
            return false
        }
        var selectedAddToHome = false
        for attempt in 0...6 {
            if try tapAction(["Add to Home Screen"]) {
                selectedAddToHome = true
                break
            }
            guard attempt < 6 else { break }
            if try !tapAction(["View More", "Show More"]) {
                // A gesture on Safari expands the popover before scrolling its actions.
                safari.swipeUp()
            }
        }
        guard selectedAddToHome else {
            let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            attachment.name = "Share sheet at install action"
            attachment.lifetime = .keepAlways
            self.add(attachment)
            XCTFail("Installation action unavailable. " + safari.debugDescription + springboard.debugDescription)
            return
        }
        func capture(_ name: String) {
            let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            attachment.name = name
            attachment.lifetime = .keepAlways
            self.add(attachment)
        }
        // Safari creates a disabled Add before it loads the web-app name, URL and icon.
        let navigation = safari.navigationBars["Add to Home Screen"].firstMatch
        let confirm = navigation.buttons["Add"].firstMatch
        let form = safari.tables.containing(.staticText, identifier: "https://notch-ave.pages.dev/").firstMatch
        let name = form.textFields.matching(NSPredicate(format: "value IN[c] %@", ["Notch", "노치"])).firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 25), safari.debugDescription)
        let openAsApp = form.switches["Open as Web App"].firstMatch
        if openAsApp.exists {
            if openAsApp.value as? String == "0" { openAsApp.tap() }
            XCTAssertEqual(openAsApp.value as? String, "1", safari.debugDescription)
        }
        let ready = XCTNSPredicateExpectation(
            predicate: NSPredicate(format: "exists == true AND enabled == true AND hittable == true"), object: confirm
        )
        XCTAssertEqual(XCTWaiter.wait(for: [ready], timeout: 12), .completed, safari.debugDescription)
        capture("Ready Safari installation form")
        confirm.tap()
        let closed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: confirm)
        XCTAssertEqual(XCTWaiter.wait(for: [closed], timeout: 8), .completed, safari.debugDescription)
        let spring = springboard
        let anyIcon = spring.icons.firstMatch
        // SpringBoard is also foreground in the app switcher, where no app icons exist.
        if !anyIcon.waitForExistence(timeout: 5) { XCUIDevice.shared.press(.home) }
        guard anyIcon.waitForExistence(timeout: 10) else {
            capture("SpringBoard without home icons after Add")
            XCTFail("Home screen grid unavailable after Add. " + spring.debugDescription)
            return
        }
        let icons = spring.icons.matching(NSPredicate(format: "label BEGINSWITH[c] 'Notch' OR label BEGINSWITH '노치'"))
        func visibleIcon() -> XCUIElement? {
            icons.allElementsBoundByIndex.first(where: { $0.isHittable && !$0.frame.isEmpty })
        }
        var found = visibleIcon()
        for _ in 0..<4 {
            if found != nil { break }
            print("Home icons: " + spring.icons.allElementsBoundByIndex.map { $0.label }.joined(separator: ", "))
            spring.swipeLeft()
            found = visibleIcon()
        }
        guard let icon = found else {
            capture("Home screen with no Notch icon")
            XCTFail("No hittable installed icon. " + spring.debugDescription)
            return
        }
        icon.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        let standalone = XCUIApplication(bundleIdentifier: "com.apple.webapp")
        let start = standalone.buttons["새 라운드"].firstMatch
        XCTAssertTrue(start.waitForExistence(timeout: 25), standalone.debugDescription)
        XCTAssertFalse(standalone.buttons["ShareButton"].exists)
        start.tap()
        XCTAssertTrue(standalone.buttons["라운드 시작"].waitForExistence(timeout: 10))
    }
}
