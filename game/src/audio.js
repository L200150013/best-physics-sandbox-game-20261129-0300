// Tumbleworks — tiny synthesized sounds, no audio files.
// Every sound is a WebAudio oscillator shaped by an envelope, made on the
// spot. The context only starts after a user gesture, so the first click
// unlocks it; until then every call is a silent no-op.

export class Audio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  // A short tone: frequency, seconds, shape and loudness.
  tone(freq, dur, type = 'sine', vol = 0.12) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Sound is garnish; a failure must never break the game.
    }
  }

  // UI click, pitched by the caller.
  blip(freq = 440, dur = 0.05) {
    this.tone(freq, dur, 'triangle', 0.08);
  }

  // A wooden snap when a beam breaks.
  snap() {
    this.tone(180, 0.09, 'square', 0.1);
    this.tone(90, 0.12, 'triangle', 0.12);
  }

  // A low thud scaled by impact strength (0..1).
  thud(strength = 0.5) {
    this.tone(70 + strength * 40, 0.1 + strength * 0.08, 'sine', 0.05 + strength * 0.14);
  }

  // The cannon: a boom with a falling pitch.
  boom() {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.28);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.35);
    } catch {
      // See tone(): sound never breaks the game.
    }
  }

  // A rising arpeggio when a challenge is completed.
  fanfare() {
    [523, 659, 784].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.16, 'triangle', 0.1), i * 90);
    });
  }
}
