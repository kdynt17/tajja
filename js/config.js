// ▼ Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹) 에 나오는 값을 그대로 붙여 넣으세요.
//   비워 두면(null) '연습 모드'로 열립니다. 같은 브라우저의 탭끼리만 연결돼요.
//   웹에 공개되는 값이라 깃허브에 올라가도 괜찮습니다. 실제 보호는 database.rules.json 이 합니다.
export const firebaseConfig = {
  apiKey: 'AIzaSyAYirQK-MwEjLnsv-hHtHCgC4kdmeW6bS8',
  authDomain: 'tajja-2026.firebaseapp.com',
  databaseURL: 'https://tajja-2026-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'tajja-2026',
  appId: '1:674206049162:web:4d336bc1de0e3446175e73',
};

// 이 반/번호/이름으로 들어오면 관리자 화면이 열립니다.
export const ADMIN = { c: 5, n: 99, nm: '김도연' };
export const GRADE = 2;

export const RULE = {
  bank: 1000000,      // 시작 통장 잔액
  bonus: 100000,      // 가입 꽁머니
  rolling: 1000000,   // 꽁머니를 출금하려면 채워야 하는 베팅액
  minutes: 15,        // 게임 시간
  betSec: 20,         // 룰렛 베팅 시간(초)
  hiloX: 1.95,        // 하이로우 배율
};
