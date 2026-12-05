import test from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";
import { createServer, sanitizeMessage, sanitizeRoom } from "../server.js";

function once(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve));
}

function waitForMessage(socket, predicate) {
  return new Promise((resolve) => {
    function handler(raw) {
      const message = JSON.parse(raw.toString());
      if (predicate(message)) {
        socket.off("message", handler);
        resolve(message);
      }
    }
    socket.on("message", handler);
  });
}

test("sanitizeMessage trims and collapses whitespace", () => {
  assert.equal(sanitizeMessage("  hello   world  "), "hello world");
});

test("sanitizeMessage caps length", () => {
  assert.equal(sanitizeMessage("x".repeat(50), 10).length, 10);
});

test("sanitizeMessage rejects non-strings", () => {
  assert.equal(sanitizeMessage(null), "");
  assert.equal(sanitizeMessage({}), "");
});

test("sanitizeRoom keeps safe characters", () => {
  assert.equal(sanitizeRoom("My Room!! 123"), "my-room-123");
});

test("two clients can chat in a room", async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  const alice = new WebSocket(`ws://127.0.0.1:${port}`);
  const bob = new WebSocket(`ws://127.0.0.1:${port}`);
  await Promise.all([once(alice, "open"), once(bob, "open")]);

  alice.send(JSON.stringify({ type: "join", room: "test", name: "Alice" }));
  bob.send(JSON.stringify({ type: "join", room: "test", name: "Bob" }));

  await waitForMessage(alice, (message) => message.type === "joined");
  await waitForMessage(bob, (message) => message.type === "joined");

  const received = waitForMessage(bob, (message) => message.type === "message");
  alice.send(JSON.stringify({ type: "message", text: "  hello   room  " }));

  const message = await received;
  assert.equal(message.text, "hello room");
  assert.equal(message.name, "Alice");

  alice.close();
  bob.close();
  await new Promise((resolve) => server.close(resolve));
});