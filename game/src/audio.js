// Synthesised sound: every effect is built with WebAudio oscillators, so the game
// ships no audio files. The context is created on the first user gesture; until
// then every call is a silent no-op, which also keeps headless screenshots quiet.
export function createAudio() {
  let ctx = null;
  let thrustNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  /** Call from a user gesture (launch, click) so the context is allowed to run. */
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function blip(freq, seconds, type, gainValue, when = 0) {
    const c = ensure();
    if (!c || c.state !== 'running') return;
    try {
      const t = c.currentTime + when;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(gainValue, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock,
    /** A soft ping when a scan pulse leaves the ship. */
    scan() {
      blip(880, 0.5, 'sine', 0.08);
      blip(1320, 0.4, 'sine', 0.05, 0.08);
    },
    /** A rising chime when a survey or anomaly completes. */
    discovery() {
      blip(523, 0.35, 'triangle', 0.09);
      blip(659, 0.35, 'triangle', 0.09, 0.09);
      blip(784, 0.5, 'triangle', 0.1, 0.18);
      blip(1046, 0.6, 'sine', 0.07, 0.27);
    },
    /** A low thud for docking or rescue. */
    dock() {
      blip(220, 0.3, 'sine', 0.1);
      blip(330, 0.4, 'sine', 0.08, 0.12);
    },
    /** A harsh buzz for hull damage. */
    alarm() {
      blip(180, 0.25, 'square', 0.06);
      blip(140, 0.3, 'square', 0.06, 0.14);
    },
    /** Start the engine hum while thrusting; stop it when thrust ends. */
    thrustStart() {
      const c = ensure();
      if (!c || c.state !== 'running' || thrustNodes) return;
      try {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(52, c.currentTime);
        gain.gain.setValueAtTime(0.035, c.currentTime);
        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(240, c.currentTime);
        osc.connect(filter).connect(gain).connect(c.destination);
        osc.start();
        thrustNodes = { osc, gain };
      } catch {
        thrustNodes = null;
      }
    },
    thrustStop() {
      if (!thrustNodes) return;
      try {
        thrustNodes.gain.gain.setValueAtTime(0, ctx.currentTime);
        thrustNodes.osc.stop(ctx.currentTime + 0.05);
      } catch {
        // Already stopped.
      }
      thrustNodes = null;
    },
  };
}
