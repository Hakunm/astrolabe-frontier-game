// Zero-asset procedural Web Audio synthesizer: ion thruster hum, sonar scan pings, discovery chimes & rover drill.

export function createAudioEngine() {
  let ctx = null;
  let muted = false;
  let thrusterGain = null;
  let thrusterOsc = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      thrusterOsc = ctx.createOscillator();
      thrusterOsc.type = 'sawtooth';
      thrusterOsc.frequency.value = 62;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      thrusterGain = ctx.createGain();
      thrusterGain.gain.value = 0;
      thrusterOsc.connect(filter);
      filter.connect(thrusterGain);
      thrusterGain.connect(ctx.destination);
      thrusterOsc.start();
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

  function playScanPing(isSeismic = false) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = isSeismic ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isSeismic ? 220 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(isSeismic ? 95 : 1380, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(isSeismic ? 140 : 440, now + 0.52);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.6);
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
      gain.gain.linearRampToValueAtTime(0.09, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.45);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
  }

  function playUiClick() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  function toggleMute() {
    muted = !muted;
    if (muted && thrusterGain && ctx) {
      thrusterGain.gain.setValueAtTime(0, ctx.currentTime);
    }
    return muted;
  }

  return {
    unlock: ensureContext,
    setThrusterLevel,
    playScanPing,
    playDiscoveryChime,
    playUiClick,
    toggleMute,
    isMuted: () => muted,
  };
}
