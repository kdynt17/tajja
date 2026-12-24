// 데이터 저장소. firebaseConfig 가 있으면 Firebase, 없으면 같은 브라우저 안에서만 도는 연습 모드.
import { firebaseConfig } from './config.js';

export let db;
export async function connect() {
  db = firebaseConfig ? await fire() : local();
  return db;
}

async function fire() {
  const F = await import('../vendor/firebase.js');
  const app = F.initializeApp(firebaseConfig);
  const auth = F.getAuth(app);
  await auth.authStateReady();
  const user = auth.currentUser || (await F.signInAnonymously(auth)).user;
  const d = F.getDatabase(app);
  const at = p => F.ref(d, 'jja/' + p);
  let off = 0;
  F.onValue(F.ref(d, '.info/serverTimeOffset'), s => { off = s.val() || 0; });
  return {
    live: true, uid: user.uid,
    now: () => Date.now() + off,
    on: (p, cb, err) => F.onValue(at(p), s => cb(s.val()), e => err?.(e)),
    get: async p => (await F.get(at(p))).val(),
    set: (p, v) => F.set(at(p), v),
    update: (p, v) => F.update(at(p), v),
    onLink: cb => F.onValue(F.ref(d, '.info/connected'), s => cb(!!s.val())),
  };
}

function local() {
  // 탭끼리 서로의 기록을 덮어쓰지 않도록 학생마다 칸을 나눠 저장한다 (예: jja-p/st/학생id)
  const PRE = 'jja-p/', DEEP = ['st', 'adm', 'admins', 'secret'];
  let uid = sessionStorage.getItem('jja-uid');
  if (!uid) sessionStorage.setItem('jja-uid', uid = 'p' + Math.random().toString(36).slice(2, 12));
  const one = k => { try { return JSON.parse(localStorage.getItem(PRE + k)); } catch { return null; } };
  const keys = p => Object.keys(localStorage).filter(k => k.startsWith(PRE + p + '/')).map(k => k.slice(PRE.length));
  const read = p => {
    if (!DEEP.includes(p)) return one(p);
    const o = Object.fromEntries(keys(p).map(k => [k.slice(p.length + 1), one(k)])); return Object.keys(o).length ? o : null;
  };
  const subs = new Set();
  const fire1 = s => { const j = JSON.stringify(read(s.p)); if (j !== s.last) { s.last = j; s.cb(JSON.parse(j)); } };
  const notify = () => [...subs].forEach(fire1);
  const write = (p, v) => {
    if (v === null) { keys(p).forEach(k => localStorage.removeItem(PRE + k)); localStorage.removeItem(PRE + p); }
    else localStorage.setItem(PRE + p, JSON.stringify(v));
    queueMicrotask(notify);
  };
  addEventListener('storage', notify);
  return {
    live: false, uid,
    now: () => Date.now(),
    on: (p, cb) => { const s = { p, cb }; subs.add(s); queueMicrotask(() => subs.has(s) && fire1(s)); return () => subs.delete(s); },
    get: async p => read(p),
    set: async (p, v) => {
      // 관리자 비밀번호 규칙을 연습 모드에서도 똑같이 흉내 낸다
      if (p === 'secret/pin' && read(p)) throw new Error('denied');
      if (p.startsWith('admins/') && v !== read('secret/pin')) throw new Error('denied');
      write(p, v);
    },
    update: async (p, v) => { const o = { ...read(p), ...v }; for (const k in o) if (o[k] === null) delete o[k]; write(p, o); },
    onLink: cb => (cb(true), () => {}),
  };
}
