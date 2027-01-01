"""Opens Word Break in a hidden browser and touches it the way a child does. Used by run-tests.py and players.py.

Nothing leaves the computer: a small web server shows the folder, and requests to anywhere else are blocked."""
import http.server, os, threading
from playwright.sync_api import sync_playwright

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SCREEN = {'width': 1280, 'height': 800}

# speech that finishes quickly, so tests don't wait for the voice; what was said is kept in saidLines
QUICK_VOICE = """() => {
  window.saidLines = [];
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.speak = line => { saidLines.push(line.text); setTimeout(() => line.onend && line.onend(), 60); };
  speechSynthesis.cancel = () => {};
}"""
# storage as slow as a busy tablet's
SLOW_STORAGE = """() => {
  const stored = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'onsuccess');
  Object.defineProperty(IDBRequest.prototype, 'onsuccess', { configurable: true, get() { return stored.get.call(this); }, set(handler) { stored.set.call(this, event => setTimeout(() => handler.call(this, event), 150)); } });
}"""


class QuietServer(http.server.SimpleHTTPRequestHandler):
    refuse = ()   # files that don't arrive

    def log_message(self, *args): pass

    def do_GET(self):
        if any(name in self.path for name in self.refuse): self.send_error(503); return
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()


class App:
    """One browser with the app open. Use it with `with App() as app:`"""

    def __init__(self, folder=REPO, screen=SCREEN):
        self.folder, self.screen, self.errors = folder, screen, []

    def __enter__(self):
        self.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), lambda *args: QuietServer(*args, directory=self.folder))
        self.server.handle_error = lambda *about: None   # a page that closed part way through a file
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.site = f'http://localhost:{self.server.server_address[1]}/'
        self.playwright = sync_playwright().start()
        self.browser = self.playwright.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        self.context = self.browser.new_context(viewport=self.screen, has_touch=True)
        self.context.route('**/*', lambda route: route.continue_() if route.request.url.startswith((self.site, 'data:', 'blob:')) else route.abort())
        self.context.add_init_script(f'({QUICK_VOICE})()')
        self.page = self.context.new_page()
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('dialog', lambda dialog: (self.errors.append('message box: ' + dialog.message), dialog.dismiss()))
        self.fingers = self.context.new_cdp_session(self.page)
        try: self.open()
        except Exception as error: self.__exit__(); raise RuntimeError("the app didn't open: " + (' | '.join(self.errors[:3]) or str(error).splitlines()[0])) from None
        return self

    def __exit__(self, *problem):
        self.browser.close(); self.playwright.stop(); self.server.shutdown()

    def open(self):
        self.page.goto(self.site + 'index.html')
        self.wait("typeof S !== 'undefined' && S.v && words.length > 5"); self.pause(300)

    # ----- the page
    def run(self, script, given=None): return self.page.evaluate(script, given)
    def wait(self, script, seconds=20, given=None): self.page.wait_for_function(script, arg=given, timeout=seconds * 1000)
    def pause(self, ms): self.page.wait_for_timeout(ms)
    def picture(self, path): self.page.screenshot(path=path)

    def middle(self, selector):
        box = self.page.locator(selector).first.bounding_box(); return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2

    # ----- fingers
    def finger(self, kind, *points):
        if any(value != value for point in points for value in point): raise ValueError('nowhere to touch: it isn\'t on the screen')
        self.fingers.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y} for x, y in points]})

    def tap(self, x, y): self.finger('touchStart', (x, y)); self.pause(35); self.finger('touchEnd')

    def tap_on(self, selector): self.tap(*self.middle(selector))

    def drag(self, start, end, steps=8):
        self.trace([(start[0] + (end[0] - start[0]) * i / steps, start[1] + (end[1] - start[1]) * i / steps) for i in range(steps + 1)])

    def trace(self, points):
        self.finger('touchStart', points[0])
        for point in points[1:]: self.finger('touchMove', point)
        self.finger('touchEnd')

    # ----- getting about
    def hand_over(self, **settings):
        """Set these settings on top of the defaults, with every learning game off unless it's named, and hand over to the child."""
        self.run("""async settings => {
          openParent(); for (const name in DEFAULTS) S[name] = DEFAULTS[name];
          for (const name in DEFAULTS) if (/^game[A-Z]/.test(name) && name !== 'gameWorld' && typeof DEFAULTS[name] === 'boolean') S[name] = false;
          Object.assign(S, settings); await put('kv', S, 'settings'); document.getElementById('handOver').click();
        }""", settings)
        self.pause(250)

    def menu_only(self, **settings): self.hand_over(**{'noMedia': True, 'pickGames': True, 'funWorld': False, **settings})   # just the learning games, unless it's asked for

    def choose(self, game):
        folder = self.run("""id => { const shown = document.querySelector(`#episodes [data-game-id="${id}"]`); return shown ? null : gameOfId(id).folder; }""", game)
        if folder: self.tap_on(f'[data-folder-id="{folder}"]'); self.pause(450)
        self.tap_on(f'[data-game-id="{game}"]')

    def back_at_menu(self, seconds=40):
        """The page that says how it went, then the menu"""
        self.wait("current === 'home' && !quiz && !choice && !document.querySelector('.lgame.locked') && !document.getElementById('scorePage').classList.contains('hidden')", seconds)
        self.pause(900); self.tap_on('[data-score="new"]'); self.wait("document.getElementById('scorePage').classList.contains('hidden')", 3)

    def cancel_pin(self): self.run("[...document.querySelectorAll('#pinPad button')].find(key => key.textContent === '✕').click()")

    def left_running(self):
        """What's still on the screen, or listening, that belongs to a game"""
        return self.run("""() => ['bugs', 'draw', 'spell', 'first'].filter(id => document.getElementById(id).childElementCount > 0).concat(listener && listener.on ? ['listening'] : [])""")

    def logged(self): return self.run("(async () => (await getAll('log')).map(line => line.game))()")
