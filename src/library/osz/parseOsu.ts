import type { ChartNote, Lane, TimingPoint } from "../../charts/types";

/** .osu 파일에서 쓰는 값만 뽑은 것. 시각은 초로 바꾸고, 잘못된 줄은 뺀다. 정렬과 겹침은 아직 정리하지 않았다. */
export type OsuBeatmap = {
  title: string;
  artist: string;
  version: string;
  audioFilename: string;
  /** 배경 이미지. 없으면 null. */
  background: string | null;
  /** 적혀 있지 않거나 음수면 null */
  previewSec: number | null;
  notes: ChartNote[];
  timingPoints: TimingPoint[];
};

const LANE_COUNT = 4;
const PLAYFIELD_WIDTH = 512;
const HOLD_TYPE = 128;

/** 10~1000 BPM. 이보다 짧거나 긴 박은 스크롤 연출용이라 마디선과 틱에 쓸 수 없다. */
const MIN_BEAT_MS = 60;
const MAX_BEAT_MS = 6000;

/** Number("")는 0이므로 빈 칸을 따로 거른다. */
function parseNumber(text: string | undefined) {
  const trimmed = text?.trim();
  return trimmed ? Number(trimmed) : NaN;
}

function unquote(text: string) {
  return text.trim().replace(/^"(.*)"$/, "$1").trim();
}

function readSections(text: string) {
  const sections = new Map<string, string[]>();
  let lines: string[] = [];
  for (const rawLine of text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("//")) continue;
    const name = /^\[(.+)\]$/.exec(line)?.[1].trim().toLowerCase();
    if (name === undefined) {
      lines.push(line);
      continue;
    }
    lines = sections.get(name) ?? [];
    sections.set(name, lines);
  }
  return sections;
}

function readFields(lines: readonly string[] = []) {
  const fields = new Map<string, string>();
  for (const line of lines) {
    const colon = line.indexOf(":");
    if (colon > 0) fields.set(line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim());
  }
  return fields;
}

/** `0,0,"bg.jpg",0,0`이나 `Background,0,"bg.jpg"`. 따옴표 안의 쉼표는 이름의 일부다. */
function parseBackground(lines: readonly string[] = []) {
  for (const line of lines) {
    const match = /^(?:0|background)\s*,[^,]*,\s*(?:"([^"]*)"|([^,]*))/i.exec(line);
    const name = (match?.[1] ?? match?.[2])?.trim();
    if (name) return name;
  }
  return null;
}

/** 상속 지점은 스크롤 속도만 바꾸므로 쓰지 않는다. 오래된 형식에는 7번째 항목이 없고, 이때 박 길이는 양수다. */
function parseTimingPoint(line: string): TimingPoint | null {
  const parts = line.split(",");
  const timeMs = parseNumber(parts[0]);
  const beatMs = parseNumber(parts[1]);
  const isUninherited = parts[6] === undefined || parts[6].trim() === "1";
  if (!isUninherited || !Number.isFinite(timeMs)) return null;
  if (!(beatMs >= MIN_BEAT_MS && beatMs <= MAX_BEAT_MS)) return null;
  return { time: timeMs / 1000, beatSec: beatMs / 1000 };
}

/** 롱노트의 6번째 항목은 `끝 시각:타격음 설정`이다. 길이가 0 이하면 단타로 본다. */
function parseNote(line: string): ChartNote | null {
  const parts = line.split(",");
  const x = parseNumber(parts[0]);
  const timeMs = parseNumber(parts[2]);
  const type = parseNumber(parts[3]);
  if (!Number.isFinite(x) || !Number.isFinite(timeMs) || !Number.isFinite(type)) return null;

  const column = Math.floor((x * LANE_COUNT) / PLAYFIELD_WIDTH);
  const lane = Math.min(LANE_COUNT - 1, Math.max(0, column)) as Lane;
  const note: ChartNote = { time: timeMs / 1000, lane };
  if (type & HOLD_TYPE) {
    const endMs = parseNumber(parts[5]?.split(":")[0]);
    if (Number.isFinite(endMs) && endMs > timeMs) note.duration = (endMs - timeMs) / 1000;
  }
  return note;
}

function isPresent<T>(value: T | null): value is T {
  return value !== null;
}

/** 4K osu!mania 채보가 아니면 null */
export function parseOsu(text: string): OsuBeatmap | null {
  const sections = readSections(text);
  const general = readFields(sections.get("general"));
  const difficulty = readFields(sections.get("difficulty"));
  if (parseNumber(general.get("mode")) !== 3) return null;
  if (parseNumber(difficulty.get("circlesize")) !== LANE_COUNT) return null;

  const metadata = readFields(sections.get("metadata"));
  const previewMs = parseNumber(general.get("previewtime"));
  return {
    title: metadata.get("titleunicode") || metadata.get("title") || "제목 없음",
    artist: metadata.get("artistunicode") || metadata.get("artist") || "",
    version: metadata.get("version") || "이름 없음",
    audioFilename: unquote(general.get("audiofilename") ?? ""),
    background: parseBackground(sections.get("events")),
    previewSec: previewMs >= 0 && Number.isFinite(previewMs) ? previewMs / 1000 : null,
    notes: (sections.get("hitobjects") ?? []).map(parseNote).filter(isPresent),
    timingPoints: (sections.get("timingpoints") ?? []).map(parseTimingPoint).filter(isPresent),
  };
}
