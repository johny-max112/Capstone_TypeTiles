import { useEffect, useRef } from "react";
import Phaser from "phaser";

import { phaserConfig } from "../../phaser/config/PhaserConfig";

export default function GamePage() {
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (!gameRef.current) {
      gameRef.current =
        new Phaser.Game(phaserConfig);
    }

    return () => {
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, []);

  return (
    <div
      id="game-container"
      style={{
        width: "100%",
        height: "100vh",
      }}
    />
  );
}