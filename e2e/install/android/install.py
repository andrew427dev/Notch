"""Drive only the fresh AVD. Keep partial milestones and native evidence on every outcome."""
import json
import os
from pathlib import Path
import re
import subprocess
import time
import xml.etree.ElementTree as ET

evidence = Path(os.environ['EVIDENCE'])
origin = 'https://notch-ave.pages.dev/'
summary = {'origin': origin, 'browserDocumentLoaded': False, 'browserHome': False, 'installAction': None,
           'confirmations': [], 'newWebApk': None, 'launcherEntry': None, 'shortcutOpened': False, 'standaloneHome': False}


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
    return any(p.get('visible') and p.get('heading') == '나의 라운드' and p.get('ready')
               and p.get('standalone') == standalone for p in pages_seen)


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


def inspect_launcher_shortcut():
    shell('input', 'keyevent', 'KEYCODE_HOME')
    width, height = map(int, re.findall(r'(\d+)x(\d+)', shell('wm', 'size'))[-1])
    for page in range(3):
        ui = tree()
        save(f'04-launcher-shortcut-page-{page}', ui)
        for node in ui.iter('node'):
            a = node.attrib
            label = (a.get('text', '') + ' ' + a.get('content-desc', '')).casefold()
            if 'launcher' in a.get('package', '') and ('notch' in label or '노치' in label):
                tap(node)
                for _ in range(10):
                    actual = pages()
                    if home(actual, True) or home(actual, False):
                        summary['shortcutOpened'] = True
                        summary['shortcutPages'] = actual
                        summary['standaloneHome'] = home(actual, True)
                        save('05-shortcut-opened')
                        return
                    time.sleep(1)
                return
        if page < 2:
            shell('input', 'swipe', str(width * 8 // 10), str(height // 2),
                  str(width * 2 // 10), str(height // 2), '350')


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
        native_home = find(ui, ('나의 라운드',)) is not None and find(ui, ('새 라운드',)) is not None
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
    dialogs = 0
    while time.monotonic() < deadline:
        new = webapks() - initial_packages
        if new:
            break
        ui = tree()
        action = install_confirmation(ui)
        if action is not None and dialogs < 4:
            dialogs += 1
            save(f'03-install-prompt-{dialogs}', ui)
            tap(action)
            summary['confirmations'].append({
                'label': action.get('text') or action.get('content-desc'),
                'id': action.get('resource-id'), 'class': action.get('class')
            })
        else:
            shortcut = find(ui, ('create shortcut',))
            if shortcut is not None and not summary.get('shortcutAction'):
                summary['shortcutAction'] = True
                save('03-shortcut-offered', ui)
                tap(shortcut)
        time.sleep(2)
    else:
        record_install_diagnostics(initial_third_party)
        (evidence / 'shortcut-service.txt').write_text(shell('dumpsys', 'shortcut'))
        inspect_launcher_shortcut()
        raise RuntimeError('No new Android WebAPK appeared; launcher shortcut evidence is reported separately.')
    if len(new) != 1:
        raise RuntimeError(f'Ambiguous new Android WebAPKs: {sorted(new)}')
    package = new.pop()
    summary['newWebApk'] = package
    component = shell('cmd', 'package', 'resolve-activity', '--brief', '-a', 'android.intent.action.MAIN',
                      '-c', 'android.intent.category.LAUNCHER', package).splitlines()[-1]
    if not component.startswith(package + '/'):
        raise RuntimeError(f'WebAPK launcher entry not resolved: {component}')
    summary['launcherEntry'] = component
    shell('input', 'keyevent', 'KEYCODE_HOME')
    time.sleep(1)
    save('04-android-launcher')
    shell('am', 'start', '-W', '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER', '-n', component)
    deadline = time.monotonic() + 40
    while time.monotonic() < deadline:
        live_pages = pages()
        if home(live_pages, True):
            summary['standaloneHome'] = True
            summary['reopenedPages'] = live_pages
            save('05-reopened-standalone')
            return
        time.sleep(2)
    raise RuntimeError('Launcher entry resolved but the visible Notch home in standalone mode was not confirmed.')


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
