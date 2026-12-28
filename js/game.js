// 꼼짝! 무궁화 — 게임 엔진 (진행·판정·그리기)
//  흐름: 대기실 → 3·2·1 → [술래 소개 → 경기 → 성공] × 10단계 → 결과
//  경기: 술래가 뒤돌아 노래하는 동안 캐릭터가 저절로 앞으로 + 별을 손으로 잡으면 더 빨리
//        술래가 돌아보면 꼼짝! 움직이면 흔들림 게이지가 차고, 다 차면 걸려서 출발점으로
//  한 명이라도 술래 앞에 도착하면 그 단계 성공, 제한 시간 안에 아무도 못 오면 게임 끝
import { SCREEN, RULES, MODES, PLAYER_COLORS, PERSON_VIEW, MAX_PLAYERS } from './config.js';
import { SULLAE, CHANT, MELODY, planCycle, cycleAt } from './sullae.js';
import { ART, loadArt, drawSullae } from './art.js';
import { Juice } from './juice.js';
import { Tracker, Stillness, segDist2 } from './players.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const INK = '#2b2140';
const FONT = 'Pretendard, system-ui, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const font = (px, w = 900) => `${w} ${px}px ${FONT}`;
const CPU_NAMES = ['다람쥐', '토끼', '고양이', '강아지']; // 📱 컴퓨터 친구
const tierOf = (i) => (i < 4 ? 0 : i < 7 ? 1 : 2); // 낮 · 노을 · 밤

const DEMO_PAIRS = [['turtle', 'dino'], ['bear', 'owl'], ['robot', 'magician'], ['coach', 'doctor']]; // 첫 화면에 나오는 술래 짝

export class Engine {
  constructor(canvas, sound) {
    this.cv = canvas; this.c = canvas.getContext('2d');
    this.sound = sound;
    this.W = SCREEN.W; this.H = SCREEN.H;
    this.input = null;            // 카메라 (CameraVision)
    this.touchPlay = null;        // 📱 'solo' | 'duo'
    this.modeKey = 'normal'; this.mode = MODES.normal;
    this.lag = 0.4;
    this.state = 'idle'; this.paused = false; this.hold = false;
    this.handlers = {};
    this.tracker = new Tracker(); this.lastSeq = -1; this.lobbyBodies = [];
    this.racers = []; this.stars = []; this.fx = []; this.balloons = [];
    this.pointers = new Map();
    this.stageIdx = 0; this.times = [];
    this.debug = false; this.t = 0; this.shake = 0;
    this.bgCache = null;
    this.juice = new Juice({ ink: INK, font }); // 잡기·성공 순간 손맛 (js/juice.js)
    loadArt(() => { this.bgCache = null; });
    this._bindTouch();
    this._last = performance.now();
    this._tick = this._tick.bind(this);
    requestAnimationFrame(this._tick);
  }

  on(e, fn) { (this.handlers[e] ||= []).push(fn); }
  emit(e, ...a) { (this.handlers[e] || []).forEach((fn) => { try { fn(...a); } catch (err) { console.warn(err); } }); }

  resize(W, H) {
    W = Math.round(W); H = Math.round(H);
    if (W === this.W && H === this.H && this.cv.width === W) return;
    this.W = W; this.H = H; this.cv.width = W; this.cv.height = H; this.bgCache = null;
  }
  setMode(k) { this.modeKey = MODES[k] ? k : 'normal'; this.mode = MODES[this.modeKey]; }
  setLag(sec) { this.lag = sec; }
  setInput(v) { this.input = v; this.touchPlay = null; }
  setTouch(kind) { this.input = null; this.touchPlay = kind; }
  get camera() { return !!this.input; }
  get playing() { return this.state === 'play' || this.state === 'learn'; } // 따라 하기도 술래·별·판정 그림은 똑같이
  get active() { return ['countdown', 'intro', 'play', 'clear'].includes(this.state); }
  get sullae() { return SULLAE[this.stageIdx] || SULLAE[0]; }

  // 카메라 속 사람을 그리는 자리 (위쪽은 술래 자리라 조금 줄여서 아래에 붙임)
  get view() {
    const s = PERSON_VIEW.scale, w = this.W * s, h = this.H * s;
    return { ox: (this.W - w) / 2, oy: this.H - h, w, h };
  }
  // 화면 배치
  get L() {
    const W = this.W, H = this.H;
    const lanes = Math.max(1, this.racers.length || 4);
    const trackH = 22 + lanes * 17;
    const trackTop = H - 10 - trackH;
    const wide = W >= 1100; // 넓은 화면: 노래 말풍선을 술래 오른쪽 위에 (사람 머리와 안 겹치게)
    return { sx: W / 2, sy: 166, sh: 138, wide, bubbleY: wide ? 70 : 196, trackTop, trackH, playTop: wide ? 200 : 260, playBottom: trackTop - 12 };
  }

  // ───────── 흐름 ─────────
  pause() { if (this.active) this.paused = true; }
  resume() { this.paused = false; this._last = performance.now(); }
  stop() { this.state = 'idle'; this.paused = false; this.hold = false; this.stars = []; this.balloons = []; }

  // 첫 화면·팝업 뒤: 제목 양옆에서 술래 둘이 노래하다가 휙 돌아보기 (소리 없음)
  startDemo() {
    this.state = 'demo'; this.paused = false; this.hold = false; this.balloons = []; this.racers = []; this.stars = []; this.fx = [];
    this.stageIdx = 0; this.sPose = 'back'; this.demoT = 0;
    this.demoPair = DEMO_PAIRS[Math.floor(Math.random() * DEMO_PAIRS.length)];
  }
  _demo(dt) {
    const before = this.sPose, T = 6.2;
    this.demoT += dt;
    const t = this.demoT % T;
    this.sPose = t < 3.4 ? 'back' : t < 3.65 ? 'half' : t < 5.9 ? 'front' : 'half';
    if (before !== this.sPose && (before === 'front' || this.sPose === 'front')) this.emit('demo-look', this.sPose === 'front');
  }
  _drawDemo() {
    const W = this.W, H = this.H, wide = W > H;
    const h = wide ? Math.min(H * 0.5, W * 0.27) : Math.min(H * 0.24, W * 0.46);
    const spots = wide ? [[W * 0.14, H * 0.93], [W * 0.86, H * 0.93]] : [[W * 0.27, H * 0.34], [W * 0.73, H * 0.34]];
    const sing = this.sPose === 'back' ? 1 : 0;
    this.demoPair.forEach((id, i) => {
      const [x, y] = spots[i], c = this.c;
      c.save(); c.translate(x, y); c.rotate(Math.sin(this.t * 5 + i) * 0.035 * sing);
      drawSullae(c, id, this.sPose, 0, -Math.abs(Math.sin(this.t * 5 + i)) * h * 0.03 * sing, h, { look: this.sPose === 'front' });
      c.restore();
    });
  }

  enterLobby(from = 1) {
    this.state = 'lobby'; this.paused = false; this.hold = false; this.stars = []; this.fx = [];
    this.lobbyFrom = from; this.stageIdx = from - 1; this.racers = []; this.bgCache = null;
    if (this.touchPlay) this._buildTouchRacers();
    this.balloons = this.camera ? [this._balloon(this.W / 2, 300, from > 1 ? `${from}단계!` : '시작!', 'start', '#ff6b6b')] : [];
    this.phase = 'rest'; this.phaseT = 0; this.sPose = 'back';
  }

  // 경기 시작 (from = 몇 단계부터). 1단계부터 한 판만 랭킹에 올라감
  //  처음이면 경기 대신 따라 하기부터 (js/learn.js). 다 하면 start(from, true) 로 진짜 경기 시작
  start(from = 1, learned = false) {
    if (learned) { /* 따라 하기에서 정한 선수 그대로 */ } else if (this.camera) {
      const bodies = this.lobbyBodies.length ? this.lobbyBodies : this.tracker.preview(this.input.persons || [], this.view, MAX_PLAYERS);
      if (!bodies.length) { this.emit('need-people'); return false; }
      this.tracker.lock(bodies);
      this.racers = bodies.map((b, i) => this._racer('cam', i, PLAYER_COLORS[i].name));
    } else this._buildTouchRacers();
    this.from = clamp(from, 1, SULLAE.length);
    this.stageIdx = this.from - 1; this.times = [];
    this.balloons = []; this.stars = []; this.fx = [];
    if (!learned && this.wantLearn?.()) { this.paused = false; this.hold = false; this.emit('learn'); return true; }
    this.state = 'countdown'; this.cd = RULES.COUNTDOWN_SEC; this._lastCd = -1;
    this.paused = false; this.hold = false; this.absentMs = 0; this.backMs = 0;
    this.emit('countdown');
    return true;
  }

  _buildTouchRacers() {
    const duo = this.touchPlay === 'duo';
    const humans = duo ? 2 : 1;
    this.racers = [0, 1, 2, 3].map((i) => (i < humans ? this._racer('touch', i, duo ? (i ? '2P' : '1P') : '나') : this._racer('cpu', i, CPU_NAMES[i])));
  }

  _racer(kind, i, name) {
    return { kind, i, slot: i, color: PLAYER_COLORS[i], name, pos: 0, finished: false, place: 0, still: new Stillness(),
      moving: false, caughtT: 0, starT: rnd(0.3, 0.9), combo: 0, cpuCatch: null, watched: false, judged: false, bob: Math.random() * 6 };
  }
  _balloon(x, y, label, action, color) { return { x, y, r: 62, label, action, color, born: this.t, popped: 0 }; }

  _resetStage() {
    for (const r of this.racers) { r.pos = 0; r.finished = false; r.place = 0; r.caughtT = 0; r.still.reset(); r.combo = 0; r.cpuCatch = null; }
    this.stars = []; this.places = 0; this.clearPending = -1; this.stageT = 0;
    this.plan = planCycle(this.sullae, this.mode, { first: true }); this.phase = 'chant'; this.phaseT = 0; this.lastSyl = -1; this.sPose = 'back';
    this.feinting = false; this.lookFlash = 0; this.clearWinner = null;
  }

  _beginStage() {
    this._resetStage();
    this.state = 'intro'; this.introT = 0; this.bgCache = null;
    this.emit('stage', this.stageIdx);
  }

  _stageClear() {
    this.times.push(this.stageT);
    this.state = 'clear'; this.clearT = 0;
    this.emit('progress', Math.min(SULLAE.length, this.stageIdx + 2)); // 다음엔 이 단계부터 이어하기 가능
    if (this.stageIdx + 1 >= SULLAE.length) this.sound.allClear(); else this.sound.stageClear();
    this._confetti();
  }

  _gameOver(win) {
    this.state = 'over'; this.stars = [];
    if (!win) this.sound.gameOver();
    const total = this.times.reduce((a, b) => a + b, 0);
    if (this.camera) {
      this.balloons = [this._balloon(this.W * 0.3, 300, '처음부터', 'retry', '#ff6b6b')];
      const next = win ? 0 : this.stageIdx + 1;
      if (next > 1) this.balloons.push(this._balloon(this.W * 0.7, 300, `${next}단계부터`, 'continue', '#4d96ff'));
    }
    this.emit('over', {
      win, from: this.from, reached: this.stageIdx + 1, cleared: this.times.length, times: [...this.times], total,
      ranked: this.from === 1 && this.times.length > 0, mode: this.modeKey, input: this.camera ? 'camera' : 'touch',
      humans: this.racers.filter((r) => r.kind !== 'cpu').length, sullae: this.sullae.name,
    });
  }

  // ───────── 매 프레임 ─────────
  _tick(now) {
    const dt = Math.min(0.05, (now - this._last) / 1000); this._last = now;
    this.t += dt;
    try { this.update(dt); this.draw(); } catch (e) { console.error(e); }
    requestAnimationFrame(this._tick);
  }

  update(dt) {
    const inp = this.input;
    if (inp) inp.updatePerson?.();
    // 카메라 인식 결과가 새로 왔으면 선수 위치 갱신
    this.newPose = false;
    if (inp && inp.poseSeq !== this.lastSeq) {
      this.lastSeq = inp.poseSeq; this.newPose = true;
      const now = performance.now(); this.poseDt = clamp((now - (this._lastPoseT || now - 66)) / 1000, 0.01, 0.2); this._lastPoseT = now;
      if (this.state === 'lobby' || this.state === 'over') this.lobbyBodies = this.tracker.preview(inp.persons || [], this.view, MAX_PLAYERS);
      else if (this.tracker.slots.length) this.tracker.update(inp.persons || [], this.view, this.W);
    }
    this._updateFx(dt);
    this._updateBalloons(dt);
    if (this.paused) return;

    if (this.state === 'demo') { this._demo(dt); return; }
    if (this.state === 'lobby') { this._idleSullae(dt); return; }
    if (this.state === 'over') { this._idleSullae(dt); return; }
    if (this.state === 'learn') { this.learnStep(dt); return; }
    if (!this.active) return;

    // 카메라: 아무도 안 보이면 잠깐 멈춤
    if (this.camera && (this.state === 'play' || this.state === 'intro')) {
      const any = this.racers.some((r) => this.tracker.visible(r.slot, 700));
      if (!any) { this.absentMs += dt * 1000; this.backMs = 0; if (this.absentMs > RULES.ABSENT_PAUSE_MS) this.hold = true; }
      else { this.absentMs = 0; if (this.hold) { this.backMs += dt * 1000; if (this.backMs > RULES.RETURN_MS) this.hold = false; } }
      if (this.hold) return;
    }

    if (this.state === 'countdown') {
      this.cd -= dt;
      const n = Math.ceil(this.cd);
      if (n !== this._lastCd && n > 0) { this._lastCd = n; this.sound.beep(false); }
      if (this.cd <= 0) { this.sound.beep(true); this._beginStage(); }
    } else if (this.state === 'intro') {
      this.introT += dt;
      if (this.introT >= RULES.INTRO_SEC) { this.state = 'play'; this.phaseT = 0; }
    } else if (this.state === 'play') {
      this._play(dt);
    } else if (this.state === 'clear') {
      this.clearT += dt;
      if (this.clearT >= RULES.CLEAR_SEC) {
        if (this.stageIdx + 1 >= SULLAE.length) this._gameOver(true);
        else { this.stageIdx++; this._beginStage(); }
      }
    }
  }

  _idleSullae(dt) { this.sPose = 'back'; this.phaseT += dt; }

  // 술래 한 바퀴: 노래 → 돌아봄 → 쳐다봄 → 다시 뒤돌기 → 쉬기
  _play(dt) {
    const s = this.sullae, mode = this.mode;
    this.phaseT += dt;
    if (this.clearPending < 0) { // 도착한 순간 시계를 멈춤
      this.stageT += dt;
      if (this.stageT >= RULES.STAGE_LIMIT_SEC) { this._gameOver(false); return; }
    }
    if (this.clearPending >= 0) { // 도착 장면을 잠깐 보여 준 뒤 성공 화면
      this.clearPending -= dt;
      for (const r of this.racers) r.caughtT = Math.max(0, r.caughtT - dt);
      if (this.clearPending < 0) this._stageClear();
      return;
    }
    if (this.phase === 'chant') {
      const at = cycleAt(this.plan, this.phaseT);
      const feint = at.kind === 'feint';
      if (feint && !this.feinting) this.sound.feint();
      this.feinting = feint;
      this.sPose = feint ? (at.p < 0.75 ? 'half' : 'back') : 'back';
      if (at.kind === 'syl' && at.i !== this.lastSyl && at.i >= 0) {
        this.lastSyl = at.i;
        const ev = this.plan.events.find((e) => e.type === 'syl' && e.i === at.i);
        this.sound.chant(s.voice, MELODY[at.i], ev?.dur || 0.3);
      }
      if (!feint) this._advance(dt);
      this._stars(dt, !feint);
      if (this.phaseT >= this.plan.end) {
        this.phase = 'turning'; this.phaseT = 0;
        if (this.plan.cut < 10 && s.chunks) this.sound.whistleLong();
        this.sound.turn(this.plan.sudden); if (this.plan.sudden && s.id === 'dino') this.sound.roar();
      }
    } else if (this.phase === 'turning') {
      const p = this.phaseT / this.plan.turn;
      this.sPose = p < 0.6 ? 'half' : 'front';
      if (this.phaseT >= this.plan.turn) {
        this.phase = 'look'; this.phaseT = 0; this.lookFlash = 0.9; this.shake = Math.max(this.shake, 6);
        this.sound.freeze();
        for (const r of this.racers) {
          r.still.reset(); r.moving = false; r.judged = false; r.cpuCatch = null;
          if (r.kind === 'cpu' && !r.finished && Math.random() < s.cpu * (mode.tricks ? 1 : 0.5)) r.cpuCatch = rnd(0.35, Math.max(0.5, this.plan.look - 0.2));
        }
        for (const st of this.stars) st.frozen = true;
      }
    } else if (this.phase === 'look') {
      this.sPose = 'front';
      if (s.scan && Math.floor(this.phaseT * 8) !== Math.floor((this.phaseT - dt) * 8)) this.sound.scanHum();
      this._judge(dt);
      if (this.phaseT >= this.plan.look) { this.phase = 'back'; this.phaseT = 0; for (const r of this.racers) r.judged = false; }
    } else if (this.phase === 'back') {
      this.sPose = 'half';
      if (this.phaseT >= 0.28) { this.phase = 'rest'; this.phaseT = 0; this.sPose = 'back'; }
    } else if (this.phase === 'rest') {
      this.sPose = 'back';
      if (this.phaseT >= RULES.REST_AFTER_LOOK) {
        this.plan = planCycle(s, mode); this.phase = 'chant'; this.phaseT = 0; this.lastSyl = -1;
        for (const st of this.stars) st.frozen = false;
      }
    }
    for (const r of this.racers) r.caughtT = Math.max(0, r.caughtT - dt);
  }

  // 노래하는 동안 저절로 앞으로
  _advance(dt) {
    const v = RULES.SPEED * this.mode.speed;
    for (const r of this.racers) {
      if (r.finished || r.caughtT > 0.6) continue;
      let gain = v * dt;
      if (r.kind === 'cpu' && Math.random() < 0.55 * dt) { gain += RULES.STAR_STEP; this._spark(this._laneXY(r), r.color.main, 5); }
      this._move(r, gain);
    }
  }

  _move(r, gain) {
    if (r.finished) return;
    r.pos = Math.min(RULES.TRACK, r.pos + gain);
    if (r.pos >= RULES.TRACK) {
      r.finished = true; r.place = ++this.places;
      this.sound.arrive(); { const q = this._laneXY(r); this.juice.hit(q.x, q.y, { c: r.color.main, p: 0.6 }); }
      this._text(this._laneXY(r).x - 40, this._laneXY(r).y - 26, `${r.place}등!`, r.color.dark, 30);
      const human = r.kind !== 'cpu';
      if (human && this.clearPending < 0 && !this.racers.some((q) => q !== r && q.kind !== 'cpu' && q.finished && q.place < r.place)) {
        this.clearPending = 1.0; this.clearWinner = r;
      }
    }
  }

  // ───────── 별 ─────────
  _stars(dt, canCollect) {
    const kidK = this.modeKey === 'kid' ? 1.2 : 1;
    for (const r of this.racers) {
      if (r.kind === 'cpu' || r.finished) continue;
      r.starT -= dt;
      const mine = this.stars.filter((s) => s.owner === r);
      if (r.starT <= 0 && mine.length < RULES.STAR_MAX) {
        const st = this._spawnStar(r, kidK);
        if (st) this.stars.push(st);
        r.starT = rnd(RULES.STAR_EVERY[0], RULES.STAR_EVERY[1]);
      }
    }
    // 잡기
    if (canCollect) {
      for (const st of this.stars) {
        if (st.got || st.frozen) continue;
        if (this._hitStar(st)) this._collect(st);
      }
    }
    for (const st of this.stars) st.age += dt;
    this.stars = this.stars.filter((st) => !(st.got && st.age - st.gotAt > 0.4) && st.age < st.life);
  }

  _spawnStar(r, k) {
    const L = this.L;
    if (r.kind === 'cam') {
      const slot = this.tracker.slots[r.slot];
      if (!slot?.body || !this.tracker.visible(r.slot)) return null;
      const b = slot.body;
      for (let tries = 0; tries < 6; tries++) {
        const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), d = rnd(1.15, 1.95) * b.b;
        const x = b.scx + Math.cos(a) * d, y = b.scy + Math.sin(a) * d * 0.95;
        if (x < 40 || x > this.W - 40 || y < L.playTop - 20 || y > L.playBottom) continue;
        if (this.stars.some((s) => !s.got && Math.hypot(s.x - x, s.y - y) < s.r * 2)) continue;
        return { owner: r, x, y, r: clamp(b.b * 0.46, 28, 64) * k, age: 0, life: 6, got: false, frozen: false, spin: rnd(0, 6) };
      }
      return null;
    }
    const A = this._area(r);
    const R = 46 * k;
    for (let tries = 0; tries < 8; tries++) {
      const x = rnd(A.x0 + R + 10, A.x1 - R - 10), y = rnd(A.y0 + R, A.y1 - R);
      if (this.stars.some((s) => !s.got && Math.hypot(s.x - x, s.y - y) < s.r * 2.2)) continue;
      return { owner: r, x, y, r: R, age: 0, life: 6, got: false, frozen: false, spin: rnd(0, 6) };
    }
    return null;
  }

  // 📱 사람마다 쓰는 화면 영역 (혼자 = 전체, 둘이 = 왼쪽 반 / 오른쪽 반)
  _area(r) {
    const L = this.L, W = this.W;
    if (this.touchPlay === 'duo') return r.i === 0 ? { x0: 0, x1: W / 2, y0: L.playTop, y1: L.playBottom } : { x0: W / 2, x1: W, y0: L.playTop, y1: L.playBottom };
    return { x0: 0, x1: W, y0: L.playTop, y1: L.playBottom };
  }
  _ownerOfPoint(x) { // 📱 이 위치를 누른 사람
    const humans = this.racers.filter((r) => r.kind === 'touch');
    if (this.touchPlay === 'duo') return humans[x < this.W / 2 ? 0 : 1];
    return humans[0];
  }

  _hitStar(st) {
    const r = st.owner;
    if (r.kind === 'cam') {
      const slot = this.tracker.slots[r.slot];
      if (!slot?.body || !this.tracker.visible(r.slot, 400)) return false;
      const prev = slot.prevHands || [];
      for (const h of slot.body.hands) {
        let p = h, bd = 1e9;
        for (const q of prev) { const d = (q.x - h.x) ** 2 + (q.y - h.y) ** 2; if (d < bd) { bd = d; p = q; } }
        if (bd > 260 * 260) p = h;
        const rr = st.r + h.r * 0.55;
        if (segDist2(st.x, st.y, p.x, p.y, h.x, h.y) < rr * rr) return true;
      }
      return false;
    }
    for (const p of this.pointers.values()) {
      if (!p.down || this._ownerOfPoint(p.x) !== r) continue;
      const rr = st.r + 30;
      if (segDist2(st.x, st.y, p.px, p.py, p.x, p.y) < rr * rr) return true;
    }
    return false;
  }

  _collect(st) {
    const r = st.owner;
    st.got = true; st.gotAt = st.age;
    r.combo++;
    this.sound.star(r.combo);
    this.sound.pow(0.4);
    this.juice.hit(st.x, st.y, { c: r.color.main, p: 0.6, word: '슝!' });
    if (r.kind === 'touch') this.juice.buzz();
    if (this.state !== 'learn') { const q = this._laneXY(r); this.juice.fly(st.x, st.y, q.x, q.y, { c: '#ffd93d', n: 3 }); } // 별 힘이 내 말로 날아가서 앞으로 슝
    this._move(r, RULES.STAR_STEP, false);
  }

  // ───────── 꼼짝 판정 ─────────
  _watched(x) {
    const s = this.sullae, p = this.plan;
    if (s.scan) { const bx = this._beamX(); return Math.abs(x - bx) < 150; }
    if (s.twin && p.side !== 'B') { const mid = this.W / 2, m = 70; return p.side === 'L' ? x < mid + m : x > mid - m; }
    return true;
  }
  _beamX() { return lerp(-80, this.W + 80, clamp(this.phaseT / this.plan.look, 0, 1)); }
  _racerX(r) {
    if (r.kind === 'cam') return this.tracker.slots[r.slot]?.cx ?? this.W / 2;
    if (r.kind === 'touch') { const A = this._area(r); return (A.x0 + A.x1) / 2; }
    return this.W * (0.2 + r.i * 0.2);
  }

  _judge(dt) {
    const s = this.sullae, mode = this.mode;
    const thr = RULES.MOVE_THR * s.thr * mode.thr;
    for (const r of this.racers) {
      r.watched = false;
      if (r.finished || r.caughtT > 0) continue;
      if (r.kind === 'cpu') {
        if (r.cpuCatch != null && this.phaseT >= r.cpuCatch) { r.cpuCatch = null; this._caught(r); }
        continue;
      }
      const x = this._racerX(r);
      const watched = this._watched(x);
      r.watched = watched;
      if (r.kind === 'touch') {
        if (!watched || this.phaseT < RULES.TOUCH_GRACE) { r.moving = false; continue; }
        r.judged = true;
        r.moving = [...this.pointers.values()].some((p) => p.down && this._ownerOfPoint(p.x) === r);
        if (r.still.step(r.moving, dt, RULES.TOUCH_HOLD * mode.hold)) this._caught(r);
        continue;
      }
      // 카메라: 판정 유예 → 기준 자세 모으기 → 움직임 비교
      const slot = this.tracker.slots[r.slot];
      if (!slot?.body || !this.tracker.visible(r.slot, 500)) { r.moving = false; continue; }
      if (this.phaseT < this.lag) continue;
      if (!watched) { if (s.scan) { r.still.ready = false; r.still.acc = []; r.still.accT = 0; r.still.gauge = Math.max(0, r.still.gauge - dt); } continue; }
      r.judged = true;
      if (!r.still.ready) { if (this.newPose) r.still.collect(slot.body, this.poseDt); continue; }
      if (this.newPose) { const m = r.still.measure(slot.body); r.moving = m > thr; }
      if (r.still.step(r.moving, dt, RULES.MOVE_HOLD * s.hold * mode.hold)) this._caught(r);
    }
  }

  _caught(r) {
    const back = this.mode.back;
    r.pos = back == null ? 0 : Math.max(0, r.pos - back);
    r.caughtT = 1.4; r.combo = 0; r.moving = false; r.still.gauge = 0;
    this.sound.caught();
    this.shake = Math.max(this.shake, 6);
    const p = this._tagXY(r);
    const y = r.kind === 'touch' ? (this.L.playTop + this.L.playBottom) / 2 - 120 : p.y - 30;
    this.juice.hit(p.x, y + this.juice.u * 14, { c: '#e8505a', p: 0.85 }); this.sound.pow(0.8);
    if (r.kind === 'touch') this.juice.buzz([40, 40, 40]);
    this._text(p.x, y, this.state === 'learn' ? '걸렸다! 다시!' : back == null ? '걸렸다! 처음으로' : '걸렸다! 뒤로', '#e8505a', 34);
  }

  // ───────── 효과 ─────────
  _text(x, y, text, color, size = 28) { this.fx.push({ kind: 'text', x, y, text, color, size, age: 0, life: 1.1 }); }
  _spark(p, color, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = rnd(120, 420);
      this.fx.push({ kind: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, color, age: 0, life: rnd(0.4, 0.8), r: rnd(3, 7) });
    }
  }
  _confetti() {
    const cols = ['#ff6b6b', '#ffd93d', '#3ecfb2', '#4d96ff', '#9b5de5', '#ff9a3c'];
    for (let i = 0; i < 90; i++) this.fx.push({ kind: 'conf', x: rnd(0, this.W), y: rnd(-200, -10), vx: rnd(-60, 60), vy: rnd(120, 300), rot: rnd(0, 6), vr: rnd(-6, 6), color: cols[i % cols.length], age: 0, life: 3.2 });
  }
  _updateFx(dt) {
    this.juice.update(dt);
    for (const f of this.fx) {
      f.age += dt;
      if (f.kind === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 700 * dt; }
      else if (f.kind === 'conf') { f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; }
      else if (f.kind === 'text') f.y -= 40 * dt;
    }
    this.fx = this.fx.filter((f) => f.age < f.life);
    this.shake = Math.max(0, this.shake - dt * 40);
    if (this.lookFlash > 0) this.lookFlash -= dt;
  }

  // 카메라 대기실·결과 화면의 풍선: 손으로 톡 치면 시작
  _updateBalloons(dt) {
    if (!this.balloons.length || !this.camera) return;
    for (const b of this.balloons) {
      if (b.popped) { b.popped += dt; continue; }
      if (this.t - b.born < 0.8) continue;
      for (const body of this.lobbyBodies) {
        if (body.hands.some((h) => Math.hypot(h.x - b.x, h.y - b.y) < b.r + h.r * 0.6)) { this.popBalloon(b); break; }
      }
    }
    this.balloons = this.balloons.filter((b) => !b.popped || b.popped < 0.5);
  }
  popBalloon(b) {
    if (b.popped) return;
    b.popped = 0.001; this.sound.pop(); this.sound.pow(0.5); this.juice.hit(b.x, b.y, { c: b.color, p: 0.7 });
    if (b.action === 'start') { if (!this.start(this.lobbyFrom || 1)) b.popped = 0; }
    else this.emit('balloon', b.action);
  }

  // ───────── 📱 터치 ─────────
  _bindTouch() {
    const cv = this.cv;
    const loc = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * cv.width, y: (e.clientY - r.top) / r.height * cv.height }; };
    cv.addEventListener('pointerdown', (e) => {
      if (!this.touchPlay) return;
      const q = loc(e); this.pointers.set(e.pointerId, { ...q, px: q.x, py: q.y, down: true });
      this._touchCheck();
    });
    cv.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId); if (!p || !p.down) return;
      const q = loc(e); p.px = p.x; p.py = p.y; p.x = q.x; p.y = q.y;
      this._touchCheck();
    });
    const up = (e) => { this.pointers.delete(e.pointerId); };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  _touchCheck() {
    if (!this.playing || this.phase !== 'chant' || this.feinting || this.paused) return;
    for (const st of this.stars) if (!st.got && !st.frozen && this._hitStar(st)) this._collect(st);
  }

  // ───────── 그리기 ─────────
  draw() {
    const c = this.c, W = this.W, H = this.H;
    c.save();
    this.juice.fit(this.W, this.H); this.juice.push(c);
    if (this.shake > 0) c.translate(rnd(-this.shake, this.shake), rnd(-this.shake, this.shake) * 0.6);
    this._drawBg();
    if (this.state === 'demo') { this._drawDemo(); c.restore(); return; }
    if (this.camera && this.input?.hasFrame) {
      const v = this.view;
      c.drawImage(this.input.person, v.ox, v.oy, v.w, v.h);
    }
    this._drawSullaeArea(); // 술래가 돌아보는 게 언제나 잘 보이게 사람보다 위에
    if (this.touchPlay && ['play', 'intro', 'countdown', 'clear', 'lobby', 'learn'].includes(this.state)) this._drawAreas();
    this._drawStars();
    if (this.camera) this._drawCamTags(); else this._drawTouchTags();
    this._drawBubble();
    if (!['idle', 'lobby', 'learn'].includes(this.state)) this._drawTrack();
    this._drawHud();
    this._drawBalloons();
    this._drawFx(); this.juice.draw(c);
    this._drawOverlay();
    c.restore();
    if (this.debug) this._drawDebug();
  }

  _drawBg() {
    const W = this.W, H = this.H, tier = tierOf(this.stageIdx);
    const key = `${W}x${H}:${tier}:${ART.version}`;
    if (!this.bgCache || this.bgCache.key !== key) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const c = cv.getContext('2d');
      if (ART.bg) {
        const img = ART.bg, s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        c.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
        if (tier === 1) { c.fillStyle = 'rgba(255,120,60,0.2)'; c.fillRect(0, 0, W, H); }
        if (tier === 2) { c.fillStyle = 'rgba(20,25,80,0.45)'; c.fillRect(0, 0, W, H); }
      } else this._paintField(c, W, H, tier);
      this.bgCache = { key, cv };
    }
    this.c.drawImage(this.bgCache.cv, 0, 0);
  }

  // 코드로 그린 운동장: 하늘 · 언덕 · 큰 나무 · 술래까지 가는 길
  _paintField(c, W, H, tier) {
    const sky = [['#7fd0ff', '#dff4ff'], ['#ff9a76', '#ffe0b0'], ['#1b2147', '#45407e']][tier];
    let g = c.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (tier === 2) { c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const x = (i * 197) % W, y = (i * 53) % 150; c.globalAlpha = 0.5 + (i % 3) * 0.2; c.fillRect(x, y, 2.5, 2.5); } c.globalAlpha = 1; }
    if (tier === 0) { c.fillStyle = '#fff'; for (const [x, y, s] of [[0.15, 50, 1], [0.8, 70, 0.8], [0.45, 30, 0.6]]) { const cx = W * x; c.beginPath(); c.arc(cx, y, 22 * s, 0, 7); c.arc(cx + 26 * s, y - 8 * s, 28 * s, 0, 7); c.arc(cx + 56 * s, y, 22 * s, 0, 7); c.fill(); } }
    const hill = ['#7fcf72', '#c58b6a', '#2e4a5a'][tier], ground = ['#9be38a', '#e0b07a', '#3b6b55'][tier], ground2 = ['#86d676', '#d49d68', '#335f4b'][tier];
    c.fillStyle = hill; c.beginPath(); c.ellipse(W * 0.2, 175, W * 0.32, 60, 0, Math.PI, 0); c.ellipse(W * 0.82, 178, W * 0.3, 50, 0, Math.PI, 0); c.fill();
    g = c.createLinearGradient(0, 160, 0, H); g.addColorStop(0, ground2); g.addColorStop(1, ground);
    c.fillStyle = g; c.fillRect(0, 160, W, H - 160);
    // 길 (멀리 술래 쪽으로 좁아짐)
    c.fillStyle = ['#f3dfb0', '#f0cfa0', '#6f7f6c'][tier];
    c.beginPath(); c.moveTo(W / 2 - 46, 168); c.lineTo(W / 2 + 46, 168); c.lineTo(W / 2 + W * 0.36, H); c.lineTo(W / 2 - W * 0.36, H); c.closePath(); c.fill();
    // 큰 나무 (술래 뒤)
    const tx = W / 2, ty = 168;
    c.fillStyle = ['#8b5a2b', '#7a4a22', '#4a3a2a'][tier]; c.fillRect(tx - 14, ty - 92, 28, 92);
    c.fillStyle = ['#4caf50', '#6b9a3c', '#2f5a3a'][tier];
    for (const [dx, dy, r] of [[0, -120, 58], [-55, -96, 42], [55, -96, 42], [-30, -150, 40], [30, -150, 40]]) { c.beginPath(); c.arc(tx + dx, ty + dy, r, 0, 7); c.fill(); }
    // 풀숲
    c.fillStyle = ['#5fbf5a', '#b98a5a', '#2a5040'][tier];
    for (const x of [0.06, 0.3, 0.7, 0.94]) { c.beginPath(); c.arc(W * x, 190, 24, Math.PI, 0); c.arc(W * x + 26, 190, 18, Math.PI, 0); c.fill(); }
  }

  _drawSullaeArea() {
    const c = this.c, L = this.L, s = this.sullae;
    const look = this.playing && this.phase === 'look';
    const pose = this.playing ? this.sPose : this.state === 'clear' ? 'front' : 'back';
    let bob = 0;
    if (pose === 'back' && this.playing && this.phase === 'chant') bob = Math.abs(Math.sin(this.t * 7)) * 3;
    if (s.twin) {
      const side = this.plan?.side || 'B';
      const turned = (k) => side === 'B' || side === k;
      const pl = turned('L') ? pose : (pose === 'front' ? 'back' : pose === 'half' && this.phase !== 'chant' ? 'back' : pose);
      const pr = turned('R') ? pose : (pose === 'front' ? 'back' : pose === 'half' && this.phase !== 'chant' ? 'back' : pose);
      drawSullae(c, 'jangseung', pl, L.sx - 92, L.sy - bob, L.sh, { look: look && turned('L') });
      drawSullae(c, 'jangseung', pr, L.sx + 92, L.sy - bob, L.sh * 0.94, { look: look && turned('R'), female: true });
      if (look) for (const k of ['L', 'R']) if (turned(k)) this._eyeRays(L.sx + (k === 'L' ? -92 : 92), L.sy - L.sh * 0.6);
    } else {
      drawSullae(c, s.id, pose, L.sx, L.sy - bob, L.sh, { look });
      if (look && !s.scan) this._eyeRays(L.sx, L.sy - L.sh * 0.68);
    }
    if (look && s.scan) {
      const bx = this._beamX();
      c.save();
      c.fillStyle = 'rgba(255,70,70,0.18)';
      c.beginPath(); c.moveTo(L.sx - 6, L.sy - L.sh * 0.72); c.lineTo(L.sx + 6, L.sy - L.sh * 0.72); c.lineTo(bx + 120, this.H); c.lineTo(bx - 120, this.H); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,90,90,0.16)'; c.fillRect(bx - 120, L.playTop - 40, 240, this.H);
      c.restore();
    }
  }
  _eyeRays(x, y) {
    const c = this.c, a = 0.25 + Math.sin(this.t * 12) * 0.08;
    c.save(); c.strokeStyle = `rgba(255,80,80,${a})`; c.lineWidth = 3;
    for (let k = -3; k <= 3; k++) { const ang = Math.PI / 2 + k * 0.28; c.beginPath(); c.moveTo(x + Math.cos(ang) * 40, y + Math.sin(ang) * 30); c.lineTo(x + Math.cos(ang) * 90, y + Math.sin(ang) * 70); c.stroke(); }
    c.restore();
  }

  _drawAreas() {
    const c = this.c, L = this.L;
    c.save();
    if (this.touchPlay === 'duo') {
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 4; c.setLineDash([14, 12]);
      c.beginPath(); c.moveTo(this.W / 2, L.playTop - 10); c.lineTo(this.W / 2, L.playBottom); c.stroke(); c.setLineDash([]);
    }
    c.restore();
  }

  _drawStars() {
    const c = this.c;
    for (const st of this.stars) {
      const t = st.age, appear = clamp(t / 0.25, 0, 1), fade = clamp((st.life - t) / 0.6, 0, 1);
      let s = st.r * (0.4 + 0.6 * appear) * (st.got ? 1 + (t - st.gotAt) * 3 : 1);
      const alpha = st.got ? clamp(1 - (t - st.gotAt) / 0.12, 0, 1) : fade;
      if (!st.got && !st.frozen) s *= 1 + Math.sin(t * 6 + st.spin) * 0.05;
      c.save(); c.globalAlpha = alpha; c.translate(st.x, st.y); c.rotate(Math.sin(t * 2 + st.spin) * 0.25);
      const col = st.frozen ? '#c7c2d4' : '#ffd93d';
      c.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? s * 0.48 : s; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      c.closePath(); c.fillStyle = col; c.fill();
      c.lineWidth = 5; c.strokeStyle = st.frozen ? '#8d86a0' : st.owner.color.dark; c.stroke();
      if (!st.frozen) { c.fillStyle = INK; c.beginPath(); c.arc(-s * 0.16, -s * 0.05, s * 0.07, 0, 7); c.arc(s * 0.16, -s * 0.05, s * 0.07, 0, 7); c.fill(); }
      c.restore();
    }
  }

  _tagXY(r) {
    if (r.kind === 'cam') { const b = this.tracker.slots[r.slot]?.body; return b ? { x: b.headX, y: Math.max(this.L.playTop - 10, b.headY - 18) } : { x: this.W / 2, y: 300 }; }
    if (r.kind === 'touch') { const A = this._area(r); return { x: (A.x0 + A.x1) / 2, y: A.y0 + 10 }; }
    return this._laneXY(r);
  }

  // 이름표 + 흔들림 게이지 (카메라: 머리 위)
  _drawCamTags() {
    const c = this.c;
    if (this.state === 'lobby' || this.state === 'over') {
      this.lobbyBodies.forEach((b, i) => {
        const col = PLAYER_COLORS[i];
        this._pill(b.headX, Math.max(250, b.headY - 18), `${i + 1} ${col.name}`, col.main, '#fff', 26);
      });
      return;
    }
    if (!['countdown', 'intro', 'play', 'clear', 'learn'].includes(this.state)) return;
    for (const r of this.racers) {
      if (!this.tracker.visible(r.slot, 900)) continue;
      const p = this._tagXY(r);
      this._tag(r, p.x, p.y);
      if (r.caughtT > 0) this._bigX(p.x, p.y + 90, r.caughtT);
    }
  }
  _drawTouchTags() {
    if (!['countdown', 'intro', 'play', 'clear', 'learn'].includes(this.state)) return;
    for (const r of this.racers) {
      if (r.kind !== 'touch') continue;
      const p = this._tagXY(r);
      this._tag(r, p.x, p.y);
      if (r.caughtT > 0) this._bigX(p.x, (this.L.playTop + this.L.playBottom) / 2, r.caughtT);
    }
  }
  _tag(r, x, y) {
    const c = this.c, look = this.playing && this.phase === 'look';
    let label = r.name;
    if (r.finished) label = `${r.name} ${r.place}등`;
    this._pill(x, y, label, r.color.main, '#fff', 26);
    if (look && r.judged && !r.finished && r.caughtT <= 0) {
      const g = clamp(r.still.gauge, 0, 1), w = 96;
      c.save();
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.roundRect(x - w / 2, y + 22, w, 16, 8); c.fill(); c.stroke();
      c.fillStyle = g > 0.6 ? '#ff4d4d' : g > 0.25 ? '#ffb000' : '#3ecfb2';
      c.beginPath(); c.roundRect(x - w / 2 + 3, y + 25, Math.max(10, (w - 6) * Math.max(g, 0.08)), 10, 5); c.fill();
      c.font = font(20); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = INK;
      c.fillText(g < 0.15 ? '얼음' : '!', x + w / 2 + 6, y + 31);
      c.restore();
    } else if (look && !r.watched && !r.finished && r.caughtT <= 0) {
      this._pill(x, y + 30, '휴~', '#ffffff', INK, 18);
    }
  }
  _bigX(x, y, t) {
    const c = this.c, s = 70 + (1.4 - t) * 20;
    c.save(); c.globalAlpha = clamp(t / 0.5, 0, 1); c.lineCap = 'round';
    c.strokeStyle = '#fff'; c.lineWidth = 26; c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y + s); c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.stroke();
    c.strokeStyle = '#e8505a'; c.lineWidth = 16; c.stroke();
    c.restore();
  }
  _pill(x, y, text, bg, fg, size = 24) {
    const c = this.c;
    c.save(); c.font = font(size); c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(text).width + size * 1.1, h = size * 1.6;
    c.fillStyle = 'rgba(20,60,36,0.28)'; c.beginPath(); c.roundRect(x - w / 2, y - h / 2 + 4, w, h, h / 2); c.fill();
    c.fillStyle = bg; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, h / 2); c.fill();
    c.fillStyle = fg; c.fillText(text, x, y + 1);
    c.restore();
  }

  // 노래 말풍선: 부른 글자 진하게, 지금 글자 크게 / 마술사는 글자 대신 음표
  _drawBubble() {
    if (this.state !== 'play') return;
    const c = this.c, L = this.L, s = this.sullae;
    const look = this.phase === 'look';
    const cell = Math.min(s.twin && L.wide ? 36 : 40, (this.W - 60) / 11), w = cell * 10 + 34, h = 50;
    const x0 = L.wide ? L.sx + (s.twin ? 146 : 86) : L.sx - w / 2, y0 = L.bubbleY;
    c.save();
    c.fillStyle = 'rgba(20,60,36,0.28)'; c.beginPath(); c.roundRect(x0, y0 + 4, w, h, 25); c.fill();
    c.fillStyle = look ? '#ff4d4d' : '#fff'; c.beginPath(); c.roundRect(x0, y0, w, h, 25); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (look) {
      c.font = font(34); c.fillStyle = '#fff'; c.fillText('꼼짝!', x0 + w / 2, y0 + h / 2 + 2);
    } else {
      const cur = this.phase === 'chant' ? this.lastSyl : this.phase === 'turning' ? 9 : -1;
      for (let i = 0; i < 10; i++) {
        const x = x0 + 17 + cell * (i + 0.5);
        const sung = i <= cur, now = i === cur && this.phase === 'chant';
        if (s.hideText) {
          if (!sung) continue;
          c.font = font(now ? 30 : 24); c.fillStyle = '#9b5de5'; c.fillText('♪', x, y0 + h / 2 + (now ? -2 : 1));
          continue;
        }
        c.font = font(now ? 33 : 27);
        c.fillStyle = sung ? (now ? '#e8505a' : INK) : '#cfc8dd';
        c.fillText(CHANT[i], x, y0 + h / 2 + (now ? -3 : 1));
      }
      if (this.feinting) { c.font = font(28); c.fillStyle = '#e8505a'; c.fillText('?', x0 + w + 16, y0 + h / 2); }
      if (s.chunks && this.phase === 'chant' && cycleAt(this.plan, this.phaseT).kind === 'gap') this._pill(x0 + w + 46, y0 + h / 2, '삑!', '#fff', INK, 22);
    }
    c.restore();
  }

  _laneXY(r) {
    const L = this.L, x0 = 120, x1 = this.W - 90;
    const idx = this.racers.indexOf(r);
    return { x: lerp(x0, x1, r.pos / RULES.TRACK), y: L.trackTop + 24 + idx * 17 };
  }

  // 아래 트랙: 사람마다 한 줄, 출발 → 술래 앞
  _drawTrack() {
    if (!this.racers.length) return;
    const c = this.c, L = this.L, W = this.W, x0 = 120, x1 = W - 90;
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.94)'; c.beginPath(); c.roundRect(24, L.trackTop, W - 48, L.trackH, 18); c.fill();
    c.font = font(16, 800); c.fillStyle = '#7a6b8f'; c.textBaseline = 'middle';
    c.textAlign = 'left'; c.fillText('출발', 38, L.trackTop + 12);
    c.textAlign = 'right'; c.fillText('술래 앞', W - 38, L.trackTop + 12);
    // 결승선
    c.fillStyle = INK; for (let k = 0; k < this.racers.length * 2 + 1; k++) if (k % 2 === 0) c.fillRect(x1 + 14, L.trackTop + 16 + k * 8.5, 7, 8.5);
    this.racers.forEach((r, idx) => {
      const y = L.trackTop + 24 + idx * 17;
      c.strokeStyle = 'rgba(43,33,64,0.15)'; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); c.setLineDash([]);
      c.font = font(14, 900); c.textAlign = 'right'; c.fillStyle = r.color.dark; c.fillText(r.name, x0 - 16, y + 1);
      const p = this._laneXY(r);
      const moving = this.state === 'play' && this.phase === 'chant' && !this.feinting && !r.finished;
      const hop = moving ? Math.abs(Math.sin(this.t * 10 + r.bob)) * 4 : 0;
      c.fillStyle = r.color.main; c.strokeStyle = INK; c.lineWidth = 2.5;
      c.beginPath(); c.arc(p.x, p.y - hop, 10, 0, 7); c.fill(); c.stroke();
      c.fillStyle = INK; c.beginPath(); c.arc(p.x + 2.5, p.y - hop - 2, 1.8, 0, 7); c.arc(p.x + 6.5, p.y - hop - 2, 1.8, 0, 7); c.fill();
      if (r.caughtT > 0) { c.font = font(18); c.textAlign = 'center'; c.fillStyle = '#e8505a'; c.fillText('✖', p.x, p.y - 18); }
      if (r.finished) { c.font = font(15); c.textAlign = 'center'; c.fillStyle = INK; c.fillText(`${r.place}`, p.x, p.y + 1); }
    });
    c.restore();
  }

  _drawHud() {
    const c = this.c, s = this.sullae;
    if (!['play', 'intro', 'clear', 'countdown'].includes(this.state)) return;
    c.save();
    this._pillLeft(20, 34, `${this.stageIdx + 1}단계 · ${s.name}${this.modeKey === 'kid' ? '' : ''}`, '#fff', INK, 24);
    if (this.state === 'play' || this.state === 'clear') {
      const left = Math.max(0, RULES.STAGE_LIMIT_SEC - this.stageT);
      this._pillLeft(20, 80, `${this.stageT.toFixed(1)}초`, left < 15 && this.state === 'play' ? '#ffd0d0' : '#fff', INK, 22);
      if (left < 15 && this.state === 'play') { c.font = font(18, 800); c.fillStyle = '#e8505a'; c.textAlign = 'left'; c.fillText(`${Math.ceil(left)}초 남았어요`, 24, 120); }
    }
    c.restore();
  }
  _pillLeft(x, y, text, bg, fg, size) {
    const c = this.c;
    c.save(); c.font = font(size); const w = c.measureText(text).width + size * 1.1; c.restore();
    this._pill(x + w / 2, y, text, bg, fg, size);
  }

  _drawBalloons() {
    const c = this.c;
    for (const b of this.balloons) {
      const bob = Math.sin(this.t * 2.4 + b.x) * 8, y = b.y + bob;
      const s = b.popped ? 1 + b.popped * 3 : clamp((this.t - b.born) / 0.4, 0.2, 1);
      c.save(); c.globalAlpha = b.popped ? clamp(1 - b.popped * 2, 0, 1) : 1;
      c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x, y + b.r * s); c.quadraticCurveTo(b.x + 10, y + b.r * s + 40, b.x, y + b.r * s + 80); c.stroke();
      c.fillStyle = b.color; c.lineWidth = 5;
      c.beginPath(); c.ellipse(b.x, y, b.r * 0.92 * s, b.r * s, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(b.x - b.r * 0.35 * s, y - b.r * 0.4 * s, b.r * 0.16 * s, b.r * 0.28 * s, -0.5, 0, 7); c.fill();
      c.font = font(Math.round(26 * s)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
      c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(b.label, b.x, y); c.fillText(b.label, b.x, y);
      c.restore();
    }
  }

  _drawFx() {
    const c = this.c;
    for (const f of this.fx) {
      const a = 1 - f.age / f.life;
      c.save();
      if (f.kind === 'spark') { c.globalAlpha = a; c.fillStyle = f.color; c.beginPath(); c.arc(f.x, f.y, f.r * a + 1, 0, 7); c.fill(); }
      else if (f.kind === 'conf') { c.globalAlpha = Math.min(1, a * 2); c.translate(f.x, f.y); c.rotate(f.rot); c.fillStyle = f.color; c.fillRect(-6, -3, 12, 6); }
      else if (f.kind === 'text') {
        c.globalAlpha = Math.min(1, a * 2); c.font = font(f.size); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 6; c.strokeStyle = '#fff'; c.strokeText(f.text, f.x, f.y); c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
      }
      c.restore();
    }
  }

  _drawOverlay() {
    const c = this.c, W = this.W, H = this.H, L = this.L;
    // 쳐다보는 동안: 화면 가장자리가 빨갛게
    if (this.playing && this.phase === 'look') {
      const a = 0.35 + Math.sin(this.t * 8) * 0.1;
      c.save(); c.strokeStyle = `rgba(255,60,60,${a})`; c.lineWidth = 26; c.strokeRect(0, 0, W, H); c.restore();
      if (this.lookFlash > 0) {
        const k = clamp(this.lookFlash / 0.9, 0, 1), s = 1 + (1 - k) * 0.2;
        c.save(); c.globalAlpha = Math.min(1, k * 2); c.translate(W / 2, H * 0.43); c.scale(s, s);
        c.font = font(110); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 14; c.strokeStyle = INK; c.strokeText('꼼짝!', 0, 0); c.fillStyle = '#ff4d4d'; c.fillText('꼼짝!', 0, 0);
        c.restore();
      }
    }
    if (this.state === 'countdown') {
      const n = Math.max(1, Math.ceil(this.cd)), k = this.cd - Math.floor(this.cd);
      c.save(); c.translate(W / 2, H * 0.47); c.scale(1 + k * 0.4, 1 + k * 0.4);
      c.font = font(170); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 16; c.strokeStyle = INK; c.strokeText(String(n), 0, 0); c.fillStyle = '#ffd93d'; c.fillText(String(n), 0, 0);
      c.restore();
    }
    if (this.state === 'intro') this._introCard();
    if (this.state === 'clear') this._clearCard();
    if (this.state === 'lobby') this._lobbyText();
    if (this.hold) {
      c.save(); c.fillStyle = 'rgba(20,12,50,0.55)'; c.fillRect(0, 0, W, H);
      this._pill(W / 2, H / 2, '화면 안에 서 주세요', '#fff', INK, 40); c.restore();
    }
    if (this.camera && this.input?.close?.on && ['lobby', 'play', 'intro', 'countdown'].includes(this.state)) {
      const cl = this.input.close, v = this.view;
      this._pill(clamp(v.ox + cl.x / this.W * v.w, 200, W - 200), clamp(v.oy + cl.y / this.H * v.h, 260, H - 160), '한 걸음 뒤로!', '#ffd93d', INK, 30);
    }
    if (this.paused) { c.save(); c.fillStyle = 'rgba(20,12,50,0.3)'; c.fillRect(0, 0, W, H); c.restore(); }
  }

  _card(x, y, w, h) {
    const c = this.c;
    c.save();
    c.beginPath(); c.roundRect(x, y + 7, w, h, 28); c.fillStyle = '#c3dccb'; c.fill();
    c.beginPath(); c.roundRect(x, y, w, h, 28); c.fillStyle = '#fff'; c.fill(); c.restore();
  }

  _introCard() {
    const c = this.c, W = this.W, H = this.H, s = this.sullae;
    const k = clamp(this.introT / 0.35, 0, 1), out = clamp((RULES.INTRO_SEC - this.introT) / 0.3, 0, 1);
    const w = Math.min(760, W - 40), h = 300, x = (W - w) / 2, y = H * 0.32 - (1 - k) * 60;
    c.save(); c.globalAlpha = Math.min(k, out);
    this._card(x, y, w, h);
    const fx = x + 150;
    if (s.twin) { drawSullae(c, 'jangseung', 'front', fx - 42, y + h - 30, 210); drawSullae(c, 'jangseung', 'front', fx + 48, y + h - 30, 196, { female: true }); }
    else drawSullae(c, s.id, 'front', fx, y + h - 30, 220);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = font(30); c.fillStyle = '#e8505a'; c.fillText(`${this.stageIdx + 1}단계 술래`, x + 290, y + 78);
    c.font = font(60); c.fillStyle = INK; c.fillText(s.name, x + 290, y + 146);
    c.font = font(24, 800); c.fillStyle = '#5a4d72';
    this._wrap(this.modeKey === 'kid' ? s.tip.replace('!', '') + ' (천천히)' : s.tip, x + 290, y + 196, w - 320, 32);
    c.restore();
  }
  // 띄어쓰기 단위로 줄 바꿈 (한 단어가 너무 길면 글자 단위)
  _wrap(text, x, y, maxW, lh) {
    const c = this.c; let line = '', yy = y;
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (c.measureText(next).width > maxW && line) { c.fillText(line, x, yy); line = word; yy += lh; }
      else line = next;
    }
    if (line) c.fillText(line, x, yy);
  }

  _clearCard() {
    const c = this.c, W = this.W, H = this.H;
    const k = clamp(this.clearT / 0.3, 0, 1);
    const w = Math.min(700, W - 40), h = 200, x = (W - w) / 2, y = H * 0.36;
    c.save(); c.globalAlpha = k;
    this._card(x, y, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = font(52); c.fillStyle = '#e8505a';
    const last = this.stageIdx + 1 >= SULLAE.length;
    c.fillText(last ? '술래 10명 모두 이겼어요!' : `${this.stageIdx + 1}단계 성공!`, W / 2, y + 62);
    const order = [...this.racers].sort((a, b) => (a.finished ? a.place : 99) - (b.finished ? b.place : 99) || b.pos - a.pos);
    const t = this.times[this.times.length - 1] || 0;
    c.font = font(26, 800); c.fillStyle = INK;
    c.fillText(`${order[0].name} 1등 · ${t.toFixed(1)}초`, W / 2, y + 122);
    c.font = font(20, 800); c.fillStyle = '#7a6b8f';
    c.fillText(order.slice(1).map((r, i) => `${i + 2}등 ${r.name}`).join(' · '), W / 2, y + 162);
    c.restore();
  }

  _lobbyText() {
    const W = this.W;
    if (this.camera) {
      const n = this.lobbyBodies.length;
      this._pill(W / 2, this.H - 52, n ? `${n}명 보여요 · 풍선을 손으로 톡!` : '한 줄로 나란히 서 주세요 (최대 4명)', '#fff', INK, 28);
    } else {
      this._pill(W / 2, 300, this.touchPlay === 'duo' ? '화면 왼쪽 반은 1P, 오른쪽 반은 2P' : '별을 톡톡! 술래가 보면 손을 떼요', '#fff', INK, 28);
    }
  }

  _drawDebug() {
    const c = this.c, v = this.input;
    const lines = [];
    if (v) lines.push(`인식 ${v.fps.toFixed(1)}fps · 분리 ${v.segMs.toFixed(0)}ms · 자세 ${v.poseMs.toFixed(0)}ms · ${v.delegate}/${v.poseDelegate}${v.threaded ? ' · 워커' : ''}`);
    lines.push(`상태 ${this.state}/${this.phase} ${this.phaseT?.toFixed(2)} · 술래 ${this.sullae.id}`);
    for (const r of this.racers) if (r.kind !== 'cpu') lines.push(`${r.name}: 움직임 ${r.still.m.toFixed(3)} 게이지 ${r.still.gauge.toFixed(2)} ${r.still.ready ? '기준OK' : ''}`);
    c.save(); c.font = '600 16px monospace'; c.textBaseline = 'top';
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(this.W - 560, 140, 540, lines.length * 22 + 10);
    c.fillStyle = '#fff'; lines.forEach((l, i) => c.fillText(l, this.W - 552, 146 + i * 22));
    if (this.camera) for (const s of this.tracker.slots) if (s.body) for (const h of s.body.hands) { c.strokeStyle = '#0ff'; c.lineWidth = 2; c.beginPath(); c.arc(h.x, h.y, h.r, 0, 7); c.stroke(); }
    c.restore();
  }
}
