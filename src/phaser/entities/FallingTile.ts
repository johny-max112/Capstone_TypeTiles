/**
 * @fileoverview Type Tiles - Falling Tile Entity
 * Core game entity representing a falling typing challenge
 */

import Phaser from "phaser";
import {
  FallingTileContent,
  ContentCategory,
  DifficultyLevel,
} from "../types";

/**
 * FallingTile - Phaser physics sprite with text rendering
 * Handles both standard alphanumeric and stenographic shorthand rendering
 */
export class FallingTile extends Phaser.Physics.Arcade.Sprite {
  public content: FallingTileContent;
  public isCapture: boolean = false;
  public isMissed: boolean = false;
  public createTime: number;
  public targetDisplayText: string;

  private textObject: Phaser.GameObjects.Text | null = null;
  private outlineGraphics: Phaser.GameObjects.Graphics | null = null;
  private particleEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null =
    null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    content: FallingTileContent
  ) {
    super(scene, x, y, "");
    this.content = content;
    this.createTime = this.scene.time.now;
    this.targetDisplayText = content.displayString;

    // Add to scene and physics world
    this.scene.add.existing(this);
    this.scene.physics.add.existing(this);

    // Configure physics body
    this.initializePhysics();

    // Render tile visual and text
    this.initializeVisuals();

    // Apply difficulty-based fall speed
    this.applyDifficultySpeed();
  }

  /**
   * Initialize physics body properties
   */
  private initializePhysics(): void {
    if (!this.body) return;

    // Set body properties
    (this.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    (this.body as Phaser.Physics.Arcade.Body).setBounce(0.1, 0);
    (this.body as Phaser.Physics.Arcade.Body).setDrag(0, 0);
    (this.body as Phaser.Physics.Arcade.Body).setMaxVelocity(0, 800);

    // Initial velocity (downward)
    this.setVelocity(0, this.getInitialFallSpeed());
  }

  /**
   * Initialize visual representation
   * Supports both standard and stenographic shorthand rendering
   */
  private initializeVisuals(): void {
    const scene = this.scene;

    // Create background rectangle
    this.outlineGraphics = scene.add.graphics();
    this.renderTileBackground();

    // Create text object for display
    this.textObject = scene.add.text(
      this.x,
      this.y,
      this.targetDisplayText,
      {
        fontFamily: "Arial",
        fontSize: "24px",
        color: this.getTextColor(),
        align: "center",
        fontStyle: "bold",
      }
    );

    this.textObject.setOrigin(0.5, 0.5);
    this.textObject.setDepth(10); // Ensure text appears above background

    // Apply category-specific styling
    if (this.content.renderMode === ContentCategory.SHORTHAND) {
      this.applyShorthandStyling();
    }
  }

  /**
   * Render tile background rectangle with depth and color
   */
  private renderTileBackground(): void {
    if (!this.outlineGraphics) return;

    const tileWidth = 120;
    const tileHeight = 80;
    const x = this.x - tileWidth / 2;
    const y = this.y - tileHeight / 2;

    this.outlineGraphics.clear();
    this.outlineGraphics.fillStyle(this.getTileColor(), 0.8);
    this.outlineGraphics.fillRect(x, y, tileWidth, tileHeight);

    // Draw border
    this.outlineGraphics.lineStyle(3, this.getBorderColor(), 1);
    this.outlineGraphics.strokeRect(x, y, tileWidth, tileHeight);
  }

  /**
   * Apply stenographic shorthand visual styling
   * Marks shorthand tiles with distinct visual indicators
   */
  private applyShorthandStyling(): void {
    if (!this.textObject) return;

    // Apply italic font for shorthand
    this.textObject.setStyle({
      fontStyle: "italic",
    });

    // Add badge or indicator (optional: could render a small icon)
    this.outlineGraphics?.lineStyle(2, 0xffaa00, 1); // Orange accent for shorthand
  }

  /**
   * Apply difficulty-based fall speed using interpolation
   */
  private applyDifficultySpeed(): void {
    const speed = this.getSpeedByDifficulty(this.content.difficulty);
    this.setVelocity(0, speed);
  }

  /**
   * Get initial fall speed based on difficulty
   */
  private getInitialFallSpeed(): number {
    return this.getSpeedByDifficulty(this.content.difficulty);
  }

  /**
   * Calculate speed for given difficulty level with smooth interpolation
   */
  private getSpeedByDifficulty(difficulty: DifficultyLevel): number {
    const speedMap: Record<DifficultyLevel, number> = {
      [DifficultyLevel.EASY]: 150,
      [DifficultyLevel.NORMAL]: 250,
      [DifficultyLevel.HARD]: 400,
    };

    return speedMap[difficulty] || 250;
  }

  /**
   * Get text color based on score value (visual feedback)
   */
  private getTextColor(): string {
    if (this.content.scoreValue >= 100) return "#00ff00"; // Green - high value
    if (this.content.scoreValue >= 50) return "#ffff00"; // Yellow - medium value
    return "#ffffff"; // White - low value
  }

  /**
   * Get tile background color based on category type
   */
  private getTileColor(): number {
    if (this.content.renderMode === ContentCategory.SHORTHAND) {
      return 0x9944ff; // Purple for shorthand
    }
    return 0x4488ff; // Blue for standard
  }

  /**
   * Get border color
   */
  private getBorderColor(): number {
    return this.isMissed ? 0xff0000 : 0xffffff;
  }

  /**
   * Mark tile as captured (caught by input)
   */
  public markAsCaught(score: number): void {
    this.isCapture = true;
    this.playCaptureFeedback();
  }

  /**
   * Mark tile as missed
   */
  public markAsMissed(): void {
    this.isMissed = true;
    this.playMissFeedback();
  }

  /**
   * Play capture feedback animation and effects
   */
  private playCaptureFeedback(): void {
    if (!this.textObject) return;

    // Tween for capture feedback
    this.scene.tweens.add({
      targets: this.textObject,
      scale: 1.5,
      alpha: 0,
      duration: 300,
      ease: "Cubic.easeOut",
      onComplete: () => {
        this.destroy();
      },
    });

    // Emit particles
    this.emitCaptureParticles();
  }

  /**
   * Play miss feedback animation
   */
  private playMissFeedback(): void {
    if (!this.textObject) return;

    this.textObject.setColor("#ff0000");
    this.textObject.setScale(0.8);

    this.scene.tweens.add({
      targets: this,
      y: this.scene.scale.height + 50,
      duration: 200,
      ease: "Linear",
      onComplete: () => {
        this.destroy();
      },
    });
  }

  /**
   * Emit particle effects on capture
   */
  private emitCaptureParticles(): void {
    const particles = this.scene.add.particles(0xffff00);
    const emitter = particles.createEmitter({
      speed: { min: -200, max: 200 },
      angle: { min: 0, max: 360 },
      scale: { start: 1, end: 0 },
      lifespan: 400,
      emitZone: {
        source: new Phaser.Geom.Circle(0, 0, 30),
      },
    });

    emitter.explode(10, this.x, this.y);
  }

  /**
   * Update tile position and text synchronization
   */
  public update(): void {
    // Synchronize text position with sprite
    if (this.textObject) {
      this.textObject.setPosition(this.x, this.y);
    }

    // Update background graphics
    if (this.outlineGraphics && this.body) {
      this.renderTileBackground();
    }

    // Check if tile has fallen off screen
    if (this.y > this.scene.scale.height + 100) {
      this.markAsMissed();
    }
  }

  /**
   * Clean up resources on destroy
   */
  public destroy(): void {
    if (this.textObject) {
      this.textObject.destroy();
    }

    if (this.outlineGraphics) {
      this.outlineGraphics.destroy();
    }

    if (this.particleEmitter) {
      this.particleEmitter.emitZoneData = null;
    }

    super.destroy();
  }

  /**
   * Get tile data for logging/analytics
   */
  public getTileData(): Record<string, unknown> {
    return {
      id: this.content.id,
      text: this.targetDisplayText,
      difficulty: this.content.difficulty,
      category: this.content.renderMode,
      scoreValue: this.content.scoreValue,
      position: { x: this.x, y: this.y },
      velocity: (this.body as Phaser.Physics.Arcade.Body).velocity,
      isCapture: this.isCapture,
      isMissed: this.isMissed,
      lifespan: this.scene.time.now - this.createTime,
    };
  }
}

/**
 * FallingTile Factory Helper
 * Batch creation and management of falling tiles
 */
export class FallingTileFactory {
  private scene: Phaser.Scene;
  private activeTiles: Map<string, FallingTile> = new Map();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /**
   * Create single falling tile
   */
  public createTile(
    x: number,
    y: number,
    content: FallingTileContent
  ): FallingTile {
    const tile = new FallingTile(this.scene, x, y, content);
    this.activeTiles.set(content.id, tile);
    return tile;
  }

  /**
   * Create multiple falling tiles
   */
  public createTileBatch(
    contents: FallingTileContent[],
    spacing: number = 150
  ): FallingTile[] {
    const centerX = this.scene.scale.width / 2;
    const tiles: FallingTile[] = [];

    contents.forEach((content, index) => {
      const x = centerX + (index - contents.length / 2) * spacing;
      const y = -50;
      const tile = this.createTile(x, y, content);
      tiles.push(tile);
    });

    return tiles;
  }

  /**
   * Get active tile by content ID
   */
  public getTile(contentId: string): FallingTile | undefined {
    return this.activeTiles.get(contentId);
  }

  /**
   * Get all active tiles
   */
  public getActiveTiles(): FallingTile[] {
    return Array.from(this.activeTiles.values());
  }

  /**
   * Remove tile from tracking
   */
  public removeTile(contentId: string): void {
    this.activeTiles.delete(contentId);
  }

  /**
   * Clear all tiles
   */
  public clearAllTiles(): void {
    this.activeTiles.forEach((tile) => tile.destroy());
    this.activeTiles.clear();
  }

  /**
   * Get active tile count
   */
  public getActiveTileCount(): number {
    return this.activeTiles.size;
  }
}
