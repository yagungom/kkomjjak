// 따라 하기 (처음 한 번): 별 잡기 → 술래가 돌아보면 꼼짝.  틀은 js/coach.js
//  별 잡기와 꼼짝 판정은 진짜 놀이의 것을 그대로 쓰고, 걸려도 다시 해 보면 됨
import { Coach, at, star, word, pop } from './coach.js';

export const KEY = 'km.learned';
const CHANT = 2.2, TURN = 0.9, LOOK = 3; // 노래 → 돌아봄 → 쳐다봄 (초)

export function startLearn(G, opts) {
  const touch = !G.camera, people = G.racers.filter((r) => r.kind !== 'cpu'), mine = people[0].color.main;
  let still = false, passed = false;
  G._resetStage(); G.state = 'learn';
  const sing = () => { G.phase = 'chant'; G.phaseT = 0; G.sPose = 'back'; for (const s of G.stars) s.frozen = false; };
  G.learnStep = (dt) => {
    G.phaseT += dt; for (const r of people) r.caughtT = Math.max(0, r.caughtT - dt);
    if (G.phase === 'chant') {
      G.sPose = 'back'; G._stars(dt, true);
      if (still && !passed && G.phaseT > CHANT && people.every((r) => r.caughtT <= 0)) { G.phase = 'turning'; G.phaseT = 0; G.sound.turn(false); }
    } else if (G.phase === 'turning') {
      G.sPose = G.phaseT < TURN * 0.6 ? 'half' : 'front';
      if (G.phaseT >= TURN) { G.phase = 'look'; G.phaseT = 0; G.lookFlash = 0.9; G.sound.freeze(); for (const r of people) { r.still.reset(); r.moving = false; r.judged = false; } for (const s of G.stars) s.frozen = true; }
    } else if (G.phase === 'look') {
      G.sPose = 'front'; G.plan.look = LOOK; G._judge(dt);
      if (people.some((r) => r.caughtT > 0)) sing(); else if (G.phaseT >= LOOK) { passed = true; sing(); }
    }
    G.coach.update(dt);
  };
  const statue = (c, q) => { if (q > 1) word(c, '꼼짝!', 145, 42, 40, '#ff4d5e', pop(q, 1)); };
  sing();
  return G.coach = new Coach({
    ...opts, key: KEY, input: touch ? 'touch' : 'camera', here: () => touch || people.some((r) => G.tracker.visible(r.slot, 1200)),
    steps: [
      { id: touch ? 'star-touch' : 'star', say: touch ? '노란 별을 톡톡 눌러요!' : '노란 별을 손으로 잡아요!', side: 'R', enter() { for (const r of people) r.combo = 0; },
        kid: touch ? null : (q) => ({ shirt: mine, R: at(q, 0.2, [58, 74], 0.7, [78, -62], 1.3, [78, -62], 1.7, [58, 74]), look: at(q, 0.2, 0, 0.6, 0.7, 1.3, 0.7, 1.7, 0), face: q > 0.7 && q < 1.4 ? 'open' : 'smile' }), prop: (c, q) => { if (q < 0.75) star(c, 236, 78, 26, '#ffd23f', 0, 5); },
        finger: touch ? () => { const s = G.stars.find((s) => !s.got && s.age > 0.2); return s ? { x: s.x / G.W, y: s.y / G.H } : null; } : null,
        done: () => people.every((r) => r.combo > 0) && people.reduce((a, r) => a + r.combo, 0) > 1 },
      { id: touch ? 'freeze-touch' : 'freeze', say: touch ? '술래가 돌아보면 손을 떼요!' : '술래가 돌아보면 꼼짝 말아요!', side: 'R', loop: 2.6, enter() { still = true; passed = false; sing(); },
        kid: touch ? null : (q) => (q < 1 ? { shirt: mine, back: true, step: q * 10, L: [-56, 58 + Math.sin(q * 10) * 10], R: [56, 58 - Math.sin(q * 10) * 10] } : { shirt: mine, L: [-74, -40], R: [66, 24], face: 'shut' }), prop: statue,
        done: () => passed },
    ],
  });
}
