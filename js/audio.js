'use strict';
/* Heliotown – Klänge, live erzeugt mit der Web-Audio-API (keine Audiodateien)
 *
 * SC.Audio.play('build' | 'road' | 'zone' | 'bulldoze' | 'error' | 'undo' | 'chime' | 'alarm' | 'click')
 * SC.Audio.ambience({ pop, night, rain, snow, zoom }) – Stadtatmosphäre, wird laufend nachgeführt.
 * Der Browser erlaubt Ton erst nach einer Nutzeraktion; SC.Audio.unlock() wird beim ersten Klick aufgerufen.
 */
(function (SC) {
  const A = SC.Audio = { enabled: true, ready: false };
  let ac = null, master = null, noiseBuf = null, amb = null;

  function noise() {
    if (noiseBuf) return noiseBuf;
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5 + w * 0.15; }
    return noiseBuf;
  }

  A.unlock = function () {
    if (ac || !A.enabled) { if (ac && ac.state === 'suspended') ac.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = 0.5;
    master.connect(ac.destination);
    A.ready = true;
    startAmbience();
  };
  A.setEnabled = function (on) {
    A.enabled = on;
    if (on) A.unlock();
    if (master) master.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.05);
  };

  // ---------- Kurze Effekte ----------
  function tone(freq, dur, type, vol, slide, delay) {
    const t = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function burst(dur, freq, q, vol, delay) {
    const t = ac.currentTime + (delay || 0);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.02);
  }
  const lastPlay = {};
  A.play = function (name) {
    if (!A.enabled || !A.ready) return;
    const now = performance.now();
    if (lastPlay[name] && now - lastPlay[name] < 70) return; // nicht stapeln
    lastPlay[name] = now;
    switch (name) {
      case 'build': burst(0.18, 180, 1.2, 0.5); tone(110, 0.22, 'triangle', 0.25, 70); burst(0.08, 900, 3, 0.15, 0.09); break;
      case 'road': burst(0.12, 420, 1.5, 0.35); tone(160, 0.1, 'triangle', 0.12, 120); break;
      case 'zone': tone(660, 0.09, 'sine', 0.08); tone(880, 0.12, 'sine', 0.06, null, 0.05); break;
      case 'bulldoze': burst(0.35, 260, 0.8, 0.55); burst(0.25, 120, 1, 0.4, 0.08); break;
      case 'error': tone(180, 0.18, 'square', 0.06, 140); break;
      case 'undo': tone(520, 0.08, 'sine', 0.07, 390); tone(390, 0.1, 'sine', 0.06, 300, 0.06); break;
      case 'click': tone(1200, 0.03, 'sine', 0.03); break;
      case 'chime': [523, 659, 784, 1046].forEach((f, k) => tone(f, 0.5, 'sine', 0.09, null, k * 0.11)); break;
      case 'thunder': burst(1.7,90,0.65,0.62,0.3); burst(1.1,150,0.5,0.3,0.54); break;
      case 'alarm': for (let k = 0; k < 3; k++) { tone(740, 0.18, 'sawtooth', 0.035, null, k * 0.36); tone(587, 0.18, 'sawtooth', 0.035, null, k * 0.36 + 0.18); } break;
    }
  };

  // ---------- Atmosphäre ----------
  function startAmbience() {
    const src = ac.createBufferSource();
    src.buffer = noise(); src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    const city = ac.createGain(); city.gain.value = 0;
    src.connect(lp); lp.connect(city); city.connect(master);
    const src2 = ac.createBufferSource();
    src2.buffer = noise(); src2.loop = true;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    const rain = ac.createGain(); rain.gain.value = 0;
    src2.connect(hp); hp.connect(rain); rain.connect(master);
    src.start(); src2.start(0, 0.7);
    amb = { city, rain, lp, next: 0 };
  }
  A.ambience = function (o) {
    if (!amb || !A.enabled) return;
    const t = ac.currentTime;
    const closeness = SC.clamp((o.zoom - 6) / 40, 0.2, 1);
    const cityVol = Math.min(0.07, 0.012 + Math.sqrt(o.pop) / 2500) * closeness * (1 - 0.35 * o.night);
    amb.city.gain.setTargetAtTime(o.paused ? cityVol * 0.4 : cityVol, t, 0.6);
    amb.lp.frequency.setTargetAtTime(380 + 300 * (1 - o.night), t, 1);
    amb.rain.gain.setTargetAtTime(0.11 * o.rain, t, 0.8);
    // Vögel am Tag, Grillen in der Nacht
    if (!o.paused && t > amb.next) {
      amb.next = t + 2.5 + Math.random() * 5;
      if (o.rain > 0.2 || o.snow > 0.2) return;
      if (o.night < 0.3) {
        const f = 2200 + Math.random() * 1600, n = 2 + ((Math.random() * 3) | 0);
        for (let k = 0; k < n; k++) tone(f * (1 + (Math.random() - 0.5) * 0.15), 0.07, 'sine', 0.018 * closeness, f * 1.25, k * 0.1);
      } else if (o.night > 0.7) {
        for (let k = 0; k < 4; k++) tone(4400, 0.03, 'sine', 0.008, null, k * 0.06);
      }
    }
  };
})(window.SC);
