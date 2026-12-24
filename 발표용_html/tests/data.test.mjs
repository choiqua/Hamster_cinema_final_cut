import test from 'node:test';
import assert from 'node:assert/strict';
import { manuscript, page, rows } from './source.mjs';
import '../js/data.js';
import '../js/credits.js';
import '../js/scenes.js';

const { DATA, SCENES, APPENDICES } = globalThis;
const num = s => Number(s.replace(/,/g, ''));

test('보류율 다섯 줄이 부록 4와 같다', () => {
  const expected = rows('부록 4').filter(r => /^\d+%$/.test(r[0])).map(r => ({
    target: parseInt(r[0]), threshold: r[1] === '없음' ? null : num(r[1]), held: num(r[2]),
    hit: num(r[3]), miss: num(r[4]), heldHit: num(r[5]), heldMiss: num(r[6]), accuracy: parseFloat(r[7]),
  }));
  assert.equal(expected.length, 5);
  assert.deepEqual(DATA.holds.map(({ cells, ...rest }) => rest), expected);
});

test('보류율마다 100칸이 건수의 비율과 맞고 합이 100이다', () => {
  for (const h of DATA.holds) {
    const { hit, miss, held } = h.cells;
    assert.equal(hit + miss + held, 100);
    for (const [cell, count] of [[hit, h.hit], [miss, h.miss], [held, h.held]])
      assert.ok(Math.abs(cell - count / 53.43) <= 0.5, `${h.target}%: ${cell} / ${count}`);
  }
});

test('민감도 26개가 부록 12와 같다', () => {
  const expected = rows('부록 12').filter(r => /%$/.test(r[2])).map(r => ({ label: r[0], cases: num(r[1]), sensitivity: parseFloat(r[2]) }));
  assert.equal(expected.length, 26);
  assert.deepEqual(DATA.sensitivity, expected);
});

test('다섯 암종의 특이도가 7쪽과 같다', () => {
  const row = rows('7쪽').find(r => r[0] === '1위 예측 / 특이도');
  assert.deepEqual(Object.values(DATA.specificity), row.slice(1).map(parseFloat));
});

test('환자 A와 B의 후보와 점수, 세 환자의 기록 라벨과 1위 점수가 16, 17쪽과 같다', () => {
  const candidates = name => rows(name).filter(r => /^[123]$/.test(r[0]) && r.length === 3)
    .map(r => ({ label: r[1].split(' ')[0], name: r[1].split(' ')[1], score: num(r[2]) }));
  const { A, B, C } = DATA.patients;
  assert.deepEqual(A.candidates, candidates('16쪽'));
  assert.deepEqual(B.candidates, candidates('17쪽'));
  assert.equal(C.candidates, null);
  const labels = [...(page('16쪽') + page('17쪽')).matchAll(/^- 대회 기록 라벨: (\w+) (\S+)/gm)].map(m => ({ label: m[1], name: m[2] }));
  assert.deepEqual([A.record, B.record, C.record], labels);
  const tops = [...(page('16쪽') + page('17쪽')).matchAll(/1위 점수 ([\d.]+), 기준값 ([\d.]+)/g)];
  assert.deepEqual(tops.map(m => num(m[1])), [A.top, B.top, C.top]);
  for (const m of tops) assert.equal(num(m[2]), DATA.threshold);
});

test('부록 제목이 원고와 같다', () => {
  APPENDICES.forEach((title, i) => assert.equal(title, page(`부록 ${i + 1}`).match(/### 화면\s+- (.+)/)[1]));
});

test('크레딧은 넣은 이름만 싣고, 비어 있으면 그 항목이 통째로 없다', () => {
  const credits = names => creditSections({ credits: DATA.credits, owners: { 1: '', 2: '', 3: '', 4: '' }, team: [], ...names });
  const empty = credits();
  assert.equal(empty.length, DATA.credits.length);
  assert.ok(!empty.some(([title]) => title === '만든 사람들'));
  for (const [title, lines] of empty) assert.ok(title && lines.length && lines.flat().every(l => l.trim()), title);
  const [title, lines] = credits({ owners: { 1: '가나다', 2: '', 3: ' ', 4: '라마바' }, team: [{ role: '모델링', name: '사아자' }, { role: '디자인', name: '' }, { role: '', name: '차카타' }] })[0];
  assert.equal(title, '만든 사람들');
  assert.deepEqual(lines, ['모델링 사아자', '차카타', '1관 발표 가나다', '마무리 발표 라마바']);
});

test('출처에 적은 바깥 자료는 모두 엔딩크레딧에 있다', () => {
  const credits = DATA.credits.flat(3).join(' ');
  // ASCO(7쪽)는 원고에만 있고 화면에는 없다. PMA는 P260005의 심사 종류
  const names = new Set([...manuscript.matchAll(/^- 출처: (.+)$/gm)].flatMap(m => m[1].match(/[A-Z][A-Za-z0-9]*[A-Z0-9a-z]|뉴스1|한국경제/g) ?? []));
  ['ASCO', 'PMA'].forEach(w => names.delete(w));
  assert.ok(names.size > 15, `${names.size}`);
  for (const w of names) assert.ok(credits.includes(w), w);
});

test('목표 시간과 담당이 네 부분 모두에 있다', () => {
  for (const part of new Set(SCENES.map(s => s.part))) {
    assert.ok(DATA.goals[part] > 0);
    assert.equal(typeof DATA.owners[part], 'string');
  }
});
