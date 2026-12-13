// Synthesised sound for the pier: no audio files, just oscillators and
// filtered noise shaped into splashes, plips, reel clicks and a small
// catch jingle. Everything is created lazily on the first user gesture.

export class PierAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientNodes = null;
  }

  ensure() {
    if (this.ctx || typeof window === "undefined") return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  // A slow wash of filtered noise for lake water against the pier posts.
  startAmbient() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.96 + white * 0.04;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    lfo.start();
    this.ambientNodes = { src, lfo };
  }

  tone(freq, dur, { type = "sine", gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { freq = 900, gain = 0.2, delay = 0, q = 0.8 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  cast() { this.noise(0.28, { freq: 1600, gain: 0.12 }); }
  splash(big = false) {
    this.noise(big ? 0.5 : 0.3, { freq: big ? 650 : 900, gain: big ? 0.3 : 0.18 });
    this.tone(big ? 220 : 320, 0.18, { slideTo: 90, gain: 0.08 });
  }
  plip() { this.tone(880, 0.12, { slideTo: 1400, gain: 0.14 }); }
  bite() {
    this.tone(1175, 0.1, { gain: 0.2 });
    this.tone(1568, 0.14, { gain: 0.2, delay: 0.07 });
  }
  hook() { this.noise(0.15, { freq: 2200, gain: 0.16 }); this.tone(520, 0.12, { slideTo: 780, gain: 0.12 }); }
  reelClick() { this.noise(0.03, { freq: 3000, gain: 0.05, q: 4 }); }
  strain() { this.tone(196, 0.22, { type: "sawtooth", gain: 0.05, slideTo: 247 }); }
  snap() {
    this.noise(0.12, { freq: 3400, gain: 0.28, q: 2 });
    this.tone(880, 0.3, { slideTo: 110, gain: 0.16, delay: 0.02 });
  }
  escape() { this.splash(true); this.tone(392, 0.35, { slideTo: 262, gain: 0.12, delay: 0.08 }); }
  caught(trophy = false) {
    const notes = trophy ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
    notes.forEach((f, i) => this.tone(f, 0.32, { gain: 0.16, delay: i * 0.09 }));
    this.splash(true);
  }
  coin() {
    this.tone(1568, 0.09, { gain: 0.12 });
    this.tone(2093, 0.16, { gain: 0.12, delay: 0.06 });
  }
  denied() { this.tone(185, 0.18, { type: "square", gain: 0.06 }); }
  dayEnd(good) {
    const notes = good ? [392, 523, 659, 784] : [392, 330, 262];
    notes.forEach((f, i) => this.tone(f, 0.5, { gain: 0.14, delay: i * 0.16 }));
  }
}
