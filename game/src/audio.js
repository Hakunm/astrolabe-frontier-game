// Zero-asset procedural Web Audio soundscape: ambient cosmic drone, ion thruster hum,
// sonar scan pings, gravitational slingshot whoosh, plasma core drill & discovery chimes.

export function createAudioEngine() {
  let ctx = null;
  let muted = false;
  let thrusterGain = null;
  let drillGain = null;
  let droneGain = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();

      // Subtle deep-space harmonic ambient drone
      const d1 = ctx.createOscillator();
      const d2 = ctx.createOscillator();
      d1.type = 'sine';
      d2.type = 'triangle';
      d1.frequency.value = 55;
      d2.frequency.value = 82.41;
      const dFilter = ctx.createBiquadFilter();
      dFilter.type = 'lowpass';
      dFilter.frequency.value = 160;
      droneGain = ctx.createGain();
      droneGain.gain.value = 0.018;
      d1.connect(dFilter);
      d2.connect(dFilter);
      dFilter.connect(droneGain);
      droneGain.connect(ctx.destination);
      d1.start();
      d2.start();

      // Continuous ion thruster oscillator
      const thrusterOsc = ctx.createOscillator();
      thrusterOsc.type = 'sawtooth';
      thrusterOsc.frequency.value = 64;
      const tFilter = ctx.createBiquadFilter();
      tFilter.type = 'lowpass';
      tFilter.frequency.value = 195;
      thrusterGain = ctx.createGain();
      thrusterGain.gain.value = 0;
      thrusterOsc.connect(tFilter);
      tFilter.connect(thrusterGain);
      thrusterGain.connect(ctx.destination);
      thrusterOsc.start();

      // Plasma core drill hum
      const drillOsc = ctx.createOscillator();
      drillOsc.type = 'square';
      drillOsc.frequency.value = 112;
      const drFilter = ctx.createBiquadFilter();
      drFilter.type = 'bandpass';
      drFilter.frequency.value = 340;
      drillGain = ctx.createGain();
      drillGain.gain.value = 0;
      drillOsc.connect(drFilter);
      drFilter.connect(drillGain);
      drillGain.connect(ctx.destination);
      drillOsc.start();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setThrusterLevel(level) {
    if (!thrusterGain || !ctx || muted) return;
    thrusterGain.gain.setTargetAtTime(level * 0.055, ctx.currentTime, 0.06);
  }

  function setDrillLevel(level) {
    if (!drillGain || !ctx || muted) return;
    drillGain.gain.setTargetAtTime(level * 0.045, ctx.currentTime, 0.05);
  }

  function playScanPing(isSeismic = false) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = isSeismic ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isSeismic ? 210 : 600, now);
    osc.frequency.exponentialRampToValueAtTime(isSeismic ? 88 : 1420, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(isSeismic ? 135 : 430, now + 0.56);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  function playSlingshotWhoosh() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.35);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  function playDiscoveryChime(major = false) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const notes = major ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.085, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.46);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.5);
    });
  }

  function playUiClick() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(780, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  function toggleMute() {
    muted = !muted;
    if (ctx) {
      if (thrusterGain) thrusterGain.gain.setValueAtTime(0, ctx.currentTime);
      if (drillGain) drillGain.gain.setValueAtTime(0, ctx.currentTime);
      if (droneGain) droneGain.gain.setValueAtTime(muted ? 0 : 0.018, ctx.currentTime);
    }
    return muted;
  }

  return {
    unlock: ensureContext,
    setThrusterLevel,
    setDrillLevel,
    playScanPing,
    playSlingshotWhoosh,
    playDiscoveryChime,
    playUiClick,
    toggleMute,
    isMuted: () => muted,
  };
}
