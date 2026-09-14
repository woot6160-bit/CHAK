import confetti from 'canvas-confetti';

// Web Audio API context for zero-asset, zero-latency feedback sounds
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        audioCtx = new AudioCtxClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  } catch (e) {
    console.warn('Web Audio API not supported or blocked:', e);
    return null;
  }
}

/**
 * Plays a pleasing, uplifting celestial chime arpeggio (C5 -> E5 -> G5 -> C6)
 */
export function playSuccessChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);

      gain.gain.setValueAtTime(0, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.18, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.6);
    });
  } catch (e) {
    console.warn('Error playing success chime:', e);
  }
}

/**
 * Plays a light, crisp tick when marking a student
 */
export function playCheckTick() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.06);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.07);
  } catch (e) {
    console.warn('Error playing check tick:', e);
  }
}

/**
 * Trigger shimmering celebration confetti burst
 */
export function triggerSaveConfetti() {
  try {
    confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.65 },
      colors: ['#d4af37', '#f3d375', '#10b981', '#34d399', '#ffffff', '#38bdf8'],
      ticks: 200,
      gravity: 0.9,
      scalar: 1.1
    });
  } catch (e) {
    console.warn('Error launching confetti:', e);
  }
}

/**
 * Trigger grand dual-cannon celebration for completing the full class
 */
export function triggerGrandCelebration() {
  try {
    playSuccessChime();

    // Left cannon
    confetti({
      particleCount: 70,
      angle: 60,
      spread: 60,
      origin: { x: 0.1, y: 0.75 },
      colors: ['#d4af37', '#f3d375', '#10b981', '#ffffff']
    });

    // Right cannon
    setTimeout(() => {
      confetti({
        particleCount: 70,
        angle: 120,
        spread: 60,
        origin: { x: 0.9, y: 0.75 },
        colors: ['#d4af37', '#f3d375', '#10b981', '#38bdf8']
      });
    }, 150);

    // Center star burst
    setTimeout(() => {
      confetti({
        particleCount: 60,
        spread: 100,
        origin: { x: 0.5, y: 0.5 },
        colors: ['#d4af37', '#f3d375', '#10b981', '#ec4899', '#ffffff'],
        shapes: ['star', 'circle']
      });
    }, 300);
  } catch (e) {
    console.warn('Error launching grand celebration:', e);
  }
}
