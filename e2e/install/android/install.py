"""Drive only the fresh AVD. Keep partial milestones and native evidence on every outcome."""
import json
import os
from pathlib import Path
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

evidence = Path(os.environ['EVIDENCE'])
origin = 'https://notch-ave.pages.dev/'
summary = {'origin': origin, 'browserDocumentLoaded': False, 'browserHome': False, 'installAction': None,
           'confirmations': [], 'newWebApks': [], 'launcherTap': None, 'standaloneHome': False}


def run(*args, check=True, seconds=12):
    return subprocess.run(args, check=check, capture_output=True, text=True, timeout=seconds).stdout.strip()


def shell(*args, **options):
    return run('adb', 'shell', *args, **options)


def shot(name):
    with (evidence / (name + '.png')).open('wb') as output:
        subprocess.run(['adb', 'exec-out', 'screencap', '-p'], stdout=output, check=True, timeout=12)


def tree():
    # Each dump is fresh. Ignore intermittent idle/keyboard transition timeouts.
    try:
        shell('rm', '-f', '/sdcard/window.xml')
        shell('uiautomator', 'dump', '/sdcard/window.xml', seconds=7)
        return ET.fromstring(run('adb', 'exec-out', 'cat', '/sdcard/window.xml'))
    except (ET.ParseError, subprocess.SubprocessError):
        return ET.Element('hierarchy')


def save(name, ui=None):
    shot(name)
    ET.ElementTree(ui if ui is not None else tree()).write(evidence / (name + '.xml'), encoding='utf-8')


def find(ui, labels=(), ids=()):
    for node in ui.iter('node'):
        a = node.attrib
        if (a.get('text', '').strip().casefold() in labels or
                a.get('content-desc', '').strip().casefold() in labels or
                a.get('resource-id', '').split('/')[-1] in ids):
            return node
    return None


def tap(node):
    left, top, right, bottom = map(int, re.fullmatch(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', node.get('bounds')).groups())
    shell('input', 'tap', str((left + right) // 2), str((top + bottom) // 2))


def pages():
    try:
        return json.loads(run('node', str(Path(__file__).with_name('page.mjs')), seconds=8))
    except (ValueError, subprocess.SubprocessError):
        return []


def home(pages_seen, standalone):
    expected = urlsplit(origin)
    for page in pages_seen:
        url = urlsplit(page.get('url', ''))
        if ((url.scheme, url.netloc, url.path) == (expected.scheme, expected.netloc, '/')
                and page.get('visible') is True and page.get('ready') is True
                and page.get('heading') == '나의 라운드' and page.get('standalone') is standalone):
            return True
    return False


def launcher_icon(ui):
    labels = {'notch', '노치', 'notch · 노치 골프 스코어'}
    for node in ui.iter('node'):
        a = node.attrib
        if (a.get('package') in ('com.google.android.apps.nexuslauncher', 'com.android.launcher3')
                and a.get('enabled') == 'true' and a.get('clickable') == 'true'
                and any(a.get(key, '').strip().casefold() in labels for key in ('text', 'content-desc'))):
            return node
    return None


def webapks():
    return {line.removeprefix('package:') for line in shell('pm', 'list', 'packages', 'org.chromium.webapk').splitlines()
            if line.startswith('package:org.chromium.webapk.')}


def install_confirmation(ui):
    labels = {'install', 'install app', 'add to home screen', 'add automatically', 'add'}
    candidates = []
    for node in ui.iter('node'):
        a = node.attrib
        if a.get('clickable') != 'true' or a.get('enabled') != 'true':
            continue
        if not any(a.get(key, '').strip().casefold() in labels for key in ('text', 'content-desc')):
            continue
        if a.get('resource-id', '').split('/')[-1] in ('positive_button', 'button1'):
            return node
        candidates.append(node)
    return candidates[0] if candidates else None


def record_install_diagnostics(initial_packages):
    # Capture evidence before HOME clears any external installer failure dialog.
    save('03-post-confirmation')
    current = set(shell('pm', 'list', 'packages', '-3').splitlines())
    summary['newThirdPartyPackages'] = sorted(current - initial_packages)
    logs = run('adb', 'logcat', '-d', '-t', '5000', check=False, seconds=15)
    interesting = [line for line in logs.splitlines()
                   if re.search(r'webapk|webapp|packageinstaller|installservice|install.*fail|install.*denied',
                                line, re.IGNORECASE)]
    (evidence / 'android-install.log').write_text('\n'.join(interesting[-350:]) + '\n')


def onboarding_action(ui):
    return find(ui, ('use without an account', 'continue without an account', 'use without account',
                     'accept & continue', 'no thanks', 'not now', "don’t allow", "don't allow", 'dismiss',
                     'skip', 'got it', 'continue without signing in'), ('fre_dismiss_button', 'negative_button'))


def reopen_from_launcher():
    shell('input', 'keyevent', 'KEYCODE_HOME')
    time.sleep(1)
    width, height = map(int, re.findall(r'(\d+)x(\d+)', shell('wm', 'size'))[-1])
    for page in range(3):
        ui = tree()
        save(f'04-launcher-page-{page}', ui)
        icon = launcher_icon(ui)
        if icon is not None:
            tap(icon)
            summary['launcherTap'] = {key: icon.get(key) for key in ('package', 'text', 'content-desc', 'bounds')}
            deadline = time.monotonic() + 30
            while time.monotonic() < deadline:
                actual = pages()
                summary['reopenedPages'] = actual
                if home(actual, True):
                    summary['standaloneHome'] = True
                    save('05-standalone-home')
                    return
                time.sleep(1)
            save('05-launch-result')
            raise RuntimeError('The launcher icon was tapped, but a visible standalone Notch home did not appear.')
        if page < 2:
            shell('input', 'swipe', str(width * 8 // 10), str(height // 2),
                  str(width * 2 // 10), str(height // 2), '350')
    raise RuntimeError('No clickable Notch icon was found on the Android home screen.')


def check():
    initial_packages = webapks()
    initial_third_party = set(shell('pm', 'list', 'packages', '-3').splitlines())
    run('adb', 'forward', 'tcp:9222', 'localabstract:chrome_devtools_remote')
    shell('am', 'start', '-a', 'android.intent.action.VIEW', '-d', origin, '-p', 'com.android.chrome')
    deadline = time.monotonic() + 80
    while time.monotonic() < deadline:
        ui = tree()
        live_pages = pages()
        dom_ready = home(live_pages, False)
        if dom_ready:
            summary['browserDocumentLoaded'] = True
            summary['browserPages'] = live_pages
        # Native Chrome can overlay a notification prompt after the site DOM is ready.
        action = onboarding_action(ui)
        if action is not None:
            tap(action)
            time.sleep(1)
            continue
        native_home = find(ui, ('나의 라운드',)) is not None and find(ui, ('고급 경기 · 포인트', '새 라운드')) is not None
        menu = find(ui, ('more options',), ('menu_button',))
        if (dom_ready or native_home) and menu is not None:
            summary['browserHome'] = True
            save('01-chrome-home', ui)
            break
        time.sleep(1)
    if not summary['browserHome']:
        raise RuntimeError('Chrome did not display the Korean Notch round home on this Android image.')
    menu = find(tree(), ('more options',), ('menu_button',))
    if menu is None:
        raise RuntimeError('Chrome overflow button unavailable.')
    tap(menu)
    time.sleep(1)
    ui = tree()
    save('02-chrome-menu', ui)
    labels = ('install app', 'add to home screen', 'add to home screen…', 'install')
    for attempt in range(3):
        action = find(ui, labels, ('install_webapp_id', 'add_to_homescreen_id'))
        if action is not None:
            break
        if attempt < 2:
            width, height = map(int, re.findall(r'(\d+)x(\d+)', shell('wm', 'size'))[-1])
            shell('input', 'swipe', str(width * 3 // 4), str(height * 8 // 10), str(width * 3 // 4), str(height * 3 // 10), '400')
            ui = tree()
    if action is None:
        raise RuntimeError('Chrome did not offer Install app or Add to home screen.')
    summary['installAction'] = action.get('text') or action.get('content-desc') or action.get('resource-id')
    tap(action)
    deadline = time.monotonic() + 90
    while time.monotonic() < deadline:
        if summary['confirmations'] and webapks() - initial_packages:
            break
        ui = tree()
        action = install_confirmation(ui)
        if action is not None and len(summary['confirmations']) < 4:
            save(f"03-install-prompt-{len(summary['confirmations']) + 1}", ui)
            tap(action)
            summary['confirmations'].append({
                'label': action.get('text') or action.get('content-desc'), 'package': action.get('package'),
                'id': action.get('resource-id'), 'class': action.get('class')
            })
            if action.get('package') in ('com.google.android.apps.nexuslauncher', 'com.android.launcher3'):
                break
        else:
            shortcut = find(ui, ('create shortcut',))
            if shortcut is not None and not summary.get('shortcutAction'):
                summary['shortcutAction'] = True
                save('03-shortcut-offered', ui)
                tap(shortcut)
        time.sleep(2)
    if not summary['confirmations']:
        raise RuntimeError('No enabled Android or Chrome home installation confirmation was observed.')
    record_install_diagnostics(initial_third_party)
    (evidence / 'shortcut-service.txt').write_text(shell('dumpsys', 'shortcut'))
    try:
        reopen_from_launcher()
    finally:
        # WebAPK is one packaging option. Android can also pin a standalone Chrome web app.
        summary['newWebApks'] = sorted(webapks() - initial_packages)


def main():
    try:
        check()
    except Exception as error:
        summary['error'] = str(error)
        raise
    finally:
        (evidence / 'milestones.json').write_text(json.dumps(summary, indent=2, ensure_ascii=False) + '\n')
        print(json.dumps(summary, indent=2, ensure_ascii=False), flush=True)
        save('last-state')


if __name__ == '__main__':
    main()
