// 발표 화면. 키를 받아 flow를 움직이고, 지금 장면과 박자를 화면에 옮긴다
(() => {
  const $ = s => document.querySelector(s);
  const stage = $('#stage'), screen = $('#screen'), detail = $('#detail'), appendix = $('#appendix'), toast = $('#toast');
  const still = document.documentElement.classList.contains('still');
  const flow = createFlow(SCENES), camera = createCamera(stage), music = still || !DATA.music ? null : createMusic(DATA.music, DATA.volume.music);
  // 닫힌 커튼에서 되풀이해 나오는 캐롤. 커튼이 열리면 1초에 걸쳐 줄어든다
  const carol = still || !DATA.carol ? null : createMusic(DATA.carol, DATA.volume.carol, 1000);
  if (carol) carol.audio.loop = true;
  const PLACE_NAMES = { 1: '1관', 2: '2관', 3: '3관', 4: '마무리' };

  // ---- 회색 화면: index.html에 아직 없는 장면 ----
  for (const s of SCENES) {
    if (s.place === 'lobby' || screen.querySelector(`[data-scene="${s.id}"]`)) continue;
    const numbered = /^\d/.test(s.id);
    screen.insertAdjacentHTML('beforeend', `<section class="scene todo" data-scene="${s.id}">
      <p class="where">${numbered ? `<b>${PLACE_NAMES[s.part]}</b>` : ''}${s.name}</p>
      <div class="box"><strong>${numbered ? s.id + ' ' : ''}${s.name}</strong><span></span><small></small></div></section>`);
  }

  // ---- 머리글과 바닥글 ----
  const numbered = SCENES.filter(s => s.place === 'hall' || s.id === '4-1');  // 쪽 번호가 붙는 장면
  $('#frame .topic').textContent = DATA.frame.topic;
  $('#frame .team').textContent = DATA.frame.team;
  // 표지의 팀명과 팀원
  const named = DATA.team.filter(p => p.name?.trim()).map(p => `${p.role} ${p.name}`);
  for (const line of [DATA.frame.team, ...named]) $('#cover .crew').append(Object.assign(document.createElement('span'), { textContent: line }));
  $('#gate .title').textContent = DATA.frame.hackathon;
  for (const el of stage.querySelectorAll('.host span')) el.textContent = DATA.frame.host;

  // ---- 화면 맞춤 ----
  function fit() {
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px, ${(innerHeight - 1080 * k) / 2}px) scale(${k})`;
  }
  addEventListener('resize', fit);

  // ---- 그리기 ----
  let shown = null;  // 지금 화면에 있는 장면
  function render(direction = '') {
    const { scene, beat } = flow, from = shown;
    shown = scene;
    Object.assign(stage.dataset, { scene: scene.id, beat, place: scene.place, part: scene.part, move: direction });
    $('#frame .page').textContent = `${numbered.indexOf(scene) + 1} / ${numbered.length}`;
    for (const el of screen.querySelectorAll('.scene')) {
      const on = el.dataset.scene === scene.id;
      el.classList.toggle('on', on);
      if (!on) continue;
      el.dataset.beat = beat;
      el.dataset.move = direction;  // 앞으로 갈 때만 도는 움직임은 [data-move="next"]에 건다
      for (const part of el.querySelectorAll('[data-from], [data-to]'))
        part.classList.toggle('in', beat >= (part.dataset.from ?? 0) && beat <= (part.dataset.to ?? 99));
      HOOKS[scene.id]?.(el, beat);
      if (el.classList.contains('todo')) {
        el.querySelector('span').textContent = flow.label;
        el.querySelector('small').textContent = `박자 ${beat + 1} / ${scene.beats.length}`;
      }
    }
    for (const p of stage.querySelectorAll('.poster')) {
      const hall = +p.dataset.hall;
      p.dataset.state = hall < scene.part ? 'closed' : hall === scene.part ? 'lit' : 'dark';
    }
    if (from !== scene && from && !still) move(from, scene);
    music?.play(scene.id === '4-2' && beat === 1);
    carol?.play(scene.id === 'start' && beat === 0);
    history.replaceState(null, '', `#${scene.id}.${beat + 1}`);
    clock();
    tell();
  }
  function move(from, to) {
    const forward = SCENES.indexOf(to) > SCENES.indexOf(from);
    if (from.place === 'lobby' && to.place === 'hall' && forward) {
      const wait = camera.enter(to.part), inside = screen.querySelector('.on').getAnimations({ subtree: true });
      for (const a of inside) a.effect.updateTiming({ delay: a.effect.getTiming().delay + wait });
    }
    else if (from.place === 'hall' && to.place === 'lobby') camera.leave(from.part);
    else if (from.place === 'curtain' && to.place === 'lobby') camera.pullBack();
    else if (to.place === 'lobby') camera.cut($('#lobby'));
    else if (to.place === 'curtain') camera.cut($('#cover'));
    else camera.cut(from.place === to.place ? screen.querySelector('.on') : screen);
  }

  /** 움직이는 중이면 끝난 모습으로 만들고 true */
  function settle() {
    const running = document.getAnimations().filter(a => a.playState !== 'finished' && a.effect.getComputedTiming().endTime < Infinity);
    running.forEach(a => a.finish());
    return running.length > 0;
  }

  // ---- 상세 화면과 부록 목록 ----
  let slides = null, picked = 0;  // 상세 화면: { pages, at }
  const main = Math.max(...SCENES.flatMap(s => s.pages));  // 본편 쪽 수. 부록 그림은 그 뒤에 붙는다
  const image = page => `img/ppt/${String(page).padStart(2, '0')}.png`;
  APPENDICES.forEach((title, i) => {
    const b = document.createElement('button');
    b.tabIndex = -1;
    b.innerHTML = `<b>${i + 1}</b>${title}`;
    b.onclick = () => openAppendix(i);
    appendix.querySelector('.list').append(b);
  });
  function openSlides(pages, at = 0) {
    if (!pages.length) return;  // popcorn의 3관 새 장면은 이어진 PPT 쪽이 없다
    slides = { pages, at };
    detail.querySelector('img').src = image(pages[at]);
    detail.querySelector('p').textContent = `${at + 1} / ${pages.length}`;
    if (pages[at + 1]) new Image().src = image(pages[at + 1]);
    detail.hidden = false;
    appendix.hidden = true;
  }
  const openAppendix = i => openSlides(APPENDICES.map((_, k) => main + 1 + k), i);
  function pick(i) {
    picked = Math.min(Math.max(i, 0), APPENDICES.length - 1);
    [...appendix.querySelectorAll('button')].forEach((b, k) => b.classList.toggle('on', k === picked));
  }
  function openList() { closePanels(); pick(0); appendix.hidden = false; }
  function closePanels() { slides = null; detail.hidden = appendix.hidden = true; }

  // ---- 키 ----
  const NEXT = ['ArrowRight', 'ArrowDown', 'PageDown', 'Space'], PREV = ['ArrowLeft', 'ArrowUp', 'PageUp'];
  /** 들은 키면 true */
  function press(code) {
    const step = NEXT.includes(code) ? 1 : PREV.includes(code) ? -1 : 0;
    if (code === 'KeyP') { openPresenter(); return true; }
    if (code === 'Escape') { closePanels(); return true; }
    if (code === 'KeyA') { settle(); appendix.hidden ? openList() : closePanels(); return true; }
    if (code === 'KeyD') {
      settle();
      slides ? closePanels() : openSlides([...flow.scene.pages, ...flow.scene.appendix.map(n => main + n)]);
      return true;
    }
    if (slides) {
      const at = slides.at + step;
      if (step && slides.pages[at]) openSlides(slides.pages, at);
      return !!step;
    }
    if (!appendix.hidden) {
      if (step) pick(picked + step);
      else if (code === 'Enter' || code === 'NumpadEnter') openAppendix(picked);
      else return false;
      return true;
    }
    if (step) {
      if (!settle() && (step > 0 ? flow.next() : flow.prev())) render(step > 0 ? 'next' : 'prev');
      return true;
    }
    const hall = /^(?:Digit|Numpad)([123])$/.exec(code)?.[1];
    if (hall) return enterHall(hall);
    return false;
  }
  function enterHall(hall) {
    if (flow.scene.place !== 'lobby') return false;
    settle();
    flow.go(`${hall}-1`);
    render('next');
    return true;
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const code = e.code || e.key;  // 리모컨 가운데 code를 비워 보내는 것이 있다
    if (e.repeat ? NEXT.includes(code) || PREV.includes(code) : press(code)) e.preventDefault();
  });
  // 브라우저는 누른 것이 없으면 소리를 막는다. 닫힌 커튼에서 넘기지 않는 키나 클릭이 오면 그때 캐롤을 튼다
  const wake = () => { if (carol?.audio.paused && flow.scene.id === 'start' && flow.beat === 0) carol.audio.play().catch(() => {}); };
  addEventListener('keydown', wake);
  addEventListener('click', wake);
  for (const p of stage.querySelectorAll('.poster')) p.onclick = () => enterHall(p.dataset.hall);

  // 장면 속에서 누를 수 있는 곳. data-go는 같은 장면에서 갈 박자
  screen.addEventListener('click', e => {
    const beat = e.target.closest('[data-go]')?.dataset.go;
    if (beat === undefined || +beat === flow.beat) return;
    settle();
    const direction = +beat > flow.beat ? 'next' : 'prev';
    flow.go(flow.scene.id, +beat);
    render(direction);
  });

  // 크레딧이 다 올라가면 스스로 감사 화면으로. 되풀이하는 움직임이라 다음 키는 기다리지 않고 바로 넘어간다
  screen.addEventListener('animationiteration', e => {
    if (e.target.dataset.then === 'next' && flow.next()) render('next');
  });

  // ---- 주소 ----
  function readAddress() {
    const [id, beat] = decodeURIComponent(location.hash.slice(1)).split('.');
    return flow.go(id, beat - 1);
  }
  addEventListener('hashchange', () => { if (readAddress()) { settle(); render(); } });

  // ---- 지난 시간. 커튼이 열릴 때부터 재고, 닫힌 커튼으로 돌아가면 0 ----
  let startedAt = Number(sessionStorage.getItem('startedAt')) || null;
  function clock() {
    startedAt = flow.scene.id === 'start' && flow.beat === 0 ? null : startedAt ?? Date.now();
    startedAt ? sessionStorage.setItem('startedAt', startedAt) : sessionStorage.removeItem('startedAt');
  }

  // ---- 발표자 창. file://에서는 출처를 비교할 수 없어, 이 화면이 연 창인지로 확인한다 ----
  let presenter = null;
  function openPresenter() {
    const w = open('presenter.html', 'hamster-presenter', 'width=1100,height=760');
    if (w) presenter = w;
    else notify('발표자 창이 막혀 있음. 주소창의 팝업 허용 뒤 P를 다시 누르기');
  }
  function tell() {
    if (presenter && !presenter.closed) presenter.postMessage({ type: 'state', id: flow.scene.id, beat: flow.beat, startedAt }, '*');
  }
  addEventListener('message', e => {
    if (!e.source || e.source.opener !== window) return;
    presenter = e.source;  // 이 화면을 새로고침한 뒤에도 다시 이어진다
    if (e.data?.type === 'hello') tell();
    if (e.data?.type === 'key') press(e.data.code);
  });

  let hiding;
  function notify(text) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(hiding);
    hiding = setTimeout(() => { toast.hidden = true; }, 5000);
  }

  fit();
  pick(0);
  readAddress();
  render();
  // 처음 연 화면은 이미 완성된 모습이어야 한다. 전환은 그 뒤의 변화에만 건다
  stage.getBoundingClientRect();
  stage.classList.add('live');
})();
