import { WebSocket } from "ws";

const bridgeUrl = process.env.BOMB_BRIDGE_URL ?? "ws://127.0.0.1:8080/ws";
const socket = new WebSocket(bridgeUrl, {
  origin: process.env.BOMB_BRIDGE_ORIGIN ?? "http://127.0.0.1:8080",
});
let transcript = "";
let step = 0;
let finished = false;

const timeout = setTimeout(() => finish(new Error("Timed out waiting for the GDB smoke test.")), 20000);

function finish(error) {
  if (finished) return;
  finished = true;
  clearTimeout(timeout);
  if (socket.readyState === WebSocket.OPEN) socket.close();
  if (error) {
    console.error(`${error.message}\nstep=${step}\n${transcript.slice(-2000)}`);
    process.exitCode = 1;
  } else {
    console.log("GDB smoke passed: prompt -> breakpoint -> inferior input -> registers -> Ctrl-C -> stop.");
  }
}

function sendInput(data) {
  socket.send(JSON.stringify({ type: "debugger:input", data }));
}

socket.on("open", () => socket.send(JSON.stringify({ type: "debugger:start" })));
socket.on("message", (raw) => {
  const message = JSON.parse(raw.toString());
  if (message.type === "debugger:error") return finish(new Error(message.message));
  if (message.type === "debugger:output") transcript += message.data;

  if (step === 0 && message.type === "debugger:status" && message.status === "running") {
    step = 1;
    sendInput("break phase_1\r");
  } else if (step === 1 && /Breakpoint 1 at/.test(transcript)) {
    step = 2;
    transcript = "";
    sendInput("run\r");
  } else if (step === 2 && /Welcome to my fiendish little bomb/.test(transcript)) {
    step = 3;
    transcript = "";
    sendInput("qa-smoke-input\r");
  } else if (step === 3 && /Breakpoint 1,/.test(transcript)) {
    step = 4;
    transcript = "";
    sendInput("info registers rdi\r");
  } else if (step === 4 && /rdi\s+0x/.test(transcript)) {
    step = 5;
    sendInput("\x03");
    socket.send(JSON.stringify({ type: "debugger:stop" }));
  } else if (step === 5 && message.type === "debugger:status" && message.status === "stopped") {
    finish();
  }
});
socket.on("error", finish);
socket.on("close", (code, reason) => {
  if (step < 5 && process.exitCode !== 1) {
    finish(new Error(`Bridge closed early (${code}): ${reason.toString()}`));
  }
});
