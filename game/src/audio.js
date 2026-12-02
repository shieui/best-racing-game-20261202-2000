// Sound, all synthesized with WebAudio: an engine hum that follows speed,
// a skid hiss, countdown beeps and a finish fanfare. No audio files.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();

      // Looping noise buffer for tyre skids.
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      skidSource = ctx.createBufferSource();
      skidSource.buffer = buffer;
      skidSource.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSource.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, when, duration, volume = 0.18) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + duration + 0.05);
  }

  return {
    // Call from a user gesture (Enter / click) so the browser allows sound.
    unlock() {
      if (ensure() && ctx.state === 'suspended') void ctx.resume();
    },
    get ready() {
      return started;
    },
    // Engine note follows speed; skidGain follows how hard the tyres slide.
    update(speed, topSpeed, skid) {
      if (!ctx || !engineGain) return;
      const ratio = Math.max(0, Math.min(1, Math.abs(speed) / topSpeed));
      engineOsc.frequency.setTargetAtTime(55 + ratio * 165, ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(0.028 + ratio * 0.045, ctx.currentTime, 0.08);
      skidGain.gain.setTargetAtTime(skid > 0.15 ? 0.05 * skid : 0, ctx.currentTime, 0.05);
    },
    idle() {
      if (!ctx || !engineGain) return;
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      skidGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
    countBeep(final) {
      beep(final ? 880 : 440, 0, final ? 0.5 : 0.18, final ? 0.22 : 0.16);
    },
    lapBeep() {
      beep(660, 0, 0.12);
      beep(990, 0.12, 0.22);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.14, 0.3, 0.2));
    },
  };
}
