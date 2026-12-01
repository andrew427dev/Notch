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
        let shareQuery = NSPredicate(format: "label BEGINSWITH[c] 'Share' OR identifier == 'ShareButton'")
        func shareControl() -> XCUIElement? {
            for app in [safari, springboard] {
                let found = app.descendants(matching: .any).matching(shareQuery).allElementsBoundByIndex
                if let target = found.first(where: { $0.exists && $0.isHittable }) { return target }
            }
            return nil
        }
        if shareControl() == nil {
            let more = safari.buttons["More"]
            XCTAssertTrue(more.waitForExistence(timeout: 8), safari.debugDescription)
            more.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
            let visible = safari.descendants(matching: .any).matching(shareQuery).firstMatch
            if !visible.waitForExistence(timeout: 3) && shareControl() == nil {
                let menu = safari.buttons["Page Menu"]
                if menu.exists && menu.isHittable { menu.tap() }
            }
        }
        guard let share = shareControl() else {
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
        let confirm = safari.buttons["Add"].firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout: 8), safari.debugDescription)
        capture("Safari installation form")
        let address = safari.descendants(matching: .any).matching(NSPredicate(
            format: "label MATCHES[c] %@ OR value MATCHES[c] %@", #"(https://)?notch-ave\.pages\.dev/?(#.*)?"#, #"(https://)?notch-ave\.pages\.dev/?(#.*)?"#
        )).firstMatch
        print("Installation form exposes the production address: \(address.exists)")
        let openAsApp = safari.switches["Open as Web App"].firstMatch
        if openAsApp.exists {
            if openAsApp.value as? String == "0" { openAsApp.tap() }
            XCTAssertEqual(openAsApp.value as? String, "1", safari.debugDescription)
        }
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
