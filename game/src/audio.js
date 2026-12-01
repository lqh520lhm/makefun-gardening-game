// audio.js — synthesized sound effects with WebAudio, no audio files.
// Every cue is a short oscillator/noise envelope. Sound is best-effort: any
// failure (no gesture yet, no AudioContext) is swallowed and never blocks a
// game action. The context is created on the first user gesture.

export function newAudio() {
  return { ctx: null, muted: false, unlocked: false };
}

export function unlockAudio(audio) {
  if (audio.unlocked) return;
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.unlocked = true;
  } catch {
    audio.ctx = null;
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
}

function tone(audio, freq, duration, type, gainValue, slideTo) {
  if (!audio.ctx || audio.muted) return;
  try {
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Sound never blocks play.
  }
}

function noise(audio, duration, gainValue, filterFreq) {
  if (!audio.ctx || audio.muted) return;
  try {
    const ctx = audio.ctx;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  } catch {
    // Sound never blocks play.
  }
}

// cue: plant | water | harvest | squash | coin | rain | error | night | win
export function playSfx(audio, cue) {
  if (!audio.ctx || audio.muted) return;
  switch (cue) {
    case 'plant':
      noise(audio, 0.12, 0.25, 1200);
      break;
    case 'water':
      noise(audio, 0.35, 0.3, 900);
      break;
    case 'harvest':
      tone(audio, 880, 0.12, 'sine', 0.25);
      setTimeout(() => tone(audio, 1318, 0.15, 'sine', 0.25), 90);
      break;
    case 'squash':
      noise(audio, 0.08, 0.4, 500);
      break;
    case 'coin':
      tone(audio, 1046, 0.1, 'triangle', 0.25);
      setTimeout(() => tone(audio, 1568, 0.18, 'triangle', 0.25), 80);
      break;
    case 'rain':
      noise(audio, 0.8, 0.12, 2500);
      break;
    case 'error':
      tone(audio, 160, 0.15, 'square', 0.12);
      break;
    case 'night':
      tone(audio, 392, 0.4, 'sine', 0.18, 262);
      break;
    case 'win':
      tone(audio, 523, 0.15, 'triangle', 0.25);
      setTimeout(() => tone(audio, 659, 0.15, 'triangle', 0.25), 120);
      setTimeout(() => tone(audio, 784, 0.3, 'triangle', 0.25), 240);
      break;
    default:
      break;
  }
}
