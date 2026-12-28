// 꼼짝! 무궁화 효과음 — 기본 소리 엔진(직접 합성, 음원 파일 없음)에 노래·술래 소리를 더함
//  "무궁화 꽃이 피었습니다"는 글자마다 음 하나로 불러요 (술래마다 목소리 색이 다름)
import { Sound } from './audio.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// 술래 목소리: base = 기준 음(미디 번호), type = 소리 모양
const VOICES = {
  turtle: { base: 60, type: 'sine', vol: 0.32 },
  bear: { base: 55, type: 'triangle', vol: 0.32 },
  teacher: { base: 67, type: 'triangle', vol: 0.26 },
  whistle: { base: 84, type: 'sine', vol: 0.2, trill: true },
  doctor: { base: 64, type: 'sine', vol: 0.3 },
  owl: { base: 62, type: 'sine', vol: 0.3, hoot: true },
  magic: { base: 72, type: 'triangle', vol: 0.24, sparkle: true },
  robot: { base: 72, type: 'square', vol: 0.11 },
  jang: { base: 57, type: 'triangle', vol: 0.26, harmony: true },
  dino: { base: 48, type: 'sawtooth', vol: 0.12, growl: true },
};

export class GameSound extends Sound {
  _noise(dur, { type = 'bandpass', freq = 1800, q = 1.2, vol = 0.4, when = 0, slideTo = null } = {}) {
    if (!this.ctx || !this.noise) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + dur + 0.05);
  }

  // 떨리는 소리 (호루라기)
  _trill(freq, dur, vol) {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq; lfo.frequency.value = 28; lg.gain.value = freq * 0.04;
    lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); lfo.start(t); o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
  }

  // 노래 글자 하나
  chant(voice, semi, dur) {
    this.sfx(() => {
      const v = VOICES[voice] || VOICES.turtle;
      const f = midi(v.base + semi), d = Math.max(0.08, Math.min(dur * 0.92, 0.9));
      if (v.trill) { this._trill(f, Math.min(d, 0.35), v.vol); return; }
      this.tone(f, d, { type: v.type, vol: v.vol, slide: v.hoot ? f * 0.9 : null });
      if (v.harmony) this.tone(midi(v.base + semi + 4), d, { type: 'sine', vol: v.vol * 0.6 });
      if (v.sparkle) this.tone(f * 2, d * 0.5, { type: 'sine', vol: 0.06, when: 0.02 });
      if (v.growl) this._noise(d * 0.8, { type: 'lowpass', freq: 380, vol: 0.18 });
    });
  }
  whistleLong() { this.sfx(() => this._trill(midi(86), 0.55, 0.22)); }
  // 휙 돌아보기
  turn(fast = false) { this.sfx(() => this._noise(fast ? 0.18 : 0.28, { type: 'bandpass', freq: 600, slideTo: 2800, q: 0.9, vol: 0.32 })); }
  // "꼼짝!" 띵동
  freeze() { this.sfx(() => { this.tone(988, 0.1, { type: 'square', vol: 0.12 }); this.tone(1319, 0.22, { type: 'square', vol: 0.12, when: 0.09 }); }); }
  // 돌아보는 척 "흠?"
  feint() { this.sfx(() => this.tone(330, 0.22, { type: 'triangle', vol: 0.2, slide: 520 })); }
  // 걸림 "삐익—"
  caught() {
    this.sfx(() => {
      this.tone(220, 0.5, { type: 'sawtooth', vol: 0.14, slide: 140 });
      this.tone(233, 0.5, { type: 'square', vol: 0.06, slide: 150 });
      this._noise(0.25, { type: 'lowpass', freq: 900, vol: 0.2 });
    });
  }
  star(n = 0) {
    this.sfx(() => {
      const base = 880 * Math.pow(2, Math.min(n, 8) / 12);
      this.tone(base, 0.1, { type: 'triangle', vol: 0.24, slide: base * 1.5 });
      this.tone(base * 2, 0.16, { type: 'sine', vol: 0.1, when: 0.05 });
    });
  }
  arrive() { this.sfx(() => [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', vol: 0.22, when: i * 0.07 }))); }
  stageClear() { this.sfx(() => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.22, when: i * 0.1 }))); }
  gameOver() { this.sfx(() => [523, 440, 349, 262].forEach((f, i) => this.tone(f, 0.28, { type: 'triangle', vol: 0.22, when: i * 0.18 }))); }
  allClear() {
    this.stageClear();
    this.sfx(() => [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, { type: 'square', vol: 0.08, when: 0.8 + i * 0.12 })));
  }
  roar() { this.sfx(() => { this._noise(0.6, { type: 'lowpass', freq: 600, slideTo: 150, vol: 0.4 }); this.tone(90, 0.5, { type: 'sawtooth', vol: 0.12, slide: 60 }); }); }
  scanHum() { this.sfx(() => this.tone(150, 0.12, { type: 'square', vol: 0.04 })); }
  // 손맛: 낮은 '퍽' 위에 짧은 '착' (p = 세기 0~1). 다른 소리와 겹쳐서 맞는 느낌을 더함
  pow(p = 0.5) {
    this.sfx(() => {
      this.tone(150 + p * 50, 0.1 + p * 0.06, { type: 'sine', vol: 0.2 + p * 0.25, slide: 55 });
      this._noise(0.05, { type: 'highpass', freq: 3000, vol: 0.1 + p * 0.14 });
    });
  }
  pop() { this.sfx(() => { this.tone(660, 0.08, { type: 'triangle', vol: 0.25, slide: 1200 }); this._noise(0.08, { type: 'highpass', freq: 2000, vol: 0.2 }); }); }
}
