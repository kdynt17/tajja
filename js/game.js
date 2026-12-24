// 화면과 상관없는 계산만 모아 둔 파일
import { RULE } from './config.js';

export const WHEEL = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
const RED = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
export const colorOf = n => n === 0 ? 'g' : RED.has(n) ? 'r' : 'b';

const range = (a, b) => n => n >= a && n <= b;
export const BETS = {
  d1:   { l: '1~12',  x: 3, hit: range(1, 12) },
  d2:   { l: '13~24', x: 3, hit: range(13, 24) },
  d3:   { l: '25~36', x: 3, hit: range(25, 36) },
  low:  { l: '1~18',  x: 2, hit: range(1, 18) },
  even: { l: '짝수',  x: 2, hit: n => n > 0 && n % 2 === 0 },
  red:  { l: '빨강',  x: 2, hit: n => RED.has(n) },
  black:{ l: '검정',  x: 2, hit: n => n > 0 && !RED.has(n) },
  odd:  { l: '홀수',  x: 2, hit: n => n % 2 === 1 },
  high: { l: '19~36', x: 2, hit: range(19, 36) },
};
export const betOf = k => BETS[k] || { l: k.slice(1) + '번', x: 36, hit: r => r === +k.slice(1) };
export const stakeOf = b => Object.values(b || {}).reduce((s, a) => s + a, 0);
export const payoutOf = (b, r) => Object.entries(b || {}).reduce((s, [k, a]) => s + (betOf(k).hit(r) ? a * betOf(k).x : 0), 0);

// 모든 학생의 베팅을 받아 "공이 r번에 들어가면 관리자가 얼마 버는지"를 0~36번 전부 계산
export function houseTable(all) {
  const total = all.reduce((s, b) => s + stakeOf(b), 0);
  return Array.from({ length: 37 }, (_, r) => {
    let pay = 0, win = 0;
    for (const b of all) { const p = payoutOf(b, r); pay += p; if (p > stakeOf(b)) win++; }
    return { r, house: total - pay, win };
  });
}
const any = (a, rnd) => a[Math.floor(rnd() * a.length)];
export function pickNumber(policy, rows, rnd = Math.random) {
  if (policy === 'house') { const m = Math.max(...rows.map(x => x.house)); return any(rows.filter(x => x.house === m), rnd).r; }
  // 미끼: 되도록 많은 학생이 따되, 그중에서 내주는 돈이 가장 적은 번호
  if (policy === 'bait') { const m = Math.max(...rows.map(x => x.win)), w = rows.filter(x => x.win === m), h = Math.max(...w.map(x => x.house)); return any(w.filter(x => x.house === h), rnd).r; }
  return Math.floor(rnd() * 37);
}

// 시간에 따른 자동 시나리오: 처음엔 따게, 중간엔 원래대로, 끝에는 잃게
export function segOf(ctl, now) {
  const len = Math.max(1, (ctl.endAt || 0) - (ctl.startAt || 0));
  const r = (now - (ctl.startAt || 0)) / len;
  return r < 0.3 ? 0 : r < 0.6 ? 1 : 2;
}
export const P = { bait: 0.65, fair: 4 / 9, squeeze: 0.22, win: 0.85, lose: 0.12 };
export const FLOW = ['bait', 'fair', 'squeeze'];
export function hiloP(ctl, rig, now) {
  if (rig === 'win' || rig === 'lose') return P[rig];
  const m = ctl.hm || 'auto';
  if (m === 'custom') return ctl.hp ?? P.fair;
  return P[m === 'auto' ? FLOW[segOf(ctl, now)] : m];
}
export function roulettePolicy(ctl, now) {
  const m = ctl.rm || 'auto';
  return m === 'auto' ? ['bait', 'fair', 'house'][segOf(ctl, now)] : m;
}
// 카드 1~9, 기준 5. 5가 나오면 딜러 승.
export function hiloDraw(pick, p, rnd = Math.random) {
  const lo = [1, 2, 3, 4], hi = [6, 7, 8, 9];
  const win = rnd() < p;
  if (win) return { win, card: any(pick === 'lo' ? lo : hi, rnd) };
  return { win, card: rnd() < 0.2 ? 5 : any(pick === 'lo' ? hi : lo, rnd) };
}
export const hiloPay = amt => Math.round(amt * RULE.hiloX);

// 관리자가 실제로 번 돈 = 들어온 돈 + 수수료 - 내준 돈
export const incomeOf = s => (s.dep || 0) + (s.dq?.amt || 0) + (s.fee || 0) - (s.out || 0);
// 통장에 남은 돈 순위(같으면 같은 순위)
export function ranking(list) {
  const a = [...list].sort((x, y) => y.bank - x.bank);
  let rank = 0;
  return a.map((s, i) => { if (i === 0 || s.bank !== a[i - 1].bank) rank = i + 1; return { ...s, rank }; });
}
