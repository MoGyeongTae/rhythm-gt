export function formatTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function formatScore(score: number) {
  return score.toLocaleString("en-US");
}

export function formatSpeed(speed: number) {
  return `${speed.toFixed(2)}x`;
}

export function formatOffset(offsetMs: number) {
  return `${offsetMs > 0 ? "+" : ""}${offsetMs} ms`;
}

/** 1MB는 1,000,000바이트로 센다. 아주 작아도 0으로 보이지 않게 한다. */
export function formatMegabytes(bytes: number) {
  return `${Math.max(0.1, bytes / 1_000_000).toFixed(1)} MB`;
}

export function formatCount(count: number) {
  return String(count).padStart(2, "0");
}

export function formatIndex(index: number) {
  return formatCount(index + 1);
}
