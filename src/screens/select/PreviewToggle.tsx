import { useGameStore } from "../../store/gameStore";
import { useSettingsStore } from "../../store/settingsStore";

/** 재킷 위의 미리듣기 스위치. 설정 창의 미리듣기와 같은 값이고, 소리가 나는 동안 막대가 움직인다. */
export function PreviewToggle({ songId }: { songId: string }) {
  const isLoading = useGameStore((state) => state.isLoading);
  const isPlaying = useGameStore((state) => state.previewSongId === songId);
  const previewAudio = useSettingsStore((state) => state.previewAudio);
  const setPreviewAudio = useSettingsStore((state) => state.setPreviewAudio);
  return (
    <button
      type="button"
      className="preview-toggle"
      data-own-enter
      aria-pressed={previewAudio}
      aria-label="미리듣기 PREVIEW"
      disabled={isLoading}
      onClick={() => setPreviewAudio(!previewAudio)}
      // Enter를 누르고 있으면 브라우저가 click을 반복한다.
      onKeyDown={(event) => {
        if (event.repeat) event.preventDefault();
      }}
      // 마우스로 누른 뒤의 Enter는 이 버튼이 아니라 곡을 시작한다.
      onPointerUp={(event) => event.currentTarget.blur()}
    >
      <span className="equalizer" data-playing={isPlaying} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      PREVIEW <span className="preview-state">{previewAudio ? "ON" : "OFF"}</span>
    </button>
  );
}
