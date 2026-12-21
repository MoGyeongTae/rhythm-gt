import { SONGS } from "../../charts/catalog";
import { useGameStore } from "../../store/gameStore";
import { formatIndex, formatTime } from "../../utils/format";

export function TrackList() {
  const { songIndex, isLoading, selectSong } = useGameStore();
  return (
    <ol>
      {SONGS.map((item, index) => (
        <li key={item.id}>
          <button
            type="button"
            className="track"
            aria-current={index === songIndex}
            disabled={isLoading}
            onClick={() => selectSong(index)}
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
