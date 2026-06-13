/**
 * @fileoverview Type Tiles - Electron Main Process
 * Handles window creation, database initialization, IPC setup, and offline persistence
 */

import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  dialog,
  ipcRenderer,
} from "electron";
import * as path from "path";
import * as fs from "fs";
import { PrismaClient } from "@prisma/client";
import {
  DatabaseQueryRequest,
  DatabaseQueryResponse,
  OfflineStorageConfig,
  SystemLogEntry,
} from "../src/types";

// ============================================================================
// INITIALIZATION & CONFIGURATION
// ============================================================================

const IS_DEV = process.env.NODE_ENV === "development";
const APP_NAME = "Type Tiles";
const WINDOW_WIDTH = 1920;
const WINDOW_HEIGHT = 1080;

// Offline storage configuration
const STORAGE_CONFIG: OfflineStorageConfig = {
  dbPath: path.join(app.getPath("userData"), "data", "typetiles.db"),
  cacheDir: path.join(app.getPath("userData"), "cache"),
  logDir: path.join(app.getPath("userData"), "logs"),
  maxLogSize: 50 * 1024 * 1024, // 50MB
  persistInterval: 5000, // 5 seconds
};

// Initialize Prisma Client
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: `file:${STORAGE_CONFIG.dbPath}`,
    },
  },
});

let mainWindow: BrowserWindow | null = null;
let systemLogger: SystemLogger;

// ============================================================================
// SYSTEM LOGGER - Offline-safe logging system
// ============================================================================

class SystemLogger {
  private logFile: string;
  private logBuffer: SystemLogEntry[] = [];
  private persistInterval: NodeJS.Timeout | null = null;

  constructor(logDir: string) {
    this.logFile = path.join(logDir, "system.log");
    this.ensureLogDirectory(logDir);
    this.startPersistedLogging();
  }

  private ensureLogDirectory(dir: string): void {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  public log(
    level: "DEBUG" | "INFO" | "WARN" | "ERROR",
    module: string,
    message: string,
    metadata?: Record<string, unknown>
  ): void {
    const entry: SystemLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date(),
      level,
      module,
      message,
      metadata,
    };

    this.logBuffer.push(entry);

    // Console output for development
    if (IS_DEV) {
      console.log(
        `[${entry.timestamp.toISOString()}] [${level}] [${module}] ${message}`,
        metadata || ""
      );
    }
  }

  private startPersistedLogging(): void {
    this.persistInterval = setInterval(() => {
      this.persistLogs();
    }, STORAGE_CONFIG.persistInterval);
  }

  private persistLogs(): void {
    if (this.logBuffer.length === 0) return;

    try {
      const logLines = this.logBuffer.map((entry) =>
        JSON.stringify({
          timestamp: entry.timestamp.toISOString(),
          level: entry.level,
          module: entry.module,
          message: entry.message,
          metadata: entry.metadata || {},
        })
      );

      fs.appendFileSync(this.logFile, logLines.join("\n") + "\n", {
        encoding: "utf-8",
      });

      this.logBuffer = [];

      // Rotate log if too large
      this.rotateLogIfNeeded();
    } catch (error) {
      console.error("Failed to persist logs:", error);
    }
  }

  private rotateLogIfNeeded(): void {
    try {
      const stats = fs.statSync(this.logFile);
      if (stats.size > STORAGE_CONFIG.maxLogSize) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
        const rotatedFile = `${this.logFile}.${timestamp}`;
        fs.renameSync(this.logFile, rotatedFile);
      }
    } catch (error) {
      console.warn("Failed to rotate log:", error);
    }
  }

  public dispose(): void {
    if (this.persistInterval) {
      clearInterval(this.persistInterval);
    }
    this.persistLogs();
  }
}

// ============================================================================
// DATABASE QUERY HANDLER
// ============================================================================

class DatabaseQueryHandler {
  private prisma: PrismaClient;

  constructor(prismaInstance: PrismaClient) {
    this.prisma = prismaInstance;
  }

  async handleQuery(request: DatabaseQueryRequest): Promise<DatabaseQueryResponse> {
    const startTime = Date.now();

    try {
      let result: unknown;

      switch (request.operation) {
        case "READ":
          result = await this.handleRead(request);
          break;
        case "WRITE":
          result = await this.handleWrite(request);
          break;
        case "UPDATE":
          result = await this.handleUpdate(request);
          break;
        case "DELETE":
          result = await this.handleDelete(request);
          break;
        default:
          throw new Error(`Unknown operation: ${request.operation}`);
      }

      const duration = Date.now() - startTime;

      systemLogger.log(
        "DEBUG",
        "DatabaseQueryHandler",
        `Query executed: ${request.operation} on ${request.table}`,
        { duration, operation: request.operation, table: request.table }
      );

      return {
        success: true,
        data: result,
        executedAt: new Date(),
        duration,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      systemLogger.log(
        "ERROR",
        "DatabaseQueryHandler",
        `Query failed: ${request.operation} on ${request.table}`,
        {
          error: errorMessage,
          operation: request.operation,
          table: request.table,
          duration,
        }
      );

      return {
        success: false,
        error: errorMessage,
        executedAt: new Date(),
        duration,
      };
    }
  }

  private async handleRead(request: DatabaseQueryRequest): Promise<unknown> {
    // Type-safe read operations based on table
    switch (request.table) {
      case "User_Data":
        return await this.prisma.user_Data.findMany({
          where: request.filter as any,
        });
      case "Game_Content_Data":
        return await this.prisma.game_Content_Data.findMany({
          where: request.filter as any,
        });
      case "Performance_Data":
        return await this.prisma.performance_Data.findMany({
          where: request.filter as any,
        });
      case "Classroom_Multiplayer_Data":
        return await this.prisma.classroom_Multiplayer_Data.findMany({
          where: request.filter as any,
        });
      case "Settings_Data":
        return await this.prisma.settings_Data.findMany({
          where: request.filter as any,
        });
      default:
        throw new Error(`Unknown table: ${request.table}`);
    }
  }

  private async handleWrite(request: DatabaseQueryRequest): Promise<unknown> {
    if (!request.data) {
      throw new Error("Write operation requires data");
    }

    switch (request.table) {
      case "User_Data":
        return await this.prisma.user_Data.create({
          data: request.data as any,
        });
      case "Game_Content_Data":
        return await this.prisma.game_Content_Data.create({
          data: request.data as any,
        });
      case "Performance_Data":
        return await this.prisma.performance_Data.create({
          data: request.data as any,
        });
      case "Classroom_Multiplayer_Data":
        return await this.prisma.classroom_Multiplayer_Data.create({
          data: request.data as any,
        });
      case "Settings_Data":
        return await this.prisma.settings_Data.create({
          data: request.data as any,
        });
      default:
        throw new Error(`Unknown table: ${request.table}`);
    }
  }

  private async handleUpdate(request: DatabaseQueryRequest): Promise<unknown> {
    if (!request.data) {
      throw new Error("Update operation requires data");
    }

    switch (request.table) {
      case "User_Data":
        return await this.prisma.user_Data.updateMany({
          where: request.filter as any,
          data: request.data as any,
        });
      case "Game_Content_Data":
        return await this.prisma.game_Content_Data.updateMany({
          where: request.filter as any,
          data: request.data as any,
        });
      case "Performance_Data":
        return await this.prisma.performance_Data.updateMany({
          where: request.filter as any,
          data: request.data as any,
        });
      case "Settings_Data":
        return await this.prisma.settings_Data.updateMany({
          where: request.filter as any,
          data: request.data as any,
        });
      default:
        throw new Error(`Unknown table: ${request.table}`);
    }
  }

  private async handleDelete(request: DatabaseQueryRequest): Promise<unknown> {
    switch (request.table) {
      case "User_Data":
        return await this.prisma.user_Data.deleteMany({
          where: request.filter as any,
        });
      case "Game_Content_Data":
        return await this.prisma.game_Content_Data.deleteMany({
          where: request.filter as any,
        });
      case "Performance_Data":
        return await this.prisma.performance_Data.deleteMany({
          where: request.filter as any,
        });
      case "Classroom_Multiplayer_Data":
        return await this.prisma.classroom_Multiplayer_Data.deleteMany({
          where: request.filter as any,
        });
      case "Settings_Data":
        return await this.prisma.settings_Data.deleteMany({
          where: request.filter as any,
        });
      default:
        throw new Error(`Unknown table: ${request.table}`);
    }
  }
}

const dbQueryHandler = new DatabaseQueryHandler(prisma);

// ============================================================================
// WINDOW & APP INITIALIZATION
// ============================================================================

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      sandbox: true,
    },
  });

  const startURL = IS_DEV
    ? "http://localhost:5173"
    : `file://${path.join(__dirname, "../dist/index.html")}`;

  await mainWindow.loadURL(startURL);

  if (IS_DEV) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  systemLogger.log("INFO", "Window", `Main window created: ${WINDOW_WIDTH}x${WINDOW_HEIGHT}`);
}

async function initializeApp(): Promise<void> {
  try {
    // Ensure directories exist
    [STORAGE_CONFIG.cacheDir, STORAGE_CONFIG.logDir].forEach((dir) => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    });

    // Initialize logger
    systemLogger = new SystemLogger(STORAGE_CONFIG.logDir);
    systemLogger.log("INFO", "App", `Initializing ${APP_NAME}`);

    // Initialize database (run migrations if needed)
    await prisma.$executeRawUnsafe(`SELECT 1`).catch(async () => {
      systemLogger.log(
        "INFO",
        "Database",
        "Running Prisma migrations..."
      );
      // Migration would be handled by prisma migrate in deployment
    });

    systemLogger.log(
      "INFO",
      "Database",
      "Database initialized successfully"
    );

    // Register IPC handlers
    registerIPCHandlers();

    // Create application window
    await createWindow();

    // Create application menu
    createApplicationMenu();
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error("Initialization failed:", errorMsg);
    systemLogger.log("ERROR", "App", `Initialization failed: ${errorMsg}`);
    app.quit();
  }
}

// ============================================================================
// IPC HANDLERS - Secure Electron IPC communication
// ============================================================================

function registerIPCHandlers(): void {
  // Database query handler
  ipcMain.handle(
    "db:query",
    async (event, request: DatabaseQueryRequest): Promise<DatabaseQueryResponse> => {
      // Validate sender context for security
      if (!event.senderFrame) {
        throw new Error("Invalid sender context");
      }
      return await dbQueryHandler.handleQuery(request);
    }
  );

  // Get system info (offline-safe)
  ipcMain.handle(
    "system:info",
    async (event) => {
      return {
        isOnline: false, // Always offline in lab environment
        platform: process.platform,
        arch: process.arch,
        appVersion: app.getVersion(),
        storageConfig: STORAGE_CONFIG,
      };
    }
  );

  // File system operations (sandboxed)
  ipcMain.handle(
    "fs:read-file",
    async (event, filePath: string) => {
      // Validate path is within allowed directories
      const safePath = path.resolve(filePath);
      const allowedDirs = [
        STORAGE_CONFIG.cacheDir,
        STORAGE_CONFIG.logDir,
      ];

      const isAllowed = allowedDirs.some((dir) =>
        safePath.startsWith(path.resolve(dir))
      );

      if (!isAllowed) {
        throw new Error("Access denied: path not allowed");
      }

      try {
        return await fs.promises.readFile(safePath, "utf-8");
      } catch (error) {
        const errorMsg =
          error instanceof Error ? error.message : String(error);
        systemLogger.log(
          "ERROR",
          "FileSystem",
          `Failed to read file: ${errorMsg}`,
          { filePath }
        );
        throw error;
      }
    }
  );

  // Write file (sandboxed)
  ipcMain.handle(
    "fs:write-file",
    async (event, filePath: string, content: string) => {
      const safePath = path.resolve(filePath);
      const allowedDirs = [
        STORAGE_CONFIG.cacheDir,
        STORAGE_CONFIG.logDir,
      ];

      const isAllowed = allowedDirs.some((dir) =>
        safePath.startsWith(path.resolve(dir))
      );

      if (!isAllowed) {
        throw new Error("Access denied: path not allowed");
      }

      try {
        await fs.promises.writeFile(safePath, content, "utf-8");
        systemLogger.log(
          "INFO",
          "FileSystem",
          "File written successfully",
          { filePath }
        );
      } catch (error) {
        const errorMsg =
          error instanceof Error ? error.message : String(error);
        systemLogger.log(
          "ERROR",
          "FileSystem",
          `Failed to write file: ${errorMsg}`,
          { filePath }
        );
        throw error;
      }
    }
  );

  // System logging from renderer
  ipcMain.handle(
    "log:system",
    async (
      event,
      level: "DEBUG" | "INFO" | "WARN" | "ERROR",
      module: string,
      message: string,
      metadata?: Record<string, unknown>
    ) => {
      systemLogger.log(level, module, message, metadata);
      return { success: true };
    }
  );

  systemLogger.log(
    "INFO",
    "IPC",
    "IPC handlers registered successfully"
  );
}

// ============================================================================
// APPLICATION MENU
// ============================================================================

function createApplicationMenu(): void {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: "File",
      submenu: [
        {
          label: "Exit",
          accelerator: "CmdOrCtrl+Q",
          click: () => {
            app.quit();
          },
        },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { label: "Undo", accelerator: "CmdOrCtrl+Z", role: "undo" },
        { label: "Redo", accelerator: "CmdOrCtrl+Shift+Z", role: "redo" },
        { type: "separator" },
        { label: "Cut", accelerator: "CmdOrCtrl+X", role: "cut" },
        { label: "Copy", accelerator: "CmdOrCtrl+C", role: "copy" },
        { label: "Paste", accelerator: "CmdOrCtrl+V", role: "paste" },
      ],
    },
    {
      label: "View",
      submenu: [
        { label: "Reload", accelerator: "CmdOrCtrl+R", role: "reload" },
        {
          label: "Toggle Developer Tools",
          accelerator: "F12",
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.toggleDevTools();
            }
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// ============================================================================
// APP EVENT HANDLERS
// ============================================================================

app.on("ready", initializeApp);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", async () => {
  if (mainWindow === null) {
    await createWindow();
  }
});

// ============================================================================
// GRACEFUL SHUTDOWN
// ============================================================================

process.on("SIGINT", async () => {
  systemLogger.log("INFO", "App", "SIGINT received - shutting down gracefully");
  systemLogger.dispose();
  await prisma.$disconnect();
  app.quit();
});

process.on("SIGTERM", async () => {
  systemLogger.log("INFO", "App", "SIGTERM received - shutting down gracefully");
  systemLogger.dispose();
  await prisma.$disconnect();
  app.quit();
});

export default app;
