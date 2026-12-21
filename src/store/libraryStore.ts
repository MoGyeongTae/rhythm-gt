import { create } from "zustand";
import { SONGS } from "../charts/catalog";
import type { Song } from "../charts/types";

type LibraryState = {
  /** 화면에 보이는 순서. 곡이나 순서를 바꿀 때는 새 배열로 갈아 끼운다. */
  songs: readonly Song[];
};

/** 고를 수 있는 곡 목록. 언제든 추가, 삭제, 정렬될 수 있으므로 인덱스가 아니라 id로 곡을 가리킨다. */
export const useLibraryStore = create<LibraryState>(() => ({ songs: SONGS }));
