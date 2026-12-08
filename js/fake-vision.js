// 확인용 가짜 카메라 (?fakecam=명수) — 카메라 없이 PC에서 흐름·판정을 확인할 때만 씀
//  window.__fake.move(i, true)  → i번 사람이 계속 움직임
//  window.__fake.reach(i, x, y) → i번 사람 오른손을 화면 좌표(1280×720 기준 0~1 비율) 쪽으로 뻗음, null 이면 내림
import { SCREEN } from './config.js';

const T = { // 어깨 가운데 기준, 어깨 폭 단위 (x 오른쪽, y 아래)
  0: [0, -0.8], 1: [-0.1, -0.88], 2: [-0.14, -0.88], 3: [-0.18, -0.88], 4: [0.1, -0.88], 5: [0.14, -0.88], 6: [0.18, -0.88],
  7: [-0.28, -0.82], 8: [0.28, -0.82], 9: [-0.08, -0.68], 10: [0.08, -0.68],
  11: [-0.5, 0], 12: [0.5, 0], 13: [-0.62, 0.62], 14: [0.62, 0.62], 15: [-0.66, 1.22], 16: [0.66, 1.22],
  17: [-0.7, 1.34], 18: [0.7, 1.34], 19: [-0.64, 1.38], 20: [0.64, 1.38], 21: [-0.6, 1.3], 22: [0.6, 1.3],
  23: [-0.3, 1.5], 24: [0.3, 1.5], 25: [-0.32, 2.3], 26: [0.32, 2.3], 27: [-0.32, 3.1], 28: [0.32, 3.1],
  29: [-0.36, 3.2], 30: [0.36, 3.2], 31: [-0.2, 3.25], 32: [0.2, 3.25],
};

export class FakeVision {
  constructor(n = 2) {
    this.kind = 'camera'; this.mirror = true;
    this.W = SCREEN.W; this.H = SCREEN.H;
    this.person = document.createElement('canvas'); this.person.width = this.W; this.person.height = this.H;
    this.pctx = this.person.getContext('2d');
    this.hasFrame = false; this.persons = []; this.poseSeq = 0;
    this.close = { on: false, x: 0, y: 0, ratio: 0 };
    this.fps = 15; this.segMs = 0; this.poseMs = 0; this.delegate = 'FAKE'; this.poseDelegate = 'FAKE'; this.threaded = false;
    this.people = Array.from({ length: n }, (_, i) => ({ cx: (i + 1) / (n + 1), sw: n > 2 ? 0.075 : 0.09, moving: false, reach: null, t: Math.random() * 6 }));
    window.__fake = {
      move: (i, on) => { if (this.people[i]) this.people[i].moving = on; },
      reach: (i, x, y) => { if (this.people[i]) this.people[i].reach = x == null ? null : [x, y]; },
      count: (k) => { this.people = this.people.slice(0, k); },
      people: this.people,
    };
  }
  static async listCameras() { return []; }
  async init(progress) { progress?.('가짜 카메라 준비'); }
  async startCamera() {
    this.running = true;
    clearInterval(this.timer);
    this.timer = setInterval(() => this._frame(), 66);
  }
  stopCamera() { this.running = false; clearInterval(this.timer); this.persons = []; this.hasFrame = false; }
  updatePerson() {}
  setQuality() {}

  _frame() {
    const ar = this.W / this.H, out = [];
    for (const p of this.people) {
      p.t += 0.066;
      const sx = p.sw, sy = p.sw * ar, cx = p.cx, cy = 0.36;
      const a = new Array(99);
      for (let i = 0; i < 33; i++) {
        let [ox, oy] = T[i];
        if (p.moving && (i === 13 || i === 15 || (i >= 17 && i <= 21 && i % 2))) { ox += Math.sin(p.t * 7) * 0.5; oy += Math.cos(p.t * 7) * 0.5 - 0.3; }
        let x = cx + ox * sx + (Math.random() - 0.5) * 0.02 * sx, y = cy + oy * sy + (Math.random() - 0.5) * 0.02 * sy;
        if (p.reach && [16, 18, 20, 22, 14].includes(i)) {
          const k = i === 14 ? 0.5 : 1;
          const [rx, ry] = p.reach, bx = cx + T[i][0] * sx, by = cy + T[i][1] * sy;
          x = bx + (rx - bx) * k; y = by + (ry - by) * k;
        }
        a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = 0.95;
      }
      out.push({ lm: a, near: false });
    }
    this.persons = out; this.poseSeq++;
    // 사람 모양 그리기 (확인용 실루엣)
    const c = this.pctx, W = this.W, H = this.H;
    c.clearRect(0, 0, W, H);
    for (const q of out) {
      const P = (i) => [q.lm[i * 3] * W, q.lm[i * 3 + 1] * H];
      c.strokeStyle = '#6d5f8a'; c.lineCap = 'round';
      const sw = Math.hypot(P(11)[0] - P(12)[0], P(11)[1] - P(12)[1]);
      c.lineWidth = sw * 0.28;
      for (const [s, e] of [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]]) { c.beginPath(); c.moveTo(...P(s)); c.lineTo(...P(e)); c.stroke(); }
      c.fillStyle = '#6d5f8a';
      c.beginPath(); for (const i of [11, 12, 24, 23]) c.lineTo(...P(i)); c.closePath(); c.fill();
      c.beginPath(); c.arc(...P(0), sw * 0.32, 0, 7); c.fill();
    }
    this.hasFrame = true;
  }
}
