import { useRef, type ReactNode } from "react";
import { importFiles } from "../../library/library";
import { useGameStore } from "../../store/gameStore";
import { useImportStore } from "../../store/importStore";
import { useLibraryStore } from "../../store/libraryStore";
import { formatCount, formatMegabytes } from "../../utils/format";

/** 로고와 라이브러리 요약, 곡 추가 버튼. children은 곡 추가 버튼 옆에 놓는다. */
export function SelectHeader({ children }: { children: ReactNode }) {
  const songs = useLibraryStore((state) => state.songs);
  const isLoading = useGameStore((state) => state.isLoading);
  const isImporting = useImportStore((state) => state.progress !== null);
  const inputRef = useRef<HTMLInputElement>(null);

  const imported = songs.flatMap((song) => song.imported ?? []);
  const totalBytes = imported.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0);
  const summary = ["LIBRARY", `${formatCount(songs.length)} TRACKS`];
  if (imported.length > 0) summary.push(formatMegabytes(totalBytes));

  return (
    <header className="select-head">
      <h1 className="brand">
        <span className="brand-mark" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        RHYTHM GT <span className="brand-badge">4K</span>
      </h1>
      <p className="mono-label">{summary.join(" · ")}</p>
      <div className="select-head-actions">
        <button
          type="button"
          className="head-button"
          data-own-enter
          disabled={isImporting || isLoading}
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
      </div>
    </header>
  );
}
