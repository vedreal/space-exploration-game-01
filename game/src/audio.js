// Synthesised sound, no audio files: short WebAudio blips for scanning, discovery, hits and
// alarms. The context is created on the first user gesture (browsers block sound before one),
// and every call is a no-op while muted or before that gesture.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** Unlock sound on a user gesture; call from a key or pointer handler. */
  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(frequency, duration, type, gainValue, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || ctx.state !== 'running') return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** The scan ping, rising while the scan ring fills. */
    scanTick(progress) {
      tone(520 + progress * 420, 0.09, 'sine', 0.05);
    },
    /** A discovery lands: two warm notes. */
    discovered() {
      tone(660, 0.16, 'sine', 0.09);
      setTimeout(() => tone(990, 0.28, 'sine', 0.09), 110);
    },
    /** A soft thud when an asteroid clips the hull. */
    hit() {
      tone(140, 0.18, 'triangle', 0.12, 60);
    },
    /** A low beep when fuel runs low. */
    lowFuel() {
      tone(220, 0.12, 'square', 0.04);
    },
    /** A short chime when docking refuels the ship. */
    docked() {
      tone(880, 0.12, 'sine', 0.06);
    },
    /** The mission-complete fanfare, three notes up. */
    complete() {
      tone(523, 0.18, 'sine', 0.09);
      setTimeout(() => tone(659, 0.18, 'sine', 0.09), 140);
      setTimeout(() => tone(784, 0.34, 'sine', 0.09), 280);
    },
  };
}
