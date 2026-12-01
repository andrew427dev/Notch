"""Small regression excerpts from Android run 46638583427 (Pixel launcher and CDP)."""
import os
import unittest
import xml.etree.ElementTree as ET
from unittest.mock import patch

with patch.dict(os.environ, {'EVIDENCE': '.'}):
    from install import home, install_confirmation, launcher_icon


class AndroidInstallEvidenceTest(unittest.TestCase):
    def test_only_installed_visible_round_home_passes(self):
        page = {'url': 'https://notch-ave.pages.dev/', 'heading': '나의 라운드',
                'ready': True, 'standalone': True, 'visible': True}
        old_tab = {**page, 'standalone': False, 'visible': False}
        self.assertTrue(home([old_tab, page], True))
        self.assertFalse(home([old_tab], True))
        for override in ({'visible': False}, {'standalone': False}, {'heading': '새 라운드'},
                         {'ready': False}, {'url': 'https://wrong.example/'}):
            with self.subTest(override=override):
                self.assertFalse(home([{**page, **override}], True))

    def test_only_enabled_pixel_launcher_icon_is_used(self):
        node = ET.Element('node', {'package': 'com.google.android.apps.nexuslauncher',
                                  'text': 'Notch', 'content-desc': 'Notch',
                                  'clickable': 'true', 'enabled': 'true'})
        self.assertIs(launcher_icon(node), node)
        node.set('package', 'com.android.chrome')
        self.assertIsNone(launcher_icon(node))
        node.set('package', 'com.google.android.apps.nexuslauncher')
        node.set('enabled', 'false')
        self.assertIsNone(launcher_icon(node))

    def test_confirmation_uses_button_instead_of_dialog_title(self):
        root = ET.fromstring('<hierarchy><node text="Install app" enabled="true" clickable="false" '
                             'resource-id="com.android.chrome:id/title"/><node text="Install" enabled="true" '
                             'clickable="true" resource-id="com.android.chrome:id/positive_button"/></hierarchy>')
        self.assertIs(install_confirmation(root), root[1])
        root[1].set('enabled', 'false')
        self.assertIsNone(install_confirmation(root))
