/**
 * One place for resolving backend URLs.
 *
 * The browser never calls the backend origin directly: it calls the
 * same-origin proxy paths below, which next.config.ts rewrites to the backend.
 * Server-side service calls use the direct origin + prefix.
 */

export const DEFAULT_BACKEND_ORIGIN =
  "http://test-maggiebackend-tkabau-18733b-169-58-167-64.sslip.io";
export const DEFAULT_BACKEND_API_PREFIX = "/api/v1";
export const DEFAULT_API_PROXY_PATH = "/backend-api";
export const DEFAULT_ROOT_PROXY_PATH = "/backend-root";

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

function withLeadingSlash(value: string): string {
  return value.startsWith("/") ? value : `/${value}`;
}

function resolve(value: string | undefined, fallback: string): string {
  const candidate = value?.trim();
  return candidate || fallback;
}

/** Origin only, e.g. http://localhost:3001. */
export function getBackendOrigin(): string {
  return trimTrailingSlashes(
    resolve(process.env.BACKEND_API_URL, DEFAULT_BACKEND_ORIGIN),
  );
}

/** Prefix used by most controllers, e.g. /api/v1. */
export function getBackendApiPrefix(): string {
  return withLeadingSlash(
    trimTrailingSlashes(
      resolve(process.env.BACKEND_API_PREFIX, DEFAULT_BACKEND_API_PREFIX),
    ),
  );
}

/** Same-origin path rewritten to BACKEND_API_URL + BACKEND_API_PREFIX. */
export function getApiProxyPath(): string {
  return withLeadingSlash(
    trimTrailingSlashes(
      resolve(process.env.NEXT_PUBLIC_API_PROXY_PATH, DEFAULT_API_PROXY_PATH),
    ),
  );
}

/** Same-origin path rewritten to the backend root (payments, notifications). */
export function getRootProxyPath(): string {
  return withLeadingSlash(
    trimTrailingSlashes(
      resolve(
        process.env.NEXT_PUBLIC_API_ROOT_PROXY_PATH,
        DEFAULT_ROOT_PROXY_PATH,
      ),
    ),
  );
}

/** Direct API base for server-side calls and documentation links. */
export function getDirectBackendApiUrl(): string {
  const origin = getBackendOrigin();
  const prefix = getBackendApiPrefix();
  // Tolerate BACKEND_API_URL accidentally including the prefix.
  return origin.endsWith(prefix) ? origin : `${origin}${prefix}`;
}

/** Browser-facing API base. This is the URL the client fetches directly. */
export function getPublicBackendApiUrl(): string {
  return trimTrailingSlashes(
    resolve(process.env.NEXT_PUBLIC_BACKEND_API_URL, getDirectBackendApiUrl()),
  );
}

/** Browser-facing origin for root-mounted endpoints (payments, notifications). */
export function getPublicBackendRootUrl(): string {
  const publicApiUrl = getPublicBackendApiUrl();
  const prefix = getBackendApiPrefix();
  return publicApiUrl.endsWith(prefix)
    ? publicApiUrl.slice(0, -prefix.length)
    : publicApiUrl;
}

/** Swagger UI URL for documentation links. */
export function getBackendDocsUrl(): string {
  return trimTrailingSlashes(
    resolve(
      process.env.NEXT_PUBLIC_SWAGGER_URL,
      `${getBackendOrigin()}/docs`,
    ),
  );
}
