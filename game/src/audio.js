// Synthesised sound: engine drone, wind, radio blips, warning tones.
// Everything is WebAudio oscillators and filtered noise — no audio files.
export function createAudio() {
  const audio = {
    ctx: null, master: null, engineOsc: null, engineOsc2: null, engineGain: null,
    windSrc: null, windGain: null, windFilter: null, muted: false, started: false,
  };
  return audio;
}

export function startAudio(audio) {
  if (audio.started) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    audio.ctx = ctx;
    audio.master = ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(ctx.destination);
    // Engine: two detuned sawtooth oscillators through a low-pass.
    audio.engineOsc = ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 62;
    audio.engineOsc2 = ctx.createOscillator();
    audio.engineOsc2.type = 'sawtooth';
    audio.engineOsc2.frequency.value = 93;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    audio.engineGain = ctx.createGain();
    audio.engineGain.gain.value = 0.0;
    audio.engineOsc.connect(engineFilter);
    audio.engineOsc2.connect(engineFilter);
    engineFilter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc.start();
    audio.engineOsc2.start();
    // Wind: looped noise buffer through a band-pass.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    audio.windSrc = ctx.createBufferSource();
    audio.windSrc.buffer = buf;
    audio.windSrc.loop = true;
    audio.windFilter = ctx.createBiquadFilter();
    audio.windFilter.type = 'bandpass';
    audio.windFilter.frequency.value = 600;
    audio.windFilter.Q.value = 0.6;
    audio.windGain = ctx.createGain();
    audio.windGain.gain.value = 0.0;
    audio.windSrc.connect(audio.windFilter);
    audio.windFilter.connect(audio.windGain);
    audio.windGain.connect(audio.master);
    audio.windSrc.start();
    audio.started = true;
  } catch (e) {
    audio.started = false; // headless or blocked: the game plays silent
  }
}

// Call every frame with the plane's live state.
export function updateAudio(audio, plane, inSquall, dt) {
  if (!audio.started || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  const rpm = 0.25 + plane.throttle * 0.75 + plane.speed * 0.004;
  audio.engineOsc.frequency.setTargetAtTime(58 + rpm * 62, t, 0.08);
  audio.engineOsc2.frequency.setTargetAtTime(87 + rpm * 93, t, 0.08);
  const target = audio.muted ? 0 : (plane.flying ? 0.05 + plane.throttle * 0.075 : 0.02);
  audio.engineGain.gain.setTargetAtTime(target, t, 0.1);
  const wind = audio.muted ? 0 : Math.min(0.16, plane.speed * 0.0016) + (inSquall ? 0.08 : 0);
  audio.windGain.gain.setTargetAtTime(wind, t, 0.15);
  audio.windFilter.frequency.setTargetAtTime(400 + plane.speed * 9, t, 0.2);
}

export function blip(audio, freq, dur, vol) {
  if (!audio.started || !audio.ctx || audio.muted) return;
  try {
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g); g.connect(audio.master);
    osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
  } catch (e) { /* silent */ }
}

export function warnTone(audio) { blip(audio, 880, 0.22, 0.16); blip(audio, 660, 0.3, 0.14); }
export function radioBlip(audio) { blip(audio, 1200, 0.07, 0.08); }
export function chime(audio) { blip(audio, 660, 0.15, 0.12); setTimeout(() => blip(audio, 990, 0.25, 0.12), 140); }
