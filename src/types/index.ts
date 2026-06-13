/**
 * @fileoverview Type Tiles - Core TypeScript Type Definitions
 * Strict type definitions for all domain entities, API responses, and application state
 * No implicit `any` types - all unions, generics, and constraints explicitly defined
 */

// ============================================================================
// USER & AUTHENTICATION TYPES
// ============================================================================

export enum UserRole {
  STUDENT = "STUDENT",
  TEACHER = "TEACHER",
  ADMIN = "ADMIN",
}

export interface User {
  id: string;
  username: string;
  email: string | null;
  password: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export type UserCreateInput = Omit<User, "id" | "created_at" | "updated_at">;

export interface AuthCredentials {
  username: string;
  password: string;
}

export interface AuthToken {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: "Bearer";
}

export interface AuthPayload {
  userId: string;
  username: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface OfflineAuthContext {
  isAuthenticated: boolean;
  user: User | null;
  tokens: AuthToken | null;
  lastLoginAt: Date | null;
}

// ============================================================================
// GAME CONTENT TYPES
// ============================================================================

export enum ContentCategory {
  STANDARD = "STANDARD",
  SHORTHAND = "SHORTHAND",
}

export enum DifficultyLevel {
  EASY = "EASY",
  NORMAL = "NORMAL",
  HARD = "HARD",
}

export interface GameContent {
  id: string;
  updated_by_admin_id: string;
  content_string: string;
  category_type: ContentCategory;
  difficulty_level: DifficultyLevel;
  score_threshold: number;
  progress: number;
  date_played: Date;
  created_at: Date;
  updated_at: Date;
}

export type GameContentCreateInput = Omit<
  GameContent,
  "id" | "created_at" | "updated_at"
>;

export type GameContentUpdateInput = Partial<GameContentCreateInput>;

export interface StenotypeMapping {
  stenotype: string;
  alphanumeric: string;
  category: ContentCategory;
}

export interface FallingTileContent {
  id: string;
  displayString: string;
  renderMode: ContentCategory;
  difficulty: DifficultyLevel;
  scoreValue: number;
}

// ============================================================================
// PERFORMANCE METRICS TYPES
// ============================================================================

export interface PerformanceMetrics {
  id: string;
  student_id: string;
  wpm: number;
  accuracy: number;
  error_rate: number;
  highest_score: number;
  games_mode_played: string;
  date_recorded: Date;
  created_at: Date;
  updated_at: Date;
}

export type PerformanceMetricsCreateInput = Omit<
  PerformanceMetrics,
  "id" | "created_at" | "updated_at"
>;

export interface LiveGameMetrics {
  wpm: number;
  accuracy: number;
  errorRate: number;
  tilesTyped: number;
  totalTiles: number;
  sessionDuration: number;
  currentScore: number;
}

export interface PerformanceReport {
  studentId: string;
  studentName: string;
  averageWpm: number;
  averageAccuracy: number;
  avgErrorRate: number;
  totalGamesSessions: number;
  highestScore: number;
  lastPlayedDate: Date;
  reportGeneratedAt: Date;
}

// ============================================================================
// CLASSROOM MULTIPLAYER TYPES
// ============================================================================

export enum MatchStatus {
  PENDING = "PENDING",
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  ABANDONED = "ABANDONED",
}

export interface ClassroomMultiplayerSession {
  id: string;
  room_code: string;
  teacher_id: string;
  student_id: string;
  match_status: MatchStatus;
  result: string | null;
  date_created: Date;
  created_at: Date;
  updated_at: Date;
}

export type ClassroomMultiplayerCreateInput = Omit<
  ClassroomMultiplayerSession,
  "id" | "created_at" | "updated_at" | "result"
>;

export interface LANMultiplayerRoom {
  roomCode: string;
  teacherId: string;
  maxPlayers: number;
  currentPlayers: number;
  createdAt: Date;
  status: MatchStatus;
  participants: LANMultiplayerParticipant[];
}

export interface LANMultiplayerParticipant {
  studentId: string;
  studentName: string;
  joinedAt: Date;
  currentScore: number;
  currentWpm: number;
  status: "CONNECTED" | "READY" | "PLAYING" | "FINISHED";
}

export interface MultiplayerGameState {
  roomCode: string;
  gameStartedAt: Date;
  participants: Map<string, LANMultiplayerParticipant>;
  currentRound: number;
  tileStream: FallingTileContent[];
  isBroadcasting: boolean;
}

// ============================================================================
// SETTINGS & USER PREFERENCES TYPES
// ============================================================================

export interface UserSettings {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar: string | null;
  theme: "LIGHT" | "DARK" | "AUTO";
  notifications: boolean;
  feedback_text: string | null;
  maintenance_audit_trail: string | null;
  updated_at: Date;
  created_at: Date;
}

export type UserSettingsCreateInput = Omit<
  UserSettings,
  "id" | "created_at" | "updated_at"
>;

export type UserSettingsUpdateInput = Partial<UserSettingsCreateInput>;

export interface MaintenanceLog {
  timestamp: Date;
  adminId: string;
  action: string;
  details: string;
  status: "SUCCESS" | "FAILURE" | "PENDING";
}

export interface FeedbackSubmission {
  id: string;
  userId: string;
  timestamp: Date;
  feedbackText: string;
  feedbackType: "BUG" | "FEATURE_REQUEST" | "GENERAL";
  severity?: "LOW" | "MEDIUM" | "HIGH";
}

// ============================================================================
// PHASER GAME ENGINE TYPES
// ============================================================================

export interface PhaserGameConfig {
  width: number;
  height: number;
  pixelRatio: number;
  renderMode: Phaser.Scale.RenderType;
  autoCenter: Phaser.Scale.Center;
  fps: {
    target: number;
    forceSetTimeOut: boolean;
  };
  physics: {
    default: string;
    arcade: {
      gravity: { y: number };
      debug: boolean;
      enableBody: boolean;
    };
  };
  scale: {
    mode: Phaser.Scale.ScaleModes;
    orientation: Phaser.Scale.Orientation;
    fullscreenTarget: string;
    expandParent: boolean;
  };
  parent: string | HTMLElement;
}

export interface FallingTilePhysicsConfig {
  spawnAreaWidth: number;
  spawnAreaHeight: number;
  fallSpeed: number;
  speedInterpolation: (difficulty: DifficultyLevel) => number;
  scaleFactor: number;
  collisionLayer: number;
}

export interface TileSpawnParams {
  x: number;
  y: number;
  content: FallingTileContent;
  physicsEnabled: boolean;
  tint: number;
}

export interface InputHandlerState {
  isListening: boolean;
  bufferCapacity: number;
  currentBuffer: string[];
  lastInputTime: number;
  inputThrottleMs: number;
}

// ============================================================================
// REACT-PHASER EVENT BRIDGE TYPES
// ============================================================================

export type PhaserEventType =
  | "GAME_STARTED"
  | "GAME_PAUSED"
  | "GAME_RESUMED"
  | "GAME_ENDED"
  | "TILE_SPAWNED"
  | "TILE_CAUGHT"
  | "TILE_MISSED"
  | "METRICS_UPDATE"
  | "ERROR_RATE_UPDATE"
  | "MULTIPLAYER_SYNC"
  | "THEME_CHANGED"
  | "INPUT_PREFERENCE_CHANGED";

export interface PhaserEventPayload {
  type: PhaserEventType;
  data: Record<string, unknown>;
  timestamp: number;
}

export interface ReactPhaserBridgeConfig {
  gameId: string;
  enableRemoteSync: boolean;
  metrics: {
    captureWpm: boolean;
    captureAccuracy: boolean;
    captureErrorRate: boolean;
  };
}

export interface GameStateSyncMessage {
  eventType: PhaserEventType;
  payload: PhaserEventPayload;
  sourceContext: "PHASER" | "REACT";
  targetContext: "PHASER" | "REACT";
  priority: "LOW" | "NORMAL" | "HIGH";
  correlationId: string;
}

// ============================================================================
// ELECTRON IPC TYPES
// ============================================================================

export interface ElectronIPCMessage {
  channel: string;
  data: unknown;
  timestamp: number;
}

export interface DatabaseQueryRequest {
  operation: "READ" | "WRITE" | "UPDATE" | "DELETE";
  table: string;
  filter?: Record<string, unknown>;
  data?: Record<string, unknown>;
}

export interface DatabaseQueryResponse {
  success: boolean;
  data?: unknown;
  error?: string;
  executedAt: Date;
  duration: number;
}

export interface OfflineStorageConfig {
  dbPath: string;
  cacheDir: string;
  logDir: string;
  maxLogSize: number;
  persistInterval: number;
}

export interface SystemLogEntry {
  id: string;
  timestamp: Date;
  level: "DEBUG" | "INFO" | "WARN" | "ERROR";
  module: string;
  message: string;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  meta?: {
    timestamp: Date;
    version: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// ============================================================================
// ERROR HANDLING TYPES
// ============================================================================

export enum ErrorCode {
  INVALID_CREDENTIALS = "ERR_INVALID_CREDENTIALS",
  USER_NOT_FOUND = "ERR_USER_NOT_FOUND",
  DUPLICATE_USERNAME = "ERR_DUPLICATE_USERNAME",
  UNAUTHORIZED = "ERR_UNAUTHORIZED",
  FORBIDDEN = "ERR_FORBIDDEN",
  DATABASE_ERROR = "ERR_DATABASE_ERROR",
  NETWORK_ERROR = "ERR_NETWORK_ERROR",
  VALIDATION_ERROR = "ERR_VALIDATION_ERROR",
  OFFLINE_OPERATION_FAILED = "ERR_OFFLINE_OPERATION_FAILED",
  PHASER_INITIALIZATION_FAILED = "ERR_PHASER_INITIALIZATION_FAILED",
  IPC_COMMUNICATION_ERROR = "ERR_IPC_COMMUNICATION_ERROR",
}

export class ApplicationError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly statusCode: number = 500,
    readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApplicationError";
  }
}

// ============================================================================
// VALIDATION TYPES
// ============================================================================

export interface ValidationSchema {
  username: {
    minLength: number;
    maxLength: number;
    pattern: RegExp;
  };
  password: {
    minLength: number;
    maxLength: number;
    requiresUppercase: boolean;
    requiresNumbers: boolean;
    requiresSpecialChars: boolean;
  };
  roomCode: {
    length: number;
    pattern: RegExp;
  };
}

// ============================================================================
// REQUEST/RESPONSE DTO TYPES
// ============================================================================

export interface LoginRequestDTO {
  username: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterRequestDTO {
  username: string;
  email?: string;
  password: string;
  role: UserRole;
}

export interface UpdateProfileRequestDTO {
  displayName?: string;
  avatar?: string;
  theme?: "LIGHT" | "DARK" | "AUTO";
}

export interface CreateGameContentRequestDTO {
  content_string: string;
  category_type: ContentCategory;
  difficulty_level: DifficultyLevel;
  score_threshold: number;
}

export interface SubmitPerformanceRequestDTO {
  wpm: number;
  accuracy: number;
  error_rate: number;
  highest_score: number;
  games_mode_played: string;
}

export interface CreateMultiplayerRoomRequestDTO {
  maxPlayers: number;
  difficulty_level: DifficultyLevel;
}

// ============================================================================
// STATE MANAGEMENT TYPES
// ============================================================================

export interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: User | null;
  tokens: AuthToken | null;
  error: ApplicationError | null;
}

export interface GameState {
  isGameRunning: boolean;
  isPaused: boolean;
  currentMetrics: LiveGameMetrics;
  currentDifficulty: DifficultyLevel;
  sessionStartedAt: Date | null;
  tiles: FallingTileContent[];
}

export interface UIState {
  theme: "LIGHT" | "DARK" | "AUTO";
  isSidebarOpen: boolean;
  isModalOpen: boolean;
  notifications: SystemLogEntry[];
}

export interface AppState {
  auth: AuthState;
  game: GameState;
  ui: UIState;
  isOnline: boolean;
  lastSyncAt: Date | null;
}
