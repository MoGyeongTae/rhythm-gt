/** 디코딩한 음원은 1분에 20MB쯤이므로 이보다 길면 플레이할 때 탭이 메모리를 다 쓴다. */
const MAX_DURATION_SEC = 15 * 60;
const MIN_DURATION_SEC = 1;
/** 길이를 알려 주지 않는 파일에서 끝없이 기다리지 않는다. */
const METADATA_TIMEOUT_MS = 5000;

/** 디코딩하지 않고 읽은 길이. 알 수 없으면 null. */
function readDuration(blob: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    const finish = (duration: number | null) => {
      clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute("src");
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    const timer = setTimeout(() => finish(null), METADATA_TIMEOUT_MS);
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(null);
    audio.preload = "metadata";
    audio.src = url;
  });
}

/**
 * 실제로 디코딩해 길이(초)를 잰다. 쓸 수 없는 음원이면 이유를 돌려준다.
 * 소리를 내지 않는 OfflineAudioContext를 쓰므로 사용자 입력이 없어도 자동 재생 경고가 나지 않는다.
 */
export async function measureAudio(blob: Blob): Promise<number | { reason: string }> {
  const tooLong = { reason: "음원이 너무 깁니다. 15분까지 등록할 수 있습니다." };
  const metadataSec = await readDuration(blob);
  if (metadataSec !== null && metadataSec > MAX_DURATION_SEC) return tooLong;
  try {
    const context = new OfflineAudioContext(1, 1, 44100);
    const { duration } = await context.decodeAudioData(await blob.arrayBuffer());
    if (duration > MAX_DURATION_SEC) return tooLong;
    if (duration < MIN_DURATION_SEC) return { reason: "음원이 너무 짧습니다." };
    return duration;
  } catch {
    return { reason: "음원을 재생할 수 없습니다. 파일이 손상됐거나 브라우저가 지원하지 않는 형식입니다." };
  }
}
