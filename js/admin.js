import { db } from './db.js';
import { RULE } from './config.js';
import * as G from './game.js';
import { $, $$, h, esc, num, won, man, mmss, toast, roll, setMuted } from './ui.js';

const PH = [['lobby', '대기'], ['open', '가입'], ['play', '게임'], ['cash', '출금'], ['police', '경찰'], ['leak', '유출'], ['truth', '결과']];
const GO = { lobby: '카지노 열기', open: '게임 시작', play: '출금시키기', cash: '경찰 장면으로', police: '정보 유출 장면으로', leak: '결과 공개' };
const LEAD = { lobby: '학생들이 들어오면 카지노를 여세요.', open: '가입 신청이 오면 승인하세요. 승인하면 학생 폰으로 인증전화가 갑니다.', play: '입금을 승인하고 확률을 조작하세요.', cash: '학생들이 출금을 눌러 먹튀를 당하는 중입니다.', police: '신고 장면을 보고 있습니다.', leak: '팔린 개인정보로 연락이 오는 장면입니다.', truth: '수익과 순위를 크게 띄워 보여 주세요.' };

export async function startAdmin(app) {
  setMuted(true, false);
  const tab = sessionStorage.getItem('jja-host') || Math.random().toString(36).slice(2); sessionStorage.setItem('jja-host', tab);
  let C = await db.get('ctl'), R = null, ST = {}, AD = {}, pinN = null, who = '', drawT = null, sort = 'n';
  if (!C?.sid) await fresh();
  async function fresh(sid = Date.now()) {
    await db.set('st', null); await db.set('adm', null); await db.set('rou', null); await db.set('pub', null);
    C = { sid, phase: 'lobby', hm: 'auto', rm: 'auto', autoJoin: false, autoDep: false, host: tab, min: C?.min || RULE.minutes }; await db.set('ctl', C);
  }
  const ctl = p => { Object.assign(C, p); return db.update('ctl', p); };
  const adm = (u, p) => { AD[u] = { ...AD[u], ...p }; return db.update('adm/' + u, p); };
  const list = () => Object.entries(ST).filter(([, s]) => s?.sid === C.sid && s.nm).map(([u, s]) => ({ u, ...s }));

  app.className = 'v-admin';
  app.innerHTML = `<div class="ad"><header class="ad-top"><h1>관리자</h1><nav class="ad-ph" aria-label="수업 단계">${PH.map(([k, l], i) => `<button data-ph="${k}"><i>${i + 1}</i>${l}</button>`).join('')}</nav><button class="pri next"></button></header>
    <p class="ad-lead"></p>
    <div class="ad-stat"><div class="st big"><span>내가 번 돈</span><b data-s="inc">0</b></div><div class="st"><span>접속</span><b data-s="n">0</b></div><div class="st"><span>학생들 보유머니</span><b data-s="cash">0</b></div><div class="st"><span>베팅 합계</span><b data-s="bet">0</b></div>
      <div class="st time"><span>남은 시간</span><b data-s="time">-</b><div><button data-t="-1">-1분</button><button data-t="1">+1분</button></div></div></div>
    <div class="ad-host" hidden><span>다른 창에서 진행 중입니다.</span><button class="pri take">이 창에서 진행하기</button></div>
    <div class="ad-g"><section class="card q"><div class="hd"><h2>승인할 일</h2><button class="pri all">모두 승인</button></div><div class="auto"><label><input type="checkbox" data-c="autoJoin"> 가입 자동 승인</label><label><input type="checkbox" data-c="autoDep"> 입금 자동 승인</label></div><div class="qs"></div></section>
      <section class="card r"><div class="hd"><h2>룰렛 조작</h2><span class="r-st"></span></div><div class="seg" data-g="rm"><button data-v="auto">자동 시나리오</button><button data-v="fair">조작 안 함</button><button data-v="bait">많이 따게</button><button data-v="house">내가 제일 벌게</button></div>
        <p class="tip">숫자를 누르면 이번 판 공이 그 번호로 갑니다. 아래 금액은 그 번호일 때 내가 버는 돈이에요.</p><div class="grid"></div>
        <div class="r-foot"><label>이 학생이 이기는 번호 <select class="who"></select></label><p class="best"></p></div></section>
      <section class="card l"><div class="hd"><h2>하이로우 조작</h2><b class="hp"></b></div><div class="seg" data-g="hm"><button data-v="auto">자동 시나리오</button><button data-v="fair">조작 안 함</button><button data-v="bait">따게</button><button data-v="squeeze">잃게</button></div>
        <label class="sl">학생이 이길 확률<input type="range" min="0" max="100" class="hpr"></label><p class="ev"></p><p class="tip">자동 시나리오는 처음 30%는 따게, 다음 30%는 원래대로, 마지막 40%는 잃게 합니다. 학생별로 다르게 하려면 아래 표에서 고르세요.</p></section></div>
    <section class="card t"><div class="hd"><h2>학생</h2><div class="sorts"><button data-o="n">번호순</button><button data-o="bank">통장 많은 순</button><button data-o="dep">많이 넣은 순</button></div></div><div class="tw"><table><thead><tr><th>번호</th><th>이름</th><th>상태</th><th>통장</th><th>보유머니</th><th>넣은 돈</th><th>베팅</th><th>하이로우 승패</th><th></th></tr></thead><tbody></tbody></table></div></section>
    <footer class="ad-foot"><button class="show">수익, 순위 크게 띄우기</button><button class="reset">새 반 시작 (기록 모두 지우기)</button></footer></div>`;

  // ---------- 버튼 ----------
  const nextOf = () => PH[PH.findIndex(x => x[0] === C.phase) + 1]?.[0];
  function setPhase(p) {
    if (!p) return; const now = db.now(), u = { phase: p, at: now, host: tab };
    if (p === 'play') { u.startAt = now; u.endAt = now + (C.min || RULE.minutes) * 60000; }
    if (p !== 'play') db.set('rou', { ...(R || { n: 0 }), s: 'off' });
    if (p === 'truth') { const L = G.ranking(list()); L.forEach(s => adm(s.u, { rank: s.rank, rankN: L.length })); }
    ctl(u); draw();
  }
  $('.next').onclick = () => setPhase(nextOf());
  $$('[data-ph]').forEach(b => b.onclick = () => { if (b.dataset.ph !== C.phase && (b.dataset.ph !== 'play' || confirm('게임 단계를 시작할까요? 시간이 처음부터 다시 갑니다.'))) setPhase(b.dataset.ph); });
  $$('[data-t]').forEach(b => b.onclick = () => { if (C.phase === 'play') ctl({ endAt: Math.max(db.now(), C.endAt + b.dataset.t * 60000) }); else ctl({ min: Math.max(1, (C.min || RULE.minutes) + +b.dataset.t) }); clock(); });
  $$('[data-c]').forEach(b => b.onchange = () => { ctl({ [b.dataset.c]: b.checked }); auto(); });
  $$('.seg').forEach(g => $$('button', g).forEach(b => b.onclick = () => { ctl({ [g.dataset.g]: b.dataset.v }); draw(); }));
  $('.hpr').oninput = e => { C.hm = 'custom'; C.hp = e.target.value / 100; paintHilo(); }; $('.hpr').onchange = () => ctl({ hm: 'custom', hp: C.hp });
  $('.who').onchange = e => { who = e.target.value; grid(); };
  $('.all').onclick = () => { for (const [k, s] of reqs()) { if (k === 'join') okJoin(s); if (k === 'dep') adm(s.u, { dep: s.dq.id }); } draw(); };
  $('.take').onclick = () => ctl({ host: tab });
  $('.show').onclick = () => bigShow();
  $('.reset').onclick = async () => { if (!confirm('학생 기록을 모두 지우고 새로 시작할까요? 접속한 학생은 다시 입장해야 합니다.')) return; await fresh(); ST = {}; AD = {}; R = null; draw(); toast('새로 시작했어요.'); };
  $$('[data-o]').forEach(b => b.onclick = () => { sort = b.dataset.o; table(); });
  $('.qs').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = { u: b.dataset.u, ...ST[b.dataset.u] };
    ({ join: () => okJoin(s), dep: () => adm(s.u, { dep: s.dq?.id }), depno: () => adm(s.u, { depNo: s.dq?.id }), wd: () => adm(s.u, { wd: { id: s.wq?.id, ok: true } }), wdno: () => adm(s.u, { wd: { id: s.wq?.id, ok: false } }) })[b.dataset.a](); draw(); };
  $('tbody').addEventListener('change', e => { if (e.target.matches('select')) adm(e.target.dataset.u, { rig: e.target.value }); });
  $('tbody').addEventListener('click', e => { const b = e.target.closest('.kick'); if (b && confirm(`${ST[b.dataset.u].nm} 학생을 내보낼까요?`)) { adm(b.dataset.u, { kick: C.sid }); db.set('st/' + b.dataset.u, null); } });

  const okJoin = s => adm(s.u, { code: String(1000 + Math.floor(Math.random() * 9000)) });
  // 승인했지만 학생 쪽에서 아직 반영되지 않은 요청은 목록에서 뺀다
  const reqs = () => list().flatMap(s => { const a = AD[s.u] || {}, o = [];
    if (s.step === 'wait' && !a.code) o.push(['join', s]); if (s.dq && a.dep !== s.dq.id && a.depNo !== s.dq.id) o.push(['dep', s]); if (s.wq && a.wd?.id !== s.wq.id) o.push(['wd', s]); return o; });
  function auto() { for (const [k, s] of reqs()) { if (k === 'join' && C.autoJoin) okJoin(s); if (k === 'dep' && C.autoDep) adm(s.u, { dep: s.dq.id }); } }

  // ---------- 룰렛 진행 (화면이 가려져도 멈추지 않게 워커 타이머 사용) ----------
  const bets = () => list().filter(s => s.pend && s.pend.n === R?.n).map(s => s.pend.b);
  function rounds() {
    if (C.phase !== 'play') return; const now = db.now();
    if (C.host !== tab) { const stale = R?.s === 'bet' ? now > R.end + 9000 : R?.s === 'spin' ? now > R.spinAt + 21000 : now > C.startAt + 9000 && now < C.endAt; $('.ad-host').hidden = !stale; return; }
    $('.ad-host').hidden = true;
    const start = () => { pinN = null; const n = (R?.n || 0) + 1; put({ n, s: 'bet', end: now + RULE.betSec * 1000, hist: keep(R?.hist) }); };
    if (!R || R.s === 'off') { if (now < C.endAt - 4000) start(); }
    else if (R.s === 'bet' && now > R.end + 900) {
      const rows = G.houseTable(bets()), res = pinN ?? G.pickNumber(G.roulettePolicy(C, now), rows);
      put({ ...R, s: 'spin', res, spinAt: now + 250, hist: { ...keep(R.hist), ['r' + R.n]: res } });
    } else if (R.s === 'spin' && now > R.spinAt + 11000) { if (now < C.endAt - 4000) start(); else put({ ...R, s: 'off' }); }
  }
  const put = r => { R = r; db.set('rou', r); draw(); };
  const keep = o => Object.fromEntries(Object.entries(o || {}).sort((a, b) => b[0].slice(1) - a[0].slice(1)).slice(0, 12));
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),250)'])));
  w.onmessage = () => { rounds(); clock(); };

  // ---------- 그리기 ----------
  function clock() {
    const t = $('[data-s=time]'); if (!t) return; t.textContent = C.phase === 'play' ? (C.endAt > db.now() ? mmss(C.endAt - db.now()) : '끝') : `${C.min || RULE.minutes}분`;
    const left = R?.s === 'bet' ? Math.max(0, Math.ceil((R.end - db.now()) / 1000)) : 0;
    $('.r-st').textContent = C.phase !== 'play' ? '게임 단계에서 돌아갑니다' : R?.s === 'bet' ? `${R.n}번째 판, 마감까지 ${left}초` : R?.s === 'spin' ? `${R.n}번째 판, ${R.res}번으로 가는 중` : '쉬는 중';
    $('.next').classList.toggle('pulse', C.phase === 'play' && C.endAt < db.now()); if (C.hm === 'auto' || !C.hm) paintHilo();
  }
  function draw() { if (drawT) return; drawT = setTimeout(() => { drawT = null; paint(); }, 120); }
  function paint() {
    const L = list(), i = PH.findIndex(x => x[0] === C.phase);
    $$('[data-ph]').forEach((b, j) => { b.classList.toggle('on', j === i); b.classList.toggle('past', j < i); j === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
    $('.next').hidden = !nextOf(); $('.next').textContent = GO[C.phase] || ''; $('.ad-lead').textContent = LEAD[C.phase];
    const sum = f => L.reduce((s, x) => s + (f(x) || 0), 0);
    roll($('[data-s=inc]'), sum(G.incomeOf), 500, won); roll($('[data-s=cash]'), sum(s => s.cash), 500, won); roll($('[data-s=bet]'), sum(s => s.bet), 500, won); $('[data-s=n]').textContent = L.length + '명';
    $$('[data-c]').forEach(b => b.checked = !!C[b.dataset.c]); $$('.seg').forEach(g => $$('button', g).forEach(b => { const on = (C[g.dataset.g] || 'auto') === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }));
    const q = reqs(); $('.all').disabled = !q.some(x => x[0] !== 'wd');
    $('.qs').innerHTML = q.map(([k, s]) => `<div class="req ${k}"><p><b>${s.n}번 ${esc(s.nm)}</b> ${k === 'join' ? `가입 신청 <small>${esc(s.ph)}</small>` : k === 'dep' ? `입금 ${won(s.dq.amt)}` : `출금 ${won(s.wq.amt)}`}</p>${k === 'join' ? `<button data-a="join" data-u="${s.u}">승인하고 전화 걸기</button>` : k === 'dep' ? `<button data-a="dep" data-u="${s.u}">승인</button><button class="sub" data-a="depno" data-u="${s.u}">취소</button>` : `<button data-a="wd" data-u="${s.u}">지급</button><button class="sub" data-a="wdno" data-u="${s.u}">보류</button>`}</div>`).join('') || '<p class="none">지금은 승인할 일이 없어요.</p>';
    const sel = $('.who'); const op = '<option value="">선택 안 함</option>' + L.sort((a, b) => a.c - b.c || a.n - b.n).map(s => `<option value="${s.u}" ${s.u === who ? 'selected' : ''}>${s.n}번 ${esc(s.nm)}</option>`).join(''); if (sel.dataset.h !== op) { sel.dataset.h = op; sel.innerHTML = op; }
    grid(); paintHilo(); table(); clock(); if ($('.showbig')) bigShow(true);
  }
  function grid() {
    const b = bets(), rows = G.houseTable(b), has = b.length > 0, mx = Math.max(...rows.map(r => r.house)), my = ST[who]?.pend?.n === R?.n ? ST[who]?.pend?.b : null;
    $('.grid').innerHTML = rows.map(x => { const w = my && G.payoutOf(my, x.r) > G.stakeOf(my); return `<button data-r="${x.r}" class="${G.colorOf(x.r)} ${pinN === x.r ? 'pin' : ''} ${w ? 'wins' : ''} ${has && x.house === mx ? 'top' : ''}" ${R?.s === 'bet' ? '' : 'disabled'} aria-label="${x.r}번, 내 수익 ${won(x.house)}"><b>${x.r}</b><span class="${x.house < 0 ? 'neg' : ''}">${has ? man(x.house) : '-'}</span></button>`; }).join('');
    $$('.grid button').forEach(e => e.onclick = () => { pinN = pinN === +e.dataset.r ? null : +e.dataset.r; grid(); });
    $('.best').textContent = pinN != null ? `이번 판은 ${pinN}번으로 갑니다. (${rows[pinN].win}명이 땀)` : has ? `베팅 ${b.length}명, ${won(b.reduce((s, x) => s + G.stakeOf(x), 0))}. 제일 많이 버는 번호는 ${rows.filter(r => r.house === mx).slice(0, 6).map(r => r.r).join(', ')}` : '아직 베팅이 없어요.';
  }
  function paintHilo() {
    const p = C.phase === 'play' || (C.hm && C.hm !== 'auto') ? G.hiloP(C, null, db.now()) : G.P.bait, e = $('.hpr'); if (document.activeElement !== e || C.hm !== 'custom') e.value = Math.round(p * 100);
    $('.hp').textContent = Math.round(p * 100) + '%'; const ev = Math.round((1 - p * RULE.hiloX) * 10000);
    $('.ev').textContent = ev >= 0 ? `1만원 걸 때마다 내가 평균 ${num(ev)}원 벌어요.` : `1만원 걸 때마다 내가 평균 ${num(-ev)}원 잃어요. 미끼로만 쓰세요.`;
  }
  const STEP = { form: '가입 전', wait: '승인 대기', code: '인증 중', in: '이용 중' }, SC = { ask: '출금 시도', gone: '먹튀 당함' };
  function table() {
    const tb = $('tbody'); if (tb.contains(document.activeElement) && document.activeElement.matches('select')) return;
    $$('[data-o]').forEach(b => b.classList.toggle('on', b.dataset.o === sort));
    const L = list().sort((a, b) => sort === 'bank' ? b.bank - a.bank : sort === 'dep' ? b.dep - a.dep : a.c - b.c || a.n - b.n);
    tb.innerHTML = L.map(s => { const g = Object.values(s.seg || {}).reduce((x, v) => [x[0] + v[0], x[1] + v[1]], [0, 0]), rig = AD[s.u]?.rig || 'auto';
      return `<tr><td>${s.c}-${s.n}</td><td><b>${esc(s.nm)}</b></td><td>${SC[s.scene] && ['cash', 'police', 'leak', 'truth'].includes(C.phase) ? SC[s.scene] : STEP[s.step]}</td><td>${won(s.bank)}</td><td>${won(s.cash)}</td><td>${won((s.dep || 0) + (s.fee || 0))}</td><td>${won(s.bet)}</td><td>${g[0] ? `${g[0]}번 중 ${g[1]}승` : '-'}</td><td class="act"><select data-u="${s.u}" aria-label="${esc(s.nm)} 하이로우 조작">${[['auto', '전체 설정대로'], ['win', '따게 하기'], ['lose', '잃게 하기']].map(([v, l]) => `<option value="${v}" ${rig === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="kick" data-u="${s.u}">내보내기</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="none">아직 들어온 학생이 없어요.</td></tr>';
  }
  function bigShow(re) {
    const L = G.ranking(list()), inc = L.reduce((s, x) => s + G.incomeOf(x), 0);
    let b = $('.showbig'); if (!b) { if (re) return; b = h('<div class="showbig" role="dialog" aria-label="수익과 순위"><button class="x">닫기</button><div class="bl"><p>관리자가 번 돈</p><b class="inc">0</b><p class="sub"></p></div><div class="br"><h2>통장에 남은 돈 순위</h2><ol></ol></div></div>'); app.append(b); $('.x', b).onclick = () => b.remove(); }
    roll($('.inc', b), inc, re ? 500 : 2600, won); $('.sub', b).textContent = `학생 ${L.length}명이 넣은 돈입니다. 학생들 화면에 있던 보유머니 ${won(L.reduce((s, x) => s + (x.cash || 0), 0))}은 숫자였을 뿐 돈이 아니었습니다.`;
    $('ol', b).innerHTML = L.slice(0, 12).map(s => `<li><i>${s.rank}등</i><b>${s.n}번 ${esc(s.nm)}</b><span>${won(s.bank)}</span></li>`).join('');
  }

  // ---------- 구독 ----------
  db.on('ctl', v => { if (v) { C = { ...v }; draw(); } });
  db.on('rou', v => { if (!v || !R || v.n !== R.n || v.s !== R.s || C.host !== tab) R = v; draw(); });
  db.on('adm', v => { AD = v || {}; draw(); });
  db.on('st', v => { ST = v || {}; auto(); draw(); });
  paint();
}
