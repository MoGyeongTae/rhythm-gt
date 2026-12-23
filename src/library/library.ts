import type { Song } from "../charts/types";
import { SONGS } from "../charts/catalog";
import { controller } from "../game/controller";
import { useFavoriteStore } from "../store/favoriteStore";
import { getNeighbor, getSelection, getVisibleSongs, useGameStore } from "../store/gameStore";
import { useImportStore } from "../store/importStore";
import { useLibraryStore } from "../store/libraryStore";
import { useRecordStore } from "../store/recordStore";
import { LibraryError, SongMissingError } from "./errors";
import { requestPersistence } from "./persistence";
import {
  assertWritable,
  deleteSong,
  readAudio,
  readBody,
  readJacket,
  readSongs,
  saveSong,
  type StoredSong,
} from "./songDb";

const UNKNOWN_MESSAGE = "곡을 등록하지 못했습니다. 다시 시도하세요.";

/** 노트와 음원은 플레이나 미리듣기를 시작할 때, 재킷은 보일 때 읽는다. */
function toSong(stored: StoredSong): Song {
  const { id: songId } = stored;
  const loadAudio = (audioId: string) => ({
    type: "blob" as const,
    id: audioId,
    load: () => dropIfMissing(songId, readAudio(songId, audioId)),
  });
  return {
    id: songId,
    title: stored.title,
    artist: stored.artist,
    bpm: stored.bpm,
    durationSec: stored.durationSec,
    previewStartSec: stored.previewStartSec,
    audio: loadAudio(stored.audioId),
    jacket: stored.hasJacket
      ? { type: "blob", load: () => readJacket(songId) }
      : { type: "preset", preset: "rings" },
    imported: { sizeBytes: stored.sizeBytes },
    charts: stored.charts.map(({ audioId, ...chart }) => ({
      ...chart,
      ...(audioId && { audio: loadAudio(audioId) }),
      loadBody: () => dropIfMissing(songId, readBody(songId, chart.id)),
    })),
  };
}

/** 다른 탭에서 지운 곡이면 이 탭의 목록에서도 뺀다. */
async function dropIfMissing<T>(songId: string, item: Promise<T>): Promise<T> {
  try {
    return await item;
  } catch (error) {
    if (error instanceof SongMissingError && removeFromApp(songId)) {
      useImportStore.setState({
        message: { isError: true, text: "저장소에 없는 곡이라 목록에서 뺐습니다. 다른 탭에서 삭제했을 수 있습니다." },
      });
    }
    throw error;
  }
}

/** 목록과 기록, 즐겨찾기, 음원 캐시에서 뺀다. 고른 곡이면 지금 탭의 이웃한 곡으로 옮긴다. */
function removeFromApp(songId: string) {
  const { songs } = useLibraryStore.getState();
  if (!songs.some(({ id }) => id === songId)) return false;
  if (getSelection().song?.id === songId) {
    const next = getNeighbor(getVisibleSongs(), songId) ?? getNeighbor(songs, songId);
    useGameStore.setState({ songId: next?.id ?? null, chartId: next?.charts.at(0)?.id ?? null, error: null });
  }
  useLibraryStore.setState({ songs: songs.filter(({ id }) => id !== songId) });
  useRecordStore.getState().removeSong(songId);
  useFavoriteStore.getState().removeSong(songId);
  controller.forgetSong(songId);
  return true;
}

let loading: Promise<void> | null = null;

/** 저장한 곡을 내장 곡 뒤에 붙인다. 여러 번 불러도 한 번만 읽는다. */
export function loadStoredSongs() {
  loading ??= readSongs().then(
    (stored) => {
      if (stored.length > 0) useLibraryStore.setState({ songs: [...SONGS, ...stored.map(toSong)] });
    },
    (error: LibraryError) => {
      // 등록할 때 다시 읽는다.
      loading = null;
      useImportStore.setState({ message: { isError: true, text: error.message } });
    },
  );
  return loading;
}

/** 새 곡이 보이도록 전체 탭에서 고른다. 플레이하거나 시작을 기다리는 중이면 건드리지 않는다. 옮겼으면 true. */
function selectIfIdle(songId: string) {
  const { screen, isLoading, setSongFilter, selectSong } = useGameStore.getState();
  if (screen !== "select" || isLoading) return false;
  setSongFilter("all");
  selectSong(songId);
  return true;
}

/** 하나를 등록하고 알릴 것이 있으면 돌려준다. */
async function importFile(file: File, onStep: (step: string) => void): Promise<string | null> {
  if (!/\.osz$/i.test(file.name)) throw new LibraryError(".osz 파일만 등록할 수 있습니다.");
  await assertWritable();
  await loadStoredSongs();
  const { importOsz } = await import("./osz/importOsz").catch((error: unknown) => {
    throw new LibraryError("등록 기능을 불러오지 못했습니다. 새로고침한 뒤 다시 시도하세요.", { cause: error });
  });
  const { record, skipped } = await importOsz(file, onStep);
  onStep("저장하는 중");
  await saveSong(record);
  // 권한을 묻는 브라우저가 있으므로 답을 기다리지 않는다.
  void requestPersistence();
  const { song } = record;
  useLibraryStore.setState(({ songs }) => ({ songs: [...songs, toSong(song)] }));

  const notes: string[] = [];
  if (!selectIfIdle(song.id)) notes.push(`${song.title}: 곡을 추가했습니다.`);
  if (skipped.length > 0) {
    notes.push(`${song.title}: 난이도 ${skipped.length}개는 등록하지 못했습니다(${skipped.join(", ")}).`);
  }
  return notes.join(" ") || null;
}

/** 고른 파일을 차례로 등록한다. 하나가 실패해도 나머지는 이어 간다. 등록하는 중이면 아무것도 하지 않는다. */
export async function importFiles(files: readonly File[]) {
  if (files.length === 0 || useImportStore.getState().progress !== null) return;
  useImportStore.setState({ progress: "준비하는 중", message: null });

  const messages: string[] = [];
  let hasError = false;
  for (const [index, file] of files.entries()) {
    const order = files.length > 1 ? `${index + 1}/${files.length} · ` : "";
    try {
      const note = await importFile(file, (step) => useImportStore.setState({ progress: order + step }));
      if (note) messages.push(note);
    } catch (error) {
      hasError = true;
      if (!(error instanceof LibraryError)) console.error(error);
      const text = error instanceof LibraryError ? error.message : UNKNOWN_MESSAGE;
      messages.push(files.length > 1 ? `${file.name}: ${text}` : text);
    }
  }
  useImportStore.setState({
    progress: null,
    message: messages.length > 0 ? { isError: hasError, text: messages.join("\n") } : null,
  });
}

/** 저장소에서 지운 뒤에 목록에서 뺀다. 지우지 못하면 LibraryError를 던지고 아무것도 바꾸지 않는다. */
export async function deleteImportedSong(songId: string) {
  await deleteSong(songId);
  removeFromApp(songId);
}
