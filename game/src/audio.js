// Sound: WebAudio oscillator bleeps only. No audio files, no network.
// One job: short tones for moves, pickups, gates, bumps and wins.
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    ctx = new AudioContextClass();
    return ctx;
  }

  function tone(freq, durationMs, type, volume, whenMs) {
    if (!enabled) return;
    const audio = ensureContext();
    if (!audio) return;
    if (audio.state === 'suspended') audio.resume();
    const start = audio.currentTime + (whenMs || 0) / 1000;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume || 0.08, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationMs / 1000);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + durationMs / 1000 + 0.05);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    isEnabled() {
      return enabled;
    },
    step() {
      tone(320, 60, 'sine', 0.05);
    },
    bump() {
      tone(110, 110, 'square', 0.05);
    },
    star() {
      tone(880, 90, 'sine', 0.08);
      tone(1320, 120, 'sine', 0.07, 70);
    },
    key() {
      tone(523, 90, 'triangle', 0.09);
      tone(784, 90, 'triangle', 0.09, 80);
      tone(1046, 140, 'triangle', 0.09, 160);
    },
    hurt() {
      tone(220, 180, 'sawtooth', 0.06);
      tone(160, 220, 'sawtooth', 0.06, 120);
    },
    win() {
      const notes = [523, 659, 784, 1046, 1318];
      notes.forEach((freq, i) => tone(freq, 180, 'triangle', 0.09, i * 110));
    },
    click() {
      tone(660, 50, 'sine', 0.05);
    },
  };
}
