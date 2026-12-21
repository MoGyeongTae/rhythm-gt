import { useId, useState } from "react";
import type { Song } from "../../charts/types";
import { useModalDialog } from "../../hooks/useModalDialog";
import { LibraryError } from "../../library/errors";
import { deleteImportedSong } from "../../library/library";

/** 삭제하면 목록의 줄과 함께 사라지므로 성공했을 때는 따로 닫지 않는다. */
export function DeleteSongDialog({ song, onClose }: { song: Song; onClose: () => void }) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const { dialogRef, close } = useModalDialog({
    onKeyDown: (event) => {
      if (isDeleting) event.preventDefault();
    },
  });

  const remove = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteImportedSong(song.id);
    } catch (reason) {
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
