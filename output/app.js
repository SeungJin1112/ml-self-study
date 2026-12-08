// ---------- 상태 저장 ----------
const STORE_KEY = 'mlmath-final-v1';
let state = {};
try { state = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { state = {}; }
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} updateProgress(); }
function resetAll() {
  if (!confirm('푼 기록을 모두 지울까요?')) return;
  state = {}; save(); renderPast(); renderBank();
}

const CH_NAME = {4:'4장', 5:'5장', 6:'6장', 7:'7.1'};
const LV = {1:'★', 2:'★★', 3:'★★★'};
const NUM = ['①','②','③','④','⑤'];

function renderMath(el) {
  if (typeof renderMathInElement === 'function') {
    renderMathInElement(el, {
      delimiters: [{left:'$$', right:'$$', display:true}, {left:'$', right:'$', display:false}],
      throwOnError: false
    });
  }
}

function updateProgress() {
  const ids = ALL.map(p => p.id);
  const done = ids.filter(id => state[id]);
  const ok = done.filter(id => state[id].ok);
  document.getElementById('pgDone').textContent = done.length;
  document.getElementById('pgTotal').textContent = ids.length;
  document.getElementById('pgRate').textContent = done.length ? Math.round(100 * ok.length / done.length) + '%' : '-';
}

// ---------- 문제 카드 ----------
// onResult(ok) : 모의고사 점수 계산용 콜백
function lessonLink(p) {
  const id = (typeof LESSON !== 'undefined') && LESSON[p.id];
  const sec = id && document.getElementById(id);
  return sec ? `<div style="margin-top:10px"><a href="#${id}">📖 관련 레슨: ${sec.dataset.title}</a></div>` : '';
}
function makeCard(p, opts = {}) {
  const div = document.createElement('div');
  div.className = 'prob';
  const prev = state[p.id];
  const prevTxt = (prev && !opts.hidePrev) ? `<span class="result ${prev.ok ? 'ok' : 'no'}">지난 기록: ${prev.ok ? '정답' : '오답'}</span>` : '';
  div.innerHTML =
    `<div>${opts.num ? `<b>${opts.num}.</b> ` : ''}<span class="tag c${p.ch}">${CH_NAME[p.ch]}</span>` +
    (p.past ? '<span class="tag past">기출</span>' : '') +
    `<span class="tag ${p.type}">${p.type === 'mc' ? '객관식' : '단답형'}</span>` +
    (p.lv && !p.past ? `<span class="tag lv">${LV[p.lv]}</span>` : '') + prevTxt + `</div>` +
    `<div class="q">${p.q}</div>`;

  const exp = document.createElement('div');
  exp.className = 'exp';

  if (p.type === 'mc') {
    const box = document.createElement('div');
    box.className = 'opts';
    const btns = p.opts.map((o, i) => {
      const b = document.createElement('button');
      b.className = 'opt';
      b.innerHTML = `${NUM[i]} ${o}`;
      b.onclick = () => {
        const ok = i === p.ans;
        btns.forEach((x, j) => { x.disabled = true; if (j === p.ans) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        div.classList.add(ok ? 'ok' : 'no');
        exp.innerHTML = `<b>${ok ? '✅ 정답!' : '❌ 오답 — 정답은 ' + NUM[p.ans]}</b><br>${p.exp}${lessonLink(p)}`;
        exp.classList.add('show'); renderMath(exp);
        state[p.id] = {ok, t: Date.now()}; save();
        if (opts.onResult) opts.onResult(ok);
      };
      box.appendChild(b);
      return b;
    });
    div.appendChild(box);
  } else {
    const row = document.createElement('div');
    row.className = 'row';
    const show = document.createElement('button');
    show.className = 'btn primary';
    show.textContent = '종이에 풀었으면 → 풀이 보기';
    row.appendChild(show);
    div.appendChild(row);
    show.onclick = () => {
      show.remove();
      exp.innerHTML = `<b>정답:</b> ${p.ans}<br><br><b>풀이</b><br>${p.exp}${lessonLink(p)}` +
        `<div class="row"><span class="small">내 답이 맞았나요?</span></div>`;
      const r2 = exp.querySelector('.row');
      const yes = document.createElement('button'); yes.className = 'btn g'; yes.textContent = '맞았어요';
      const no = document.createElement('button'); no.className = 'btn r'; no.textContent = '틀렸어요 / 부분점수';
      const mark = ok => {
        yes.disabled = no.disabled = true;
        div.classList.remove('ok', 'no'); div.classList.add(ok ? 'ok' : 'no');
        state[p.id] = {ok, t: Date.now()}; save();
        if (opts.onResult) opts.onResult(ok);
      };
      yes.onclick = () => mark(true); no.onclick = () => mark(false);
      r2.append(yes, no);
      exp.classList.add('show'); renderMath(exp);
    };
  }
  div.appendChild(exp);
  renderMath(div);
  return div;
}

// ---------- 기출 ----------
function renderPast() {
  const el = document.getElementById('pastList');
  el.innerHTML = '';
  PAST.forEach(p => el.appendChild(makeCard(p)));
}

// ---------- 문제은행 ----------
const filt = {ch: 'all', ty: 'all', wrong: false, undone: false, easy: false, order: null};
function renderBank() {
  let list = BANK.filter(p =>
    (filt.ch === 'all' || String(p.ch) === filt.ch) &&
    (filt.ty === 'all' || p.type === filt.ty) &&
    (!filt.wrong || (state[p.id] && !state[p.id].ok)) &&
    (!filt.undone || !state[p.id]) &&
    (!filt.easy || p.lv === 1));
  if (filt.order) list = list.slice().sort((a, b) => filt.order[a.id] - filt.order[b.id]);
  const el = document.getElementById('bankList');
  el.innerHTML = '';
  list.forEach((p, i) => el.appendChild(makeCard(p, {num: i + 1})));
  document.getElementById('bankCount').textContent = `${list.length}문제`;
  if (!list.length) el.innerHTML = '<p class="small">조건에 맞는 문제가 없어요.</p>';
}
function setupFilters() {
  const group = (id, key) => {
    document.querySelectorAll(`#${id} .btn[data-v]`).forEach(b => b.onclick = () => {
      document.querySelectorAll(`#${id} .btn[data-v]`).forEach(x => x.classList.remove('on'));
      b.classList.add('on'); filt[key] = b.dataset.v; renderBank();
    });
  };
  group('fCh', 'ch'); group('fTy', 'ty');
  const tog = (id, key) => {
    const b = document.getElementById(id);
    b.onclick = () => { filt[key] = !filt[key]; b.classList.toggle('on', filt[key]); renderBank(); };
  };
  tog('fWrong', 'wrong'); tog('fUndone', 'undone'); tog('fEasy', 'easy');
  document.getElementById('fShuffle').onclick = () => {
    filt.order = {}; BANK.forEach(p => filt.order[p.id] = Math.random()); renderBank();
  };
}

// ---------- 모의고사 ----------
function pick(arr, n) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}
function makeMock() {
  const by = (ch, ty) => BANK.filter(p => p.ch === ch && p.type === ty);
  const mc = [].concat(pick(by(4, 'mc'), 2), pick(by(5, 'mc'), 2), pick(by(6, 'mc'), 3), pick(by(7, 'mc'), 1));
  const sa = [].concat(pick(by(4, 'sa'), 1), pick(by(5, 'sa'), 1), pick(by(6, 'sa'), 2), pick(by(7, 'sa'), 1));
  const el = document.getElementById('mockList');
  el.innerHTML = '';
  let score = 0, answered = 0;
  const total = mc.length + sa.length;
  const scoreEl = document.getElementById('mockScore');
  const upd = () => {
    scoreEl.innerHTML = answered < total
      ? `진행 ${answered} / ${total} · 현재 점수 <b>${score}</b>점`
      : `<b>최종 점수: ${score} / 100</b> ${score >= 80 ? '🎉 훌륭해요!' : score >= 60 ? '👍 조금만 더!' : '📚 틀린 문제의 강의 부분을 다시 보세요'}`;
  };
  const h1 = document.createElement('h4'); h1.textContent = 'Ⅰ. 객관식 — 각 5점'; el.appendChild(h1);
  mc.forEach((p, i) => el.appendChild(makeCard(p, {num: i + 1, hidePrev: true, onResult: ok => { answered++; if (ok) score += 5; upd(); }})));
  const h2 = document.createElement('h4'); h2.textContent = 'Ⅱ. 단답형 — 각 12점 (풀이 과정을 종이에 쓰고 채점)'; el.appendChild(h2);
  sa.forEach((p, i) => el.appendChild(makeCard(p, {num: i + 9, hidePrev: true, onResult: ok => { answered++; if (ok) score += 12; upd(); }})));
  upd();
}

// ---------- 강의 속 이해 확인 ----------
function setupChecks() {
  document.querySelectorAll('.chk').forEach(c => {
    const ans = +c.dataset.a;
    const btns = [...c.querySelectorAll('.opt')];
    const exp = c.querySelector('.exp');
    btns.forEach((b, i) => b.onclick = () => {
      btns.forEach((x, j) => { x.disabled = true; if (j === ans) x.classList.add('right'); });
      if (i !== ans) b.classList.add('wrong');
      exp.innerHTML = `<b>${i === ans ? '✅ 정답!' : '❌ 아쉬워요'}</b> ` + exp.innerHTML;
      exp.classList.add('show');
      renderMath(exp);
    });
  });
}

// ---------- 위젯: 베이즈 ----------
function setupBayes() {
  const P = document.getElementById('bP'), S = document.getElementById('bS'), F = document.getElementById('bF');
  const out = document.getElementById('bOut');
  const f = () => {
    const p = +P.value, s = +S.value, fp = +F.value;
    document.getElementById('bPv').textContent = (p * 100).toFixed(0) + '%';
    document.getElementById('bSv').textContent = (s * 100).toFixed(0) + '%';
    document.getElementById('bFv').textContent = (fp * 100).toFixed(0) + '%';
    const A = 1000 * p, notA = 1000 - A, tp = A * s, fpN = notA * fp;
    const post = tp / (tp + fpN);
    out.innerHTML = `1000명 중 A(원인)인 사람 <b>${A.toFixed(1)}</b>명 → 그중 B(양성) <b>${tp.toFixed(1)}</b>명<br>` +
      `A가 아닌 사람 <b>${notA.toFixed(1)}</b>명 → 그중 B(오탐) <b>${fpN.toFixed(1)}</b>명<br>` +
      `B인 사람 중 진짜 A의 비율 = ${tp.toFixed(1)} / (${tp.toFixed(1)} + ${fpN.toFixed(1)}) = <b style="font-size:18px">${(post * 100).toFixed(1)}%</b>`;
  };
  [P, S, F].forEach(x => x.oninput = f); f();
}

// ---------- 위젯: 베타 ----------
function setupBeta() {
  const ids = ['ba', 'bb', 'bh', 'bt'];
  const el = Object.fromEntries(ids.map(i => [i, document.getElementById(i)]));
  const cv = document.getElementById('betaC'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, pad = 28;
  const dens = (a, b) => {
    const xs = [], ys = []; let sum = 0;
    for (let i = 1; i < 400; i++) { const x = i / 400; const y = Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x)); xs.push(x); ys.push(y); sum += y / 400; }
    return {xs, ys: ys.map(y => y / sum)};
  };
  const draw = () => {
    const a = +el.ba.value, b = +el.bb.value, h = +el.bh.value, t = +el.bt.value;
    ids.forEach(i => document.getElementById(i + 'v').textContent = el[i].value);
    const pr = dens(a, b), po = dens(a + h, b + t);
    const ymax = Math.max(...pr.ys, ...po.ys) * 1.1;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#ccc'; ctx.beginPath(); ctx.moveTo(pad, H - pad); ctx.lineTo(W - 8, H - pad); ctx.stroke();
    ctx.fillStyle = '#888'; ctx.font = '12px sans-serif';
    [0, 0.25, 0.5, 0.75, 1].forEach(v => ctx.fillText(v, pad + v * (W - pad - 8) - 6, H - 10));
    const line = (d, col, dash) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash(dash); ctx.beginPath();
      d.xs.forEach((x, i) => { const X = pad + x * (W - pad - 8), Y = H - pad - d.ys[i] / ymax * (H - pad - 10); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
      ctx.stroke(); ctx.setLineDash([]);
    };
    line(pr, '#999', [6, 5]); line(po, '#2f5bd3', []);
    const A = a + h, B = b + t, mean = A / (A + B);
    const mx = pad + mean * (W - pad - 8);
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mx, 10); ctx.lineTo(mx, H - pad); ctx.stroke();
    ctx.fillStyle = '#999'; ctx.fillText('--- 사전', W - 120, 20); ctx.fillStyle = '#2f5bd3'; ctx.fillText('— 사후', W - 60, 20);
    const map = (A > 1 && B > 1) ? ((A - 1) / (A + B - 2)).toFixed(3) : '-';
    const n = h + t;
    document.getElementById('betaOut').innerHTML =
      `사전 Beta(${a}, ${b}) + 앞 ${h}, 뒤 ${t}<br>→ 사후 <b>Beta(${a}+${h}, ${b}+${t}) = Beta(${A}, ${B})</b><br>` +
      `사후평균 = ${A}/${A + B} = <b>${mean.toFixed(3)}</b> (빨간 선)<br>MAP = ${map}, MLE = ${n ? (h / n).toFixed(3) : '-'}`;
  };
  ids.forEach(i => el[i].oninput = draw); draw(); window._betaDraw = draw;
}

// ---------- 위젯: 경사하강 ----------
function setupGD() {
  const G = document.getElementById('gG'), A = document.getElementById('gA'), N = document.getElementById('gN');
  const cv = document.getElementById('gdC'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const U = 3, V = 2; // 표시 범위 u∈[-3,3], v∈[-2,2]
  const toX = u => (u + U) / (2 * U) * W, toY = v => H - (v + V) / (2 * V) * H;
  const draw = () => {
    const g = +G.value, al = +A.value, n = +N.value;
    document.getElementById('gGv').textContent = g.toFixed(2);
    document.getElementById('gAv').textContent = al.toFixed(2);
    document.getElementById('gNv').textContent = n;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, toY(0)); ctx.lineTo(W, toY(0)); ctx.moveTo(toX(0), 0); ctx.lineTo(toX(0), H); ctx.stroke();
    [0.25, 1, 2, 4, 6, 9].forEach(c => {
      ctx.strokeStyle = '#d9e2f7'; ctx.beginPath();
      for (let k = 0; k <= 100; k++) { const th = k / 100 * 2 * Math.PI; const X = toX(Math.sqrt(c) * Math.cos(th)), Y = toY(Math.sqrt(c / 2) * Math.sin(th)); k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
      ctx.stroke();
    });
    let x = [2, 1], d = [0, 0];
    const pts = [x.slice()];
    const f = p => p[0] * p[0] + 2 * p[1] * p[1];
    let rows = `i=0: (${x[0].toFixed(3)}, ${x[1].toFixed(3)})  f=${f(x).toFixed(4)}<br>`;
    for (let i = 1; i <= n; i++) {
      const gr = [2 * x[0], 4 * x[1]];
      d = [al * d[0] - g * gr[0], al * d[1] - g * gr[1]];
      x = [x[0] + d[0], x[1] + d[1]];
      pts.push(x.slice());
      const fv = f(x);
      rows += `i=${i}: (${x[0].toFixed(3)}, ${x[1].toFixed(3)})  f=${isFinite(fv) && fv < 1e6 ? fv.toFixed(4) : '발산!'}<br>`;
      if (!isFinite(fv) || fv > 1e6) break;
    }
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2; ctx.beginPath();
    pts.forEach((p, i) => { const X = toX(p[0]), Y = toY(p[1]); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
    ctx.stroke();
    pts.forEach((p, i) => { ctx.fillStyle = i ? '#c0392b' : '#1d1d1f'; ctx.beginPath(); ctx.arc(toX(p[0]), toY(p[1]), i ? 3.5 : 5, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#1f8a4c'; ctx.beginPath(); ctx.arc(toX(0), toY(0), 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#666'; ctx.font = '12px sans-serif'; ctx.fillText('● 시작 (2,1)   ● 최솟값 (0,0)', 8, 16);
    document.getElementById('gdOut').innerHTML = rows;
  };
  [G, A, N].forEach(x => x.oninput = draw); draw(); window._gdDraw = draw;
}

// ---------- 한 장씩 넘기기 ----------
let pages = [], cur = 0;
function setupPager() {
  pages = [...document.querySelectorAll('section.page')];
  const nav = document.getElementById('navList');
  let lastGroup = '';
  pages.forEach((p, i) => {
    if (p.dataset.group !== lastGroup) {
      lastGroup = p.dataset.group;
      const g = document.createElement('div'); g.className = 'grp'; g.textContent = lastGroup; nav.appendChild(g);
    }
    const a = document.createElement('a');
    a.href = '#' + p.id; a.textContent = p.dataset.title; a.dataset.i = i;
    nav.appendChild(a);
  });
  document.getElementById('prevBtn').onclick = () => go(cur - 1);
  document.getElementById('nextBtn').onclick = () => go(cur + 1);
  window.addEventListener('hashchange', fromHash);
  fromHash();
}
function fromHash() {
  const id = location.hash.slice(1);
  const i = pages.findIndex(p => p.id === id);
  show(i >= 0 ? i : (+localStorage.getItem(STORE_KEY + '-page') || 0));
}
function go(i) {
  if (i < 0 || i >= pages.length) return;
  location.hash = pages[i].id; // hashchange 가 show 호출
}
function show(i) {
  cur = Math.max(0, Math.min(i, pages.length - 1));
  pages.forEach((p, j) => p.classList.toggle('show', j === cur));
  document.querySelectorAll('#navList a').forEach(a => a.classList.toggle('cur', +a.dataset.i === cur));
  document.getElementById('prevBtn').disabled = cur === 0;
  const nb = document.getElementById('nextBtn');
  nb.disabled = cur === pages.length - 1;
  nb.textContent = cur < pages.length - 1 ? `다음: ${pages[cur + 1].dataset.title} ▶` : '마지막 장';
  document.getElementById('pageNum').textContent = `${cur + 1} / ${pages.length}`;
  try { localStorage.setItem(STORE_KEY + '-page', cur); } catch (e) {}
  window.scrollTo(0, 0);
  const curLink = document.querySelector('#navList a.cur');
  if (curLink) curLink.scrollIntoView({block: 'nearest'});
  if (pages[cur].id === 'c6-conj' && window._betaDraw) window._betaDraw();
  if (pages[cur].id === 'c7-gd' && window._gdDraw) window._gdDraw();
}

// ---------- 시작 ----------
document.addEventListener('DOMContentLoaded', () => {
  setupPager();
  renderMath(document.querySelector('main'));
  setupChecks();
  renderPast();
  setupFilters();
  renderBank();
  makeMock();
  setupBayes(); setupBeta(); setupGD();
  updateProgress();
});
