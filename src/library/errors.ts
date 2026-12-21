/** message를 그대로 화면에 보여 주는 오류 */
export class LibraryError extends Error {}

/** 목록에는 있지만 저장소에는 없는 곡. 다른 탭에서 지웠거나 브라우저가 비웠다. */
export class SongMissingError extends LibraryError {
  constructor() {
    super("저장된 곡을 찾을 수 없습니다.");
  }
}
