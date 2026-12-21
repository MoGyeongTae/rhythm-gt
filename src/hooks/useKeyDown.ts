import { useEffect, useEffectEvent } from "react";

type KeyMap = Partial<Record<string, () => void>>;

/**
 * 물리 키(event.code)로 단축키를 처리한다. 한/영 상태와 무관하고, 누르고 있어서 생기는 반복 입력은 무시한다.
 * 슬라이더에 포커스가 있을 때 방향키는 슬라이더에 맡긴다.
 * 토글에 포커스가 있을 때는 Escape만 처리한다.
 * 대화상자를 여는 버튼에 포커스가 있을 때 Enter는 버튼에 맡긴다.
 */
export function useKeyDown(keys: KeyMap) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement && event.code.startsWith("Arrow")) return;
    if (event.target instanceof Element) {
      const isSwitch = event.target.getAttribute("role") === "switch";
      if (isSwitch && event.code !== "Escape") return;
      const opensDialog = event.target.getAttribute("aria-haspopup") === "dialog";
      if (opensDialog && (event.code === "Enter" || event.code === "NumpadEnter")) return;
    }
    const action = keys[event.code];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) action();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
