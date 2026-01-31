import express from "express";
import http from "http";
import { Server } from "socket.io";
import { getOrCreateRoom } from "./rooms.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" }
});

app.use(express.static("client"));

io.on("connection", (socket) => {
  const roomId = "global";
  const room = getOrCreateRoom(roomId);

  socket.join(roomId);

  const user = room.addUser(socket.id);

  //  send init data (users + full strokes history)
  socket.emit("init", {
    me: user,
    users: room.getUsers(),
    strokes: room.state.getStrokes()
  });

  //  tell others new user joined
  socket.to(roomId).emit("user:joined", { user });

  //  cursor position sync
  socket.on("cursor:move", ({ x, y }) => {
    if (typeof x !== "number" || typeof y !== "number") return;

    socket.to(roomId).emit("cursor:update", {
      userId: socket.id,
      x,
      y
    });
  });

  // LIVE drawing (BATCHED points)
  socket.on("stroke:progress:batch", (payload) => {
    if (!payload?.strokeId || !Array.isArray(payload?.points)) return;

    socket.to(roomId).emit("stroke:progress:batch", {
      userId: socket.id,
      strokeId: payload.strokeId,
      tool: payload.tool,
      color: payload.color,
      width: payload.width,
      points: payload.points
    });
  });

  // stroke finished -> store in global server history
  socket.on("stroke:end", (payload) => {
    if (!payload?.id || !Array.isArray(payload?.points)) return;

    const stroke = {
      id: payload.id,
      userId: socket.id,
      tool: payload.tool,
      color: payload.color,
      width: payload.width,
      points: payload.points,
      createdAt: Date.now()
    };

    room.state.addStroke(stroke);

    //  broadcast committed stroke to everyone (including sender)
    io.to(roomId).emit("stroke:commit", stroke);
  });

  //  GLOBAL undo
  socket.on("history:undo", () => {
    room.state.undo();
    io.to(roomId).emit("history:sync", {
      strokes: room.state.getStrokes()
    });
  });

  //  GLOBAL redo
  socket.on("history:redo", () => {
    room.state.redo();
    io.to(roomId).emit("history:sync", {
      strokes: room.state.getStrokes()
    });
  });

  //  GLOBAL clear
  socket.on("canvas:clear", () => {
    room.state.clear();
    io.to(roomId).emit("history:sync", {
      strokes: room.state.getStrokes()
    });
  });

  socket.on("disconnect", () => {
    room.removeUser(socket.id);

    socket.to(roomId).emit("user:left", {
      userId: socket.id
    });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

