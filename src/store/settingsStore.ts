import { create } from "zustand";
import { readJson, writeJson } from "./storage";

const STORAGE_KEY = "rhythm-gt:settings:v1";

export const SPEED = { min: 1, max: 3, step: 0.25, initial: 2 } as const;
export const OFFSET = { min: -100, max: 100, step: 10, initial: 0 } as const;

type Range = { min: number; max: number; step: number; initial: number };

type SettingsState = {
  speed: number;
  /** 판정과 노트 표시를 늦추는 양(ms). 입력이 계속 늦게 잡히면 올린다. */
  offsetMs: number;
  setSpeed: (value: number) => void;
  setOffset: (value: number) => void;
};

function snap(value: unknown, { min, max, step, initial }: Range) {
  if (typeof value !== "number" || !Number.isFinite(value)) return initial;
  return Math.min(max, Math.max(min, Math.round(value / step) * step));
}

function loadSettings() {
  const stored = readJson(STORAGE_KEY) as { speed?: unknown; offsetMs?: unknown } | null;
  return { speed: snap(stored?.speed, SPEED), offsetMs: snap(stored?.offsetMs, OFFSET) };
}

export const useSettingsStore = create<SettingsState>((set, get) => {
  const update = (patch: Partial<Pick<SettingsState, "speed" | "offsetMs">>) => {
    set(patch);
    const { speed, offsetMs } = get();
    writeJson(STORAGE_KEY, { speed, offsetMs });
  };
  return {
    ...loadSettings(),
    setSpeed: (value) => update({ speed: snap(value, SPEED) }),
    setOffset: (value) => update({ offsetMs: snap(value, OFFSET) }),
  };
});
