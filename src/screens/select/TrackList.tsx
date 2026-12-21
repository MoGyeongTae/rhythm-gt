import { useLayoutEffect, useRef } from "react";
import { DialogButton } from "../../components/ui/DialogButton";
import { useGameStore, useSelection } from "../../store/gameStore";
import { useLibraryStore } from "../../store/libraryStore";
import { formatIndex, formatTime } from "../../utils/format";
import { revealInside } from "../../utils/scroll";
import { DeleteSongDialog } from "./DeleteSongDialog";

export function TrackList() {
  const songs = useLibraryStore((state) => state.songs);
  const { song } = useSelection();
  const { isLoading, previewSongId, selectSong } = useGameStore();
  const listRef = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const selected = list?.querySelector('[aria-current="true"]');
    if (list && selected) revealInside(list, selected);
  }, [songs, song]);

  if (songs.length === 0) return <p>곡이 없습니다.</p>;

  return (
    <ol ref={listRef} className="tracks">
      {songs.map((item, index) => (
        <li key={item.id} className="track-row">
          <button
            type="button"
            className="track"
            aria-current={item === song}
            disabled={isLoading}
            onClick={() => selectSong(item.id)}
          >
            <span className="track-index">
              {formatIndex(index)}
              {item === song && item.id === previewSongId && (
                <span className="equalizer" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </span>
            <span className="track-name">
              <span className="track-title">{item.title}</span>
              {item.imported && <span className="track-tag">OSZ</span>}
            </span>
            <span>{Math.round(item.bpm)} BPM</span>
            <span>{formatTime(item.durationSec)}</span>
          </button>
          {item.imported && (
            <DialogButton
              className="track-delete"
              label={`${item.title} 삭제`}
              disabled={isLoading}
              dialog={(onClose) => <DeleteSongDialog song={item} onClose={onClose} />}
            >
              삭제
            </DialogButton>
          )}
        </li>
      ))}
    </ol>
  );
}
