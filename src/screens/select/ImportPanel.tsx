import { useRef, type ReactNode } from "react";
import { importFiles } from "../../library/library";
import { useGameStore } from "../../store/gameStore";
import { useImportStore } from "../../store/importStore";
import { useLibraryStore } from "../../store/libraryStore";
import { formatMegabytes } from "../../utils/format";

/** 제목 줄의 곡 추가 버튼과, 목록 사이의 빈 줄에 보이는 진행과 결과. children은 제목 줄 끝에 놓는다. */
export function ImportPanel({ children }: { children: ReactNode }) {
  const songs = useLibraryStore((state) => state.songs);
  const isLoading = useGameStore((state) => state.isLoading);
  const { progress, message, dismiss } = useImportStore();
  const inputRef = useRef<HTMLInputElement>(null);

  const imported = songs.flatMap((song) => song.imported ?? []);
  const totalBytes = imported.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0);

  return (
    <>
      <header className="select-head">
        <h1>rhythm-gt</h1>
        {imported.length > 0 && (
          <p>
            커스텀 {imported.length}곡 · {formatMegabytes(totalBytes)}
          </p>
        )}
        <button
          type="button"
          className="head-button"
          data-own-enter
          disabled={progress !== null || isLoading}
          onClick={() => inputRef.current?.click()}
        >
          + .osz 추가
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".osz"
          multiple
          hidden
          onChange={(event) => {
            const input = event.currentTarget;
            const files = Array.from(input.files ?? []);
            // 비워 두지 않으면 같은 파일을 다시 골라도 change가 오지 않는다.
            input.value = "";
            // 파일을 고른 뒤의 Enter는 버튼이 아니라 곡을 시작한다.
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
            void importFiles(files);
          }}
        />
        {children}
      </header>

      <div className="import-status">
        <p role="status">
          {progress !== null && `곡을 등록하고 있습니다 · ${progress}`}
          {message && !message.isError && message.text}
        </p>
        <p role="alert">{message?.isError && message.text}</p>
        {message && (
          <button type="button" data-own-enter onClick={dismiss}>
            닫기
          </button>
        )}
      </div>
    </>
  );
}
