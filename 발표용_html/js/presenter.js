// 발표자 창. 발표 화면이 알려 준 장면과 박자로 노트와 시간을 보여 준다
(() => {
  const $ = id => document.getElementById(id);
  const flow = createFlow(SCENES), stage = window.opener;
  const ENDS = { 1: '1관 끝', 2: '2관 끝', 3: '3관 끝', 4: '마지막 문장' };
  let startedAt = null, heardAt = Date.now(), shown = null;
  const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  function render() {
    const { scene, beat } = flow, numbered = /^\d/.test(scene.id), left = flow.scenesToHandover;
    const part = scene.part < 4 ? `${scene.part}관` : '마무리';
    $('where').replaceChildren(`${part}  ${numbered ? scene.id + ' ' : ''}${scene.name}`,
      Object.assign(document.createElement('small'), { textContent: `박자 ${beat + 1} / ${scene.beats.length}` }));
    $('who').textContent = `${DATA.owners[scene.part] || '담당 미정'}   ·   ${left === null ? '마지막 부분' : `교대까지 장면 ${left}개`}`;
    $('goal').textContent = `${ENDS[scene.part]} ${mmss(DATA.goals[scene.part])}`;
    $('now').textContent = flow.label;
    $('next').textContent = flow.upcoming ?? '끝';
    // notes가 있는 장면은 3관의 옛 장면. PPT에서 빠져 노트만 남았다
    const notes = $('notes'), pages = scene.notes ?? scene.pages;
    notes.replaceChildren(...pages.flatMap(page => {
      const list = document.createElement('ul');
      list.append(...NOTES[page].map(t => Object.assign(document.createElement('li'), { textContent: t })));
      return pages.length > 1 ? [Object.assign(document.createElement('h2'), { textContent: `PPT ${page}쪽` }), list] : [list];
    }));
    // popcorn의 새 장면은 js/say.js의 말할 내용을 보여 준다
    // 3관 로비, 3-1, 마무리는 발표자의 대본(SAY_MORE)을 PPT 노트 대신 보여 준다
    const say = globalThis.SAY?.[scene.id] ?? globalThis.SAY_MORE?.[scene.id];
    if (say) {
      const before = globalThis.SAY_BEFORE?.[scene.id], prev = SCENES[SCENES.indexOf(scene) - 1]?.id;
      const lines = before?.after.includes(prev) ? [`이어 주는 말: ${before.say}`, ...say] : say;
      const list = document.createElement('ul');
      list.append(...lines.map(t => Object.assign(document.createElement('li'), { textContent: t })));
      notes.replaceChildren(list);
    }
    tick();
  }
  function tick() {
    const s = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;
    $('time').textContent = `지남 ${mmss(s)}`;
    $('late').textContent = s > DATA.goals[flow.scene.part] ? '지연' : '';
    $('lost').hidden = Date.now() - heardAt < 5000;
  }

  addEventListener('message', e => {
    if (!stage || e.source !== stage || e.data?.type !== 'state') return;
    heardAt = Date.now();
    startedAt = e.data.startedAt;
    const at = `${e.data.id}.${e.data.beat}`;
    if (at === shown) return tick();  // 1초마다 오는 안부에는 노트를 다시 그리지 않는다
    if (!shown?.startsWith(`${e.data.id}.`)) $('notes').scrollTop = 0;
    shown = at;
    flow.go(e.data.id, e.data.beat);
    render();
  });
  // 리모컨이 이 창에 붙어 있어도 발표 화면이 넘어간다
  addEventListener('keydown', e => {
    const code = e.code || e.key;
    if (e.ctrlKey || e.altKey || e.metaKey || code === 'KeyP' || /^F\d+$/.test(code)) return;
    e.preventDefault();
    if (!e.repeat) stage?.postMessage({ type: 'key', code }, '*');
  });
  const hello = () => stage?.postMessage({ type: 'hello' }, '*');
  setInterval(() => { hello(); tick(); }, 1000);
  hello();
})();
