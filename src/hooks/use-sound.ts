import { useCallback, useRef } from "react";

type AudioContextConstructor = typeof AudioContext;

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: AudioContextConstructor;
};

const getAudioContextConstructor = () => {
  if (typeof window === "undefined") {
    return null;
  }

  const audioWindow = window as WindowWithWebkitAudio;

  return window.AudioContext || audioWindow.webkitAudioContext || null;
};

const playTone = (
  audioContext: AudioContext,
  {
    duration = 0.065,
    endFrequency,
    peakVolume,
    startFrequency,
    startTime = audioContext.currentTime,
  }: {
    duration?: number;
    endFrequency?: number;
    peakVolume: number;
    startFrequency: number;
    startTime?: number;
  },
) => {
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = "sine";

  oscillator.frequency.setValueAtTime(startFrequency, startTime);

  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(
      endFrequency,
      startTime + Math.min(0.045, duration),
    );
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(
    peakVolume,
    startTime + Math.min(0.008, duration / 3),
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start(startTime);
  oscillator.stop(startTime + duration);
};

const useSound = () => {
  const audioContextRef = useRef<AudioContext | null>(null);

  const getAudioContext = useCallback(() => {
    const AudioContextCtor = getAudioContextConstructor();

    if (!AudioContextCtor) {
      return null;
    }

    const audioContext =
      audioContextRef.current ??
      new AudioContextCtor({
        latencyHint: "interactive",
      });

    audioContextRef.current = audioContext;

    if (audioContext.state === "suspended") {
      audioContext.resume().catch(() => undefined);
    }

    return audioContext;
  }, []);

  const playAddCartSound = useCallback(() => {
    const audioContext = getAudioContext();

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    playTone(audioContext, {
      endFrequency: 920,
      peakVolume: 0.075,
      startFrequency: 620,
    });
  }, [getAudioContext]);

  const playRemoveCartSound = useCallback(() => {
    const audioContext = getAudioContext();

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    playTone(audioContext, {
      endFrequency: 360,
      peakVolume: 0.065,
      startFrequency: 640,
    });
  }, [getAudioContext]);

  const playNotificationSound = useCallback(() => {
    const audioContext = getAudioContext();

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    // Soft two-note notification chime
    playTone(audioContext, {
      duration: 0.15,
      peakVolume: 0.06,
      startFrequency: 660,
      startTime: now,
    });

    playTone(audioContext, {
      duration: 0.18,
      peakVolume: 0.06,
      startFrequency: 880,
      startTime: now + 0.12,
    });
  }, [getAudioContext]);

  return {
    playAddCartSound,
    playRemoveCartSound,
    playNotificationSound,
  };
};

export default useSound
