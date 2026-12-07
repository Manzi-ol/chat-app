# Chat App

> Project #36 - [Manzi's 100 GitHub Projects Roadmap](https://github.com/Manzi-ol)

Realtime chat rooms built on Node's `http` module and `ws`. No framework, no
database - just a small server and a clean client.

## Features

- Multiple rooms (default: `general`)
- Display names, with validation and trimming
- Join/leave system messages
- Broadcast to everyone in the room
- Message length cap and whitespace collapsing
- Static file server with MIME types and path-traversal protection
- Connection status indicator in the UI
- Tests covering the helpers and a real two-client message exchange

## Run it

```bash
npm install
npm start
```

Open http://localhost:3000 in two browser tabs, join the same room, and chat.

## How it works

The server keeps a `Map` of room name to connected clients:

```js
rooms.get(room).set(socket, name);
```

A message is parsed, sanitized, and sent only to sockets in that room:

```js
for (const [client] of rooms.get(room)) {
  client.send(JSON.stringify({ type: "message", name, text }));
}
```

## Test

```bash
npm test
```

The integration test starts the server on a random port, connects two WebSocket
clients, and asserts that a message from one arrives at the other.

## Layout

| File | Purpose |
|------|---------|
| `server.js` | HTTP server, static files, WebSocket rooms |
| `public/index.html` | Chat UI |
| `public/app.js` | Client WebSocket logic |
| `public/style.css` | Styling |
| `test/server.test.js` | Unit and integration tests |

---

Built by [Manzi](https://github.com/Manzi-ol) - Phase 2: Real Projects.

## Deploy

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Manzi-ol/chat-app)

The repo ships a `render.yaml` blueprint, a `Procfile`, and a `Dockerfile`, so it can run on any container host:

```bash
docker build -t chat-app .
docker run -p 3000:3000 -e PORT=3000 chat-app
```

Static hosting: https://manzi-ol.github.io/
