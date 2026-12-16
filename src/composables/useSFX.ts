interface SFXConfig {
  volume: number;
  enabled: boolean;
}

const DEFAULT_SFX_CONFIG: SFXConfig = {
  volume: 0.5,
  enabled: true
};

let audioContext: AudioContext | null = null;
let sfxConfig = { ...DEFAULT_SFX_CONFIG };

function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
  return audioContext;
}

function setSFXConfig(config: Partial<SFXConfig>) {
  sfxConfig = { ...sfxConfig, ...config };
}

function getSFXConfig(): SFXConfig {
  return { ...sfxConfig };
}

/**
 * Generate a tone using Web Audio API
 */
function playTone(frequency: number, duration: number, type: OscillatorType = 'sine', volume = 0.3) {
  if (!sfxConfig.enabled) return;
  
  const ctx = getAudioContext();
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();
  
  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);
  
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.5, ctx.currentTime + duration);
  
  gainNode.gain.setValueAtTime(volume * sfxConfig.volume, ctx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  
  oscillator.start(ctx.currentTime);
  oscillator.stop(ctx.currentTime + duration);
}

/**
 * Play a chord (multiple frequencies)
 */
function playChord(frequencies: number[], duration: number, type: OscillatorType = 'sine', volume = 0.2) {
  frequencies.forEach((freq, i) => {
    setTimeout(() => playTone(freq, duration, type, volume / frequencies.length), i * 20);
  });
}

/**
 * SFX Presets
 */
export const SFX = {
  /** Quest completion - ascending chime */
  questComplete: () => {
    playChord([523.25, 659.25, 783.99, 1046.50], 0.8, 'sine', 0.3);
  },
  
  /** Level up - triumphant fanfare */
  levelUp: () => {
    playChord([523.25, 659.25, 783.99, 1046.50, 1318.51], 1.5, 'triangle', 0.4);
    setTimeout(() => playChord([1046.50, 1318.51, 1567.98], 1.0, 'sine', 0.3), 300);
  },
  
  /** Rank up - epic fanfare */
  rankUp: () => {
    playChord([261.63, 329.63, 392.00, 523.25, 659.25, 783.99], 2.0, 'square', 0.4);
    setTimeout(() => playChord([1046.50, 1318.51, 1567.98, 2093.00], 1.5, 'sawtooth', 0.3), 400);
  },
  
  /** Quest start - subtle ping */
  questStart: () => {
    playTone(880, 0.3, 'sine', 0.2);
    setTimeout(() => playTone(1100, 0.2, 'sine', 0.15), 50);
  },
  
  /** Quest failed / streak broken */
  questFailed: () => {
    playChord([220, 196, 174.61], 0.6, 'sawtooth', 0.3);
  },
  
  /** Button click */
  click: () => {
    playTone(1000, 0.05, 'sine', 0.1);
  },
  
  /** Error buzz */
  error: () => {
    playTone(200, 0.2, 'square', 0.2);
    setTimeout(() => playTone(150, 0.2, 'square', 0.15), 80);
  },
  
  /** Achievement unlocked */
  achievement: () => {
    playChord([659.25, 880, 1046.50, 1318.51], 1.2, 'sine', 0.3);
    setTimeout(() => playChord([1318.51, 1567.98, 1760], 0.8, 'triangle', 0.25), 200);
  },
  
  /** Gate opened */
  gateOpen: () => {
    playChord([440, 554.37, 659.25, 880], 1.0, 'sine', 0.25);
    setTimeout(() => playTone(880, 0.5, 'sine', 0.2), 200);
  },
  
  /** Shadow extracted */
  shadowExtract: () => {
    playChord([220, 261.63, 293.66, 329.63], 0.8, 'sawtooth', 0.3);
    setTimeout(() => playChord([440, 523.25, 659.25], 0.6, 'sine', 0.2), 150);
  }
};

/**
 * Initialize audio on first user interaction
 */
export function initAudio() {
  document.addEventListener('click', () => {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
  }, { once: true });
  
  document.addEventListener('keydown', () => {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
  }, { once: true });
}

/**
 * Use SFX in components
 */
export function useSFX() {
  return {
    play: SFX,
    setConfig: setSFXConfig,
    getConfig: getSFXConfig,
    initAudio
  };
}