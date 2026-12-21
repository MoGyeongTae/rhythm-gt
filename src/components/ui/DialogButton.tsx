import { useRef, useState, type ReactNode } from "react";

type DialogButtonProps = {
  disabled: boolean;
  children: ReactNode;
  dialog: (onClose: () => void) => ReactNode;
  className?: string;
  label?: string;
  onOpenChange?: (isOpen: boolean) => void;
};

function DialogSlot({ render, onClose }: { render: DialogButtonProps["dialog"]; onClose: () => void }) {
  return render(onClose);
}

/**
 * 대화상자를 열고, 닫히면 포커스를 돌려받는 버튼.
 * 포커스가 있을 때 Enter는 useKeyDown이 비켜 주어 곡을 시작하지 않고 대화상자를 연다.
 */
export function DialogButton({
  disabled,
  children,
  dialog,
  className = "dialog-button",
  label,
  onOpenChange,
}: DialogButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const setOpen = (next: boolean) => {
    setIsOpen(next);
    onOpenChange?.(next);
  };

  const onClose = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={className}
        aria-label={label}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => setOpen(true)}
        // 대화상자를 닫은 Enter를 계속 누르고 있으면 돌아온 포커스가 대화상자를 다시 연다.
        onKeyDown={(event) => {
          if (event.repeat) event.preventDefault();
        }}
      >
        {children}
      </button>
      {isOpen && <DialogSlot render={dialog} onClose={onClose} />}
    </>
  );
}
