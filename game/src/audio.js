// Every sound is synthesised with WebAudio: no audio files, no network. The context is
// created on the first user gesture, so the game never plays before it is touched.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  /** One oscillator note: frequency slides from `from` to `to` over `seconds`. */
  function tone(from, to, seconds, volume, type = 'sine', when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    setMuted(value) {
      muted = value;
    },
    /** A soft footstep tick. */
    step() {
      tone(520, 380, 0.06, 0.05, 'triangle');
    },
    /** A dull thud for walking into a wall. */
    bump() {
      tone(140, 70, 0.12, 0.12, 'sine');
    },
    /** A bright two-note chime for an ember. */
    ember() {
      tone(880, 880, 0.12, 0.1, 'sine');
      tone(1318, 1318, 0.18, 0.1, 'sine', 0.09);
    },
    /** A rising shimmer for the flare. */
    flare() {
      tone(220, 880, 0.4, 0.08, 'triangle');
    },
    /** A four-note fanfare for reaching the exit. */
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((note, i) => tone(note, note, 0.35, 0.12, 'triangle', i * 0.13));
    },
  };
}
