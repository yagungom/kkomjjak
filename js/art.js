// 그림 파일 불러오기 — Codex(GPT)가 그려 넣은 그림이 있으면 쓰고, 없으면 코드로 그린 그림(sullae-draw.js)을 씀
//  · 술래 시트(3칸 × 2줄): 윗줄 = 첫째 술래, 아랫줄 = 둘째 술래 / 칸 순서 = 뒤돌아 있음 · 반쯤 돌아봄 · 쳐다봄
//  · 흰 배경이면 가장자리 흰색을 자동으로 지움
//  · 장승 부부의 둘째 장승은 첫째 그림을 좌우로 뒤집고 색을 살짝 바꿔 만듦
//  · 파일은 .webp 를 먼저 찾고 없으면 .png
import { drawSullaeCode } from './sullae-draw.js';

export const ART = { sullae: {}, bg: null, version: 0 };
export const POSES = ['back', 'half', 'front'];

const SHEETS = {
  'turtle-bear': ['turtle', 'bear'],
  'teacher-coach': ['teacher', 'coach'],
  'doctor-owl': ['doctor', 'owl'],
  'magician-robot': ['magician', 'robot'],
  'jangseung-dino': ['jangseung', 'dino'],
};

function loadImg(base) {
  return new Promise((resolve) => {
    const exts = ['webp', 'png'];
    const next = () => {
      const ext = exts.shift();
      if (!ext) { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = next;
      img.src = `${base}.${ext}`;
    };
    next();
  });
}

function toCanvas(img) {
  const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  cv.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
  return cv;
}

// 흰 배경(투명이 아닌 그림) → 가장자리에서 이어진 흰색만 투명하게 (캐릭터 안의 흰 가운 등은 그대로)
function clearWhiteBg(cv) {
  const { width: w, height: h } = cv, c = cv.getContext('2d', { willReadFrequently: true });
  const im = c.getImageData(0, 0, w, h), d = im.data;
  let clear = 0, n = 0;
  for (let x = 0; x < w; x += 7) for (const y of [0, h - 1]) { n++; if (d[(y * w + x) * 4 + 3] < 20) clear++; }
  if (clear / n > 0.5) return;
  const white = (i) => d[i + 3] > 0 && d[i] > 222 && d[i + 1] > 222 && d[i + 2] > 222 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 26;
  const seen = new Uint8Array(w * h), stack = [];
  const push = (x, y) => { const p = y * w + x; if (!seen[p] && white(p * 4)) { seen[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const p = stack.pop(), x = p % w, y = (p / w) | 0;
    d[p * 4 + 3] = 0;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  c.putImageData(im, 0, 0);
}

// 3칸 × 2줄 → 6칸. 칸마다 그림이 있는 곳만 잘라내고, 발 가운데를 기준점으로
function slice(cv) {
  const W = cv.width, H = cv.height, cw = Math.floor(W / 3), ch = Math.floor(H / 2);
  const d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const frames = [];
  for (let r = 0; r < 2; r++) for (let col = 0; col < 3; col++) {
    const x0 = col * cw, y0 = r * ch;
    let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
    for (let y = y0; y < y0 + ch; y += 1) for (let x = x0; x < x0 + cw; x += 1) {
      if (d[(y * W + x) * 4 + 3] > 24) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (maxX < 0) { frames.push(null); continue; }
    const fw = maxX - minX + 1, fh = maxY - minY + 1;
    let sx = 0, sn = 0;
    for (let y = Math.max(minY, maxY - Math.round(fh * 0.07)); y <= maxY; y++) for (let x = minX; x <= maxX; x++) if (d[(y * W + x) * 4 + 3] > 60) { sx += x; sn++; }
    const out = document.createElement('canvas'); out.width = fw; out.height = fh;
    out.getContext('2d').drawImage(cv, minX, minY, fw, fh, 0, 0, fw, fh);
    frames.push({ cv: out, w: fw, h: fh, fx: sn ? sx / sn - minX : fw / 2 });
  }
  return frames;
}

// 둘째 장승: 좌우 뒤집고 따뜻한 색을 살짝 덧칠
function twinOf(f) {
  if (!f) return null;
  const cv = document.createElement('canvas'); cv.width = f.w; cv.height = f.h;
  const c = cv.getContext('2d');
  c.translate(f.w, 0); c.scale(-1, 1); c.drawImage(f.cv, 0, 0);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,110,90,0.16)'; c.fillRect(0, 0, f.w, f.h);
  return { cv, w: f.w, h: f.h, fx: f.w - f.fx };
}

export async function loadArt(onChange) {
  const jobs = Object.entries(SHEETS).map(async ([file, ids]) => {
    const img = await loadImg(`assets/sullae/${file}`);
    if (!img) return;
    try {
      const cv = toCanvas(img); clearWhiteBg(cv);
      const fr = slice(cv);
      ids.forEach((id, row) => {
        const set = fr.slice(row * 3, row * 3 + 3);
        if (set.every(Boolean)) {
          ART.sullae[id] = { frames: set, stand: set[0].h };
          if (id === 'jangseung') ART.sullae.jangseung2 = { frames: set.map(twinOf), stand: set[0].h };
        }
      });
      ART.version++; onChange?.();
    } catch (e) { console.warn('술래 그림 처리 실패', file, e); }
  });
  const bg = (async () => {
    const img = await loadImg('assets/bg/field');
    if (img) { ART.bg = img; ART.version++; onChange?.(); }
  })();
  await Promise.all([...jobs, bg]);
}

// 술래 그리기: 그림이 있으면 그림, 없으면 코드 그림. x, y = 발 가운데, h = 키
export function drawSullae(c, id, pose, x, y, h, opts = {}) {
  const key = opts.female ? 'jangseung2' : id;
  const a = ART.sullae[key];
  if (a) {
    const f = a.frames[POSES.indexOf(pose)] || a.frames[0];
    const s = h / a.stand;
    c.drawImage(f.cv, x - f.fx * s, y - f.h * s, f.w * s, f.h * s);
    return;
  }
  drawSullaeCode(c, id, pose, x, y, h, opts);
}
