import { useEffect, useId, useRef, useState } from "react";
import type { Song } from "../../charts/types";
import { useModalDialog } from "../../hooks/useModalDialog";
import { LibraryError } from "../../library/errors";
import { deleteImportedSong } from "../../library/library";

/**
 * 연 뒤에 등록이 끝나거나 삭제가 되어 고른 곡이 바뀌어도, 열 때의 곡을 끝까지 가리킨다.
 * 삭제하고 닫히면 새로 고른 곡의 줄로 포커스를 옮긴다.
 */
export function DeleteSongDialog({ song: initialSong, onClose }: { song: Song; onClose: () => void }) {
  const [song] = useState(initialSong);
  const isDeletedRef = useRef(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const { dialogRef, close } = useModalDialog({
    onKeyDown: (event) => {
      if (isDeleting) event.preventDefault();
    },
  });

  // 모달이 사라진 뒤에야 목록에 포커스를 줄 수 있다. 다음 곡이 내장 곡이면 여는 버튼과 함께 사라지므로 여기서 처리한다.
  useEffect(
    () => () => {
      if (!isDeletedRef.current) return;
      document.querySelector<HTMLElement>('.track[aria-current="true"]')?.focus({ preventScroll: true });
    },
    [],
  );

  const remove = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      // 목록에서 빠지는 순간 이 창이 먼저 사라질 수 있어 미리 적어 둔다.
      isDeletedRef.current = true;
      await deleteImportedSong(song.id);
      close();
    } catch (reason) {
      isDeletedRef.current = false;
      setError(reason instanceof LibraryError ? reason.message : "곡을 삭제하지 못했습니다. 다시 시도하세요.");
      setIsDeleting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-message`}
      onCancel={(event) => event.preventDefault()}
      onClose={onClose}
    >
      <h2 id={`${id}-title`}>곡 삭제</h2>
      <p id={`${id}-message`} className="delete-message">
        <strong>{song.title}</strong>
        채보와 음원, 최고 기록을 모두 지웁니다. 되돌릴 수 없습니다.
      </p>
      <p className="dialog-message" role="alert">
        {error}
      </p>
      <footer>
        <button type="button" className="button" disabled={isDeleting} onClick={close}>
          취소
        </button>
        <button type="button" className="button button-primary" disabled={isDeleting} onClick={remove}>
          {isDeleting ? "삭제하는 중" : "삭제"}
        </button>
      </footer>
    </dialog>
  );
}
