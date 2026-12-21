/** localStorage를 쓸 수 없는 환경(차단, 용량 초과)에서도 게임은 계속 동작해야 한다. */
export function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("저장하지 못했습니다.", error);
  }
}
