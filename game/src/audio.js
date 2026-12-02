// audio.js — a tiny WebAudio synthesiser. Every sound is generated from oscillators and
// noise buffers at play time, so the game ships no audio files and loads nothing over the
// network. The AudioContext is created lazily on the first user gesture (browsers require
// that) and can be muted with M.

export class AudioFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._master = null;
    this._noiseBuffer = null;
  }

  // Called from a real user gesture (click / keypress) before the game starts.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._master = this.ctx.createGain();
      this._master.gain.value = this.muted ? 0 : 0.32;
      this._master.connect(this.ctx.destination);
      this._noiseBuffer = this._makeNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this._master) this._master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  _makeNoiseBuffer() {
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _tone(type, freq0, freq1, dur, gain, delay = 0) {
    if (!this.ctx || !this._master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, t0);
    if (freq1 !== freq0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this._master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, gain, filterFreq, delay = 0) {
    if (!this.ctx || !this._master || !this._noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterFreq * 0.15), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this._master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  shoot() {
    this._tone('square', 720, 180, 0.08, 0.10);
  }

  hit() {
    this._noise(0.18, 0.28, 1400);
    this._tone('sawtooth', 200, 60, 0.22, 0.22);
  }

  explode(big = false) {
    this._noise(big ? 0.5 : 0.3, big ? 0.5 : 0.3, big ? 900 : 1600);
    this._tone('triangle', big ? 160 : 120, 40, big ? 0.5 : 0.32, big ? 0.4 : 0.28);
  }

  enemyShot() {
    this._tone('square', 260, 120, 0.1, 0.06);
  }

  combo(level) {
    const f = 440 * Math.pow(1.12, Math.min(level, 12));
    this._tone('sine', f, f, 0.09, 0.14);
  }

  waveStart() {
    this._tone('square', 330, 330, 0.1, 0.16);
    this._tone('square', 440, 440, 0.1, 0.16, 0.1);
    this._tone('square', 660, 660, 0.16, 0.18, 0.2);
  }

  gameOver() {
    this._tone('sawtooth', 440, 110, 0.9, 0.2);
    this._noise(0.8, 0.25, 700, 0.05);
  }

  start() {
    this._tone('square', 330, 660, 0.18, 0.16);
    this._tone('square', 440, 880, 0.2, 0.16, 0.12);
  }
}
