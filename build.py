#!/usr/bin/env python3
"""Lists the app's files with a fingerprint each, so that a phone fetches only what changed, and checks that every text has its Romanian. Run after each change."""
import datetime, glob, hashlib, json, os, re, sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))
big = ['engine/wasm/phonon_tts_simd_bg.wasm', 'engine/wasm-threads/phonon_tts_simd_bg.wasm', 'voice/model.q8.gguf', 'voice/tokenizer.json', 'voice/config.json', 'voice/Spencer.safetensors', 'dictionary.bin']
small = ['index.html', 'style.css', 'files.js', 'manifest.webmanifest', 'licenses/index.html'] + sorted(p for g in ('js/*.js', 'fonts/*', 'icons/*', 'engine/*.js', 'engine/gpu/**/*.js', 'engine/wasm/*.js', 'engine/wasm-threads/**/*.js') for p in glob.glob(g, recursive=True))
def mark(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()[:12]
files = {p: [mark(p), os.path.getsize(p)] for p in small + big if p != 'files.js'}
version = hashlib.sha256(json.dumps(files).encode()).hexdigest()[:12]; files['files.js'] = [version, 0]
old = open('files.js').read(); made = re.search(r'"made": "([^"]+)"', old)
made = made[1] if made and f'"version": "{version}"' in old else datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
open('files.js', 'w').write('// Written by build.py.\nself.FILES = ' + json.dumps({'version': version, 'made': made, 'all': files, 'small': small, 'big': big}) + '\n')
s = open('sw.js').read(); open('sw.js', 'w').write(re.sub(r'\A/\*.*?\*/', f'/* {version} */', s))
code = '\n'.join(open(p).read() for p in glob.glob('js/*.js') if 'romanian' not in p); have = set(json.loads(re.search(r'\{.*\}', open('js/romanian.js').read(), re.S)[0]))
said = {m[2].replace("\\'", "'") for m in re.finditer(r"(?:\btr\(|BookError\(|\bno\(|say\()(['`])((?:\\.|(?!\1).)*)\1", code)} | {m[1] for m in re.finditer(r"tr\([^()'\"]*\? '([^']*)'", code)} | {m[1] for m in re.finditer(r"tr\([^()]*: '([^']*)'\)", code)} | {'Recent', 'Title', 'Author', 'Series order', 'Time left', 'Not started', 'In progress', 'Finished', 'Downloaded', 'Highlights', 'Bookmarks', 'All', 'Light', 'Sepia', 'Dark', 'Close#lines', 'Normal#lines', 'Open#lines', 'Word', 'Sentence', 'Both', 'Auto', 'Off', 'On', 'Short', 'Normal#pauses', 'Long', 'Back#skip', 'Forward#skip', 'Black#back', 'Cover#back', 'Accent#back', 'Colour#lock', 'Grey#lock', 'None#lock'} | set(re.findall(r"^\s*(?:const rules = )?\['[A-Z_]+', '([^']+)'", code, re.M)) | set(re.findall(r"\['[A-Z_]+', '([^']+)', /", code))
missing = sorted(t for t in said if t and t not in have and '${' not in t); print(f'version {version}, {len(files)} files, {sum(f[1] for f in files.values()) / 1e6:.0f} MB, {len(said)} texts')
if '--trim' in sys.argv: d = json.loads(re.search(r'\{.*\}', open('js/romanian.js').read(), re.S)[0]); open('js/romanian.js', 'w').write('// Murmur\'s own text in Romanian, by its English.\nexport const romanian = ' + json.dumps({k: d[k] for k in sorted(d) if k in said}, ensure_ascii=False, indent=1) + '\n')
if missing: print('Without Romanian:', *missing, sep='\n  '); sys.exit(1)
