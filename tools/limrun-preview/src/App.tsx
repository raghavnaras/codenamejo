import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RemoteControl, type RemoteControlHandle } from "@limrun/ui";

interface SimulatorInfo {
  ready: boolean;
  id?: string;
  region?: string;
  state?: string;
  endpointWebSocketUrl?: string;
  token?: string;
  consoleUrl?: string;
  error?: string;
}

interface BuildStatus {
  running: boolean;
  exitCode: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  logs: string[];
}

export default function App() {
  const [sim, setSim] = useState<SimulatorInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [build, setBuild] = useState<BuildStatus>({
    running: false,
    exitCode: null,
    startedAt: null,
    finishedAt: null,
    logs: [],
  });
  const [showLogs, setShowLogs] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const remoteRef = useRef<RemoteControlHandle | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const wasBuildingRef = useRef(false);

  const sessionId = useMemo(
    () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `sim-${Date.now()}`),
    [sim?.id]
  );

  const fetchSimulator = useCallback(async () => {
    try {
      const res = await fetch("/api/simulator", { cache: "no-store" });
      const data: SimulatorInfo = await res.json();
      setSim(data);
    } catch (err) {
      setSim({
        ready: false,
        error: err instanceof Error ? err.message : "Failed to reach preview server",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBuildStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/build/status", { cache: "no-store" });
      const data: BuildStatus = await res.json();
      setBuild(data);
      if (wasBuildingRef.current && !data.running && data.exitCode === 0) {
        await fetchSimulator();
      }
      wasBuildingRef.current = data.running;
    } catch {
      // Ignore transient poll errors
    }
  }, [fetchSimulator]);

  useEffect(() => {
    fetchSimulator();
    fetchBuildStatus();
  }, [fetchSimulator, fetchBuildStatus]);

  useEffect(() => {
    if (!build.running) return;
    const timer = setInterval(fetchBuildStatus, 2000);
    return () => clearInterval(timer);
  }, [build.running, fetchBuildStatus]);

  useEffect(() => {
    if (showLogs) {
      logEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [build.logs, showLogs]);

  const startBuild = async () => {
    setActionError(null);
    setShowLogs(true);
    try {
      const res = await fetch("/api/build", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Could not start build");
        return;
      }
      wasBuildingRef.current = true;
      await fetchBuildStatus();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to start build");
    }
  };

  const stopInstances = async () => {
    if (!window.confirm("Stop the cloud iOS simulator and Xcode build sandbox on Limrun?")) {
      return;
    }
    setActionError(null);
    setStopping(true);
    try {
      const res = await fetch("/api/stop", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Failed to stop instances");
      }
      await fetchSimulator();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to stop instances");
    } finally {
      setStopping(false);
    }
  };

  const statusText = build.running
    ? "Building on cloud Mac…"
    : sim?.ready
      ? `Live · ${sim.region ?? "cloud"}`
      : loading
        ? "Checking simulator…"
        : "No simulator running";

  const statusColor = build.running ? "#f59e0b" : sim?.ready ? "#22c55e" : "#9ca3af";

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "10px 16px",
          background: "#111419",
          borderBottom: "1px solid #222730",
          flexShrink: 0,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <strong style={{ fontSize: 14, letterSpacing: 0.2 }}>Codename Jo</strong>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              color: "#d1d5db",
              background: "#1a1f27",
              border: "1px solid #2a313d",
              borderRadius: 999,
              padding: "3px 10px",
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: statusColor,
                display: "inline-block",
              }}
            />
            {statusText}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            onClick={startBuild}
            disabled={build.running}
            style={buttonStyle(build.running ? "#374151" : "#2563eb", "#ffffff", build.running)}
          >
            {build.running ? "Building…" : "Rebuild & Hot Reload"}
          </button>

          <button
            onClick={() => setShowLogs((v) => !v)}
            style={buttonStyle("#1f242d", "#e5e7eb", false)}
          >
            {showLogs ? "Hide Logs" : "Build Logs"}
          </button>

          <button
            onClick={fetchSimulator}
            disabled={loading}
            style={buttonStyle("#1f242d", "#e5e7eb", loading)}
          >
            Refresh
          </button>

          {sim?.ready && (
            <button
              onClick={stopInstances}
              disabled={stopping || build.running}
              style={buttonStyle("#3b1a1e", "#fca5a5", stopping || build.running)}
            >
              {stopping ? "Stopping…" : "Stop Instances"}
            </button>
          )}
        </div>
      </header>

      {actionError && (
        <div
          style={{
            padding: "8px 16px",
            background: "#3b1a1e",
            color: "#fecaca",
            fontSize: 13,
            borderBottom: "1px solid #7f1d1d",
          }}
        >
          {actionError}
        </div>
      )}

      <main
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          position: "relative",
          background: "#0b0d10",
        }}
      >
        <div
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 12,
          }}
        >
          {sim?.ready && sim.endpointWebSocketUrl && sim.token ? (
            <div style={{ width: "100%", height: "100%", maxWidth: 460 }}>
              <RemoteControl
                ref={remoteRef}
                url={sim.endpointWebSocketUrl}
                token={sim.token}
                sessionId={sessionId}
              />
            </div>
          ) : (
            <div
              style={{
                maxWidth: 420,
                textAlign: "center",
                padding: 28,
                background: "#111419",
                border: "1px solid #222730",
                borderRadius: 14,
              }}
            >
              <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>
                {loading ? "Connecting to Limrun…" : "No cloud simulator active"}
              </h2>
              <p style={{ margin: "0 0 18px", fontSize: 13, color: "#9ca3af", lineHeight: 1.5 }}>
                {sim?.error
                  ? sim.error
                  : "Build Codename Jo on a Limrun cloud Mac to launch and stream the live iOS simulator right here."}
              </p>
              <button
                onClick={startBuild}
                disabled={build.running}
                style={buttonStyle(build.running ? "#374151" : "#2563eb", "#ffffff", build.running)}
              >
                {build.running ? "Building on Limrun…" : "Build & Launch Simulator"}
              </button>
            </div>
          )}
        </div>

        {showLogs && (
          <aside
            style={{
              width: "42%",
              minWidth: 300,
              maxWidth: 560,
              borderLeft: "1px solid #222730",
              background: "#0d1015",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                padding: "8px 12px",
                borderBottom: "1px solid #222730",
                fontSize: 12,
                color: "#9ca3af",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>Limrun Build Output</span>
              <span>
                {build.running
                  ? "Running"
                  : build.exitCode === null
                    ? "Idle"
                    : build.exitCode === 0
                      ? "Succeeded"
                      : `Failed (exit ${build.exitCode})`}
              </span>
            </div>
            <pre
              style={{
                flex: 1,
                margin: 0,
                padding: 12,
                overflow: "auto",
                fontSize: 11,
                lineHeight: 1.45,
                color: "#d1d5db",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              }}
            >
              {build.logs.length > 0
                ? build.logs.join("\n")
                : "No build output yet. Click Rebuild & Hot Reload to start a cloud build."}
              <div ref={logEndRef} />
            </pre>
          </aside>
        )}
      </main>
    </div>
  );
}

function buttonStyle(bg: string, color: string, disabled: boolean): React.CSSProperties {
  return {
    background: bg,
    color,
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 8,
    padding: "6px 12px",
    fontSize: 12,
    fontWeight: 600,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.65 : 1,
  };
}
