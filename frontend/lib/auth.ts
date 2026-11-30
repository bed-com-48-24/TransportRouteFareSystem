"use client";

import { useMemo, useSyncExternalStore } from "react";
import { getPublicBackendApiUrl } from "@/config/backend-urls";
import {
  clearAuth,
  loginAccount,
  saveAuth,
} from "./backend-api";
import { loginPassengerWithRole } from "./passenger-auth";
import {
  clearAllClientSessions,
  clearSessionsIfBackendChanged,
  GENERAL_SESSION_KEY,
  REMEMBERED_SESSION_KEY,
} from "./session-keys";
import * as authApi from "@/services/auth.service";

export type SessionRole = "admin" | "passenger" | "driver";
export type Session = { email: string; role: SessionRole } | null;

const ADMIN_PROFILES_KEY = "sbus_admin_profiles_v1";

type AdminProfile = { companyName: string; email: string };

const listeners = new Set<() => void>();

function readRaw(): string | null {
  clearSessionsIfBackendChanged(getPublicBackendApiUrl());
  try {
    return (
      sessionStorage.getItem(GENERAL_SESSION_KEY) ??
      localStorage.getItem(REMEMBERED_SESSION_KEY)
    );
  } catch {
    return null;
  }
}

function readAdminProfiles(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ADMIN_PROFILES_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

function saveAdminProfile(email: string, companyName: string): void {
  try {
    localStorage.setItem(
      ADMIN_PROFILES_KEY,
      JSON.stringify({ ...readAdminProfiles(), [email]: companyName }),
    );
  } catch {
    // The profile is optional; ignore blocked storage.
  }
}

function demoDisplayName(email: string): string {
  const localPart = email.split("@")[0] ?? "";
  const words = localPart.replace(/[._-]+/g, " ").trim();
  return words
    ? words.replace(/\b\w/g, (character) => character.toUpperCase())
    : "Demo Transport Company";
}

function startSession(email: string, role: SessionRole, remember = false) {
  const value = JSON.stringify({ email, role });
  sessionStorage.setItem(GENERAL_SESSION_KEY, value);
  try {
    if (remember) {
      localStorage.setItem(REMEMBERED_SESSION_KEY, value);
    } else {
      localStorage.removeItem(REMEMBERED_SESSION_KEY);
    }
  } catch {
    // Remember-me is optional; ignore blocked storage.
  }
  listeners.forEach((fn) => fn());
}

function toSessionRole(role: unknown): SessionRole | null {
  return role === "admin" || role === "driver" || role === "passenger"
    ? role
    : null;
}

/** Sign in through the backend and store the role the backend actually returned. */
async function loginWithRole(
  email: string,
  password: string,
  remember: boolean,
  expectedRole?: SessionRole,
): Promise<SessionRole | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) return null;

  const auth = await loginAccount(normalizedEmail, password);
  const role = toSessionRole(auth.user.role);

  if (!role) {
    clearAuth();
    throw new Error("The backend did not return a valid account role.");
  }
  if (expectedRole && role !== expectedRole) {
    clearAuth();
    throw new Error(
      `This account has the ${role} role, not ${expectedRole}. Sign in through the ${role} area instead.`,
    );
  }

  const sessionEmail = auth.user.email?.trim().toLowerCase() || normalizedEmail;
  saveAuth(auth, remember);
  if (role === "admin" && !readAdminProfiles()[sessionEmail]) {
    saveAdminProfile(
      sessionEmail,
      auth.user.fullName || demoDisplayName(sessionEmail),
    );
  }
  startSession(sessionEmail, role, remember);
  return role;
}

export async function registerAdmin(
  companyName: string,
  email: string,
  password: string,
  phone = "",
): Promise<SessionRole> {
  const normalizedCompanyName = companyName.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = phone.trim();

  if (normalizedCompanyName.length < 2 || normalizedCompanyName.length > 100) {
    throw new Error("Enter a company name between 2 and 100 characters.");
  }
  if (!normalizedEmail || password.length < 8) {
    throw new Error("Enter a valid company email and a password of at least 8 characters.");
  }
  if (!normalizedPhone) {
    throw new Error("Enter a company phone number for the administrator request.");
  }

  // The backend creates this account with the admin role directly. The
  // session is built from the role it returns, not from the form used.
  const auth = await authApi.registerAdmin({
    name: normalizedCompanyName,
    email: normalizedEmail,
    phone: normalizedPhone,
    password,
  });

  const role = toSessionRole(auth.user.role);
  if (role !== "admin") {
    clearAuth();
    throw new Error("The backend did not create an administrator account.");
  }

  const sessionEmail = auth.user.email?.trim().toLowerCase() || normalizedEmail;
  saveAuth(auth, false);
  saveAdminProfile(sessionEmail, auth.user.fullName || normalizedCompanyName);
  startSession(sessionEmail, "admin", false);
  return "admin";
}

export async function loginAdmin(
  email: string,
  password: string,
  remember = false,
): Promise<SessionRole | null> {
  return loginWithRole(email, password, remember, "admin");
}

export type { AdminProfile };

/** Read the signed-in company's stored profile without exposing password data. */
export function readAdminProfile(email: string): AdminProfile | null {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;

  const companyName = readAdminProfiles()[normalizedEmail];
  return {
    companyName: companyName?.trim() || demoDisplayName(normalizedEmail),
    email: normalizedEmail,
  };
}

export function updateAdminCompanyName(
  email: string,
  companyName: string,
): AdminProfile {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCompanyName = companyName.trim();

  if (normalizedCompanyName.length < 2 || normalizedCompanyName.length > 100) {
    throw new Error("Enter a company name between 2 and 100 characters.");
  }
  if (!normalizedEmail) {
    throw new Error("The company account could not be found. Please sign in again.");
  }

  saveAdminProfile(normalizedEmail, normalizedCompanyName);
  return { companyName: normalizedCompanyName, email: normalizedEmail };
}

export async function loginUser(
  email: string,
  password: string,
  remember = false,
): Promise<SessionRole | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return null;
  }

  const account = await loginPassengerWithRole(normalizedEmail, password, remember);
  if (!account) {
    return null;
  }

  const role = toSessionRole(account.role);
  if (!role) {
    clearAuth();
    throw new Error("The backend did not return a valid account role.");
  }

  const sessionEmail = account.session.email.trim().toLowerCase();
  if (role === "admin" && !readAdminProfiles()[sessionEmail]) {
    saveAdminProfile(
      sessionEmail,
      account.session.fullName || demoDisplayName(sessionEmail),
    );
  }

  startSession(sessionEmail, role, remember);
  return role;
}

export async function loginDriver(
  email: string,
  password: string,
  remember = false,
): Promise<SessionRole | null> {
  return loginWithRole(email, password, remember, "driver");
}

export function logout() {
  void authApi.logout().catch(() => undefined);
  clearAllClientSessions();
  clearAuth();
  listeners.forEach((fn) => fn());
}

export function useSession(): Session {
  const raw = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => readRaw() ?? "",
    () => "",
  );
  return useMemo(() => {
    try {
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  }, [raw]);
}
