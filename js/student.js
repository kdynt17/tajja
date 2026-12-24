import { db } from './db.js';
import { RULE } from './config.js';
import * as G from './game.js';
import { $, $$, h, esc, num, won, man, wait, mmss, digits, toast, roll, snd, icon, isMuted, setMuted } from './ui.js';
import { createPhone } from './phone.js';
import * as Scene from './scenes.js';

const LOCKED = [['baccarat', '바카라'], ['slot', '슬롯'], ['ladder', '사다리'], ['ball', '스포츠'], ['dice', '홀짝'], ['graph', '그래프']];

export async function startStudent(app, me, sid, onExit) {
  const path = 'st/' + db.uid;
  let S = null, C = null, A = {}, R = null, phone = null, wheel = null, key = '', view = 'lobby', chip = 10000, busy = false;
  const offs = [];
  const r4 = () => String(1000 + Math.floor(Math.random() * 9000));

  const old = await db.get(path);
  S = old && old.sid === sid ? old : {
    sid, ...me, ph: '010-0000-' + r4(), acc: '1000-' + r4(), step: 'form', nick: '',
    bank: RULE.bank, cash: 0, dep: 0, depN: 0, bet: 0, plays: 0, wins: 0, maxc: 0, out: 0, fee: 0, at: db.now(),
  };
  S.hist ||= []; S.tx ||= []; S.seg ||= {};
  let saveT = null, dirty = {};
  // 바뀐 값만 모아서 한 번에 저장
  const save = (p, now) => {
    Object.assign(S, p); Object.assign(dirty, p);
    for (const k in p) if (p[k] === null) delete S[k];
    clearTimeout(saveT); const go = () => { const d = dirty; dirty = {}; db.update(path, d).catch(() => toast('저장이 안 됐어요. 인터넷 연결을 확인하세요.', 'bad')); };
    now ? go() : saveT = setTimeout(go, 180);
  };
  await db.set(path, S);

  const ctx = {
    get S() { return S; }, get C() { return C; }, get A() { return A; }, get phone() { return phone; }, save, app,
    alive: k => key === k,
  };

  offs.push(db.on('ctl', v => {
    if (!v || v.sid !== sid) return exit();
    const was = C?.phase; C = v; if (was !== v.phase) phaseChanged(); route();
  }));
  offs.push(db.on('adm/' + db.uid, v => { A = v || {}; if (A.kick === sid) return exit('선생님이 내보냈어요. 다시 입장해 주세요.'); admin(); }));
  offs.push(db.on('rou', v => { R = v; roulette(); }));
  const tick = setInterval(clock, 250);

  function exit(m) {
    offs.forEach(f => f()); clearInterval(tick); wheel?.destroy(); phone?.destroy(); app.className = ''; onExit(m);
  }

  // ---------- 단계 ----------
  function phaseChanged() {
    if (['cash', 'police', 'leak', 'truth'].includes(C.phase)) {
      // 끝나지 않은 룰렛 베팅은 돌려주고, 확인 중이던 입금은 그대로 사라진다
      if (S.pend) { const res = R?.hist?.['r' + S.pend.n]; if (res != null) settleRoulette(S.pend.n, res, true); else save({ cash: S.cash + G.stakeOf(S.pend.b), pend: null }); }
      if (S.dq) save({ dep: S.dep + S.dq.amt, depN: S.depN + 1, dq: null });
      if (S.wq) save({ cash: S.cash + S.wq.amt, wq: null });
    }
  }
  function route() {
    const p = C.phase;
    let k = p;
    if (p === 'open' || p === 'play') k = S.step === 'in' ? 'casino' : 'join';
    if (k === key) { if (k === 'casino') paint(); return; }
    key = k; wheel?.destroy(); wheel = null; Scene.stop();
    if (p !== 'lobby' && !phone) { phone = createPhone(() => S); phone.refresh(); }
    phone?.hide(['lobby', 'police', 'truth'].includes(p)); phone?.center(p === 'leak');
    app.className = 'v-' + k;
    ({ lobby, join, casino, cash: () => Scene.cash(ctx, k), police: () => Scene.police(ctx, k), leak: () => Scene.leak(ctx, k), truth: () => Scene.truth(ctx, k) })[k]();
  }

  // ---------- 대기 화면 ----------
  function lobby() {
    app.innerHTML = `<section class="lob"><div class="lob-deck" aria-hidden="true">${[5, 9, 2, 7].map((n, i) => `<div class="cd ${i % 2 ? 'r' : 'b'}" style="--i:${i}">${face(n)}</div>`).join('')}</div>
      <h1>입장했어요</h1><p class="lob-me">2학년 ${S.c}반 ${S.n}번 ${esc(S.nm)}</p><p>선생님이 시작을 누르면 화면이 바뀝니다. 창을 닫지 말고 기다려 주세요.</p></section>`;
  }

  // ---------- 회원가입 ----------
  function join() {
    app.innerHTML = shell(`<div class="hero"><h2>꽁머니 100,000원 즉시 지급</h2><p>가입만 해도 바로 받습니다. 출금 1분, 먹튀 없는 JJA.</p></div>${tiles(true)}`, true) + '<div class="veil"><div class="join" role="dialog" aria-modal="true" aria-label="회원가입"></div></div>';
    startTicker();
    if (S.step === 'form') {
      form();
      setTimeout(() => key === 'join' && S.step === 'form' && phone.sms('JJA 카지노', '[Web발신] 신규 가입 꽁머니 10만원 지급! 지금 가입하세요.', 'ad', false), 1200);
      setTimeout(() => key === 'join' && S.step === 'form' && (phone.home(), phone.up(!(innerWidth < 641 && $('.join').contains(document.activeElement)))), 2200);
    } else if (S.step === 'wait') waiting(); else codeForm();
    admin();
  }
  function form() {
    const box = $('.join');
    box.innerHTML = `<h2>회원가입</h2><form novalidate>
      <label>닉네임<input name="nick" maxlength="8" autocomplete="off" placeholder="게임에서 쓸 이름"></label>
      <label>휴대폰 번호<input name="ph" inputmode="numeric" autocomplete="off" maxlength="13" placeholder="오른쪽 아래 폰에 있는 번호"></label>
      <p class="hint">내 폰에 나온 번호를 똑같이 적어야 인증전화가 와요. 실제 내 번호는 적지 마세요.</p>
      <label>쏙뱅크 계좌번호<input name="acc" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="폰에 있는 계좌번호"></label>
      <label>예금주<input name="own" autocomplete="off" maxlength="10" placeholder="내 이름"></label>
      <label class="agree"><input type="checkbox" name="ok"><span>전체 동의 <small>이용약관, 개인정보 수집 및 제휴사 제공</small></span></label>
      <p class="err" role="alert"></p><button class="gold big">가입하고 10만원 받기</button></form>`;
    const f = $('form', box), err = $('.err', box);
    f.addEventListener('focusin', () => innerWidth < 641 && phone.up(false)); // 좁은 화면에서는 폰이 입력칸을 가리지 않게
    f.ph.oninput = () => { const d = digits(f.ph.value).slice(0, 11); f.ph.value = d.length > 7 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d; };
    f.acc.oninput = () => { const d = digits(f.acc.value).slice(0, 8); f.acc.value = d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d; };
    f.onsubmit = e => {
      e.preventDefault();
      const bad = (el, m) => { err.textContent = m; el.focus(); phone.home(); phone.up(true); };
      if (!f.nick.value.trim()) return bad(f.nick, '닉네임을 적어 주세요.');
      if (f.ph.value !== S.ph) { f.ph.value = ''; return bad(f.ph, '번호가 달라요. 오른쪽 아래 폰에 적힌 번호를 똑같이 적어 주세요.'); }
      if (f.acc.value !== S.acc) { f.acc.value = ''; return bad(f.acc, '계좌번호가 달라요. 폰에 적힌 계좌번호를 똑같이 적어 주세요.'); }
      if (f.own.value.trim() !== S.nm) return bad(f.own, `예금주는 내 이름(${S.nm})으로 적어 주세요.`);
      if (!f.ok.checked) return bad(f.ok, '전체 동의에 체크해 주세요.');
      save({ nick: f.nick.value.trim(), step: 'wait', agree: true }, true); snd.key(); phone.up(false); waiting(); admin();
    };
  }
  function waiting() {
    $('.join').innerHTML = `<h2>가입 확인 중</h2><div class="spin" aria-hidden="true"></div><p class="mid">관리자가 가입을 승인하면 휴대폰으로 인증전화가 와요. 전화를 받아 주세요.</p><p class="mid"><b>${esc(S.ph)}</b></p>`;
  }
  let calling = false, called = null;
  async function verifyCall() {
    if (calling) return; calling = true; called = A.code;
    codeForm();
    await phone.call({ from: 'JJA 카지노', sub: '가입 인증전화', lines: [
      { t: `${S.nm} 회원님, JJA 카지노입니다.`, ms: 1300 }, { t: '인증번호 불러 드릴게요.', ms: 1000 }, { t: [...A.code].join(' '), big: true, ms: 900 }, { t: '화면에 적고 바로 시작하세요.', ms: 300 }] });
    calling = false; $('.join input')?.focus();
  }
  function codeForm() {
    const box = $('.join'); if (!box) return;
    box.innerHTML = `<h2>인증번호 입력</h2><form><p class="mid">전화로 들은 숫자 4개를 적어 주세요.</p><label><span class="sr">인증번호</span><input class="code" name="code" inputmode="numeric" maxlength="4" autocomplete="off"></label><p class="err" role="alert"></p><button class="gold big">인증하기</button><button type="button" class="link">전화 다시 받기</button></form>`;
    const f = $('form', box);
    $('.link', box).onclick = () => { phone.hang?.(); setTimeout(verifyCall); };
    f.onsubmit = e => {
      e.preventDefault();
      if (digits(f.code.value) !== A.code) { $('.err', box).textContent = '인증번호가 달라요. 전화를 다시 받아 확인해 주세요.'; f.code.value = ''; f.code.focus(); return; }
      snd.win(); save({ step: 'in', cash: RULE.bonus, maxc: RULE.bonus, hist: [S.bank + RULE.bonus] }, true);
      toast('꽁머니 100,000원이 들어왔어요!', 'good'); phone.hang?.(); phone.up(false); phone.sms('JJA 카지노', '가입 축하! 꽁머니 10만원 지급 완료. 충전하면 더 크게 딸 수 있어요.', 'ad', false); route();
    };
  }

  // ---------- 관리자가 보낸 신호 처리 ----------
  function admin() {
    if (!C || !S) return;
    if (key === 'join' && A.code && ['wait', 'code'].includes(S.step)) { if (S.step === 'wait') save({ step: 'code' }, true); if (!calling && called !== A.code) verifyCall(); }
    if (S.dq && A.dep === S.dq.id) { const a = S.dq.amt; save({ dep: S.dep + a, depN: S.depN + 1, cash: S.cash + a, maxc: Math.max(S.maxc, S.cash + a), dq: null }, true); toast(`${won(a)} 충전 완료`, 'good'); snd.win(); paint(); }
    else if (S.dq && A.depNo === S.dq.id) { const a = S.dq.amt; bankTx('입금 취소', a, { dq: null }); toast('충전이 취소되어 통장으로 돌아왔어요.'); paint(); }
    if (S.wq && A.wd?.id === S.wq.id) {
      const a = S.wq.amt;
      if (A.wd.ok) { bankTx('JJA 카지노', a, { out: S.out + a, wq: null }); toast(`${won(a)} 출금 완료`, 'good'); phone.bank(); phone.up(true); snd.sms(); }
      else { save({ cash: S.cash + a, wq: null }, true); modal('출금 보류', '비정상 베팅이 감지되어 출금이 보류됐습니다. 정상 이용 후 다시 신청해 주세요.'); }
      paint();
    }
  }
  function bankTx(w, a, more = {}) { save({ bank: S.bank + a, tx: [{ w, a }, ...S.tx].slice(0, 8), ...more }, true); phone?.refresh(); }
  ctx.bankTx = bankTx;

  // ---------- 카지노 ----------
  function shell(inner, guest) {
    return `<div class="cs"><header class="cs-top"><button class="logo" aria-label="JJA 카지노 처음 화면"><b>JJA</b><span>CASINO</span></button>
      <div class="cs-time" hidden><span>남은 시간</span><b></b></div>
      ${guest ? '' : `<div class="cs-user"><span>${esc(S.nick)} 님</span><b class="cash">0</b><i>원</i></div><button class="gold b-dep">충전</button><button class="ghost b-wd">출금</button>`}
      <button class="mute" aria-label="소리 켜기/끄기">${icon(isMuted() ? 'mute' : 'sound')}</button></header>
      <div class="tick"><b>실시간 출금</b><div class="tick-w"><div class="tick-in"></div></div></div><main class="cs-main">${inner}</main></div>`;
  }
  const tiles = dis => `<div class="tiles">
      <button class="tile hot t-rou" ${dis ? 'disabled' : ''}>${icon('roulette')}<b>라이브 룰렛</b><span>최고 36배</span></button>
      <button class="tile hot t-hilo" ${dis ? 'disabled' : ''}>${icon('cards')}<b>하이로우</b><span>1.95배</span></button>
      ${LOCKED.map(([k, l]) => `<button class="tile lock" disabled>${icon(k)}<b>${l}</b><span>${icon('lock')} 커밍순</span></button>`).join('')}</div>`;
  function startTicker() {
    const el = $('.tick-in'); if (!el) return;
    const ids = 'kim lee pa win god ace moon ho sky jin dra bo luck min zz ryu'.split(' ');
    el.innerHTML = Array.from({ length: 14 }, () => `<span>${ids[Math.floor(Math.random() * ids.length)]}*** <b>${num((3 + Math.floor(Math.random() * 95)) * 50000)}원</b> 출금 완료</span>`).join('').repeat(2);
  }
  function bindShell() {
    $('.logo').onclick = () => { view = 'lobby'; casino(); };
    $('.b-dep')?.addEventListener('click', deposit); $('.b-wd')?.addEventListener('click', withdraw);
    $('.mute').onclick = e => { setMuted(!isMuted()); e.currentTarget.innerHTML = icon(isMuted() ? 'mute' : 'sound'); };
    startTicker();
  }
  const open = () => C.phase === 'play' && db.now() < C.endAt;
  function casino() {
    wheel?.destroy(); wheel = null;
    app.innerHTML = shell(''); bindShell();
    ({ lobby: lobbyView, rou: rouView, hilo: hiloView })[view]();
    paint(); clock();
  }
  function lobbyView() {
    $('.cs-main').innerHTML = `<div class="hero"><h2>${C.phase === 'open' ? '곧 게임이 열립니다' : '지금 바로 입장하세요'}</h2><p>${C.phase === 'open' ? '선생님이 게임을 열 때까지 잠깐 기다려 주세요.' : '충전은 폰으로 한 번에. 출금 1분, 먹튀 없는 JJA.'}</p></div>${tiles(C.phase === 'open')}`;
    $('.t-rou').onclick = () => { view = 'rou'; casino(); }; $('.t-hilo').onclick = () => { view = 'hilo'; casino(); };
  }
  function paint() {
    const c = $('.cash'); if (c) roll(c, S.cash);
    const d = $('.b-dep'); if (d) { d.disabled = !!S.dq || C.phase !== 'play'; d.textContent = S.dq ? '입금 확인 중' : '충전'; }
    const w = $('.b-wd'); if (w) { w.disabled = !!S.wq || C.phase !== 'play'; w.textContent = S.wq ? '출금 대기' : '출금'; }
    if (view === 'lobby' && key === 'casino' && $('.t-rou')?.disabled !== (C.phase === 'open')) lobbyView();
    paintRou(); $$('.hl-go').forEach(b => b.disabled = busy || !open());
  }
  function clock() {
    const t = $('.cs-time'); if (!C || !t) return;
    t.hidden = C.phase !== 'play'; const left = (C.endAt || 0) - db.now(); $('b', t).textContent = left > 0 ? mmss(left) : '마감'; t.classList.toggle('hotx', left < 60000);
    if (view === 'rou') paintRou();
  }

  // 칩 고르기
  const CH = [10000, 50000, 100000];
  const chips = () => `<div class="chips" role="group" aria-label="칩 고르기">${CH.map(v => `<button class="chip c${v / 10000}" data-v="${v}">${v / 10000}만</button>`).join('')}<button class="chip call" data-v="all">올인</button></div>`;
  function bindChips() {
    const on = () => $$('.chip').forEach(b => { const s = b.dataset.v === String(chip); b.classList.toggle('on', s); b.setAttribute('aria-pressed', s); });
    $$('.chip').forEach(b => b.onclick = () => { chip = b.dataset.v === 'all' ? 'all' : +b.dataset.v; snd.chip(); on(); }); on();
  }
  const amt = () => Math.min(S.cash, chip === 'all' ? S.cash : chip);
  const broke = () => { if (S.cash > 0) return false; modal('보유머니가 없어요', '충전하면 바로 이어서 할 수 있어요.', '충전하기', deposit); return true; };
  function record(stake, pay, hilo, p) {
    const seg = { ...S.seg };
    if (hilo) { const k = 's' + G.segOf(C, db.now()), v = seg[k] || [0, 0, 0]; seg[k] = [v[0] + 1, v[1] + (pay > stake ? 1 : 0), v[2] + p]; }
    const cash = S.cash + pay; let hist = [...S.hist, S.bank + cash]; if (hist.length > 90) hist = hist.filter((_, i) => i % 2 === 0 || i === hist.length - 1);
    save({ cash, bet: S.bet + stake, plays: S.plays + 1, wins: S.wins + (pay > stake ? 1 : 0), maxc: Math.max(S.maxc, cash), hist, seg });
  }

  // ---------- 하이로우 ----------
  let trail = [];
  function hiloView() {
    $('.cs-main').innerHTML = `<div class="hl"><div class="hl-table"><div class="hl-deck" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="hl-card"><div class="flip"><div class="back"></div><div class="front"></div></div></div>
        <div class="hl-trail"></div></div>
      <p class="hl-q">다음 카드는 5보다 높을까, 낮을까?</p>${chips()}
      <div class="hl-btns"><button class="hl-go lo" data-p="lo"><b>낮다</b><span>1 2 3 4</span><em>1.95배</em></button><button class="hl-go hi" data-p="hi"><b>높다</b><span>6 7 8 9</span><em>1.95배</em></button></div>
      <p class="hl-note">카드는 1부터 9까지. 5가 나오면 딜러가 이겨요.</p></div>`;
    bindChips(); drawTrail(); $$('.hl-go').forEach(b => b.onclick = () => playHilo(b.dataset.p));
  }
  const drawTrail = () => { const t = $('.hl-trail'); if (t) t.innerHTML = trail.map(x => `<span class="${x.w ? 'w' : 'l'}">${x.c}</span>`).join(''); };
  async function playHilo(pick) {
    if (busy || !open() || broke()) return;
    busy = true; const a = amt(); save({ cash: S.cash - a }); paint(); snd.chip();
    const p = G.hiloP(C, A.rig, db.now()), r = G.hiloDraw(pick, p), f = $('.flip');
    if (f?.classList.contains('open')) { f.classList.remove('open'); await wait(260); }
    $('.flip .front')?.replaceChildren(h(`<div class="cd ${r.card % 2 ? 'r' : 'b'}">${face(r.card)}</div>`));
    await wait(120); $('.flip')?.classList.add('open'); await wait(620);
    const pay = r.win ? G.hiloPay(a) : 0; record(a, pay, true, p);
    trail = [{ c: r.card, w: r.win }, ...trail].slice(0, 10); drawTrail();
    if (r.win) { snd.win(); toast(`+${won(pay)}`, 'good'); } else { snd.lose(); toast(r.card === 5 ? `5가 나왔어요. 딜러 승. -${won(a)}` : `-${won(a)}`, 'bad'); }
    $('.hl-table')?.classList.add(r.win ? 'win' : 'lose'); setTimeout(() => $('.hl-table')?.classList.remove('win', 'lose'), 700);
    busy = false; paint();
  }

  // ---------- 룰렛 ----------
  async function rouView() {
    const cell = n => `<button class="n ${G.colorOf(n)}" data-k="n${n}">${n}</button>`;
    const o = k => `<button class="o ${k}" data-k="${k}"><b>${G.BETS[k].l}</b><span>${G.BETS[k].x}배</span></button>`;
    $('.cs-main').innerHTML = `<div class="ro"><div class="ro-stage"><canvas class="ro-cv" aria-label="룰렛"></canvas><div class="ro-state" role="status"></div><div class="ro-hist"></div></div>
      <div class="ro-side"><div class="ro-table"><button class="n g zero" data-k="n0">0</button><div class="ro-nums">${Array.from({ length: 36 }, (_, i) => cell(i + 1)).join('')}</div>
        <div class="ro-out">${['d1', 'd2', 'd3'].map(o).join('')}</div><div class="ro-out six">${['low', 'even', 'red', 'black', 'odd', 'high'].map(o).join('')}</div></div>
        <div class="ro-foot">${chips()}<div class="ro-sum"><span>이번 판 베팅</span><b></b><button class="link undo">취소</button></div></div>
        <p class="hl-note">칩을 고르고 칸을 누르세요. 숫자를 맞히면 36배, 색이나 홀짝은 2배예요.</p></div></div>`;
    bindChips();
    $$('[data-k]').forEach(b => b.onclick = () => betRou(b.dataset.k));
    $('.undo').onclick = () => { if (S.pend && R?.s === 'bet' && S.pend.n === R.n) { save({ cash: S.cash + G.stakeOf(S.pend.b), pend: null }); paint(); } };
    paintRou();
    const cv = $('.ro-cv');
    try {
      const M = await import('./wheel3d.js'); if (!cv.isConnected) return;
      const test = document.createElement('canvas'); wheel = test.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ? M.createWheel(cv) : M.createFlatWheel(cv);
    } catch (e) { console.warn('wheel', e); }
    if (R?.s === 'spin') spin();
  }
  const canBet = () => open() && R?.s === 'bet' && db.now() < R.end;
  function betRou(k) {
    if (!canBet()) return toast(R?.s === 'spin' ? '공이 돌고 있어요. 다음 판에 걸어 주세요.' : '지금은 베팅할 수 없어요.');
    if (broke()) return;
    const a = amt(), p = S.pend?.n === R.n ? { ...S.pend.b } : {}; p[k] = (p[k] || 0) + a;
    save({ cash: S.cash - a, pend: { n: R.n, b: p } }); snd.chip(); paint();
  }
  function paintRou() {
    const st = $('.ro-state'); if (!st || !C) return;
    const left = R?.s === 'bet' ? R.end - db.now() : 0, can = canBet();
    const t = !open() && R?.s !== 'spin' ? '베팅이 마감됐어요' : !R || R.s === 'off' ? '딜러를 기다리는 중' : R.s === 'bet' ? (left > 0 ? `베팅하세요 ${Math.ceil(left / 1000)}` : '베팅 마감') : R.shown === R.n ? `${R.res}번 ${{ r: '빨강', b: '검정', g: '초록' }[G.colorOf(R.res)]}` : '공이 돌고 있어요';
    if (st.textContent !== t) st.textContent = t;
    st.className = 'ro-state ' + (R?.s === 'spin' && R.shown === R.n ? 'res ' + G.colorOf(R.res) : left > 0 && left < 5000 ? 'hurry' : '');
    $('.ro-side').classList.toggle('off', !can);
    const b = S.pend?.b || {}, sum = G.stakeOf(b);
    $$('[data-k]').forEach(e => { const v = b[e.dataset.k]; if (v) { e.dataset.b = man(v); } else delete e.dataset.b; e.classList.toggle('hit', R?.s === 'spin' && R.shown === R.n && G.betOf(e.dataset.k).hit(R.res)); });
    $('.ro-sum b').textContent = won(sum); $('.undo').hidden = !(sum && can);
    const hist = Object.entries(R?.hist || {}).map(([k, v]) => [+k.slice(1), v]).filter(([n]) => n !== R.n || R.shown === R.n).sort((a, b) => b[0] - a[0]).slice(0, 9);
    const hh = hist.map(([, v]) => `<i class="${G.colorOf(v)}">${v}</i>`).join(''), he = $('.ro-hist'); if (he.dataset.h !== hh) { he.dataset.h = hh; he.innerHTML = hh; }
  }
  let spinN = 0;
  function spin() { const age = Math.max(0, db.now() - R.spinAt); wheel?.spin(R.res, age); }
  function roulette() {
    if (!R || !C) return;
    // 새로고침 등으로 놓친 판 정산
    if (S.pend && S.pend.n < R.n) { const res = R.hist?.['r' + S.pend.n]; res != null ? settleRoulette(S.pend.n, res) : save({ cash: S.cash + G.stakeOf(S.pend.b), pend: null }); }
    if (R.s === 'spin' && spinN !== R.n) {
      spinN = R.n; const n = R.n, res = R.res; spin();
      setTimeout(() => { if (R?.n === n) R.shown = n; settleRoulette(n, res); paintRou(); }, Math.max(0, R.spinAt + 6500 - db.now()));
    } else if (R.s === 'spin' && db.now() > R.spinAt + 6500) R.shown = R.n;
    paintRou();
  }
  function settleRoulette(n, res, quiet) {
    if (S.pend?.n !== n) return;
    const st = G.stakeOf(S.pend.b), pay = G.payoutOf(S.pend.b, res); save({ pend: null }); record(st, pay);
    if (quiet) return;
    pay > 0 ? (snd.win(), toast(`룰렛 ${res}번. ${won(pay)} 받았어요`, pay > st ? 'good' : '')) : (snd.lose(), toast(`룰렛 ${res}번. -${won(st)}`, 'bad'));
    if (key === 'casino') paint();
  }

  // ---------- 충전 / 출금 ----------
  function modal(title, body, btn = '확인', fn) {
    $('.pop')?.remove();
    const m = h(`<div class="veil pop"><div class="join small" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><div class="mid">${body}</div><button class="gold big ok">${esc(btn)}</button><button class="link x">닫기</button></div></div>`);
    app.append(m); $('.x', m).onclick = () => m.remove(); $('.ok', m).onclick = () => { m.remove(); fn?.(); }; $('.ok', m).focus(); return m;
  }
  ctx.modal = modal;
  function deposit() {
    if (S.dq || C.phase !== 'play') return;
    if (S.bank <= 0) return modal('통장이 비었어요', '더 보낼 돈이 없습니다.');
    const opt = [100000, 300000, 500000].filter(v => v < S.bank);
    const m = modal('얼마를 충전할까요?', `<p>쏙뱅크 잔액 ${won(S.bank)}</p><div class="amts">${opt.map(v => `<button data-v="${v}">${man(v)}원</button>`).join('')}<button data-v="${S.bank}">전부 (${man(S.bank)}원)</button></div>`);
    $('.ok', m).remove();
    $$('[data-v]', m).forEach(b => b.onclick = async () => {
      const a = +b.dataset.v; m.remove();
      if (!await phone.send({ to: 'JJA 카지노 계좌로', amt: a })) return;
      if (C.phase !== 'play') return;
      bankTx('JJA 카지노', -a, { dq: { id: db.now(), amt: a } }); toast('입금 확인 중이에요. 관리자가 승인하면 충전됩니다.'); paint();
    });
  }
  function withdraw() {
    if (S.wq || C.phase !== 'play') return;
    if (S.bet < RULE.rolling) return modal('롤링 조건이 부족해요', `<p>꽁머니를 받은 회원은 <b>${won(RULE.rolling)}</b>을 베팅해야 출금할 수 있습니다.</p><div class="bar"><i style="width:${Math.min(100, S.bet / RULE.rolling * 100)}%"></i></div><p>지금까지 베팅한 돈 ${won(S.bet)}</p>`, '계속 베팅하기');
    if (S.cash <= 0) return modal('출금할 돈이 없어요', '보유머니가 0원입니다.');
    modal('출금 신청', `<p>${won(S.cash)}을 쏙뱅크로 보낼까요?</p>`, '출금 신청하기', () => { save({ wq: { id: db.now(), amt: S.cash }, cash: 0 }, true); toast('출금 신청 완료. 관리자 확인을 기다리는 중이에요.'); paint(); });
  }
}

export function face(n) {
  const p = { 1: [[50, 50]], 2: [[50, 24], [50, 76]], 3: [[50, 20], [50, 50], [50, 80]], 4: [[32, 24], [68, 24], [32, 76], [68, 76]] };
  p[5] = [...p[4], [50, 50]]; p[6] = [...p[4], [32, 50], [68, 50]]; p[7] = [...p[6], [50, 37]]; p[8] = [...p[7], [50, 63]]; p[9] = [[32, 20], [68, 20], [32, 40], [68, 40], [50, 50], [32, 60], [68, 60], [32, 80], [68, 80]];
  const s = n % 2 ? '♥' : '♠';
  return `<b>${n}</b>${p[n].map(([x, y]) => `<i style="left:${x}%;top:${y}%${y > 50 ? ';--f:180deg' : ''}">${s}</i>`).join('')}<b class="u">${n}</b>`;
}
