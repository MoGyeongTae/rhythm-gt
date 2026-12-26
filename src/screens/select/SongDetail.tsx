import { getNoteCount } from "../../charts/types";
import { DialogButton } from "../../components/ui/DialogButton";
import { Jacket } from "../../components/ui/Jacket";
import { formatAccuracy } from "../../game/engine/scoring";
import { useGameStore, useSelection, useVisibleSongs } from "../../store/gameStore";
import { formatBestRank, recordKey, useRecordStore } from "../../store/recordStore";
import { formatCount, formatMegabytes } from "../../utils/format";
import { DeleteSongDialog } from "./DeleteSongDialog";
import { DifficultySelect } from "./DifficultySelect";
import { PreviewToggle } from "./PreviewToggle";

/** 고른 곡의 정보와 시작 버튼. 보이는 곡이 없어도 같은 틀을 그려 높이가 바뀌지 않는다. */
export function SongDetail({ onStart }: { onStart: () => void }) {
  const songs = useVisibleSongs();
  const { song, chart } = useSelection();
  const { isLoading, error } = useGameStore();
  const records = useRecordStore((state) => state.records);
  const best = song && chart ? records[recordKey(song, chart)] : undefined;

  return (
    <section className="select-detail" aria-label="선택한 곡">
      {/* 순서와 곡 수는 지금 탭의 목록을 따라 오른쪽 줄 번호와 같다. */}
      <p className="detail-index mono-label">
        <span>SELECTED TRACK</span>
        <strong>
          {formatCount(song ? songs.indexOf(song) + 1 : 0)} / {formatCount(songs.length)}
        </strong>
      </p>

      <div className="detail-art">
        {song ? (
          <>
            <Jacket key={song.id} song={song} />
            <span className="art-chip">{song.imported ? "OSZ" : "BUILT-IN"} · 4K</span>
            <PreviewToggle songId={song.id} />
          </>
        ) : (
          <p className="jacket-empty">선택한 곡이 없습니다</p>
        )}
      </div>

      <div className="detail-title">
        <h2 title={song?.title}>{song?.title ?? "—"}</h2>
        <p title={song?.artist}>{song?.artist}</p>
      </div>

      <dl className="detail-stats">
        <div>
          <dt>BPM</dt>
          <dd>{song ? Math.round(song.bpm) : "—"}</dd>
        </div>
        <div>
          <dt>NOTES</dt>
          <dd>{chart ? getNoteCount(chart) : "—"}</dd>
        </div>
        <div>
          <dt>BEST</dt>
          <dd data-best={best !== undefined}>
            {best ? formatBestRank(best) : "—"}
            {best && <small>{formatAccuracy(best.accuracy)}%</small>}
          </dd>
        </div>
      </dl>

      <div className="detail-actions">
        {/* 곡이 바뀌면 드롭다운을 닫고 다시 잰다. */}
        {song ? (
          <DifficultySelect key={song.id} song={song} chart={chart} />
        ) : (
          <div className="difficulty difficulty-empty" />
        )}

        <button
          type="button"
          className="button button-primary start-button"
          disabled={isLoading || !chart}
          onClick={onStart}
        >
          <span>{isLoading ? "음원 준비 중" : "START PLAY"}</span>
          <kbd>{isLoading ? "ESC 취소" : "ENTER ↵"}</kbd>
        </button>
      </div>

      {/* 오류 문구 자리를 같이 써서 내장 곡과 등록한 곡의 높이가 같다. 오류가 있으면 용량 대신 보여 준다. */}
      <div className="detail-foot">
        {song && !error && (
          <p>{song.imported ? `OSZ · ${formatMegabytes(song.imported.sizeBytes)}` : "BUILT-IN"}</p>
        )}
        <p className="select-error" role="alert">
          {error}
        </p>
        {song?.imported && (
          <DialogButton
            className="detail-delete"
            label={`이 곡 삭제: ${song.title}`}
            disabled={isLoading}
            dialog={(onClose) => <DeleteSongDialog song={song} onClose={onClose} />}
          >
            이 곡 삭제
          </DialogButton>
        )}
      </div>
    </section>
  );
}
