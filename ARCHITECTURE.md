# ARCHITECTURE.md — Real-Time Collaborative Drawing Canvas

## 1) High Level Idea (What this app does)
This project is a real-time collaborative whiteboard where multiple users can draw on the same shared canvas at the same time.

When one user draws, other users see the drawing instantly (while it is happening), not after the user finishes the stroke.

---

## 2) Main Components

### Client (Browser)
The client is responsible for:
- Capturing pointer events (`pointerdown`, `pointermove`, `pointerup`)
- Drawing smoothly using the raw HTML Canvas API
- Streaming drawing updates to the server in real-time
- Rendering drawings coming from other users
- Showing online users and their cursor positions
- Updating the canvas after global undo/redo events

### Server (Node.js + Socket.IO)
The server is responsible for:
- Managing users (online list + assigning unique color)
- Receiving drawing events and broadcasting them to other clients
- Storing the global drawing history (strokes)
- Implementing global undo/redo in a consistent way for everyone

---

## 3) Canvas Strategy (Performance + Smooth Drawing)

### Why two canvas layers?
To keep drawing smooth and avoid expensive redraws on every mouse move, the UI uses 2 canvas layers:

1. **mainCanvas**
   - Contains only “committed” strokes (final strokes stored in history)
   - Updated only when a stroke is officially committed by the server

2. **liveCanvas**
   - Used for temporary drawing (live strokes)
   - Used for remote users’ in-progress strokes
   - Used for showing cursor indicators

This approach avoids clearing and redrawing the full canvas on every pointer event, which keeps performance smooth.

---

## 4) Data Model (How drawing is represented)

The entire drawing is stored as a list of strokes.

Each stroke is an object like:

```js
{
  id: "uuid",
  userId: "socketId",
  tool: "brush" | "eraser",
  color: "#ff0000",
  width: 5,
  points: [{x: 10, y: 20}, {x: 12, y: 25}, ...],
  createdAt: 1700000000000
}
