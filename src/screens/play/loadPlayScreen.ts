import type { PlayScreen as PlayScreenComponent } from "./PlayScreen";

/**
 * 받아 둔 플레이 화면. 받기 전에는 null이고, 받고 나면 import한 쪽에서도 바뀐 값이 보인다.
 * React.lazy는 이미 받은 모듈도 첫 렌더에서 한 번 멈춰 빈 화면이 끼므로 쓰지 않는다.
 */
export let PlayScreen: typeof PlayScreenComponent | null = null;

/** PixiJS까지 함께 받는다. 여러 번 불러도 한 번만 받고, 실패하면 다음에 다시 시도한다. */
export async function loadPlayScreen() {
  ({ PlayScreen } = await import("./PlayScreen"));
}
