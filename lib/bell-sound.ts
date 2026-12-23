let context: AudioContext | undefined;

/** Call only in response to a user action; browsers may block autoplay. */
export function ringBell(kind: 'ting' | 'cling' = 'cling') {
  if (typeof window === 'undefined') return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    const now = context.currentTime;
    const notes = kind === 'ting' ? [[0, 1320]] : [[0, 880], [0.16, 1174]];
    for (const [offset, frequency] of notes) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.16, now + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.48);
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.start(now + offset); oscillator.stop(now + offset + 0.5);
    }
  } catch { /* Audio is optional. */ }
}

export function vibrateForBell() {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate([80, 40, 120]);
}
