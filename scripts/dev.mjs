import { spawn, spawnSync } from "node:child_process";

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const isProd = process.argv.includes("--prod");
const frontendPort = process.env.FRONTEND_PORT ?? "3000";
const children = [];
let stopping = false;

function start(label, args, env) {
  const child = spawn(npmCommand, args, {
    cwd: process.cwd(),
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  child.on("exit", (code, signal) => {
    if (stopping) return;
    stopping = true;
    console.error(`\n${label} stopped (${signal ?? code}); stopping the other process.`);
    stopAll(code && code !== 0 ? code : 1);
  });

  children.push(child);
  return child;
}

function stopAll(exitCode = 0) {
  if (stopping && exitCode !== 0) process.exitCode = exitCode;
  stopping = true;

  for (const child of children) {
    if (!child.pid || child.exitCode !== null) continue;
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      child.kill("SIGTERM");
    }
  }

  process.exitCode = exitCode;
  setTimeout(() => process.exit(exitCode), 500);
}

// Never let a root PORT override the backend's own PORT from backend/.env.
const backendEnv = { ...process.env };
delete backendEnv.PORT;

const frontendEnv = {
  ...process.env,
  PORT: frontendPort,
};

const backendScript = isProd ? "start:prod" : "start:dev";
const frontendScript = isProd ? "start" : "dev";

console.log(`Starting backend (npm run ${backendScript}) on http://localhost:3001`);
console.log(`Starting frontend (npm run ${frontendScript}) on http://localhost:${frontendPort}`);

start("backend", ["--prefix", "backend", "run", backendScript], backendEnv);
start("frontend", ["--prefix", "frontend", "run", frontendScript], frontendEnv);

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
