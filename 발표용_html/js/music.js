// 엔딩크레딧의 음악과 시작의 영사기 소리. play(true)면 처음부터 틀고, play(false)면 fade(ms)에 걸쳐 줄인다
globalThis.createMusic = (src, volume, fade = 3000) => {
  const audio = new Audio(src);
  audio.preload = 'auto';
  let on = false, fading;
  return {
    audio,
    play(wanted) {
      if (wanted === on) return;
      on = wanted;
      clearInterval(fading);
      if (on) {
        audio.volume = volume;
        audio.currentTime = 0;
        audio.play().catch(() => {});  // 파일이 없거나 브라우저가 막으면 소리 없이 간다
        return;
      }
      const from = performance.now();
      fading = setInterval(() => {
        audio.volume = volume * Math.max(0, 1 - (performance.now() - from) / fade);
        if (audio.volume) return;
        clearInterval(fading);
        audio.pause();
      }, 50);
    },
  };
};
