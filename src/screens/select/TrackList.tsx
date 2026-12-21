import { useGameStore, useSelection } from "../../store/gameStore";
import { useLibraryStore } from "../../store/libraryStore";
import { formatIndex, formatTime } from "../../utils/format";

export function TrackList() {
  const songs = useLibraryStore((state) => state.songs);
  const { song } = useSelection();
  const { isLoading, selectSong } = useGameStore();

  if (songs.length === 0) return <p>곡이 없습니다.</p>;

  return (
    <ol>
      {songs.map((item, index) => (
        <li key={item.id}>
          <button
            type="button"
            className="track"
            aria-current={item === song}
            disabled={isLoading}
            onClick={() => selectSong(item.id)}
          >
            <span className="track-index">{formatIndex(index)}</span>
            <span className="track-title">{item.title}</span>
            <span>{Math.round(item.bpm)} BPM</span>
            <span>{formatTime(item.durationSec)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
