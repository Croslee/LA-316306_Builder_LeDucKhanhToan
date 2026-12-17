/**
 * Web Audio synthesizer (zero external audio assets) with reliable autoplay unlock
 * + DOM animation helpers (fly-to-tray, particle burst, confetti).
 */
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;

    if (typeof window !== 'undefined') {
      const unlock = () => {
        this._ensureCtx();
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  _ensureCtx() {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'sine', volume = 0.2, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const schedule = () => {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      // Smooth 6ms attack + exponential decay to avoid audio clicks
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(schedule).catch(() => {});
    } else {
      schedule();
    }
  }

  uiClick() {
    this._tone(460, 0.06, 'sine', 0.14);
  }

  tap() {
    this._tone(560, 0.085, 'triangle', 0.2);
  }

  reveal() {
    this._tone(420, 0.08, 'sine', 0.18, 0);
    this._tone(680, 0.11, 'triangle', 0.2, 0.05);
  }

  unlock() {
    this._tone(587.33, 0.1, 'triangle', 0.22, 0);
    this._tone(880, 0.16, 'triangle', 0.24, 0.06);
  }

  blocked() {
    this._tone(165, 0.12, 'sawtooth', 0.14);
  }

  match() {
    this._tone(523.25, 0.12, 'triangle', 0.22, 0);
    this._tone(659.25, 0.12, 'triangle', 0.22, 0.055);
    this._tone(783.99, 0.2, 'triangle', 0.24, 0.11);
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this._tone(f, 0.22, 'triangle', 0.22, idx * 0.08);
    });
  }

  lose() {
    this._tone(290, 0.18, 'sawtooth', 0.16, 0);
    this._tone(200, 0.26, 'sawtooth', 0.16, 0.13);
  }
}

export const soundFX = new SoundFX();

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fly a cloned tile smoothly from its source DOM rect to a target tray slot rect.
 */
export async function animateFlyToTray(sourceRect, targetRect, colorMeta) {
  const ghost = document.createElement('div');
  ghost.className = 'tile flying-tile';
  ghost.style.setProperty('--tile-color', colorMeta.hex);
  ghost.style.setProperty('--tile-light', colorMeta.light || colorMeta.hex);
  ghost.style.setProperty('--tile-dark', colorMeta.dark);

  ghost.style.left = `${sourceRect.left}px`;
  ghost.style.top = `${sourceRect.top}px`;
  ghost.style.width = `${sourceRect.width}px`;
  ghost.style.height = `${sourceRect.height}px`;
  ghost.style.transform = 'translate(0px, 0px) scale(1)';

  document.body.appendChild(ghost);
  ghost.getBoundingClientRect();

  const dx = targetRect.left + targetRect.width / 2 - (sourceRect.left + sourceRect.width / 2);
  const dy = targetRect.top + targetRect.height / 2 - (sourceRect.top + sourceRect.height / 2);
  const scaleX = targetRect.width / sourceRect.width;
  const scaleY = targetRect.height / sourceRect.height;

  ghost.style.transform = `translate(${dx}px, ${dy}px) scale(${scaleX}, ${scaleY})`;

  await sleep(175);
  ghost.remove();
}

/**
 * Spawn radial colored particles at a tray match location (pure visual FX, no "+3!" text).
 */
export function spawnMatchBurst(centerRect, colorHex) {
  if (!centerRect) return;
  const cx = centerRect.left + centerRect.width / 2;
  const cy = centerRect.top + centerRect.height / 2;

  const count = 14;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'fx-particle';
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
    const dist = 26 + Math.random() * 28;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.background = colorHex;
    p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 460);
  }
}

/**
 * Spawn celebratory confetti ribbons across the viewport on level victory.
 */
export function spawnVictoryConfetti() {
  const colors = ['#EF4444', '#3B82F6', '#EAB308', '#22C55E', '#A855F7', '#06B6D4'];
  const total = 34;

  for (let i = 0; i < total; i++) {
    const c = document.createElement('div');
    c.className = 'fx-confetti';
    c.style.left = `${15 + Math.random() * 70}vw`;
    c.style.background = colors[i % colors.length];
    c.style.setProperty('--drift', `${(Math.random() - 0.5) * 140}px`);
    c.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
    c.style.animationDelay = `${Math.random() * 0.28}s`;
    c.style.animationDuration = `${1.1 + Math.random() * 0.7}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 2100);
  }
}

export function triggerShake(element) {
  if (!element) return;
  element.classList.remove('shake');
  void element.offsetWidth;
  element.classList.add('shake');
}
