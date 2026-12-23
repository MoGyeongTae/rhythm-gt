import { getNoteCount } from "../../charts/types";
import { DialogButton } from "../../components/ui/DialogButton";
import { formatAccuracy } from "../../game/engine/scoring";
import { useGameStore, useSelection } from "../../store/gameStore";
import { formatBestRank, recordKey, useRecordStore } from "../../store/recordStore";
import { formatMegabytes } from "../../utils/format";
import { DeleteSongDialog } from "./DeleteSongDialog";
import { DifficultySelect } from "./DifficultySelect";
import { Jacket } from "./Jacket";

/** 보이는 곡이 없을 때. 곡이 있을 때와 같은 틀을 써서 패널 높이가 바뀌지 않는다. */
function EmptyDetail() {
  return (
    <section className="select-detail" aria-label="선택한 곡">
      <p className="jacket jacket-empty">선택한 곡이 없습니다</p>
      <div className="difficulty difficulty-empty" />
      <dl className="facts">
        {["노트 수", "최고 정확도", "최고 랭크"].map((name) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>–</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="button button-primary" disabled>
        START PLAY (Enter)
      </button>
      <div className="detail-foot" />
    </section>
  );
}

export function SongDetail({ onStart }: { onStart: () => void }) {
  const { song, chart } = useSelection();
  const { isLoading, error } = useGameStore();
  const records = useRecordStore((state) => state.records);

  if (!song) return <EmptyDetail />;
  const best = chart && records[recordKey(song, chart)];

  return (
    <section className="select-detail" aria-label="선택한 곡">
      <Jacket key={song.id} song={song} />

      {/* 곡이 바뀌면 드롭다운을 닫고 다시 잰다. 형제인 재킷과 key가 겹치지 않게 한다. */}
      <DifficultySelect key={`difficulty:${song.id}`} song={song} chart={chart} />

      <dl className="facts">
        <div>
          <dt>노트 수</dt>
          <dd>{chart ? getNoteCount(chart) : "–"}</dd>
        </div>
        <div>
          <dt>최고 정확도</dt>
          <dd>{best ? `${formatAccuracy(best.accuracy)}%` : "–"}</dd>
        </div>
        <div>
          <dt>최고 랭크</dt>
          <dd>{best ? formatBestRank(best) : "–"}</dd>
        </div>
      </dl>

      <button
        type="button"
        className="button button-primary"
        disabled={isLoading || !chart}
        onClick={onStart}
      >
        {isLoading ? "음원 준비 중" : "START PLAY (Enter)"}
      </button>

      {/* 오류 문구 자리를 같이 써서 내장 곡과 등록한 곡의 패널 높이가 같다. 오류가 있으면 용량 대신 보여 준다. */}
      <div className="detail-foot">
        {song.imported && !error && <p>OSZ · {formatMegabytes(song.imported.sizeBytes)}</p>}
        <p className="select-error" role="alert">
          {error}
        </p>
        {song.imported && (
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
