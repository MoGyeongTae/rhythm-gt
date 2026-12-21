import { useEffect } from "react";
import { controller } from "./game/controller";
import { loadStoredSongs } from "./library/library";
import { FileDrop } from "./screens/FileDrop";
import { PlayScreen } from "./screens/play/loadPlayScreen";
import { ResultScreen } from "./screens/result/ResultScreen";
import { SelectScreen } from "./screens/select/SelectScreen";
import { useGameStore } from "./store/gameStore";

function Screen() {
  const screen = useGameStore((state) => state.screen);
  const round = useGameStore((state) => state.round);

  if (screen === "play" && round && PlayScreen) return <PlayScreen round={round} />;
  if (screen === "result" && round) return <ResultScreen round={round} />;
  return <SelectScreen />;
}

export default function App() {
  useEffect(() => {
    void loadStoredSongs();
    return () => controller.dispose();
  }, []);

  return (
    <>
      <Screen />
      <FileDrop />
    </>
  );
}
