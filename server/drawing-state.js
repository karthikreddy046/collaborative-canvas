export function createDrawingState() {
  const strokes = [];
  const redoStack = [];

  return {
    addStroke(stroke) {
      strokes.push(stroke);
      redoStack.length = 0; // new action clears redo stack
      return stroke;
    },

    undo() {
      if (strokes.length === 0) return null;
      const removed = strokes.pop();
      redoStack.push(removed);
      return removed;
    },

    redo() {
      if (redoStack.length === 0) return null;
      const restored = redoStack.pop();
      strokes.push(restored);
      return restored;
    },

    clear() {
      strokes.length = 0;
      redoStack.length = 0;
    },

    getStrokes() {
      return strokes;
    }
  };
}
