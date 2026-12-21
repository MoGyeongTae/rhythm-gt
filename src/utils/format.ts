export function formatTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function formatScore(score: number) {
  return score.toLocaleString("en-US");
}

export function formatOffset(offsetMs: number) {
  return `${offsetMs > 0 ? "+" : ""}${offsetMs} ms`;
}

export function formatIndex(index: number) {
  return String(index + 1).padStart(2, "0");
}
