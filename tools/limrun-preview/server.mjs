import express from "express";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const distDir = path.join(__dirname, "dist");
const port = Number(process.env.PORT || 5000);

const app = express();
app.use(express.json());

// Never cache preview responses in development so Replit's iframe always loads fresh state.
app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const MAX_LOG_LINES = 400;
const buildState = {
  running: false,
  exitCode: null,
  startedAt: null,
  finishedAt: null,
  logs: [],
};

function appendLog(chunk) {
  const lines = chunk
    .toString("utf8")
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    // Redact any signed stream URL token from the browser log drawer.
    .map((line) => line.replace(/#token=[^\s]+/g, "#token=[redacted]"));
  if (lines.length === 0) return;
  buildState.logs.push(...lines);
  if (buildState.logs.length > MAX_LOG_LINES) {
    buildState.logs.splice(0, buildState.logs.length - MAX_LOG_LINES);
  }
}

app.get("/api/simulator", async (_req, res) => {
  if (!process.env.LIM_API_KEY) {
    return res.status(200).json({
      ready: false,
      error: "LIM_API_KEY is not set in Replit Secrets.",
    });
  }
  try {
    const { stdout } = await execFileAsync("lim", ["ios", "list", "--json"], {
      cwd: repoRoot,
      env: process.env,
      timeout: 20000,
    });
    const instances = JSON.parse(stdout || "[]");
    const readyList = instances
      .filter((inst) => inst?.status?.state === "ready" && inst?.status?.endpointWebSocketUrl)
      .sort((a, b) =>
        String(b?.metadata?.createdAt || "").localeCompare(String(a?.metadata?.createdAt || ""))
      );

    const chosen =
      readyList.find((inst) => inst?.metadata?.displayName !== "onboarding-simulator") ||
      readyList[0];

    if (!chosen) {
      return res.json({ ready: false });
    }

    const id = chosen.metadata?.id;
    return res.json({
      ready: true,
      id,
      region: chosen.status?.region || chosen.metadata?.region,
      state: chosen.status?.state,
      endpointWebSocketUrl: chosen.status?.endpointWebSocketUrl,
      token: chosen.status?.streamToken || chosen.status?.token,
      consoleUrl: id ? `https://console.limrun.com/stream/${id}` : undefined,
    });
  } catch (err) {
    return res.status(200).json({
      ready: false,
      error: err instanceof Error ? err.message : "Failed to query Limrun simulators",
    });
  }
});

app.get("/api/build/status", (_req, res) => {
  res.json(buildState);
});

app.post("/api/build", (_req, res) => {
  if (!process.env.LIM_API_KEY) {
    return res.status(400).json({ error: "LIM_API_KEY is not set in Replit Secrets." });
  }
  if (buildState.running) {
    return res.status(409).json({ error: "A Limrun build is already running." });
  }

  buildState.running = true;
  buildState.exitCode = null;
  buildState.startedAt = new Date().toISOString();
  buildState.finishedAt = null;
  buildState.logs = ["Starting Limrun cloud simulator build…"];

  const child = spawn("bash", ["scripts/limrun-build-simulator.sh"], {
    cwd: repoRoot,
    env: process.env,
  });

  child.stdout.on("data", appendLog);
  child.stderr.on("data", appendLog);
  child.on("close", (code) => {
    buildState.running = false;
    buildState.exitCode = code ?? 1;
    buildState.finishedAt = new Date().toISOString();
    appendLog(code === 0 ? "Build finished cleanly." : `Build exited with code ${code}.`);
  });
  child.on("error", (err) => {
    buildState.running = false;
    buildState.exitCode = 1;
    buildState.finishedAt = new Date().toISOString();
    appendLog(`Failed to spawn build script: ${err.message}`);
  });

  return res.json({ started: true });
});

app.post("/api/stop", async (_req, res) => {
  if (buildState.running) {
    return res.status(409).json({ error: "Wait for the active build to finish first." });
  }
  const errors = [];
  for (const args of [
    ["ios", "delete"],
    ["xcode", "delete"],
  ]) {
    try {
      await execFileAsync("lim", args, { cwd: repoRoot, env: process.env, timeout: 30000 });
    } catch (err) {
      errors.push(`${args.join(" ")}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return res.json({ stopped: true, warnings: errors });
});

app.use(express.static(distDir));
app.get("/{*splat}", (_req, res) => {
  res.sendFile(path.join(distDir, "index.html"));
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Codename Jo Limrun preview listening on http://0.0.0.0:${port}`);
});
