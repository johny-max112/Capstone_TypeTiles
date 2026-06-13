/**
 * @fileoverview Type Tiles - Phaser Game Configuration
 * Production-grade Phaser.js v3.60+ configuration for offline standalone operation
 */

import Phaser from "phaser";
import { PhaserGameConfig } from "../types";

/**
 * Factory function to create Phaser game configuration
 * Supports both solo gameplay and local LAN multiplayer
 */
export function createPhaserConfig(
  parent: string | HTMLElement,
  width: number = 1920,
  height: number = 1080
): Phaser.Types.Core.GameConfig {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#000000",
    width,
    height,
    pixelRatio: window.devicePixelRatio || 1,
    render: {
      pixelArt: false,
      antialias: true,
      smoothStep: true,
      clearBeforeRender: true,
      premultipliedAlpha: true,
    },
    scale: {
      mode: Phaser.Scale.ScaleModes.RESIZE,
      autoCenter: Phaser.Scale.Center.CENTER_BOTH,
      orientation: Phaser.Scale.Orientation.PORTRAIT,
      expandParent: true,
      fullscreenTarget: "game-container",
    },
    physics: {
      default: "arcade",
      arcade: {
        gravity: { y: 600 },
        debug: false,
        enableBody: true,
      },
    },
    fps: {
      target: 60,
      forceSetTimeOut: false,
    },
    input: {
      keyboard: {
        target: window,
      },
      mouse: {
        target: window,
      },
    },
    dom: {
      createContainer: true,
    },
  };

  return config;
}

/**
 * Phaser Game Initialization Factory
 * Handles game instance creation with scene registration
 */
export class PhaserGameFactory {
  private static gameInstance: Phaser.Game | null = null;

  /**
   * Create and initialize Phaser game instance
   */
  public static createGame(
    parent: string | HTMLElement,
    scenes: Phaser.Scene[],
    config: Partial<Phaser.Types.Core.GameConfig> = {}
  ): Phaser.Game {
    if (PhaserGameFactory.gameInstance) {
      console.warn("Game instance already exists, destroying old instance");
      PhaserGameFactory.gameInstance.destroy(true);
    }

    const baseConfig = createPhaserConfig(parent);
    const mergedConfig: Phaser.Types.Core.GameConfig = {
      ...baseConfig,
      ...config,
      scene: scenes,
    };

    PhaserGameFactory.gameInstance = new Phaser.Game(mergedConfig);
    return PhaserGameFactory.gameInstance;
  }

  /**
   * Get current game instance
   */
  public static getInstance(): Phaser.Game | null {
    return PhaserGameFactory.gameInstance;
  }

  /**
   * Destroy game instance (cleanup)
   */
  public static destroyGame(): void {
    if (PhaserGameFactory.gameInstance) {
      PhaserGameFactory.gameInstance.destroy(true);
      PhaserGameFactory.gameInstance = null;
    }
  }

  /**
   * Pause all active scenes
   */
  public static pauseAllScenes(): void {
    if (!PhaserGameFactory.gameInstance) return;

    PhaserGameFactory.gameInstance.scene.scenes.forEach((scene) => {
      if (scene.isActive()) {
        scene.pause();
      }
    });
  }

  /**
   * Resume all paused scenes
   */
  public static resumeAllScenes(): void {
    if (!PhaserGameFactory.gameInstance) return;

    PhaserGameFactory.gameInstance.scene.scenes.forEach((scene) => {
      if (scene.isPaused()) {
        scene.resume();
      }
    });
  }
}

/**
 * Phaser Scene Base Class
 * Provides common initialization and event handling for all scenes
 */
export abstract class TypeTilesScene extends Phaser.Scene {
  protected isInitialized: boolean = false;
  protected isSoundEnabled: boolean = true;

  constructor(config: string | Phaser.Types.Scenes.SettingsConfig) {
    super(config);
  }

  /**
   * Initialize scene - called on first creation
   */
  init(data: Record<string, unknown>): void {
    this.isInitialized = false;
  }

  /**
   * Preload assets - override in child classes
   */
  preload(): void {
    // Child scenes implement asset loading
  }

  /**
   * Create scene content - override in child classes
   */
  create(data: Record<string, unknown>): void {
    this.isInitialized = true;
  }

  /**
   * Update loop - called every frame
   */
  update(time: number, delta: number): void {
    // Child scenes implement update logic
  }

  /**
   * Shutdown cleanup
   */
  shutdown(): void {
    this.events.emit("scene-shutdown");
  }

  /**
   * Sleep event handling
   */
  sleep(): void {
    this.events.emit("scene-sleep");
  }

  /**
   * Wake event handling
   */
  wake(): void {
    this.events.emit("scene-wake");
  }

  /**
   * Pause scene
   */
  pauseGame(): void {
    this.scene.pause();
  }

  /**
   * Resume scene
   */
  resumeGame(): void {
    this.scene.resume();
  }

  /**
   * Stop scene
   */
  stopGame(): void {
    this.scene.stop();
  }

  /**
   * Switch to another scene
   */
  switchScene(sceneKey: string, data?: Record<string, unknown>): void {
    this.scene.switch(sceneKey, data);
  }

  /**
   * Start another scene
   */
  startScene(sceneKey: string, data?: Record<string, unknown>): void {
    this.scene.start(sceneKey, data);
  }

  /**
   * Get scene width
   */
  getWidth(): number {
    return this.scale.width;
  }

  /**
   * Get scene height
   */
  getHeight(): number {
    return this.scale.height;
  }

  /**
   * Get center X position
   */
  getCenterX(): number {
    return this.scale.width / 2;
  }

  /**
   * Get center Y position
   */
  getCenterY(): number {
    return this.scale.height / 2;
  }

  /**
   * Enable or disable sound
   */
  setSoundEnabled(enabled: boolean): void {
    this.isSoundEnabled = enabled;
    this.sound.mute = !enabled;
  }

  /**
   * Protected logging helper
   */
  protected log(message: string, data?: Record<string, unknown>): void {
    console.log(`[${this.scene.key}] ${message}`, data || "");
  }

  /**
   * Protected error logging helper
   */
  protected logError(message: string, error?: unknown): void {
    console.error(`[${this.scene.key}] ${message}`, error || "");
  }
}

/**
 * Export configuration constants
 */
export const PHASER_CONFIG_CONSTANTS = {
  DEFAULT_WIDTH: 1920,
  DEFAULT_HEIGHT: 1080,
  TILE_SPAWN_Y: -50,
  TILE_SIZE: 100,
  PHYSICS_GRAVITY: 600,
  TARGET_FPS: 60,
  FALL_SPEED_EASY: 150,
  FALL_SPEED_NORMAL: 250,
  FALL_SPEED_HARD: 400,
  INPUT_THROTTLE_MS: 50,
  PARTICLE_EMIT_RATE: 10,
};
