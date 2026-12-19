// Procedural WebAudio: propeller engine, wind, ring chime, landing thud, stall alarm.
export function createAudioEngine() {
  let ctx = null, master = null, engineOsc = null, engineGain = null, windGain = null, muted = false;
  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master); engineOsc.start();
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(); wind.buffer = noiseBuffer; wind.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(master); wind.start();
  }
  function tone(freq, duration, type = 'sine', volume = 0.22, delay = 0) {
    if (!ctx) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    const start = ctx.currentTime + delay;
    osc.type = type; osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(master); osc.start(start); osc.stop(start + duration + 0.05);
  }
  return {
    ensureStarted,
    update(plane, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(48 + plane.throttle * 92 + plane.speed * 0.35, t, 0.08);
      engineGain.gain.setTargetAtTime(flying && plane.engineOn ? 0.05 + plane.throttle * 0.11 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.16, plane.speed * 0.0022) : 0, t, 0.15);
    },
    ringChime() { tone(880, 0.35); tone(1318, 0.5, 'sine', 0.18, 0.09); },
    thud(hard) { tone(hard ? 58 : 82, 0.32, 'triangle', 0.4); },
    crash() { tone(44, 0.9, 'sawtooth', 0.4); tone(66, 0.7, 'triangle', 0.35, 0.08); },
    stallAlarm() { tone(1180, 0.16, 'square', 0.07); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.2, i * 0.13)); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
  };
}
