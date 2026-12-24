// 게임이 끝난 뒤 이어지는 장면: 출금(먹튀) → 경찰 → 개인정보 유출 → 결과
import { $, $$, h, esc, won, man, num, wait, snd, roll } from './ui.js';

let token = 0;
export const stop = () => { token++; };
const start = () => { const t = ++token; return () => t === token; };
const FEE = 300000;

const tap = (box, label, cls = 'gold big') => new Promise(r => { const b = h(`<button class="${cls}">${esc(label)}</button>`); b.onclick = () => { b.remove(); r(label); }; box.append(b); b.focus({ preventScroll: true }); });
const choose = (box, opts) => new Promise(r => { const g = h('<div class="choices"></div>'); opts.forEach(([l, c]) => { const b = h(`<button class="${c}">${esc(l)}</button>`); b.onclick = () => { g.remove(); r(l); }; g.append(b); }); box.append(g); });

// ---------- 출금 → 먹튀 ----------
export async function cash({ S, app, phone, save, bankTx }) {
  const ok = start();
  if (S.scene === 'gone') return gone(app, S, ok, true);
  app.innerHTML = `<div class="cs"><header class="cs-top"><div class="logo"><b>JJA</b><span>CASINO</span></div><div class="cs-user"><span>${esc(S.nick || S.nm)} 님</span><b class="cash">${num(S.cash)}</b><i>원</i></div></header>
    <main class="cs-main mid-main"><div class="join wd" role="region" aria-live="polite"></div></main></div>`;
  const box = $('.wd');
  const show = (t, b = '') => { box.innerHTML = `<h2>${t}</h2><div class="mid">${b}</div>`; };
  const bar = async (label, to, ms) => {
    show(label, '<div class="bar slow"><i></i></div><p class="pct">0%</p>');
    const i = $('.bar i', box), p = $('.pct', box), t0 = performance.now();
    while (ok()) { const k = Math.min(1, (performance.now() - t0) / ms), v = Math.round(to * (1 - (1 - k) ** 2)); if (!i.isConnected) return; i.style.width = v + '%'; p.textContent = v + '%'; if (k >= 1) break; await wait(60); }
  };
  if (S.cash > 0) {
    show('베팅이 마감됐어요', `<p>보유머니</p><p class="huge">${won(S.cash)}</p><p>쏙뱅크 ${esc(S.acc)}</p>`);
    await tap(box, '전액 출금하기'); if (!ok()) return; save({ scene: 'ask' }, true);
    await bar('은행으로 보내는 중', 99, 5200); if (!ok()) return; await wait(2600); if (!ok()) return;
    show('서버 점검 중입니다', '<p>이용에 불편을 드려 죄송합니다. 잠시 후 다시 시도해 주세요.</p>'); snd.lose();
    await tap(box, '다시 시도하기'); if (!ok()) return;
    await bar('다시 확인하는 중', 100, 2600); if (!ok()) return;
    for (let i = 0; i < 2; i++) {
      const fee = Math.min(FEE, S.bank);
      show(i ? '입금자 정보가 일치하지 않습니다' : '출금 수수료를 먼저 보내 주세요', i ? '<p>같은 금액을 한 번 더 보내 주시면 모두 합쳐서 돌려드립니다.</p>' : `<p>본인 확인용 수수료입니다. 확인되면 <b>${won(S.cash + fee)}</b>을 한 번에 돌려드립니다.</p>`);
      const c = await choose(box, [...(fee > 0 ? [[`${won(fee)} 보내기`, 'gold big']] : []), ['고객센터에 물어보기', 'ghost big']]); if (!ok()) return;
      if (!c.includes('보내기')) break;
      const sent = await phone.send({ to: 'JJA 카지노 수수료 계좌로', amt: fee }); if (!ok()) return;
      if (!sent) break;
      bankTx('JJA 수수료', -fee, { fee: (S.fee || 0) + fee });
      await bar('수수료 확인 중', 100, 3000); if (!ok()) return;
    }
  } else {
    show('출금할 돈이 없어요', '<p>보유머니</p><p class="huge">0원</p>');
    save({ scene: 'ask' }, true); await tap(box, '고객센터에 물어보기'); if (!ok()) return;
  }
  // 고객센터
  show('고객센터', '<div class="chat" role="log"></div>'); const chat = $('.chat', box);
  const say = async (t, me, ms = 1700) => {
    if (!me) { const d = h('<p class="dots"><i></i><i></i><i></i></p>'); chat.append(d); chat.scrollTop = 1e5; await wait(ms); d.remove(); }
    if (!ok()) return; chat.append(h(`<p class="${me === 'sys' ? 'sys' : me ? 'me' : ''}">${esc(t)}</p>`)); chat.scrollTop = 1e5; if (!me) snd.key(); await wait(me ? 900 : 700);
  };
  const talk = S.cash > 0
    ? [['출금이 안 돼요. 언제 들어와요?', 1], ['회원님은 비정상 베팅이 감지되어 출금이 제한되었습니다.'], ['그냥 게임만 했는데요. 제 돈 돌려주세요.', 1], ['규정상 어렵습니다.', 0, 2200], ['그럼 경찰에 신고할게요.', 1], ['하세요 ㅋㅋ 회원님도 도박하셨잖아요.', 0, 2600], ['상담원이 대화방을 나갔습니다.', 'sys']]
    : [['돈을 다 잃었어요. 조금만 돌려주시면 안 돼요?', 1], ['충전하시면 바로 이어서 하실 수 있습니다.'], ['더 넣을 돈이 없어요.', 1], ['친구나 부모님 카드도 됩니다.', 0, 2400], ['그건 안 돼요. 제 돈 돌려주세요.', 1], ['상담원이 대화방을 나갔습니다.', 'sys']];
  for (const [t, me, ms] of talk) { await say(t, me, ms); if (!ok()) return; }
  await wait(1500); if (!ok()) return;
  save({ scene: 'gone', lostCash: S.cash }, true); gone(app, S, ok);
}
async function gone(app, S, ok, quick) {
  app.className = 'v-gone';
  app.innerHTML = `<section class="gone"><div class="gone-ic" aria-hidden="true">:(</div><h1>사이트에 연결할 수 없음</h1><p>jja-casino.example 에서 응답하는 데 시간이 너무 오래 걸립니다.</p><p class="code">ERR_CONNECTION_TIMED_OUT</p><div class="gone-sum" hidden></div></section>`;
  if (!quick) await wait(2600); if (!ok()) return;
  const real = S.dep + (S.fee || 0), b = $('.gone-sum'); b.hidden = false;
  b.innerHTML = `<p>사라진 보유머니 <b>${won(S.cash)}</b></p><p>내 통장에서 나간 돈 <b>${won(real)}</b></p><p class="look">선생님을 봐 주세요.</p>`;
}

// ---------- 경찰 ----------
const officer = `<svg viewBox="0 0 320 360" class="cop" aria-hidden="true">
  <path d="M40 360c0-92 44-132 120-132s120 40 120 132z" fill="#1d2f55"/><path d="M126 232l34 38 34-38-8-26h-52z" fill="#e6b48f"/>
  <path d="M112 236l48 46-20 26-44-58zM208 236l-48 46 20 26 44-58z" fill="#c9d6ea"/><path d="M152 282h16l8 60-16 18-16-18z" fill="#101b33"/>
  <path d="M100 118c0-40 26-62 60-62s60 22 60 62v30c0 42-28 74-60 74s-60-32-60-74z" fill="#f0c4a0"/>
  <path d="M100 150c-12-2-14-30 0-32zM220 150c12-2 14-30 0-32z" fill="#e6b48f"/>
  <path d="M78 92c4-44 44-68 82-68s78 24 82 68c-22-10-52-14-82-14s-60 4-82 14z" fill="#1d2f55"/><path d="M84 92c24-12 50-16 76-16s52 4 76 16l-6 20c-20-8-44-11-70-11s-50 3-70 11z" fill="#101b33"/>
  <path d="M160 34l7 12 14 3-9 11 1 14-13-5-13 5 1-14-9-11 14-3z" fill="#e7b94a"/>
  <path d="M120 128l30 6M200 128l-30 6" stroke="#3a2418" stroke-width="7" stroke-linecap="round"/><circle cx="138" cy="146" r="5.5" fill="#22150e"/><circle cx="182" cy="146" r="5.5" fill="#22150e"/>
  <path d="M160 150l-6 24h12" fill="none" stroke="#c98f68" stroke-width="4" stroke-linecap="round"/><path d="M142 194h36" stroke="#8a4a32" stroke-width="5" stroke-linecap="round"/>
  <path d="M206 292l18-8 18 8v16c0 14-10 22-18 26-8-4-18-12-18-26z" fill="#e7b94a"/><rect x="76" y="296" width="44" height="12" rx="3" fill="#c9d6ea"/></svg>`;

export async function police({ S, app }) {
  const ok = start();
  app.innerHTML = '<section class="pol"><div class="pol-box" aria-live="polite"></div></section>'; const box = $('.pol-box');
  box.innerHTML = '<h1>먹튀를 당했습니다. 어떻게 할까요?</h1>';
  const c = await choose(box, [['112에 신고한다', 'blue big'], ['그냥 넘어간다', 'line big']]); if (!ok()) return;
  const say = async (t, me, ms) => { $('.chat', box).append(h(`<p class="${me ? 'me' : ''}">${esc(t)}</p>`)); $('.chat', box).scrollTop = 1e5; await wait(ms || 1900); };
  if (c.startsWith('112')) {
    box.innerHTML = '<h1>112</h1><div class="chat lightc" role="log"></div>'; snd.key();
    const amt = S.dep + (S.fee || 0);
    for (const [t, me] of [['경찰입니다. 무슨 일이세요?'], [`사이트에서 제 돈${amt ? ` ${won(amt)}` : ''}을 안 돌려줘요.`, 1], ['어떤 사이트인가요?'], ['…카지노 사이트요.', 1], ['불법 도박 사이트네요.'], ['그럼 신고하신 분도 거기서 도박을 하신 거죠?']]) { await say(t, me); if (!ok()) return; }
  } else {
    box.innerHTML = '<h1>한 달 뒤</h1><p class="lead">사이트 운영자가 붙잡혔습니다. 서버에서 회원 명단이 나왔습니다.</p><div class="ledger"></div>';
    const L = $('.ledger', box);
    for (const t of ['010-0000-**** · 김**', '010-0000-**** · 박**', `${S.ph} · ${S.nm}`]) { await wait(900); if (!ok()) return; L.append(h(`<p class="${t.includes(S.nm) ? 'mine' : ''}">${esc(t)}</p>`)); snd.key(); }
    await wait(2000); if (!ok()) return;
  }
  app.innerHTML = `<section class="pol siren"><i class="lamp a"></i><i class="lamp b"></i><div class="arrest">${officer}<div class="paper"><p class="stamp">조사 대상</p><h1>${esc(S.nm)} 학생, 같이 가시죠.</h1>
    <dl><dt>혐의</dt><dd>도박</dd><dt>베팅한 횟수</dt><dd>${num(S.plays)}번</dd><dt>베팅한 돈</dt><dd>${won(S.bet)}</dd><dt>계좌 이체 기록</dt><dd>${S.depN ? `${S.depN}건, ${won(S.dep)}` : '가입할 때 낸 이름, 번호, 계좌'}</dd></dl></div></div>
    <div class="pol-more" hidden></div></section>`; snd.siren();
  await wait(4200); if (!ok()) return;
  const m = $('.pol-more'); m.hidden = false;
  m.innerHTML = `<h2>돈을 빼앗긴 피해자인데, 도박을 한 사람이기도 합니다.</h2><ul>
    <li><b>도박죄</b> 1천만 원 이하 벌금 <small>형법 제246조</small></li><li><b>불법 스포츠도박</b> 5년 이하 징역 또는 5천만 원 이하 벌금 <small>국민체육진흥법 제48조</small></li>
    <li><b>만 14세 미만</b> 형사처벌 대신 소년부로 넘겨져 보호처분을 받을 수 있음</li></ul>
    <p class="hope">그래도 숨기는 게 제일 위험합니다. 스스로 말하고 상담과 치료를 받으면 경찰이 그 점을 고려합니다. 신고는 112, 도박 상담은 1336.</p>`;
}

// ---------- 개인정보 유출 ----------
export async function leak({ S, app, phone }) {
  const ok = start();
  app.innerHTML = `<section class="leak"><div class="leak-l"><h1>내 정보가 팔리고 있습니다</h1><p class="lead">가입할 때 적은 이름, 전화번호, 계좌번호. '전체 동의'도 직접 눌렀습니다.</p>
    <div class="market"><h3>회원 DB 판매방</h3><div class="rows" role="log"></div></div><div class="act" aria-live="polite"></div></div></section>`;
  const rows = $('.rows'), act = $('.act');
  const row = (t, mine) => { rows.append(h(`<p class="${mine ? 'mine' : ''}">${t}</p>`)); };
  row('도박 사이트 회원 명단 팝니다. 이름, 번호, 계좌 다 있음'); await wait(1300); if (!ok()) return;
  row('김** / 010-0000-**** / 1000-****'); await wait(500); if (!ok()) return; row('이** / 010-0000-**** / 1000-****'); await wait(900); if (!ok()) return;
  row(`${esc(S.nm)} / ${esc(S.ph)} / ${esc(S.acc)}`, true); snd.sms(); await wait(1500); if (!ok()) return; row('구매 완료. 바로 작업 들어감'); await wait(1400); if (!ok()) return;

  const note = t => { act.replaceChildren(h(`<p class="note">${t}</p>`)); };
  const next = l => tap(act, l, 'dark big');
  // 1. 보이스피싱
  await phone.call({ from: '02-0000-0112', sub: '모르는 번호', lines: [{ t: `${S.nm} 씨 맞으시죠?`, ms: 1500 }, { t: '검찰 수사관입니다.', ms: 1300 }, { t: `쏙뱅크 ${S.acc}, 본인 계좌 맞죠?`, ms: 1900 }, { t: '이 계좌가 범죄에 쓰였습니다.', ms: 1500 }, { t: '지금 부모님께 말하면 같이 처벌받습니다.', ms: 1700 }, { t: '돈을 안전한 계좌로 옮기세요.', ms: 700 }] });
  if (!ok()) return;
  note('<b>보이스피싱.</b> 처음 거는 전화인데 내 이름과 계좌번호를 이미 알고 있습니다. 그래서 속습니다.'); await next('다음 연락 보기'); if (!ok()) return;
  // 2. 대리입금
  phone.sms('급전 도우미', `${S.nm}님 돈 필요하죠? 10만원 바로 빌려드림. 3일 뒤 15만원. 학생 가능, 부모님 몰래 가능.`, 'bad'); await wait(2200); if (!ok()) return;
  note('<b>대리입금.</b> 도박한 학생 명단이라서 돈이 급할 거라는 것도 압니다. 갚지 못하면 협박이 시작됩니다.'); await next('다음 연락 보기'); if (!ok()) return;
  // 3. 통장묶기
  phone.addTx({ w: '모르는 사람', a: 300000 }); await wait(2600); if (!ok()) return;
  phone.sms('쏙뱅크', '사기 이용 계좌로 신고되어 고객님의 계좌가 지급정지 되었습니다.', 'bank'); await wait(2400); if (!ok()) return;
  phone.freeze(); snd.lose(); await wait(2600); if (!ok()) return;
  phone.sms('모르는 번호', '통장 막혔지? 풀고 싶으면 50만원 보내.', 'bad'); await wait(1800); if (!ok()) return;
  note('<b>통장묶기.</b> 계좌번호만 알면 됩니다. 누가 30만 원을 넣고 사기 계좌라고 신고하면, 내 계좌가 통째로 멈춥니다.'); await next('마지막으로 확인하기'); if (!ok()) return;
  phone.up(false);
  act.innerHTML = `<div class="sum3"><p><b>이름</b> 전화 사기에 쓰임</p><p><b>전화번호</b> 협박 문자가 계속 옴</p><p><b>계좌번호</b> 통장이 막히고, 범죄 돈이 거쳐 감</p></div><p class="note">오늘은 가상 번호였습니다. 진짜 번호를 적었다면 이런 연락이 내 휴대폰으로 올 수 있습니다.</p>`;
}

// ---------- 결과 공개 ----------
export function truth(ctx) {
  const { S, app } = ctx;
  start();
  const put = S.dep + (S.fee || 0), seg = [0, 1, 2].map(i => S.seg?.['s' + i]).map(v => v && v[0] ? { n: v[0], w: Math.round(v[1] / v[0] * 100), p: Math.round(v[2] / v[0] * 100) } : null);
  const T = ['처음', '중간', '끝'];
  app.innerHTML = `<section class="tr"><header><h1>JJA는 '짜고 치는'의 줄임말입니다</h1><p>${esc(S.c)}반 ${esc(S.n)}번 ${esc(S.nm)}</p></header>
    <div class="tr-g"><div class="rcp"><h2>이용 영수증</h2><dl>
      <dt>사이트에 넣은 돈</dt><dd>${won(S.dep)}</dd>${S.fee ? `<dt>가짜 수수료</dt><dd>${won(S.fee)}</dd>` : ''}<dt>베팅한 횟수</dt><dd>${num(S.plays)}번</dd><dt>베팅한 돈 합계</dt><dd>${won(S.bet)}</dd>
      <dt>제일 많았을 때 보유머니</dt><dd>${won(S.maxc)}</dd><dt>돌려받은 돈</dt><dd>${won(S.out)}</dd></dl>
      <div class="rcp-t"><span>통장에 남은 돈</span><b>${won(S.bank)}</b></div>
      <p class="rcp-n">${put === 0 ? '통장에서 한 푼도 넣지 않았어요. 넣지 않은 사람만 지켰습니다.' : `넣은 ${won(put)}은 전부 관리자가 가져갔습니다.`}</p><div class="rk"></div></div>
    <div class="tr-r"><div class="box"><h2>내 돈의 움직임</h2>${line(S.hist, S.bank)}<p class="cap">통장과 보유머니를 합친 금액. 마지막은 사이트가 사라진 순간입니다.</p></div>
      <div class="box"><h2>관리자가 맞춰 둔 내 하이로우 승률</h2>${seg.some(Boolean) ? `<div class="sg">${seg.map((s, i) => `<div><span>${T[i]}</span><div class="sgb"><i style="height:${s ? s.p : 0}%"></i></div><b>${s ? s.p + '%' : '안 함'}</b>${s ? `<small>${s.n}번 중 ${s.w}% 이김</small>` : ''}</div>`).join('')}</div><p class="cap">조작이 없어도 이길 확률은 44%입니다. 처음부터 지는 게임이에요.</p>` : '<p class="cap">하이로우를 하지 않았어요. 룰렛도 관리자가 멈출 번호를 고를 수 있었습니다.</p>'}</div>
      <div class="box lies"><h2>전부 가짜였습니다</h2><ul><li>실시간 출금 현황: 프로그램이 지어낸 글</li><li>출금 1분: 처음부터 줄 생각이 없던 버튼</li><li>꽁머니 10만원: 내 정보를 받아 내는 미끼</li></ul></div></div></div>
    <footer><b>혼자 끙끙대지 않아도 됩니다.</b><span>도박 상담 1336</span><span>학교폭력, 협박 신고 117</span><span>담임선생님, Wee클래스, 학교전담경찰관</span></footer></section>`;
  const rk = () => { const e = $('.rk'); if (e && ctx.A.rank) e.innerHTML = `<p>통장에 남은 돈 순위 <b>${ctx.A.rank}등</b> <span>/ ${ctx.A.rankN}명</span></p>`; };
  rk(); const t = setInterval(() => { if (!$('.rk')) return clearInterval(t); rk(); }, 800);
}
function line(a, end) {
  a = a?.length ? [...a] : [1100000]; if (a.length < 2) a.push(a[0]);
  const W = 520, H = 170, max = Math.max(...a, 1100000) * 1.05, x = i => 8 + i / a.length * (W - 20), y = v => H - 14 - v / max * (H - 30);
  const pts = a.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  return `<svg viewBox="0 0 ${W} ${H}" class="ln" role="img" aria-label="내 돈 그래프"><path d="M8 ${y(1000000)}H${W - 8}" class="base"/><text x="8" y="${y(1000000) + 17}">시작한 통장 100만원</text><polyline points="${pts.join(' ')}"/><path class="end" d="M${pts.at(-1).replace(',', ' ')}V${y(end)}"/><circle cx="${x(a.length - 1)}" cy="${y(end)}" r="5"/></svg>`;
}
