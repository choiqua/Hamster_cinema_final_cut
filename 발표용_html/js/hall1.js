// 1관의 되풀이되는 그림(유전자, 라벨, 칸, 막대)을 한 번 채운다. 박자마다의 모습은 hall1.css가 맡는다
(() => {
  const $ = s => document.querySelector(s);

  // ---- 1-1 모델: 환자 A의 변이 두 개 → 라벨 26개 ----
  const GENES = [['WT', 'EGFR'], ['E285K', 'TP53'], ['WT', 'PTEN'], ['WT', 'PIK3CA'], ['E1829Q', 'SPTA1'], ['WT', 'APC'], ['WT', 'VHL'], ['WT', 'RB1']];
  const COL = 200, hits = GENES.flatMap(([change], i) => change === 'WT' ? [] : [i * COL + COL / 2]);
  $('.genes').innerHTML = GENES.map(([change, gene]) => `<div class="gene ${change === 'WT' ? '' : 'hit'}"><code>${change}</code><b>${gene}</b></div>`).join('');

  const y = (x, side) => 65 + side * 52 * Math.sin(Math.PI * x / COL);
  const strand = side => Array.from({ length: 321 }, (_, i) => `${i * 5},${y(i * 5, side).toFixed(1)}`).join(' ');
  const rungs = Array.from({ length: 64 }, (_, i) => i * 25 + 12.5).filter(x => Math.abs(y(x, 1) - 65) > 15 && !hits.some(h => Math.abs(h - x) < 30));
  $('.helix').innerHTML = `
    <path class="rungs" d="${rungs.map(x => `M${x} ${y(x, 1).toFixed(1)}V${y(x, -1).toFixed(1)}`).join('')}"/>
    <polyline class="s1" points="${strand(1)}"/><polyline class="s2" points="${strand(-1)}"/>
    ${hits.map(x => `<rect class="spot" x="${x - 9}" y="13" width="18" height="104"/>`).join('')}`;

  const labels = DATA.sensitivity.map(s => s.label), at = i => (i + .5) * 1600 / labels.length;
  $('.fan').innerHTML = hits.map(h => labels.map((_, i) => `<path d="M${h} 0C${h} 90 ${at(i)} 60 ${at(i)} 152"/>`).join('')).join('')
    + labels.map((_, i) => `<circle cx="${at(i)}" cy="152" r="7"/>`).join('');
  $('.labels').innerHTML = labels.map((l, i) => `<b style="left:${at(i)}px;--i:${i}">${l}</b>`).join('');

  // ---- 1-2 인허가: 57 x 30에서 하나를 뺀 1,709칸. 13열 뒤와 44열 뒤에 한 칸 너비의 통로 둘. 밝은 414칸은 영상의학이 아닌 분야 ----
  // 칸은 배경 무늬로 그리고 켜지는 9칸만 요소로 둔다. 9칸의 자리는 설명용
  const LIT = [[4, 24], [11, 27], [17, 23], [24, 26], [30, 28], [36, 24], [42, 26], [48, 28], [53, 24]];
  $('.devices').innerHTML = LIT.map(([c, r], i) => `<i style="left:${(c + (c >= 13) + (c >= 44)) * 28}px;top:${r * 28}px;--i:${i}"></i>`).join('');
  $('.line-names').innerHTML = [...'ABCDEF'].map((l, i) => `<b style="--i:${i}">${l}</b>`).join('');

  // ---- 1-4 특이도 ----
  const CASES = [
    ['BRCA', '유방암', '여성 겨드랑이<br>림프절 전이 선암'], ['OV', '난소암', '복막 전이<br>선암'], ['PRAD', '전립선암', '남성의 뼈를<br>만드는 뼈 전이'],
    ['TGCT', '생식세포종양', '혈액 표지자<br>AFP, hCG 상승'], ['HNSC', '두경부암', '목 림프절 전이<br>편평세포암'],
  ];
  $('.bars').innerHTML = CASES.map(([label, name, sign], i) => {
    const rate = DATA.specificity[label];
    return `<div class="bar5" style="--i:${i}"><div class="track"><i class="fill" style="height:${rate}%"></i><p class="rate">${rate.toFixed(1)}%</p></div><p class="name">${name}</p><p class="clue">${sign}</p></div>`;
  }).join('');

  // ---- 1-7 방안 2, 1-8 방안 3 ----
  $('.report1 .rows').innerHTML = DATA.patients.A.candidates.map((c, i) => `<p style="--i:${i}"><i>${i + 1}</i><b>${c.name}</b><code>${c.label}</code><span>${c.score.toFixed(3)}</span></p>`).join('');
  $('.hundred').innerHTML = Array.from({ length: 100 }, (_, i) => `<i class="${i < 80 ? '' : 'off'}"></i>`).join('');
})();
