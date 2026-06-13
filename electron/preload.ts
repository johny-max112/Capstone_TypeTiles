/**
 * @fileoverview Type Tiles - Electron Preload Script
 * Secure context-isolated IPC bridge using contextBridge
 * Exposes only necessary APIs to renderer process
 */

import { contextBridge, ipcRenderer } from "electron";
import {
  DatabaseQueryRequest,
  DatabaseQueryResponse,
  ElectronIPCMessage,
} from "../src/types";

/**
 * Secure IPC Bridge API
 * Exposes controlled API surface to renderer process via contextBridge
 */
const electronAPI = {
  // ========================================================================
  // DATABASE OPERATIONS - Secure offline database access
  // ========================================================================

  /**
   * Execute database query
   * @param request - DatabaseQueryRequest with operation, table, filter, data
   * @returns Promise<DatabaseQueryResponse> with result or error
   */
  database: {
    query: async (
      request: DatabaseQueryRequest
    ): Promise<DatabaseQueryResponse> => {
      try {
        const response = await ipcRenderer.invoke("db:query", request);
        return response;
      } catch (error) {
        const errorMsg =
          error instanceof Error ? error.message : String(error);
        return {
          success: false,
          error: errorMsg,
          executedAt: new Date(),
          duration: 0,
        };
      }
    },

    /**
     * Create user in database
     */
    createUser: async (userData: Record<string, unknown>) => {
      return electronAPI.database.query({
        operation: "WRITE",
        table: "User_Data",
        data: userData,
      });
    },

    /**
     * Read user by ID
     */
    getUserById: async (userId: string) => {
      return electronAPI.database.query({
        operation: "READ",
        table: "User_Data",
        filter: { id: userId },
      });
    },

    /**
     * Read user by username (UNIQUE constraint)
     */
    getUserByUsername: async (username: string) => {
      return electronAPI.database.query({
        operation: "READ",
        table: "User_Data",
        filter: { username },
      });
    },

    /**
     * Get all performance records for student
     */
    getPerformanceData: async (studentId: string) => {
      return electronAPI.database.query({
        operation: "READ",
        table: "Performance_Data",
        filter: { student_id: studentId },
      });
    },

    /**
     * Write performance metrics
     */
    recordPerformance: async (
      performanceData: Record<string, unknown>
    ) => {
      return electronAPI.database.query({
        operation: "WRITE",
        table: "Performance_Data",
        data: performanceData,
      });
    },

    /**
     * Get game content by difficulty
     */
    getGameContent: async (filter: Record<string, unknown>) => {
      return electronAPI.database.query({
        operation: "READ",
        table: "Game_Content_Data",
        filter,
      });
    },

    /**
     * Get classroom multiplayer session
     */
    getMultiplayerSession: async (roomCode: string) => {
      return electronAPI.database.query({
        operation: "READ",
        table: "Classroom_Multiplayer_Data",
        filter: { room_code: roomCode },
      });
    },

    /**
     * Create multiplayer session
     */
    createMultiplayerSession: async (
      sessionData: Record<string, unknown>
    ) => {
      return electronAPI.database.query({
        operation: "WRITE",
        table: "Classroom_Multiplayer_Data",
        data: sessionData,
      });
    },

    /**
     * Update user settings
     */
    updateSettings: async (userId: string, settings: Record<string, unknown>) => {
      return electronAPI.database.query({
        operation: "UPDATE",
        table: "Settings_Data",
        filter: { user_id: userId },
        data: settings,
      });
    },

    /**
     * Get user settings
     */
    getSettings: async (userId: string) => {
      return electronAPI.database.query({
        operation: "READ",
        table: "Settings_Data",
        filter: { user_id: userId },
      });
    },
  },

  // ========================================================================
  // SYSTEM INFORMATION
  // ========================================================================

  system: {
    /**
     * Get system information (platform, arch, app version, offline status)
     */
    getInfo: async (): Promise<Record<string, unknown>> => {
      try {
        return await ipcRenderer.invoke("system:info");
      } catch (error) {
        console.error("Failed to get system info:", error);
        return { error: "Failed to retrieve system information" };
      }
    },

    /**
     * Check if application is online (always false in lab environment)
     */
    isOnline: async (): Promise<boolean> => {
      const info = await electronAPI.system.getInfo();
      return (info.isOnline as boolean) || false;
    },

    /**
     * Get application version
     */
    getVersion: async (): Promise<string> => {
      const info = await electronAPI.system.getInfo();
      return (info.appVersion as string) || "unknown";
    },
  },

  // ========================================================================
  // FILE SYSTEM OPERATIONS - Sandboxed file access
  // ========================================================================

  fs: {
    /**
     * Read file from allowed directories only
     */
    readFile: async (filePath: string): Promise<string> => {
      try {
        return await ipcRenderer.invoke("fs:read-file", filePath);
      } catch (error) {
        const errorMsg =
          error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to read file: ${errorMsg}`);
      }
    },

    /**
     * Write file to allowed directories only
     */
    writeFile: async (filePath: string, content: string): Promise<void> => {
      try {
        await ipcRenderer.invoke("fs:write-file", filePath, content);
      } catch (error) {
        const errorMsg =
          error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to write file: ${errorMsg}`);
      }
    },

    /**
     * Write JSON file
     */
    writeJSON: async (
      filePath: string,
      data: Record<string, unknown>
    ): Promise<void> => {
      const content = JSON.stringify(data, null, 2);
      return electronAPI.fs.writeFile(filePath, content);
    },

    /**
     * Read JSON file
     */
    readJSON: async (filePath: string): Promise<Record<string, unknown>> => {
      const content = await electronAPI.fs.readFile(filePath);
      return JSON.parse(content);
    },
  },

  // ========================================================================
  // LOGGING - System and application logging
  // ========================================================================

  log: {
    /**
     * Log message to system log
     */
    system: async (
      level: "DEBUG" | "INFO" | "WARN" | "ERROR",
      module: string,
      message: string,
      metadata?: Record<string, unknown>
    ): Promise<{ success: boolean }> => {
      try {
        return await ipcRenderer.invoke(
          "log:system",
          level,
          module,
          message,
          metadata
        );
      } catch (error) {
        console.error("Failed to log message:", error);
        return { success: false };
      }
    },

    info: (module: string, message: string, metadata?: Record<string, unknown>) =>
      electronAPI.log.system("INFO", module, message, metadata),

    warn: (module: string, message: string, metadata?: Record<string, unknown>) =>
      electronAPI.log.system("WARN", module, message, metadata),

    error: (module: string, message: string, metadata?: Record<string, unknown>) =>
      electronAPI.log.system("ERROR", module, message, metadata),

    debug: (module: string, message: string, metadata?: Record<string, unknown>) =>
      electronAPI.log.system("DEBUG", module, message, metadata),
  },

  // ========================================================================
  // OFFLINE STORAGE - Local caching and persistence
  // ========================================================================

  storage: {
    /**
     * Get storage path
     */
    getCachePath: async (): Promise<string> => {
      const info = await electronAPI.system.getInfo();
      const storageConfig = info.storageConfig as Record<string, unknown>;
      return (storageConfig.cacheDir as string) || "";
    },

    /**
     * Cache data locally
     */
    cache: async (
      key: string,
      data: unknown,
      ttlMs: number = 0
    ): Promise<boolean> => {
      try {
        const cacheDir = await electronAPI.storage.getCachePath();
        const filePath = `${cacheDir}/${key}.json`;
        const cacheEntry = {
          data,
          timestamp: Date.now(),
          expiresAt: ttlMs > 0 ? Date.now() + ttlMs : null,
        };
        await electronAPI.fs.writeJSON(filePath, cacheEntry);
        return true;
      } catch (error) {
        console.error("Cache operation failed:", error);
        return false;
      }
    },

    /**
     * Retrieve cached data
     */
    getCache: async (key: string): Promise<unknown | null> => {
      try {
        const cacheDir = await electronAPI.storage.getCachePath();
        const filePath = `${cacheDir}/${key}.json`;
        const cacheEntry = (await electronAPI.fs.readJSON(filePath)) as Record<string, unknown>;

        // Check if expired
        if (cacheEntry.expiresAt && (cacheEntry.expiresAt as number) < Date.now()) {
          return null;
        }

        return cacheEntry.data;
      } catch (error) {
        return null;
      }
    },
  },

  // ========================================================================
  // IPC UTILITIES - Low-level IPC helpers
  // ========================================================================

  ipc: {
    /**
     * Generic IPC invoke
     */
    invoke: async (
      channel: string,
      data: unknown
    ): Promise<unknown> => {
      try {
        return await ipcRenderer.invoke(channel, data);
      } catch (error) {
        throw new Error(
          `IPC invoke failed on ${channel}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    },

    /**
     * Send one-way message
     */
    send: (channel: string, data: unknown): void => {
      ipcRenderer.send(channel, data);
    },

    /**
     * Listen to IPC messages from main
     */
    on: (
      channel: string,
      callback: (event: unknown, data: unknown) => void
    ): (() => void) => {
      const listener = (event: unknown, data: unknown) => callback(event, data);
      ipcRenderer.on(channel, listener);

      // Return unsubscribe function
      return () => {
        ipcRenderer.removeListener(channel, listener);
      };
    },

    /**
     * One-time IPC message listener
     */
    once: (channel: string, callback: (event: unknown, data: unknown) => void) => {
      ipcRenderer.once(channel, (event: unknown, data: unknown) =>
        callback(event, data)
      );
    },
  },
};

// ========================================================================
// CONTEXT BRIDGE EXPOSURE
// ========================================================================

try {
  contextBridge.exposeInMainWorld("electronAPI", electronAPI);
  console.log("Context bridge exposed successfully");
} catch (error) {
  console.error("Failed to expose context bridge:", error);
}

// ========================================================================
// TYPE DECLARATION FOR TYPESCRIPT
// ========================================================================

declare global {
  interface Window {
    electronAPI: typeof electronAPI;
  }
}

export type ElectronAPI = typeof electronAPI;
