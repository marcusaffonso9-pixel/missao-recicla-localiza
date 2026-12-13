/**
 * Efeitos sonoros leves em Web Audio API (zero arquivos externos).
 */
window.SoundFX = (() => {
  let ctx = null;
  let muted = localStorage.getItem('mr_muted') === '1';

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.14, delay = 0, freqEnd = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      localStorage.setItem('mr_muted', muted ? '1' : '0');
      return muted;
    },
    unlock() {
      ensureCtx();
    },
    jump() {
      tone(320, 0.16, 'triangle', 0.14, 0, 660);
    },
    duck() {
      tone(240, 0.1, 'sine', 0.1, 0, 140);
    },
    collect() {
      tone(587.33, 0.09, 'triangle', 0.14, 0);
      tone(880, 0.13, 'triangle', 0.14, 0.06);
    },
    hurt() {
      tone(220, 0.16, 'sawtooth', 0.12, 0, 110);
      tone(150, 0.18, 'square', 0.09, 0.08, 85);
    },
    quizCorrect() {
      tone(523.25, 0.12, 'triangle', 0.15, 0);
      tone(659.25, 0.12, 'triangle', 0.15, 0.09);
      tone(783.99, 0.14, 'triangle', 0.16, 0.18);
      tone(1046.5, 0.24, 'triangle', 0.16, 0.27);
    },
    quizWrong() {
      tone(280, 0.16, 'sawtooth', 0.1, 0, 220);
      tone(210, 0.22, 'sawtooth', 0.1, 0.14, 150);
    },
    bossHit() {
      tone(440, 0.1, 'square', 0.12, 0, 740);
      tone(660, 0.14, 'triangle', 0.14, 0.07, 920);
    },
    specialAttack() {
      tone(330, 0.12, 'sawtooth', 0.14, 0, 880);
      tone(523, 0.16, 'triangle', 0.16, 0.1, 1046);
      tone(784, 0.3, 'triangle', 0.18, 0.22, 1318);
    },
    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
      notes.forEach((n, i) => tone(n, i === 5 ? 0.42 : 0.14, 'triangle', 0.16, times[i]));
    },
  };
})();
