#!/usr/bin/env python3
"""Gives the app its next release number (sw.js and every ?v= in index.html) and the time shown in Settings. Run it once, last
thing before the commit that's pushed: tablets only fetch the new files when the number changes."""
import datetime, os, re, zoneinfo

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
worker, page = open('sw.js').read(), open('index.html').read()
number = int(re.search(r'const V = (\d+)', worker)[1]) + 1
now = datetime.datetime.now(zoneinfo.ZoneInfo('Pacific/Auckland')); time = now.strftime('%-d %b %Y, %-I:%M ') + now.strftime('%p').lower()
open('sw.js', 'w').write(re.sub(r'const V = \d+', f'const V = {number}', worker))
page = re.sub(r'\.js\?v=\d+', f'.js?v={number}', page)
say = open('app/say-the-word.js').read(); open('app/say-the-word.js', 'w').write(re.sub(r'\.js\?v=\d+', f'.js?v={number}', say))   # it loads listen-engine.js when it's needed
page, changed = re.subn(r"^const APP_VERSION = '[^']*'", f"const APP_VERSION = '{time}'", page, flags=re.M)
assert changed == 1, "can't find APP_VERSION in index.html (tablets look for it there to see if there's an update)"
open('index.html', 'w').write(page); print(f'Release {number}, {time}')
