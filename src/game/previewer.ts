import type { AudioPlayer } from "../audio/player";
import type { Chart, Song } from "../charts/types";
import { useGameStore } from "../store/gameStore";
import { resolvePreviewClip } from "./engine/preview";

/**
 * 곡 선택 화면의 미리듣기. 언제 틀지는 화면이 정하고, 여기서는 하나만 울리게 한다.
 * 플레이와 같은 AudioPlayer를 써서 버퍼 캐시와 받는 중인 음원을 함께 쓴다.
 */
export class Previewer {
  private readonly player: AudioPlayer;
  private isActive = false;
  /** 멈추거나 다른 곡으로 넘어가면 늦게 끝난 로드를 버린다. */
  private token = 0;

  constructor(player: AudioPlayer) {
    this.player = player;
  }

  async start(song: Song, chart: Chart) {
    this.stop();
    this.isActive = true;
    const { token } = this;
    try {
      const buffer = await this.player.load(song, chart);
      if (token !== this.token) return;
      const previewStartSec = chart.previewStartSec ?? song.previewStartSec;
      const clip = resolvePreviewClip({ ...song, previewStartSec }, buffer.duration);
      this.player.loop(buffer, clip, () => {
        if (token === this.token) useGameStore.setState({ previewSongId: song.id });
      });
    } catch (error) {
      if (token !== this.token) return;
      console.warn(error);
      this.stop();
    }
  }

  /** 틀지 않았을 때는 아무것도 하지 않는다. 플레이가 쓰기 시작한 플레이어를 멈추면 안 된다. */
  stop() {
    if (!this.isActive) return;
    this.isActive = false;
    this.token += 1;
    this.player.stop();
    useGameStore.setState({ previewSongId: null });
  }
}
