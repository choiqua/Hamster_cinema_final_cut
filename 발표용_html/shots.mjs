// 화면을 찍는다. node shots.mjs [폴더] [장면 앞글자]
//   node shots.mjs                 모든 장면과 박자를 shots/에
//   node shots.mjs shots 2-        2관만
//   node shots.mjs shots 2- play   2관의 박자마다 움직이는 도중을 시각마다
//   node shots.mjs shots move      관에 드나드는 움직임을 시각마다
// 한눈에 보는 그림은 sheet.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, until, url } from './tests/edge.mjs';
import './js/scenes.js';

const [folder = 'shots', filter = '', play] = process.argv.slice(2), out = resolve(folder);
mkdirSync(out, { recursive: true });
const edge = await launch(), { main } = edge, taken = [];
const save = async name => { writeFileSync(join(out, `${name}.png`), await main.shot()); taken.push(name); };

if (filter === 'move') {
  const REELS = { 1: [350, 800, 2500, 5500, 8500, 10300, 10600, 10900, 11200], 2: [350, 800, 3000, 6500, 8400, 8900, 9300, 9600, 9800, 10500, 11300], 3: [350, 800, 7500, 20000, 25000, 33000, 34600, 34900, 35300] }, LEAVE = [150, 350, 550, 720, 850, 1100];
  const moves = [['start.2', 'pullback', [300, 700, 1000, 1400, 1900, 2200]]];
  for (const hall of [1, 2, 3]) {
    const last = SCENES.filter(s => s.id.startsWith(`${hall}-`)).at(-1);
    moves.push([`lobby-${hall}.1`, `enter${hall}`, REELS[hall]], [`${last.id}.${last.beats.length}`, `leave${hall}`, LEAVE]);
  }
  for (const [from, name, times] of moves) {
    await main.open(url(`index.html#${from}`));
    await main.eval(`document.getAnimations().forEach(a => a.finish())`);
    await until(() => main.eval(`[...document.querySelectorAll('.reel')].every(v => v.readyState >= 3)`), '입장 영상 읽기');
    await main.key('ArrowRight');
    await main.eval(`document.getAnimations().forEach(a => a.pause())`);
    for (const t of times) {
      await main.eval(`document.getAnimations().forEach(a => a.currentTime = ${t})`);
      // 영상은 0.7초 뒤에 시작한다 (camera.js의 START)
      const hall = /^enter(.)/.exec(name)?.[1];
      if (REELS[hall]) await main.eval(`new Promise(done => { const v = document.querySelector('.reel[data-hall="${hall}"]'); v.onseeked = done; v.currentTime = Math.min(v.duration - .05, ${Math.max(.01, t / 1000 - .7)}); })`);
      await save(`${name}_${String(t).padStart(4, '0')}`);
    }
  }
} else if (play) {
  const all = SCENES.flatMap(s => s.beats.map((_, b) => `${s.id}.${b + 1}`));
  for (const at of all.filter(a => a.startsWith(filter))) {
    await main.open(url(`index.html#${all[all.indexOf(at) - 1]}`));
    await main.key('ArrowRight');
    await main.eval(`document.getAnimations().forEach(a => a.pause())`);
    for (const t of [250, 700, 1200, 1800, 2400]) {
      await main.eval(`document.getAnimations().forEach(a => a.currentTime = ${t})`);
      await save(`${at}_${String(t).padStart(4, '0')}`);
    }
  }
} else {
  let n = 0;
  for (const s of SCENES) for (let b = 1; b <= s.beats.length; b++) {
    n++;
    if (!s.id.startsWith(filter)) continue;
    await main.open(url(`index.html?still#${s.id}.${b}`));
    await save(`${String(n).padStart(2, '0')}_${s.id}.${b}`);
  }
}

// 한눈에 보는 그림
const rows = Math.ceil(taken.length / 5);
const sheet = join(out, 'sheet.html');
writeFileSync(sheet, `<meta charset="utf-8"><body style="margin:0;background:#444;color:#fff;font:16px sans-serif;display:grid;grid-template-columns:repeat(5,1fr);gap:6px">${
  taken.map(t => `<div><img src="${t}.png" style="width:100%;display:block">${t}</div>`).join('')}`);
await main.size(1920, rows * 245);
await main.open(pathToFileURL(sheet).href);
await save('sheet');
await edge.close();
console.log(`${taken.length - 1}장: ${out}`, edge.errors.length ? edge.errors : '콘솔 오류 없음');
