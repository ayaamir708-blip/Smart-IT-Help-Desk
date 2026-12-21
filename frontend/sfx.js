/* Smart IT robot sound engine: every sound is synthesized with Web Audio (no files to download). */
const KEY = 'smartit-sound-muted';
let ctx = null, master = null, noiseBuf = null, thinkTimer = null;
export const SFX = {
  muted: localStorage.getItem(KEY) === '1',
  unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  },
  setMuted(m) {
    this.muted = m; localStorage.setItem(KEY, m ? '1' : '0');
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05);
    if (m && 'speechSynthesis' in window) speechSynthesis.cancel();
  },
  ready() { return ctx && !this.muted; },

  tone(freq, { at = 0, dur = 0.12, type = 'sine', vol = 0.05, to = null, attack = 0.008 } = {}) {
    if (!this.ready()) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  },
  noise({ at = 0, dur = 0.6, from = 300, to = 2400, q = 1.2, vol = 0.05 } = {}) {
    if (!this.ready()) return;
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6);
    f.frequency.exponentialRampToValueAtTime(from * 1.4, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  },
  /* robot joints: a short geared motor whir */
  servo(dur = 0.45, pitch = 1) {
    if (!this.ready()) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(140 * pitch, t);
    o.frequency.linearRampToValueAtTime(320 * pitch, t + dur * 0.3); o.frequency.linearRampToValueAtTime(210 * pitch, t + dur);
    lfo.frequency.value = 38; lg.gain.value = 18 * pitch; lfo.connect(lg); lg.connect(o.frequency);
    lp.type = 'lowpass'; lp.frequency.value = 650; lp.Q.value = 1.5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.012, t + 0.06);
    g.gain.setValueAtTime(0.012, t + dur - 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  },
  /* page change: a soft airy glide with a faint glass shimmer, quiet and short */
  /* page change: one very soft, low breath of air (barely there) */
  transition() { this.noise({ dur: 0.7, from: 260, to: 520, q: 0.5, vol: 0.007 }); },
  whoosh() { this.noise({ dur: 0.75, from: 220, to: 2600, vol: 0.06 }); this.tone(180, { dur: 0.5, to: 90, vol: 0.02 }); },
  chirp() { this.tone(980, { dur: 0.07, type: 'triangle', vol: 0.035 }); this.tone(1470, { at: 0.08, dur: 0.09, type: 'triangle', vol: 0.03 }); },
  click() { this.tone(1800, { dur: 0.03, type: 'square', vol: 0.01 }); },
  success() { [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, { at: i * 0.1, dur: 0.35, vol: 0.016, attack: 0.03 })); },
  celebrate() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, { at: i * 0.09, dur: 0.4, vol: 0.014, attack: 0.03 })); },
  error() { this.tone(392, { dur: 0.3, vol: 0.016, attack: 0.02 }); this.tone(311.13, { at: 0.16, dur: 0.45, vol: 0.016, attack: 0.02 }); },
  powerUp() { this.tone(110, { dur: 1.1, to: 440, type: 'sawtooth', vol: 0.015, attack: 0.2 }); this.noise({ dur: 1.0, from: 150, to: 1800, vol: 0.03 }); this.chirp(); },
  /* soft data blips while the reasoner works */
  thinking(on) {
    clearInterval(thinkTimer);
    if (!on) return;
    thinkTimer = setInterval(() => this.tone(1200 + Math.random() * 1400, { dur: 0.04, type: 'sine', vol: 0.012 }), 260);
  },
};
['pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, () => SFX.unlock(), { capture: true }));
