// 엣지에서 file://로 직접 열어 확인한다. 엣지가 없으면 건너뛴다
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { EDGE, launch, sleep, until, url } from './edge.mjs';
import '../js/flow.js';
import '../js/scenes.js';
import '../js/data.js';

const { createFlow, SCENES, DATA } = globalThis;
const skip = !EDGE;
let edge, page;
before(async () => { if (!skip) { edge = await launch(); page = edge.main; } });
after(() => edge?.close());

const here = () => page.eval('location.hash.slice(1)');
const moving = () => page.eval(`document.getAnimations().some(a => a.playState === 'running' && a.effect.getComputedTiming().endTime < Infinity)`);
const open = (hash, query = '') => page.open(url(`index.html${query}#${hash}`));
const scene = () => page.eval(`(() => { const s = document.querySelector('#stage'); return s.dataset.scene + '.' + s.dataset.beat; })()`);
const detail = () => page.eval(`document.querySelector('#detail').hidden ? null : document.querySelector('#detail img').getAttribute('src')`);

const on = expr => page.eval(`(() => { const el = document.querySelector('.scene.on'); return ${expr}; })()`);

function addresses() {
  const flow = createFlow(SCENES), list = [];
  do list.push(`${flow.scene.id}.${flow.beat + 1}`); while (flow.next());
  return list;
}

test('다음 키만으로 커튼에서 끝까지 간다. 움직이는 중의 다음은 움직임만 끝낸다', { skip }, async () => {
  await page.open(url('index.html'));
  const seen = [await here()], all = addresses();
  let finished = 0;
  while (seen.at(-1) !== all.at(-1) && seen.length < 200) {
    await page.key('ArrowRight');
    const now = await here();
    assert.notEqual(now, seen.at(-1), `${now}에서 멈춤`);
    seen.push(now);
    if (await moving()) {
      await page.key('ArrowRight');
      assert.equal(await here(), now, '움직임을 끝내면서 다음 박자로 넘어감');
      assert.equal(await moving(), false);
      finished++;
    }
  }
  assert.deepEqual(seen, all);
  assert.ok(finished >= 6, `움직인 장면이 ${finished}개뿐`);
  await page.key('ArrowRight');
  assert.equal(await here(), all.at(-1));
});

test('로비는 기다려도 스스로 넘어가지 않는다', { skip }, async () => {
  await open('1-8.3');
  await page.key('PageDown');
  await sleep(2500);
  assert.equal(await here(), 'lobby-2.1');
  assert.equal(await moving(), false);
});

test('관에 들어설 때 첫 장면의 움직임은 스크린이 켜진 뒤에 시작한다', { skip }, async () => {
  await open('lobby-2.1');
  await page.key('ArrowRight');
  const starts = await on(`el.getAnimations({ subtree: true }).map(a => a.effect.getTiming().delay)`);
  assert.ok(starts.length > 0 && Math.min(...starts) >= 3200, `${starts}`);
});

const reel = hall => page.eval(`(() => { const v = document.querySelector('.reel[data-hall="${hall}"]');
  return { ready: v.readyState, muted: v.muted, volume: v.volume, at: v.currentTime, paused: v.paused, seen: getComputedStyle(v).visibility === 'visible' && +getComputedStyle(v).opacity > 0 }; })()`);
const delays = () => on(`Math.min(...el.getAnimations({ subtree: true }).map(a => a.effect.getTiming().delay))`);

for (const hall of [1, 2, 3]) {
  test(`${hall}관은 영상이 나온 뒤에 첫 장면이 시작한다. 도중의 다음은 영상만 건너뛴다`, { skip }, async () => {
    await open(`lobby-${hall}.1`);
    await until(async () => (await reel(hall)).ready >= 3, '영상 읽기');
    await page.key('ArrowRight');
    const seconds = await page.eval(`(() => { const v = document.querySelector('.reel[data-hall="${hall}"]'); return +(v.dataset.until ?? v.duration); })()`);
    assert.ok(seconds >= 9 && await delays() >= seconds * 1000, '첫 장면이 영상을 기다리지 않음');
    await until(async () => { const v = await reel(hall); return v.seen && v.at > .3; }, '영상이 돌아감');
    assert.equal((await reel(hall)).muted, false, '영상 소리가 꺼짐');
    assert.equal((await reel(hall)).volume, await page.eval(`DATA.volume.hall${hall}`));
    await page.key('ArrowRight');
    assert.equal(await here(), `${hall}-1.1`);
    assert.equal(await moving(), false);
    await until(async () => (await reel(hall)).paused, '영상 멈춤');
    assert.equal((await reel(hall)).seen, false);
    await page.key('ArrowRight');
    assert.equal(await here(), `${hall}-1.2`);
  });

  test(`${hall}관 영상을 못 읽으면 사진으로 들어간다`, { skip }, async () => {
    await open(`lobby-${hall}.1`);
    await page.eval(`(() => { const v = document.querySelector('.reel[data-hall="${hall}"]'); v.removeAttribute('src'); v.load(); })()`);
    await page.key('ArrowRight');
    const wait = await delays();
    assert.ok(wait >= 3200 && wait < 6000, `${wait}`);
    assert.equal((await reel(hall)).seen, false);
  });
}

test('길게 눌러 반복된 키는 한 번만 듣는다', { skip }, async () => {
  await open('1-1.1', '?still');
  await page.key('ArrowRight', { repeat: true });
  assert.equal(await here(), '1-1.1');
});

test('새로고침해도 같은 박자이고, 잘못된 주소는 처음을 연다', { skip }, async () => {
  await open('2-3.2', '?still');
  await page.key('PageDown');
  await page.call('Page.reload');
  await sleep(300);
  await page.ready();
  assert.equal(await scene(), '2-3.2');
  await open('없는장면.7', '?still');
  assert.equal(await scene(), 'start.0');
});

test('주소로 처음에 돌아오면 시간이 0이 되고, 곧 누른 다음 키가 바로 커튼을 연다', { skip }, async () => {
  await open('4-2.3');
  await page.eval(`location.hash = 'start'`);
  await sleep(900);
  assert.equal(await here(), 'start.1');
  assert.equal(await page.eval(`sessionStorage.getItem('startedAt')`), null);
  await page.key('ArrowRight');
  assert.equal(await here(), 'start.2');
});

test('상영 전의 포스터는 까맣고 마우스를 올리면 실루엣만, 끝난 관은 사진이 보인다', { skip }, async () => {
  const look = hall => page.eval(`(f => ['.shade', '.silhouette', '.ended'].map(s => +getComputedStyle(f.querySelector(s)).opacity))(document.querySelector('.poster[data-hall="${hall}"] .frame'))`);
  const point = async hall => {
    const [x, y] = await page.eval(`(r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector('.poster[data-hall="${hall}"] .frame').getBoundingClientRect())`);
    await page.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await sleep(500);
  };
  await open('lobby-2.1', '?still');
  assert.deepEqual([await look(1), await look(2), await look(3)], [[.78, 0, 1], [1, 0, 0], [1, 0, 0]]);
  for (const hall of [2, 3]) {
    await point(hall);
    assert.deepEqual(await look(hall), [1, 1, 0], `${hall}관 실루엣`);
  }
  await point(1);
  assert.deepEqual([await look(1), await look(3)], [[.78, 0, 1], [1, 0, 0]]);
  assert.deepEqual(await page.eval(`Promise.all([...document.querySelectorAll('.silhouette img')].map(i => i.decode().then(() => i.naturalWidth > 0)))`), [true, true, true]);
  await page.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
});

test('로비에서만 1·2·3으로 관에 바로 들어가고, 포스터를 눌러도 들어간다', { skip }, async () => {
  await open('lobby-1.1', '?still');
  await page.key('Digit3');
  assert.equal(await here(), '3-1.1');
  await page.key('Digit2');
  assert.equal(await here(), '3-1.1');
  await open('lobby-1.1', '?still');
  await page.eval(`document.querySelector('.poster[data-hall="2"]').click()`);
  assert.equal(await here(), '2-1.1');
});

test('포스터는 끝난 관, 들어갈 관, 남은 관을 다르게 보인다', { skip }, async () => {
  const states = () => page.eval(`[...document.querySelectorAll('.poster')].map(p => p.dataset.state).join()`);
  await open('lobby-2.1', '?still');
  assert.equal(await states(), 'closed,lit,dark');
  await open('lobby-4.1', '?still');
  assert.equal(await states(), 'closed,closed,closed');
});

test('D는 이 장면의 쪽과 부록을 넘기고 Esc로 같은 박자에 돌아온다', { skip }, async () => {
  await open('2-6.2', '?still');
  await page.key('KeyD');
  const seen = [await detail()];
  for (let i = 0; i < 5; i++) { await page.key('PageDown'); seen.push(await detail()); }
  assert.deepEqual(seen.map(s => s.match(/\d+/)[0]), ['18', '33', '37', '41', '41', '41']);
  await page.key('PageUp');
  assert.match(await detail(), /37/);
  await page.key('Escape');
  assert.equal(await detail(), null);
  assert.equal(await here(), '2-6.2');
});

test('A는 부록 목록을 열고, 고른 부록부터 14개를 넘긴다', { skip }, async () => {
  await open('4-2.3', '?still');
  await page.key('KeyA');
  assert.equal(await page.eval(`document.querySelectorAll('#appendix button').length`), 14);
  await page.eval(`document.querySelectorAll('#appendix button')[4].click()`);
  assert.match(await detail(), /34/);
  await page.key('ArrowLeft');
  assert.match(await detail(), /33/);
  await page.key('Escape');
  assert.equal(await here(), '4-2.3');
  await page.key('KeyA');
  await page.key('ArrowRight');
  await page.key('Enter');
  assert.match(await detail(), /31/);
});

test('PPT 쪽 그림 43장이 모두 열린다', { skip }, async () => {
  await open('start.1', '?still');
  const widths = await page.eval(`Promise.all(Array.from({ length: 43 }, (_, i) => new Promise(r => {
    const im = new Image(); im.onload = () => r(im.naturalWidth); im.onerror = () => r(0);
    im.src = 'img/ppt/' + String(i + 1).padStart(2, '0') + '.png'; })))`);
  assert.deepEqual(widths, Array(43).fill(1920));
});

test('발표자 창이 file://에서 함께 움직이고, 화면을 새로고침해도 다시 이어진다', { skip }, async () => {
  await open('2-3.1', '?still');
  await page.key('KeyP');
  const presenter = await edge.window('presenter.html');
  const text = () => presenter.eval('document.body.innerText');
  await until(async () => (await text()).includes('박자 1 / 4'), '첫 상태');
  assert.match(await text(), /환자 A/);
  assert.ok((await text()).includes(await page.eval(`DATA.owners[2] || '담당 미정'`)));
  assert.match(await text(), /교대까지 장면 3개/);
  assert.match(await text(), /모델이 직접 낸 후보/);
  await page.key('ArrowRight');
  await until(async () => (await text()).includes('박자 2 / 4'), '발표 화면을 따라감');
  await presenter.key('PageDown');
  await until(async () => (await here()) === '2-3.3', '발표자 창의 키가 발표 화면을 움직임');
  await page.call('Page.reload');
  await sleep(300);
  await page.ready();
  await page.key('ArrowRight');
  await until(async () => (await text()).includes('박자 4 / 4'), '새로고침 뒤 다시 이어짐');
  await presenter.eval('window.close()').catch(() => {});
  await page.key('ArrowRight');
  assert.equal(await here(), '2-4.1');
});

test('발표자 창이 막히면 알리고 발표는 이어진다', { skip }, async () => {
  await open('1-1.1', '?still');
  await page.eval('window.open = () => null');
  await page.key('KeyP');
  assert.match(await page.eval(`document.querySelector('#toast').innerText`), /팝업/);
  await page.key('ArrowRight');
  assert.equal(await here(), '1-1.2');
});

test('16:9가 아닌 화면에서도 무대가 잘리지 않는다', { skip }, async () => {
  await open('lobby-1.1', '?still');
  for (const [w, h] of [[1024, 768], [1280, 800], [2560, 1080]]) {
    await page.size(w, h);
    const k = Math.min(w / 1920, h / 1080), left = (w - 1920 * k) / 2, top = (h - 1080 * k) / 2;
    await until(async () => {
      const r = await page.eval(`(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`);
      return [left, top, w - left, h - top].every((v, i) => Math.abs(v - r[i]) < 1);
    }, `${w}x${h}에 꼭 맞음`, 3000);
  }
  await page.size(1920, 1080);
});

test('기록 라벨은 공개하기 전에 화면에 없고, 나갔다 오면 다시 가려진다', { skip }, async () => {
  const record = () => on(`el.querySelector('.paper:not(.ghost) .record').textContent.trim()`);
  for (const [id, last, answer] of [['2-3', 4, 'BRCA유방암'], ['2-4', 2, 'COAD대장암'], ['2-5', 2, 'SARC육종']]) {
    await open(`${id}.1`, '?still');
    for (let b = 1; b < last; b++) { assert.equal(await record(), '', `${id}.${b}`); await page.key('ArrowRight'); }
    assert.equal((await record()).replace(/\s/g, ''), answer);
    await page.key('ArrowRight');
    await page.key('ArrowLeft');
    await page.key('ArrowLeft');
    assert.equal(await record(), '', `${id}에 돌아온 뒤`);
  }
  await open('2-4.1', '?still');
  assert.ok(!(await on('el.textContent')).includes('대장암'));
  await open('2-5.1', '?still');
  assert.ok(!(await on('el.textContent')).includes('육종'));
});

test('라벨 칸을 마우스로 눌러도 공개된다', { skip }, async () => {
  await open('2-3.2', '?still');
  await on(`el.querySelector('.paper:not(.ghost) .stub').click()`);
  assert.equal(await here(), '2-3.4');
});

test('보류율마다 100칸과 적중률, 기준값, 건수가 부록 4대로 함께 바뀐다', { skip }, async () => {
  const state = () => on(`({
    hit: el.querySelectorAll('.cells .hit:not(.held)').length, miss: el.querySelectorAll('.cells .miss:not(.held)').length, held: el.querySelectorAll('.cells .held').length,
    text: el.innerText.replace(/\\s+/g, ' ') })`);
  const check = async h => {
    const s = await state(), n = x => x.toLocaleString('en-US');
    assert.deepEqual({ hit: s.hit, miss: s.miss, held: s.held }, h.cells, `${h.target}%`);
    for (const t of [`${h.accuracy.toFixed(1)}%`, h.threshold ?? '없음', `${n(h.heldHit)}건`, `${n(h.heldMiss)}건`, `${n(h.miss)}건`]) assert.ok(s.text.includes(t), `${h.target}%에 ${t} 없음`);
  };
  await open('2-6.1', '?still');
  for (const h of DATA.holds) {
    await on(`[...el.querySelectorAll('.rates button')].find(b => b.textContent.trim() === '${h.target}%').click()`);
    await check(h);
  }
  assert.equal(await here(), '2-6.1');
  for (const [beat, i] of [[2, 2], [3, 4]]) {
    await page.key('ArrowRight');
    assert.equal(await here(), `2-6.${beat}`);
    await check(DATA.holds[i]);
  }
});

test('1관의 칸, 라벨, 특이도가 원고의 수와 같다', { skip }, async () => {
  await open('1-1.2', '?still');
  assert.deepEqual(await on(`[...el.querySelectorAll('.labels b')].map(b => b.textContent)`), DATA.sensitivity.map(s => s.label));
  assert.deepEqual(await on(`[...el.querySelectorAll('.gene.hit')].map(g => g.textContent.replace(/\\s/g, ''))`), ['E285KTP53', 'E1829QSPTA1']);
  await open('1-2.3', '?still');
  // 칸은 되풀이되는 무늬라서, 칸마다 가운데 점이 가린 모양 안에 있고 통로(마스크)가 아닌지 세어 본다
  const seats = at => on(`(() => { const w = el.querySelector('.devices'), s = getComputedStyle(w), p = parseFloat(s.backgroundSize);
    const q = getComputedStyle(w, '${at}' || null).clipPath.match(/\\(([^)]+)\\)/)[1].split(',').map(v => v.trim().split(' ').map(parseFloat));
    const aisles = [...s.maskImage.matchAll(/rgba\\(0, 0, 0, 0\\) ([\\d.]+)px/g)].map(m => +m[1]), inside = (x, y) => q.reduce((a, [x1, y1], i) => { const [x2, y2] = q[(i + 1) % q.length]; return (y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1 ? !a : a; }, false);
    let n = 0; for (let y = p / 2; y < w.offsetHeight; y += p) for (let x = p / 2; x < w.offsetWidth; x += p) if (inside(x, y) && !(x > aisles[0] && x < aisles[1]) && !(x > aisles[2] && x < aisles[3])) n++; return n; })()`);
  assert.deepEqual([await seats(''), await seats('::before'), await seats('::after')], [1709, 414, 16]);
  // 빨간 9칸은 서로 다른 칸이고 통로에 놓이지 않는다
  assert.deepEqual(await on(`(() => { const c = [...el.querySelectorAll('.devices i')].map(c => [c.offsetLeft / 28, c.offsetTop / 28]); return [new Set(c.map(String)).size, c.filter(([x]) => x === 13 || x === 45).length]; })()`), [9, 0]);
  await open('1-2.1', '?still');
  // 첫 박자에는 영상의학 1,295칸도 밝고 빨간 칸은 아직 없다
  assert.deepEqual([await seats('::after'), await on(`getComputedStyle(el.querySelector('.devices i')).opacity`)], [1295, '0']);
  await open('1-4.2', '?still');
  const bars = await on(`[...el.querySelectorAll('.bar5')].map(b => { const f = b.querySelector('.fill'); return [b.querySelector('.name').textContent, b.querySelector('.rate').textContent, Math.round(f.offsetHeight / f.parentElement.clientHeight * 100)]; })`);
  assert.deepEqual(bars, [['유방암', '96.4%', 96], ['난소암', '95.0%', 95], ['전립선암', '94.6%', 95], ['생식세포종양', '98.9%', 99], ['두경부암', '98.0%', 98]]);
  await open('1-8.1', '?still');
  assert.deepEqual(await on(`[el.querySelectorAll('.hundred i').length, el.querySelectorAll('.hundred .off').length]`), [100, 20]);
});

test('3관 도식의 개수와 넓이가 원고의 수와 같다', { skip }, async () => {
  const count = q => on(`el.querySelectorAll('${q}').length`);
  await open('3-1.2', '?still');
  assert.deepEqual([await count('.seed'), await count('.unseen i'), await count('.unseen .new')], [14, 100, 87]);
  const field = await on(`(() => { const f = el.querySelector('.field'), p = parseFloat(getComputedStyle(f).backgroundSize); return f.offsetWidth / p * (f.offsetHeight / p); })()`);
  assert.equal(field, 4384);
  if (!SCENES.some(s => s.id === '3-2')) return;  // 3관 순서(USE_3)에서 옛 장면 3-2~3-7을 뺐으면 여기까지만 본다

  // 원의 넓이는 환자 수에 비례하고, 넓은 계층은 그 박자가 되어야 보인다
  await open('3-2.4', '?still');
  const r = await on(`[...el.querySelectorAll('.ring circle')].map(c => +c.getAttribute('r')).sort((a, b) => a - b)`);
  [12, 360, 1299, 1770].forEach((n, i) => assert.ok(Math.abs((r[i] / r[3]) ** 2 - n / 1770) < .001, `${n}명`));
  for (const [beat, n] of ['12명', '360명', '1,299명', '1,770명'].entries()) {
    await open(`3-2.${beat + 1}`, '?still');
    assert.equal(await on(`el.querySelector('.tier.in .big').textContent`), n);
    assert.equal(await count('.ring.in'), beat + 1);
  }

  await open('3-3.1', '?still');
  assert.deepEqual([await count('.path334 i'), await count('.path334 .gone')], [334, 150]);
  await open('3-6.2', '?still');
  assert.deepEqual(await on(`[...el.querySelectorAll('.kind')].map(k => [k.querySelectorAll('.model').length, +k.querySelector('.n').textContent])`), [[6, 6], [4, 4], [5, 5], [1, 1], [2, 2]]);
  await open('3-7.2', '?still');
  assert.deepEqual([await count('.folds i'), await count('.folds .pass')], [30, 11]);
});

/** 화면에 붙지 않은 소리(영사기, 크레딧 음악)를 만들어질 때 붙잡아 둔다. sound('projector')처럼 파일 이름으로 본다 */
async function catchSounds() {
  const { identifier } = await page.call('Page.addScriptToEvaluateOnNewDocument', { source: 'window.sounds = []; window.Audio = class extends Audio { constructor(src) { super(src); sounds.push(this); } };' });
  return () => page.call('Page.removeScriptToEvaluateOnNewDocument', { identifier });
}
const sound = name => page.eval(`(a => a && { paused: a.paused, at: a.currentTime, volume: a.volume })(sounds.find(a => a.src.includes('${name}')))`);
const opening = () => page.eval(`(v => ({ ready: v.readyState, paused: v.paused, muted: v.muted, at: v.currentTime, volume: v.volume, opacity: +getComputedStyle(v).opacity }))(document.querySelector('.opening'))`);
const coverSeen = () => page.eval(`+getComputedStyle(document.querySelector('#cover')).opacity`);

test('커튼이 열리면 팀 로고 영상이 영사기 소리와 함께 나오고 표지가 켜진다', { skip }, async () => {
  const release = await catchSounds();
  await open('start.1');
  await until(async () => (await opening()).ready >= 3, '영상 읽기');
  assert.equal((await sound('projector')).paused, true);
  await page.key('ArrowRight');
  await until(async () => (await sound('projector')).at > .3, '영사기 소리가 나옴');
  assert.equal((await sound('projector')).volume, await page.eval('DATA.volume.projector'));
  await until(async () => { const v = await opening(); return v.at > .6 && v.opacity === 1; }, '영상이 돌아감');
  const v = await opening();
  assert.equal(v.muted, false, '영상 소리가 꺼짐');
  assert.equal(v.volume, await page.eval('DATA.volume.opening'));
  assert.equal(await coverSeen(), 0, '표지가 영상을 가림');
  // 끝까지 두면 스스로 표지가 켜지고 소리가 멈춘다
  await page.eval(`document.getAnimations().forEach(a => { a.currentTime = 12000; })`);
  await until(async () => await coverSeen() === 1, '표지가 켜짐');
  assert.equal(await here(), 'start.2');
  await until(async () => (await sound('projector')).paused && (await opening()).paused, '소리와 영상이 멈춤');

  // 도중에 누르면 바로 표지
  await open('start.1');
  await until(async () => (await opening()).ready >= 3, '영상 읽기');
  await page.key('ArrowRight');
  await until(async () => (await opening()).at > .2, '영상이 돌아감');
  await page.key('ArrowRight');
  assert.equal(await here(), 'start.2');
  assert.equal(await coverSeen(), 1);
  await until(async () => (await sound('projector')).paused && (await opening()).paused, '소리와 영상이 멈춤');

  // 영상을 못 읽으면 커튼 뒤에 바로 표지
  await open('start.1');
  await page.eval(`(() => { const v = document.querySelector('.opening'); v.removeAttribute('src'); v.load(); })()`);
  await page.key('ArrowRight');
  const ends = await page.eval(`Math.max(...document.getAnimations().map(a => a.effect.getComputedTiming().endTime).filter(t => t < Infinity))`);
  assert.ok(ends <= 4000, `${ends}ms`);
  await release();
});

test('닫힌 커튼에서 캐롤이 되풀이해 나오고 커튼이 열리면 줄어들다 멈춘다', { skip }, async () => {
  const release = await catchSounds();
  const carol = () => sound('jingle_bells');
  await open('start.1');
  await page.key('KeyM');  // 넘기지 않는 키. 브라우저는 누른 것이 있어야 소리를 낸다
  await until(async () => (await carol()).at > .3, '캐롤이 나옴');
  assert.equal(await here(), 'start.1');
  assert.equal((await carol()).volume, await page.eval('DATA.volume.carol'));
  assert.equal(await page.eval(`sounds.find(a => a.src.includes('jingle_bells')).loop`), true);
  await page.key('ArrowRight');
  assert.equal(await here(), 'start.2');
  await until(async () => (await carol()).volume < await page.eval('DATA.volume.carol'), '캐롤이 줄어듦');
  await until(async () => (await carol()).paused, '캐롤이 멈춤');
  await release();
});

test('함께 둔 글꼴을 발표와 발표자 창이 모두 읽는다', { skip }, async () => {
  for (const file of ['index.html', 'presenter.html']) {
    await page.open(url(file));
    assert.deepEqual(await page.eval(`document.fonts.ready.then(all => [...all].map(f => f.family + ' ' + f.status))`), ['Pretendard loaded'], file);
  }
});

test('표지에 발표 제목, 팀명과 팀원, 날짜가 있다', { skip }, async () => {
  await open('start.2', '?still');
  const cover = await page.eval(`document.querySelector('#cover').innerText`);
  for (const w of ['체세포 변이 기반', '원발 암종', '26개 암종 분류 모델', '2026-12-24', ...await page.eval(`[DATA.frame.team, ...DATA.team.map(p => p.name)]`)]) assert.ok(cover.includes(w), w);
});

test('후속 검증의 공통 유전자 칸이 505개 중 260개다', { skip }, async () => {
  await open('4-1.4', '?still');
  assert.deepEqual(await on(`[el.querySelectorAll('.panel505 i').length, el.querySelectorAll('.panel505 .same').length, el.querySelectorAll('.steps > .in, .steps > :not([data-from])').length]`), [505, 260, 4]);
});

test('크레딧에서 음악이 나오고, 넘어가면 줄어들어 멈춘다', { skip }, async () => {
  const release = await catchSounds();
  await open('4-2.1');
  assert.equal((await sound('mars')).paused, true);
  await page.key('ArrowRight');
  await until(async () => (await sound('mars')).at > .3, '음악이 나옴');
  const { volume } = await sound('mars');
  assert.equal(volume, await page.eval('DATA.volume.music'));
  await page.key('ArrowRight');
  await page.key('ArrowRight');
  assert.equal(await here(), '4-2.3');
  await until(async () => (await sound('mars')).volume < volume, '음악이 줄어듦');
  await until(async () => (await sound('mars')).paused, '음악이 멈춤');
  await open('4-2.2', '?still');
  assert.equal(await page.eval('sounds.length'), 0);
  await release();
});

test('크레딧은 한 번 누르면 감사 화면으로 가고, 끝까지 두면 스스로 간다', { skip }, async () => {
  await open('4-2.1');
  await page.key('ArrowRight');
  await page.key('ArrowRight');  // 앞 글이 사라지는 0.6초를 끝냄
  assert.equal(await here(), '4-2.2');
  const crawl = await on(`(() => { const a = el.querySelector('.crawl').getAnimations()[0], t = a.effect.getTiming(); return { ms: t.duration, delay: t.delay }; })()`);
  assert.ok(crawl.ms <= 70000, `${crawl.ms}`);
  await page.key('ArrowRight');
  assert.equal(await here(), '4-2.3');
  assert.match(await on(`el.innerText`), /감사합니다/);

  await open('4-2.2');
  await on(`el.querySelector('.crawl').getAnimations()[0].currentTime = ${crawl.delay + crawl.ms - 100}`);
  await until(async () => await here() === '4-2.3', '감사 화면');
});

test('이름을 넣으면 크레딧에 나오고, 비우면 나오지 않는다', { skip }, async () => {
  const credits = async names => {
    const { identifier } = await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `{ let d; Object.defineProperty(globalThis, 'DATA', { get: () => d, set(v) { d = v; ${names} } }); }` });
    await open('4-2.2', '?still');
    const text = await on(`el.innerText`);
    await page.call('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    return text;
  };
  assert.ok(!(await credits(`v.owners = {}; v.team = [];`)).includes('만든 사람들'));
  const text = await credits(`v.owners[1] = '<b>홍길동'; v.team.push({ role: '모델링', name: '성춘향' });`);
  for (const w of ['만든 사람들', '1관 발표 <b>홍길동', '모델링 성춘향']) assert.ok(text.includes(w), w);
});

test('지금까지 콘솔 오류와 경고가 없다', { skip }, () => assert.deepEqual(edge.errors, []));
