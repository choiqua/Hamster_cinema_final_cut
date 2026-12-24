// 이동 규칙. 화면은 모른다.
globalThis.createFlow = function createFlow(scenes) {
  let s = 0, b = 0;
  const flow = {
    get scene() { return scenes[s]; },
    get beat() { return b; },
    get label() { return scenes[s].beats[b]; },
    /** 다음 박자의 안내. 끝이면 null */
    get upcoming() { return scenes[s].beats[b + 1] ?? scenes[s + 1]?.beats[0] ?? null; },
    /** 다음 교대(로비)까지 지금 장면을 빼고 남은 장면 수. 뒤에 교대가 없으면 null */
    get scenesToHandover() {
      const i = scenes.findIndex((x, k) => k > s && x.place === 'lobby');
      return i < 0 ? null : i - s - 1;
    },
    // 아래 셋은 움직였으면 true
    next() {
      if (b + 1 < scenes[s].beats.length) b++;
      else if (s + 1 < scenes.length) { s++; b = 0; }
      else return false;
      return true;
    },
    prev() {
      if (b > 0) b--;
      else if (s > 0) b = scenes[--s].beats.length - 1;
      else return false;
      return true;
    },
    go(id, beat = 0) {
      const i = scenes.findIndex(x => x.id === id);
      if (i < 0) return false;
      s = i;
      b = Math.min(Math.max(Math.trunc(beat) || 0, 0), scenes[i].beats.length - 1);
      return true;
    },
  };
  return flow;
};
