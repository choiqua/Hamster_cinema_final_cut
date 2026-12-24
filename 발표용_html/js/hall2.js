// 2관의 보고서와 보류율. 장면이 그려질 때마다 stage.js가 HOOKS[장면](section, 박자)를 부른다
globalThis.HOOKS ??= {};
(() => {
  const $$ = s => document.querySelectorAll(s);

  // ---- 환자 보고서 ----
  // step: blank(빈 종이) → list(후보나 보류) → hush(라벨 칸만 남음) → open(라벨 공개)
  const VERDICTS = { A: '후보 2위', B: '후보에 없음', C: '보류된 후보 2위' };
  const ASIDES = {
    A: ['1위만 보면<br>놓치는 유방암', '후보 3개 안에는 있음'],
    B: ['기준값을 넘어도<br>틀릴 수 있음', '전문의 확인 필요'],
    C: ['보류하면 맞는 후보도<br>함께 가려짐', '가려진 후보 2위가 육종'],
  };
  const FULL = 0.3;  // 막대가 끝까지 찼을 때의 점수
  const width = score => `${score / FULL * 100}%`;

  for (const paper of $$('.paper')) {
    const key = paper.dataset.patient, p = DATA.patients[key];
    const answer = p.candidates?.findIndex(c => c.label === p.record.label);
    const body = p.candidates
      ? p.candidates.map((c, i) => `<div class="row ${i === answer ? 'hit' : answer < 0 ? 'wrong' : ''}" style="--i:${i}">
          <b>${i + 1}</b><strong>${c.name}</strong><code>${c.label}</code><span>${c.score.toFixed(3)}</span>
          <i class="bar"><i style="width:${width(c.score)}"></i></i></div>`).join('')
      : `<div class="hold"><p>1위 점수</p><strong>${p.top.toFixed(3)}</strong>
          <i class="bar"><i style="width:${width(p.top)}"></i><u style="left:${width(DATA.threshold)}"></u></i>
          <p class="line" style="left:${width(DATA.threshold)}">기준값 ${DATA.threshold}</p>
          <p class="result"><em>보류</em>후보 제시 안 함, 기존 진단 절차 유지</p></div>`;
    paper.innerHTML = `
      <div class="sheet"><p class="title">감별 후보 보고서</p><h2>환자 ${key}</h2>
        ${p.genes ? `<p class="genes">변이가 기록된 유전자 ${p.genes}개</p>` : ''}${body}<i class="veil"></i></div>
      <button class="stub" tabindex="-1"><small>대회 기록 라벨</small><strong class="record"></strong><em class="verdict"></em><i class="flap"></i></button>`;
  }

  /** 라벨과 그 설명은 공개할 때만 써넣는다. 가려 두기만 하면 새어 나갈 수 있다 */
  function setPaper(paper, step) {
    const key = paper.dataset.patient, { record } = DATA.patients[key], open = step === 'open';
    paper.dataset.step = step;
    paper.querySelector('.record').innerHTML = open ? `<code>${record.label}</code>${record.name}` : '';
    paper.querySelector('.verdict').textContent = open ? VERDICTS[key] : '';
  }
  const report = steps => (el, beat) => {
    const ghost = el.querySelector('.ghost'), paper = el.querySelector('.paper:not(.ghost)');
    if (ghost) setPaper(ghost, 'open');
    setPaper(paper, steps[beat]);
    el.dataset.step = steps[beat];
    const [headline, detail] = ASIDES[paper.dataset.patient];
    el.querySelector('.aside').innerHTML = steps[beat] === 'open' ? `<p>${headline}</p><p class="sub">${detail}</p>` : '';
    paper.querySelector('.stub').dataset.go = steps.length - 1;
  };
  HOOKS['2-3'] = report(['blank', 'list', 'hush', 'open']);
  HOOKS['2-4'] = HOOKS['2-5'] = report(['list', 'open']);

  // ---- 보류율 100칸 ----
  // 칸은 1위 점수 순서. 맨 아래가 가장 낮고, 보류율이 오르면 아래부터 보류된다.
  // 10칸마다 틀린 칸이 몇 개인지는 보류율이 오를 때 줄어드는 틀린 칸의 수로 정해진다. 그 안의 자리는 설명용
  const scene = document.querySelector('[data-scene="2-6"]'), grid = scene.querySelector('.cells');
  const misses = DATA.holds.map(h => h.cells.miss);
  const kinds = [];
  DATA.holds.forEach((h, i) => {
    const size = i < DATA.holds.length - 1 ? DATA.holds[i + 1].target - h.target : 100 - h.target;
    const wrong = misses[i] - (misses[i + 1] ?? 0);
    for (let k = 0; k < size; k++) kinds.push(Math.floor((k + 1) * wrong / size) > Math.floor(k * wrong / size) ? 'miss' : 'hit');
  });
  const cells = kinds.map((kind, rank) => {
    const cell = document.createElement('i');
    cell.className = `cell ${kind}`;
    cell.style.cssText = `grid-row:${10 - Math.floor(rank / 10)};grid-column:${(rank * 7 + Math.floor(rank / 10) * 3) % 10 + 1};--r:${rank}`;
    grid.append(cell);
    return cell;
  });

  const rates = scene.querySelector('.rates');
  for (const h of DATA.holds) {
    const b = document.createElement('button');
    b.tabIndex = -1;
    b.textContent = `${h.target}%`;
    b.onclick = () => setHold(h);
    rates.append(b);
  }
  function setHold(h) {
    const cases = n => `${n.toLocaleString('en-US')}건`, put = (name, text) => { scene.querySelector(name).textContent = text; };
    cells.forEach((c, rank) => c.classList.toggle('held', rank < h.cells.held));
    [...rates.children].forEach((b, i) => b.classList.toggle('on', DATA.holds[i] === h));
    put('.accuracy', `${h.accuracy.toFixed(1)}%`);
    put('.heldHit', cases(h.heldHit));
    put('.heldMiss', cases(h.heldMiss));
    put('.wrong', cases(h.miss));
    put('.threshold', h.threshold ?? '없음');
  }
  HOOKS['2-6'] = (el, beat) => setHold(DATA.holds.find(h => h.target === beat * 20));
})();
