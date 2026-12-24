/**
 * 영상을 delay(ms) 뒤에 소리와 함께 틀고, 움직임 clock이 끝나면 멈춰 처음으로 돌린다.
 * 다음 키는 모든 움직임을 한꺼번에 끝낸다(stage.js의 settle). 그때는 영상을 틀지 않는다
 */
globalThis.playVideo = function playVideo(video, clock, delay, volume) {
  video.animate([], { duration: delay }).onfinish = () => {
    if (clock.playState !== 'running') return;
    video.muted = false;
    video.volume = volume;
    // 아무 키도 누르지 않은 창에서는 브라우저가 소리를 막는다. 그때는 그림만이라도 튼다
    video.play().catch(e => { if (e.name === 'NotAllowedError') { video.muted = true; video.play().catch(() => {}); } });
  };
  clock.onfinish = () => { video.pause(); video.currentTime = 0; };
};

// 로비와 사진 사이의 움직임. 끝난 모습은 언제나 CSS에 있고, 여기서는 그 사이만 잠깐 그린다.
// 그래서 움직임을 도중에 끝내도 화면이 맞는다.
globalThis.createCamera = function createCamera(stage) {
  const $ = s => stage.querySelector(s);
  const lobby = $('#lobby'), black = $('#black'), screen = $('#screen'), cover = $('#cover'), gate = $('#gate');
  const W = 1920, H = 1080, STAY = 'translate(0px, 0px) scale(1)', SMOOTH = 'cubic-bezier(.55, 0, .25, 1)';

  // 들어갈 곳의 가운데(사진 너비와 높이에 대한 비율)와 확대. 1관 영사기 불빛, 2관 화이트보드, 3관 팝콘.
  // reel은 입장 영상의 끝 장면을 사진에 겹치는 값(px, 배). 두 그림이 이미 겹치면 적지 않는다
  const TARGETS = {
    1: { x: .209, y: .157, zoom: 2.4 },
    2: { x: .317, y: .425, zoom: 1.75, reel: { x: -36, y: 6, zoom: 1.301 } },
    3: { x: .79, y: .42, zoom: 2.4 },
  };

  /** 시각(ms)으로 적은 장면들을 한 움직임으로 만든다 */
  function play(el, total, frames) {
    return el.animate(frames.map(({ at, ...f }) => ({ ...f, offset: at / total })), { duration: total });
  }
  /** total 안에서 from~to 사이에만 보인다 */
  function show(el, total, from, to = total) {
    const f = [{ at: 0, visibility: from ? 'hidden' : 'visible' }, { at: to, visibility: to < total ? 'hidden' : 'visible' }];
    if (from) f.splice(1, 0, { at: from, visibility: 'visible' });
    if (to < total) f.push({ at: total, visibility: 'hidden' });
    // visibility는 중간값이 없어 칸마다 앞 값을 지키게 한다
    play(el, total, f.map(k => ({ ...k, easing: 'step-end' })));
  }

  /** 로비의 바닥글이 to까지 사라진다 */
  function closeGate(total, to) {
    show(gate, total, 0, to);
    play(gate, total, [{ at: 0, opacity: 1 }, { at: to, opacity: 0 }, { at: total, opacity: 0 }]);
  }

  /** 로비의 바닥글이 from부터 나타난다 */
  const openGate = (total, from) => play(gate, total, [{ at: 0, opacity: 0 }, { at: from, opacity: 0 }, { at: total, opacity: 1 }]);

  /** 관마다 필요한 자리 계산. 사진을 아직 못 읽었으면 null */
  function geometry(hall) {
    const photo = $(`.photo[data-hall="${hall}"]`), shot = photo.querySelector('.shot'), img = shot.querySelector('img');
    if (!img.naturalWidth) return null;
    const box = { x: shot.offsetLeft, y: shot.offsetTop, w: shot.offsetWidth, h: shot.offsetWidth * img.naturalHeight / img.naturalWidth };

    // 포스터의 사진과 큰 사진이 꼭 겹치게 로비를 확대하는 값
    const poster = $(`.poster[data-hall="${hall}"]`), frame = poster.querySelector('.frame'), small = frame.querySelector('img');
    const k = box.h / frame.offsetHeight;
    const crop = parseFloat(getComputedStyle(small).objectPosition) / 100 * (frame.offsetWidth - box.w / k);
    const px = poster.offsetLeft + frame.offsetLeft + crop, py = poster.offsetTop + frame.offsetTop;

    const t = TARGETS[hall], r = t.reel, cx = t.x * box.w, cy = t.y * box.h;
    return {
      photo, shot, dim: shot.querySelector('.dim'),
      atPoster: `translate(${box.x - k * px}px, ${box.y - k * py}px) scale(${k})`,
      zoomed: `translate(${W / 2 - box.x - t.zoom * cx}px, ${H / 2 - box.y - t.zoom * cy}px) scale(${t.zoom})`,
      reelOnPhoto: r && `translate(${box.x + r.x}px, ${box.y + r.y}px) scale(${r.zoom})`,
      // 스크린을 사진 속 자리에 끼워 넣는 값
      inPhoto: `translate(${box.x + cx - W / 2 / t.zoom}px, ${box.y + cy - H / 2 / t.zoom}px) scale(${1 / t.zoom})`,
    };
  }

  /** 사진이 from에 나타나고, at부터 사진 속으로 들어가 T에 스크린이 다 켜진다 */
  function dive(g, T, from, at) {
    show(g.photo, T, from, at + 1600);
    play(g.shot, T, [{ at: 0, transform: STAY }, { at, transform: STAY, easing: SMOOTH }, { at: at + 1600, transform: g.zoomed }, { at: T, transform: g.zoomed }]);
    play(g.dim, T, [{ at: 0, opacity: 0 }, { at: at - 100, opacity: 0 }, { at: at + 600, opacity: .9 }, { at: T, opacity: .9 }]);
    show(black, T, 0);
    play(black, T, [{ at: 0, opacity: 0 }, { at: at + 650, opacity: 0 }, { at: at + 1400, opacity: 1 }, { at: T, opacity: 1 }]);
    play(screen, T, [{ at: 0, opacity: 0 }, { at: at + 1500, opacity: 0 }, { at: T, opacity: 1 }]);
    return at + 1500;
  }

  /** 로비가 어두워지고 입장 영상이 나온다. 영상의 끝이 관의 사진과 같은 그림이면 그대로 사진으로 바뀌고, 검게 끝나면 바로 스크린이 켜진다. data-until(초)이 있으면 거기서 끊는다 */
  function enterByReel(g, reel) {
    const START = 700, at = START + (reel.dataset.until ?? reel.duration) * 1000, toBlack = reel.dataset.end === 'black', T = at + (toBlack ? 700 : 1900);
    show(lobby, T, 0, START);
    closeGate(T, 400);
    play(lobby, T, [{ at: 0, transform: STAY, opacity: 1, easing: SMOOTH }, { at: 300, opacity: 1 }, { at: START, transform: g.atPoster, opacity: 0 }, { at: T, transform: g.atPoster, opacity: 0 }]);
    show(reel, T, START, at);
    const clock = play(reel, T, [{ at: 0, opacity: 1 }, { at: at - 300, opacity: 1 }, { at, opacity: 0 }, { at: T, opacity: 0 }]);
    if (g.reelOnPhoto) play(reel, T, [{ at: 0, transform: STAY }, { at: at - 1300, transform: STAY, easing: SMOOTH }, { at: at - 300, transform: g.reelOnPhoto }, { at: T, transform: g.reelOnPhoto }]);
    playVideo(reel, clock, START, DATA.volume[`hall${reel.dataset.hall}`] ?? .2);
    if (!toBlack) return dive(g, T, at - 400, at);
    play(screen, T, [{ at: 0, opacity: 0 }, { at, opacity: 0 }, { at: T, opacity: 1 }]);
    return at + 200;
  }

  const fade = (el, ms = 300) => { el.animate({ opacity: [0, 1] }, { duration: ms }); };

  return {
    /** 0.3초 흐려지며 바뀜 */
    cut: fade,

    /** 로비 → 포스터 → (있으면 입장 영상) → 사진 전체 → 사진 속 → 스크린. 스크린이 켜지기까지의 시간을 준다. 첫 장면의 움직임은 이만큼 기다린다 */
    enter(hall) {
      const g = geometry(hall), reel = $(`.reel[data-hall="${hall}"]`);
      if (!g) { fade(screen); return 0; }
      if (reel?.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) return enterByReel(g, reel);
      const T = 3600;
      show(lobby, T, 0, 1200);
      closeGate(T, 400);
      play(lobby, T, [{ at: 0, transform: STAY, easing: SMOOTH }, { at: 800, transform: g.atPoster }, { at: T, transform: g.atPoster }]);
      play(g.photo, T, [{ at: 0, opacity: 0 }, { at: 750, opacity: 0 }, { at: 1150, opacity: 1 }, { at: T, opacity: 1 }]);
      return dive(g, T, 500, 1700);
    },

    /** 스크린이 사진 속으로 작아지고 로비로 */
    leave(hall) {
      const g = geometry(hall), T = 1400;
      if (!g) return fade(lobby);
      show(screen, T, 0, 700);
      openGate(T, 1200);
      play(screen, T, [{ at: 0, transform: STAY, opacity: 1, easing: SMOOTH }, { at: 650, transform: g.inPhoto, opacity: 0 }, { at: T, transform: g.inPhoto, opacity: 0 }]);
      show(g.photo, T, 0, 900);
      play(g.shot, T, [{ at: 0, transform: g.zoomed, easing: SMOOTH }, { at: 650, transform: STAY }, { at: T, transform: STAY }]);
      play(g.dim, T, [{ at: 0, opacity: .9 }, { at: 200, opacity: .9 }, { at: 600, opacity: 0 }, { at: T, opacity: 0 }]);
      play(g.photo, T, [{ at: 0, opacity: 1 }, { at: 650, opacity: 1 }, { at: 850, opacity: 0 }, { at: T, opacity: 0 }]);
      play(lobby, T, [{ at: 0, transform: g.atPoster }, { at: 800, transform: g.atPoster, easing: SMOOTH }, { at: T, transform: STAY }]);
      // 포스터는 나오는 동안 사진 그대로이다가, 끝난 관은 어두워지고 다시 볼 관은 까맣게 돌아간다
      const poster = $(`.poster[data-hall="${hall}"]`), DIM = T + 600;
      play(poster.querySelector('.shade'), DIM, [{ at: 0, opacity: 0 }, { at: T, opacity: 0 }, { at: DIM, opacity: poster.dataset.state === 'closed' ? .78 : 1 }]);
    },

    /** 표지가 1관 포스터가 되며 로비로. 표지와 1관은 같은 사진이다 */
    pullBack() {
      const g = geometry(1), T = 2400, shot = cover.querySelector('img');
      if (!g) return fade(lobby);
      show(cover, T, 0, 1000);
      openGate(T, 2000);
      // 글을 비켜 오른쪽에 둔 사진을 포스터와 겹치는 자리로 먼저 민다
      play(shot, T, [{ at: 0, transform: getComputedStyle(shot).transform, easing: SMOOTH }, { at: 700, transform: 'translateX(0px)' }, { at: T, transform: 'translateX(0px)' }]);
      for (const el of cover.querySelectorAll('.heading, .foot')) play(el, T, [{ at: 0, opacity: 1 }, { at: 350, opacity: 0 }, { at: T, opacity: 0 }]);
      play(cover, T, [{ at: 0, opacity: 1 }, { at: 600, opacity: 1 }, { at: 950, opacity: 0 }, { at: T, opacity: 0 }]);
      play(lobby, T, [{ at: 0, transform: g.atPoster }, { at: 850, transform: g.atPoster, easing: SMOOTH }, { at: T, transform: STAY }]);
    },
  };
};
