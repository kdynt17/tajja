import { connect, db } from './db.js';
import { ADMIN, GRADE } from './config.js';
import { $, esc, digits } from './ui.js';
import { startStudent } from './student.js';
import { face } from './student.js';

const app = $('#app');
const mem = { get() { try { return JSON.parse(sessionStorage.getItem('jja-me')); } catch { return null; } }, set(v) { try { v ? sessionStorage.setItem('jja-me', JSON.stringify(v)) : sessionStorage.removeItem('jja-me'); } catch {} } };

function login(msg = '') {
  app.className = 'v-login';
  app.innerHTML = `<section class="log"><div class="log-art" aria-hidden="true"><div class="cd r">${face(5)}</div><div class="cd b">${face(8)}</div></div>
    <form class="log-form"><h1>${GRADE}학년 입장</h1><p>반, 번호, 이름을 적고 들어오세요.</p>
      <div class="row"><label>반<input name="c" inputmode="numeric" maxlength="2" required autocomplete="off"></label><label>번호<input name="n" inputmode="numeric" maxlength="2" required autocomplete="off"></label></div>
      <label>이름<input name="nm" maxlength="10" required autocomplete="off"></label><p class="err" role="alert">${esc(msg)}</p><button class="gold big">입장하기</button></form></section>`;
  const f = $('form'), err = $('.err'); f.c.focus();
  f.onsubmit = async e => {
    e.preventDefault();
    const me = { c: +digits(f.c.value), n: +digits(f.n.value), nm: f.nm.value.trim().replace(/\s+/g, '') };
    if (!me.c || !me.n || !me.nm) { err.textContent = '반, 번호, 이름을 모두 적어 주세요.'; return; }
    const b = $('button', f); b.disabled = true;
    try { await enter(me); } catch (x) { console.error(x); err.textContent = '연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'; b.disabled = false; }
  };
}
async function enter(me) {
  if (me.c === ADMIN.c && me.n === ADMIN.n && me.nm === ADMIN.nm) { mem.set(me); return adminGate(); }
  const ctl = await db.get('ctl');
  if (!ctl?.sid) { const b = $('form button'); if (b) b.disabled = false; $('.err') && ($('.err').textContent = '아직 수업이 열리지 않았어요. 선생님이 먼저 들어와야 해요.'); if (!$('form')) login(); return; }
  if (me.n > 45 || me.c > 20) { const b = $('form button'); if (b) b.disabled = false; $('.err').textContent = '반과 번호를 다시 확인해 주세요.'; return; }
  mem.set(me); await startStudent(app, me, ctl.sid, m => { mem.set(null); login(m || '수업이 새로 시작됐어요. 다시 입장해 주세요.'); });
}
async function adminGate() {
  const go = async () => (await import('./admin.js')).startAdmin(app);
  if (await db.get('admins/' + db.uid).catch(() => null)) return go();
  app.className = 'v-login';
  app.innerHTML = `<section class="log"><form class="log-form"><h1>관리자 확인</h1><p>처음이면 여기서 비밀번호를 정하세요. 학생이 선생님 이름으로 들어오는 걸 막아 줍니다. 이 컴퓨터에서는 다시 묻지 않아요.</p>
    <label>관리자 비밀번호 (4자 이상)<input name="pin" type="password" minlength="4" maxlength="40" required autocomplete="off"></label><p class="err" role="alert"></p><button class="gold big">들어가기</button><button type="button" class="link">처음으로</button></form></section>`;
  const f = $('form'); f.pin.focus(); $('.link').onclick = () => { mem.set(null); login(); };
  f.onsubmit = async e => {
    e.preventDefault(); const pin = f.pin.value; if (pin.length < 4) { $('.err').textContent = '4자 이상으로 적어 주세요.'; return; }
    await db.set('secret/pin', pin).catch(() => {}); // 이미 정해져 있으면 거부된다
    try { await db.set('admins/' + db.uid, pin); go(); } catch { $('.err').textContent = '비밀번호가 달라요.'; f.pin.value = ''; f.pin.focus(); }
  };
}

(async () => {
  try {
    await connect();
    if (!db.live) $('#edu').textContent += ' (연습 모드)';
    const me = mem.get(); login(); if (me) await enter(me);
  } catch (e) { console.error(e); app.innerHTML = `<section class="log"><div class="log-form"><h1>연결하지 못했어요</h1><p>인터넷 연결과 js/config.js 의 Firebase 설정을 확인하세요.</p><p class="err">${esc(e.code || e.message)}</p></div></section>`; }
})();
