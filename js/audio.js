/* ============================================================
 *  Sons synthétisés (WebAudio) façon console 32 bits
 *  Aucun fichier audio : tout est généré à la volée.
 * ============================================================ */
(function (root) {
  'use strict';
  let ctx = null, master = null, muted = false;
  try { muted = localStorage.getItem('twp-muted') === '1'; } catch (e) { /* ignore */ }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.35;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, dur, opts = {}) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + (opts.delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opts.type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const v = opts.vol == null ? 0.25 : opts.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, opts = {}) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + (opts.delay || 0);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, opts.decay || 2);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = opts.filter || 'lowpass'; f.frequency.value = opts.freq || 1200;
    const g = ctx.createGain(); g.gain.value = opts.vol == null ? 0.4 : opts.vol;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  const SFX = {
    unlock() { ensure(); },
    blip() { tone(880, 0.05, { vol: 0.12 }); },
    move() { tone(660, 0.04, { vol: 0.1, type: 'triangle' }); },
    ok() { tone(784, 0.07, { vol: 0.15 }); tone(1175, 0.1, { vol: 0.15, delay: 0.06 }); },
    cancel() { tone(392, 0.1, { vol: 0.15, to: 260 }); },
    error() { tone(140, 0.18, { vol: 0.2, type: 'sawtooth' }); },
    throw() { noise(0.18, { freq: 3000, filter: 'bandpass', vol: 0.25, decay: 1 }); },
    land() { noise(0.08, { freq: 600, vol: 0.35 }); tone(110, 0.08, { vol: 0.2, type: 'sine' }); },
    pass() { tone(300, 0.08, { vol: 0.1, type: 'triangle' }); tone(220, 0.1, { vol: 0.1, type: 'triangle', delay: 0.08 }); },
    boom() {
      noise(0.9, { freq: 500, vol: 0.9, decay: 1.5 });
      tone(90, 0.6, { vol: 0.5, type: 'sine', to: 30 });
      tone(180, 0.3, { vol: 0.25, type: 'sawtooth', to: 40 });
    },
    carre() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.12, { vol: 0.15, delay: i * 0.07 })); },
    glitch() { for (let i = 0; i < 9; i++) tone(200 + Math.random() * 1800, 0.04, { vol: 0.12, type: Math.random() < 0.5 ? 'square' : 'sawtooth', delay: i * 0.045 }); },
    ourien() { // coup de poing sur la table, puis deux accords menaçants
      noise(0.18, { freq: 260, vol: 0.9 }); tone(75, 0.22, { vol: 0.45, type: 'sine', to: 38 });
      [[196, 0.1], [294, 0.1], [185, 0.32], [277, 0.32]].forEach(([f, d]) => tone(f, d > 0.2 ? 0.5 : 0.18, { vol: 0.13, type: 'sawtooth', delay: d }));
    },
    finish() { [659, 784, 988].forEach((f, i) => tone(f, 0.1, { vol: 0.14, delay: i * 0.08 })); },
    count() { tone(440, 0.12, { vol: 0.2 }); },
    go() { tone(880, 0.35, { vol: 0.22 }); tone(1318, 0.35, { vol: 0.12, delay: 0.02 }); },
    fanfare() { [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.38], [784, 0.56], [1046, 0.66]].forEach(([f, d]) => tone(f, d === 0.66 ? 0.5 : 0.14, { vol: 0.18, delay: d })); },
    good() { [523, 784].forEach((f, i) => tone(f, 0.15, { vol: 0.14, delay: i * 0.1 })); },
    meh() { tone(330, 0.3, { vol: 0.1, type: 'triangle' }); },
    rain() { noise(1.2, { freq: 5000, filter: 'highpass', vol: 0.12, decay: 0.5 }); tone(294, 0.4, { vol: 0.1, type: 'triangle', to: 220 }); },
    sad() { [[392, 0], [370, 0.3], [349, 0.6], [330, 0.9]].forEach(([f, d]) => tone(f, d === 0.9 ? 0.8 : 0.28, { vol: 0.16, type: 'sawtooth', delay: d, to: d === 0.9 ? 280 : undefined })); },
    news() { [880, 1108, 1318, 1760].forEach((f, i) => tone(f, 0.09, { vol: 0.12, delay: i * 0.06 })); },
    revolution() { for (let i = 0; i < 4; i++) { noise(0.1, { freq: 200, vol: 0.6, delay: i * 0.18 }); tone(70, 0.12, { vol: 0.3, type: 'sine', delay: i * 0.18 }); } tone(196, 0.7, { vol: 0.15, type: 'sawtooth', delay: 0.75 }); },
    coup() { noise(0.6, { freq: 400, vol: 0.7 }); [196, 185, 175].forEach((f, i) => tone(f, 0.25, { vol: 0.2, type: 'sawtooth', delay: 0.2 + i * 0.2 })); },
    // Passation de pouvoir
    crownUp() { [1318, 1568, 1976, 2637].forEach((f, i) => tone(f, 0.18, { vol: 0.08, type: 'triangle', delay: i * 0.09 })); },
    whoosh() { noise(1.1, { freq: 1400, filter: 'bandpass', vol: 0.35, decay: 1 }); tone(180, 1.4, { vol: 0.08, type: 'sine', to: 720 }); },
    deskSwap() { noise(0.5, { freq: 260, vol: 0.6 }); tone(70, 0.45, { vol: 0.3, type: 'sine', to: 160 }); noise(0.15, { freq: 500, vol: 0.7, delay: 0.9 }); },
    hymn() { [[392, 0], [523, 0.18], [523, 0.36], [659, 0.54], [784, 0.8], [659, 1.06], [784, 1.24], [1046, 1.45]].forEach(([f, d]) => { const l = d === 1.45 ? 1.2 : 0.24; tone(f, l, { vol: 0.15, delay: d }); tone(f / 2, l, { vol: 0.12, type: 'triangle', delay: d }); }); },
    stamp() { noise(0.12, { freq: 300, vol: 0.7 }); tone(80, 0.15, { vol: 0.35, type: 'sine' }); },
    type() { tone(1200 + Math.random() * 200, 0.02, { vol: 0.05 }); },
    boot() {
      if (!ensure() || muted) return;
      // accord grave qui s'ouvre (composition originale)
      [[55, 0], [82.4, 0.15], [110, 0.3], [164.8, 0.45], [220, 0.6]].forEach(([f, d]) => tone(f, 2.4 - d, { vol: 0.12, type: 'sine', delay: d }));
      [[659, 1.0], [880, 1.15], [1318, 1.3]].forEach(([f, d]) => tone(f, 1.2, { vol: 0.05, type: 'triangle', delay: d }));
    },
    memcard() { tone(1046, 0.06, { vol: 0.1 }); tone(1568, 0.08, { vol: 0.1, delay: 0.07 }); },
  };

  SFX.setMuted = m => {
    muted = m;
    try { localStorage.setItem('twp-muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.value = m ? 0 : 0.35;
  };
  SFX.isMuted = () => muted;
  root.SFX = SFX;
})(typeof window !== 'undefined' ? window : globalThis);
