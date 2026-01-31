import { connectSocket } from "./websocket.js";
import { createCanvasEngine } from "./canvas.js";

const socket = connectSocket();

const mainCanvas = document.getElementById("mainCanvas");
const liveCanvas = document.getElementById("liveCanvas");

const brushBtn = document.getElementById("brushBtn");
const eraserBtn = document.getElementById("eraserBtn");
const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
const clearBtn = document.getElementById("clearBtn");

const colorPicker = document.getElementById("colorPicker");
const widthPicker = document.getElementById("widthPicker");
const widthValue = document.getElementById("widthValue");

const usersList = document.getElementById("usersList");
const onlineUsers = document.getElementById("onlineUsers");

const engine = createCanvasEngine(mainCanvas, liveCanvas);

let me = null;
const users = new Map();

/* ---------------- Tool UI ----------- */
function setToolActive(tool) {
  brushBtn.classList.remove("active-tool");
  eraserBtn.classList.remove("active-tool");

  if (tool === "brush") brushBtn.classList.add("active-tool");
  if (tool === "eraser") eraserBtn.classList.add("active-tool");
}

brushBtn.onclick = () => {
  engine.setTool("brush");
  setToolActive("brush");
};

eraserBtn.onclick = () => {
  engine.setTool("eraser");
  setToolActive("eraser");
};

setToolActive("brush");

colorPicker.oninput = (e) => engine.setColor(e.target.value);

widthPicker.oninput = (e) => {
  widthValue.textContent = e.target.value;
  engine.setWidth(Number(e.target.value));
};

/* ------------------- Undo / Redo ------------ */
undoBtn.onclick = () => socket.emit("history:undo");
redoBtn.onclick = () => socket.emit("history:redo");
clearBtn.onclick = () => socket.emit("canvas:clear");

/* ---------------- Pointer Events ------------- */
let buffer = [];
let bufferMeta = null;
let flushTimer = null;

function flushBatch() {
  if (!bufferMeta || buffer.length === 0) return;

  socket.emit("stroke:progress:batch", {
    ...bufferMeta,
    points: buffer
  });

  buffer = [];
}

liveCanvas.addEventListener("pointerdown", (e) => {
  liveCanvas.setPointerCapture(e.pointerId);
  engine.pointerDown(e);
});

liveCanvas.addEventListener("pointermove", (e) => {
  const res = engine.pointerMove(e);

  if (res) {
    bufferMeta = {
      strokeId: res.strokeId,
      tool: res.tool,
      color: res.color,
      width: res.width
    };

    buffer.push(res.point);

    if (!flushTimer) {
      flushTimer = setTimeout(() => {
        flushBatch();
        flushTimer = null;
      }, 16);
    }
  } else {
    const rect = liveCanvas.getBoundingClientRect();
    socket.emit("cursor:move", {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
  }
});

liveCanvas.addEventListener("pointerup", () => {
  flushBatch();

  const stroke = engine.pointerUp();
  if (!stroke) return;

  socket.emit("stroke:end", stroke);

  buffer = [];
  bufferMeta = null;
});

/* ------------ Users UI --------------- */
function renderUsers() {
  usersList.innerHTML = "";
  onlineUsers.textContent = `Online: ${users.size}`;

  users.forEach((u) => {
    const row = document.createElement("div");
    row.className = "userRow";

    const dot = document.createElement("div");
    dot.className = "userDot";
    dot.style.background = u.color;

    const name = document.createElement("div");
    name.className = "userName";
    name.textContent = u.userId === me?.userId ? `${u.userId} (me)` : u.userId;

    row.appendChild(dot);
    row.appendChild(name);
    usersList.appendChild(row);
  });
}

/* -------------- Socket Events ----------- */
socket.on("init", ({ me: myUser, users: list, strokes }) => {
  me = myUser;

  users.clear();
  list.forEach((u) => users.set(u.userId, u));
  renderUsers();

  colorPicker.value = me.color;
  engine.setColor(me.color);

  engine.setHistory(strokes || []);
});

socket.on("user:joined", ({ user }) => {
  users.set(user.userId, user);
  renderUsers();
});

socket.on("user:left", ({ userId }) => {
  users.delete(userId);
  engine.removeCursor(userId);
  renderUsers();
});

socket.on("cursor:update", ({ userId, x, y }) => {
  const u = users.get(userId);
  engine.updateCursor(userId, x, y, u?.color);
});

socket.on("stroke:progress:batch", (data) => {
  data.points.forEach((p) => {
    engine.remoteStrokeProgress({
      strokeId: data.strokeId,
      point: p,
      tool: data.tool,
      color: data.color,
      width: data.width
    });
  });
});

socket.on("stroke:commit", (stroke) => {
  engine.remoteStrokeCommit(stroke);
});

socket.on("history:sync", ({ strokes }) => {
  engine.setHistory(strokes || []);
});
