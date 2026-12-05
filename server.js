import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = fileURLToPath(new URL("./public/", import.meta.url));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

export function sanitizeMessage(text, max = 500) {
  if (typeof text !== "string") return "";
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}

export function sanitizeRoom(room) {
  return sanitizeMessage(room, 24)
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function createServer() {
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const requested = url.pathname === "/" ? "/index.html" : url.pathname;
    const filePath = normalize(join(PUBLIC_DIR, requested));

    if (!filePath.startsWith(normalize(PUBLIC_DIR))) {
      response.writeHead(403, { "Content-Type": "text/plain" });
      response.end("Forbidden");
      return;
    }

    try {
      const data = await readFile(filePath);
      response.writeHead(200, {
        "Content-Type": MIME[extname(filePath).toLowerCase()] || "application/octet-stream",
        "Cache-Control": "no-cache"
      });
      response.end(data);
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("Not found");
    }
  });

  const wss = new WebSocketServer({ server });
  const rooms = new Map();

  function send(socket, payload) {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(payload));
  }

  function broadcast(room, payload) {
    const members = rooms.get(room);
    if (!members) return;
    for (const client of members.keys()) send(client, payload);
  }

  wss.on("connection", (socket) => {
    let room = null;
    let name = null;

    function leave() {
      if (!room) return;
      const members = rooms.get(room);
      if (members) {
        members.delete(socket);
        if (members.size === 0) rooms.delete(room);
      }
      broadcast(room, { type: "system", text: `${name} left #${room}` });
      room = null;
    }

    socket.on("message", (raw) => {
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (message.type === "join") {
        const nextRoom = sanitizeRoom(message.room) || "general";
        const nextName = sanitizeMessage(message.name, 24) || "guest";

        if (room) leave();
        room = nextRoom;
        name = nextName;

        if (!rooms.has(room)) rooms.set(room, new Map());
        rooms.get(room).set(socket, name);

        broadcast(room, { type: "system", text: `${name} joined #${room}` });
        send(socket, { type: "joined", room, name, members: rooms.get(room).size });
        return;
      }

      if (message.type === "message" && room) {
        const text = sanitizeMessage(message.text);
        if (!text) return;
        broadcast(room, { type: "message", name, text, at: Date.now() });
      }
    });

    socket.on("close", leave);
    socket.on("error", leave);
  });

  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer().listen(PORT, () => {
    console.log(`Chat app running at http://localhost:${PORT}`);
  });
}