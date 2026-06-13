/**
 * @fileoverview Type Tiles - Authentication Service
 * Offline-ready JWT authentication with refresh token support
 * Role-Based Access Control (RBAC) for 3 roles: STUDENT, TEACHER, ADMIN
 */

import {
  AuthCredentials,
  AuthToken,
  AuthPayload,
  User,
  UserRole,
  ApplicationError,
  ErrorCode,
} from "../types";
import { DatabaseService } from "./DatabaseService";

/**
 * AuthenticationService
 * Handles user authentication, JWT generation, token refresh, and RBAC
 */
export class AuthenticationService {
  private static instance: AuthenticationService | null = null;
  private static readonly JWT_SECRET = process.env.REACT_APP_JWT_SECRET || "type-tiles-offline-dev-secret-key-change-in-production";
  private static readonly ACCESS_TOKEN_EXPIRY = 3600; // 1 hour
  private static readonly REFRESH_TOKEN_EXPIRY = 604800; // 7 days
  private static readonly TOKEN_STORAGE_KEY = "type-tiles-auth-tokens";
  private static readonly CURRENT_USER_KEY = "type-tiles-current-user";

  private databaseService: DatabaseService;
  private currentUser: User | null = null;
  private currentTokens: AuthToken | null = null;
  private tokenRefreshTimeout: NodeJS.Timeout | null = null;

  private constructor() {
    this.databaseService = DatabaseService.getInstance();
    this.restoreSession();
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): AuthenticationService {
    if (!AuthenticationService.instance) {
      AuthenticationService.instance = new AuthenticationService();
    }
    return AuthenticationService.instance;
  }

  // ========================================================================
  // AUTHENTICATION OPERATIONS
  // ========================================================================

  /**
   * Login with credentials
   * Validates username and password, returns JWT tokens
   */
  async login(credentials: AuthCredentials): Promise<{
    user: User;
    tokens: AuthToken;
  }> {
    try {
      // Find user by username (UNIQUE constraint)
      const user = await this.databaseService.getUserByUsername(
        credentials.username
      );

      if (!user) {
        throw new ApplicationError(
          ErrorCode.USER_NOT_FOUND,
          "User not found",
          401
        );
      }

      // Verify password (in production, use bcrypt)
      if (!(await this.verifyPassword(credentials.password, user.password))) {
        throw new ApplicationError(
          ErrorCode.INVALID_CREDENTIALS,
          "Invalid password",
          401
        );
      }

      // Generate tokens
      const tokens = await this.generateTokens(user);

      // Store session
      this.currentUser = user;
      this.currentTokens = tokens;
      this.persistSession();

      // Setup automatic token refresh
      this.setupTokenRefresh();

      return { user, tokens };
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }

      throw new ApplicationError(
        ErrorCode.INVALID_CREDENTIALS,
        error instanceof Error ? error.message : "Login failed",
        401
      );
    }
  }

  /**
   * Register new user
   * Creates user account and returns authentication tokens
   */
  async register(
    username: string,
    password: string,
    email?: string,
    role: UserRole = UserRole.STUDENT
  ): Promise<{
    user: User;
    tokens: AuthToken;
  }> {
    try {
      // Check if username already exists
      const existing = await this.databaseService.getUserByUsername(username);

      if (existing) {
        throw new ApplicationError(
          ErrorCode.DUPLICATE_USERNAME,
          "Username already taken",
          409
        );
      }

      // Hash password (in production, use bcrypt)
      const hashedPassword = await this.hashPassword(password);

      // Create user in database
      const user = await this.databaseService.createUser(
        username,
        hashedPassword,
        email,
        role
      );

      // Generate tokens
      const tokens = await this.generateTokens(user);

      // Store session
      this.currentUser = user;
      this.currentTokens = tokens;
      this.persistSession();

      // Setup automatic token refresh
      this.setupTokenRefresh();

      return { user, tokens };
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }

      throw new ApplicationError(
        ErrorCode.DATABASE_ERROR,
        error instanceof Error ? error.message : "Registration failed",
        500
      );
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(): Promise<AuthToken> {
    try {
      if (!this.currentTokens || !this.currentUser) {
        throw new ApplicationError(
          ErrorCode.UNAUTHORIZED,
          "No active session",
          401
        );
      }

      // Verify refresh token (in production, validate signature)
      const payload = await this.verifyToken(
        this.currentTokens.refreshToken
      );

      if (!payload) {
        throw new ApplicationError(
          ErrorCode.UNAUTHORIZED,
          "Refresh token invalid",
          401
        );
      }

      // Generate new tokens
      const tokens = await this.generateTokens(this.currentUser);
      this.currentTokens = tokens;
      this.persistSession();

      // Reset refresh timer
      this.setupTokenRefresh();

      return tokens;
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }

      throw new ApplicationError(
        ErrorCode.UNAUTHORIZED,
        "Token refresh failed",
        401
      );
    }
  }

  /**
   * Logout and clear session
   */
  async logout(): Promise<void> {
    this.currentUser = null;
    this.currentTokens = null;

    if (this.tokenRefreshTimeout) {
      clearTimeout(this.tokenRefreshTimeout);
      this.tokenRefreshTimeout = null;
    }

    localStorage.removeItem(AuthenticationService.TOKEN_STORAGE_KEY);
    localStorage.removeItem(AuthenticationService.CURRENT_USER_KEY);
  }

  // ========================================================================
  // ACCESS CONTROL
  // ========================================================================

  /**
   * Check if current user has specific role
   */
  hasRole(role: UserRole): boolean {
    if (!this.currentUser) {
      return false;
    }

    return this.currentUser.role === role;
  }

  /**
   * Check if current user has one of multiple roles
   */
  hasAnyRole(roles: UserRole[]): boolean {
    if (!this.currentUser) {
      return false;
    }

    return roles.includes(this.currentUser.role);
  }

  /**
   * Check if current user is admin
   */
  isAdmin(): boolean {
    return this.hasRole(UserRole.ADMIN);
  }

  /**
   * Check if current user is teacher
   */
  isTeacher(): boolean {
    return this.hasRole(UserRole.TEACHER);
  }

  /**
   * Check if current user is student
   */
  isStudent(): boolean {
    return this.hasRole(UserRole.STUDENT);
  }

  /**
   * Require specific role, throw error if not authorized
   */
  requireRole(role: UserRole): User {
    if (!this.currentUser) {
      throw new ApplicationError(
        ErrorCode.UNAUTHORIZED,
        "Not authenticated",
        401
      );
    }

    if (this.currentUser.role !== role) {
      throw new ApplicationError(
        ErrorCode.FORBIDDEN,
        `Requires ${role} role`,
        403
      );
    }

    return this.currentUser;
  }

  /**
   * Require one of multiple roles
   */
  requireAnyRole(roles: UserRole[]): User {
    if (!this.currentUser) {
      throw new ApplicationError(
        ErrorCode.UNAUTHORIZED,
        "Not authenticated",
        401
      );
    }

    if (!roles.includes(this.currentUser.role)) {
      throw new ApplicationError(
        ErrorCode.FORBIDDEN,
        "Insufficient permissions",
        403
      );
    }

    return this.currentUser;
  }

  // ========================================================================
  // SESSION MANAGEMENT
  // ========================================================================

  /**
   * Get current authenticated user
   */
  getCurrentUser(): User | null {
    return this.currentUser;
  }

  /**
   * Get current authentication tokens
   */
  getCurrentTokens(): AuthToken | null {
    return this.currentTokens;
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.currentUser !== null && this.currentTokens !== null;
  }

  /**
   * Restore session from storage
   */
  private restoreSession(): void {
    try {
      const savedTokens = localStorage.getItem(
        AuthenticationService.TOKEN_STORAGE_KEY
      );
      const savedUser = localStorage.getItem(
        AuthenticationService.CURRENT_USER_KEY
      );

      if (savedTokens && savedUser) {
        this.currentTokens = JSON.parse(savedTokens);
        this.currentUser = JSON.parse(savedUser);

        // Setup token refresh
        if (this.currentTokens) {
          this.setupTokenRefresh();
        }
      }
    } catch (error) {
      console.warn("Failed to restore session:", error);
      this.logout();
    }
  }

  /**
   * Persist session to storage
   */
  private persistSession(): void {
    try {
      if (this.currentTokens) {
        localStorage.setItem(
          AuthenticationService.TOKEN_STORAGE_KEY,
          JSON.stringify(this.currentTokens)
        );
      }

      if (this.currentUser) {
        localStorage.setItem(
          AuthenticationService.CURRENT_USER_KEY,
          JSON.stringify(this.currentUser)
        );
      }
    } catch (error) {
      console.warn("Failed to persist session:", error);
    }
  }

  /**
   * Setup automatic token refresh
   */
  private setupTokenRefresh(): void {
    if (this.tokenRefreshTimeout) {
      clearTimeout(this.tokenRefreshTimeout);
    }

    // Refresh token 5 minutes before expiry
    const refreshTime =
      (AuthenticationService.ACCESS_TOKEN_EXPIRY - 300) * 1000;

    this.tokenRefreshTimeout = setTimeout(
      () => {
        this.refreshToken().catch((error) => {
          console.error("Token refresh failed:", error);
          this.logout();
        });
      },
      Math.max(refreshTime, 0)
    );
  }

  // ========================================================================
  // TOKEN OPERATIONS
  // ========================================================================

  /**
   * Generate JWT tokens for user
   */
  private async generateTokens(user: User): Promise<AuthToken> {
    const now = Math.floor(Date.now() / 1000);

    const accessPayload: AuthPayload = {
      userId: user.id,
      username: user.username,
      role: user.role,
      iat: now,
      exp: now + AuthenticationService.ACCESS_TOKEN_EXPIRY,
    };

    const refreshPayload: AuthPayload = {
      userId: user.id,
      username: user.username,
      role: user.role,
      iat: now,
      exp: now + AuthenticationService.REFRESH_TOKEN_EXPIRY,
    };

    return {
      accessToken: this.encodeToken(accessPayload),
      refreshToken: this.encodeToken(refreshPayload),
      expiresIn: AuthenticationService.ACCESS_TOKEN_EXPIRY,
      tokenType: "Bearer",
    };
  }

  /**
   * Encode JWT token (simplified for offline use)
   * In production, use proper JWT library with HMAC signing
   */
  private encodeToken(payload: AuthPayload): string {
    const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = btoa(JSON.stringify(payload));
    const signature = btoa(
      `${header}.${body}.${AuthenticationService.JWT_SECRET}`
    );

    return `${header}.${body}.${signature}`;
  }

  /**
   * Verify JWT token
   */
  private async verifyToken(token: string): Promise<AuthPayload | null> {
    try {
      const parts = token.split(".");

      if (parts.length !== 3) {
        return null;
      }

      const payload = JSON.parse(atob(parts[1])) as AuthPayload;

      // Check expiry
      const now = Math.floor(Date.now() / 1000);
      if (payload.exp < now) {
        return null;
      }

      return payload;
    } catch (error) {
      return null;
    }
  }

  // ========================================================================
  // PASSWORD OPERATIONS
  // ========================================================================

  /**
   * Hash password (simplified for offline dev)
   * In production, use bcrypt with proper salt rounds
   */
  private async hashPassword(password: string): Promise<string> {
    // Simple hash: in production use bcrypt
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  /**
   * Verify password
   */
  private async verifyPassword(
    password: string,
    hash: string
  ): Promise<boolean> {
    const passwordHash = await this.hashPassword(password);
    return passwordHash === hash;
  }
}

export const authService = AuthenticationService.getInstance();
