/* eslint-disable @typescript-eslint/no-require-imports */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
// Interface
import {
  ISoundContext,
  ISoundContextProviderProps,
} from "@/lib/utils/interfaces";

// Hook
import useOrders from "@/lib/hooks/useOrders";

const SoundContext = createContext<ISoundContext>({} as ISoundContext);

export const SoundProvider = ({ children }: ISoundContextProviderProps) => {
  const soundRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const silencedOrderIdsRef = useRef<Set<string>>(new Set());
  // Context/Hooks
  const { hasNewOrders, ringedOrderIds } = useOrders();

  // Handlers
  const playSound = useCallback(async () => {
    try {
      const player = soundRef.current;
      if (!player) return;
      await player.seekTo(0);
      player.play();
    } catch {
      // no-op: keep the app usable if audio startup fails.
    }
  }, []);

  const stopSound = useCallback(async () => {
    if (soundRef.current) {
      const player = soundRef.current;
      try {
        player.pause();
      } catch {
        // no-op: player may already be disposed.
      }
      try {
        await player.seekTo(0);
      } catch {
        // no-op: player may already be disposed.
      }
    }
  }, []);

  const silenceRing = useCallback(async () => {
    const currentIds = ringedOrderIds.split(",").filter(Boolean);
    silencedOrderIdsRef.current = new Set(currentIds);
    await stopSound();
  }, [ringedOrderIds, stopSound]);

  useEffect(() => {
    const player = createAudioPlayer(require("@/lib/assets/sound/beep3.mp3"));
    player.loop = true;
    soundRef.current = player;
    void setAudioModeAsync({
      allowsRecording: false,
      shouldPlayInBackground: true,
      interruptionMode: "duckOthers",
      playsInSilentMode: true,
      shouldRouteThroughEarpiece: false,
    }).catch(() => {});

    return () => {
      soundRef.current = null;
      try {
        player.remove();
      } catch {
        // no-op: player may already be disposed.
      }
    };
  }, []);

  useEffect(() => {
    if (!hasNewOrders) {
      silencedOrderIdsRef.current.clear();
      void stopSound();
      return () => {
        void stopSound();
      };
    }

    const currentIds = ringedOrderIds.split(",").filter(Boolean);
    const allCurrentSilenced =
      currentIds.length > 0 &&
      currentIds.every((id) => silencedOrderIdsRef.current.has(id));

    if (allCurrentSilenced) {
      // Prune resolved order IDs while preserving still-active silenced IDs.
      silencedOrderIdsRef.current = new Set(currentIds);
      void stopSound();
    } else {
      silencedOrderIdsRef.current.clear();
      void playSound();
    }

    return () => {
      void stopSound();
    };
  }, [hasNewOrders, playSound, ringedOrderIds, stopSound]);

  const value = useMemo(
    () => ({ playSound, stopSound, silenceRing }),
    [playSound, silenceRing, stopSound],
  );

  return (
    <SoundContext.Provider value={value}>{children}</SoundContext.Provider>
  );
};
export const SoundContextConsumer = SoundContext.Consumer;
export const useSoundContext = () => useContext(SoundContext);
export default SoundContext;
