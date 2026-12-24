// 엣지를 창 없이 띄워 조종한다. 설치할 것 없이 DevTools 프로토콜을 바로 쓴다
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// BROWSER에 실행 파일 경로를 넣으면 크롬으로도 돌릴 수 있다
export const EDGE = [process.env.BROWSER ?? '', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
export const url = path => new URL('../' + path, import.meta.url).href;
export const sleep = ms => new Promise(r => setTimeout(r, ms));

/** check가 참을 줄 때까지 기다려 그 값을 준다 */
export async function until(check, what, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(30)) {
    const value = await check();
    if (value) return value;
  }
  throw new Error(`기다려도 안 됨: ${what}`);
}

const KEYS = { ArrowRight: 39, ArrowLeft: 37, ArrowDown: 40, PageDown: 34, PageUp: 33, Escape: 27, Enter: 13, Space: 32 };

export async function launch({ width = 1920, height = 1080, flags = ['--headless=new'] } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'hamster-'));
  const child = spawn(EDGE, [...flags, '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--mute-audio', '--hide-scrollbars', '--disable-extensions', `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  const portFile = join(profile, 'DevToolsActivePort');
  const [port, path] = (await until(() => existsSync(portFile) && /\n./.test(readFileSync(portFile, 'utf8')) && readFileSync(portFile, 'utf8'), '엣지 시작', 20000)).split('\n');
  // 포트 파일이 생긴 직후에는 아직 연결을 받지 않을 때가 있다
  const ws = await until(() => new Promise(done => {
    const s = new WebSocket(`ws://127.0.0.1:${port}${path}`);
    s.onopen = () => done(s);
    s.onerror = () => done(null);
  }), '엣지 연결');

  let seq = 0;
  const waiting = new Map(), errors = [];
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    waiting.set(++seq, { ok, no, method });
    ws.send(JSON.stringify({ id: seq, method, params, sessionId }));
  });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      m.error ? w.no(new Error(`${w.method}: ${m.error.message}`)) : w.ok(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    else if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`);
  };

  async function attach(targetId) {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    await Promise.all(['Runtime.enable', 'Log.enable', 'Page.enable'].map(m => call(m)));
    const page = {
      call,
      async eval(expression) {
        const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
      },
      async key(code, { repeat = false } = {}) {
        const base = { code, key: code.startsWith('Key') ? code[3].toLowerCase() : code.startsWith('Digit') ? code[5] : code === 'Space' ? ' ' : code,
          windowsVirtualKeyCode: KEYS[code] ?? code.charCodeAt(code.length - 1) };
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', autoRepeat: repeat, ...base });
        if (!repeat) await call('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      },
      /** 주소를 새로 연다. 해시만 다른 주소도 다시 읽는다 */
      async open(address) {
        await call('Page.navigate', { url: 'about:blank' });
        await until(() => page.eval(`location.href === 'about:blank'`), '빈 화면');
        await call('Page.navigate', { url: address });
        await page.ready();
      },
      ready: () => until(() => page.eval(`location.href !== 'about:blank' && document.readyState === 'complete'`).catch(() => false), '화면 열림'),
      size: (w, h) => call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }),
      async shot() {
        return Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).data, 'base64');
      },
    };
    return page;
  }
  const targets = async () => (await send('Target.getTargets')).targetInfos.filter(t => t.type === 'page');
  const [first] = await until(async () => { const t = await targets(); return t.length && t; }, '첫 탭');
  const main = await attach(first.targetId);
  await main.size(width, height);

  return {
    main, errors,
    /** 주소에 part가 든 창에 붙는다 */
    async window(part) {
      const t = await until(async () => (await targets()).find(x => x.url.includes(part)), `${part} 창`);
      const page = await attach(t.targetId);
      await page.ready();
      return page;
    },
    async close() {
      const gone = new Promise(r => child.once('exit', r));
      await send('Browser.close').catch(() => {});
      await Promise.race([gone, sleep(4000)]);
      ws.close();
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* 임시 폴더라 남아도 된다 */ }
    },
  };
}
