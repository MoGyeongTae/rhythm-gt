import type { ChartBody } from "../charts/types";
import { LibraryError, SongMissingError } from "./errors";

const DB_NAME = "rhythm-gt";
const DB_VERSION = 1;

/** 목록을 그리는 데 필요한 값만 둔다. 시작할 때 이것만 읽는다. */
export type StoredSong = {
  id: string;
  addedAt: number;
  sizeBytes: number;
  title: string;
  artist: string;
  bpm: number;
  durationSec: number;
  previewStartSec: number;
  audioId: string;
  hasJacket: boolean;
  charts: Array<{
    id: string;
    name: string;
    level: number;
    version: number;
    noteCount: number;
    /** 곡과 다른 음원을 쓰는 채보에만 있다. */
    audioId?: string;
    durationSec?: number;
    previewStartSec?: number;
  }>;
};

export type SongRecord = {
  song: StoredSong;
  bodies: Array<{ id: string; body: ChartBody }>;
  audios: Array<{ id: string; blob: Blob }>;
  jacket: Blob | null;
};

/** songs의 키는 곡 id, 나머지는 [곡 id, 항목 id]다. */
const STORES = ["songs", "charts", "audio", "jackets"] as const;
type StoreName = (typeof STORES)[number];

const JACKET_ID = "cover";

/** 연결은 하나만 두고, 끊기면 다음에 쓸 때 다시 연다. */
let connection: Promise<IDBDatabase> | null = null;

function openDb() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    let isBlocked = false;
    request.onupgradeneeded = () => {
      request.result.createObjectStore("songs", { keyPath: "id" });
      for (const name of STORES.slice(1)) request.result.createObjectStore(name);
    };
    // 옛 버전을 연 다른 탭이 닫히지 않으면 끝없이 기다리게 되므로 알리고 포기한다.
    request.onblocked = () => {
      isBlocked = true;
      reject(new LibraryError("다른 탭에서 저장소를 쓰고 있습니다. 다른 탭을 닫고 새로고침하세요."));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      if (isBlocked) {
        db.close();
        return;
      }
      // 다른 탭이 저장소를 새 버전으로 올리거나 지우려 하면 비켜 준다.
      db.onversionchange = () => {
        db.close();
        connection = null;
      };
      db.onclose = () => {
        connection = null;
      };
      resolve(db);
    };
  }).catch((error: unknown) => {
    connection = null;
    if (error instanceof LibraryError) throw error;
    throw new LibraryError("이 브라우저에서는 곡을 저장할 수 없습니다. 내장 곡만 플레이할 수 있습니다.", {
      cause: error,
    });
  });
  return connection;
}

function toLibraryError(error: unknown, message: string) {
  if (error instanceof LibraryError) return error;
  const isFull = error instanceof Error && error.name === "QuotaExceededError";
  return new LibraryError(
    isFull ? "저장 공간이 부족합니다. 등록한 곡을 삭제하거나 디스크 공간을 비운 뒤 다시 시도하세요." : message,
    { cause: error },
  );
}

/** work의 요청을 한 트랜잭션으로 묶는다. 하나라도 실패하면 모두 되돌리고, 끝까지 저장된 뒤에 돌아온다. */
async function transact<T>(
  stores: readonly StoreName[],
  mode: IDBTransactionMode,
  failMessage: string,
  work: (transaction: IDBTransaction) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(stores, mode);
      let request: IDBRequest<T> | void;
      transaction.oncomplete = () => resolve(request ? request.result : undefined);
      transaction.onabort = () => reject(transaction.error);
      try {
        request = work(transaction);
      } catch (error) {
        reject(error);
        transaction.abort();
      }
    });
  } catch (error) {
    throw toLibraryError(error, failMessage);
  }
}

const READ_MESSAGE = "저장된 곡을 불러오지 못했습니다. 새로고침한 뒤 다시 시도하세요.";

/** 저장할 수 있는지 미리 확인한다. */
export async function assertWritable() {
  await openDb();
}

/** 등록한 순서대로 돌려준다. 노트와 음원, 재킷은 읽지 않는다. */
export async function readSongs(): Promise<StoredSong[]> {
  const songs = await transact<StoredSong[]>(["songs"], "readonly", READ_MESSAGE, (transaction) =>
    transaction.objectStore("songs").getAll(),
  );
  return (songs ?? []).sort((a, b) => a.addedAt - b.addedAt);
}

async function readItem<T>(store: StoreName, songId: string, itemId: string): Promise<T> {
  const item = await transact<T | undefined>([store], "readonly", READ_MESSAGE, (transaction) =>
    transaction.objectStore(store).get([songId, itemId]),
  );
  if (item === undefined) throw new SongMissingError();
  return item;
}

export const readBody = (songId: string, chartId: string) => readItem<ChartBody>("charts", songId, chartId);
export const readAudio = (songId: string, audioId: string) => readItem<Blob>("audio", songId, audioId);
export const readJacket = (songId: string) => readItem<Blob>("jackets", songId, JACKET_ID);

export async function saveSong({ song, bodies, audios, jacket }: SongRecord) {
  await transact(STORES, "readwrite", "곡을 저장하지 못했습니다. 다시 시도하세요.", (transaction) => {
    transaction.objectStore("songs").add(song);
    for (const { id, body } of bodies) transaction.objectStore("charts").add(body, [song.id, id]);
    for (const { id, blob } of audios) transaction.objectStore("audio").add(blob, [song.id, id]);
    if (jacket) transaction.objectStore("jackets").add(jacket, [song.id, JACKET_ID]);
  });
}

export async function deleteSong(songId: string) {
  await transact(STORES, "readwrite", "곡을 삭제하지 못했습니다. 다시 시도하세요.", (transaction) => {
    transaction.objectStore("songs").delete(songId);
    // 배열은 문자열보다 뒤에 정렬되므로 [songId, []]까지가 이 곡의 모든 항목이다.
    const items = IDBKeyRange.bound([songId], [songId, []]);
    for (const name of STORES.slice(1)) transaction.objectStore(name).delete(items);
  });
}
