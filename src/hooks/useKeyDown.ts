import { useEffect, useEffectEvent } from "react";

type KeyMap = Partial<Record<string, () => void>>;

/** 글자를 넣지 않는 input */
const CONTROL_INPUT_TYPES = ["range", "radio", "checkbox", "button", "file"];

function isTextEntry(target: EventTarget | null) {
  if (target instanceof HTMLInputElement) return !CONTROL_INPUT_TYPES.includes(target.type);
  return target instanceof HTMLTextAreaElement || (target instanceof HTMLElement && target.isContentEditable);
}

const SLIDER_KEYS = /^(Arrow|Home$|End$|Page)/;

/**
 * 물리 키(event.code)로 단축키를 처리한다. 한/영 상태와 무관하고, 누르고 있어서 생기는 반복 입력은 무시한다.
 * 글자를 입력하는 중이면 아무것도 하지 않는다.
 * 슬라이더에 포커스가 있을 때 방향키와 Home, End, PageUp, PageDown은 슬라이더에 맡긴다.
 * 토글에 포커스가 있을 때는 Escape만 처리한다.
 * 대화상자를 여는 버튼이나 data-own-enter를 붙인 버튼에 포커스가 있을 때 Enter는 버튼에 맡긴다.
 */
export function useKeyDown(keys: KeyMap) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isTextEntry(event.target)) return;
    if (event.target instanceof HTMLInputElement && SLIDER_KEYS.test(event.code)) return;
    if (event.target instanceof Element) {
      const isSwitch = event.target.getAttribute("role") === "switch";
      if (isSwitch && event.code !== "Escape") return;
      const ownsEnter = event.target.matches('[aria-haspopup="dialog"], [data-own-enter]');
      if (ownsEnter && (event.code === "Enter" || event.code === "NumpadEnter")) return;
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
