"""Record the exact production worker and entry document on both sides of a run."""
import hashlib
import json
import os
from pathlib import Path
import sys
from urllib.request import Request, urlopen

origin = 'https://notch-ave.pages.dev/'
stage = sys.argv[1]
evidence = Path(os.environ['EVIDENCE'])
evidence.mkdir(exist_ok=True)
assets = {}
for name in ('index.html', 'sw.js'):
    with urlopen(Request(origin + name, headers={'Cache-Control': 'no-cache'}), timeout=12) as response:
        assets[name] = hashlib.sha256(response.read()).hexdigest()
matches = []
for filename in sorted(Path('docs/releases').glob('*.json')):
    metadata = json.loads(filename.read_text())
    if metadata.get('appUrl') == origin and all(metadata.get('assets', {}).get(k) == v for k, v in assets.items()):
        matches.append({'release': metadata.get('release'), 'source': metadata.get('source')})
result = {'url': origin, 'assets': assets, 'matchingManifestsAtTestCommit': matches}
(evidence / f'{stage}-release.json').write_text(json.dumps(result, indent=2) + '\n')
print(result, flush=True)
if stage == 'after' and assets != json.loads((evidence / 'before-release.json').read_text())['assets']:
    raise SystemExit('Production changed during the emulator run; review both fingerprints.')
