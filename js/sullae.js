// 술래 10명 — 단계마다 술래가 바뀌고, 술래마다 속이는 방법이 달라요
//  숫자 뜻
//   chant: 노래 한 번 시간(초) [짧게, 길게] · vary: 글자마다 빠르기가 들쭉날쭉한 정도 (0 = 일정)
//   sway: 졸다 깨다 (노래 앞뒤 빠르기가 확 바뀜) · chunks: 호루라기로 끊어 부르기
//   turn: 돌아보는 동작 시간(초) = 미리 알 수 있는 시간 · look: 쳐다보는 시간(초) [짧게, 길게]
//   thr: 움직임 허용 (작을수록 예민) · hold: 걸리기까지 시간 배수
//   feint: 돌아보는 척할 확률 · sudden: 노래 도중 갑자기 돌아볼 확률 · early: 끊어 부르다 일찍 돌아볼 확률
//   hideText: 노래 글자 숨김 · scan: 눈빛으로 훑기(초, 화면 끝에서 끝까지) · twin: 술래 둘
//   cpu: 📱 컴퓨터 친구가 걸릴 확률 (쳐다볼 때마다)
export const SULLAE = Object.freeze([
  { id: 'turtle', name: '거북이', tip: '노래가 느리고 천천히 돌아봐요', voice: 'turtle',
    chant: [5.0, 5.8], vary: 0.05, turn: 0.85, look: [1.6, 1.9], thr: 1.3, hold: 1.3, cpu: 0.06 },
  { id: 'bear', name: '곰', tip: '졸다 깨다 해서 노래가 빨라졌다 느려졌다 해요', voice: 'bear',
    chant: [3.2, 5.6], vary: 0.15, sway: true, turn: 0.65, look: [1.8, 2.3], thr: 1.2, hold: 1.2, cpu: 0.1 },
  { id: 'teacher', name: '선생님', tip: '"누가 움직였나~" 오래 쳐다봐요', voice: 'teacher',
    chant: [3.6, 4.6], vary: 0.1, turn: 0.55, look: [3.2, 4.2], thr: 1.1, hold: 1.1, cpu: 0.14 },
  { id: 'coach', name: '축구 감독님', tip: '호루라기로 박자를 뚝뚝 끊어서, 언제 돌아볼지 몰라요', voice: 'whistle',
    chant: [3.0, 4.0], vary: 0.1, chunks: true, early: 0.3, turn: 0.45, look: [2.0, 2.6], thr: 1.0, hold: 1, cpu: 0.16 },
  { id: 'doctor', name: '의사 선생님', tip: '아주 작은 움직임까지 잡아내요', voice: 'doctor',
    chant: [3.2, 4.2], vary: 0.12, turn: 0.45, look: [2.0, 2.6], thr: 0.62, hold: 0.9, cpu: 0.2 },
  { id: 'owl', name: '부엉이', tip: '고개를 반만 돌리는 척할 때가 많아요', voice: 'owl',
    chant: [3.0, 4.2], vary: 0.15, feint: 0.6, turn: 0.42, look: [2.0, 2.6], thr: 0.95, hold: 1, cpu: 0.2 },
  { id: 'magician', name: '마술사', tip: '노래 글자가 사라져요. 귀로 들어요!', voice: 'magic',
    chant: [2.8, 4.6], vary: 0.3, hideText: true, turn: 0.4, look: [2.0, 2.8], thr: 0.95, hold: 1, cpu: 0.22 },
  { id: 'robot', name: '로봇', tip: '눈빛으로 한 명씩 훑어요. 빛이 지나갈 때 꼼짝!', voice: 'robot',
    chant: [2.8, 3.6], vary: 0, turn: 0.38, look: [2.6, 3.0], scan: 2.6, thr: 0.6, hold: 0.8, cpu: 0.24 },
  { id: 'jangseung', name: '장승 부부', tip: '술래가 둘! 누가 돌아볼지 몰라요', voice: 'jang',
    chant: [2.8, 3.8], vary: 0.15, twin: true, feint: 0.25, turn: 0.36, look: [2.0, 2.8], thr: 0.9, hold: 0.95, cpu: 0.26 },
  { id: 'dino', name: '공룡', tip: '노래하다 갑자기 돌아봐요! 앞 술래들의 꾀를 다 써요', voice: 'dino',
    chant: [2.4, 3.8], vary: 0.35, sway: true, feint: 0.35, sudden: 0.4, turn: 0.32, look: [1.8, 3.6], thr: 0.75, hold: 0.85, cpu: 0.3 },
]);

export const CHANT = '무궁화꽃이피었습니다'.split('');
// 노래 가락 (반음 단위, 솔솔미 솔솔 라솔미레도)
export const MELODY = [7, 7, 4, 7, 7, 9, 7, 4, 2, 0];
// 글자마다 기본 길이 비율 (무궁화 꽃이 피었습니다 — 끝을 조금 끌어요)
const BEAT = [1, 1, 1.25, 1, 1.2, 1, 1, 0.85, 0.85, 1.3];
const CHUNK_START = new Set([3, 5, 7]); // 무궁화 / 꽃이 / 피었 / 습니다

const rnd = (a, b) => a + Math.random() * (b - a);

// 한 번 노래하고 돌아보기까지의 계획
//  events: { type: 'syl', i, t, dur } 글자 하나 / { type: 'feint', t, dur } 돌아보는 척 / { type: 'gap', t, dur } 호루라기 쉼
//  end: 노래가 끝나고 돌아보기 시작하는 시각 · turn·look: 돌아보는 시간·쳐다보는 시간
//  side: 장승 부부일 때 돌아보는 쪽 ('L' | 'R' | 'B')
export function planCycle(s, mode, { first = false } = {}) {
  const tricks = mode.tricks;
  const total = rnd(s.chant[0], s.chant[1]) * mode.tempo * (first ? 1.15 : 1);
  const w = BEAT.map((b) => b * (1 + (Math.random() * 2 - 1) * (s.vary || 0)));
  if (s.sway) { // 앞쪽이 느리고 뒤가 빠르거나, 그 반대
    const slowFirst = Math.random() < 0.5;
    for (let i = 0; i < 10; i++) { const k = i / 9; w[i] *= slowFirst ? 1.6 - k * 1.0 : 0.6 + k * 1.0; }
  }
  const sum = w.reduce((a, b) => a + b, 0);
  const durs = w.map((x) => (x / sum) * total);

  // 몇 번째 글자에서 끊을지 (갑자기 돌아보기 / 호루라기 끊어 부르다 일찍 돌아보기)
  let cut = 10;
  if (tricks && !first && s.sudden && Math.random() < s.sudden) cut = 4 + Math.floor(Math.random() * 5); // 4~8글자에서
  if (tricks && !first && s.early && Math.random() < s.early) cut = Math.random() < 0.5 ? 5 : 7;
  let feintAt = -1;
  if (tricks && !first && s.feint && Math.random() < s.feint) feintAt = 3 + Math.floor(Math.random() * Math.max(1, cut - 4));

  const events = [];
  let t = 0;
  for (let i = 0; i < cut; i++) {
    if (s.chunks && CHUNK_START.has(i)) { const g = rnd(0.15, 0.9) * mode.tempo; events.push({ type: 'gap', t, dur: g }); t += g; }
    if (i === feintAt) { const d = 0.6 * mode.turn; events.push({ type: 'feint', t, dur: d }); t += d + 0.3; }
    events.push({ type: 'syl', i, t, dur: durs[i] });
    t += durs[i];
  }
  const sudden = cut < 10;
  const turn = s.turn * mode.turn * (sudden ? 0.75 : 1);
  const look = s.scan ? s.scan : rnd(s.look[0], s.look[1]) * mode.look; // 로봇은 화면 끝까지 훑는 시간
  let side = null;
  if (s.twin) { const r = Math.random(); side = r < 0.42 ? 'L' : r < 0.84 ? 'R' : 'B'; if (!tricks) side = 'B'; }
  return { events, end: t, turn, look, cut, sudden, side };
}

// 계획에서 지금(초) 무엇을 하고 있는지
export function cycleAt(plan, t) {
  let cur = null;
  for (const e of plan.events) { if (e.t <= t) cur = e; else break; }
  if (!cur) return { kind: 'syl', i: -1 };
  if (cur.type === 'feint' && t < cur.t + cur.dur) return { kind: 'feint', p: (t - cur.t) / cur.dur };
  if (cur.type === 'gap' && t < cur.t + cur.dur) return { kind: 'gap' };
  if (cur.type === 'syl') return { kind: 'syl', i: cur.i, fresh: t - cur.t };
  return { kind: 'syl', i: lastSyl(plan, t) };
}
function lastSyl(plan, t) { let i = -1; for (const e of plan.events) { if (e.t > t) break; if (e.type === 'syl') i = e.i; } return i; }
