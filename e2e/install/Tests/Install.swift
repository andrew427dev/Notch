import XCTest

final class GolfInstall: XCTestCase {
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
        for _ in 0..<6 {
            if sheetAction(["Add to Home Screen"]) != nil { break }
            if let more = sheetAction(["View More", "Show More"]) {
                more.tap()
            } else if sheet.exists {
                let from = sheet.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.85))
                let to = sheet.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.20))
                from.press(forDuration: 0.1, thenDragTo: to)
            } else {
                safari.swipeUp()
            }
        }
        guard let add = sheetAction(["Add to Home Screen"]) else {
            XCTFail("Installation action unavailable. " + safari.debugDescription + springboard.debugDescription)
            return
        }
        add.tap()
        let confirm = safari.buttons["Add"].firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout: 8), safari.debugDescription)
        confirm.tap()
        let spring = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        if !spring.wait(for: .runningForeground, timeout: 5) { XCUIDevice.shared.press(.home) }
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
            self.add(XCTAttachment(screenshot: XCUIScreen.main.screenshot()))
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
