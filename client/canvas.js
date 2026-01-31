export function createCanvasEngine(mainCanvas, liveCanvas) {
  const mainCtx = mainCanvas.getContext("2d");
  const liveCtx = liveCanvas.getContext("2d");

  const state = {
    tool: "brush",
    color: "#000000",
    width: 5,
    drawing: false,
    currentStroke: null,

    remoteLiveStrokes: new Map(), // strokeId -> stroke
    cursors: new Map() // userId -> {x,y,color}
  };

  let committedStrokes = [];

  function resize() {
    const rect = mainCanvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    for (const c of [mainCanvas, liveCanvas]) {
      c.width = rect.width * dpr;
      c.height = rect.height * dpr;

      const ctx = c.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    redrawMainCanvas();
    redrawLiveLayer();
  }

  function getPoint(evt) {
    const rect = liveCanvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  function drawStroke(ctx, stroke) {
    if (!stroke.points || stroke.points.length < 2) return;

    ctx.save();

    if (stroke.tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = stroke.color;
    }

    ctx.lineWidth = stroke.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);

    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }

    ctx.stroke();
    ctx.restore();
  }

  function clearCanvas(ctx) {
    const rect = liveCanvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
  }

  function redrawMainCanvas() {
    const rect = mainCanvas.getBoundingClientRect();
    mainCtx.clearRect(0, 0, rect.width, rect.height);

    for (const s of committedStrokes) {
      drawStroke(mainCtx, s);
    }
  }

  function redrawLiveLayer() {
    clearCanvas(liveCtx);

    // remote live strokes
    for (const [, stroke] of state.remoteLiveStrokes) {
      drawStroke(liveCtx, stroke);
    }

    // local current stroke preview
    if (state.currentStroke) {
      drawStroke(liveCtx, state.currentStroke);
    }

    // cursors on top
    for (const [, c] of state.cursors) {
      liveCtx.save();
      liveCtx.globalCompositeOperation = "source-over";
      liveCtx.beginPath();
      liveCtx.arc(c.x, c.y, 6, 0, Math.PI * 2);
      liveCtx.fillStyle = c.color || "#ff0000";
      liveCtx.fill();
      liveCtx.restore();
    }
  }

  //Local draw
  function pointerDown(evt) {
    state.drawing = true;
    const p = getPoint(evt);

    state.currentStroke = {
      id: crypto.randomUUID(),
      tool: state.tool,
      color: state.color,
      width: state.width,
      points: [p]
    };

    redrawLiveLayer();
  }

  function pointerMove(evt) {
    if (!state.drawing || !state.currentStroke) return null;

    const p = getPoint(evt);
    state.currentStroke.points.push(p);

    redrawLiveLayer();

    return {
      strokeId: state.currentStroke.id,
      point: p,
      tool: state.currentStroke.tool,
      color: state.currentStroke.color,
      width: state.currentStroke.width
    };
  }

  function pointerUp() {
    if (!state.currentStroke) return null;

    const done = state.currentStroke;
    state.drawing = false;
    state.currentStroke = null;

    //  DO NOT draw on main canvas here (server will commit)
    redrawLiveLayer();

    return done;
  }

  //  Remote live progress
  function remoteStrokeProgress({ strokeId, point, tool, color, width }) {
    const existing = state.remoteLiveStrokes.get(strokeId);

    if (!existing) {
      state.remoteLiveStrokes.set(strokeId, {
        id: strokeId,
        tool,
        color,
        width,
        points: [point]
      });
    } else {
      existing.points.push(point);
    }

    redrawLiveLayer();
  }

  //  Remote commit (server authoritative)
  function remoteStrokeCommit(stroke) {
    state.remoteLiveStrokes.delete(stroke.id);

    committedStrokes.push(stroke);
    drawStroke(mainCtx, stroke);

    redrawLiveLayer();
  }

  //  Global undo/redo sync => redraw all
  function setHistory(strokes) {
    committedStrokes = strokes.slice();
    redrawMainCanvas();
    redrawLiveLayer();
  }

  function updateCursor(userId, x, y, color) {
    state.cursors.set(userId, { x, y, color });
    redrawLiveLayer();
  }

  function removeCursor(userId) {
    state.cursors.delete(userId);
    redrawLiveLayer();
  }

  resize();
  window.addEventListener("resize", resize);

  return {
    setTool: (t) => (state.tool = t),
    setColor: (c) => (state.color = c),
    setWidth: (w) => (state.width = w),

    pointerDown,
    pointerMove,
    pointerUp,

    remoteStrokeProgress,
    remoteStrokeCommit,
    setHistory,

    updateCursor,
    removeCursor,

    getState: () => state
  };
}
