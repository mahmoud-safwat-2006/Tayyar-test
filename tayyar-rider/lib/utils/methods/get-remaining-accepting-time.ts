import { MAX_TIME } from "../constants";
import { parseTimestamp } from "./date-time";

export const getRemainingAcceptingTime = (
  acceptedAt?: string | number | Date | null
): number => {
  const parsedDate = parseTimestamp(acceptedAt);
  if (!parsedDate || !Number.isFinite(MAX_TIME)) {
    return 0;
  }

  const remainingSeconds = Math.floor(
    (parsedDate.getTime() + MAX_TIME * 1000 - Date.now()) / 1000
  );

  return Math.max(0, remainingSeconds);
};