import { create } from "zustand";
import { readJson, writeJson } from "../utils/storage";

const STORAGE_KEY = "rhythm-gt:favorites:v1";

type FavoriteState = {
  /** 즐겨찾기한 곡의 id. 아직 읽지 못한 곡의 id도 있을 수 있으므로 목록에 없다고 지우지 않는다. */
  songIds: readonly string[];
  toggle: (songId: string) => void;
  removeSong: (songId: string) => void;
};

/** 문자열이 아니거나 겹치는 항목은 버린다. */
function loadFavorites(): readonly string[] {
  const stored = readJson(STORAGE_KEY);
  if (!Array.isArray(stored)) return [];
  return [...new Set(stored.filter((id): id is string => typeof id === "string"))];
}

export const useFavoriteStore = create<FavoriteState>((set, get) => {
  const update = (songIds: readonly string[]) => {
    set({ songIds });
    writeJson(STORAGE_KEY, songIds);
  };
  return {
    songIds: loadFavorites(),
    toggle: (songId) => {
      const { songIds } = get();
      update(songIds.includes(songId) ? songIds.filter((id) => id !== songId) : [...songIds, songId]);
    },
    removeSong: (songId) => {
      const { songIds } = get();
      if (songIds.includes(songId)) update(songIds.filter((id) => id !== songId));
    },
  };
});

// 다른 탭에서 바꾼 것을 따라가, 저장할 때 그 변경을 되돌리지 않는다. 저장소를 통째로 비우면 key가 null이다.
window.addEventListener("storage", ({ key }) => {
  if (key === STORAGE_KEY || key === null) useFavoriteStore.setState({ songIds: loadFavorites() });
});
