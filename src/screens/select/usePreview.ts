import { useEffect, useEffectEvent } from "react";
import { audioKey } from "../../audio/player";
import { controller } from "../../game/controller";
import { useHasUserInput, useIsPageHidden } from "../../hooks/usePageActivity";
import { useGameStore, useSelection } from "../../store/gameStore";
import { useSettingsStore } from "../../store/settingsStore";

/** 이 시간 동안 선택이 그대로면 미리듣기를 튼다. */
const DEBOUNCE_MS = 250;

/** 고른 곡의 미리듣기를 튼다. 음원이 같은 난이도 사이를 옮길 때는 이어서 들려준다. */
export function usePreview({ isBlocked }: { isBlocked: boolean }) {
  const { song, chart } = useSelection();
  const isLoading = useGameStore((state) => state.isLoading);
  const previewAudio = useSettingsStore((state) => state.previewAudio);
  const hasUserInput = useHasUserInput();
  const isHidden = useIsPageHidden();

  const canPlay = previewAudio && hasUserInput && !isHidden && !isLoading && !isBlocked;
  const key = canPlay && song && chart ? audioKey(song, chart) : null;

  const play = useEffectEvent(() => {
    if (song && chart) void controller.previewer.start(song, chart);
  });

  useEffect(() => {
    if (key === null) return;
    const timer = setTimeout(play, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.previewer.stop();
    };
  }, [key]);
}
