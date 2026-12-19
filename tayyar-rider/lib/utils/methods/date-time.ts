export const parseTimestamp = (value: unknown): Date | null => {
  let candidate = value;

  if (
    candidate &&
    typeof candidate === "object" &&
    !(candidate instanceof Date)
  ) {
    const serialized = candidate as Record<string, unknown>;
    candidate =
      serialized.$date ??
      serialized.date ??
      serialized.value ??
      serialized.$numberLong;

    if (
      candidate &&
      typeof candidate === "object" &&
      !(candidate instanceof Date)
    ) {
      const nested = candidate as Record<string, unknown>;
      candidate = nested.$numberLong ?? nested.value;
    }
  }

  if (typeof candidate === "string") {
    const trimmed = candidate.trim();
    if (!trimmed) {
      return null;
    }
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      candidate = Number(trimmed);
    }
  }

  if (typeof candidate === "number") {
    if (!Number.isFinite(candidate) || candidate < 0) {
      return null;
    }
    if (candidate > 0 && candidate < 1e12) {
      candidate *= 1000;
    }
  }

  if (
    !(candidate instanceof Date) &&
    typeof candidate !== "string" &&
    typeof candidate !== "number"
  ) {
    return null;
  }

  const date = candidate instanceof Date ? candidate : new Date(candidate);
  return Number.isFinite(date.getTime()) ? date : null;
};

export const formatTimestampTime = (
  value: unknown,
  locale?: string
): string | null =>
  parseTimestamp(value)?.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }) ?? null;