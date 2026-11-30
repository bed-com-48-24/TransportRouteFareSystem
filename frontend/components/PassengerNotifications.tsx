"use client";

import { useCallback, useEffect, useState } from "react";
import {
  markBookingNotificationRead,
  readBookingNotifications,
  type DemoNotification,
} from "@/lib/notifications";
import * as apiNotifications from "@/services/notifications.service";
import type { Notification } from "@/services/types";

type VisibleNotification = Notification | DemoNotification;

function isDemoNotification(notification: VisibleNotification): notification is DemoNotification {
  return "source" in notification && notification.source === "demo";
}

function newestFirst(items: VisibleNotification[]): VisibleNotification[] {
  return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

function errorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}

export default function PassengerNotifications({ email }: { email: string }) {
  const [notifications, setNotifications] = useState<VisibleNotification[] | null>(null);
  const [error, setError] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const loadNotifications = useCallback(async () => {
    const demoItems = readBookingNotifications(email);
    try {
      const items = await apiNotifications.list();
      setNotifications(newestFirst([...items, ...demoItems]));
      setError("");
    } catch {
      setNotifications(newestFirst(demoItems));
      setError("Account notifications are unavailable. Browser updates are still shown.");
    }
  }, [email]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadNotifications(); }, 0);

    const refresh = () => { void loadNotifications(); };
    const refreshStoredNotifications = (event: StorageEvent) => {
      if (event.key === "routewise-demo-notifications-v1" || event.key === null) refresh();
    };
    window.addEventListener("backend-notifications-changed", refresh);
    window.addEventListener("storage", refreshStoredNotifications);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("backend-notifications-changed", refresh);
      window.removeEventListener("storage", refreshStoredNotifications);
    };
  }, [loadNotifications]);

  async function acknowledge(notification: VisibleNotification) {
    setError("");
    try {
      if (isDemoNotification(notification)) {
        markBookingNotificationRead(notification.id);
        setNotifications((current) => current?.map((item) =>
          item.id === notification.id ? { ...item, read: true } : item,
        ) ?? current);
        return;
      }
      await apiNotifications.markAsRead(notification.id);
      await loadNotifications();
    } catch (reason) {
      setError(errorMessage(reason, "This notification could not be marked as read."));
    }
  }

  async function acknowledgeAll() {
    const unread = (notifications ?? []).filter((notification) => !notification.read);
    if (unread.length === 0) return;
    setError("");
    try {
      for (const notification of unread) {
        if (isDemoNotification(notification)) {
          markBookingNotificationRead(notification.id);
        } else {
          await apiNotifications.markAsRead(notification.id);
        }
      }
      await loadNotifications();
    } catch (reason) {
      setError(errorMessage(reason, "Some notifications could not be marked as read."));
    }
  }

  const unreadCount = (notifications ?? []).filter((notification) => !notification.read).length;
  const shown = unreadOnly
    ? (notifications ?? []).filter((notification) => !notification.read)
    : notifications ?? [];

  return (
    <section className="module-section account-panel account-auth-card" aria-labelledby="notifications-heading">
      <div className="module-section-heading">
        <div>
          <p className="module-eyebrow">ACCOUNT UPDATES</p>
          <h2 id="notifications-heading">Your notifications</h2>
          <p className="module-copy mt-1">
            {unreadCount === 0
              ? "You’re all caught up."
              : `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="module-section-actions">
          <label className="map-route-filter">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(event) => setUnreadOnly(event.target.checked)}
            />
            Unread only
          </label>
          <button
            className="secondary-button"
            type="button"
            onClick={() => void acknowledgeAll()}
            disabled={notifications === null || unreadCount === 0}
          >
            Mark all read
          </button>
        </div>
      </div>

      {error && <p className="module-error" role="alert">{error}</p>}

      {notifications === null ? (
        <p className="module-empty" role="status">Loading your notifications…</p>
      ) : shown.length === 0 ? (
        <p className="module-empty">
          {unreadOnly && notifications.length > 0
            ? "You have no unread notifications."
            : "You don’t have any notifications. Booking and payment updates will appear here."}
        </p>
      ) : (
        <div className="admin-record-list">
          {shown.map((notification) => (
            <article key={notification.id}>
              <div>
                <strong>
                  {notification.title}
                  {!notification.read && <span className="optional-label"> · New</span>}
                </strong>
                {isDemoNotification(notification) && (
                  <small className="booking-notification-demo-tag">Demo · this browser only</small>
                )}
                <small>{notification.message}</small>
                <small>{formatDate(notification.createdAt)}</small>
              </div>
              {!notification.read && (
                <button
                  className="text-action"
                  type="button"
                  onClick={() => void acknowledge(notification)}
                >
                  Mark read
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
