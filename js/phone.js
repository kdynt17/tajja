// 화면 오른쪽 아래에 올라오는 가상 휴대폰
import { $, h, esc, won, icon, snd, wait } from './ui.js';

export function createPhone(getS) {
  const el = h(`<aside id="phone" class="down" aria-label="가상 휴대폰"><div class="ph-body">
    <button class="ph-top" aria-label="휴대폰 올리기/내리기"><span class="ph-owner"></span><i></i><span class="ph-badge" hidden></span></button>
    <div class="ph-scr"></div><button class="ph-homebtn" aria-label="홈 화면"></button></div></aside>`);
  document.body.append(el);
  const scr = $('.ph-scr', el), badge = $('.ph-badge', el);
  let msgs = [], unread = 0, view = 'home', ringT = null, endCall = null, frozen = false, extraTx = [];

  const mark = () => { badge.hidden = !unread; badge.textContent = unread; };
  const up = v => { el.classList.toggle('down', !v); };
  const draw = html => { scr.innerHTML = html; };
  // 통화 중에는 내릴 수만 없다. 내려가 있으면 언제든 올릴 수 있다
  $('.ph-top', el).onclick = () => { const down = el.classList.contains('down'); if (down || view !== 'call') up(down); };
  $('.ph-homebtn', el).onclick = () => { if (!['call', 'send'].includes(view)) home(); };

  function home() {
    const S = getS(); if (!S) return;
    view = 'home';
    draw(`<div class="ph-home">
      <p class="ph-name">${esc(S.c)}반 ${esc(S.n)}번 ${esc(S.nm)}의 폰</p>
      <div class="ph-card"><span>내 번호</span><b>${esc(S.ph)}</b><span>쏙뱅크 계좌번호</span><b>${esc(S.acc)}</b></div>
      <div class="ph-apps">
        <button data-a="bank" class="a-bank">${icon('bank')}<span>쏙뱅크</span></button>
        <button data-a="msg" class="a-msg">${icon('msg')}<span>문자${unread ? ` <em>${unread}</em>` : ''}</span></button>
      </div></div>`);
    $('[data-a=bank]', scr).onclick = bank;
    $('[data-a=msg]', scr).onclick = inbox;
  }
  function bank() {
    const S = getS(); view = 'bank';
    const tx = [...extraTx, ...(S.tx || [])].slice(0, 7);
    draw(`<div class="ph-bank ${frozen ? 'frozen' : ''}"><h4>쏙뱅크</h4>
      <p class="ph-acc">${esc(S.nm)} ${esc(S.acc)}</p><p class="ph-bal">${won(S.bank + extraTx.reduce((s, t) => s + t.a, 0))}</p>
      ${frozen ? '<p class="ph-frz">사기 이용 계좌로 신고되어 입금, 출금, 이체가 모두 정지되었습니다.</p>' : ''}
      <ul>${tx.map(t => `<li><span>${esc(t.w)}</span><b class="${t.a > 0 ? 'in' : ''}">${t.a > 0 ? '+' : ''}${won(t.a)}</b></li>`).join('') || '<li class="none">아직 거래 내역이 없어요.</li>'}</ul></div>`);
  }
  function inbox() {
    view = 'msg'; unread = 0; mark();
    draw(`<div class="ph-msgs"><h4>문자</h4>${msgs.map(m => `<div class="sms ${m.k || ''}"><b>${esc(m.f)}</b><p>${esc(m.t)}</p></div>`).join('') || '<p class="none">받은 문자가 없어요.</p>'}</div>`);
  }
  function sms(f, t, k = '', open = true) {
    msgs.unshift({ f, t, k }); msgs = msgs.slice(0, 12); unread++; mark(); snd.sms();
    if (view !== 'call' && view !== 'send') { if (open) { inbox(); up(true); } else if (view === 'home') home(); }
    buzz(500);
  }
  function buzz(ms) { el.classList.add('buzz'); setTimeout(() => ringT || el.classList.remove('buzz'), ms); }

  // 전화가 걸려 온다. lines: 받은 뒤 한 줄씩 나오는 말
  function call({ from, sub = '', lines, decline = false, hold = false }) {
    return new Promise(done => {
      view = 'call'; up(true); el.classList.add('buzz');
      const ring = () => snd.ring(); ring(); clearInterval(ringT); ringT = setInterval(ring, 1300);
      const stop = () => { clearInterval(ringT); ringT = null; el.classList.remove('buzz'); };
      draw(`<div class="ph-call ringing"><p>전화가 왔어요</p><h4>${esc(from)}</h4><p>${esc(sub)}</p>
        <div class="ph-callbtn">${decline ? '<button class="no" aria-label="거절">거절</button>' : ''}<button class="yes" aria-label="받기">${icon('call')}<span>받기</span></button></div></div>`);
      const end = endCall = r => { endCall = null; stop(); view = 'home'; if (!hold) home(); done(r); };
      if (decline) $('.no', scr).onclick = () => end('no');
      $('.yes', scr).onclick = async () => {
        stop(); snd.key();
        draw(`<div class="ph-call"><h4>${esc(from)}</h4><div class="ph-lines"></div><button class="hang" hidden>끊기</button></div>`);
        const box = $('.ph-lines', scr);
        for (const l of lines) { box.append(h(`<p class="${l.me ? 'me' : ''} ${l.big ? 'big' : ''}">${esc(l.t || l)}</p>`)); box.scrollTop = 1e5; await wait(l.ms || 1500); }
        const b = $('.hang', scr); if (!b) return done('yes');
        b.hidden = false; b.onclick = () => end('yes');
      };
    });
  }

  // 송금: "보낼까요?" → 보내기 → 뿅
  function send({ to, amt }) {
    return new Promise(done => {
      const S = getS(); view = 'send'; up(true);
      draw(`<div class="ph-send"><h4>쏙뱅크</h4><p>${esc(to)}</p><p class="amt">${won(amt)}</p><p>보낼까요?</p>
        <p class="left">보낸 뒤 잔액 ${won(S.bank - amt)}</p><button class="go">보내기</button><button class="cancel">취소</button></div>`);
      $('.cancel', scr).onclick = () => { view = 'home'; home(); up(false); done(false); };
      $('.go', scr).onclick = async () => {
        snd.send();
        draw(`<div class="ph-send done"><div class="coins">${'<i></i>'.repeat(7)}</div><p class="amt">${won(amt)}</p><p>보냈어요</p></div>`);
        done(true); await wait(1500); if (view === 'send') { bank(); } setTimeout(() => view === 'bank' && !frozen && up(false), 1800);
      };
    });
  }
  return {
    hang() { if (view === 'call') endCall?.('yes'); }, // 끊기를 안 눌러도 통화를 끝낸다
    el, home, bank, inbox, sms, call, send, up,
    refresh() { const S = getS(); if (!S) return; $('.ph-owner', el).textContent = innerWidth < 641 ? `${S.ph} / ${S.acc}` : `${S.nm}의 폰`; if (view === 'home') home(); if (view === 'bank') bank(); },
    freeze(tx) { frozen = true; if (tx) extraTx.unshift(tx); bank(); up(true); buzz(900); },
    addTx(tx) { extraTx.unshift(tx); bank(); up(true); buzz(500); snd.sms(); },
    center(v) { el.classList.toggle('center', v); },
    hide(v) { el.hidden = v; },
    destroy() { clearInterval(ringT); el.remove(); },
  };
}
