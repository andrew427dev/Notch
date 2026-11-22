import XCTest

final class GolfInstall: XCTestCase {
    func testInstallFromSafariAndOpenFromHomeScreen() throws {
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.activate()
        let home = safari.staticTexts["나의 라운드"]
        XCTAssertTrue(home.waitForExistence(timeout: 35), safari.debugDescription)
        let share = safari.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] 'Share' OR identifier == 'ShareButton'")).firstMatch
        XCTAssertTrue(share.waitForExistence(timeout: 10), safari.debugDescription)
        share.tap()
        let add = safari.descendants(matching: .any).matching(NSPredicate(format: "label == 'Add to Home Screen'")).firstMatch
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
