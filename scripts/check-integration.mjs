import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { createServer as createNetServer } from "node:net";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = process.cwd();
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";

function parseEnvFile(filePath) {
  if (!existsSync(filePath)) return {};

  const values = {};
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^([A-Z0-9_]+)\s*=\s*(.*)$/i);
    if (!match) continue;
    values[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }

  // Next.js expands $VARIABLE references in .env files; mirror that here.
  for (const [key, value] of Object.entries(values)) {
    values[key] = value.replace(/\$([A-Z0-9_]+)/gi, (_, name) =>
      values[name] ?? process.env[name] ?? "",
    );
  }
  return values;
}

function setting(fileEnv, key, fallback) {
  return process.env[key] ?? fileEnv[key] ?? fallback;
}

function normalizePath(value, fallback) {
  const normalized = (value || fallback).trim().replace(/\/+$/, "");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function freePort() {
  return new Promise((resolvePort, reject) => {
    const server = createNetServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolvePort(address.port));
    });
  });
}

function listen(server, port) {
  return new Promise((resolveListening, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolveListening);
  });
}

function stopProcess(child) {
  if (!child || child.exitCode !== null || !child.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

async function waitForJson(url, nextChild, output, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;

  while (Date.now() < deadline) {
    if (nextChild.exitCode !== null) {
      throw new Error(
        `Next.js exited before ${url} responded (${nextChild.exitCode}).\n${output}`,
      );
    }

    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(3_000),
      });
      if (response.ok) return await response.json();
      lastError = new Error(`HTTP ${response.status}: ${await response.text()}`);
    } catch (error) {
      lastError = error;
    }

    await new Promise((resolveDelay) => setTimeout(resolveDelay, 500));
  }

  throw new Error(`Timed out waiting for ${url}: ${lastError?.message ?? lastError}`);
}

const fileEnv = parseEnvFile(resolve(rootDir, "frontend", ".env.local"));
const backendPrefix = normalizePath(
  setting(fileEnv, "BACKEND_API_PREFIX", "/api/v1"),
  "/api/v1",
);
const apiProxyPath = normalizePath(
  setting(fileEnv, "NEXT_PUBLIC_API_PROXY_PATH", "/backend-api"),
  "/backend-api",
);
const rootProxyPath = normalizePath(
  setting(fileEnv, "NEXT_PUBLIC_API_ROOT_PROXY_PATH", "/backend-root"),
  "/backend-root",
);

const mockBackendPort = await freePort();
const mockBackendOrigin = `http://127.0.0.1:${mockBackendPort}`;
const publicApiUrl = `${mockBackendOrigin}${backendPrefix}`;
const frontendPort = await freePort();

// Verify the browser-facing base URL resolves to the backend directly, with
// no /backend-api prefix added by the service layer.
process.env.NEXT_PUBLIC_BACKEND_API_URL = publicApiUrl;
process.env.BACKEND_API_PREFIX = backendPrefix;
const urlConfig = await import(
  pathToFileURL(resolve(rootDir, "frontend/config/backend-urls.ts")).href
);
if (urlConfig.getPublicBackendApiUrl() !== publicApiUrl) {
  throw new Error(
    `Browser API base resolved to ${urlConfig.getPublicBackendApiUrl()}, expected ${publicApiUrl}`,
  );
}
if (urlConfig.getPublicBackendRootUrl() !== mockBackendOrigin) {
  throw new Error(
    `Browser root base resolved to ${urlConfig.getPublicBackendRootUrl()}, expected ${mockBackendOrigin}`,
  );
}

const mockBackend = createHttpServer((request, response) => {
  const path = new URL(request.url ?? "/", mockBackendOrigin).pathname;
  response.setHeader("content-type", "application/json");

  if (path === `${backendPrefix}/health`) {
    response.end(JSON.stringify({ ok: true, scope: "v1", path }));
  } else if (path === "/health") {
    response.end(JSON.stringify({ ok: true, scope: "root", path }));
  } else {
    response.statusCode = 404;
    response.end(JSON.stringify({ ok: false, path }));
  }
});

let nextChild;
let capturedOutput = "";
let stopped = false;

function cleanup() {
  if (stopped) return;
  stopped = true;
  stopProcess(nextChild);
  mockBackend.close();
}

process.on("SIGINT", () => {
  cleanup();
  process.exit(0);
});
process.on("SIGTERM", () => {
  cleanup();
  process.exit(0);
});

try {
  await listen(mockBackend, mockBackendPort);

  nextChild = spawn(npmCommand, ["--prefix", "frontend", "run", "dev"], {
    cwd: rootDir,
    env: {
      ...process.env,
      PORT: String(frontendPort),
      BACKEND_API_URL: mockBackendOrigin,
      BACKEND_API_PREFIX: backendPrefix,
      NEXT_PUBLIC_API_PROXY_PATH: apiProxyPath,
      NEXT_PUBLIC_API_ROOT_PROXY_PATH: rootProxyPath,
    },
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });

  const capture = (chunk) => {
    capturedOutput += chunk.toString();
    process.stdout.write(chunk);
  };
  nextChild.stdout.on("data", capture);
  nextChild.stderr.on("data", capture);

  const frontendOrigin = `http://127.0.0.1:${frontendPort}`;
  const v1Result = await waitForJson(
    `${frontendOrigin}${apiProxyPath}/health`,
    nextChild,
    capturedOutput,
  );
  if (v1Result.scope !== "v1" || v1Result.path !== `${backendPrefix}/health`) {
    throw new Error(`Unexpected v1 proxy response: ${JSON.stringify(v1Result)}`);
  }

  const rootResult = await waitForJson(
    `${frontendOrigin}${rootProxyPath}/health`,
    nextChild,
    capturedOutput,
  );
  if (rootResult.scope !== "root" || rootResult.path !== "/health") {
    throw new Error(`Unexpected root proxy response: ${JSON.stringify(rootResult)}`);
  }

  console.log(
    `\nIntegration OK: browser base ${publicApiUrl} (no /backend-api prefix); fallback ${apiProxyPath} -> ${backendPrefix}, ${rootProxyPath} -> /`,
  );
} catch (error) {
  console.error(`\nIntegration check failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  cleanup();
}
