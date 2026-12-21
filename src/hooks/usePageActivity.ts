import { useSyncExternalStore } from "react";

function subscribeInput(onChange: () => void) {
  window.addEventListener("keydown", onChange, true);
  window.addEventListener("click", onChange, true);
  return () => {
    window.removeEventListener("keydown", onChange, true);
    window.removeEventListener("click", onChange, true);
  };
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** 브라우저가 소리를 허용하는 입력(클릭, 키)을 한 번이라도 받았는지. 알 수 없는 브라우저에서는 받지 않은 것으로 본다. */
export function useHasUserInput() {
  return useSyncExternalStore(subscribeInput, () => navigator.userActivation?.hasBeenActive ?? false);
}

export function useIsPageHidden() {
  return useSyncExternalStore(subscribeVisibility, () => document.hidden);
}
