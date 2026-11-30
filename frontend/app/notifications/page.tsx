"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import PassengerNotifications from "@/components/PassengerNotifications";
import { useSession } from "@/lib/auth";

const subscribeToClient = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function NotificationsPage() {
  const session = useSession();
  const ready = useSyncExternalStore(subscribeToClient, getClientSnapshot, getServerSnapshot);

  return (
    <main className="module-shell">
      <header className="module-intro">
        <p className="module-eyebrow">ACCOUNT UPDATES</p>
        <h1>Notifications</h1>
      </header>
      {!ready ? (
        <p className="module-empty" role="status">Checking your passenger account…</p>
      ) : session ? (
        <PassengerNotifications email={session.email} />
      ) : (
        <section className="module-section account-panel account-auth-card">
          <p className="module-copy">Sign in to view your booking notifications.</p>
          <Link className="primary-button mt-4" href={`/login?next=${encodeURIComponent("/notifications")}`}>Sign in</Link>
        </section>
      )}
    </main>
  );
}
