// Every sound is synthesised with WebAudio: no audio files, no network. The context is
// created on the first user gesture (browsers block sound before that), and every call is
// safe to make before then — it simply does nothing.
const MUSIC_NOTES = [110, 0, 130.81, 0, 98, 0, 146.83, 0, 110, 0, 130.81, 0, 164.81, 146.83, 130.81, 0];

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.06;
      musicGain.connect(master);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowFreq) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  function musicTick() {
    if (!ctx || muted) return;
    const note = MUSIC_NOTES[musicStep % MUSIC_NOTES.length];
    musicStep += 1;
    if (note > 0) {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = note;
      gain.gain.setValueAtTime(0.5, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain);
      gain.connect(musicGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    }
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    shoot() {
      tone(880, 0.09, 'square', 0.10, 220);
    },
    explosion(big) {
      noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1400);
      tone(big ? 90 : 140, big ? 0.45 : 0.25, 'sine', 0.35, 40);
    },
    hit() {
      noise(0.2, 0.35, 700);
      tone(220, 0.3, 'sawtooth', 0.22, 55);
    },
    pickup() {
      tone(660, 0.08, 'sine', 0.18);
      tone(990, 0.12, 'sine', 0.18, null, 0.07);
    },
    powerup() {
      tone(523, 0.1, 'triangle', 0.2);
      tone(659, 0.1, 'triangle', 0.2, null, 0.09);
      tone(784, 0.16, 'triangle', 0.2, null, 0.18);
    },
    waveClear() {
      tone(392, 0.12, 'triangle', 0.2);
      tone(523, 0.12, 'triangle', 0.2, null, 0.11);
      tone(659, 0.22, 'triangle', 0.22, null, 0.22);
    },
    waveStart() {
      tone(196, 0.16, 'sawtooth', 0.12, 392);
    },
    gameOver() {
      tone(392, 0.25, 'triangle', 0.22, 370);
      tone(311, 0.25, 'triangle', 0.22, 294, 0.24);
      tone(233, 0.55, 'triangle', 0.24, 110, 0.48);
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      musicTimer = window.setInterval(musicTick, 170);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
