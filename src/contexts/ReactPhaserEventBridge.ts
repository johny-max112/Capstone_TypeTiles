/**
 * @fileoverview React-Phaser Event Bridge
 * Production-ready bi-directional event communication system between React UI and Phaser game context
 * Implements event emission, subscription, and state synchronization patterns
 */

import {
  GameStateSyncMessage,
  PhaserEventPayload,
  PhaserEventType,
  LiveGameMetrics,
  ReactPhaserBridgeConfig,
  FallingTileContent,
  DifficultyLevel,
  ContentCategory,
} from "../types";

type EventSubscriber = (payload: PhaserEventPayload) => void;
type MetricsSubscriber = (metrics: LiveGameMetrics) => void;
type ErrorSubscriber = (error: Error) => void;

interface EventSubscriptions {
  subscribers: Map<PhaserEventType, Set<EventSubscriber>>;
  metricsSubscribers: Set<MetricsSubscriber>;
  errorSubscribers: Set<ErrorSubscriber>;
}

/**
 * ReactPhaserEventBridge
 *
 * Implements a production-grade event-driven architecture for bi-directional communication
 * between React components and Phaser game engine. Provides:
 *
 * - Type-safe event emission and subscription
 * - Metrics capture and broadcasting (WPM, accuracy, error_rate)
 * - State synchronization protocols
 * - Error propagation and recovery
 * - Priority-based message queuing
 * - Offline-safe event persistence
 */
export class ReactPhaserEventBridge {
  private static instance: ReactPhaserEventBridge | null = null;
  private eventSubscriptions: EventSubscriptions = {
    subscribers: new Map(),
    metricsSubscribers: new Set(),
    errorSubscribers: new Set(),
  };
  private messageQueue: GameStateSyncMessage[] = [];
  private messageHistory: GameStateSyncMessage[] = [];
  private config: ReactPhaserBridgeConfig;
  private isProcessing: boolean = false;
  private maxHistorySize: number = 1000;
  private maxQueueSize: number = 500;
  private lastEmitTime: Map<PhaserEventType, number> = new Map();
  private throttleMs: number = 16; // ~60fps

  private constructor(config: ReactPhaserBridgeConfig) {
    this.config = config;
    this.initializeEventMap();
  }

  /**
   * Singleton factory - ensures only one event bridge instance per game
   */
  public static getInstance(
    config: ReactPhaserBridgeConfig
  ): ReactPhaserEventBridge {
    if (!ReactPhaserEventBridge.instance) {
      ReactPhaserEventBridge.instance = new ReactPhaserEventBridge(config);
    }
    return ReactPhaserEventBridge.instance;
  }

  /**
   * Reset singleton instance (useful for testing and cleanup)
   */
  public static resetInstance(): void {
    if (ReactPhaserEventBridge.instance) {
      ReactPhaserEventBridge.instance.dispose();
      ReactPhaserEventBridge.instance = null;
    }
  }

  /**
   * Initialize event type subscriptions map
   */
  private initializeEventMap(): void {
    const eventTypes: PhaserEventType[] = [
      "GAME_STARTED",
      "GAME_PAUSED",
      "GAME_RESUMED",
      "GAME_ENDED",
      "TILE_SPAWNED",
      "TILE_CAUGHT",
      "TILE_MISSED",
      "METRICS_UPDATE",
      "ERROR_RATE_UPDATE",
      "MULTIPLAYER_SYNC",
      "THEME_CHANGED",
      "INPUT_PREFERENCE_CHANGED",
    ];

    eventTypes.forEach((eventType) => {
      this.eventSubscriptions.subscribers.set(eventType, new Set());
    });
  }

  /**
   * Subscribe to Phaser events from React context
   * Type-safe subscription with automatic cleanup support
   */
  public subscribe(
    eventType: PhaserEventType,
    callback: EventSubscriber
  ): () => void {
    const subscribers =
      this.eventSubscriptions.subscribers.get(eventType) || new Set();
    subscribers.add(callback);
    this.eventSubscriptions.subscribers.set(eventType, subscribers);

    // Return unsubscribe function
    return () => {
      subscribers.delete(callback);
    };
  }

  /**
   * Subscribe to live metrics updates
   * Captures WPM, accuracy, error_rate in real-time
   */
  public onMetricsUpdate(callback: MetricsSubscriber): () => void {
    this.eventSubscriptions.metricsSubscribers.add(callback);

    return () => {
      this.eventSubscriptions.metricsSubscribers.delete(callback);
    };
  }

  /**
   * Subscribe to bridge errors
   */
  public onError(callback: ErrorSubscriber): () => void {
    this.eventSubscriptions.errorSubscribers.add(callback);

    return () => {
      this.eventSubscriptions.errorSubscribers.delete(callback);
    };
  }

  /**
   * Emit event from Phaser context to React subscribers
   * Implements throttling, queuing, and priority management
   */
  public emitFromPhaser(
    eventType: PhaserEventType,
    data: Record<string, unknown>,
    priority: "LOW" | "NORMAL" | "HIGH" = "NORMAL"
  ): void {
    try {
      // Throttle rapid events
      if (!this.canEmitEvent(eventType)) {
        this.queueMessage(eventType, data, "PHASER", "REACT", priority);
        return;
      }

      const payload: PhaserEventPayload = {
        type: eventType,
        data,
        timestamp: Date.now(),
      };

      const message: GameStateSyncMessage = {
        eventType,
        payload,
        sourceContext: "PHASER",
        targetContext: "REACT",
        priority,
        correlationId: this.generateCorrelationId(),
      };

      this.broadcastMessage(message);
      this.recordMessageHistory(message);
      this.updateLastEmitTime(eventType);
    } catch (error) {
      this.propagateError(
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  /**
   * Emit event from React context to Phaser game
   * Used for pause/resume, theme changes, input preferences
   */
  public emitFromReact(
    eventType: PhaserEventType,
    data: Record<string, unknown>,
    priority: "LOW" | "NORMAL" | "HIGH" = "NORMAL"
  ): void {
    try {
      const payload: PhaserEventPayload = {
        type: eventType,
        data,
        timestamp: Date.now(),
      };

      const message: GameStateSyncMessage = {
        eventType,
        payload,
        sourceContext: "REACT",
        targetContext: "PHASER",
        priority,
        correlationId: this.generateCorrelationId(),
      };

      this.broadcastMessage(message);
      this.recordMessageHistory(message);
    } catch (error) {
      this.propagateError(
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  /**
   * Broadcast metrics updates from Phaser to React
   * Mandatory metrics: WPM, accuracy, error_rate
   */
  public broadcastMetrics(metrics: LiveGameMetrics): void {
    try {
      this.eventSubscriptions.metricsSubscribers.forEach((subscriber) => {
        try {
          subscriber(metrics);
        } catch (err) {
          console.warn(
            "Metrics subscriber error:",
            err instanceof Error ? err.message : String(err)
          );
        }
      });

      // Also emit as structured event for metrics history
      this.emitFromPhaser(
        "METRICS_UPDATE",
        {
          wpm: metrics.wpm,
          accuracy: metrics.accuracy,
          errorRate: metrics.errorRate,
          tilesTyped: metrics.tilesTyped,
          totalTiles: metrics.totalTiles,
          sessionDuration: metrics.sessionDuration,
          currentScore: metrics.currentScore,
        },
        "HIGH"
      );
    } catch (error) {
      this.propagateError(
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  /**
   * Broadcast error rate updates specifically
   * Objective 4 requirement: mandatory error_rate tracking
   */
  public broadcastErrorRateUpdate(
    errorRate: number,
    totalErrors: number,
    correctInputs: number
  ): void {
    try {
      this.emitFromPhaser(
        "ERROR_RATE_UPDATE",
        {
          errorRate,
          totalErrors,
          correctInputs,
          accuracy: (correctInputs / (correctInputs + totalErrors)) * 100,
          timestamp: Date.now(),
        },
        "HIGH"
      );
    } catch (error) {
      this.propagateError(
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  /**
   * Request game pause from React
   */
  public pauseGame(reason: string = "USER_REQUEST"): void {
    this.emitFromReact("GAME_PAUSED", { reason }, "HIGH");
  }

  /**
   * Request game resume from React
   */
  public resumeGame(): void {
    this.emitFromReact("GAME_RESUMED", {}, "HIGH");
  }

  /**
   * Notify theme change to Phaser game
   */
  public notifyThemeChange(theme: "LIGHT" | "DARK" | "AUTO"): void {
    this.emitFromReact("THEME_CHANGED", { theme }, "NORMAL");
  }

  /**
   * Notify input preference changes to Phaser
   */
  public notifyInputPreferenceChange(
    preferences: Record<string, unknown>
  ): void {
    this.emitFromReact("INPUT_PREFERENCE_CHANGED", preferences, "NORMAL");
  }

  /**
   * Synchronize multiplayer game state
   * Used for LAN-based 8-player multiplayer sessions
   */
  public syncMultiplayerState(
    roomCode: string,
    participantScores: Map<string, number>,
    currentTiles: FallingTileContent[]
  ): void {
    try {
      this.emitFromReact(
        "MULTIPLAYER_SYNC",
        {
          roomCode,
          participantScores: Array.from(participantScores.entries()),
          currentTiles,
          syncedAt: Date.now(),
        },
        "HIGH"
      );
    } catch (error) {
      this.propagateError(
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  /**
   * Process queued messages by priority
   */
  private processMessageQueue(): void {
    if (this.isProcessing || this.messageQueue.length === 0) {
      return;
    }

    this.isProcessing = true;

    try {
      // Sort by priority: HIGH > NORMAL > LOW
      const priorityOrder = { HIGH: 0, NORMAL: 1, LOW: 2 };
      this.messageQueue.sort(
        (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
      );

      // Process up to 10 messages per cycle to avoid blocking
      const batchSize = 10;
      for (let i = 0; i < Math.min(batchSize, this.messageQueue.length); i++) {
        const message = this.messageQueue.shift();
        if (message) {
          this.broadcastMessage(message);
        }
      }
    } finally {
      this.isProcessing = false;

      // Continue processing if queue still has messages
      if (this.messageQueue.length > 0) {
        requestAnimationFrame(() => this.processMessageQueue());
      }
    }
  }

  /**
   * Broadcast message to all appropriate subscribers
   */
  private broadcastMessage(message: GameStateSyncMessage): void {
    const subscribers =
      this.eventSubscriptions.subscribers.get(message.eventType) || new Set();

    subscribers.forEach((subscriber) => {
      try {
        subscriber(message.payload);
      } catch (err) {
        console.warn(
          `Subscriber error for ${message.eventType}:`,
          err instanceof Error ? err.message : String(err)
        );
      }
    });
  }

  /**
   * Queue message for later processing
   */
  private queueMessage(
    eventType: PhaserEventType,
    data: Record<string, unknown>,
    sourceContext: "PHASER" | "REACT",
    targetContext: "PHASER" | "REACT",
    priority: "LOW" | "NORMAL" | "HIGH"
  ): void {
    if (this.messageQueue.length >= this.maxQueueSize) {
      // Remove oldest LOW priority message
      const lowPriorityIndex = this.messageQueue.findIndex(
        (m) => m.priority === "LOW"
      );
      if (lowPriorityIndex >= 0) {
        this.messageQueue.splice(lowPriorityIndex, 1);
      }
    }

    const payload: PhaserEventPayload = {
      type: eventType,
      data,
      timestamp: Date.now(),
    };

    this.messageQueue.push({
      eventType,
      payload,
      sourceContext,
      targetContext,
      priority,
      correlationId: this.generateCorrelationId(),
    });

    this.processMessageQueue();
  }

  /**
   * Record message for audit trail and offline persistence
   */
  private recordMessageHistory(message: GameStateSyncMessage): void {
    this.messageHistory.push(message);

    if (this.messageHistory.length > this.maxHistorySize) {
      this.messageHistory = this.messageHistory.slice(-this.maxHistorySize);
    }
  }

  /**
   * Check if event can be emitted (apply throttling)
   */
  private canEmitEvent(eventType: PhaserEventType): boolean {
    const lastTime = this.lastEmitTime.get(eventType) || 0;
    const now = Date.now();
    return now - lastTime >= this.throttleMs;
  }

  /**
   * Update last emit time for throttling
   */
  private updateLastEmitTime(eventType: PhaserEventType): void {
    this.lastEmitTime.set(eventType, Date.now());
  }

  /**
   * Generate correlation ID for message tracking
   */
  private generateCorrelationId(): string {
    return `${this.config.gameId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Propagate errors to all error subscribers
   */
  private propagateError(error: Error): void {
    this.eventSubscriptions.errorSubscribers.forEach((subscriber) => {
      try {
        subscriber(error);
      } catch (err) {
        console.error("Error subscriber failed:", err);
      }
    });
  }

  /**
   * Get message history for offline persistence or debugging
   */
  public getMessageHistory(limit: number = 100): GameStateSyncMessage[] {
    return this.messageHistory.slice(-limit);
  }

  /**
   * Get current queue size
   */
  public getQueueSize(): number {
    return this.messageQueue.length;
  }

  /**
   * Get subscription count for an event type
   */
  public getSubscriberCount(eventType: PhaserEventType): number {
    return this.eventSubscriptions.subscribers.get(eventType)?.size || 0;
  }

  /**
   * Clear all subscriptions and queues (cleanup)
   */
  public dispose(): void {
    this.eventSubscriptions.subscribers.clear();
    this.eventSubscriptions.metricsSubscribers.clear();
    this.eventSubscriptions.errorSubscribers.clear();
    this.messageQueue = [];
    this.messageHistory = [];
    this.lastEmitTime.clear();
    this.isProcessing = false;
  }

  /**
   * Get bridge diagnostics for monitoring
   */
  public getDiagnostics(): Record<string, unknown> {
    return {
      gameId: this.config.gameId,
      queueSize: this.messageQueue.length,
      historySize: this.messageHistory.length,
      metricsSubscribers: this.eventSubscriptions.metricsSubscribers.size,
      errorSubscribers: this.eventSubscriptions.errorSubscribers.size,
      eventSubscriberCounts: Array.from(
        this.eventSubscriptions.subscribers.entries()
      ).reduce(
        (acc, [eventType, subscribers]) => {
          acc[eventType] = subscribers.size;
          return acc;
        },
        {} as Record<string, number>
      ),
      isProcessing: this.isProcessing,
      throttleMs: this.throttleMs,
    };
  }
}

/**
 * Export singleton factory function for cleaner API
 */
export function createEventBridge(
  config: ReactPhaserBridgeConfig
): ReactPhaserEventBridge {
  return ReactPhaserEventBridge.getInstance(config);
}

/**
 * Export event bridge instance getter for components
 */
export function getEventBridge(): ReactPhaserEventBridge | null {
  return ReactPhaserEventBridge.instance;
}
