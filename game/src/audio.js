// Emberfall sound: every effect is synthesised with WebAudio, so the game ships no audio
// files. The context starts on the first user gesture; in a headless screenshot run it stays
// silent and every call is a safe no-op.
export function createAudio() {
  const api = { ctx: null, enabled: false };
  const ensure = () => {
    try {
      if (!api.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        api.ctx = new AC();
      }
      if (api.ctx.state === 'suspended') void api.ctx.resume();
      return api.ctx;
    } catch {
      return null;
    }
  };
  const tone = (freq, dur, type = 'sine', vol = 0.12, slide = 0) => {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), ctx.currentTime + dur);
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    } catch { /* silent */ }
  };
  const noise = (dur, vol = 0.08, freq = 800) => {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(f).connect(g).connect(ctx.destination);
      src.start();
    } catch { /* silent */ }
  };
  return {
    unlock() { ensure(); api.enabled = true; },
    chop() { noise(0.09, 0.16, 500); tone(140, 0.08, 'triangle', 0.1, -60); },
    pickup() { tone(660, 0.09, 'sine', 0.1, 220); },
    craft() { tone(440, 0.1, 'triangle', 0.1); setTimeout(() => tone(660, 0.12, 'triangle', 0.1), 90); },
    eat() { tone(300, 0.12, 'sine', 0.1, 120); },
    hurt() { tone(180, 0.25, 'sawtooth', 0.12, -90); },
    growl() { tone(70, 0.7, 'sawtooth', 0.07, 25); },
    fire() { noise(0.4, 0.05, 1200); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.12), i * 130)); },
    gameover() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.1), i * 180)); },
  };
}
