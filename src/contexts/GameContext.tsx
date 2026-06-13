/**
 * @fileoverview Type Tiles - Game State Context
 * Global game state management for React components
 * Integrates with React-Phaser Event Bridge for real-time updates
 */

import React, { createContext, useContext, useReducer, useCallback, useEffect } from "react";
import {
  GameState,
  LiveGameMetrics,
  DifficultyLevel,
  FallingTileContent,
  PhaserEventPayload,
} from "../types";
import { getEventBridge } from "./ReactPhaserEventBridge";

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface GameContextType {
  state: GameState;
  startGame: (difficulty: DifficultyLevel, tiles: FallingTileContent[]) => void;
  pauseGame: () => void;
  resumeGame: () => void;
  endGame: () => void;
  updateMetrics: (metrics: LiveGameMetrics) => void;
  resetGame: () => void;
  setDifficulty: (difficulty: DifficultyLevel) => void;
}

// ============================================================================
// INITIAL STATE
// ============================================================================

const initialGameState: GameState = {
  isGameRunning: false,
  isPaused: false,
  currentMetrics: {
    wpm: 0,
    accuracy: 0,
    errorRate: 0,
    tilesTyped: 0,
    totalTiles: 0,
    sessionDuration: 0,
    currentScore: 0,
  },
  currentDifficulty: DifficultyLevel.NORMAL,
  sessionStartedAt: null,
  tiles: [],
};

// ============================================================================
// ACTIONS
// ============================================================================

type GameAction =
  | { type: "START_GAME"; payload: { difficulty: DifficultyLevel; tiles: FallingTileContent[] } }
  | { type: "PAUSE_GAME" }
  | { type: "RESUME_GAME" }
  | { type: "END_GAME" }
  | { type: "UPDATE_METRICS"; payload: LiveGameMetrics }
  | { type: "RESET_GAME" }
  | { type: "SET_DIFFICULTY"; payload: DifficultyLevel }
  | { type: "UPDATE_TILES"; payload: FallingTileContent[] };

// ============================================================================
// REDUCER
// ============================================================================

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "START_GAME":
      return {
        ...state,
        isGameRunning: true,
        isPaused: false,
        sessionStartedAt: new Date(),
        currentDifficulty: action.payload.difficulty,
        tiles: action.payload.tiles,
        currentMetrics: {
          ...state.currentMetrics,
          totalTiles: action.payload.tiles.length,
        },
      };

    case "PAUSE_GAME":
      return {
        ...state,
        isPaused: true,
      };

    case "RESUME_GAME":
      return {
        ...state,
        isPaused: false,
      };

    case "END_GAME":
      return {
        ...state,
        isGameRunning: false,
        isPaused: false,
      };

    case "UPDATE_METRICS":
      return {
        ...state,
        currentMetrics: action.payload,
      };

    case "RESET_GAME":
      return initialGameState;

    case "SET_DIFFICULTY":
      return {
        ...state,
        currentDifficulty: action.payload,
      };

    case "UPDATE_TILES":
      return {
        ...state,
        tiles: action.payload,
      };

    default:
      return state;
  }
}

// ============================================================================
// CONTEXT
// ============================================================================

const GameContext = createContext<GameContextType | undefined>(undefined);

// ============================================================================
// PROVIDER COMPONENT
// ============================================================================

export interface GameProviderProps {
  children: React.ReactNode;
}

export function GameProvider({ children }: GameProviderProps) {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const eventBridge = getEventBridge();

  // ========================================================================
  // EVENT HANDLERS
  // ========================================================================

  /**
   * Subscribe to event bridge events
   */
  useEffect(() => {
    if (!eventBridge) return;

    // Handle metrics updates
    const unsubscribeMetrics = eventBridge.onMetricsUpdate((metrics) => {
      dispatch({ type: "UPDATE_METRICS", payload: metrics });
    });

    // Handle game started event
    const unsubscribeStart = eventBridge.subscribe("GAME_STARTED", () => {
      // Game state is updated via startGame dispatch
    });

    // Handle game paused event
    const unsubscribePause = eventBridge.subscribe("GAME_PAUSED", () => {
      dispatch({ type: "PAUSE_GAME" });
    });

    // Handle game resumed event
    const unsubscribeResume = eventBridge.subscribe("GAME_RESUMED", () => {
      dispatch({ type: "RESUME_GAME" });
    });

    // Handle game ended event
    const unsubscribeEnd = eventBridge.subscribe("GAME_ENDED", () => {
      dispatch({ type: "END_GAME" });
    });

    // Cleanup subscriptions
    return () => {
      unsubscribeMetrics();
      unsubscribeStart();
      unsubscribePause();
      unsubscribeResume();
      unsubscribeEnd();
    };
  }, [eventBridge]);

  // ========================================================================
  // ACTION HANDLERS
  // ========================================================================

  const startGame = useCallback(
    (difficulty: DifficultyLevel, tiles: FallingTileContent[]) => {
      dispatch({ type: "START_GAME", payload: { difficulty, tiles } });

      // Notify Phaser
      if (eventBridge) {
        eventBridge.emitFromReact(
          "GAME_STARTED",
          {
            difficulty,
            tileCount: tiles.length,
          },
          "HIGH"
        );
      }
    },
    [eventBridge]
  );

  const pauseGame = useCallback(() => {
    dispatch({ type: "PAUSE_GAME" });

    // Notify Phaser
    if (eventBridge) {
      eventBridge.pauseGame("USER_REQUEST");
    }
  }, [eventBridge]);

  const resumeGame = useCallback(() => {
    dispatch({ type: "RESUME_GAME" });

    // Notify Phaser
    if (eventBridge) {
      eventBridge.resumeGame();
    }
  }, [eventBridge]);

  const endGame = useCallback(() => {
    dispatch({ type: "END_GAME" });

    // Notify Phaser
    if (eventBridge) {
      eventBridge.emitFromReact(
        "GAME_ENDED",
        { finalMetrics: state.currentMetrics },
        "HIGH"
      );
    }
  }, [eventBridge, state.currentMetrics]);

  const updateMetrics = useCallback((metrics: LiveGameMetrics) => {
    dispatch({ type: "UPDATE_METRICS", payload: metrics });
  }, []);

  const resetGame = useCallback(() => {
    dispatch({ type: "RESET_GAME" });
  }, []);

  const setDifficulty = useCallback((difficulty: DifficultyLevel) => {
    dispatch({ type: "SET_DIFFICULTY", payload: difficulty });
  }, []);

  // ========================================================================
  // CONTEXT VALUE
  // ========================================================================

  const value: GameContextType = {
    state,
    startGame,
    pauseGame,
    resumeGame,
    endGame,
    updateMetrics,
    resetGame,
    setDifficulty,
  };

  return (
    <GameContext.Provider value={value}>
      {children}
    </GameContext.Provider>
  );
}

// ============================================================================
// HOOKS
// ============================================================================

/**
 * useGameContext - Access game state and actions
 */
export function useGameContext(): GameContextType {
  const context = useContext(GameContext);

  if (context === undefined) {
    throw new Error("useGameContext must be used within GameProvider");
  }

  return context;
}

/**
 * useGameState - Access only game state
 */
export function useGameState(): GameState {
  const context = useGameContext();
  return context.state;
}

/**
 * useGameActions - Access only game actions
 */
export function useGameActions() {
  const context = useGameContext();

  return {
    startGame: context.startGame,
    pauseGame: context.pauseGame,
    resumeGame: context.resumeGame,
    endGame: context.endGame,
    updateMetrics: context.updateMetrics,
    resetGame: context.resetGame,
    setDifficulty: context.setDifficulty,
  };
}

/**
 * useGameMetrics - Access current metrics
 */
export function useGameMetrics(): LiveGameMetrics {
  const context = useGameContext();
  return context.state.currentMetrics;
}

/**
 * useGameRunning - Check if game is running
 */
export function useGameRunning(): boolean {
  const context = useGameContext();
  return context.state.isGameRunning;
}

/**
 * useGamePaused - Check if game is paused
 */
export function useGamePaused(): boolean {
  const context = useGameContext();
  return context.state.isPaused;
}

/**
 * useCurrentDifficulty - Get current difficulty level
 */
export function useCurrentDifficulty(): DifficultyLevel {
  const context = useGameContext();
  return context.state.currentDifficulty;
}

/**
 * useSessionDuration - Calculate session duration in seconds
 */
export function useSessionDuration(): number {
  const context = useGameContext();
  const { sessionStartedAt } = context.state;

  if (!sessionStartedAt) {
    return 0;
  }

  return Math.floor((Date.now() - new Date(sessionStartedAt).getTime()) / 1000);
}

/**
 * useWPM - Get current WPM
 */
export function useWPM(): number {
  const metrics = useGameMetrics();
  return Math.round(metrics.wpm);
}

/**
 * useAccuracy - Get current accuracy percentage
 */
export function useAccuracy(): number {
  const metrics = useGameMetrics();
  return Math.round(metrics.accuracy);
}

/**
 * useErrorRate - Get current error rate (mandatory for Objective 4)
 */
export function useErrorRate(): number {
  const metrics = useGameMetrics();
  return metrics.errorRate;
}

/**
 * useScore - Get current score
 */
export function useScore(): number {
  const metrics = useGameMetrics();
  return metrics.currentScore;
}
