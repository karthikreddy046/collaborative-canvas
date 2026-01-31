# 🎨 Real-Time Collaborative Drawing Canvas

A real-time multi-user drawing canvas where multiple users can draw together on the same shared board.  
All drawings sync instantly while users are drawing (not after they finish).

---

##  Features Implemented

### Drawing Tools
- Brush tool
- Eraser tool
- Color picker
- Adjustable stroke width

### Real-Time Collaboration
- Live drawing synchronization (other users see strokes while they happen)
- Cursor indicators (see where other users are moving/drawing)
- Online users list with unique color per user

### Global History Control
- Global Undo (any user can undo the latest stroke)
- Global Redo (any user can redo the last undone stroke)
- Clear canvas for everyone

---

## 🛠 Tech Stack
- Frontend: HTML + CSS + JavaScript (raw Canvas API)
- Backend: Node.js + Express
- Real-time communication: Socket.IO
- No drawing/canvas libraries used

---

##  Setup Instructions

### 1) Install dependencies
```bash
npm install
