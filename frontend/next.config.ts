import type { NextConfig } from "next";
import {
  getApiProxyPath,
  getBackendApiPrefix,
  getBackendOrigin,
  getRootProxyPath,
} from "./config/backend-urls";

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    // The backend sends no CORS headers, so the browser calls these same-origin
    // paths and Next.js forwards them. Most controllers sit under
    // BACKEND_API_PREFIX; payments and notifications are mounted at the root.
    const backendOrigin = getBackendOrigin();
    const backendPrefix = getBackendApiPrefix();
    const apiProxyPath = getApiProxyPath();
    const rootProxyPath = getRootProxyPath();

    return [
      {
        source: `${apiProxyPath}/:path*`,
        destination: `${backendOrigin}${backendPrefix}/:path*`,
      },
      {
        source: `${rootProxyPath}/:path*`,
        destination: `${backendOrigin}/:path*`,
      },
    ];
  },
  experimental: {
    agentFeedback: true,
    turbopackFileSystemCacheForDev: false,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
