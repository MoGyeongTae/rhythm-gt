let isRequested = false;

/**
 * 저장 공간이 모자랄 때 브라우저가 곡을 지우지 않도록 요청한다. 세션에서 한 번만 하고 거절되면 그대로 둔다.
 * 보존은 덤이므로 지원하지 않거나 실패해도 알리지 않는다.
 */
export async function requestPersistence() {
  if (isRequested) return;
  isRequested = true;
  try {
    if ((await navigator.storage?.persisted()) === false) await navigator.storage.persist();
  } catch {
    // 보존하지 못해도 곡은 이미 저장되어 있다.
  }
}
