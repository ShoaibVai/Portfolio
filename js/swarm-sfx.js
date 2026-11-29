/**
 * Procedural Micro-SFX for PortfolioSwarm
 * Zero external assets; unlocks on first user gesture (e.g., START gate).
 */
const SwarmSFX = (() => {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function playTone({ freq, endFreq, duration = 0.08, type = "sine", gain = 0.04, delay = 0 }) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(audio.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    setMuted(state) {
      muted = Boolean(state);
    },
    isMuted() {
      return muted;
    },
    lockOn() {
      const jitter = (Math.random() - 0.5) * 60;
      playTone({ freq: 520 + jitter, endFreq: 740 + jitter, duration: 0.055, type: "triangle", gain: 0.035 });
    },
    hydrate() {
      playTone({ freq: 660, endFreq: 990, duration: 0.09, type: "sine", gain: 0.03 });
    },
    pipelineDone() {
      playTone({ freq: 523.25, duration: 0.12, type: "sine", gain: 0.035, delay: 0 });
      playTone({ freq: 783.99, duration: 0.18, type: "sine", gain: 0.03, delay: 0.07 });
    },
    pingOk() {
      playTone({ freq: 880, endFreq: 1174.66, duration: 0.06, type: "sine", gain: 0.02 });
    },
  };
})();

window.SwarmSFX = SwarmSFX;
