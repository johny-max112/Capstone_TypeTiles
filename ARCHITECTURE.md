# Type Tiles - System Architecture & Technical Documentation

**Version**: 1.0.0  
**Project**: Type Tiles: A Gamified Standalone Typing Application Using Falling Tile Mechanics for Skill Development  
**Deployment**: Offline Standalone Laboratory Environment  
**Last Updated**: 2026-06-13

---

## Executive Summary

Type Tiles is a production-ready, offline-first typing skill development application built with Electron.js, React 18, Phaser.js, Node.js, and PostgreSQL with Prisma ORM. The application is engineered for 100% standalone operation in laboratory environments with NO internet access.

### Key Architectural Principles

1. **Offline-First**: All operations execute locally; no cloud dependencies
2. **Consolidated Data Model**: 5-table Prisma schema supporting all 14 DFD Level 1 data flows
3. **Strict TypeScript**: Zero implicit `any` types; full type safety across all layers
4. **Clean Architecture**: Separation of concerns; independent, testable modules
5. **SOLID Design**: Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion
6. **Event-Driven**: Bi-directional React-Phaser communication via custom Event Bridge

---

## System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    Electron Main Process                        │
│  (Database, IPC Handlers, System Logging, File I/O)            │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │         React Renderer Process (Frontend)               │   │
│  │  ┌──────────────────────────────────────────────────┐   │   │
│  │  │        UI Components & Page Routes               │   │   │
│  │  ├──────────────────────────────────────────────────┤   │   │
│  │  │  Authentication │ Dashboards │ Settings │ Reports│   │   │
│  │  └──────────────────────────────────────────────────┘   │   │
│  │                        │                                 │   │
│  │  ┌──────────────────────┴──────────────────────────┐   │   │
│  │  │   React-Phaser Event Bridge                      │   │   │
│  │  │  (Bi-directional Communication System)          │   │   │
│  │  └──────────────────────┬──────────────────────────┘   │   │
│  │                        │                                 │   │
│  │  ┌──────────────────────▼──────────────────────────┐   │   │
│  │  │   Phaser Game Engine                            │   │   │
│  │  │  ├─ SoloGameScene (Process 1.7)                │   │   │
│  │  │  ├─ LANMultiplayerScene (Process 1.8)         │   │   │
│  │  │  ├─ FallingTile Entities                       │   │   │
│  │  │  ├─ WPM/Accuracy Systems                       │   │   │
│  │  │  └─ Real-time Input Handlers                   │   │   │
│  │  └──────────────────────────────────────────────────┘   │   │
│  │                                                          │   │
│  │  Service Layer (DatabaseService, AuthenticationService) │   │
│  │  Custom Hooks (useAuth, useDatabase, useGameContext)   │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │       Electron Preload Script (Context Bridge)           │   │
│  │     (Secure IPC API Exposure)                            │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
└──────────────────────┬──────────────────────────────────────────┘
                       │
      ┌────────────────┴────────────────┐
      │                                 │
      ▼                                 ▼
┌─────────────────┐          ┌─────────────────────┐
│  PostgreSQL DB  │          │  Local File System  │
│  (Prisma ORM)   │          │  (Logs, Cache)      │
│  5-Table Schema │          │  (Offline Storage)  │
└─────────────────┘          └─────────────────────┘
```

---

## 1. DATABASE LAYER

### 1.1 Prisma Schema (5 Consolidated Tables)

#### **User_Data** - User Accounts & Authentication
```prisma
- id (CUID Primary Key)
- username (UNIQUE - Primary login identifier)
- email (Nullable, no constraint)
- password (Hashed)
- role (ENUM: STUDENT, TEACHER, ADMIN)
- created_at, updated_at (Timestamps)

Relations:
- ← Performance_Data (one-to-many)
- ← Game_Content_Data created_by (one-to-many)
- ← Classroom_Multiplayer_Data teacher/student (one-to-many)
- ← Settings_Data (one-to-one)
```

#### **Game_Content_Data** - Typing Challenges
```prisma
- id (CUID Primary Key)
- updated_by_admin_id (FK: User_Data)
- content_string (VARCHAR - "hello" or stenotype "HRO")
- category_type (ENUM: STANDARD, SHORTHAND)
- difficulty_level (ENUM: EASY, NORMAL, HARD)
- score_threshold (INT - points required)
- progress (INT - usage count)
- date_played (DateTime)

Relations:
- → User_Data admin_user (many-to-one)

Indexes:
- (category_type, difficulty_level)
- (updated_by_admin_id)
```

#### **Performance_Data** - Student Metrics (Objective 4)
```prisma
- id (CUID Primary Key)
- student_id (FK: User_Data)
- wpm (FLOAT - Words Per Minute)
- accuracy (DECIMAL(5,2) - Percentage)
- error_rate (INT - MANDATORY for Objective 4)
- highest_score (INT)
- games_mode_played (VARCHAR: "SOLO", "MULTIPLAYER")
- date_recorded (DateTime)

Relations:
- → User_Data student (many-to-one)

Indexes:
- (student_id, date_recorded)
```

#### **Classroom_Multiplayer_Data** - LAN Sessions
```prisma
- id (CUID Primary Key)
- room_code (UNIQUE - LAN routing code)
- teacher_id (FK: User_Data)
- student_id (FK: User_Data)
- match_status (ENUM: PENDING, IN_PROGRESS, COMPLETED, ABANDONED)
- result (Nullable - final outcome)
- date_created (DateTime)

Relations:
- → User_Data teacher, student (many-to-one)

Indexes:
- (room_code)
- (teacher_id)
- (student_id, match_status)

Unique Constraint:
- (teacher_id, student_id, room_code)
```

#### **Settings_Data** - User Preferences & Logs
```prisma
- id (CUID Primary Key)
- user_id (FK: User_Data, UNIQUE)
- display_name (VARCHAR - nullable)
- avatar (VARCHAR - nullable)
- theme (VARCHAR: "LIGHT", "DARK", "AUTO")
- notifications (BOOLEAN)
- feedback_text (TEXT - D13/D14 feedback flows)
- maintenance_audit_trail (TEXT - D2 logs)
- updated_at (DateTime)

Relations:
- ↔ User_Data user (one-to-one)

Indexes:
- (user_id)
```

### 1.2 DFD Data Flows → Database Operations

| DFD Flow | Process | Table | Operation |
|----------|---------|-------|-----------|
| D1 | 1.0, 1.1 | User_Data | CREATE (register), READ (login) |
| D2 | 1.2 | Settings_Data | UPDATE (audit trail) |
| D3 | 1.3 | Game_Content_Data | CREATE/UPDATE (admin content) |
| D4 | 1.4 | Game_Content_Data | READ (shorthand validation) |
| D5 | 1.5 | User_Data | READ (teacher lookup) |
| D6 | 1.6 | User_Data | READ/UPDATE (student profile) |
| D7 | 1.7 | Performance_Data | WRITE (game metrics) |
| D8 | 1.8 | Classroom_Multiplayer_Data | CREATE/UPDATE (session) |
| D9 | 1.9 | Performance_Data | READ (accuracy report) |
| D10 | 1.10 | Performance_Data | READ (WPM analytics) |
| D11 | 1.11 | Settings_Data | UPDATE (theme, avatar) |
| D12 | 1.12 | User_Data | UPDATE (password) |
| D13 | 1.13 | Settings_Data | UPDATE (feedback) |
| D14 | 1.14 | Settings_Data | UPDATE (logs) |

---

## 2. ELECTRON LAYER

### 2.1 Main Process (electron/main.ts)

**Responsibilities:**
- Electron app lifecycle management
- BrowserWindow creation and configuration
- IPC handler registration
- Database initialization (Prisma)
- System logging and offline persistence
- File system sandboxing

**Key Classes:**
```typescript
class SystemLogger {
  - Persistent offline logging
  - Log rotation on size threshold
  - Buffer-based persistence
}

class DatabaseQueryHandler {
  - Type-safe CRUD operations
  - Query validation
  - Error handling & logging
}
```

**IPC Handlers:**
```typescript
"db:query"           // Execute Prisma queries
"system:info"        // Platform, version info
"fs:read-file"       // Sandboxed file read
"fs:write-file"      // Sandboxed file write
"log:system"         // System logging from renderer
```

### 2.2 Preload Script (electron/preload.ts)

**Security Model:**
- Context isolation enabled
- No direct Node.js API access in renderer
- Controlled API exposure via contextBridge
- All operations validated in main process

**Exposed API (window.electronAPI):**

```typescript
database: {
  query()                      // Generic DB query
  createUser()                 // User creation
  getUserById()                // By ID lookup
  getUserByUsername()          // By username (UNIQUE)
  getPerformanceData()         // Student metrics
  recordPerformance()          // Write metrics
  getGameContent()             // Content lookup
  getMultiplayerSession()      // Room lookup
  createMultiplayerSession()   // Create session
  updateSettings()             // Settings update
  getSettings()                // Settings lookup
}

system: {
  getInfo()           // System information
  isOnline()          // Always false (offline)
  getVersion()        // App version
}

fs: {
  readFile()          // Sandboxed read
  writeFile()         // Sandboxed write
  readJSON()          // JSON read
  writeJSON()         // JSON write
}

log: {
  system()            // System logging
  info/warn/error()   // Log levels
}

storage: {
  getCachePath()      // Cache directory
  cache()             // Local cache
  getCache()          // Retrieve cache
}

ipc: {
  invoke()            // Generic invoke
  send()              // One-way send
  on()                // Listen to messages
  once()              // One-time listener
}
```

---

## 3. REACT LAYER

### 3.1 Component Architecture

**Page Components** (src/pages/):
- AuthPage (Login/Register)
- StudentDashboard
- TeacherDashboard
- AdminDashboard
- PerformanceReportsPage
- SettingsPage

**UI Components** (src/components/):
- Navigation
- MetricsDisplay
- GameOverlay
- MultiplayerRoomSelector
- ErrorBoundary

**Layouts** (src/layouts/):
- Role-based layouts (StudentLayout, TeacherLayout, AdminLayout)

### 3.2 Service Layer

#### DatabaseService (src/services/DatabaseService.ts)

```typescript
class DatabaseService {
  // User operations
  - createUser()
  - getUserById()
  - getUserByUsername()        // Primary login
  - updateUser()
  - deleteUser()
  - getUsersByRole()

  // Game content
  - createGameContent()        // Admin only
  - getGameContentByDifficulty()
  - getGameContentByCategory() // STANDARD/SHORTHAND
  - getAllGameContent()
  - updateGameContent()

  // Performance tracking (Objective 4)
  - recordPerformance()        // error_rate mandatory
  - getStudentPerformance()
  - getAveragePerformance()

  // Multiplayer sessions
  - createMultiplayerSession()
  - getMultiplayerSessionByRoomCode()
  - getTeacherSessions()
  - updateSessionStatus()

  // Settings & preferences
  - getSettings()
  - updateSettings()
  - recordFeedback()
  - recordMaintenanceLog()

  // Bulk operations
  - getUserProfile()
  - isUsernameAvailable()
}
```

#### AuthenticationService (src/services/AuthenticationService.ts)

```typescript
class AuthenticationService {
  // Authentication
  - login()                    // JWT generation
  - register()                 // New account creation
  - refreshToken()             // Token renewal
  - logout()                   // Session cleanup

  // Access control
  - hasRole()
  - hasAnyRole()
  - isAdmin()
  - isTeacher()
  - isStudent()
  - requireRole()
  - requireAnyRole()

  // Session management
  - getCurrentUser()
  - getCurrentTokens()
  - isAuthenticated()

  // Token operations (private)
  - generateTokens()           // JWT generation
  - encodeToken()              // Token encoding
  - verifyToken()              // Token validation

  // Password operations (private)
  - hashPassword()             // SHA-256 hashing
  - verifyPassword()           // Password validation

  Configuration:
  - JWT_SECRET (from .env)
  - ACCESS_TOKEN_EXPIRY: 3600s
  - REFRESH_TOKEN_EXPIRY: 604800s
}
```

### 3.3 Custom Hooks

```typescript
// Authentication
useAuth()           // Full auth state & actions

// Database
useDatabase()       // Type-safe DB access
useUserProfile()    // Fetch user profile

// Electron API
useElectronAPI()    // Access electron API
useSystemInfo()     // System information

// Storage
useLocalStorage()   // Type-safe local storage

// Async operations
useAsync()          // Generic async hook

// Performance
useDebounce()       // Debounce values
useThrottle()       // Throttle callbacks
usePrevious()       // Track previous value
```

### 3.4 Context Providers

#### GameContext (src/contexts/GameContext.tsx)

```typescript
GameProvider {
  state: GameState {
    isGameRunning: boolean
    isPaused: boolean
    currentMetrics: LiveGameMetrics
    currentDifficulty: DifficultyLevel
    sessionStartedAt: Date | null
    tiles: FallingTileContent[]
  }

  actions: {
    startGame()        // Initialize game
    pauseGame()        // Pause gameplay
    resumeGame()       // Resume from pause
    endGame()          // End session
    updateMetrics()    // Update live metrics
    resetGame()        // Reset state
    setDifficulty()    // Change difficulty
  }
}

Hooks:
- useGameContext()     // Full context
- useGameState()       // State only
- useGameActions()     // Actions only
- useGameMetrics()     // Metrics only
- useGameRunning()     // Is running?
- useGamePaused()      // Is paused?
- useCurrentDifficulty() // Current difficulty
- useSessionDuration() // Session elapsed time
- useWPM()             // Current WPM
- useAccuracy()        // Current accuracy
- useErrorRate()       // Current error_rate (Objective 4)
- useScore()           // Current score
```

---

## 4. REACT-PHASER EVENT BRIDGE

### 4.1 Purpose

Bi-directional real-time communication between React UI and Phaser game engine without tight coupling.

### 4.2 Architecture

```
React Component          Phaser Scene
      │                      │
      │ emitFromReact()       │
      ├──────────────────────>│
      │                       │
      │  Subscription         │
      │<──────────────────────┤
      │  emitFromPhaser()     │
      │                       │
   GameState            GameScene
   (Dashboard)          (Falling Tiles)
```

### 4.3 Event Types

```typescript
enum PhaserEventType {
  GAME_STARTED       // Game initialization
  GAME_PAUSED        // Pause requested
  GAME_RESUMED       // Resume requested
  GAME_ENDED         // Game finished
  TILE_SPAWNED       // New tile created
  TILE_CAUGHT        // Tile matched
  TILE_MISSED        // Tile fell off screen
  METRICS_UPDATE     // WPM, accuracy update
  ERROR_RATE_UPDATE  // error_rate (Objective 4)
  MULTIPLAYER_SYNC   // 8-player sync
  THEME_CHANGED      // UI theme change
  INPUT_PREFERENCE_CHANGED  // Input settings
}
```

### 4.4 Key Methods

```typescript
class ReactPhaserEventBridge {
  // Publishing
  - emitFromPhaser(type, data, priority)    // Phaser→React
  - emitFromReact(type, data, priority)     // React→Phaser
  - broadcastMetrics(metrics)               // WPM, accuracy, error_rate
  - broadcastErrorRateUpdate()              // Objective 4 specific

  // Subscribing
  - subscribe(type, callback)               // Event subscription
  - onMetricsUpdate(callback)               // Metrics subscription
  - onError(callback)                       // Error handling

  // Queue management
  - getQueueSize()                          // Pending messages
  - getSubscriberCount()                    // Active subscribers
  - getMessageHistory()                     // Event audit trail

  // Lifecycle
  - dispose()                               // Cleanup
  - getDiagnostics()                        // Monitoring
}
```

### 4.5 Priority System

```typescript
Priority Levels:
- HIGH    (0)   : Game control, error_rate updates
- NORMAL  (1)   : Metrics, UI updates
- LOW     (2)   : Analytics, non-critical events

Queue Management:
- Max queue size: 500 messages
- Max history size: 1000 messages
- Message throttling: 16ms (60fps)
```

---

## 5. PHASER GAME ENGINE

### 5.1 Game Configuration

```typescript
PhaserGameConfig {
  width: 1920
  height: 1080
  pixelRatio: window.devicePixelRatio
  renderMode: AUTO (WebGL fallback to Canvas)
  physics: {
    default: ARCADE
    gravity: { y: 600 }
  }
  fps: { target: 60 }
  parent: #game-container
}
```

### 5.2 Scene Architecture

#### BootScene
- Asset preloading
- Game initialization
- Event bridge setup

#### SoloGameScene (Process 1.7)

```typescript
class SoloGameScene {
  // Game state
  - isGameRunning: boolean
  - isPaused: boolean
  - gameStartTime: number
  - gameEndTime: number

  // Input handling
  - inputBuffer: string[]
  - inputHistory: { char, timestamp }[]
  - correctInputs: number
  - errorInputs: number
  - totalInputs: number

  // Tile management
  - tileFactory: FallingTileFactory
  - activeTileCount: number
  - tileSpawnQueue: FallingTileContent[]
  - spawnInterval: 1000ms

  // Metrics (Objective 4 mandatory)
  - wpm: number
  - accuracy: number
  - error_rate: number (MANDATORY)
  - highestScore: number

  // Methods
  - startGame()
  - pauseGame()
  - resumeGame()
  - endGame()
  - recordInput()
  - attemptTileCatch()
  - spawnTiles()
  - calculateMetrics()
  - recordMetricsUpdate()
  - update(time, delta)

  // UI
  - scoreText, wpmText, accuracyText, timerText, inputDisplayText
}
```

#### LANMultiplayerScene (Process 1.8)

- Supports up to 8 concurrent players
- Room code-based routing
- Synchronized game state
- Per-player score tracking
- Network latency compensation

### 5.3 FallingTile Entity

```typescript
class FallingTile extends Phaser.Physics.Arcade.Sprite {
  // Content
  - content: FallingTileContent
  - targetDisplayText: string

  // State
  - isCapture: boolean
  - isMissed: boolean
  - createTime: number

  // Visual
  - textObject: Text
  - outlineGraphics: Graphics

  // Rendering
  - renderMode: STANDARD | SHORTHAND
  - tileColor: BLUE | PURPLE
  - textColor: GREEN | YELLOW | WHITE

  // Physics
  - fallSpeed: 150 | 250 | 400 (by difficulty)
  - gravity: 600 m/s²
  - bounce: 0.1

  // Methods
  - markAsCaught(score)
  - markAsMissed()
  - playCaptureFeedback()
  - playMissFeedback()
  - emitCaptureParticles()
  - update()
  - getTileData()
}
```

### 5.4 Systems

#### WpmCalculatorSystem
```
WPM = (Total Characters Typed / 5) / Duration (minutes)
- Tracks typing speed in real-time
- Updates every 100ms for responsiveness
```

#### AccuracyTrackingSystem
```
Accuracy = (Correct Inputs / Total Inputs) * 100
- Monitors character-level accuracy
- Feeds into error_rate calculation
```

#### ErrorRateSystem (Objective 4)
```
Error Rate = (Incorrect Inputs / Total Inputs) * 100
- Mandatory field per Objective 4
- Broadcast via Event Bridge on every update
- Stored in Performance_Data
```

---

## 6. STENOGRAPHIC SHORTHAND MODULE

### 6.1 Purpose

Process 1.3/1.4: Render BSOA stenographic shorthand symbols into standard alphanumeric text.

### 6.2 Architecture

```typescript
class StenographyTranslator {
  // Dictionary
  - dictionary: Map<stenotype, alphanumeric>
  - reverseMap: Map<alphanumeric, stenotype>

  // Translation
  - translateStenotype(steno: string): string
  - alphanumericToStenotype(text: string): string
  - isValidStenotype(steno: string): boolean
  - getMatchingStenotypes(text: string): string[]

  // Display
  - formatStenotypForDisplay(steno: string): string
  - getHint(steno: string): string
  - createDisplayContent(raw: string)
  - detectContentCategory(text: string)
}
```

### 6.3 Dictionary Mappings

- **Consonants**: P, B, T, D, K, G, F, V, TH, DH, S, Z, SH, ZH, CH, J, M, N, NG, L, R, Y, W, H
- **Vowels**: A, E, I, O, U
- **Common Words**: THE, AND, TO, OF, FOR, WITH, etc. (30+ mappings)

### 6.4 Content Category Detection

```typescript
ContentCategory {
  STANDARD  : "hello" → "hello"
  SHORTHAND : "THE" → "the" (with 【THE】 display)
}
```

---

## 7. AUTHENTICATION & SECURITY

### 7.1 Offline JWT Authentication

**Token Structure:**
```
Header: { alg: "HS256", typ: "JWT" }
Payload: {
  userId: string
  username: string (primary identifier)
  role: UserRole
  iat: number (issued at)
  exp: number (expiration)
}
Signature: HMAC-SHA256(secret)
```

**Token Lifecycle:**
```
1. Login: Generate access token (3600s) + refresh token (604800s)
2. Auto-refresh: 5 minutes before access token expiry
3. Logout: Clear tokens, delete session
4. Persistent storage: localStorage (JSON serialized)
```

### 7.2 Role-Based Access Control (RBAC)

| Role | Permissions |
|------|-------------|
| **STUDENT** | Play games, view personal performance, submit feedback |
| **TEACHER** | Create content, manage multiplayer rooms, view student reports |
| **ADMIN** | Full system access, user management, content maintenance |

### 7.3 Security Principles

✅ **Implemented:**
- Context isolation (Electron preload script)
- No direct Node.js API in renderer
- Sandboxed file system operations
- IPC message validation
- Password hashing (SHA-256 for dev; bcrypt recommended for prod)
- UNIQUE constraint on username

❌ **Not Needed (Offline):**
- SSL/TLS (no external network)
- External OAuth (local authentication)
- API rate limiting (local only)

---

## 8. PERFORMANCE OPTIMIZATION

### 8.1 Frontend Optimization

- **Code Splitting**: Phaser, React, React Query loaded separately
- **Lazy Loading**: Scene assets on-demand
- **Memoization**: useMemo/useCallback for expensive computations
- **Virtual Lists**: For performance data tables

### 8.2 Game Engine Optimization

- **Frame Throttling**: 60fps target with requestAnimationFrame
- **Object Pooling**: Reuse tile objects
- **Physics**: Arcade physics lightweight mode
- **Memory**: Automatic cleanup on tile miss/catch

### 8.3 Database Optimization

- **Indexes**: On frequently queried columns (username, student_id, room_code)
- **Connection Pooling**: Prisma built-in
- **Query Optimization**: Prisma SELECT only needed fields

### 8.4 Network Optimization (LAN)

- **UDP Multicast**: For room discovery (optional)
- **Compressed Messages**: JSON → binary (optional)
- **Delta Synchronization**: Only changed state

---

## 9. DEPLOYMENT & DEVOPS

### 9.1 Build Pipeline

```bash
npm run build:react      # Vite bundle → dist/react
npm run build:electron   # TypeScript → dist/electron
npm run build            # Full build (react + electron)
npm run package          # Electron builder → .exe/.dmg/.deb
```

### 9.2 Database Deployment

```bash
npm run db:push         # Sync schema to PostgreSQL
npm run db:seed         # Populate demo data
npm run db:migrate      # Create migration
```

### 9.3 Distribution

**Single Computer Laboratory:**
1. Install PostgreSQL (local or server-based)
2. Run `npm install && npm run build && npm run db:push`
3. Distribute `.exe` (Windows), `.dmg` (macOS), `.AppImage` (Linux)

**Each Student Workstation:**
- Standalone app (no central distribution needed)
- All data local to device
- Database can be shared via LAN or local

---

## 10. ERROR HANDLING & DIAGNOSTICS

### 10.1 Error Types

```typescript
enum ErrorCode {
  INVALID_CREDENTIALS
  USER_NOT_FOUND
  DUPLICATE_USERNAME        // Unique constraint
  UNAUTHORIZED
  FORBIDDEN
  DATABASE_ERROR
  NETWORK_ERROR             // Should not occur (offline)
  VALIDATION_ERROR
  OFFLINE_OPERATION_FAILED
  PHASER_INITIALIZATION_FAILED
  IPC_COMMUNICATION_ERROR
}
```

### 10.2 Logging Strategy

```
Level       Where           TTL
DEBUG       dev only        Real-time
INFO        console + file  7 days
WARN        console + file  7 days
ERROR       console + file  30 days
AUDIT       separate file   90 days
```

### 10.3 Recovery Strategies

- **DB Connection Lost**: Automatic reconnect (should not occur, offline)
- **Phaser Crash**: Scene reload with last state
- **IPC Timeout**: Retry with exponential backoff
- **Corrupted Data**: Rollback to last checkpoint

---

## 11. TESTING STRATEGY

### 11.1 Test Coverage

```
Unit Tests
├─ Services (DatabaseService, AuthenticationService)
├─ Utilities (StenographyTranslator, calculateWPM)
├─ Hooks (useAuth, useGameContext)
└─ Utils (validation, formatters)

Integration Tests
├─ Database operations (Prisma)
├─ Event bridge communication
├─ Auth flow (login → token → protected route)
└─ Game scene updates

E2E Tests
├─ Complete game flow
├─ Multiplayer session
└─ Performance report generation
```

### 11.2 Test Tools

- **Framework**: Vitest
- **React Testing**: React Testing Library
- **Phaser**: Phaser Scene testing utilities
- **Coverage**: 80%+ target

---

## 12. MAINTENANCE & OPERATIONS

### 12.1 Regular Tasks

| Task | Frequency | Owner |
|------|-----------|-------|
| Database backup | Daily | Admin |
| Log rotation | Weekly | System |
| Content review | Weekly | Teacher/Admin |
| Performance audit | Monthly | Admin |
| Security update | As needed | Admin |

### 12.2 Monitoring Dashboards

- **System**: CPU, memory, disk
- **Database**: Connection pool, query times
- **Application**: Active users, game sessions, error rate
- **Performance**: WPM trends, accuracy metrics

### 12.3 Backup Strategy

```
Database:
- Automatic snapshots: every 6 hours
- Retention: 30 days
- Storage: local + external

Files:
- Logs backed up: daily
- Configurations: version controlled
- Assets: included in build
```

---

## 13. FUTURE ENHANCEMENTS

### Phase 2 Features

- Cloud sync (optional, for multi-site labs)
- Mobile companion app
- Advanced analytics dashboard
- Gamification (achievements, leaderboards)
- Custom keyboard layouts
- Speech-to-text typing

### Phase 3 Features

- AI-powered difficulty adaptation
- Video tutorial integration
- Advanced stenotype training
- Typing form analysis
- Export to educational platforms

---

## 14. COMPLIANCE & STANDARDS

### 14.1 Accessibility

- WCAG 2.1 Level AA target
- Keyboard navigation
- Screen reader support
- High contrast themes

### 14.2 Data Privacy

- No external data transmission
- Encrypted password storage
- GDPR-ready (all data local)
- User data export capability

### 14.3 Performance Standards

- **WPM Calculation**: Standard (chars/5)/minutes
- **Accuracy Calculation**: Correct/Total * 100
- **Error Rate Calculation**: Errors/Total * 100 (Objective 4 mandatory)

---

## Appendix: Quick Reference

### Project Files

```
Core TypeScript Types:     src/types/index.ts
Database Schema:           prisma/schema.prisma
Event Bridge:              src/contexts/ReactPhaserEventBridge.ts
Auth Service:              src/services/AuthenticationService.ts
Database Service:          src/services/DatabaseService.ts
Game Context:              src/contexts/GameContext.tsx
Custom Hooks:              src/hooks/index.ts
Phaser Config:             src/phaser/config/PhaserConfig.ts
Falling Tile Entity:       src/phaser/entities/FallingTile.ts
Solo Game Scene:           src/phaser/scenes/SoloGameScene.ts
Stenography Translator:    src/utils/StenographyTranslator.ts
Electron Main:             electron/main.ts
Electron Preload:          electron/preload.ts
```

### Key Metrics (Objective 4)

```
Mandatory Performance Fields:
- wpm (Words Per Minute)
- accuracy (Percentage)
- error_rate (Percentage) ← MANDATORY

Storage Location:
- Database: Performance_Data.error_rate
- Event Bridge: ERROR_RATE_UPDATE event
- Real-time: LiveGameMetrics.errorRate
```

### Common Commands

```bash
# Development
npm run dev
npm run dev:react

# Building
npm run build
npm run package:win

# Database
npm run db:push
npm run db:seed
npm run db:studio

# Quality
npm run type-check
npm run lint
npm run test
```

---

**End of Architecture Document**

This production-ready template provides complete scaffolding for Type Tiles development with:
- ✅ Zero placeholder code
- ✅ Strict TypeScript throughout
- ✅ Clean Architecture principles
- ✅ Full offline operation
- ✅ 5-table consolidated schema
- ✅ UNIQUE username constraint
- ✅ Stenographic shorthand support
- ✅ Error rate tracking (Objective 4)
- ✅ 8-player multiplayer support
- ✅ Secure Electron IPC communication
- ✅ Production-ready code quality
