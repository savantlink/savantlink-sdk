let audioContext: AudioContext | null = null;

export const initializeNotificationSound = async () => {
  audioContext ??= new AudioContext();

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }
};

export const playNotificationSound = () => {
  if (!audioContext || audioContext.state !== "running") {
    return;
  }

  const now = audioContext.currentTime;

  const playTone = (frequency: number, startTime: number, duration: number) => {
    if (!audioContext) {
      return;
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.06, startTime);

    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + duration);
  };

  // Soft two-note notification chime
  playTone(660, now, 0.15);
  playTone(880, now + 0.12, 0.18);
};
