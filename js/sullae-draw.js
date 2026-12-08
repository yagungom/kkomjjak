// 술래 그림 — Codex 그림(assets/sullae/*.webp)이 없을 때 쓰는 코드 그림
//  자세 3가지: back(뒤돌아 노래) · half(반쯤 돌아봄) · front(쳐다봄)
//  좌표: 발 가운데가 (0,0), 키 100 기준으로 그린 뒤 크기만큼 늘림
//  실제 만화·게임 캐릭터를 닮지 않게 단순한 모양으로만, 의사 선생님에 빨간 십자 없음
const INK = '#2b2140';

function pathFill(c, fill, fn, stroke = true) {
  c.beginPath(); fn(); c.fillStyle = fill; c.fill(); if (stroke) c.stroke();
}
const ell = (c, x, y, rx, ry, fill, stroke = true) => pathFill(c, fill, () => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2), stroke);
const rr = (c, x, y, w, h, r, fill, stroke = true) => pathFill(c, fill, () => c.roundRect(x, y, w, h, r), stroke);
const circ = (c, x, y, r, fill, stroke = true) => ell(c, x, y, r, r, fill, stroke);

// 눈·입: dir = 얼굴이 향한 쪽 (0 정면, 1 오른쪽으로 반쯤), look = 쳐다보는 중(눈이 반짝)
function face(c, x, y, s, { dir = 0, look = false, glasses = false, eye = INK, big = 1 } = {}) {
  const ex = dir ? 9 * s : 8 * s, dx = dir * 9 * s;
  const er = 3.1 * s * big;
  const eyes = dir ? [x + dx + ex * 0.4] : [x - ex, x + ex];
  for (const e of eyes) {
    if (look) { circ(c, e, y, er * 2.1, '#fff'); circ(c, e, y, er * 1.25, eye, false); circ(c, e - er * 0.4, y - er * 0.5, er * 0.45, '#fff', false); }
    else circ(c, e, y, er, eye, false);
  }
  if (glasses) {
    c.save(); c.lineWidth = 1.8; c.fillStyle = 'rgba(255,255,255,0.25)';
    for (const e of eyes) { c.beginPath(); c.arc(e, y, er * 2.4, 0, Math.PI * 2); c.fill(); c.stroke(); }
    if (eyes.length === 2) { c.beginPath(); c.moveTo(eyes[0] + er * 2.4, y); c.lineTo(eyes[1] - er * 2.4, y); c.stroke(); }
    c.restore();
  }
  // 볼
  c.save(); c.globalAlpha = 0.45;
  if (!dir) { circ(c, x - 13 * s, y + 7 * s, 3.4 * s, '#ff8fa3', false); circ(c, x + 13 * s, y + 7 * s, 3.4 * s, '#ff8fa3', false); }
  else circ(c, x + dx + 4 * s, y + 7 * s, 3.4 * s, '#ff8fa3', false);
  c.restore();
  // 입
  c.beginPath();
  const mx = x + dx * 0.9, my = y + 9 * s;
  if (look) c.ellipse(mx, my + 1, 3.4 * s, 2.4 * s, 0, 0, Math.PI * 2);
  else c.arc(mx, my - 2 * s, 4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();
}

// 사람 술래 공통 몸통
function person(c, pose, look, o) {
  const { skin = '#ffd9b8', top = '#ff8fa3', pants = '#5b5f97', hair = '#4a3426' } = o;
  rr(c, -15, -16, 12, 16, 5, pants); rr(c, 3, -16, 12, 16, 5, pants);
  ell(c, -9, -1, 9, 4, INK, false); ell(c, 9, -1, 9, 4, INK, false);
  rr(c, -24, -58, 48, 46, 15, top);
  // 팔
  if (pose === 'back') { rr(c, -31, -54, 11, 30, 6, top); rr(c, 20, -54, 11, 30, 6, top); }
  else { rr(c, -31, -54, 11, 30, 6, top); rr(c, 20, -54, 11, 30, 6, top); circ(c, -25.5, -22, 5, skin); circ(c, 25.5, -22, 5, skin); }
  // 머리
  circ(c, 0, -77, 22, skin);
  if (pose === 'back') { pathFill(c, hair, () => c.arc(0, -77, 22, 0, Math.PI * 2)); }
  else if (pose === 'half') { pathFill(c, hair, () => { c.arc(0, -77, 22, Math.PI * 0.55, Math.PI * 1.55); c.closePath(); }); }
  else pathFill(c, hair, () => { c.arc(0, -79, 22, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); });
}

const DRAW = {
  turtle(c, pose, look) {
    const skin = '#8fd16a', shell = '#3f9b4a';
    ell(c, -12, -4, 8, 6, skin); ell(c, 12, -4, 8, 6, skin);
    if (pose === 'back') {
      ell(c, 0, -36, 34, 34, shell);
      c.save(); c.strokeStyle = '#2d7a37'; c.lineWidth = 2.4;
      for (const [x, y] of [[0, -48], [-15, -32], [15, -32], [0, -18], [-17, -55], [17, -55]]) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; c.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); } c.closePath(); c.stroke(); }
      c.restore();
      circ(c, 0, -76, 17, skin);
    } else {
      ell(c, pose === 'half' ? -8 : 0, -36, 32, 33, shell);
      ell(c, pose === 'half' ? 2 : 0, -32, 22, 26, '#f6e7a6');
      circ(c, pose === 'half' ? 6 : 0, -76, 19, skin);
      face(c, pose === 'half' ? 6 : 0, -78, 0.9, { dir: pose === 'half' ? 1 : 0, look });
    }
  },
  bear(c, pose, look) {
    const fur = '#a86b3c';
    ell(c, -11, -5, 10, 7, fur); ell(c, 11, -5, 10, 7, fur);
    ell(c, 0, -34, 27, 29, fur);
    if (pose !== 'back') ell(c, pose === 'half' ? 5 : 0, -30, 16, 18, '#e9c39b');
    rr(c, -34, -52, 12, 26, 6, fur); rr(c, 22, -52, 12, 26, 6, fur);
    circ(c, -16, -92, 8, fur); circ(c, 16, -92, 8, fur);
    circ(c, 0, -75, 21, fur);
    if (pose !== 'back') {
      const d = pose === 'half' ? 1 : 0;
      circ(c, -16 + d * 4, -92, 4, '#e9c39b', false); circ(c, 16, -92, 4, '#e9c39b', false);
      ell(c, d * 9, -68, 9, 7, '#e9c39b');
      circ(c, d * 12, -71, 3, INK, false);
      face(c, 0, -80, 0.9, { dir: d, look });
    }
  },
  teacher(c, pose, look) {
    person(c, pose, look, { top: '#ff8fa3', pants: '#5b5f97', hair: '#4a3426' });
    circ(c, pose === 'half' ? -10 : 0, -101, 9, '#4a3426'); // 머리 묶음
    if (pose !== 'back') face(c, 0, -75, 1, { dir: pose === 'half' ? 1 : 0, look, glasses: true });
    else { c.save(); c.globalAlpha = 0.35; rr(c, -12, -54, 24, 6, 3, '#fff', false); c.restore(); }
  },
  coach(c, pose, look) {
    person(c, pose, look, { top: '#3a4a8b', pants: '#3a4a8b', hair: '#2b2140' });
    c.save(); c.fillStyle = '#fff'; c.fillRect(-25, -50, 4, 36); c.fillRect(21, -50, 4, 36); c.restore();
    // 모자
    pathFill(c, '#2fb36f', () => { c.arc(0, -84, 22, Math.PI, 0); c.closePath(); });
    if (pose === 'front') rr(c, -18, -86, 36, 6, 3, '#239457');
    else if (pose === 'half') rr(c, 4, -86, 26, 6, 3, '#239457');
    else rr(c, -14, -86, 28, 5, 2, '#239457');
    if (pose !== 'back') {
      face(c, 0, -73, 1, { dir: pose === 'half' ? 1 : 0, look });
      c.beginPath(); c.moveTo(-8, -56); c.lineTo(0, -44); c.lineTo(8, -56); c.stroke();
      rr(c, -5, -46, 10, 7, 3, '#c9ced8'); // 호루라기
    }
  },
  doctor(c, pose, look) {
    person(c, pose, look, { top: '#fafafa', pants: '#6c7a89', hair: '#2b2140' });
    if (pose !== 'back') {
      rr(c, -9, -57, 18, 22, 4, '#8ecae6');
      c.save(); c.strokeStyle = '#41658a'; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(-13, -56); c.quadraticCurveTo(-16, -30, -2, -28); c.moveTo(13, -56); c.quadraticCurveTo(16, -36, 6, -32); c.stroke();
      c.restore(); circ(c, 7, -31, 4, '#9aa5b1');
      face(c, 0, -75, 1, { dir: pose === 'half' ? 1 : 0, look });
    } else { c.save(); c.strokeStyle = '#d6d6d6'; c.beginPath(); c.moveTo(0, -56); c.lineTo(0, -14); c.stroke(); c.restore(); }
  },
  owl(c, pose, look) {
    const f = '#9a6b4a';
    ell(c, -9, -3, 7, 4, '#ffb347'); ell(c, 9, -3, 7, 4, '#ffb347');
    ell(c, 0, -42, 30, 40, f);
    pathFill(c, f, () => { c.moveTo(-26, -72); c.lineTo(-20, -94); c.lineTo(-8, -78); c.closePath(); });
    pathFill(c, f, () => { c.moveTo(26, -72); c.lineTo(20, -94); c.lineTo(8, -78); c.closePath(); });
    if (pose === 'back') {
      c.save(); c.strokeStyle = '#7a5038'; c.lineWidth = 2;
      for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(0, -40 + k * 9, 14, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
      c.restore();
    } else {
      const d = pose === 'half' ? 9 : 0;
      ell(c, d, -34, 18, 22, '#e9d2b0');
      const er = look ? 11 : 9.5;
      for (const ex of pose === 'half' ? [d + 6] : [-11, 11]) { circ(c, ex, -64, er, '#fff'); circ(c, ex, -64, er * 0.55, look ? '#ffb000' : INK, false); circ(c, ex - 2, -67, 2, '#fff', false); }
      pathFill(c, '#ffb347', () => { c.moveTo(d - 4, -56); c.lineTo(d + 4, -56); c.lineTo(d, -49); c.closePath(); });
    }
  },
  magician(c, pose, look) {
    if (pose === 'back') pathFill(c, '#6a2c91', () => { c.moveTo(-26, -60); c.lineTo(26, -60); c.lineTo(32, -4); c.lineTo(-32, -4); c.closePath(); });
    person(c, pose, look, { top: '#2b2140', pants: '#2b2140', hair: '#5a3a22' });
    if (pose !== 'back') {
      rr(c, -6, -57, 12, 7, 3, '#ff6b6b'); // 나비넥타이
      face(c, 0, -75, 1, { dir: pose === 'half' ? 1 : 0, look });
      c.save(); c.lineWidth = 3.5; c.beginPath(); c.moveTo(27, -22); c.lineTo(40, -40); c.stroke(); c.restore();
      circ(c, 41, -42, 3, '#fff');
    }
    rr(c, -20, -98, 40, 6, 3, '#2b2140'); rr(c, -14, -124, 28, 28, 4, '#2b2140'); rr(c, -14, -104, 28, 5, 0, '#9b5de5', false);
  },
  robot(c, pose, look) {
    const m = '#b9c3cf', d = '#7d8a99';
    rr(c, -16, -16, 12, 16, 3, d); rr(c, 4, -16, 12, 16, 3, d);
    rr(c, -26, -58, 52, 44, 8, m);
    rr(c, -34, -54, 9, 30, 4, d); rr(c, 25, -54, 9, 30, 4, d);
    rr(c, -22, -98, 44, 38, 8, m);
    c.beginPath(); c.moveTo(0, -98); c.lineTo(0, -110); c.stroke(); circ(c, 0, -113, 4.5, '#ff6b6b');
    if (pose === 'back') { rr(c, -14, -50, 28, 24, 4, d); for (let k = 0; k < 3; k++) circ(c, -7 + k * 7, -38, 2.4, '#ffd93d', false); }
    else {
      const half = pose === 'half', col = look ? '#ff4d4d' : '#6ee7ff';
      rr(c, half ? -4 : -18, -88, half ? 24 : 36, 14, 6, INK);
      for (const ex of half ? [12] : [-9, 9]) circ(c, ex, -81, look ? 5 : 4, col, false);
      rr(c, -14, -50, 28, 12, 4, d);
      if (!half) for (let k = 0; k < 3; k++) circ(c, -7 + k * 7, -44, 2.4, '#ffd93d', false);
    }
  },
  jangseung(c, pose, look, female = false) {
    const wood = female ? '#d29a63' : '#c98b4f';
    rr(c, -17, -86, 34, 86, 8, wood);
    c.save(); c.strokeStyle = '#a06a35'; c.lineWidth = 1.6;
    for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-10 + k * 6, -30); c.lineTo(-10 + k * 6, -4); c.stroke(); }
    c.restore();
    if (!female) { rr(c, -24, -90, 48, 7, 3, INK); rr(c, -13, -110, 26, 22, 5, INK); }
    else { circ(c, 0, -90, 15, '#3b2a1e'); circ(c, 0, -104, 7, '#3b2a1e'); }
    if (pose !== 'back') {
      const d = pose === 'half' ? 6 : 0;
      for (const ex of pose === 'half' ? [d + 4] : [-8, 8]) { circ(c, ex, -70, look ? 7 : 6, '#fff'); circ(c, ex, -70, look ? 3.6 : 3, INK, false); }
      c.save(); c.globalAlpha = 0.6; circ(c, d - 11, -60, 4, '#ff6b6b', false); circ(c, d + 11, -60, 4, '#ff6b6b', false); c.restore();
      c.beginPath(); c.arc(d, -56, 7, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
    } else { c.save(); c.strokeStyle = '#a06a35'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, -72); c.lineTo(8, -60); c.stroke(); c.restore(); }
  },
  dino(c, pose, look) {
    const g = '#36b37e';
    // 꼬리
    if (pose === 'back') pathFill(c, g, () => { c.moveTo(-10, -18); c.quadraticCurveTo(0, 6, 26, 2); c.quadraticCurveTo(8, -6, 12, -22); c.closePath(); });
    else pathFill(c, g, () => { c.moveTo(14, -20); c.quadraticCurveTo(40, -10, 46, -2); c.quadraticCurveTo(30, -2, 10, -8); c.closePath(); });
    ell(c, -10, -5, 9, 6, g); ell(c, 10, -5, 9, 6, g);
    ell(c, 0, -38, 26, 32, g);
    // 등 가시
    const spikes = pose === 'back' ? [[0, -104], [0, -86], [0, -66], [0, -46], [0, -26]] : [[-24, -84], [-28, -62], [-27, -40]];
    for (const [x, y] of spikes) pathFill(c, '#ff9a3c', () => { c.moveTo(x - 6, y + 6); c.lineTo(x + (pose === 'back' ? 0 : -8), y - 6); c.lineTo(x + 6, y + 6); c.closePath(); });
    if (pose !== 'back') ell(c, pose === 'half' ? 6 : 0, -32, 16, 21, '#bff0d4');
    ell(c, pose === 'half' ? 6 : 0, -78, 24, 20, g);
    rr(c, -32, -50, 10, 18, 5, g); rr(c, 22, -50, 10, 18, 5, g);
    if (pose !== 'back') {
      const d = pose === 'half' ? 1 : 0;
      face(c, d * 6, -82, 1, { dir: d, look });
      c.save(); c.fillStyle = '#fff';
      for (const tx of d ? [10, 16] : [-6, 0, 6]) { c.beginPath(); c.moveTo(tx - 2, -71); c.lineTo(tx, -67); c.lineTo(tx + 2, -71); c.closePath(); c.fill(); }
      c.restore();
    }
  },
};

// x, y = 발 가운데, h = 키(px), pose = back|half|front
export function drawSullaeCode(c, id, pose, x, y, h, { look = false, female = false, flip = false } = {}) {
  const fn = DRAW[id]; if (!fn) return;
  const u = h / 112;
  c.save();
  c.translate(x, y); c.scale(flip ? -u : u, u);
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 2.6;
  fn(c, pose, look, female);
  c.restore();
}
