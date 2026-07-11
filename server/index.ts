import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { WebSocket, WebSocketServer } from "ws";
import {
  isClientMessage,
  type ClientMessage,
  type DebuggerStatus,
  type HealthResponse,
  type ServerMessage,
  type SessionSnapshot,
} from "../shared/protocol.js";
import { BombRunner, probeBombEnvironment } from "./bombRunner.js";
import { config } from "./config.js";
import { DebuggerRunner } from "./debuggerRunner.js";

const runner = new BombRunner(config);
const debuggerRunner = new DebuggerRunner(config);
const sockets = new Set<WebSocket>();
let snapshot: SessionSnapshot = freshSnapshot();
let activeRunId: number | null = null;
let commandQueue: Promise<void> = Promise.resolve();
let disconnectTimer: NodeJS.Timeout | null = null;
let healthCache: { value: HealthResponse; expiresAt: number } | null = null;
let healthProbe: Promise<HealthResponse> | null = null;
let activeDebuggerRunId: number | null = null;
let debuggerStatus: DebuggerStatus = "idle";
let debuggerOutputBuffer = "";

const DEBUGGER_REPLAY_LIMIT = 256 * 1024;

function freshSnapshot(): SessionSnapshot {
  return {
    status: "idle",
    currentPhase: 1,
    defusedPhases: [],
    secretFound: false,
    secretDefused: false,
  };
}

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function broadcast(message: ServerMessage): void {
  for (const socket of sockets) send(socket, message);
}

function publishSnapshot(): void {
  broadcast({ type: "session:snapshot", snapshot });
}

function publishDebuggerStatus(): void {
  broadcast({ type: "debugger:status", status: debuggerStatus });
}

function appendDebuggerOutput(data: string): void {
  debuggerOutputBuffer = `${debuggerOutputBuffer}${data}`.slice(-DEBUGGER_REPLAY_LIMIT);
  for (const socket of sockets) {
    if (socket.bufferedAmount < 512 * 1024) send(socket, { type: "debugger:output", data });
  }
}

runner.on("started", (runId) => {
  if (runId !== activeRunId) return;
  snapshot = { ...snapshot, status: "running", lastError: undefined };
  publishSnapshot();
});
runner.on("output", (runId, text) => {
  if (runId === activeRunId) broadcast({ type: "process:output", text, channel: "stdout" });
});
runner.on("diagnostic", (runId, text) =>
  runId === activeRunId && broadcast({ type: "process:output", text, channel: "diagnostic" }),
);
runner.on("bombEvent", (runId, event) => {
  if (runId !== activeRunId) return;
  if (event.type === "phase-defused") {
    if (snapshot.status !== "running" || event.phase !== snapshot.currentPhase) return;
    snapshot = {
      ...snapshot,
      currentPhase: Math.min(event.phase + 1, 6),
      defusedPhases: [...new Set([...snapshot.defusedPhases, event.phase])],
    };
    broadcast({ type: "phase:defused", phase: event.phase });
  } else if (event.type === "exploded") {
    if (snapshot.status !== "running") return;
    snapshot = { ...snapshot, status: "exploded" };
    broadcast({ type: "bomb:exploded" });
  } else if (event.type === "completed") {
    if (snapshot.status !== "running" || !snapshot.defusedPhases.includes(6)) return;
    snapshot = { ...snapshot, status: "completed", currentPhase: 6 };
    broadcast({ type: "session:completed" });
  } else if (event.type === "secret-found") {
    snapshot = { ...snapshot, secretFound: true };
    broadcast({ type: "secret:found" });
  } else if (event.type === "secret-defused") {
    snapshot = { ...snapshot, secretFound: true, secretDefused: true };
    broadcast({ type: "secret:defused" });
  }
  publishSnapshot();
});
runner.on("error", (runId, error) => {
  if (runId !== activeRunId) return;
  snapshot = { ...snapshot, status: "error", lastError: error.message };
  broadcast({ type: "session:error", message: error.message });
  publishSnapshot();
});
runner.on("exited", (runId, code, expected) => {
  if (runId !== activeRunId || expected) return;
  if (!["exploded", "completed", "stopped", "error"].includes(snapshot.status)) {
    const message = `Bomb process exited unexpectedly (code ${String(code)}).`;
    snapshot = { ...snapshot, status: "error", lastError: message };
    broadcast({ type: "session:error", message });
    publishSnapshot();
  }
});

debuggerRunner.on("started", (runId) => {
  if (runId !== activeDebuggerRunId) return;
  debuggerStatus = "running";
  publishDebuggerStatus();
});
debuggerRunner.on("output", (runId, data) => {
  if (runId === activeDebuggerRunId) appendDebuggerOutput(data);
});
debuggerRunner.on("error", (runId, error) => {
  if (runId !== activeDebuggerRunId) return;
  debuggerStatus = "error";
  broadcast({ type: "debugger:error", message: error.message });
  publishDebuggerStatus();
});
debuggerRunner.on("exited", (runId, code, expected) => {
  if (runId !== activeDebuggerRunId) return;
  activeDebuggerRunId = null;
  if (expected) {
    debuggerStatus = "stopped";
  } else if (debuggerStatus !== "error") {
    debuggerStatus = "error";
    broadcast({
      type: "debugger:error",
      message: `GDB exited unexpectedly (code ${String(code)}).`,
    });
  }
  publishDebuggerStatus();
});

async function handleClientMessage(message: ClientMessage): Promise<void> {
  try {
    if (message.type === "session:start") {
      if (!runner.active) {
        snapshot = { ...freshSnapshot(), status: "starting" };
        publishSnapshot();
        activeRunId = runner.start();
      }
    } else if (message.type === "session:submit") {
      runner.submit(message.text);
    } else if (message.type === "session:restart") {
      await runner.stop();
      activeRunId = null;
      snapshot = { ...freshSnapshot(), status: "starting" };
      publishSnapshot();
      activeRunId = runner.start();
    } else if (message.type === "session:stop") {
      await runner.stop();
      activeRunId = null;
      snapshot = { ...freshSnapshot(), status: "stopped" };
      publishSnapshot();
    } else if (message.type === "debugger:start") {
      if (!debuggerRunner.active) {
        debuggerOutputBuffer = "";
        debuggerStatus = "starting";
        publishDebuggerStatus();
        activeDebuggerRunId = debuggerRunner.start();
      }
    } else if (message.type === "debugger:input") {
      debuggerRunner.input(message.data);
    } else if (message.type === "debugger:stop") {
      await debuggerRunner.stop();
      activeDebuggerRunId = null;
      debuggerStatus = "stopped";
      publishDebuggerStatus();
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (message.type.startsWith("debugger:")) {
      broadcast({ type: "debugger:error", message: errorMessage });
    } else {
      broadcast({ type: "session:error", message: errorMessage });
    }
  }
}

async function getHealth(): Promise<HealthResponse> {
  if (healthCache && healthCache.expiresAt > Date.now()) return healthCache.value;
  if (!healthProbe) {
    healthProbe = probeBombEnvironment(config).then((value) => {
      healthCache = { value, expiresAt: Date.now() + 5000 };
      return value;
    }).finally(() => {
      healthProbe = null;
    });
  }
  return healthProbe;
}

const contentTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

async function handleHttp(request: IncomingMessage, response: ServerResponse) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  const requestUrl = new URL(request.url ?? "/", `http://127.0.0.1:${config.port}`);
  if (requestUrl.pathname === "/api/health") {
    const health = await getHealth();
    response.writeHead(health.ready ? 200 : 503, { "Content-Type": "application/json" });
    response.end(request.method === "HEAD" ? undefined : JSON.stringify(health));
    return;
  }

  if (!existsSync(config.clientDist)) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Client build not found. Run npm run dev or npm run build first.");
    return;
  }

  const requestPath = requestUrl.pathname === "/" ? "/index.html" : decodeURIComponent(requestUrl.pathname);
  const candidate = path.resolve(config.clientDist, `.${requestPath}`);
  const relative = path.relative(config.clientDist, candidate);
  let filePath = candidate;
  if (
    relative.startsWith("..") ||
    path.isAbsolute(relative) ||
    !existsSync(filePath) ||
    statSync(filePath).isDirectory()
  ) {
    filePath = path.join(config.clientDist, "index.html");
  }
  response.writeHead(200, {
    "Content-Type": contentTypes[path.extname(filePath)] ?? "application/octet-stream",
  });
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  const stream = createReadStream(filePath);
  stream.once("error", () => response.destroy());
  stream.pipe(response);
}

const server = createServer((request, response) => {
  void handleHttp(request, response).catch((error) => {
    response.writeHead(500, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: String(error) }));
  });
});

const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 8192 });
const allowedOrigins = new Set(config.allowedOrigins);
server.on("upgrade", (request, socket, head) => {
  const origin = request.headers.origin;
  if (request.url !== "/ws" || !origin || !allowedOrigins.has(origin)) {
    socket.destroy();
    return;
  }
  webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
    webSocketServer.emit("connection", webSocket, request);
  });
});

webSocketServer.on("connection", (socket) => {
  if (disconnectTimer) {
    clearTimeout(disconnectTimer);
    disconnectTimer = null;
  }
  if (sockets.size >= 1) {
    socket.close(1013, "Another local controller is already connected.");
    return;
  }
  sockets.add(socket);
  send(socket, { type: "session:snapshot", snapshot });
  send(socket, { type: "debugger:status", status: debuggerStatus });
  if (debuggerOutputBuffer) {
    send(socket, { type: "debugger:output", data: debuggerOutputBuffer });
  }
  let messageCount = 0;
  let messageWindowStarted = Date.now();
  socket.on("message", (raw, isBinary) => {
    try {
      if (isBinary) {
        socket.close(1003, "Binary messages are not supported.");
        return;
      }
      if (Date.now() - messageWindowStarted >= 1000) {
        messageWindowStarted = Date.now();
        messageCount = 0;
      }
      messageCount += 1;
      if (messageCount > 120) {
        socket.close(1008, "Message rate exceeded.");
        return;
      }
      const value: unknown = JSON.parse(raw.toString());
      if (!isClientMessage(value)) throw new Error("Invalid client message.");
      commandQueue = commandQueue.then(() => {
        if (!sockets.has(socket)) return;
        return handleClientMessage(value);
      }).catch((error) => {
        send(socket, {
          type: "session:error",
          message: error instanceof Error ? error.message : String(error),
        });
      });
    } catch (error) {
      send(socket, {
        type: "session:error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });
  socket.once("close", () => {
    sockets.delete(socket);
    if (sockets.size === 0) {
      disconnectTimer = setTimeout(() => {
        if (sockets.size > 0) return;
        commandQueue = commandQueue.then(async () => {
          if (sockets.size > 0) return;
          await runner.stop();
          await debuggerRunner.stop();
          activeRunId = null;
          activeDebuggerRunId = null;
          snapshot = freshSnapshot();
          debuggerStatus = "idle";
          debuggerOutputBuffer = "";
        });
      }, 2500);
    }
  });
});

function shutdown(): void {
  void Promise.all([runner.stop(), debuggerRunner.stop()]).finally(() =>
    server.close(() => process.exit(0)),
  );
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

server.listen(config.port, config.host, () => {
  console.log(`Bomb Lab bridge listening on http://${config.host}:${config.port}`);
});
