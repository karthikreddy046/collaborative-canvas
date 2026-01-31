import { createDrawingState } from "./drawing-state.js";

const rooms = new Map();

function pickColor() {
  const colors = [
    "#ff4757",
    "#1e90ff",
    "#2ed573",
    "#ffa502",
    "#a55eea",
    "#00d2d3",
    "#ff6b81",
    "#3742fa"
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

export function getOrCreateRoom(roomId) {
  if (rooms.has(roomId)) return rooms.get(roomId);

  const room = {
    id: roomId,

    //  global drawing state stored on server
    state: createDrawingState(),

    users: new Map(),

    addUser(userId) {
      const user = { userId, color: pickColor() };
      this.users.set(userId, user);
      return user;
    },

    removeUser(userId) {
      this.users.delete(userId);
    },

    getUsers() {
      return Array.from(this.users.values());
    }
  };

  rooms.set(roomId, room);
  return room;
}
