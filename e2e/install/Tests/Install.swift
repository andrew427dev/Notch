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
        let add = safari.descendants(matching: .any).matching(NSPredicate(format: "label == 'Add to Home Screen'")).firstMatch
        let showMore = safari.buttons.matching(NSPredicate(format: "label == 'View More' OR label == 'Show More'")).firstMatch
        if showMore.exists && showMore.isHittable && !add.isHittable { showMore.tap() }
        for _ in 0..<4 {
            if add.exists && add.isHittable { break }
            safari.swipeUp()
        }
        XCTAssertTrue(add.exists && add.isHittable, safari.debugDescription)
        add.tap()
        let confirm = safari.buttons["Add"].firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout: 8), safari.debugDescription)
        confirm.tap()
        XCUIDevice.shared.press(.home)
        let spring = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let icon = spring.icons.matching(NSPredicate(format: "label BEGINSWITH 'Golf Ledger'")).firstMatch
        for _ in 0..<4 {
            if icon.exists && icon.isHittable { break }
            spring.swipeLeft()
        }
        XCTAssertTrue(icon.exists && icon.isHittable, spring.debugDescription)
        icon.tap()
        let standalone = XCUIApplication(bundleIdentifier: "com.apple.webapp")
        let start = standalone.buttons["새 라운드"].firstMatch
        XCTAssertTrue(start.waitForExistence(timeout: 25), standalone.debugDescription)
        XCTAssertFalse(standalone.buttons["ShareButton"].exists)
        start.tap()
        XCTAssertTrue(standalone.buttons["라운드 시작"].waitForExistence(timeout: 10))
    }
}
