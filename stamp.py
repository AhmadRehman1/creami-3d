"""Lists every file the app needs in sw.js, with a fingerprint of each, so phones know when there is a new version.
Run it after changing anything, before committing:  python stamp.py      (--check only says whether it is needed)"""
import hashlib, pathlib, re, sys

here = pathlib.Path(__file__).parent
files = {'./': here / 'index.html'}
for pattern in ('style.css', 'manifest.webmanifest', 'creami-data.json', 'icons/*.png', 'src/*.js', 'vendor/*.js', 'vendor/*.woff2'):
    for f in sorted(here.glob(pattern)):
        files[f.relative_to(here).as_posix()] = f
prints = {name: hashlib.sha256(f.read_bytes()).hexdigest()[:12] for name, f in files.items()}
version = hashlib.sha256(repr(sorted(prints.items())).encode()).hexdigest()[:10]

sw = here / 'sw.js'
old = sw.read_text(encoding='utf-8')
listing = ''.join(f"  '{n}': '{p}',\n" for n, p in prints.items())
new = re.sub(r'const FILES = \{.*?\};', lambda _: 'const FILES = {\n' + listing + '};', old, count=1, flags=re.S)
new = re.sub(r"const CACHE = '[^']*';", f"const CACHE = 'creami-3d-{version}';", new, count=1)
if '--check' in sys.argv:
    sys.exit(0 if new == old else 'sw.js is out of date: run python stamp.py')
sw.write_text(new, encoding='utf-8', newline='\n')
print(f'{len(files)} files, version {version}', '' if new != old else '(no change)')
