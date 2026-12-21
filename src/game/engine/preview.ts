import type { Song } from "../../charts/types";

const DEFAULT_DURATION_SEC = 12;
const MIN_DURATION_SEC = 1;

export type PreviewClip = { startSec: number; durationSec: number };

/**
 * 미리듣기로 들려줄 구간. 시작이 없거나 음원을 벗어나면 처음부터, 길이가 없거나 너무 짧으면 기본 길이로 본다.
 * 끝이 음원을 넘으면 시작을 당기고, 음원이 더 짧으면 음원 전체를 쓴다.
 */
export function resolvePreviewClip(
  { previewStartSec, previewDurationSec }: Pick<Song, "previewStartSec" | "previewDurationSec">,
  audioSec: number,
): PreviewClip {
  const isLongEnough = Number.isFinite(previewDurationSec) && previewDurationSec! >= MIN_DURATION_SEC;
  const durationSec = Math.min(audioSec, isLongEnough ? previewDurationSec! : DEFAULT_DURATION_SEC);
  const isInside = Number.isFinite(previewStartSec) && previewStartSec! >= 0 && previewStartSec! < audioSec;
  const startSec = isInside ? Math.min(previewStartSec!, audioSec - durationSec) : 0;
  return { startSec, durationSec };
}
