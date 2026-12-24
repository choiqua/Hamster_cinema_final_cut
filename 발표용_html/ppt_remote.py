"""HTML 발표 리모컨 - 설치할 패키지 없음 (파이썬 3.8 이상)

사용법 (발표하는 윈도우의 PowerShell에서):
    py ppt_remote.py 발표파일.html

발표 화면은 이 PC에서만 열리고, 다른 기기는 리모컨 주소로만 접속한다.
"""
import argparse
import json
import queue
import re
import secrets
import socket
import sys
import threading
import time
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlsplit

# 두 사람이 거의 동시에 넘겨도 한 장만 넘어가게 하는 간격(초)
DOUBLE_PRESS_GUARD = 0.5
MOVE_KEYS = {"Space", "ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "PageDown", "PageUp", " ", "Enter"}

screens = set()
lock = threading.Lock()
last_move = {"client": None, "time": 0.0}
state = {"now": None}  # 발표 화면이 알려 준 지금 장면

# 발표 화면에 끼워 넣는 코드: 리모컨 신호를 키보드/마우스 입력으로 바꾼다
SCREEN_JS = r"""
<script>
(() => {
  const CODES = {ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40,PageUp:33,PageDown:34,
                 Home:36,End:35,Enter:13,Escape:27,Backspace:8,Tab:9,' ':32};
  const dots = {};
  function dot(m) {
    let d = dots[m.client];
    if (!d) {
      d = dots[m.client] = document.createElement('div');
      d.style.cssText = 'position:fixed;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;' +
        'pointer-events:none;z-index:2147483647;background:' + m.color +
        ';box-shadow:0 0 14px 4px ' + m.color;
    }
    (document.fullscreenElement || document.body).appendChild(d);
    d.style.left = m.x * innerWidth + 'px';
    d.style.top = m.y * innerHeight + 'px';
    d.style.opacity = 1;
    clearTimeout(d.timer);
    d.timer = setTimeout(() => d.style.opacity = 0, 1500);
  }
  function key(m) {
    const kc = CODES[m.key] || (m.key.length === 1 ? m.key.toUpperCase().charCodeAt(0) : 0);
    const fire = type => {
      const e = new KeyboardEvent(type, {key:m.key, code:m.code, bubbles:true, cancelable:true});
      Object.defineProperty(e, 'keyCode', {get: () => kc});
      Object.defineProperty(e, 'which', {get: () => kc});
      return (document.activeElement || document.body).dispatchEvent(e);
    };
    const fixed = [document.documentElement, document.body].some(el => getComputedStyle(el).overflowY === 'hidden');
    const before = scrollY, unhandled = fire('keydown');
    fire('keyup');
    // 슬라이드 기능 없이 스크롤로 넘기는 HTML도 지원
    if (unhandled && !fixed && scrollY === before) {
      const h = innerHeight;
      const by = {ArrowDown:h, PageDown:h, ' ':h, ArrowUp:-h, PageUp:-h}[m.key];
      if (by) scrollBy({top: by, behavior: 'smooth'});
      if (m.key === 'Home') scrollTo({top: 0});
      if (m.key === 'End') scrollTo({top: document.documentElement.scrollHeight});
    }
  }
  function click(m) {
    const x = m.x * innerWidth, y = m.y * innerHeight;
    const el = document.elementFromPoint(x, y);
    if (!el) return;
    const o = {bubbles:true, cancelable:true, view:window, clientX:x, clientY:y, button:0};
    el.dispatchEvent(new PointerEvent('pointerdown', o));
    el.dispatchEvent(new MouseEvent('mousedown', o));
    const f = el.closest('input,textarea,select,button,a,[tabindex]');
    if (f) f.focus();
    el.dispatchEvent(new PointerEvent('pointerup', o));
    el.dispatchEvent(new MouseEvent('mouseup', o));
    el.dispatchEvent(new MouseEvent('click', o));
  }
  new EventSource('__SIDE__/__events').onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.type === 'key') key(m);
    if (m.type === 'move') dot(m);
    if (m.type === 'click') { dot(m); click(m); }
    if (m.type === 'scroll') {
      const fixed = [document.documentElement, document.body].some(el => getComputedStyle(el).overflowY === 'hidden');
      if (!fixed) scrollBy(0, m.dy);
    }
  };
  // 지금 장면과 지난 시간을 리모컨의 노트에 알려 준다
  setInterval(() => {
    const at = Number(sessionStorage.getItem('startedAt'));
    fetch('__SIDE__/__state', {method:'POST', mode:'no-cors', headers:{'Content-Type':'text/plain'},
      body: JSON.stringify({hash: decodeURIComponent(location.hash.slice(1)), elapsed: at ? Date.now() - at : null})}).catch(() => {});
  }, 300);
})();
</script>
"""

REMOTE_HTML = r"""<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>발표 리모컨</title>
<style>
*{box-sizing:border-box}
body{margin:0;height:100dvh;display:flex;flex-direction:column;gap:14px;padding:18px;
 background:#eceef0;color:#33383d;font:16px/1.5 system-ui,"Malgun Gothic","Apple SD Gothic Neo",sans-serif}
header{display:flex;justify-content:space-between;gap:12px}
#state{font-weight:600}#state.bad{color:#b3261e}
#notes{flex:1;min-height:0;border:0;border-radius:14px;background:#000}#notes[hidden]{display:none}
#notes:not([hidden])+#pad{flex:0 0 26%;min-height:110px}
#pad{flex:1;min-height:160px;border-radius:14px;background:#fff;border:2px solid #d3d7db;cursor:crosshair;
 display:grid;place-items:center;text-align:center;padding:16px;color:#69717a;touch-action:none;user-select:none}
.row{display:flex;gap:12px}
button{flex:1;font:inherit;font-weight:600;padding:20px 8px;border:0;border-radius:12px;background:#d8dcdf;color:#33383d;cursor:pointer}
button.main{flex:2;background:#f2836b;color:#2b1410}
button:active{filter:brightness(.92)}button:focus-visible{outline:3px solid #33383d}
</style></head><body>
<header><strong>발표 리모컨</strong><span id="state" role="status">연결 확인 중</span></header>
<iframe id="notes" title="발표자 노트" hidden></iframe>
<div id="pad">이 칸이 발표 화면이에요.<br>마우스를 움직이면 포인터, 누르면 클릭, 휠은 스크롤.<br>키보드는 이 창에서 그대로 누르면 돼요.</div>
<div class="row"><button data-k="ArrowLeft">이전</button><button class="main" data-k="ArrowRight">다음</button></div>
<script>
const auth = new URLSearchParams(location.search).get('k') || '';
const client = Math.random().toString(36).slice(2);
const COLORS = ['#ff5a3c','#2f80ff','#1fae5b','#b04bff'];
const color = COLORS[Math.floor(Math.random() * COLORS.length)];
const state = document.getElementById('state'), pad = document.getElementById('pad');
pad.style.borderColor = color;
const notes = document.getElementById('notes');
function showNotes({state: s, notes: has}) {
  if (!has) return;
  if (notes.hidden) { notes.src = '/notes/' + auth + '/presenter.html'; notes.hidden = false; }
  if (!s || !s.hash) return;
  const [id, beat] = s.hash.split('.');
  notes.contentWindow.postMessage({type:'state', id, beat:beat - 1, startedAt:s.elapsed === null ? null : Date.now() - s.elapsed}, '*');
}
// 노트를 누른 뒤에도 키가 먹는다
addEventListener('message', e => {
  if (e.source === notes.contentWindow && e.data?.type === 'key') send({type:'key', key:e.data.code, code:e.data.code});
});
async function send(m) {
  try {
    const r = await fetch('/__send', {method:'POST',
      headers:{'Content-Type':'application/json','X-Remote-Key':auth}, body:JSON.stringify({...m, client, color})});
    if (r.status === 403) throw Error('주소가 틀려요. 다시 복사해 주세요');
    const reply = await r.json(), n = reply.screens;
    showNotes(reply);
    state.textContent = n ? '연결됨' : '발표 화면이 안 열려 있어요';
    state.className = n ? '' : 'bad';
  } catch (e) {
    state.textContent = e instanceof TypeError ? '서버에 연결할 수 없어요' : e.message;
    state.className = 'bad';
  }
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$|^(Shift|Control|Alt|Meta|CapsLock|Tab|HangulMode)$/.test(e.key)) return;
  e.preventDefault();
  if (!e.repeat) send({type:'key', key:e.key, code:e.code});
});
document.querySelectorAll('button').forEach(b => b.onclick = () => { send({type:'key', key:b.dataset.k, code:b.dataset.k}); b.blur(); });
const pos = e => { const r = pad.getBoundingClientRect(), c = v => Math.min(1, Math.max(0, v));
  return {x:c((e.clientX - r.left) / r.width), y:c((e.clientY - r.top) / r.height)}; };
let next = null, busy = false;
async function flush() { if (busy) return; busy = true;
  while (next) { const m = next; next = null; await send(m); await new Promise(r => setTimeout(r, 25)); } busy = false; }
pad.onpointermove = e => { next = {type:'move', ...pos(e)}; flush(); };
pad.onclick = e => send({type:'click', ...pos(e)});
pad.addEventListener('wheel', e => { e.preventDefault(); send({type:'scroll', dy:e.deltaY}); }, {passive:false});
send({type:'ping'}); setInterval(() => send({type:'ping'}), 400);
</script></body></html>"""


def accept(msg):
    """받은 신호를 검사해서 발표 화면에 보낼 형태로 돌려준다. 버릴 신호면 None."""
    kind, client = msg.get("type"), str(msg.get("client", ""))[:32]
    color = str(msg.get("color", ""))
    if len(color) != 7 or color[0] != "#" or not color[1:].isalnum():
        color = "#ff5a3c"
    out = {"type": kind, "client": client, "color": color}
    if kind == "key":
        key = str(msg.get("key", ""))[:20]
        if not key:
            return None
        if key in MOVE_KEYS:
            now = time.monotonic()
            with lock:
                other = last_move["client"] not in (None, client)
                if other and now - last_move["time"] < DOUBLE_PRESS_GUARD:
                    return None
                last_move.update(client=client, time=now)
        out.update(key=key, code=str(msg.get("code", ""))[:20])
    elif kind in ("move", "click"):
        out.update(x=min(1.0, max(0.0, float(msg["x"]))), y=min(1.0, max(0.0, float(msg["y"]))))
    elif kind == "scroll":
        out["dy"] = max(-2000.0, min(2000.0, float(msg["dy"])))
    else:
        return None
    return out


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    deck = None
    token = ""
    port = 8000
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".css": "text/css",
                      ".svg": "image/svg+xml", ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm",
                      ".mp3": "audio/mpeg"}

    def log_message(self, *args):
        pass

    def reply(self, status, body, ctype):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def is_local(self):
        return self.client_address[0].startswith("127.")

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/remote":
            key = parse_qs(url.query).get("k", [""])[0]
            if not secrets.compare_digest(key.encode(), self.token.encode()):
                return self.reply(403, "주소가 틀려요.".encode(), "text/plain; charset=utf-8")
            return self.reply(200, REMOTE_HTML.encode(), "text/html; charset=utf-8")
        if url.path.startswith("/notes/"):
            return self.notes(url.path)
        if not self.is_local():
            return self.reply(403, "발표 화면은 발표 PC에서만 열려요.".encode(), "text/plain; charset=utf-8")
        if url.path == "/__events":
            return self.stream()
        if unquote(url.path) == "/" + self.deck.name:
            html = self.deck.read_bytes()
            at = html.lower().rfind(b"</body>")
            at = len(html) if at < 0 else at
            return self.reply(200, html[:at] + SCREEN_JS.replace("__SIDE__", side(self.port)).encode() + html[at:], "text/html")
        if self.headers.get("Range"):
            return self.partial()
        return super().do_GET()

    def notes(self, path):
        """리모컨에 발표자 노트를 보여 준다. 발표자 창과 그 js만 내준다."""
        _, _, key, name = path.split("/", 3) if path.count("/") >= 3 else ("", "", "", "")
        if not secrets.compare_digest(key.encode(), self.token.encode()):
            return self.reply(403, b"", "text/plain")
        file = self.deck.parent / name
        if not re.fullmatch(r"presenter\.html|js/[\w-]+\.js", name) or not file.is_file():
            return self.reply(404, b"", "text/plain")
        body = file.read_bytes()
        if name.endswith(".js"):
            return self.reply(200, body, "text/javascript; charset=utf-8")
        # 발표자 창은 자기를 연 창에서 소식을 듣는다. 여기서는 리모컨이 그 역할을 한다
        return self.reply(200, body.replace(b"<head>", b"<head><script>window.opener = parent</script>", 1), "text/html; charset=utf-8")

    def partial(self):
        """영상과 소리를 처음으로 되감으려면 파일의 일부만 보내는 요청에 답해야 한다."""
        file = Path(self.translate_path(self.path))
        m = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers["Range"])
        if not file.is_file() or not m or not (m[1] or m[2]):
            return super().do_GET()
        size = file.stat().st_size
        start = int(m[1]) if m[1] else max(0, size - int(m[2]))
        end = min(int(m[2]), size - 1) if m[1] and m[2] else size - 1
        if start > end:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            return self.end_headers()
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(str(file)))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        left = end - start + 1
        with file.open("rb") as f:
            f.seek(start)
            while left:
                chunk = f.read(min(65536, left))
                if not chunk:
                    self.close_connection = True
                    return
                self.wfile.write(chunk)
                left -= len(chunk)

    def do_HEAD(self):
        if not self.is_local():
            return self.reply(403, b"", "text/plain")
        return super().do_HEAD()

    def stream(self):
        q = queue.Queue()
        with lock:
            screens.add(q)
        try:
            self.close_connection = True
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "close")
            self.send_header("Access-Control-Allow-Origin", f"http://127.0.0.1:{self.port}")
            self.end_headers()
            self.wfile.write(b": ok\n\n")
            while True:
                try:
                    data = "data: " + json.dumps(q.get(timeout=5)) + "\n\n"
                except queue.Empty:
                    data = ": ping\n\n"
                self.wfile.write(data.encode())
                self.wfile.flush()
        except OSError:
            pass
        finally:
            with lock:
                screens.discard(q)

    def do_POST(self):
        size = int(self.headers.get("Content-Length") or 0)
        if size > 4096:
            self.close_connection = True
            return self.reply(413, b"{}", "application/json")
        raw = self.rfile.read(size)
        if self.path == "/__state" and self.is_local() and self.headers.get("Origin") == f"http://127.0.0.1:{self.port}":
            try:
                got = json.loads(raw)
                state["now"] = {"hash": str(got["hash"])[:40], "elapsed": got["elapsed"]}
            except (ValueError, KeyError, TypeError):
                pass
            return self.reply(200, b"{}", "application/json")
        key = self.headers.get("X-Remote-Key", "")
        if self.path != "/__send" or not secrets.compare_digest(key.encode(), self.token.encode()):
            return self.reply(403, b"{}", "application/json")
        try:
            msg = accept(json.loads(raw))
        except (ValueError, KeyError, TypeError, AttributeError):
            return self.reply(400, b"{}", "application/json")
        with lock:
            if msg:
                for q in screens:
                    q.put(msg)
            count = len(screens)
        self.reply(200, json.dumps({"screens": count, "state": state["now"], "notes": (self.deck.parent / "presenter.html").is_file()}).encode(), "application/json")


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], OSError):
            super().handle_error(request, client_address)


def side(port):
    """영상이 연결을 다 차지해도 리모컨 신호가 막히지 않게 다른 주소를 쓴다. 맥에는 127.0.0.2가 없다."""
    return f"http://{'localhost' if sys.platform == 'darwin' else '127.0.0.2'}:{port}"


def my_ips():
    ips = []
    for target in ("8.8.8.8", "100.100.100.100"):  # 일반 네트워크, Tailscale
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            try:
                s.connect((target, 80))  # 주소만 알아냄. 실제로 보내는 데이터는 없음
                ip = s.getsockname()[0]
                if ip not in ips:
                    ips.append(ip)
            except OSError:
                pass
    return ips or ["127.0.0.1"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("deck", help="발표 HTML 파일")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--no-open", action="store_true", help="브라우저를 자동으로 열지 않음")
    a = ap.parse_args()
    deck = Path(a.deck).resolve()
    if not deck.is_file():
        sys.exit(f"파일을 찾을 수 없어요: {deck}")
    Handler.deck = deck
    Handler.port = a.port
    Handler.token = secrets.token_hex(4)
    try:
        server = Server(("0.0.0.0", a.port), lambda *x: Handler(*x, directory=str(deck.parent)))
    except OSError:
        sys.exit(f"{a.port}번 포트를 이미 쓰고 있어요. --port 8001 을 붙여 보세요.")
    screen = f"http://127.0.0.1:{a.port}/{quote(deck.name)}"
    print(f"\n발표 화면 (이 PC): {screen}")
    for ip in my_ips():
        print(f"리모컨 (다른 기기): http://{ip}:{a.port}/remote?k={Handler.token}")
    print("\n끝내려면 Ctrl+C\n", flush=True)
    if not a.no_open:
        webbrowser.open(screen)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
