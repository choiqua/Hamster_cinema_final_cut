// 박자마다 글이 제자리에 있는지 엣지에서 확인한다. 새 장면을 만들면 저절로 함께 검사한다
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { EDGE, launch, url } from './edge.mjs';
import '../js/scenes.js';

const { SCENES } = globalThis, skip = !EDGE;
let edge, page;
before(async () => { if (!skip) { edge = await launch(); page = edge.main; } });
after(() => edge?.close());
const open = (hash, query = '') => page.open(url(`index.html${query}#${hash}`));
const on = expr => page.eval(`(() => { const el = document.querySelector('.scene.on'); return ${expr}; })()`);

test('꼭 남길 표시가 박자마다 있다', { skip }, async () => {
  const must = {
    ...Object.fromEntries(['3-3.1', '3-3.2', '3-3.3', '3-4.1', '3-4.2', '3-4.3', '3-4.4'].map(k => [k, ['설명용 그림']])),
    ...Object.fromEntries(['3-1.1', '3-1.2', '3-2.1', '3-2.4', '3-5.1', '3-5.2', '3-5.3', '3-6.1', '3-6.2', '3-7.1', '3-7.2'].map(k => [k, []])),
    ...Object.fromEntries([1, 2, 3, 4].map(b => [`4-1.${b}`, ['모두 아직 검증 전']])),
    '1-3.3': ['우리 제안', '이미 암이 확인된 환자'], '1-4.2': ['1위 예측 기준 특이도', '후보 3개를 내면 81.7~94.5%', '암종 선정은 팀 판단'],
    ...Object.fromEntries(['1-5.1', '1-6.1', '1-7.1', '1-7.2', '1-8.1', '1-8.2', '1-8.3'].map(k => [k, ['아직 개발하지 않은 제안']])),
    '1-1.1': [], '1-1.2': [], '1-2.1': [], '1-2.2': [], '1-2.3': [], '1-2.4': ['팀이 정리'], '1-3.1': [], '1-3.2': [], '1-4.1': [],
    '2-1.2': ['진단 정확도 아님'], '2-2.1': ['팀 제안', 'NICE'], '2-2.2': ['팀 제안', 'NICE'], '2-2.3': ['팀 제안', 'NICE'],
    ...Object.fromEntries(['2-3.1', '2-3.2', '2-3.3', '2-3.4', '2-4.1', '2-4.2', '2-5.1', '2-5.2'].map(k => [k, ['제안 화면', '대회 학습 사례로 만든 모의 시연', '확률 아님']])),
    '2-6.1': ['비용', '임상 권장값 아님'], '2-6.2': ['비용', '임상 권장값 아님'], '2-6.3': ['비용', '임상 권장값 아님'],
  };
  for (const [at, words] of Object.entries(must)) {
    if (!SCENES.some(s => s.id === at.split('.')[0])) continue;  // 3관 순서(USE_3)에서 뺀 장면은 건너뛴다
    await open(at, '?still');
    const text = (await visibleText()).map(t => t.text).join(' ');
    for (const w of [...words, '출처']) assert.ok(text.includes(w), `${at}에 "${w}" 없음`);
  }
});

test('관 안에는 머리글과 바닥글이, 로비에는 해커톤 제목과 주최가 있다', { skip }, async () => {
  const numbered = SCENES.filter(s => s.place === 'hall' || s.id === '4-1');
  await open('start.1', '?still');
  const { topic, team, hackathon, host } = await page.eval('DATA.frame');
  for (const s of SCENES) for (let b = 1; b <= s.beats.length; b++) {
    await open(`${s.id}.${b}`, '?still');
    const seen = (await visibleText()).map(t => t.text), at = `${s.id}.${b}`;
    const count = t => seen.filter(x => x === t).length;
    const page = numbered.indexOf(s) + 1, lobby = s.place === 'lobby';
    assert.deepEqual([count(topic), count(`${page} / ${numbered.length}`)], page ? [1, 1] : [0, 0], at);
    if (page) assert.equal(count(team), 1, at);
    assert.equal(count(hackathon), lobby ? 1 : 0, at);
    assert.equal(count(host), page || lobby ? 1 : 0, at);
  }
  assert.ok(await page.eval(`[...document.querySelectorAll('.host img')].every(i => i.naturalWidth > 0)`), '로고를 못 읽음');
});

/** 보이는 글의 줄마다 자리와 크기 */
const visibleText = () => page.eval(`(() => {
  const el = document.querySelector('#stage'), out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const seen = e => { for (; e && e.id !== 'stage'; e = e.parentElement) { const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < .05) return false; } return true; };
  while (w.nextNode()) {
    const n = w.currentNode;
    if (!n.data.trim() || !seen(n.parentElement)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const b of r.getClientRects()) if (b.width > 1) out.push({ text: n.data.trim(), x: b.left, y: b.top, r: b.right, b: b.bottom, size: parseFloat(getComputedStyle(n.parentElement).fontSize), min: n.parentElement.closest('.line-names') ? 18 : n.parentElement.closest('.where, .src, #frame, #gate') ? 22 : 28 });
  }
  return out; })()`);

test('만든 장면의 글이 무대 밖으로 나가거나 서로 겹치지 않고 28px(머리글과 바닥글은 22px)보다 작지 않다', { skip }, async () => {
  // 1-2의 줄 이름(A~F)은 일부러 희미하게 둔 장식이라 18px까지 둔다
  const bad = [];
  for (const s of SCENES) for (let b = 1; b <= s.beats.length; b++) {
    if (s.place === 'lobby') continue;
    await open(`${s.id}.${b}`, '?still');
    if (await on(`el.classList.contains('todo')`)) break;
    const list = await visibleText();
    assert.ok(list.length, `${s.id}.${b}에 글이 없음`);
    list.forEach((t, i) => {
      if (t.x < 60 || t.y < 20 || t.r > 1860 || t.b > 1066) bad.push(`${s.id}.${b} 밖으로: ${t.text}`);
      if (t.size < t.min) bad.push(`${s.id}.${b} 작음 ${t.size}: ${t.text}`);
      for (const u of list.slice(i + 1)) {
        const w = Math.min(t.r, u.r) - Math.max(t.x, u.x), h = Math.min(t.b, u.b) - Math.max(t.y, u.y);
        if (w > 4 && h > .3 * Math.min(t.b - t.y, u.b - u.y)) bad.push(`${s.id}.${b} 겹침: ${t.text} / ${u.text}`);
      }
    });
  }
  assert.deepEqual(bad, []);
});
