/**
 * @fileoverview Type Tiles - Solo Game Scene
 * Core gameplay scene for single-player typing challenges
 * Process 1.7: Solo Gameplay Management
 */

import Phaser from "phaser";
import {
  TypeTilesScene,
  PHASER_CONFIG_CONSTANTS,
} from "./PhaserConfig";
import {
  FallingTile,
  FallingTileFactory,
} from "../entities/FallingTile";
import {
  LiveGameMetrics,
  FallingTileContent,
  DifficultyLevel,
  ContentCategory,
} from "../../types";
import { getEventBridge } from "../../contexts/ReactPhaserEventBridge";

interface SoloGameSceneData {
  difficulty: DifficultyLevel;
  gameContentList: FallingTileContent[];
  sessionDuration?: number; // milliseconds
}

/**
 * SoloGameScene - Main typing game scene
 * Handles falling tiles, input catching, WPM/accuracy calculations
 */
export class SoloGameScene extends TypeTilesScene {
  private tileFactory: FallingTileFactory | null = null;
  private currentMetrics: LiveGameMetrics = {
    wpm: 0,
    accuracy: 0,
    errorRate: 0,
    tilesTyped: 0,
    totalTiles: 0,
    sessionDuration: 0,
    currentScore: 0,
  };

  // Game state
  private gameStartTime: number = 0;
  private gameEndTime: number = 0;
  private isGameRunning: boolean = false;
  private isPaused: boolean = false;

  // Input tracking
  private inputBuffer: string[] = [];
  private inputHistory: Array<{ char: string; timestamp: number }> = [];
  private correctInputs: number = 0;
  private errorInputs: number = 0;
  private totalInputs: number = 0;

  // Tile management
  private activeTileCount: number = 0;
  private tileSpawnQueue: FallingTileContent[] = [];
  private spawnInterval: number = 1000; // ms between tile spawns
  private lastSpawnTime: number = 0;

  // UI elements
  private scoreText: Phaser.GameObjects.Text | null = null;
  private wpmText: Phaser.GameObjects.Text | null = null;
  private accuracyText: Phaser.GameObjects.Text | null = null;
  private timerText: Phaser.GameObjects.Text | null = null;
  private inputDisplayText: Phaser.GameObjects.Text | null = null;

  // Event bridge reference
  private eventBridge = getEventBridge();

  // Difficulty configuration
  private difficulty: DifficultyLevel = DifficultyLevel.NORMAL;

  // Content list
  private gameContent: FallingTileContent[] = [];

  constructor() {
    super({
      key: "SoloGameScene",
    });
  }

  /**
   * Initialize scene with game parameters
   */
  init(data: SoloGameSceneData): void {
    super.init(data);

    this.difficulty = data.difficulty || DifficultyLevel.NORMAL;
    this.gameContent = data.gameContentList || [];
    this.tileSpawnQueue = [...this.gameContent];

    // Initialize metrics
    this.currentMetrics = {
      wpm: 0,
      accuracy: 0,
      errorRate: 0,
      tilesTyped: 0,
      totalTiles: this.gameContent.length,
      sessionDuration: 0,
      currentScore: 0,
    };

    this.log("Scene initialized", {
      difficulty: this.difficulty,
      contentCount: this.gameContent.length,
    });
  }

  /**
   * Create scene content
   */
  create(data: SoloGameSceneData): void {
    super.create(data);

    // Initialize tile factory
    this.tileFactory = new FallingTileFactory(this);

    // Setup keyboard input
    this.setupKeyboardInput();

    // Create UI elements
    this.createUI();

    // Setup event listeners
    this.setupEventListeners();

    // Start game loop
    this.startGame();

    this.isInitialized = true;
  }

  /**
   * Setup keyboard input handling
   */
  private setupKeyboardInput(): void {
    if (!this.input.keyboard) return;

    // Listen to all key events
    this.input.keyboard.on("keydown", (event: KeyboardEvent) => {
      if (!this.isGameRunning || this.isPaused) return;

      const char = event.key.toLowerCase();

      // Record input
      this.recordInput(char);

      // Attempt to match with active tiles
      this.attemptTileCatch(char);

      event.preventDefault();
    });
  }

  /**
   * Create UI elements
   */
  private createUI(): void {
    const margin = 20;
    const fontSize = "24px";
    const fontStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: "Arial",
      fontSize,
      color: "#ffffff",
      align: "left",
    };

    // Score display (top left)
    this.scoreText = this.add
      .text(margin, margin, "Score: 0", fontStyle)
      .setDepth(100);

    // WPM display (top center)
    this.wpmText = this.add
      .text(this.scale.width / 2, margin, "WPM: 0", {
        ...fontStyle,
        align: "center",
      })
      .setOrigin(0.5, 0)
      .setDepth(100);

    // Accuracy display (top right)
    this.accuracyText = this.add
      .text(
        this.scale.width - margin,
        margin,
        "Accuracy: 0%",
        { ...fontStyle, align: "right" }
      )
      .setOrigin(1, 0)
      .setDepth(100);

    // Timer display (top far right)
    this.timerText = this.add
      .text(
        this.scale.width - margin,
        margin + 50,
        "Time: 00:00",
        { ...fontStyle, align: "right" }
      )
      .setOrigin(1, 0)
      .setDepth(100);

    // Input buffer display (bottom)
    this.inputDisplayText = this.add
      .text(margin, this.scale.height - margin - 40, "Input: ", fontStyle)
      .setDepth(100);
  }

  /**
   * Setup event listeners from React-Phaser bridge
   */
  private setupEventListeners(): void {
    if (!this.eventBridge) return;

    // Listen for pause events
    this.eventBridge.subscribe("GAME_PAUSED", (payload) => {
      this.pauseGame();
      this.log("Game paused from React");
    });

    // Listen for resume events
    this.eventBridge.subscribe("GAME_RESUMED", (payload) => {
      this.resumeGame();
      this.log("Game resumed from React");
    });

    // Listen for theme changes
    this.eventBridge.subscribe("THEME_CHANGED", (payload) => {
      const theme = payload.data.theme;
      this.updateTheme(theme as string);
    });
  }

  /**
   * Start game
   */
  private startGame(): void {
    this.gameStartTime = this.time.now;
    this.isGameRunning = true;
    this.isPaused = false;
    this.inputBuffer = [];
    this.inputHistory = [];
    this.correctInputs = 0;
    this.errorInputs = 0;
    this.totalInputs = 0;

    // Emit game started event
    if (this.eventBridge) {
      this.eventBridge.emitFromPhaser(
        "GAME_STARTED",
        {
          difficulty: this.difficulty,
          contentCount: this.gameContent.length,
        },
        "HIGH"
      );
    }

    this.log("Game started");
  }

  /**
   * Pause game
   */
  public pauseGame(): void {
    if (!this.isGameRunning) return;

    this.isPaused = true;
    this.scene.pause();

    if (this.eventBridge) {
      this.eventBridge.emitFromPhaser(
        "GAME_PAUSED",
        { reason: "USER_PAUSE" },
        "HIGH"
      );
    }

    this.log("Game paused");
  }

  /**
   * Resume game
   */
  public resumeGame(): void {
    if (!this.isGameRunning || !this.isPaused) return;

    this.isPaused = false;
    this.scene.resume();

    if (this.eventBridge) {
      this.eventBridge.emitFromPhaser(
        "GAME_RESUMED",
        {},
        "HIGH"
      );
    }

    this.log("Game resumed");
  }

  /**
   * End game
   */
  private endGame(): void {
    this.isGameRunning = false;
    this.gameEndTime = this.time.now;

    // Calculate final metrics
    this.calculateMetrics();

    // Emit game ended event
    if (this.eventBridge) {
      this.eventBridge.broadcastMetrics(this.currentMetrics);
      this.eventBridge.emitFromPhaser(
        "GAME_ENDED",
        {
          metrics: this.currentMetrics,
          duration: this.gameEndTime - this.gameStartTime,
        },
        "HIGH"
      );
    }

    this.log("Game ended", this.currentMetrics);

    // Cleanup
    this.time.delayedCall(2000, () => {
      this.scene.start("MenuScene");
    });
  }

  /**
   * Record input keystroke
   */
  private recordInput(char: string): void {
    this.inputBuffer.push(char);
    this.inputHistory.push({ char, timestamp: this.time.now });
    this.totalInputs++;

    // Keep buffer size limited
    if (this.inputBuffer.length > 50) {
      this.inputBuffer.shift();
    }

    // Update input display
    this.updateInputDisplay();
  }

  /**
   * Attempt to catch tile with input
   */
  private attemptTileCatch(char: string): void {
    if (!this.tileFactory) return;

    const activeTiles = this.tileFactory.getActiveTiles();

    // Try to match input with first letter of tiles
    for (const tile of activeTiles) {
      if (!tile.isCapture && !tile.isMissed) {
        const tileFirstChar = tile.targetDisplayText[0].toLowerCase();

        if (char === tileFirstChar) {
          tile.markAsCaught(tile.content.scoreValue);
          this.correctInputs++;
          this.currentMetrics.currentScore += tile.content.scoreValue;
          this.currentMetrics.tilesTyped++;
          this.tileFactory.removeTile(tile.content.id);

          // Emit tile caught event
          if (this.eventBridge) {
            this.eventBridge.emitFromPhaser(
              "TILE_CAUGHT",
              {
                tileId: tile.content.id,
                text: tile.targetDisplayText,
                score: tile.content.scoreValue,
              },
              "NORMAL"
            );
          }

          // Clear input buffer on successful catch
          this.inputBuffer = [];
          this.updateInputDisplay();
          return;
        }
      }
    }

    // If no match, count as error
    this.errorInputs++;
    this.recordMetricsUpdate();
  }

  /**
   * Spawn tiles from queue at intervals
   */
  private spawnTiles(): void {
    if (!this.tileFactory || !this.isGameRunning || this.isPaused) return;

    const now = this.time.now;

    if (
      now - this.lastSpawnTime > this.spawnInterval &&
      this.tileSpawnQueue.length > 0
    ) {
      const content = this.tileSpawnQueue.shift();
      if (content) {
        const x = Phaser.Math.Between(
          200,
          this.scale.width - 200
        );
        const tile = this.tileFactory.createTile(
          x,
          PHASER_CONFIG_CONSTANTS.TILE_SPAWN_Y,
          content
        );

        this.activeTileCount++;

        if (this.eventBridge) {
          this.eventBridge.emitFromPhaser(
            "TILE_SPAWNED",
            {
              tileId: content.id,
              text: content.displayString,
              difficulty: content.difficulty,
            },
            "LOW"
          );
        }
      }

      this.lastSpawnTime = now;
    }

    // Check if game should end
    if (
      this.tileSpawnQueue.length === 0 &&
      this.tileFactory.getActiveTileCount() === 0
    ) {
      this.endGame();
    }
  }

  /**
   * Calculate WPM and accuracy metrics
   */
  private calculateMetrics(): void {
    const durationSeconds =
      (this.gameEndTime - this.gameStartTime) / 1000;
    const durationMinutes = Math.max(durationSeconds / 60, 1);

    // WPM calculation: (total characters typed / 5) / minutes
    const totalCharactersTyped = this.inputHistory.length;
    const wpm = Math.round(totalCharactersTyped / 5 / durationMinutes);

    // Accuracy calculation
    const totalKeyPresses = this.correctInputs + this.errorInputs;
    const accuracy =
      totalKeyPresses > 0 ? (this.correctInputs / totalKeyPresses) * 100 : 0;

    // Error rate calculation (mandatory for Objective 4)
    const errorRate = totalKeyPresses > 0
      ? Math.round((this.errorInputs / totalKeyPresses) * 100)
      : 0;

    this.currentMetrics = {
      wpm: Math.max(0, wpm),
      accuracy: Math.round(accuracy),
      errorRate,
      tilesTyped: this.currentMetrics.tilesTyped,
      totalTiles: this.gameContent.length,
      sessionDuration: this.gameEndTime - this.gameStartTime,
      currentScore: this.currentMetrics.currentScore,
    };

    // Broadcast error rate specifically
    if (this.eventBridge) {
      this.eventBridge.broadcastErrorRateUpdate(
        errorRate,
        this.errorInputs,
        this.correctInputs
      );
    }
  }

  /**
   * Record metrics update for live broadcasting
   */
  private recordMetricsUpdate(): void {
    const durationSeconds =
      (this.time.now - this.gameStartTime) / 1000;
    const durationMinutes = Math.max(durationSeconds / 60, 1);

    const totalCharactersTyped = this.inputHistory.length;
    const wpm = Math.round(totalCharactersTyped / 5 / durationMinutes);

    const totalKeyPresses = this.correctInputs + this.errorInputs;
    const accuracy =
      totalKeyPresses > 0 ? (this.correctInputs / totalKeyPresses) * 100 : 0;

    const errorRate = totalKeyPresses > 0
      ? Math.round((this.errorInputs / totalKeyPresses) * 100)
      : 0;

    this.currentMetrics = {
      wpm: Math.max(0, wpm),
      accuracy: Math.round(accuracy),
      errorRate,
      tilesTyped: this.currentMetrics.tilesTyped,
      totalTiles: this.gameContent.length,
      sessionDuration: this.time.now - this.gameStartTime,
      currentScore: this.currentMetrics.currentScore,
    };

    // Broadcast to React
    if (this.eventBridge) {
      this.eventBridge.broadcastMetrics(this.currentMetrics);
    }
  }

  /**
   * Update input display
   */
  private updateInputDisplay(): void {
    if (this.inputDisplayText) {
      this.inputDisplayText.setText("Input: " + this.inputBuffer.join(""));
    }
  }

  /**
   * Update theme
   */
  private updateTheme(theme: string): void {
    const bgColor = theme === "DARK" ? "#000000" : "#ffffff";
    const textColor = theme === "DARK" ? "#ffffff" : "#000000";

    this.cameras.main.setBackgroundColor(bgColor);

    // Update all text colors
    [this.scoreText, this.wpmText, this.accuracyText, this.timerText, this.inputDisplayText].forEach(
      (text) => {
        if (text) {
          text.setColor(textColor);
        }
      }
    );

    this.log(`Theme changed to ${theme}`);
  }

  /**
   * Update game loop
   */
  update(time: number, delta: number): void {
    if (!this.isGameRunning || this.isPaused) return;

    // Spawn new tiles
    this.spawnTiles();

    // Update metrics display
    if (this.scoreText) {
      this.scoreText.setText("Score: " + this.currentMetrics.currentScore);
    }

    if (this.wpmText) {
      this.wpmText.setText("WPM: " + Math.round(this.currentMetrics.wpm));
    }

    if (this.accuracyText) {
      this.accuracyText.setText("Accuracy: " + Math.round(this.currentMetrics.accuracy) + "%");
    }

    // Update timer
    if (this.timerText) {
      const elapsed = Math.floor(
        (this.time.now - this.gameStartTime) / 1000
      );
      const minutes = Math.floor(elapsed / 60);
      const seconds = elapsed % 60;
      this.timerText.setText(
        `Time: ${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      );
    }

    // Update metrics periodically
    if (time % 500 === 0) {
      this.recordMetricsUpdate();
    }
  }

  /**
   * Shutdown cleanup
   */
  shutdown(): void {
    if (this.tileFactory) {
      this.tileFactory.clearAllTiles();
    }

    this.inputBuffer = [];
    this.inputHistory = [];

    super.shutdown();
  }
}
