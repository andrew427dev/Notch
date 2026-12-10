# Archived app fixture

`v018-notch-027.zip` is the original static app ZIP downloaded from the private repository's [v018 release](https://github.com/andrew427dev/Notch/releases/tag/v018-notch-027) on 2026-12-10. It contains the public 0.2.7 app build, not user records, photos, credentials or a browser profile.

- Size: 151,681 bytes
- SHA256: `ae0f4b27405d14e3c0d51cfe12fe262db5c98c964c17b9de82babc84eb5b83e2`
- Source commit: `afbd9e9034842d687de591de959daf2d651c78bd`
- Contract: [v018 manifest](../../docs/releases/v018-notch-027.json)
- Fresh download verification: [archive integrity evidence](../../docs/qa/evidence/archive-integrity-20261210.json)

The draft release is not accessible to the workflow's `contents: read` token. This fixed 151 KB fixture lets Linux CI use the exact historical bytes without requesting write permissions or publishing the draft. Every run verifies the ZIP and all ten public asset hashes against the manifest, rejects unsafe/duplicate entry paths, and reads only named entries into memory. It never extracts archive paths into the workspace. The v019 ZIP continues to come from its published GitHub release.
