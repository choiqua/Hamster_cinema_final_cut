// 시작의 커튼과 팀 로고 영상, 마무리의 도식과 엔딩크레딧
globalThis.HOOKS ??= {};
(() => {
  const $ = s => document.querySelector(s);
  const still = document.documentElement.classList.contains('still');
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const clamp = x => Math.min(1, Math.max(0, x)), seg = (t, a, b) => clamp((t - a) / (b - a));
  const smooth = x => x * x * (3 - 2 * x);
  const scatter = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

  // ---- 커튼. 그림 두 장을 가로 줄로 잘라, 아래로 갈수록 늦게 따라오게 접는다 ----
  const drape = $('.drape').getContext('2d'), W = 1920, H = 1080, ROW = 4, PARKED = .9;
  const load = name => Object.assign(new Image(), { src: `img/${name}.webp` });
  const cloth = load('curtain'), valance = load('valance');
  /** p는 0(닫힘)에서 1(다 열림) */
  function drawCurtain(p) {
    drape.clearRect(0, 0, W, H);
    if (cloth.naturalWidth) for (let y = 0; y < H; y += ROW) {
      const h = y / H, open = PARKED * smooth(clamp(p * 1.32 - .32 * h ** 1.5 * (1 - p * .2)));
      const sway = .018 * Math.sin(h * 5 - p * 9) * h * Math.sin(open / PARKED * Math.PI), w = W / 2 * (1 - open - sway);
      drape.drawImage(cloth, 0, y, W / 2, ROW, 0, y, w, ROW);
      drape.drawImage(cloth, W / 2, y, W / 2, ROW, W - w, y, w, ROW);
    }
    if (valance.naturalWidth) drape.drawImage(valance, 0, -210 * smooth(seg(p, .5, 1)));
  }

  // ---- 커튼이 열리고, 팀 로고 영상이 나오고, 표지가 켜진다. 표지는 --wait만큼 기다린다(cinema.css) ----
  const OPEN = 3000, PLAY_AT = 2600;  // ms
  const opening = $('.opening'), projector = still || !DATA.projector ? null : createMusic(DATA.projector, DATA.volume.projector, 1500);
  // 움직이는 동안의 시각은 빈 애니메이션 하나로 잰다. 그래야 다음 키가 다른 움직임과 함께 끝낼 수 있다
  let clock = null, beatNow = 0;
  function drawStart() {
    const t = clock?.playState === 'running' ? clock.currentTime ?? 0 : beatNow ? OPEN : 0;
    drawCurtain(Math.min(1, t / OPEN));
    if (t < OPEN && clock) requestAnimationFrame(drawStart);
  }
  HOOKS.start = (section, beat) => {
    beatNow = beat;
    clock = null;
    if (beat === 1 && section.dataset.move === 'next' && !still) {
      // 영상을 못 읽었으면 커튼 뒤에 바로 표지가 있다
      const ready = opening.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA, wait = ready ? PLAY_AT + opening.dataset.until * 1000 : 0;
      const T = Math.max(OPEN, wait), fade = 500 / T, at = PLAY_AT / T;
      $('#stage').style.setProperty('--wait', `${wait}ms`);
      clock = opening.animate({ opacity: ready ? [0, 0, 1, 1] : [0, 0], ...(ready && { offset: [0, at, at + fade, 1] }) }, { duration: T });
      projector?.play(true);
      clock.addEventListener('finish', () => projector?.play(false));
      if (ready) playVideo(opening, clock, PLAY_AT, DATA.volume.opening);
    }
    drawStart();
  };
  for (const img of [cloth, valance]) img.addEventListener('load', () => { if (!clock) drawStart(); });

  // ---- 4-1 후속 검증: 병원 패널 505개 가운데 이름이 같은 260개 ----
  $('.panel505').innerHTML = times(505, i => `<i class="${Math.floor((i + 1) * 260 / 505) > Math.floor(i * 260 / 505) ? 'same' : ''}"></i>`);

  // ---- 엔딩크레딧. 별은 두 겹으로 그려 번갈아 깜박인다 ----
  document.querySelectorAll('.stars').forEach((canvas, layer) => {
    const g = canvas.getContext('2d'), r = scatter(31 + layer);
    for (let i = 0; i < 260; i++) {
      g.globalAlpha = .25 + r() * .75;
      g.fillStyle = r() < .12 ? '#F2C14E' : '#F7F3EE';
      g.beginPath(); g.arc(r() * W, r() * H, r() ** 3 * 2.1 + .5, 0, 7); g.fill();
    }
  });
  const text = (tag, content, cls = '') => Object.assign(document.createElement(tag), { textContent: content, className: cls });
  const crawl = $('.crawl'), { episode, title, story } = DATA.story;
  crawl.append(text('p', episode, 'episode'), text('p', title, 'title'), ...story.map(s => text('p', s, 'story')));
  const lists = text('div', '', 'lists');
  lists.append(...creditSections(DATA).map(([heading, lines, kind = '']) => {
    const box = text('div', '', `${lines.some(Array.isArray) ? 'refs' : ''} ${kind}`.trim());  // kind는 'more'(긴 목록)이거나 없다
    box.append(text('h3', heading), ...lines.flatMap(l => [l].flat().map((t, i) => text('p', t, i ? 'detail' : ''))));
    return box;
  }));
  crawl.append(lists);
})();
