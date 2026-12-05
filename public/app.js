const statusEl = document.getElementById("status");
const joinPanel = document.getElementById("join");
const chatPanel = document.getElementById("chat");
const messagesEl = document.getElementById("messages");
const roomNameEl = document.getElementById("roomName");
const memberCountEl = document.getElementById("memberCount");
const textEl = document.getElementById("text");

let socket = null;
let displayName = "guest";

function setStatus(text, live) {
  statusEl.textContent = text;
  statusEl.classList.toggle("live", Boolean(live));
}

function addMessage({ kind, name, text }) {
  const li = document.createElement("li");
  li.className = kind;

  if (kind === "system") {
    li.textContent = text;
  } else {
    const who = document.createElement("strong");
    who.textContent = name === displayName ? "You" : name;
    const body = document.createElement("span");
    body.textContent = text;
    li.append(who, body);
  }

  messagesEl.appendChild(li);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function connect() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  socket = new WebSocket(protocol + "//" + location.host);

  socket.addEventListener("open", () => setStatus("Connected", true));
  socket.addEventListener("close", () => {
    setStatus("Disconnected - refresh to reconnect", false);
  });
  socket.addEventListener("error", () => setStatus("Connection error", false));

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);

    if (message.type === "joined") {
      roomNameEl.textContent = "#" + message.room;
      memberCountEl.textContent = message.members + " online";
      joinPanel.classList.add("hidden");
      chatPanel.classList.remove("hidden");
      textEl.focus();
      return;
    }

    if (message.type === "system") {
      addMessage({ kind: "system", text: message.text });
      return;
    }

    if (message.type === "message") {
      addMessage({ kind: "message", name: message.name, text: message.text });
    }
  });
}

document.getElementById("joinBtn").addEventListener("click", () => {
  displayName = document.getElementById("name").value.trim() || "guest";
  const room = document.getElementById("room").value.trim() || "general";
  socket.send(JSON.stringify({ type: "join", name: displayName, room }));
});

document.getElementById("send").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = textEl.value.trim();
  if (!text) return;
  socket.send(JSON.stringify({ type: "message", text }));
  textEl.value = "";
});

textEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    document.getElementById("send").requestSubmit();
  }
});

connect();