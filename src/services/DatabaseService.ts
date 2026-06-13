/**
 * @fileoverview Type Tiles - Database Service
 * Offline-safe database operations using Electron IPC
 * Handles all CRUD operations with type safety
 */

import {
  User,
  GameContent,
  PerformanceMetrics,
  ClassroomMultiplayerSession,
  UserSettings,
  DatabaseQueryRequest,
  DatabaseQueryResponse,
  UserRole,
  DifficultyLevel,
  ContentCategory,
} from "../types";

/**
 * DatabaseService - Wrapper around Electron IPC for database operations
 * Ensures offline-safe access to PostgreSQL via Prisma
 */
export class DatabaseService {
  private static instance: DatabaseService | null = null;
  private electronAPI = (window as any).electronAPI;

  private constructor() {
    if (!this.electronAPI) {
      throw new Error(
        "Electron API not available - must run in Electron environment"
      );
    }
  }

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  // ========================================================================
  // USER_DATA OPERATIONS
  // ========================================================================

  /**
   * Create new user in database
   * Enforces UNIQUE constraint on username
   */
  async createUser(
    username: string,
    password: string,
    email?: string,
    role: UserRole = UserRole.STUDENT
  ): Promise<User> {
    const response = await this.electronAPI.database.createUser({
      username,
      email: email || null,
      password,
      role,
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to create user");
    }

    return response.data as User;
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<User | null> {
    const response = await this.electronAPI.database.getUserById(userId);

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch user");
    }

    const users = response.data as User[];
    return users.length > 0 ? users[0] : null;
  }

  /**
   * Get user by username (primary login identifier)
   * UNIQUE constraint ensures single result
   */
  async getUserByUsername(username: string): Promise<User | null> {
    const response = await this.electronAPI.database.getUserByUsername(
      username
    );

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch user");
    }

    const users = response.data as User[];
    return users.length > 0 ? users[0] : null;
  }

  /**
   * Update user record
   */
  async updateUser(
    userId: string,
    updates: Partial<User>
  ): Promise<User | null> {
    const response = await this.electronAPI.database.query({
      operation: "UPDATE",
      table: "User_Data",
      filter: { id: userId },
      data: updates,
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to update user");
    }

    return this.getUserById(userId);
  }

  /**
   * Delete user (cascades to related records)
   */
  async deleteUser(userId: string): Promise<boolean> {
    const response = await this.electronAPI.database.query({
      operation: "DELETE",
      table: "User_Data",
      filter: { id: userId },
    });

    return response.success;
  }

  /**
   * Get all users with specific role
   */
  async getUsersByRole(role: UserRole): Promise<User[]> {
    const response = await this.electronAPI.database.query({
      operation: "READ",
      table: "User_Data",
      filter: { role },
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch users");
    }

    return response.data as User[];
  }

  // ========================================================================
  // GAME_CONTENT_DATA OPERATIONS
  // ========================================================================

  /**
   * Create game content (admin only)
   */
  async createGameContent(
    adminId: string,
    content: Omit<GameContent, "id" | "created_at" | "updated_at">
  ): Promise<GameContent> {
    const response = await this.electronAPI.database.query({
      operation: "WRITE",
      table: "Game_Content_Data",
      data: { ...content, updated_by_admin_id: adminId },
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to create game content");
    }

    return response.data as GameContent;
  }

  /**
   * Get game content by difficulty
   */
  async getGameContentByDifficulty(
    difficulty: DifficultyLevel
  ): Promise<GameContent[]> {
    const response = await this.electronAPI.database.query({
      operation: "READ",
      table: "Game_Content_Data",
      filter: { difficulty_level: difficulty },
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch game content");
    }

    return response.data as GameContent[];
  }

  /**
   * Get game content by category (STANDARD or SHORTHAND)
   */
  async getGameContentByCategory(
    category: ContentCategory
  ): Promise<GameContent[]> {
    const response = await this.electronAPI.database.query({
      operation: "READ",
      table: "Game_Content_Data",
      filter: { category_type: category },
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch game content");
    }

    return response.data as GameContent[];
  }

  /**
   * Get all game content (with optional difficulty filter)
   */
  async getAllGameContent(
    difficulty?: DifficultyLevel
  ): Promise<GameContent[]> {
    const filter = difficulty ? { difficulty_level: difficulty } : {};

    const response = await this.electronAPI.database.query({
      operation: "READ",
      table: "Game_Content_Data",
      filter,
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch game content");
    }

    return response.data as GameContent[];
  }

  /**
   * Update game content
   */
  async updateGameContent(
    contentId: string,
    updates: Partial<GameContent>
  ): Promise<GameContent | null> {
    const response = await this.electronAPI.database.query({
      operation: "UPDATE",
      table: "Game_Content_Data",
      filter: { id: contentId },
      data: updates,
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to update game content");
    }

    return response.data as GameContent;
  }

  // ========================================================================
  // PERFORMANCE_DATA OPERATIONS
  // ========================================================================

  /**
   * Record student performance metrics
   * Mandatory fields: WPM, accuracy, error_rate (Objective 4)
   */
  async recordPerformance(
    studentId: string,
    metrics: Omit<PerformanceMetrics, "id" | "created_at" | "updated_at">
  ): Promise<PerformanceMetrics> {
    const response = await this.electronAPI.database.recordPerformance({
      ...metrics,
      student_id: studentId,
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to record performance");
    }

    return response.data as PerformanceMetrics;
  }

  /**
   * Get all performance records for student
   */
  async getStudentPerformance(studentId: string): Promise<PerformanceMetrics[]> {
    const response = await this.electronAPI.database.getPerformanceData(
      studentId
    );

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch performance data");
    }

    return response.data as PerformanceMetrics[];
  }

  /**
   * Get average performance metrics for student
   */
  async getAveragePerformance(
    studentId: string
  ): Promise<{
    avgWpm: number;
    avgAccuracy: number;
    avgErrorRate: number;
    totalSessions: number;
    highestScore: number;
  } | null> {
    const records = await this.getStudentPerformance(studentId);

    if (records.length === 0) {
      return null;
    }

    const avgWpm = records.reduce((sum, r) => sum + r.wpm, 0) / records.length;
    const avgAccuracy =
      records.reduce((sum, r) => sum + r.accuracy, 0) / records.length;
    const avgErrorRate =
      records.reduce((sum, r) => sum + r.error_rate, 0) / records.length;
    const highestScore = Math.max(...records.map((r) => r.highest_score));

    return {
      avgWpm,
      avgAccuracy: Math.round(avgAccuracy as any),
      avgErrorRate: Math.round(avgErrorRate),
      totalSessions: records.length,
      highestScore,
    };
  }

  // ========================================================================
  // CLASSROOM_MULTIPLAYER_DATA OPERATIONS
  // ========================================================================

  /**
   * Create multiplayer session
   */
  async createMultiplayerSession(
    teacherId: string,
    studentId: string,
    roomCode: string
  ): Promise<ClassroomMultiplayerSession> {
    const response = await this.electronAPI.database.createMultiplayerSession({
      room_code: roomCode,
      teacher_id: teacherId,
      student_id: studentId,
      match_status: "PENDING",
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to create multiplayer session");
    }

    return response.data as ClassroomMultiplayerSession;
  }

  /**
   * Get multiplayer session by room code
   */
  async getMultiplayerSessionByRoomCode(
    roomCode: string
  ): Promise<ClassroomMultiplayerSession | null> {
    const response = await this.electronAPI.database.getMultiplayerSession(
      roomCode
    );

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch multiplayer session");
    }

    const sessions = response.data as ClassroomMultiplayerSession[];
    return sessions.length > 0 ? sessions[0] : null;
  }

  /**
   * Get all active sessions for teacher
   */
  async getTeacherSessions(teacherId: string): Promise<ClassroomMultiplayerSession[]> {
    const response = await this.electronAPI.database.query({
      operation: "READ",
      table: "Classroom_Multiplayer_Data",
      filter: { teacher_id: teacherId },
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch teacher sessions");
    }

    return response.data as ClassroomMultiplayerSession[];
  }

  /**
   * Update session status
   */
  async updateSessionStatus(
    roomCode: string,
    status: string,
    result?: string
  ): Promise<ClassroomMultiplayerSession | null> {
    const session = await this.getMultiplayerSessionByRoomCode(roomCode);

    if (!session) {
      throw new Error("Session not found");
    }

    const response = await this.electronAPI.database.query({
      operation: "UPDATE",
      table: "Classroom_Multiplayer_Data",
      filter: { id: session.id },
      data: { match_status: status, result: result || null },
    });

    if (!response.success) {
      throw new Error(response.error || "Failed to update session");
    }

    return response.data as ClassroomMultiplayerSession;
  }

  // ========================================================================
  // SETTINGS_DATA OPERATIONS
  // ========================================================================

  /**
   * Get user settings
   */
  async getSettings(userId: string): Promise<UserSettings | null> {
    const response = await this.electronAPI.database.getSettings(userId);

    if (!response.success) {
      throw new Error(response.error || "Failed to fetch settings");
    }

    const settings = response.data as UserSettings[];
    return settings.length > 0 ? settings[0] : null;
  }

  /**
   * Update user settings
   */
  async updateSettings(
    userId: string,
    updates: Partial<UserSettings>
  ): Promise<UserSettings | null> {
    const response = await this.electronAPI.database.updateSettings(
      userId,
      updates
    );

    if (!response.success) {
      throw new Error(response.error || "Failed to update settings");
    }

    return this.getSettings(userId);
  }

  /**
   * Record feedback submission
   */
  async recordFeedback(
    userId: string,
    feedbackText: string
  ): Promise<UserSettings | null> {
    return this.updateSettings(userId, { feedback_text: feedbackText });
  }

  /**
   * Record maintenance audit log
   */
  async recordMaintenanceLog(
    adminId: string,
    logEntry: string
  ): Promise<UserSettings | null> {
    const settings = await this.getSettings(adminId);

    if (!settings) {
      throw new Error("Settings not found for admin");
    }

    const currentLog = settings.maintenance_audit_trail || "";
    const updatedLog =
      currentLog + `\n${new Date().toISOString()}: ${logEntry}`;

    return this.updateSettings(adminId, {
      maintenance_audit_trail: updatedLog,
    });
  }

  // ========================================================================
  // BULK OPERATIONS
  // ========================================================================

  /**
   * Get complete user profile with related data
   */
  async getUserProfile(userId: string): Promise<{
    user: User | null;
    settings: UserSettings | null;
    performance?: PerformanceMetrics[];
  } | null> {
    const user = await this.getUserById(userId);

    if (!user) {
      return null;
    }

    const settings = await this.getSettings(userId);
    const performance =
      user.role === UserRole.STUDENT
        ? await this.getStudentPerformance(userId)
        : undefined;

    return { user, settings, performance };
  }

  /**
   * Check if username is available
   */
  async isUsernameAvailable(username: string): Promise<boolean> {
    try {
      const user = await this.getUserByUsername(username);
      return user === null;
    } catch {
      return false;
    }
  }
}

export const databaseService = DatabaseService.getInstance();
