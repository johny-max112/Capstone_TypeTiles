# Type Tiles: Gamified Standalone Typing Application

A production-ready Electron.js + React + Phaser.js application for offline typing skill development with stenographic shorthand support.

## Project Overview

Type Tiles is a gamified typing application designed for deployment in laboratory environments with no internet access. It features:

- **Offline-First Architecture**: 100% standalone operation without network dependencies
- **Falling Tile Mechanics**: Phaser.js-based game with dynamic difficulty scaling
- **Stenographic Shorthand Support**: BSOA stenographic shorthand rendering alongside standard text
- **Multi-Player LAN Support**: Up to 8 concurrent players in classroom environments
- **Comprehensive Analytics**: WPM tracking, accuracy metrics, and error rate monitoring (Objective 4)
- **Role-Based Access Control**: Student, Teacher, and Administrator roles with distinct permissions
- **Secure Offline Authentication**: JWT-based authentication without external services

## Tech Stack

- **Frontend**: React 18+, TypeScript, Vite, Tailwind CSS, React Router
- **Game Engine**: Phaser.js 3.60+
- **Desktop**: Electron.js with secure IPC and context isolation
- **Backend**: Node.js, Express.js, TypeScript
- **Database**: PostgreSQL + Prisma ORM
- **Build**: Vite (React), TypeScript (Electron)
- **Package Manager**: npm 10+

## Project Structure

```
type-tiles/
├── src/
│   ├── components/          # React UI components
│   ├── pages/               # Page components (auth, dashboards, reports)
│   ├── layouts/             # Layout templates (Admin, Teacher, Student)
│   ├── hooks/               # Custom React hooks
│   ├── services/            # Business logic & database access
│   ├── contexts/            # React contexts & event bridges
│   ├── routes/              # Route definitions
│   ├── types/               # TypeScript type definitions
│   ├── utils/               # Utility functions
│   ├── assets/              # Static assets (CSS, images)
│   └── phaser/              # Phaser game engine code
│       ├── config/          # Phaser configuration
│       ├── scenes/          # Game scenes (Solo, Multiplayer, etc.)
│       ├── entities/        # Game objects (FallingTile, etc.)
│       ├── systems/         # Game systems (WPM, accuracy tracking)
│       ├── managers/        # Asset/event managers
│       └── ui/              # Game UI elements
├── electron/                # Electron main process
│   ├── main.ts              # Main process entry
│   └── preload.ts           # Secure preload script
├── prisma/
│   └── schema.prisma        # Database schema
├── server/                  # Optional backend server
├── dist/                    # Build output
├── vite.config.ts           # Vite configuration
├── tsconfig.json            # TypeScript configuration
├── package.json             # Dependencies & scripts
└── README.md                # This file
```

## 5-Table Database Schema

The system uses exactly 5 consolidated tables via Prisma ORM:

### 1. **User_Data**
- `id`, `username` (UNIQUE), `email` (nullable), `password`, `role`, `created_at`, `updated_at`
- Stores all user accounts and authentication data

### 2. **Game_Content_Data**
- `id`, `updated_by_admin_id`, `content_string`, `category_type` (STANDARD/SHORTHAND), `difficulty_level` (EASY/NORMAL/HARD), `score_threshold`, `progress`, `date_played`
- Manages typing challenges and content

### 3. **Performance_Data**
- `id`, `student_id`, `wpm`, `accuracy`, `error_rate` (mandatory), `highest_score`, `games_mode_played`, `date_recorded`
- Tracks student metrics (Objective 4 compliance)

### 4. **Classroom_Multiplayer_Data**
- `id`, `room_code` (UNIQUE), `teacher_id`, `student_id`, `match_status`, `result`, `date_created`
- Manages LAN multiplayer sessions for up to 8 players

### 5. **Settings_Data**
- `id`, `user_id`, `display_name`, `avatar`, `theme`, `notifications`, `feedback_text`, `maintenance_audit_trail`, `updated_at`
- Stores user preferences and system logs

## Key Features

### React-Phaser Event Bridge
A bi-directional communication system enabling real-time synchronization between React components and the Phaser game engine:

```typescript
import { getEventBridge } from "@contexts/ReactPhaserEventBridge";

const bridge = getEventBridge();
bridge.subscribe("METRICS_UPDATE", (payload) => {
  console.log(`WPM: ${payload.data.wpm}, Accuracy: ${payload.data.accuracy}`);
});

bridge.broadcastMetrics({
  wpm: 65,
  accuracy: 92.5,
  errorRate: 7,
  // ...
});
```

### Electron IPC Bridge
Secure offline-safe communication via Electron's context-isolated preload script:

```typescript
const result = await window.electronAPI.database.getUserByUsername("student1");
```

### Stenographic Shorthand Support
Game content dynamically renders both standard alphanumeric and BSOA stenographic symbols based on `category_type`:

```typescript
interface FallingTileContent {
  id: string;
  displayString: string;      // "hello" or "HRO" (shorthand)
  renderMode: ContentCategory; // STANDARD or SHORTHAND
  difficulty: DifficultyLevel;
  scoreValue: number;
}
```

### Role-Based Access Control
Three distinct roles with hierarchical permissions:

- **STUDENT**: Play games, view performance, submit feedback
- **TEACHER**: Create game content, manage classroom sessions, view student reports
- **ADMIN**: Full system maintenance, user management, content administration

## Getting Started

### Prerequisites

- Node.js 18+ and npm 10+
- PostgreSQL 14+ (or SQLite for development)
- Python 3.8+ (for Prisma setup)

### Installation

1. **Clone and setup**:
   ```bash
   git clone <repository-url>
   cd type-tiles
   npm install
   ```

2. **Configure environment**:
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your database URL
   ```

3. **Initialize database**:
   ```bash
   npm run db:push
   npm run db:seed  # Optional: seed demo data
   ```

4. **Run development environment**:
   ```bash
   npm run dev
   ```

   This will:
   - Start Vite dev server (React) on `http://localhost:5173`
   - Start Electron app connected to React dev server
   - Enable hot module reloading

### Development Commands

```bash
# Development with live reload
npm run dev

# React-only development (useful for UI work)
npm run dev:react

# Build for production
npm run build

# Run tests
npm run test
npm run test:ui

# Type checking
npm run type-check

# Linting
npm run lint

# Database operations
npm run db:push        # Sync schema to database
npm run db:migrate     # Create migration
npm run db:studio      # Open Prisma Studio
npm run db:seed        # Seed demo data

# Package application
npm run package        # Package for current platform
npm run package:win    # Windows
npm run package:mac    # macOS
npm run package:linux  # Linux
```

## Authentication & Security

### Offline JWT Authentication

The system uses JWT tokens for stateless authentication without external services:

```typescript
import { useAuth } from "@hooks";

function LoginPage() {
  const { login, error } = useAuth();

  const handleLogin = async (username: string, password: string) => {
    try {
      const { user, tokens } = await login(username, password);
      // Auto-redirects to dashboard based on user role
    } catch (err) {
      console.error("Login failed:", err.message);
    }
  };
}
```

### Security Principles

- **Context Isolation**: Electron preload script uses contextBridge to expose only necessary APIs
- **Sandboxing**: Renderer process cannot directly access Node.js APIs
- **No Internet**: All operations remain local to the device
- **HTTPS Disabled**: No TLS/SSL overhead for offline operation
- **Database Security**: Prisma ORM prevents SQL injection

## Game Architecture

### Phaser Scenes

1. **BootScene**: Game initialization and asset loading
2. **SoloGameScene**: Single-player typing challenge with falling tiles
3. **LANMultiplayerScene**: Classroom 8-player competitive typing

### Falling Tile System

- Dynamic spawning based on game difficulty
- Physics-based gravity simulation (600 m/s²)
- Difficulty-scaled fall speeds (EASY: 150, NORMAL: 250, HARD: 400)
- Real-time input catching with character matching
- Error rate calculation (Objective 4)

### Metrics Tracking

Live metrics broadcast to React dashboard:

```typescript
interface LiveGameMetrics {
  wpm: number;              // Words per minute
  accuracy: number;         // Percentage (0-100)
  errorRate: number;        // Objective 4 - mandatory
  tilesTyped: number;
  totalTiles: number;
  sessionDuration: number;  // milliseconds
  currentScore: number;
}
```

## Performance Optimization

- **Code Splitting**: Phaser and React bundles split separately
- **Lazy Loading**: Scene assets loaded on demand
- **Event Throttling**: Physics updates throttled to 60fps
- **Memory Management**: Automatic tile cleanup on miss/catch
- **Database Indexing**: Indexes on frequently queried columns

## Deployment

### Laboratory Environment Setup

1. **Install on educator machine**:
   ```bash
   npm run package:win  # or :mac, :linux
   ```

2. **No internet required**:
   - PostgreSQL runs locally or on lab server
   - All assets cached on device
   - No cloud dependencies

3. **Multi-user classroom**:
   - Each student account via local authentication
   - Teacher creates rooms for multiplayer sessions
   - LAN room codes for local network discovery

## Troubleshooting

### Database Connection Issues
```bash
# Check database status
npm run db:studio

# Verify schema
npm run db:push --force-reset
```

### Electron IPC Not Working
- Ensure running in Electron environment (not browser)
- Check preload script is properly configured
- Verify context isolation is enabled

### Phaser Game Not Rendering
- Check browser console for WebGL errors
- Verify GPU acceleration is enabled
- Test on different browser if needed

## Contributing

1. Follow TypeScript strict mode (no implicit `any`)
2. Use functional components with hooks
3. Maintain Clean Architecture separation
4. Write tests for new features
5. Update types before implementation

## License

MIT License - See LICENSE file

## Support

For issues, questions, or contributions, please refer to the project documentation or contact the development team.

---

**Version**: 1.0.0  
**Last Updated**: 2026-06-13  
**Maintenance Status**: Active Development
