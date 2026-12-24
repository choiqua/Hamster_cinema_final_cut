// 3관의 점, 칸, 도식을 한 번 채운다. 박자마다의 모습은 hall3.css가 맡는다
(() => {
  const at = id => s => document.querySelector(`[data-scene="${id}"] ${s}`);
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  // 볼 때마다 같은 자리에 놓이는 흩어진 수
  const scatter = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

  // ---- 3-1 적은 단서: 유전자 4,384칸(137 x 32) 위의 변이 점 14개. 팝콘이 날아와 점이 된다 ----
  let $ = at('3-1');
  const SEEDS = [[9, 6], [22, 21], [31, 11], [40, 27], [48, 4], [57, 16], [66, 24], [74, 8], [83, 19], [92, 28], [99, 12], [110, 5], [118, 22], [129, 14]];
  const popcorn = `<svg viewBox="0 0 60 60"><g class="shade"><circle cx="20" cy="40" r="13"/><circle cx="43" cy="37" r="13"/></g>
    <circle cx="21" cy="21" r="15"/><circle cx="42" cy="16" r="10"/><circle cx="46" cy="32" r="9"/><circle cx="30" cy="34" r="13"/><circle cx="14" cy="36" r="8"/>
    <path class="fold" d="M24 30c1-7 8-11 14-8M33 41c6 1 10-3 11-8M12 27c2 4 6 6 10 5"/><path class="skin" d="M23 48c5-4 12-4 16-1-3 6-12 7-16 1z"/></svg>`;
  $('.seeds').innerHTML = SEEDS.map(([c, r], i) => {
    const x = 138 + c * 12 + 6, y = 560 + r * 12 + 6;
    return `<i class="seed" style="left:${x}px;top:${y}px;--dx:${1500 - x + i % 5 * 40}px;--dy:${380 - y + i % 4 * 45}px;--i:${i}">${popcorn}</i>`;
  }).join('');
  $('.unseen').innerHTML = times(100, i => `<i class="${i < 87 ? 'new' : ''}" style="--i:${i}"></i>`);

  // ---- 3-2 네 계층: 원의 넓이가 환자 수에 비례 ----
  $ = at('3-2');
  const TIERS = [12, 360, 1299, 1770], R = 410, radius = n => R * Math.sqrt(n / 1770);
  $('.rings').innerHTML = [3, 2, 1, 0].map(i => {
    const r = radius(TIERS[i]);
    return `<g class="ring r${i}" data-from="${i}"><circle cx="420" cy="420" r="${r.toFixed(2)}"/><text x="420" y="${(i ? 420 - r + 40 : 430).toFixed(0)}">${TIERS[i].toLocaleString('en-US')}</text></g>`;
  }).join('');

  // ---- 3-3 독이 든 성배 ----
  $ = at('3-3');
  // 없는 150개가 전체에 고르게 섞이게 놓는다
  $('.path334').innerHTML = times(334, i => `<i class="${Math.floor((i + 1) * 150 / 334) > Math.floor(i * 150 / 334) ? 'gone' : ''}"></i>`);
  $('.pile').innerHTML = times(13, i => `<i style="--i:${i}"></i>`);

  // ---- 3-4 세 장치 ----
  $ = at('3-4');
  const CORES = [[480, 640], [960, 500], [1440, 720]], rnd = scatter(7), rain = [];
  while (rain.length < 130) {
    const x = 170 + rnd() * 1580, y = 270 + rnd() * 690;
    if (CORES.every(([a, b]) => Math.hypot(a - x, b - y) > 85) && rain.every(([a, b]) => Math.hypot(a - x, b - y) > 40)) rain.push([x, y]);
  }
  $('.rain').innerHTML = rain.map(([x, y]) => `<i style="left:${x.toFixed()}px;top:${y.toFixed()}px;--w:${(rnd() * 1.6).toFixed(2)}s"></i>`).join('');
  $('.d1 svg').innerHTML = times(19, i => `<rect class="${i < 14 ? 'on' : ''}" x="${i * 26}" y="${(290 - 230 * .87 ** i).toFixed()}" width="19" height="${(230 * .87 ** i).toFixed()}"/>`)
    + '<path class="cut" d="M361 90V296"/><text x="490" y="68" text-anchor="end">상위 10~14개만 합산</text>';
  const few = [[50, 90], [150, 75], [105, 180]], many = [];
  const r2 = scatter(11);
  while (many.length < 20) {
    const x = 298 + r2() * 184, y = 58 + r2() * 184;
    if (few.every(([a, b]) => Math.hypot(a + 290 - x, b - y) > 30) && many.every(([a, b]) => Math.hypot(a - x, b - y) > 24)) many.push([x, y]);
  }
  const cores = dx => few.map(([x, y]) => `<circle class="on" cx="${x + dx}" cy="${y}" r="17"/>`).join('');
  $('.d2 svg').innerHTML = `<rect class="room" x="0" y="44" width="210" height="212"/><rect class="room" x="284" y="44" width="212" height="212"/>
    <path class="arrow" d="M224 150H268M258 140 268 150 258 160"/>${cores(0)}${cores(290)}${many.map(([x, y]) => `<circle cx="${x.toFixed()}" cy="${y.toFixed()}" r="9"/>`).join('')}
    <text x="105" y="292">원래</text><text x="390" y="292">배경 추가</text>`;
  const bars = x => `<rect class="on" x="${x}" y="50" width="54" height="196"/><rect x="${x + 64}" y="150" width="54" height="96"/><rect x="${x + 128}" y="190" width="54" height="56"/>`;
  $('.d3 svg').innerHTML = `${bars(0)}${bars(314)}<path class="same" d="M224 138H272M224 158H272"/><text x="91" y="292">넣기 전</text><text x="405" y="292">넣은 뒤</text>`;

  // ---- 3-5 두 언어모델: 토큰 다섯 개가 서로 비교 ----
  $ = at('3-5');
  const X = i => 160 + i * 320, arcs = [];
  for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) arcs.push(`<path d="M${X(a)} 300C${X(a)} ${300 - (b - a) * 95} ${X(b)} ${300 - (b - a) * 95} ${X(b)} 300"/>`);
  $('.attend').innerHTML = `<g class="arcs">${arcs.join('')}</g>` + times(5, i => `<g class="mini" style="--i:${i}">${times(6, k => `<rect class="k${k}" x="${X(i) - 80}" y="${316 + k * 30}" width="160" height="24"/>`)}</g>`);

  // ---- 3-6 최종 모델: 다섯 방식, 모델 18개 ----
  $ = at('3-6');
  const KINDS = [
    ['기본 모델', 'base', ['LR', 'LGBM', 'LGBM', 'Cat', 'MLP', 'TabM']], ['네 계층', 'tiers', ['LR', 'Cat', 'MLP', 'TabM']],
    ['배경 섞기', 'mixed', ['LR', 'LGBM', 'Cat', 'MLP', 'TabM']], ['변이 집합', 'base', ['SetNet']], ['변이 토큰', 'lang', ['언어모델', '언어모델']],
  ];
  let order = 0;
  $('.kinds').innerHTML = KINDS.map(([name, look, models]) => `<div class="kind ${look}"><b>${name}</b>${models.map(m => `<i class="model" style="--i:${order++}">${m}</i>`).join('')}<span class="n">${models.length}</span></div>`).join('');
  $('.gather').innerHTML = KINDS.map((_, i) => `<path d="M0 ${80 + i * 160}C130 ${80 + i * 160} 90 400 214 400"/>`).join('');

  // ---- 3-7 쓰지 않은 아이디어 ----
  $ = at('3-7');
  const weak = [2, 7, 10, 15];
  $('.syn').innerHTML = times(18, i => `<circle class="${weak.includes(i) ? 'on' : 'g'}" cx="${26 + i % 6 * 52}" cy="${30 + Math.floor(i / 6) * 55}" r="16"/>`) + '<path class="slash" d="M4 166 308 6"/>';
  $('.folds').innerHTML = times(30, i => `<i class="${i >= 19 ? 'pass' : ''}" style="--i:${i}"></i>`);
})();
