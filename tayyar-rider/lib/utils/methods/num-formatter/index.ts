// Large Number Formatter
export default function formatNumber(num: number): string {
  const numeric = Number(num);
  if (!Number.isFinite(numeric)) {
    return "0";
  }

  const sign = numeric < 0 ? "-" : "";
  const abs = Math.abs(numeric);

  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return numeric.toString();
}