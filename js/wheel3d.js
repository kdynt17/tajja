// three.js 로 그린 3D 룰렛. 공이 멈출 번호(res)를 먼저 받고, 그 칸에 들어가도록 움직인다.
import * as T from '../vendor/three.js';
import { WHEEL, colorOf } from './game.js';
import { snd } from './ui.js';

const TAU = Math.PI * 2, STEP = TAU / 37, LAND = 6400;
const phiOf = n => (WHEEL.indexOf(n) + 0.5) * STEP;
const HEX = { r: '#a3121f', b: '#16110f', g: '#0b7a4b' };

function ringTexture(withNum) {
  const c = document.createElement('canvas'); c.width = 4096; c.height = withNum ? 224 : 64;
  const g = c.getContext('2d'), w = c.width / 37;
  WHEEL.forEach((n, i) => {
    g.fillStyle = HEX[colorOf(n)]; g.fillRect(i * w, 0, w + 1, c.height);
    if (withNum) {
      g.fillStyle = '#d9b25a'; g.fillRect(i * w - 2, 0, 4, c.height);
      // 전개도를 위에서 내려다보면 좌우가 뒤집혀 보이므로 미리 뒤집어 그린다
      g.save(); g.translate(i * w + w / 2, c.height / 2); g.scale(-1, 1); g.fillStyle = '#fff6df';
      g.font = '800 112px Pretendard, "Malgun Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(n, 0, 6, w - 12); g.restore();
    }
  });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const lathe = (pts, mat, seg = 148) => new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg), mat);

export function createWheel(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, 1.5);
  const scene = new T.Scene();
  const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32; pm.dispose();
  const cam = new T.PerspectiveCamera(36, 1, 0.1, 60);
  const key = new T.SpotLight(0xffe2b0, 260, 30, 0.62, 0.6, 2); key.position.set(-4, 11, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; scene.add(key, new T.HemisphereLight(0xffe9c9, 0x2a0a14, 0.5));

  const wood = new T.MeshPhysicalMaterial({ color: 0x6b1c12, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, side: T.DoubleSide });
  const dark = new T.MeshPhysicalMaterial({ color: 0x3d100b, roughness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.18, side: T.DoubleSide });
  const brass = new T.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.24 });

  const bowl = lathe([[5.0, -0.1], [5.35, 0.75], [5.2, 1.12], [4.95, 1.16], [4.8, 1.04], [4.72, 0.86]], wood);
  const slope = lathe([[4.72, 0.86], [4.35, 0.72], [3.62, 0.3]], dark);
  const rim1 = new T.Mesh(new T.TorusGeometry(4.76, 0.05, 10, 148), brass); rim1.rotation.x = Math.PI / 2; rim1.position.y = 0.92;
  const rim2 = new T.Mesh(new T.TorusGeometry(3.62, 0.045, 10, 148), brass); rim2.rotation.x = Math.PI / 2; rim2.position.y = 0.31;
  [bowl, slope, rim1, rim2].forEach(m => { m.receiveShadow = true; scene.add(m); });
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8, d = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), brass);
    d.scale.set(i % 2 ? 0.45 : 1.3, 0.4, i % 2 ? 1.3 : 0.45); d.position.set(Math.sin(a) * 4.05, 0.6, Math.cos(a) * 4.05); d.rotation.y = a; d.castShadow = true; scene.add(d);
  }

  const rotor = new T.Group(); scene.add(rotor);
  const ringMat = new T.MeshStandardMaterial({ map: ringTexture(true), roughness: 0.42, metalness: 0.05, side: T.DoubleSide });
  const pocMat = new T.MeshStandardMaterial({ map: ringTexture(false), roughness: 0.6, side: T.DoubleSide });
  // 점 순서를 안쪽→바깥쪽으로 두면 숫자가 바깥을 향해 선다
  const ring = lathe([[2.78, 0.14], [3.58, 0.29]], ringMat, 148), pocket = lathe([[2.08, 0.0], [2.78, 0.0]], pocMat, 148);
  const cone = lathe([[2.08, 0.16], [1.7, 0.26], [0.9, 0.5], [0.42, 0.72]], wood);
  const lip = new T.Mesh(new T.TorusGeometry(2.08, 0.04, 8, 148), brass); lip.rotation.x = Math.PI / 2; lip.position.y = 0.16;
  const lip2 = lip.clone(); lip2.scale.setScalar(2.78 / 2.08); lip2.position.y = 0.15;
  rotor.add(ring, pocket, cone, lip, lip2);
  const fin = new T.BoxGeometry(0.025, 0.16, 0.7);
  for (let i = 0; i < 37; i++) { const m = new T.Mesh(fin, brass), a = i * STEP; m.position.set(Math.sin(a) * 2.43, 0.07, Math.cos(a) * 2.43); m.rotation.y = a; rotor.add(m); }
  const post = lathe([[0.42, 0.7], [0.36, 0.95], [0.18, 1.05], [0.16, 1.35], [0.3, 1.5], [0.24, 1.68], [0, 1.76]], brass, 48); rotor.add(post);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.4, arm = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.95, 12), brass), k = new T.Mesh(new T.SphereGeometry(0.13, 16, 12), brass);
    arm.rotation.z = Math.PI / 2; const g = new T.Group(); arm.position.x = 0.48; k.position.x = 0.98; g.add(arm, k); g.position.y = 1.18; g.rotation.y = a; rotor.add(g);
  }
  rotor.traverse(o => { if (o.isMesh) { o.castShadow = o !== ring && o !== pocket; o.receiveShadow = true; } });
  const ball = new T.Mesh(new T.SphereGeometry(0.15, 24, 18), new T.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: 0.18, clearcoat: 1 }));
  ball.castShadow = true; scene.add(ball);

  let run = null, alive = true, last = 0, slow = 0, W = 0, H = 0, lastTick = 0;
  const rotA = t => t * 0.00055;
  const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  function place(t) {
    const a = rotA(t); rotor.rotation.y = a;
    let phi, r, y, z = 0;
    if (!run) { phi = a + phiOf(0); r = 2.43; y = 0.16; }
    else {
      const k = Math.min(1, (t - run.t0) / LAND);
      phi = a + phiOf(run.res) + TAU * 10 * (1 - k) ** 2.3;
      if (k < 0.58) { r = 4.62; y = 1.0; }
      else if (k < 0.82) { const u = (k - 0.58) / 0.24; r = 4.62 - 1.3 * smooth(u); y = 1.0 - 0.6 * smooth(u) + Math.abs(Math.sin(u * 9)) * 0.22 * u * (1 - u) * 4; }
      else { const u = Math.min(1, (k - 0.82) / 0.18); r = 3.32 - 0.89 * smooth(u * 1.3); y = 0.4 - 0.24 * smooth(u) + Math.abs(Math.sin(u * 11)) * 0.4 * (1 - u) ** 1.6; }
      if (k < 1 && t - lastTick > 60 + k * 260) { lastTick = t; snd.tick(); }
      z = smooth((k - 0.8) / 0.2);
      if (k >= 1 && run.done) { run.done(); run.done = null; }
    }
    ball.position.set(Math.sin(phi) * r, y, Math.cos(phi) * r);
    const bx = ball.position.x * 0.3 * z, bz = ball.position.z * 0.3 * z;
    cam.position.set(bx, 12.6 - 3.2 * z, 9.4 - 2.4 * z + bz); cam.lookAt(bx, 0, 0.42 + bz);
  }
  function fit() {
    const w = canvas.clientWidth, hh = canvas.clientHeight;
    if (!w || !hh || (w === W && hh === H)) return; W = w; H = hh;
    R.setPixelRatio(ratio); R.setSize(w, hh, false); cam.aspect = w / hh; cam.fov = cam.aspect < 1.25 ? 36 * 1.25 / cam.aspect : 36; cam.updateProjectionMatrix();
  }
  function frame(t) {
    if (!alive) return; requestAnimationFrame(frame);
    if (document.hidden || !canvas.isConnected) return;
    const spinning = run && t - run.t0 < LAND + 2500;
    if (t - last < (spinning ? 15 : 45)) return;
    const dt = t - last; last = t; fit(); if (!W) return; place(t);
    const a = performance.now(); R.render(scene, cam);
    // 느린 컴퓨터면 해상도를 낮춰 준다
    if (spinning && dt > 70 && ratio > 0.6) { if (++slow > 12) { slow = 0; ratio *= 0.75; W = 0; } }
    canvas.dataset.ms = Math.round(performance.now() - a);
  }
  requestAnimationFrame(frame);
  return {
    // age: 이미 지나간 시간(ms). 모든 학생 화면이 같은 순간에 멈추게 한다.
    spin(res, age = 0, done) { run = { res, t0: performance.now() - age, done }; },
    show(t, res) { run = { res, t0: 0 }; fit(); place(t); R.render(scene, cam); },
    destroy() { alive = false; scene.traverse(o => { o.geometry?.dispose(); }); R.dispose(); },
  };
}

// 그래픽카드가 약하거나 WebGL 이 안 되는 컴퓨터용 2D 룰렛 (판을 한 번만 그려 두고 돌린다)
export function createFlatWheel(canvas) {
  const g = canvas.getContext('2d'), D = 900, face = document.createElement('canvas'); face.width = face.height = D;
  const f = face.getContext('2d'); f.translate(D / 2, D / 2);
  const disc = (r, c) => { f.fillStyle = c; f.beginPath(); f.arc(0, 0, r, 0, TAU); f.fill(); };
  disc(330, '#d9a441');
  WHEEL.forEach((n, i) => {
    const s = i * STEP - Math.PI / 2; f.fillStyle = HEX[colorOf(n)]; f.beginPath(); f.moveTo(0, 0); f.arc(0, 0, 325, s, s + STEP - 0.012); f.fill();
    f.save(); f.rotate(s + STEP / 2); f.translate(290, 0); f.rotate(Math.PI / 2); f.fillStyle = '#fff6df'; f.font = '800 34px Pretendard, "Malgun Gothic", sans-serif'; f.textAlign = 'center'; f.textBaseline = 'middle'; f.fillText(n, 0, 0); f.restore();
  });
  f.strokeStyle = '#d9a441'; f.lineWidth = 5; [262, 200].forEach(r => { f.beginPath(); f.arc(0, 0, r, 0, TAU); f.stroke(); });
  const cone = f.createRadialGradient(-50, -60, 10, 0, 0, 200); cone.addColorStop(0, '#b0402c'); cone.addColorStop(1, '#4a130c'); disc(198, cone);
  f.strokeStyle = '#d9a441'; f.lineWidth = 12; f.lineCap = 'round'; for (let i = 0; i < 4; i++) { f.beginPath(); f.moveTo(0, 0); f.lineTo(Math.cos(i * Math.PI / 2) * 96, Math.sin(i * Math.PI / 2) * 96); f.stroke(); } disc(34, '#f0c66a');
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  let run = null, alive = true, last = 0;
  requestAnimationFrame(function frame(t) {
    if (!alive) return; requestAnimationFrame(frame);
    if (document.hidden || !canvas.isConnected || t - last < 30) return; last = t;
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); const k = Math.min(w, h) / D; g.setTransform(k, 0, 0, k, w / 2, h / 2);
    const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }; ring(436, '#6b1c12'); ring(408, '#d9a441'); ring(403, '#3d100b');
    const a = t * 0.0005; g.save(); g.rotate(a); g.drawImage(face, -D / 2, -D / 2); g.restore();
    let p = a + phiOf(0) - Math.PI / 2, r = 231;
    if (run) { const q = Math.min(1, (t - run.t0) / LAND); p = a + phiOf(run.res) - Math.PI / 2 - TAU * 9 * (1 - q) ** 2.3; r = 385 - 154 * sm((q - 0.6) / 0.38); if (q >= 1 && run.done) { run.done(); run.done = null; } }
    g.fillStyle = '#0007'; g.beginPath(); g.arc(Math.cos(p) * r + 4, Math.sin(p) * r + 6, 15, 0, TAU); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(Math.cos(p) * r, Math.sin(p) * r, 15, 0, TAU); g.fill();
  });
  return { spin(res, age = 0, done) { run = { res, t0: performance.now() - age, done }; }, destroy() { alive = false; } };
}
export const SPIN_MS = LAND;
