/**
 * Browser session keys shared by the auth helpers.
 *
 * Keeping them in one place lets logout and backend-URL changes clear every
 * role/session record together, instead of leaving a stale admin or passenger
 * session behind.
 */

export const AUTH_KEY = "routewise-backend-auth-v1";
export const GENERAL_SESSION_KEY = "routewise-session-v1";
export const REMEMBERED_SESSION_KEY = "sbus_remembered_session_v1";
export const PASSENGER_SESSION_KEY = "routewise-passenger-session-v1";
export const REMEMBERED_PASSENGER_SESSION_KEY =
  "routewise-passenger-session-remembered-v1";

const BACKEND_URL_KEY = "routewise-backend-url-v1";

export const SESSION_STORAGE_KEYS = [
  AUTH_KEY,
  GENERAL_SESSION_KEY,
  REMEMBERED_SESSION_KEY,
  PASSENGER_SESSION_KEY,
  REMEMBERED_PASSENGER_SESSION_KEY,
] as const;

/** Remove all auth/session records. Demo data stored under other keys is kept. */
export function clearAllClientSessions(): void {
  if (typeof window === "undefined") return;
  for (const store of [sessionStorage, localStorage]) {
    for (const key of SESSION_STORAGE_KEYS) {
      try {
        store.removeItem(key);
      } catch {
        // Ignore blocked or unavailable storage.
      }
    }
  }
}

/**
 * A token from one backend is not valid for another. Clear old sessions when
 * the configured backend changes so a stale admin/passenger role is not used.
 */
export function clearSessionsIfBackendChanged(backendApiUrl: string): void {
  if (typeof window === "undefined") return;

  try {
    const previous = localStorage.getItem(BACKEND_URL_KEY);
    if (previous === backendApiUrl) return;

    // First run after upgrading: clear legacy sessions if any exist so roles
    // are rebuilt from the backend instead of trusted from old storage.
    if (
      !previous &&
      SESSION_STORAGE_KEYS.some(
        (key) => localStorage.getItem(key) || sessionStorage.getItem(key),
      )
    ) {
      clearAllClientSessions();
    }

    if (previous) clearAllClientSessions();
    localStorage.setItem(BACKEND_URL_KEY, backendApiUrl);
  } catch {
    // Ignore blocked or unavailable storage.
  }
}
