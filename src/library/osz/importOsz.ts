import type { ChartBody } from "../../charts/types";
import { validateChart } from "../../charts/validate";
import { LibraryError } from "../errors";
import type { SongRecord, StoredSong } from "../songDb";
import {
  createFinder,
  MAX_ARCHIVE_BYTES,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  readAssets,
  readCharts,
  type ArchiveEntry,
} from "./archive";
import { cleanNotes, estimateLevel, mainBpm } from "./convert";
import { measureAudio } from "./measureAudio";
import { parseOsu, type OsuBeatmap } from "./parseOsu";

const NO_CHART_MESSAGE = "4K(osu!mania) 채보가 포함된 .osz 파일만 등록할 수 있습니다.";

const IMAGE_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
};

/** 미리듣기 지점이 없으면 osu와 같은 곳에서 시작한다. */
const DEFAULT_PREVIEW_RATIO = 0.4;

export type ImportedSong = {
  record: SongRecord;
  /** 등록하지 못한 4K 난이도의 이름 */
  skipped: string[];
};

type Candidate = OsuBeatmap & { fileName: string; audio: ArchiveEntry };

/** 풀린 파일이 다른 버퍼의 일부일 수 있어 그 부분만 복사한다. */
function toBlob(data: Uint8Array, type = "") {
  return new Blob([data.slice()], { type });
}

function getImageType(name: string) {
  return IMAGE_TYPES[name.slice(name.lastIndexOf(".") + 1).toLowerCase()];
}

/** randomUUID는 https와 localhost에서만 쓸 수 있다. */
function createSongId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `osz-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

async function canDecodeImage(blob: Blob) {
  try {
    (await createImageBitmap(blob)).close();
    return true;
  } catch {
    return false;
  }
}

async function readFile(file: File) {
  if (file.size > MAX_ARCHIVE_BYTES) {
    throw new LibraryError("파일이 너무 큽니다. 256MB까지 등록할 수 있습니다.");
  }
  try {
    return new Uint8Array(await file.arrayBuffer());
  } catch (error) {
    throw new LibraryError("파일을 읽지 못했습니다. 다시 선택하세요.", { cause: error });
  }
}

/** 가장 많은 난이도가 쓰는 음원이 곡의 음원이다. 수가 같으면 먼저 나온 것을 쓴다. */
function findMainAudio(candidates: readonly Candidate[]) {
  const counts = new Map<string, number>();
  for (const { audio } of candidates) counts.set(audio.name, (counts.get(audio.name) ?? 0) + 1);
  return [...counts].reduce((best, item) => (item[1] > best[1] ? item : best))[0];
}

function resolvePreview({ previewSec }: OsuBeatmap, durationSec: number) {
  return previewSec !== null && previewSec < durationSec ? previewSec : durationSec * DEFAULT_PREVIEW_RATIO;
}

/** .osz를 저장할 수 있는 형태로 바꾼다. 등록할 수 없으면 LibraryError를 던진다. */
export async function importOsz(
  file: File,
  onStep: (step: string) => void,
): Promise<ImportedSong> {
  onStep("압축을 푸는 중");
  const bytes = await readFile(file);
  const { entries, charts } = await readCharts(bytes);
  const find = createFinder(entries);

  const skipped: string[] = [];
  /** 난이도를 뺀 이유. 남은 난이도가 없으면 첫 이유를 알린다. */
  const reasons: string[] = [];
  const skip = ({ version }: OsuBeatmap, reason: string) => {
    skipped.push(version);
    reasons.push(reason);
  };

  const candidates: Candidate[] = [];
  let mapCount = 0;
  for (const { name, text } of charts) {
    const beatmap = parseOsu(text);
    if (!beatmap) continue;
    mapCount += 1;
    const audio = find(beatmap.audioFilename, name);
    if (!audio) skip(beatmap, "파일 안에 음원이 없습니다.");
    else if (audio.size > MAX_AUDIO_BYTES) skip(beatmap, "음원이 너무 큽니다. 64MB까지 등록할 수 있습니다.");
    else candidates.push({ ...beatmap, fileName: name, audio });
  }
  if (mapCount === 0) throw new LibraryError(NO_CHART_MESSAGE);
  const assertAny = (items: readonly unknown[]) => {
    if (items.length === 0) throw new LibraryError(reasons[0]);
  };
  assertAny(candidates);

  /** 난이도마다 배경이 다르면 앞의 것부터 쓸 수 있는 것을 고른다. */
  const images = new Map<string, ArchiveEntry>();
  for (const { background, fileName } of candidates) {
    const image = background && find(background, fileName);
    if (image && image.size <= MAX_IMAGE_BYTES && getImageType(image.name)) images.set(image.name, image);
  }
  const imageName = [...images.keys()].at(0);
  const names = new Set(candidates.map(({ audio }) => audio.name));
  if (imageName) names.add(imageName);
  const assets = await readAssets(bytes, names);

  onStep("음원을 확인하는 중");
  const audioBlobs = new Map<string, Blob>();
  const durations = new Map<string, number>();
  for (const { audio } of candidates) {
    if (audioBlobs.has(audio.name)) continue;
    const blob = toBlob(assets[audio.name]);
    audioBlobs.set(audio.name, blob);
    // 한꺼번에 디코딩하면 메모리를 많이 쓰므로 하나씩 한다.
    const result = await measureAudio(blob);
    if (typeof result === "number") durations.set(audio.name, result);
    else {
      for (const item of candidates) if (item.audio.name === audio.name) skip(item, result.reason);
    }
  }

  const playable: Array<Candidate & { body: ChartBody; durationSec: number; level: number }> = [];
  for (const candidate of candidates) {
    const durationSec = durations.get(candidate.audio.name);
    if (durationSec === undefined) continue;
    const notes = cleanNotes(candidate.notes, durationSec);
    const body: ChartBody = { notes, timingPoints: candidate.timingPoints };
    if (validateChart(body, durationSec).length > 0) skip(candidate, "플레이할 수 있는 노트가 없습니다.");
    else playable.push({ ...candidate, body, durationSec, level: estimateLevel(notes) });
  }
  assertAny(playable);
  playable.sort((a, b) => a.level - b.level || a.body.notes.length - b.body.notes.length);

  const mainAudio = findMainAudio(playable);
  const mainCharts = playable.filter(({ audio }) => audio.name === mainAudio);
  const [main] = mainCharts;
  const jacket = imageName ? toBlob(assets[imageName], getImageType(imageName)) : null;
  const usableJacket = jacket && (await canDecodeImage(jacket)) ? jacket : null;

  const audioIds = new Map<string, string>();
  for (const { audio } of [main, ...playable]) {
    if (!audioIds.has(audio.name)) audioIds.set(audio.name, `a${audioIds.size + 1}`);
  }
  const audios = [...audioIds].map(([name, id]) => ({ id, blob: audioBlobs.get(name)! }));
  // 난이도 이름은 겹칠 수 있으므로 순서로 id를 정한다. 곡을 다시 등록하면 곡의 id가 달라진다.
  const bodies = playable.map(({ body }, index) => ({ id: `c${index + 1}`, body }));
  const sizeBytes =
    audios.reduce((sum, { blob }) => sum + blob.size, usableJacket?.size ?? 0) +
    new Blob(bodies.map(({ body }) => JSON.stringify(body))).size;

  const song: StoredSong = {
    id: createSongId(),
    addedAt: Date.now(),
    sizeBytes,
    title: main.title,
    artist: main.artist,
    bpm: mainBpm(
      mainCharts.map(({ timingPoints }) => timingPoints),
      main.durationSec,
    ),
    durationSec: main.durationSec,
    previewStartSec: resolvePreview(main, main.durationSec),
    audioId: audioIds.get(mainAudio)!,
    hasJacket: usableJacket !== null,
    charts: playable.map((item, index) => ({
      id: bodies[index].id,
      name: item.version,
      level: item.level,
      version: 1,
      noteCount: item.body.notes.length,
      ...(item.audio.name !== mainAudio && {
        audioId: audioIds.get(item.audio.name)!,
        durationSec: item.durationSec,
        previewStartSec: resolvePreview(item, item.durationSec),
      }),
    })),
  };
  return { skipped, record: { song, bodies, audios, jacket: usableJacket } };
}
