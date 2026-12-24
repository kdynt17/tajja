export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const num = n => Math.round(n || 0).toLocaleString('ko-KR');
export const won = n => num(n) + '원';
export const man = n => {
  n = Math.round(n || 0); const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e8) return s + (Math.round(a / 1e7) / 10).toLocaleString('ko-KR') + '억';
  return a >= 1e4 ? s + (Math.round(a / 1e3) / 10).toLocaleString('ko-KR') + '만' : s + num(a);
};
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const digits = s => String(s || '').replace(/\D/g, '');

let toastBox;
export function toast(msg, kind = '') {
  toastBox ||= document.body.appendChild(h('<div id="toasts" role="status" aria-live="polite"></div>'));
  const t = h(`<div class="toast ${kind}">${esc(msg)}</div>`);
  if (kind) toastBox.querySelectorAll('.good,.bad').forEach(x => x.remove());
  toastBox.append(t);
  while (toastBox.children.length > 3) toastBox.firstChild.remove();
  setTimeout(() => t.remove(), 3600);
}

// 숫자가 굴러가며 바뀌는 효과
export function roll(el, to, ms = 500, f = num) {
  const from = +el.dataset.v || 0; el.dataset.v = to;
  if (from === to) { el.textContent = f(to); return; }
  const t0 = performance.now(), id = el._r = {};
  const step = t => {
    if (el._r !== id) return;
    const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
    el.textContent = f(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  setTimeout(() => { if (el._r === id) el.textContent = f(to); }, ms + 80);
}

// 소리는 파일 없이 만들어 쓴다
let ac, muted = false;
try { muted = localStorage.getItem('jja-mute') === '1'; } catch {}
export const isMuted = () => muted;
export const setMuted = (v, keep = true) => { muted = v; if (keep) try { localStorage.setItem('jja-mute', v ? '1' : '0'); } catch {} };
function tone(f, t, d, type = 'sine', g = 0.08) {
  if (muted) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s);
    a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + 0.01); a.gain.exponentialRampToValueAtTime(0.0001, s + d);
    o.connect(a).connect(ac.destination); o.start(s); o.stop(s + d + 0.02);
  } catch {}
}
export const snd = {
  ring() { [0, .09, .18, .27, .36, .45].forEach((t, i) => tone(i % 2 ? 1318 : 1046, t, .1, 'square', .035)); },
  sms() { tone(880, 0, .12); tone(1320, .12, .2); },
  key() { tone(1200, 0, .05, 'triangle', .05); },
  chip() { tone(2100, 0, .05, 'triangle', .06); tone(2700, .03, .05, 'triangle', .05); },
  tick() { tone(1700, 0, .025, 'square', .02); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * .09, .22, 'triangle', .09)); },
  lose() { tone(220, 0, .22, 'sawtooth', .035); tone(165, .16, .3, 'sawtooth', .035); },
  send() { tone(660, 0, .1); tone(990, .08, .16); },
  siren() { for (let i = 0; i < 6; i++) tone(i % 2 ? 640 : 880, i * .38, .38, 'sine', .06); },
};

const I = {
  roulette: '<circle cx="32" cy="32" r="25"/><circle cx="32" cy="32" r="15"/><circle cx="32" cy="32" r="4"/><path d="M32 7v10M32 47v10M7 32h10M47 32h10M14 14l8 8M42 42l8 8M50 14l-8 8M22 42l-8 8"/>',
  cards: '<rect x="10" y="14" width="26" height="36" rx="4" transform="rotate(-10 23 32)"/><rect x="28" y="14" width="26" height="36" rx="4" transform="rotate(9 41 32)"/><path d="M41 24v16M35 30l6-6 6 6"/>',
  baccarat: '<rect x="8" y="18" width="20" height="28" rx="3"/><rect x="36" y="18" width="20" height="28" rx="3"/><path d="M18 26v12M46 26a6 6 0 1 0 0 12"/>',
  slot: '<rect x="8" y="14" width="42" height="38" rx="5"/><path d="M22 14v38M36 14v38M50 26h6v-8"/><circle cx="56" cy="15" r="3"/><path d="M11 33h36"/>',
  ladder: '<path d="M18 8v48M46 8v48M18 18h28M18 32h28M18 46h28"/>',
  ball: '<circle cx="32" cy="32" r="24"/><path d="M32 21l10 7-4 12H26l-4-12zM32 8v13M42 28l12-4M38 40l7 11M26 40l-7 11M22 28L10 24"/>',
  dice: '<rect x="12" y="12" width="40" height="40" rx="8"/><circle cx="23" cy="23" r="3"/><circle cx="41" cy="23" r="3"/><circle cx="32" cy="32" r="3"/><circle cx="23" cy="41" r="3"/><circle cx="41" cy="41" r="3"/>',
  graph: '<path d="M8 54h48M8 54V10M12 48c16 0 26-8 34-30M46 18l-9 2M46 18l3 9"/>',
  lock: '<rect x="14" y="28" width="36" height="26" rx="5"/><path d="M22 28v-8a10 10 0 0 1 20 0v8M32 38v7"/>',
  bank: '<path d="M8 26L32 10l24 16zM14 28v20M26 28v20M38 28v20M50 28v20M8 54h48"/>',
  msg: '<path d="M8 14h48v32H28L16 56V46H8z"/>',
  call: '<path d="M18 8l8 14-6 6c4 8 8 12 16 16l6-6 14 8c0 8-6 12-12 12C24 56 8 40 6 20 6 14 10 8 18 8z"/>',
  sound: '<path d="M10 24v16h10l14 12V12L20 24zM42 24c4 5 4 11 0 16M49 17c8 9 8 21 0 30"/>',
  mute: '<path d="M10 24v16h10l14 12V12L20 24zM42 24l14 16M56 24L42 40"/>',
};
export const icon = (k, c = '') => `<svg class="ic ${c}" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${I[k]}</svg>`;
