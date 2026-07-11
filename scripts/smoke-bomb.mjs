import { WebSocket } from "ws";

const bridgeUrl = process.env.BOMB_BRIDGE_URL ?? "ws://127.0.0.1:8080/ws";
const origin = process.env.BOMB_BRIDGE_ORIGIN ?? "http://127.0.0.1:8080";
const socket = new WebSocket(bridgeUrl, { origin });
let sawRunning = false;
let sawGreeting = false;
let requestedStop = false;
let finished = false;

const timeout = setTimeout(
  () => finish(new Error("Timed out waiting for the Bomb smoke test.")),
  15000,
);

function finish(error) {
  if (finished) return;
  finished = true;
  clearTimeout(timeout);
  if (socket.readyState === WebSocket.OPEN) socket.close();
  if (error) {
    console.error(error.message);
    process.exitCode = 1;
  } else {
    console.log("Bomb smoke passed: start -> prompt -> stop.");
  }
}

function maybeStop() {
  if (!requestedStop && sawRunning && sawGreeting) {
    requestedStop = true;
    socket.send(JSON.stringify({ type: "session:stop" }));
  }
}

socket.on("open", () => socket.send(JSON.stringify({ type: "session:start" })));
socket.on("message", (raw) => {
  const message = JSON.parse(raw.toString());
  if (message.type === "session:error") return finish(new Error(message.message));
  if (message.type === "session:snapshot") {
    if (message.snapshot.status === "running") sawRunning = true;
    if (requestedStop && message.snapshot.status === "stopped") finish();
  }
  if (
    message.type === "process:output" &&
    message.channel === "stdout" &&
    /Welcome to my fiendish little bomb/.test(message.text)
  ) {
    sawGreeting = true;
  }
  maybeStop();
});
socket.on("error", finish);
socket.on("close", (code, reason) => {
  if (!finished) finish(new Error(`Bridge closed early (${code}): ${reason.toString()}`));
});
