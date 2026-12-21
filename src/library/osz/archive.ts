import { unzip, type UnzipFileInfo } from "fflate";
import { LibraryError } from "../errors";

const MB = 1024 * 1024;
export const MAX_ARCHIVE_BYTES = 256 * MB;
const MAX_CHART_BYTES = 10 * MB;
const MAX_CHARTS_TOTAL_BYTES = 64 * MB;
export const MAX_AUDIO_BYTES = 64 * MB;
export const MAX_IMAGE_BYTES = 20 * MB;
const MAX_ASSETS_TOTAL_BYTES = 256 * MB;

const BROKEN_MESSAGE = "파일이 손상됐거나 .osz 형식이 아닙니다.";
const TOO_BIG_MESSAGE = "압축을 푼 크기가 너무 커서 등록할 수 없습니다.";

/** 이름과 풀린 크기. name은 ZIP에 적힌 그대로다. */
export type ArchiveEntry = { name: string; size: number };

/**
 * 고른 파일만 푼다. fflate는 적힌 크기만큼만 버퍼를 만들고 넘치면 버리므로, 적힌 크기만 막으면
 * 크기를 속인 ZIP도 메모리를 더 쓰지 못한다. 0으로 적은 파일은 버퍼가 제한 없이 늘어나므로 풀지 않는다.
 */
function extract(
  bytes: Uint8Array,
  maxTotalBytes: number,
  shouldExtract: (entry: ArchiveEntry) => boolean,
): Promise<Record<string, Uint8Array>> {
  return new Promise((resolve, reject) => {
    let total = 0;
    const filter = ({ name, size: storedSize, originalSize }: UnzipFileInfo) => {
      // 압축하지 않은 파일은 적힌 크기가 아니라 들어 있는 만큼 복사한다.
      const size = Math.max(storedSize, originalSize);
      if (originalSize === 0 || !shouldExtract({ name, size })) return false;
      total += size;
      if (total > maxTotalBytes) throw new LibraryError(TOO_BIG_MESSAGE);
      return true;
    };
    const fail = (error: unknown) =>
      reject(error instanceof LibraryError ? error : new LibraryError(BROKEN_MESSAGE, { cause: error }));
    try {
      unzip(bytes, { filter }, (error, files) => (error ? fail(error) : resolve(files)));
    } catch (error) {
      fail(error);
    }
  });
}

/** 모든 .osu와 나머지 파일의 목록. 나머지는 풀지 않는다. */
export async function readCharts(bytes: Uint8Array) {
  const entries: ArchiveEntry[] = [];
  const files = await extract(bytes, MAX_CHARTS_TOTAL_BYTES, (entry) => {
    entries.push(entry);
    return /\.osu$/i.test(entry.name) && entry.size <= MAX_CHART_BYTES;
  });
  const decoder = new TextDecoder();
  const charts = Object.entries(files).map(([name, data]) => ({ name, text: decoder.decode(data) }));
  return { entries, charts };
}

export function readAssets(bytes: Uint8Array, names: ReadonlySet<string>) {
  return extract(bytes, MAX_ASSETS_TOTAL_BYTES, ({ name }) => names.has(name));
}

/** UTF-8 표시 없이 저장한 이름은 한 바이트가 한 글자로 읽힌다. UTF-8로 읽을 수 있으면 되돌린다. */
function restoreUtf8(name: string) {
  const codes = Array.from(name, (char) => char.charCodeAt(0));
  if (codes.some((code) => code > 0xff)) return name;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(codes));
  } catch {
    return name;
  }
}

/** 구분자, 대소문자, 유니코드 정규형의 차이를 없앤다. */
function normalizePath(path: string) {
  const parts = path.replaceAll("\\", "/").split("/");
  return parts
    .filter((part) => part !== "" && part !== ".")
    .join("/")
    .normalize("NFC")
    .toLowerCase();
}

/** .osu에 적힌 이름으로 파일을 찾는다. .osu와 같은 폴더를 먼저 보고, 없으면 맨 위에서 찾는다. */
export function createFinder(entries: readonly ArchiveEntry[]) {
  const byPath = new Map<string, ArchiveEntry>();
  for (const entry of entries) {
    for (const name of [entry.name, restoreUtf8(entry.name)]) byPath.set(normalizePath(name), entry);
  }
  return (filename: string, chartName: string): ArchiveEntry | null => {
    const path = normalizePath(filename);
    if (!path) return null;
    const folder = normalizePath(restoreUtf8(chartName)).split("/").slice(0, -1);
    return byPath.get([...folder, path].join("/")) ?? byPath.get(path) ?? null;
  };
}
