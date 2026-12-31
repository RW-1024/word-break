#!/usr/bin/env python3
"""Quick check before a push: shared names, the release number, and the lists a game has to be on. Reads files, changes nothing.

    python3 tools/check-names.py          problems, then names added since origin/main to look over
    python3 tools/check-names.py --list   every shared name in use, to check before choosing a new one

"Shared" means anything another file can bump into: CSS classes index.html styles on their own, animation names, window
globals, top-level names in index.html, settings and element ids. Names inside a game's own file aren't shared.
Ends with an error if there's a problem that isn't in KNOWN."""
import glob, os, re, subprocess, sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
# clashes that were there before this check (1 Jan 2027) and do no harm at the moment; take one off when it's renamed
KNOWN = {('first.js', 'row'), ('spell.js', 'shake'), ('spell.js', 'tile'), ('spot.js', 'go')}
NOT_GAMES = {'GLYPHS', 'PICTURES', 'LittleWorld', 'readyNow', 'playNow', 'readyMade', 'playMade'}   # window globals that aren't learning games

page = open('index.html').read()
engines = {f: open(f).read() for f in sorted(glob.glob('*.js'))}


def shared_names(page_text, engine_text):
    """kind -> set of names"""
    css = re.sub(r'/\*.*?\*/', '', page_text[page_text.index('<style>'):page_text.index('</style>')], flags=re.S)
    classes = set()
    for selectors in re.findall(r'([^{}]+)\{', css):
        for selector in selectors.split(','):
            alone = re.fullmatch(r'\.([a-zA-Z][\w-]*)(:[\w-]+(\([^)]*\))?)*', selector.strip())
            if alone: classes.add(alone[1])
    script = page_text[page_text.rindex('<script>'):]
    defaults = script[script.index('const DEFAULTS = {'):]; defaults = re.sub(r'//.*', '', defaults[:defaults.index('\n};')])
    return {
        'css class': classes,
        'animation': set(re.findall(r'@keyframes\s+([\w-]+)', page_text + ''.join(engine_text.values()))),
        'window global': set(re.findall(r'window\.(\w+)\s*=[^=]', ''.join(engine_text.values()))),
        'top-level name': set(re.findall(r'^(?:async )?(?:function|const|let|var)\s+(\w+)', script, re.M)),
        'setting': set(re.findall(r'(?:^|[{,])\s*(\w+)\s*:', defaults, re.M)),
        'element id': set(re.findall(r'\bid="([\w-]+)"', page_text)),
    }


def classes_used(text):
    used = set()
    for group in re.findall(r'class(?:Name)?\s*[=:]\s*["\'`]([^"\'`$]+)', text): used |= set(group.split())
    for call in re.findall(r'classList\.(?:add|toggle|remove)\(([^)]*)\)', text): used |= set(re.findall(r"'([\w-]+)'", call))
    return used


names = shared_names(page, engines)
if '--list' in sys.argv:
    for kind, found in names.items(): print(f'{kind} ({len(found)}): {" ".join(sorted(found))}\n')
    sys.exit()

problems, known = [], []
for file, text in engines.items():
    for name in sorted(classes_used(text) & names['css class']):
        (known if (file, name) in KNOWN else problems).append(f'{file} uses the class "{name}", which index.html styles for the whole app')
owners = {}
for file, text in {'index.html': page, **engines}.items():
    for name in set(re.findall(r'@keyframes\s+([\w-]+)', text)): owners.setdefault(('animation', name), []).append(file)
    if file != 'index.html':
        for name in set(re.findall(r'window\.(\w+)\s*=[^=]', text)): owners.setdefault(('window global', name), []).append(file)
problems += [f'the {kind} "{name}" is in {" and ".join(files)}' for (kind, name), files in owners.items() if len(files) > 1]
problems += [f'"{name}" is both a window global and a top-level name in index.html' for name in sorted(names['window global'] & names['top-level name'])]

# release number, files saved for offline, and the one-game-at-a-time list
worker = engines['sw.js']; release = re.search(r'const V = (\d+)', worker)[1]; marked = set(re.findall(r'\.js\?v=(\d+)', page))
if marked != {release}: problems.append(f'release {release} in sw.js, but {", ".join(sorted(marked))} in index.html')
for file in re.findall(r'<script src="([\w.-]+)\?', page):
    if f"'{file}'" not in worker: problems.append(f"{file} isn't in the list of files sw.js saves for offline")
for path in re.findall(r"'([\w./-]+\.(?:js|jpg|png|svg|html))'", worker[worker.index('const SHELL'):worker.index('];', worker.index('const SHELL'))]):
    if not os.path.exists(path): problems.append(f"sw.js saves {path}, which doesn't exist (the whole offline copy fails)")
one_at_a_time = re.search(r"const all = \[([^\]]+)\]\.map\(n => window\[n\]\)", page)
if not one_at_a_time: problems.append("can't find the one-game-at-a-time list above stopGames() in index.html")
else:
    for name in sorted(names['window global'] - NOT_GAMES - set(re.findall(r"'(\w+)'", one_at_a_time[1]))): problems.append(f"{name} isn't in the one-game-at-a-time list above stopGames() in index.html")

print(f'Release {release}. {len(problems)} problem(s), {len(known)} already known.')
for line in problems: print('  PROBLEM', line)
for line in known: print('  known  ', line)


def last_pushed(path):
    got = subprocess.run(['git', 'show', f'origin/main:{path}'], capture_output=True, text=True); return got.stdout if got.returncode == 0 else ''


old_page = last_pushed('index.html')
if old_page:
    old = shared_names(old_page, {file: last_pushed(file) for file in engines}); vague = lambda name: len(name) < 4 or not re.search(r'[a-z][A-Z]|[-_\d]', name)
    for kind, found in names.items():
        for name in sorted(found - old[kind]): print(f'  new {kind}: {name}' + ('   <- short or one word: would two words be clearer?' if vague(name) else ''))
sys.exit(1 if problems else 0)
