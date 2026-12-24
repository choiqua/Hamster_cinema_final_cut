import test from 'node:test';
import assert from 'node:assert/strict';
import { specScenes } from './source.mjs';
import '../js/flow.js';
import '../js/scenes.js';
import '../js/say.js';

const { createFlow, SCENES, APPENDICES, SAY } = globalThis;
const at = f => `${f.scene.id}.${f.beat}`;

/** 처음부터 다음만 눌러 지나는 박자 전부 */
function walk() {
  const flow = createFlow(SCENES), seen = [at(flow)];
  while (flow.next()) seen.push(at(flow));
  return { flow, seen };
}

test('다음만 누르면 SPEC의 장면을 순서대로 지나고 관이 끝날 때마다 로비에 선다', () => {
  const visited = [...new Set(walk().seen.map(s => s.split('.')[0]))];
  const expected = ['start', 'lobby-1'];
  let part = '1';
  for (const { id } of specScenes) {
    if (id[0] !== part) expected.push(`lobby-${part = id[0]}`);
    // 3관은 popcorn이 js/scenes.js의 USE_3으로 장면을 고른다
    if (part !== '3' || visited.includes(id)) expected.push(id);
  }
  assert.equal(specScenes.length, 23);
  const added = visited.filter(id => SAY[id]);
  assert.ok(added.every(id => id.startsWith('3-')));
  assert.deepEqual(visited.filter(id => !SAY[id]), expected);
  assert.equal(visited[visited.indexOf('lobby-3') + 1], '3-1');
});

test('장면 이름이 SPEC과 같다', () => {
  for (const { id, name } of specScenes) assert.equal(SCENES.find(s => s.id === id)?.name ?? (id[0] === '3' ? name : ''), name);
});

test('어느 박자에서나 다음 뒤 이전은 제자리다', () => {
  const flow = createFlow(SCENES);
  for (;;) {
    const before = at(flow);
    if (!flow.next()) break;
    flow.prev();
    assert.equal(at(flow), before);
    flow.next();
  }
});

test('끝에서 다음, 처음에서 이전은 상태를 바꾸지 않는다', () => {
  const { flow } = walk(), last = at(flow);
  assert.equal(flow.next(), false);
  assert.equal(at(flow), last);
  const first = createFlow(SCENES);
  assert.equal(first.prev(), false);
  assert.equal(at(first), 'start.0');
});

test('관의 첫 박자에서 이전은 로비, 로비에서 이전은 앞 관의 마지막 박자', () => {
  const flow = createFlow(SCENES);
  flow.go('2-1');
  flow.prev();
  assert.equal(at(flow), 'lobby-2.0');
  flow.prev();
  assert.equal(at(flow), '1-8.2');
});

test('go는 없는 장면을 무시하고 없는 박자는 있는 범위로 맞춘다', () => {
  const flow = createFlow(SCENES);
  assert.equal(flow.go('9-9'), false);
  assert.equal(at(flow), 'start.0');
  flow.go('2-3', 99);
  assert.equal(at(flow), '2-3.3');
  flow.go('2-3', NaN);
  assert.equal(at(flow), '2-3.0');
});

test('PPT 본편 1~29쪽과 부록 1~14가 장면에 모두 이어져 있다', () => {
  const all = key => [...new Set(SCENES.flatMap(s => s[key]))].sort((a, b) => a - b);
  const upTo = n => Array.from({ length: n }, (_, i) => i + 1);
  // 3관(20~27쪽)은 고른 장면에 따라 빠질 수 있다
  const outside3 = list => list.filter(n => n < 20 || n > 27);
  assert.deepEqual(outside3(all('pages')), outside3(upTo(29)));
  assert.deepEqual(all('appendix'), upTo(14));
  assert.equal(APPENDICES.length, 14);
  for (const s of SCENES) assert.ok((s.notes ?? s.pages).length || SAY[s.id]?.length, `${s.id}에 상세 화면도 말할 내용도 없음`);
});
