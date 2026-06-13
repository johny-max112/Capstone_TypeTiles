/**
 * @fileoverview Type Tiles - Custom React Hooks
 * Reusable hooks for authentication, game state, and Electron IPC communication
 */

import { useEffect, useState, useCallback, useRef } from "react";
import {
  User,
  AuthToken,
  UserRole,
  ApplicationError,
  ErrorCode,
} from "../types";
import { authService, AuthenticationService } from "../services/AuthenticationService";
import { databaseService, DatabaseService } from "../services/DatabaseService";

// ============================================================================
// AUTHENTICATION HOOKS
// ============================================================================

/**
 * useAuth - Comprehensive authentication state management
 * Handles login, logout, registration, and role-based access
 */
export function useAuth() {
  const [user, setUser] = useState<User | null>(
    authService.getCurrentUser()
  );
  const [tokens, setTokens] = useState<AuthToken | null>(
    authService.getCurrentTokens()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ApplicationError | null>(null);

  const login = useCallback(
    async (username: string, password: string) => {
      setIsLoading(true);
      setError(null);

      try {
        const { user: loggedInUser, tokens: authTokens } =
          await authService.login({
            username,
            password,
          });

        setUser(loggedInUser);
        setTokens(authTokens);

        return { user: loggedInUser, tokens: authTokens };
      } catch (err) {
        const appError =
          err instanceof ApplicationError
            ? err
            : new ApplicationError(
              ErrorCode.INVALID_CREDENTIALS,
              err instanceof Error ? err.message : "Login failed"
            );

        setError(appError);
        throw appError;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const register = useCallback(
    async (
      username: string,
      password: string,
      email?: string,
      role: UserRole = UserRole.STUDENT
    ) => {
      setIsLoading(true);
      setError(null);

      try {
        const { user: newUser, tokens: authTokens } =
          await authService.register(username, password, email, role);

        setUser(newUser);
        setTokens(authTokens);

        return { user: newUser, tokens: authTokens };
      } catch (err) {
        const appError =
          err instanceof ApplicationError
            ? err
            : new ApplicationError(
              ErrorCode.DATABASE_ERROR,
              err instanceof Error ? err.message : "Registration failed"
            );

        setError(appError);
        throw appError;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await authService.logout();
      setUser(null);
      setTokens(null);
      setError(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshToken = useCallback(async () => {
    try {
      const newTokens = await authService.refreshToken();
      setTokens(newTokens);
      return newTokens;
    } catch (err) {
      const appError =
        err instanceof ApplicationError
          ? err
          : new ApplicationError(
            ErrorCode.UNAUTHORIZED,
            "Token refresh failed"
          );

      setError(appError);
      throw appError;
    }
  }, []);

  return {
    user,
    tokens,
    isLoading,
    error,
    login,
    register,
    logout,
    refreshToken,
    isAuthenticated: authService.isAuthenticated(),
    hasRole: (role: UserRole) => authService.hasRole(role),
    isAdmin: authService.isAdmin(),
    isTeacher: authService.isTeacher(),
    isStudent: authService.isStudent(),
  };
}

// ============================================================================
// DATABASE HOOKS
// ============================================================================

/**
 * useDatabase - Direct database access hook
 * Provides type-safe access to all database operations
 */
export function useDatabase() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const executeQuery = useCallback(
    async <T,>(queryFn: () => Promise<T>): Promise<T | null> => {
      setIsLoading(true);
      setError(null);

      try {
        const result = await queryFn();
        return result;
      } catch (err) {
        const appError = err instanceof Error ? err : new Error(String(err));
        setError(appError);
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  return {
    databaseService,
    isLoading,
    error,
    executeQuery,
  };
}

/**
 * useUserProfile - Fetch complete user profile
 */
export function useUserProfile(userId?: string) {
  const [profile, setProfile] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchProfile = useCallback(async (id: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await databaseService.getUserProfile(id);
      setProfile(result);
    } catch (err) {
      const appError = err instanceof Error ? err : new Error(String(err));
      setError(appError);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (userId) {
      fetchProfile(userId);
    }
  }, [userId, fetchProfile]);

  return { profile, isLoading, error, refetch: () => userId && fetchProfile(userId) };
}

// ============================================================================
// ELECTRON IPC HOOKS
// ============================================================================

/**
 * useElectronAPI - Access Electron preload API
 */
export function useElectronAPI() {
  const electronAPI = (window as any).electronAPI;

  if (!electronAPI) {
    throw new Error(
      "Electron API not available - must run in Electron environment"
    );
  }

  return electronAPI;
}

/**
 * useSystemInfo - Fetch system information
 */
export function useSystemInfo() {
  const [info, setInfo] = useState<Record<string, unknown> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const electronAPI = (window as any).electronAPI;
        const systemInfo = await electronAPI.system.getInfo();
        setInfo(systemInfo);
      } catch (err) {
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  return { info, isLoading, error };
}

// ============================================================================
// LOCAL STORAGE HOOKS
// ============================================================================

/**
 * useLocalStorage - Type-safe local storage hook
 */
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.warn(`Failed to read ${key} from storage:`, error);
      return initialValue;
    }
  });

  const setValue = useCallback(
    (value: T | ((val: T) => T)) => {
      try {
        const valueToStore =
          value instanceof Function ? value(storedValue) : value;

        setStoredValue(valueToStore);
        window.localStorage.setItem(key, JSON.stringify(valueToStore));
      } catch (error) {
        console.warn(`Failed to write ${key} to storage:`, error);
      }
    },
    [key, storedValue]
  );

  return [storedValue, setValue] as const;
}

// ============================================================================
// ASYNC OPERATION HOOKS
// ============================================================================

/**
 * useAsync - Generic async operation hook
 */
export function useAsync<T, E = Error>(
  asyncFunction: () => Promise<T>,
  immediate: boolean = true
) {
  const [status, setStatus] = useState<"idle" | "pending" | "success" | "error">(
    "idle"
  );
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<E | null>(null);

  const execute = useCallback(async () => {
    setStatus("pending");
    setData(null);
    setError(null);

    try {
      const response = await asyncFunction();
      setData(response);
      setStatus("success");
      return response;
    } catch (error) {
      setError(error as E);
      setStatus("error");
      throw error;
    }
  }, [asyncFunction]);

  useEffect(() => {
    if (immediate) {
      execute();
    }
  }, [execute, immediate]);

  return { execute, status, data, error };
}

// ============================================================================
// DEBOUNCE & THROTTLE HOOKS
// ============================================================================

/**
 * useDebounce - Debounce value changes
 */
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
}

/**
 * useThrottle - Throttle callback execution
 */
export function useThrottle<T extends (...args: any[]) => any>(
  callback: T,
  limit: number
): T {
  const inThrottle = useRef(false);

  return ((...args: any[]) => {
    if (!inThrottle.current) {
      callback(...args);
      inThrottle.current = true;
      setTimeout(() => {
        inThrottle.current = false;
      }, limit);
    }
  }) as T;
}

// ============================================================================
// PREVIOUS VALUE HOOK
// ============================================================================

/**
 * usePrevious - Track previous value
 */
export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T>();

  useEffect(() => {
    ref.current = value;
  }, [value]);

  return ref.current;
}
