import { AudioSource, AudioStatus, useAudioPlayer } from "expo-audio";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";

// Context & Mode
import { AuthContext } from "@/lib/context/global/auth.context";
import { useRiderMode } from "@/lib/context/global/rider-mode.context";
import { useUserContext } from "@/lib/context/global/user.context";

// Interface & Utils
import {
  ISoundContext,
  ISoundContextProviderProps,
} from "@/lib/utils/interfaces";
import { IOrder } from "@/lib/utils/interfaces/order.interface";
import { isNewOrderForMode } from "@/lib/utils/order-state";

const SoundContext = createContext<ISoundContext>({} as ISoundContext);

export const SoundProvider = ({ children }: ISoundContextProviderProps) => {
  const isPlayingRef = useRef(false);
  const isMountedRef = useRef(true);

  // Context/Hooks
  const { token } = useContext(AuthContext);
  const { mode } = useRiderMode();
  const { assignedOrders } = useUserContext();

  // Create audio player
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const soundSource = require("@/lib/assets/sound/beep3.mp3") as AudioSource;
  const player = useAudioPlayer(soundSource);

  // Handlers
  const playSound = useCallback(() => {
    if (!isMountedRef.current || isPlayingRef.current) return;

    try {
      player.loop = true;
      player.play();
      isPlayingRef.current = true;
    } catch (err) {
      isPlayingRef.current = false;
      if (__DEV__) {
        console.warn("Error playing sound:", err);
      }
    }
  }, [player]);

  const stopSound = useCallback(() => {
    if (!isMountedRef.current || !isPlayingRef.current) return;

    isPlayingRef.current = false;
    try {
      player.pause();
    } catch (err) {
      if (__DEV__ && !String(err).includes("already released")) {
        console.warn("Error stopping sound:", err);
      }
    }
  }, [player]);

  // Audio player event listeners
  useEffect(() => {
    const playingSubscription = player.addListener(
      "playbackStatusUpdate",
      (status: AudioStatus) => {
        isPlayingRef.current = Boolean(status?.playing);
      },
    );

    return () => {
      playingSubscription?.remove();
    };
  }, [player]);

  // Trigger alert sound only when authenticated and there is an unassigned new order
  useEffect(() => {
    if (!token || !assignedOrders?.length) {
      stopSound();
      return;
    }

    const newOrder = assignedOrders.find(
      (o: IOrder) =>
        isNewOrderForMode(o, mode) && !o?.rider && !o?.isPickedUp,
    );

    if (newOrder) {
      playSound();
    } else {
      stopSound();
    }
  }, [assignedOrders, mode, playSound, stopSound, token]);

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      isPlayingRef.current = false;
      try {
        player.pause();
      } catch {
        // expo-audio may release its shared object before React cleanup runs.
      }
    };
  }, [player]);

  const contextValue = useMemo<ISoundContext>(
    () => ({ playSound, stopSound }),
    [playSound, stopSound],
  );

  return (
    <SoundContext.Provider value={contextValue}>
      {children}
    </SoundContext.Provider>
  );
};

export const SoundContextConsumer = SoundContext.Consumer;
export const useSoundContext = () => useContext(SoundContext);
export default SoundContext;