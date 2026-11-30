import { Suspense } from "react";
import RouteDetailsContent from "./RouteDetailsContent";

export default function RouteDetailsPage() {
  return (
    <Suspense fallback={<main className="module-shell"><p className="module-empty" role="status">Loading route details…</p></main>}>
      <RouteDetailsContent />
    </Suspense>
  );
}
