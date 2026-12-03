/* =========================================================
   우주과학 · main.js
   ========================================================= */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 별 배경 (canvas) ---------- */
(() => {
  const cvs = document.getElementById('starfield');
  if (!cvs) return;
  const ctx = cvs.getContext('2d');
  let stars = [], w, h, dpr;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = cvs.width = innerWidth * dpr;
    h = cvs.height = innerHeight * dpr;
    const count = Math.round((innerWidth * innerHeight) / 5000);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: (Math.random() * 1.2 + 0.2) * dpr,
      a: Math.random() * 0.7 + 0.2,
      s: Math.random() * 0.02 + 0.004,
      p: Math.random() * Math.PI * 2,
      gold: Math.random() < 0.06
    }));
  }

  function draw(t = 0) {
    ctx.clearRect(0, 0, w, h);
    for (const st of stars) {
      const alpha = reduceMotion ? st.a : st.a * (0.6 + 0.4 * Math.sin(st.p + t * st.s * 0.06));
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fillStyle = st.gold ? `rgba(255,207,110,${alpha})` : `rgba(210,225,255,${alpha})`;
      ctx.fill();
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  }

  resize();
  draw();
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); if (reduceMotion) draw(); }, 150); });
})();

/* ---------- 모바일 메뉴 ---------- */
const toggle = document.querySelector('.nav-toggle');
const nav = document.getElementById('site-nav');
toggle.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') === 'true';
  toggle.setAttribute('aria-expanded', String(!open));
  toggle.setAttribute('aria-label', open ? '메뉴 열기' : '메뉴 닫기');
  nav.classList.toggle('is-open', !open);
});
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  toggle.setAttribute('aria-expanded', 'false');
  nav.classList.remove('is-open');
}));

/* ---------- 스크롤 등장 ---------- */
const io = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

/* ---------- 숫자 카운트업 ---------- */
const countIO = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, target = Number(el.dataset.target);
    countIO.unobserve(el);
    if (reduceMotion) { el.textContent = target.toLocaleString('ko-KR'); return; }
    const dur = 1600, start = performance.now();
    const tick = now => {
      const p = Math.min((now - start) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString('ko-KR');
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}, { threshold: 0.5 });
document.querySelectorAll('.count').forEach(el => countIO.observe(el));


/* =========================================================
   SFX · 효과음 + 시각 효과 (Web Audio API로 합성, 음원 파일 없음)
   - 행성 카드 클릭: "슝—" 워프음 + 행성별 음높이 차임 + 빛 파동
     (태양에 가까운 행성일수록 높은 음, 먼 행성일수록 낮은 음)
   - 퀴즈 정답/오답 효과음
   - 헤더 🔊 버튼으로 켜기/끄기 (설정 기억)
   ========================================================= */
const SFX = (() => {
  let ctx = null, on = true;
  try { on = localStorage.getItem('sfx') !== 'off'; } catch (e) {}
  const ac = () => (ctx = ctx || new (window.AudioContext || window.webkitAudioContext)());

  // 행성별 기본 음 (Hz) · 수성이 가장 높음
  const NOTE = { mercury: 880, venus: 784, earth: 659, mars: 587, jupiter: 440, saturn: 392, uranus: 330, neptune: 294 };

  function tone(freq, t0, dur, type = 'sine', vol = .18) {
    const a = ac(), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + .015);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + .05);
  }
  function whoosh(t0, dur = .55) {
    const a = ac(), n = a.createBufferSource(), buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const f = a.createBiquadFilter(), g = a.createGain();
    f.type = 'bandpass'; f.Q.value = 6;
    f.frequency.setValueAtTime(300, t0); f.frequency.exponentialRampToValueAtTime(3200, t0 + dur * .8);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.22, t0 + dur * .5); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    n.buffer = buf; n.connect(f).connect(g).connect(a.destination); n.start(t0);
  }

  return {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('sfx', on ? 'on' : 'off'); } catch (e) {} return on; },
    planet(key) {
      if (!on) return;
      const a = ac(); if (a.state === 'suspended') a.resume();
      const t = a.currentTime, f = NOTE[key] || 523;
      whoosh(t);
      // 5도·옥타브 위로 올라가는 반짝 차임
      [1, 1.5, 2].forEach((m, i) => tone(f * m, t + .28 + i * .09, .9, 'sine', .14));
      tone(f / 2, t + .28, 1.2, 'triangle', .08);
    },
    correct() { if (!on) return; const t = ac().currentTime; tone(660, t, .25, 'sine', .15); tone(990, t + .1, .45, 'sine', .15); },
    wrong()   { if (!on) return; const t = ac().currentTime; tone(220, t, .3, 'triangle', .14); tone(185, t + .12, .4, 'triangle', .12); }
  };
})();

/* 빛 파동: 클릭한 위치에서 행성 색으로 퍼짐 */
function planetBurst(x, y, color) {
  if (reduceMotion) return;
  const el = document.createElement('span');
  el.className = 'sfx-burst';
  el.style.cssText = `left:${x}px;top:${y}px;--c:${color}`;
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('i');
    s.style.setProperty('--a', (i * 36) + 'deg');
    el.appendChild(s);
  }
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

/* 헤더 효과음 버튼 */
(() => {
  const ul = document.querySelector('.site-nav ul');
  if (!ul || !document.querySelector('.planet-card.is-quiz')) return;
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'sfx-toggle';
  const paint = () => { b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/>' + (SFX.on ? '<path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>' : '<path d="m16 9 5 6"/><path d="m21 9-5 6"/>') + '</svg>'; b.setAttribute('aria-label', SFX.on ? '효과음 끄기' : '효과음 켜기'); b.setAttribute('aria-pressed', String(SFX.on)); };
  b.addEventListener('click', () => { SFX.toggle(); paint(); });
  paint(); li.appendChild(b); ul.insertBefore(li, ul.lastElementChild);
})();

/* =========================================================
   퀴즈 데이터 불러오기
   - 원본: data/quiz.csv  (엑셀·구글 시트에서 편집)
   - 웹 서버에 올리면 CSV를 직접 읽습니다.
   - 파일을 더블클릭해 열면(file://) 브라우저가 CSV 읽기를 막으므로
     CSV로 만든 백업 js/quiz-data.js 를 대신 씁니다.
     → CSV 수정 후: 터미널에서  python3 tools/csv_to_js.py  실행
   ========================================================= */
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map(h => h.trim());
  return rows.filter(r => r.some(v => v.trim())).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

function toQuizSets(records) {
  const sets = {};
  records
    .sort((x, y) => Number(x.no) - Number(y.no))
    .forEach(r => {
      const options = [r.option1, r.option2, r.option3, r.option4].filter(Boolean);
      const answer = Number(r.answer) - 1;   // CSV는 1부터, 코드는 0부터
      if (!r.question || options.length < 2 || !(answer >= 0 && answer < options.length)) {
        console.warn('[quiz.csv] 잘못된 행을 건너뜀:', r); return;
      }
      (sets[r.set] = sets[r.set] || []).push({
        planet: r.planet, name: r.name || r.tag, tag: r.tag,
        q: r.question, options, answer, explain: r.explain,
        why: [r.why1, r.why2, r.why3, r.why4].map(w => w || '')
      });
    });
  return sets;
}

async function loadQuizSets() {
  if (location.protocol !== 'file:') {
    try {
      const res = await fetch('data/quiz.csv', { cache: 'no-cache' });
      if (res.ok) return toQuizSets(parseCSV(await res.text()));
    } catch (e) { /* 아래 백업 사용 */ }
  }
  return toQuizSets(window.QUIZ_RECORDS || []);
}

function initSidebarQuiz(QUIZ) {
  const list = document.getElementById('quiz-list');
  if (!list || !QUIZ) return;
  const scoreEl = document.getElementById('score');
  const totalEl = document.getElementById('total');
  const bar = document.getElementById('progress-bar');
  const progress = bar.parentElement;
  let answered = 0, correct = 0;

  totalEl.textContent = QUIZ.length;

  function update() {
    scoreEl.textContent = correct;
    const pct = Math.round((answered / QUIZ.length) * 100);
    bar.style.width = pct + '%';
    progress.setAttribute('aria-valuenow', pct);
  }

  function render() {
    answered = 0; correct = 0; update();
    list.innerHTML = '';
    QUIZ.forEach((item, i) => {
      const card = document.createElement('article');
      card.className = 'q-card';
      card.innerHTML = `
        <div class="q-meta">
          <span class="q-no">Q${String(i + 1).padStart(2, '0')}</span>
          <span class="q-tag">${item.tag}</span>
        </div>
        <p class="q-text">${item.q}</p>
        <div class="opts" role="group" aria-label="Q${i + 1} 보기"></div>
        <div class="q-feedback" aria-live="polite" hidden></div>`;
      const opts = card.querySelector('.opts');
      const fb = card.querySelector('.q-feedback');

      item.options.forEach((label, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'opt';
        b.textContent = `${idx + 1}. ${label}`;
        b.addEventListener('click', () => {
          const ok = idx === item.answer;
          if (typeof SFX !== 'undefined') ok ? SFX.correct() : SFX.wrong();
          opts.querySelectorAll('.opt').forEach((o, k) => {
            o.disabled = true;
            if (k === item.answer) o.classList.add('correct');
          });
          if (!ok) b.classList.add('wrong');
          card.classList.add(ok ? 'is-correct' : 'is-wrong');
          fb.innerHTML = `<b class="${ok ? 'ok' : 'ng'}">${ok ? '정답입니다!' : '아쉬워요, 정답은 ' + (item.answer + 1) + '번'}</b>${item.explain}`;
          fb.hidden = false;
          answered++; if (ok) correct++;
          update();
        });
        opts.appendChild(b);
      });
      list.appendChild(card);
    });
  }

  document.getElementById('quiz-reset').addEventListener('click', () => {
    render();
    document.querySelector('.sidebar-inner').scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });
  render();
}

/* ---------- 연도 ---------- */
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();


/* =========================================================
   행성 분류 탭 (solar-system.html)
   - 클릭 / ← → Home End 키보드 지원 (WAI-ARIA Tabs 패턴)
   - 크기 비교의 행성 링크(#jupiter 등)를 누르면 해당 탭으로 자동 전환
   - 주소 #terrestrial / #jovian 으로 바로 열기 가능
   ========================================================= */
(() => {
  const tablist = document.querySelector('.planet-tabs');
  if (!tablist) return;
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));

  function activate(key, { focus = false, scroll = false } = {}) {
    tabs.forEach((t, i) => {
      const on = t.dataset.key === key;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = panels[i];
      if (on && panel.hidden) {
        panel.hidden = false;
        panel.classList.remove('is-entering'); void panel.offsetWidth; panel.classList.add('is-entering');
      } else if (!on) {
        panel.hidden = true;
      }
      if (on && focus) t.focus();
    });
    tablist.dataset.active = key;
    if (scroll) {
      const sec = document.getElementById('planets');
      const y = sec.getBoundingClientRect().top + scrollY - 80;
      if (scrollY > y) scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => activate(t.dataset.key, { scroll: true }));
    t.addEventListener('keydown', e => {
      let n = null;
      if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
      if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') n = 0;
      if (e.key === 'End') n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); activate(tabs[n].dataset.key, { focus: true }); }
    });
  });

  // 행성 링크(#mercury ~ #neptune) → 해당 탭 열고 이동
  function openFromHash(hash) {
    if (!hash) return false;
    const id = hash.slice(1);
    if (id === 'terrestrial' || id === 'jovian') { activate(id); document.getElementById('planets').scrollIntoView(); return true; }
    const target = document.getElementById(id);
    const panel = target && target.closest('.planet-panel');
    if (!panel) return false;
    activate(tabs[panels.indexOf(panel)].dataset.key);
    requestAnimationFrame(() => target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' }));
    return true;
  }
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const target = document.getElementById(a.getAttribute('href').slice(1));
    if (target && target.closest('.planet-panel')) { e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); openFromHash(a.getAttribute('href')); }
  }));
  window.addEventListener('hashchange', () => openFromHash(location.hash));

  activate('terrestrial');
  openFromHash(location.hash);
})();


/* =========================================================
   태양계 팝업 퀴즈 (solar-system.html)
   - 행성 카드 / "문제 풀기" 버튼 → 해당 행성 문제로 열림
   - ESC · 배경 클릭 · ✕ 로 닫기, 닫으면 누른 카드로 포커스 복귀
   - 팝업 안에서만 Tab 이동 (포커스 트랩), 뒤 화면 스크롤 잠금
   - ← → 키로 이전/다음 문제
   ========================================================= */
function initModalQuiz(data) {
  const modal = document.getElementById('quiz-modal');
  if (!modal || !data) return;
  const PLANET_COLOR = {
    mercury: ['#C9C2B8', '#6E6760'], venus: ['#F3DDA6', '#B08A4A'], earth: ['#8EC5FF', '#1F5FAF'], mars: ['#F0A07A', '#A2482A'],
    jupiter: ['#F1D3AE', '#A9764B'], saturn: ['#F4E3B5', '#B99A5C'], uranus: ['#C8F1F4', '#5FAFB8'], neptune: ['#9DB8FF', '#2F4FB8'],
    sun: ['#FFF6D6', '#F08A2C'], belt: ['#B9B2A8', '#5E5750'], pluto: ['#E9D9C8', '#8A7360']
  };
  const $ = id => document.getElementById(id);
  const body = $('qm-body'), dots = $('qm-dots'), prev = $('qm-prev'), next = $('qm-next');
  const dialog = modal.querySelector('.qm-dialog'), ball = modal.querySelector('.qm-ball');
  const state = data.map(() => null);   // 선택한 보기 index (null = 미응답)
  let cur = 0, lastFocus = null;

  $('qm-total').textContent = data.length;

  data.forEach((d, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'qm-dot'; b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', `${i + 1}번 문제 · ${d.name}`);
    b.addEventListener('click', () => { mode = 'quiz'; prev.textContent = '← 이전'; show(i); });
    dots.appendChild(b);
  });

  function slide(dir) {
    body.classList.remove('slide-next', 'slide-prev');
    if (dir === 'none' || reduceMotion) return;
    void body.offsetWidth; body.classList.add('slide-' + dir);
  }

  function score() { $('qm-score').textContent = state.filter((s, i) => s === data[i].answer).length; }

  function show(i, dir) {
    dir = dir || (i >= cur ? 'next' : 'prev');
    cur = i;
    const d = data[i], picked = state[i], answered = picked !== null;
    const [p1, p2] = PLANET_COLOR[d.planet] || ['#B9D4FF', '#2B4C85'];
    ball.style.setProperty('--p1', p1); ball.style.setProperty('--p2', p2);
    ball.classList.toggle('ring', d.planet === 'saturn');
    $('qm-step').textContent = `Q${String(i + 1).padStart(2, '0')} / ${data.length}`;
    $('qm-title').textContent = d.name;

    body.innerHTML = `
      <span class="q-tag">${d.tag}</span>
      <p class="qm-q">${d.q}</p>
      <div class="opts qm-opts" role="group" aria-label="보기"></div>
      <div class="q-feedback qm-feedback" aria-live="polite" ${answered ? '' : 'hidden'}></div>`;
    const opts = body.querySelector('.opts'), fb = body.querySelector('.q-feedback');

    d.options.forEach((label, k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'opt'; b.textContent = `${k + 1}. ${label}`;
      if (answered) {
        b.disabled = true;
        if (k === d.answer) b.classList.add('correct');
        else if (k === picked) b.classList.add('wrong');
      }
      b.addEventListener('click', () => { state[i] = k; k === d.answer ? SFX.correct() : SFX.wrong(); score(); show(i, 'none'); next.focus(); });
      opts.appendChild(b);
    });
    if (answered) {
      const ok = picked === d.answer;
      fb.innerHTML = `<b class="${ok ? 'ok' : 'ng'}">${ok ? '정답입니다!' : '아쉬워요, 정답은 ' + (d.answer + 1) + '번'}</b>${d.explain}`;
    }

    [...dots.children].forEach((dot, k) => {
      dot.classList.toggle('is-current', k === i);
      dot.setAttribute('aria-selected', String(k === i));
      dot.classList.toggle('is-ok', state[k] !== null && state[k] === data[k].answer);
      dot.classList.toggle('is-ng', state[k] !== null && state[k] !== data[k].answer);
    });
    prev.disabled = i === 0;
    next.textContent = i === data.length - 1 ? '결과 보기' : '다음 문제 →';
    next.disabled = !answered;                       // 풀어야 다음으로
    next.classList.toggle('is-ready', answered);
    slide(dir);
  }

  let mode = 'quiz', wrongList = [], rv = 0;   // quiz | result | review

  function result() {
    mode = 'result';
    const ok = state.filter((s, i) => s === data[i].answer).length;
    const done = state.filter(s => s !== null).length;
    wrongList = data.map((d, i) => i).filter(i => state[i] !== null && state[i] !== data[i].answer);
    $('qm-step').textContent = 'RESULT'; $('qm-title').textContent = '태양계 퀴즈 결과';
    ball.style.setProperty('--p1', '#FFF6D6'); ball.style.setProperty('--p2', '#F08A2C'); ball.classList.remove('ring');
    const msg = done < data.length
      ? `아직 ${data.length - done}문제를 풀지 않았어요. 위의 점을 눌러 이어서 풀 수 있어요.`
      : ok === data.length ? '완벽해요! 태양계 탐사 준비 완료입니다.' : `틀린 ${wrongList.length}문제의 오답 풀이를 확인해 보세요.`;
    body.innerHTML = `
      <div class="qm-result">
        <p class="qm-big"><strong>${ok}</strong> / ${data.length}</p>
        <p>${msg}</p>
        <div class="qm-result-actions">
          ${wrongList.length ? `<button type="button" class="btn" id="qm-review">오답 풀이 보기 (${wrongList.length})</button>` : ''}
          <button type="button" class="btn btn-ghost" id="qm-reset">처음부터 다시 풀기</button>
        </div>
      </div>`;
    $('qm-reset').addEventListener('click', () => { state.fill(null); score(); mode = 'quiz'; show(0, 'next'); });
    if (wrongList.length) $('qm-review').addEventListener('click', () => review(0));
    [...dots.children].forEach(d => d.classList.remove('is-current'));
    prev.disabled = false; prev.textContent = '← 문제로';
    next.disabled = false; next.classList.remove('is-ready'); next.textContent = '닫기';
    cur = data.length;
    slide('next');
  }

  /* 오답 풀이: 틀린 문제만 한 장씩 */
  function review(j, dir = 'next') {
    mode = 'review'; rv = j;
    const i = wrongList[j], d = data[i], mine = state[i];
    const [p1, p2] = PLANET_COLOR[d.planet] || ['#B9D4FF', '#2B4C85'];
    ball.style.setProperty('--p1', p1); ball.style.setProperty('--p2', p2);
    ball.classList.toggle('ring', d.planet === 'saturn');
    $('qm-step').textContent = `오답 풀이 ${j + 1} / ${wrongList.length} · Q${String(i + 1).padStart(2, '0')}`;
    $('qm-title').textContent = d.name;
    const why = d.why[mine] || '이 보기는 문제의 조건과 맞지 않아요. 아래 정답 해설을 확인해 보세요.';
    body.innerHTML = `
      <span class="q-tag">${d.tag}</span>
      <p class="qm-q qm-q-sm">${d.q}</p>
      <div class="rv-box rv-wrong">
        <p class="rv-label">✕ 내가 고른 답 · ${mine + 1}. ${d.options[mine]}</p>
        <p class="rv-text"><b>왜 틀렸을까?</b> ${why}</p>
      </div>
      <div class="rv-box rv-right">
        <p class="rv-label">✓ 정답 · ${d.answer + 1}. ${d.options[d.answer]}</p>
        <p class="rv-text">${d.explain}</p>
      </div>`;
    [...dots.children].forEach((dot, k) => dot.classList.toggle('is-current', k === i));
    prev.disabled = false; prev.textContent = j === 0 ? '← 결과로' : '← 이전 오답';
    next.disabled = false; next.classList.remove('is-ready');
    next.textContent = j === wrongList.length - 1 ? '결과로 →' : '다음 오답 →';
    slide(dir);
  }

  function open(key, returnTo) {
    lastFocus = returnTo || document.activeElement;
    const idx = Math.max(0, data.findIndex(d => d.planet === key));
    modal.hidden = false;
    document.documentElement.classList.add('modal-open');
    requestAnimationFrame(() => modal.classList.add('is-open'));
    cur = 0; mode = 'quiz'; prev.textContent = '← 이전'; show(key ? idx : 0, 'none');
    modal.querySelector('.qm-close').focus();
  }
  function close() {
    modal.classList.remove('is-open');
    document.documentElement.classList.remove('modal-open');
    setTimeout(() => { modal.hidden = true; }, reduceMotion ? 0 : 250);
    if (lastFocus) lastFocus.focus();
  }

  // 휠 · 스와이프 → 슬라이드 이동 (스크롤 대신)
  function go(step) {
    if (step > 0) { if (!next.disabled) next.click(); }
    else if (!prev.disabled) prev.click();
  }
  let wheelLock = false;
  modal.addEventListener('wheel', e => {
    e.preventDefault();
    if (wheelLock || Math.abs(e.deltaY) < 20) return;
    wheelLock = true; setTimeout(() => wheelLock = false, 600);
    go(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  let tx = null;
  dialog.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  dialog.addEventListener('touchend', e => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  });

  prev.addEventListener('click', () => {
    if (mode === 'review') return rv === 0 ? result() : review(rv - 1, 'prev');
    if (mode === 'result') { mode = 'quiz'; prev.textContent = '← 이전'; return show(data.length - 1, 'prev'); }
    show(Math.max(0, cur - 1), 'prev');
  });
  next.addEventListener('click', () => {
    if (mode === 'review') return rv === wrongList.length - 1 ? result() : review(rv + 1);
    if (mode === 'result') return close();
    cur === data.length - 1 ? result() : show(cur + 1, 'next');
  });
  modal.querySelectorAll('[data-quiz-close]').forEach(el => el.addEventListener('click', close));

  document.addEventListener('keydown', e => {
    if (modal.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight' && !next.disabled) next.click();
    if (e.key === 'ArrowLeft' && !prev.disabled) prev.click();
    if (e.key === 'Tab') {   // 포커스 트랩
      const f = [...dialog.querySelectorAll('button:not(:disabled)')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // 여는 트리거: 버튼 + 행성 카드 전체
  function launch(card, e, returnTo) {
    const key = card.dataset.planet;
    const ball = card.querySelector('.pc-ball');
    const r = ball.getBoundingClientRect();
    const x = e && e.clientX ? e.clientX : r.left + r.width / 2;
    const y = e && e.clientY ? e.clientY : r.top + r.height / 2;
    SFX.planet(key);
    planetBurst(x, y, getComputedStyle(card).getPropertyValue('--p1').trim() || '#B9D4FF');
    card.classList.remove('is-launch'); void card.offsetWidth; card.classList.add('is-launch');
    setTimeout(() => open(key, returnTo), reduceMotion ? 0 : 320);
  }
  document.querySelectorAll('[data-quiz-open]').forEach(b =>
    b.addEventListener('click', e => {
      e.stopPropagation();
      const card = b.closest('.planet-card.is-quiz');
      card ? launch(card, e, b) : open(b.dataset.quizOpen);
    }));
  document.querySelectorAll('.planet-card.is-quiz').forEach(card =>
    card.addEventListener('click', e => { if (!getSelection().toString()) launch(card, e, card.querySelector('.pc-quiz')); }));
}

/* 데이터를 불러온 뒤 퀴즈 시작 */
loadQuizSets().then(sets => {
  const key = document.body.dataset.quiz || 'home';
  initSidebarQuiz(sets[key]);
  initModalQuiz(sets[key]);
});
