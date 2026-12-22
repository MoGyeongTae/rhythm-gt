import { useEffect, useEffectEvent, useRef } from "react";

type ModalDialogOptions = {
  /** 먼저 처리할 키. preventDefault한 키는 아래의 기본 처리를 건너뛴다. */
  onKeyDown?: (event: KeyboardEvent) => void;
  onKeyUp?: (event: KeyboardEvent) => void;
  /** 대화상자 바깥을 누르면 닫는다. */
  closeOnBackdrop?: boolean;
};

/**
 * <dialog>를 모달로 열고 키 입력을 대화상자 안에 가둔다.
 * ESC로 닫고, Tab은 대화상자의 버튼과 슬라이더 사이에서만 돈다. ESC가 두 번 처리되지 않게 onCancel은 막아 둔다.
 */
export function useModalDialog({ onKeyDown, onKeyUp, closeOnBackdrop = false }: ModalDialogOptions) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const close = () => dialogRef.current?.close();

  /** 브라우저 주소창으로 빠지지 않도록 대화상자 안에서만 돈다. 라디오 묶음에서는 고른 것에만 멈춘다. */
  const moveFocus = (delta: 1 | -1) => {
    const selector = 'button:enabled, input:enabled:not([type="radio"]:not(:checked))';
    const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(selector) ?? []);
    const index = controls.findIndex((control) => control === document.activeElement);
    const next = index === -1 && delta === -1 ? -1 : index + delta;
    controls.at(next % controls.length)?.focus();
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    // 포커스가 어디에 있든 뒤쪽 화면의 단축키까지 가지 않게 한다.
    event.stopPropagation();
    onKeyDown?.(event);
    if (event.defaultPrevented) return;

    if (event.code === "Escape") {
      event.preventDefault();
      if (!event.repeat) close();
    } else if (event.code === "Tab") {
      event.preventDefault();
      moveFocus(event.shiftKey ? -1 : 1);
    } else if (event.repeat && (event.code === "Enter" || event.code === "NumpadEnter")) {
      // 대화상자를 연 Enter를 계속 누르고 있어도 안쪽 버튼이 눌리지 않게 한다.
      event.preventDefault();
    }
  });

  const handleKeyUp = useEffectEvent((event: KeyboardEvent) => onKeyUp?.(event));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();

    const keyDownListener = (event: KeyboardEvent) => handleKeyDown(event);
    const keyUpListener = (event: KeyboardEvent) => handleKeyUp(event);
    window.addEventListener("keydown", keyDownListener, true);
    window.addEventListener("keyup", keyUpListener, true);
    return () => {
      window.removeEventListener("keydown", keyDownListener, true);
      window.removeEventListener("keyup", keyUpListener, true);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !closeOnBackdrop) return;
    // 바깥(::backdrop)을 눌러도 이벤트는 dialog에 오므로 좌표로 가린다.
    const isOutside = (event: MouseEvent) => {
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      return event.target === dialog && (x < left || x > right || y < top || y > bottom);
    };
    // 슬라이더를 끌다가 바깥에서 놓아도 click이 오므로, 누른 곳도 바깥일 때만 닫는다.
    let pressedOutside = false;
    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };
    const onClick = (event: MouseEvent) => {
      if (pressedOutside && isOutside(event)) dialog.close();
      pressedOutside = false;
    };
    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("click", onClick);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("click", onClick);
    };
  }, [closeOnBackdrop]);

  return { dialogRef, close };
}
