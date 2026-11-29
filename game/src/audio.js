// Crumble Yard audio — tiny procedural WebAudio effects, no sound files.
// Created lazily on the first user gesture so autoplay rules stay happy.

export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ac() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function blip(freq, dur, type, gain, slideTo) {
    if (!enabled) return;
    const c = ac();
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  }

  function noise(dur, gain, lowpass) {
    if (!enabled) return;
    const c = ac();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start();
  }

  return {
    get enabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    fire() {
      noise(0.28, 0.5, 900);
      blip(160, 0.18, 'sawtooth', 0.25, 60);
    },
    thud(strength) {
      const v = Math.min(0.4, strength / 1400);
      if (v < 0.03) return;
      blip(90, 0.12, 'sine', v, 45);
    },
    star() {
      blip(880, 0.12, 'sine', 0.3);
      setTimeout(() => blip(1318, 0.2, 'sine', 0.3), 90);
      setTimeout(() => blip(1760, 0.28, 'sine', 0.25), 180);
    },
    boom() {
      noise(0.7, 0.8, 500);
      blip(70, 0.5, 'sine', 0.5, 30);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.3), i * 110));
    },
    pop() {
      blip(420, 0.08, 'square', 0.12, 700);
    },
  };
}
