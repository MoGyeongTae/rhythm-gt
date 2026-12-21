import { create } from "zustand";

type ImportState = {
  /** 등록하는 중에 보여 줄 단계. 등록하고 있지 않으면 null. */
  progress: string | null;
  /** 닫을 때까지 남는 결과 */
  message: { isError: boolean; text: string } | null;
  dismiss: () => void;
};

/** 곡 등록의 진행과 결과. 등록하는 동안 화면이 바뀔 수 있으므로 화면 밖에 둔다. */
export const useImportStore = create<ImportState>((set) => ({
  progress: null,
  message: null,
  dismiss: () => set({ message: null }),
}));
