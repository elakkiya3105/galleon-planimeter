const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const titleOverlay = document.getElementById('titleOverlay');
const startBtn = document.getElementById('startBtn');
const hud = document.getElementById('hud');
const levelNumberEl = document.getElementById('levelNumber');
const targetAreaEl = document.getElementById('targetArea');
const currentAreaEl = document.getElementById('currentArea');
const timerBadgeEl = document.getElementById('timerBadge');
const timerDisplayEl = document.getElementById('timerDisplay');
const progressBarEl = document.getElementById('progressBar');
const hudStatusEl = document.getElementById('hudStatus');
const levelCompleteOverlay = document.getElementById('levelCompleteOverlay');
const levelCompleteTitleEl = document.getElementById('levelCompleteTitle');
const levelCompleteDescEl = document.getElementById('levelCompleteDesc');
const completedTargetAreaEl = document.getElementById('completedTargetArea');
const nextLevelBtn = document.getElementById('nextLevelBtn');

const LEVELS = {
  1: {
    gridSize: 60,
    targetArea: 12,
    deckBounds: { minCol: 1, maxCol: 15, minRow: 1, maxRow: 9 },
    startCol: 8,
    startRow: 5,
  },
  2: {
    gridSize: 60,
    targetArea: 24,
    timeLimit: 60,
    deckBounds: { minCol: 1, maxCol: 15, minRow: 1, maxRow: 9 },
    startCol: 8,
    startRow: 5,
  },
  3: {
    gridSize: 60,
    targetArea: 4,
    timeLimit: 90,
    deckBounds: { minCol: 0, maxCol: 16, minRow: 0, maxRow: 10 },
    startCol: 8,
    startRow: 5,
  },
  4: {
    gridSize: 60,
    targetArea: 6,
    timeLimit: 120,
    deckBounds: { minCol: 0, maxCol: 16, minRow: 0, maxRow: 10 },
    startCol: 8,
    startRow: 5,
  },
  5: {
    gridSize: 60,
    targetArea: 9,
    timeLimit: 150,
    deckBounds: { minCol: 0, maxCol: 16, minRow: 0, maxRow: 10 },
    startCol: 8,
    startRow: 5,
  },
};

let GRID_SIZE = LEVELS[1].gridSize;
let GRID_COLS = canvas.width / GRID_SIZE;
let GRID_ROWS = canvas.height / GRID_SIZE;
let DECK_BOUNDS = LEVELS[1].deckBounds;

const gameState = {
  started: false,
  level: 1,
  unlockedLevel: 1,
  levelCompleted: false,
  levelFailed: false,
  tracing: false,
  targetArea: LEVELS[1].targetArea,
  capturedArea: 0,
  timeRemaining: null,
  completionMessage: '',
  completionTimer: 0,
  warningMessage: '',
  warningTimer: 0,
  conveyorActivationCount: 0,
  activeConveyorId: null,
};

const player = {
  col: 12,
  row: 10,
  x: 12 * GRID_SIZE,
  y: 10 * GRID_SIZE,
  radius: 11,
  moveDelay: 0.11, // seconds between grid steps when holding arrow keys
  moveTimer: 0,
};

// Moveable boundary wheels on the galleon deck
const boundaryWheels = {
  pivot: { x: 9 * GRID_SIZE, y: 10 * GRID_SIZE, angle: 0 },
  tracer: { x: 12 * GRID_SIZE, y: 10 * GRID_SIZE, angle: 0 },
};

// Boundary points along grid intersections: [{ col, row }, ...]
let tracePath = [];
// Completed territory polygons: [[{ col, row }, ...], ...]
let capturedTerritories = [];
// Moving ballast obstacles for Level 2
let ballastObstacles = [];
// Moving conveyors for Level 2
let conveyors = [];
let victoryParticles = [];

const keys = {
  ArrowUp: false,
  ArrowDown: false,
  ArrowLeft: false,
  ArrowRight: false,
};

let lastTime = 0;

function drawOceanBackground() {
  const { width, height } = canvas;

  // Deep-sea vertical gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#0d3b59');
  oceanGrad.addColorStop(0.55, '#072236');
  oceanGrad.addColorStop(1, '#04121d');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle surface light rays
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 190;
    const rayGrad = ctx.createLinearGradient(x, 0, x + 90, height * 0.78);
    rayGrad.addColorStop(0, 'rgba(135, 215, 240, 0.14)');
    rayGrad.addColorStop(1, 'rgba(135, 215, 240, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(x - 35, 0);
    ctx.lineTo(x + 45, 0);
    ctx.lineTo(x + 150, height * 0.8);
    ctx.lineTo(x - 20, height * 0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Sandy seabed
  const sandGrad = ctx.createLinearGradient(0, height - 110, 0, height);
  sandGrad.addColorStop(0, '#3a3324');
  sandGrad.addColorStop(1, '#231e14');
  ctx.fillStyle = sandGrad;
  ctx.beginPath();
  ctx.moveTo(0, height - 75);
  ctx.quadraticCurveTo(width * 0.25, height - 105, width * 0.52, height - 80);
  ctx.quadraticCurveTo(width * 0.78, height - 55, width, height - 90);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
}

function drawSunkenPirateShipLevel2() {
  ctx.save();
  // Larger twin-masted flagship wreck tilted in the opposite direction
  ctx.translate(480, 445);
  ctx.rotate(0.07);

  // Main mast & mizzen mast
  ctx.strokeStyle = '#362314';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-45, -50);
  ctx.lineTo(-55, -230);
  ctx.stroke();

  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(110, -45);
  ctx.lineTo(125, -190);
  ctx.stroke();

  // Tattered flagship sails
  ctx.fillStyle = 'rgba(170, 195, 200, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-115, -180);
  ctx.lineTo(5, -175);
  ctx.quadraticCurveTo(-15, -115, -45, -100);
  ctx.quadraticCurveTo(-85, -125, -115, -180);
  ctx.fill();

  // Flagship hull with raised stern castle
  ctx.fillStyle = '#442b17';
  ctx.strokeStyle = '#241509';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-240, -70); // high stern castle
  ctx.lineTo(-210, 45);
  ctx.quadraticCurveTo(0, 75, 215, 38);
  ctx.lineTo(270, -38);  // bow
  ctx.lineTo(165, -38);
  ctx.lineTo(130, -25);  // main deck
  ctx.lineTo(-145, -25);
  ctx.lineTo(-175, -70);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deck cargo hatch
  ctx.fillStyle = '#2b1a0d';
  ctx.strokeStyle = '#8c6d3b';
  ctx.lineWidth = 2;
  ctx.fillRect(-55, -18, 110, 22);
  ctx.strokeRect(-55, -18, 110, 22);

  // Portholes
  ctx.fillStyle = '#102432';
  for (let i = -160; i <= 150; i += 44) {
    ctx.beginPath();
    ctx.arc(i, 12, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawSunkenPirateShipLevel5() {
  ctx.save();
  ctx.translate(480, 460);

  // Grand sunken galleon masts
  ctx.strokeStyle = 'rgba(30, 20, 12, 0.85)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-90, -45);
  ctx.lineTo(-95, -220);
  ctx.moveTo(95, -45);
  ctx.lineTo(100, -195);
  ctx.stroke();

  // Hull with subtle golden trim
  ctx.fillStyle = 'rgba(46, 30, 18, 0.88)';
  ctx.strokeStyle = '#c59b49';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-240, -50);
  ctx.lineTo(-195, 45);
  ctx.quadraticCurveTo(0, 75, 195, 45);
  ctx.lineTo(250, -45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawSunkenPirateShip() {
  if (gameState.level === 2) {
    drawSunkenPirateShipLevel2();
    return;
  }
  ctx.save();
  // Position and tilt the sunken galleon on the seabed
  ctx.translate(470, 455);
  ctx.rotate(-0.12);

  // Broken main mast & rigging
  ctx.strokeStyle = '#3b2818';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-20, -45);
  ctx.lineTo(-10, -210);
  ctx.stroke();

  // Foremast (snapped)
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(115, -40);
  ctx.lineTo(130, -145);
  ctx.lineTo(165, -120);
  ctx.stroke();

  // Yardarm & tattered sail
  ctx.strokeStyle = '#4a3320';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-85, -160);
  ctx.lineTo(65, -150);
  ctx.stroke();

  ctx.fillStyle = 'rgba(182, 174, 150, 0.35)';
  ctx.beginPath();
  ctx.moveTo(-80, -158);
  ctx.lineTo(60, -148);
  ctx.quadraticCurveTo(42, -95, 18, -82);
  ctx.quadraticCurveTo(-20, -108, -58, -76);
  ctx.closePath();
  ctx.fill();

  // Galleon hull
  ctx.fillStyle = '#4d321c';
  ctx.strokeStyle = '#2b1a0d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-190, -45); // stern top
  ctx.lineTo(-165, 42);  // stern bottom
  ctx.quadraticCurveTo(0, 68, 175, 32); // keel
  ctx.lineTo(225, -40);  // bowsprit base
  ctx.lineTo(145, -35);  // foredeck
  ctx.lineTo(110, -22);  // waist
  ctx.lineTo(-110, -22);
  ctx.lineTo(-140, -55); // quarterdeck
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bowsprit
  ctx.strokeStyle = '#3b2818';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(205, -32);
  ctx.lineTo(285, -62);
  ctx.stroke();

  // Portholes
  ctx.fillStyle = '#132836';
  ctx.strokeStyle = '#8c6d3b';
  ctx.lineWidth = 2;
  for (let i = -110; i <= 100; i += 42) {
    ctx.beginPath();
    ctx.arc(i, 6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Subtle seaweed silhouettes
  ctx.strokeStyle = 'rgba(34, 92, 68, 0.7)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  [-155, -75, 95, 160].forEach((x, idx) => {
    ctx.beginPath();
    ctx.moveTo(x, 45);
    ctx.quadraticCurveTo(x + (idx % 2 === 0 ? 14 : -14), 10, x + 4, -22);
    ctx.stroke();
  });

  ctx.restore();
}

function drawTargetZone() {
  const cols = gameState.level >= 4 ? 3 : 2;
  const rows = gameState.level === 5 ? 3 : 2;
  const startCol = Math.floor(GRID_COLS / 2) - Math.floor(cols / 2);
  const startRow = Math.floor(GRID_ROWS / 2) - Math.floor(rows / 2);
  const x = startCol * GRID_SIZE;
  const y = startRow * GRID_SIZE;
  const w = GRID_SIZE * cols;
  const h = GRID_SIZE * rows;
  const size = w; // used by guided path below

  const isGold = gameState.level === 5;
  const borderColor = isGold ? '#ffd700' : '#39ff14';

  ctx.save();
  ctx.fillStyle = isGold ? 'rgba(255, 215, 0, 0.14)' : 'rgba(57, 255, 20, 0.14)';
  ctx.fillRect(x, y, w, h);

  ctx.shadowColor = borderColor;
  ctx.shadowBlur = gameState.level >= 4 ? 16 : 0;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.shadowBlur = 0;

  // Inner 2x2 cell dividers
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + GRID_SIZE, y);
  ctx.lineTo(x + GRID_SIZE, y + size);
  ctx.moveTo(x, y + GRID_SIZE);
  ctx.lineTo(x + size, y + GRID_SIZE);
  ctx.stroke();

  // Guided tracing path around the four boxes with directional arrows
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = 'rgba(255, 228, 161, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 6, y - 6, size + 12, size + 12);
  ctx.setLineDash([]);

  const drawArrow = (ax, ay, angle) => {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = '#ffe4a1';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawArrow(x + size / 2, y - 6, 0);              // Top: right
  drawArrow(x + size + 6, y + size / 2, Math.PI / 2); // Right: down
  drawArrow(x + size / 2, y + size + 6, Math.PI);     // Bottom: left
  drawArrow(x - 6, y + size / 2, -Math.PI / 2);       // Left: up
  ctx.restore();
}

function drawGrid() {
  const { width, height } = canvas;
  ctx.save();

  // Subtle background grid across the entire canvas
  for (let c = 0; c <= GRID_COLS; c++) {
    const x = c * GRID_SIZE;
    const isMajor = c % 4 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(6, 18, 28, 0.92)' : 'rgba(12, 32, 48, 0.78)';
    ctx.lineWidth = isMajor ? 2.8 : 2.0;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let r = 0; r <= GRID_ROWS; r++) {
    const y = r * GRID_SIZE;
    const isMajor = r % 4 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(6, 18, 28, 0.92)' : 'rgba(12, 32, 48, 0.78)';
    ctx.lineWidth = isMajor ? 2.8 : 2.0;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Highlighted equal-sized grid on the galleon deck
  const deckX = DECK_BOUNDS.minCol * GRID_SIZE;
  const deckY = DECK_BOUNDS.minRow * GRID_SIZE;
  const deckW = (DECK_BOUNDS.maxCol - DECK_BOUNDS.minCol) * GRID_SIZE;
  const deckH = (DECK_BOUNDS.maxRow - DECK_BOUNDS.minRow) * GRID_SIZE;

  ctx.fillStyle = 'rgba(246, 213, 142, 0.08)';
  ctx.fillRect(deckX, deckY, deckW, deckH);

  ctx.strokeStyle = 'rgba(246, 213, 142, 0.55)';
  ctx.lineWidth = 1.4;
  for (let c = DECK_BOUNDS.minCol; c <= DECK_BOUNDS.maxCol; c++) {
    const x = c * GRID_SIZE;
    ctx.beginPath();
    ctx.moveTo(x, deckY);
    ctx.lineTo(x, deckY + deckH);
    ctx.stroke();
  }
  for (let r = DECK_BOUNDS.minRow; r <= DECK_BOUNDS.maxRow; r++) {
    const y = r * GRID_SIZE;
    ctx.beginPath();
    ctx.moveTo(deckX, y);
    ctx.lineTo(deckX + deckW, y);
    ctx.stroke();
  }

  ctx.restore();
}

function calculatePolygonAreaCells(points) {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const curr = points[i];
    const next = points[(i + 1) % points.length];
    sum += curr.col * next.row - next.col * curr.row;
  }
  return Math.abs(sum) / 2;
}

function drawTraces() {
  ctx.save();

  // Captured territory polygons
  for (const poly of capturedTerritories) {
    if (poly.length < 3) continue;
    ctx.fillStyle = 'rgba(126, 200, 217, 0.28)';
    ctx.strokeStyle = '#7ec8d9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    poly.forEach((pt, idx) => {
      const px = pt.col * GRID_SIZE;
      const py = pt.row * GRID_SIZE;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Active boundary trace along grid lines
  if (tracePath.length > 0) {
    ctx.shadowColor = '#f6d58e';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#ffe4a1';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    tracePath.forEach((pt, idx) => {
      const px = pt.col * GRID_SIZE;
      const py = pt.row * GRID_SIZE;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Highlight each traced grid node
    ctx.fillStyle = '#f6d58e';
    for (let i = 1; i < tracePath.length; i++) {
      ctx.beginPath();
      ctx.arc(tracePath[i].col * GRID_SIZE, tracePath[i].row * GRID_SIZE, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Start node marker (pulse/ring to show where to close the loop)
    const start = tracePath[0];
    ctx.strokeStyle = '#7ec8d9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(start.col * GRID_SIZE, start.row * GRID_SIZE, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7ec8d9';
    ctx.beginPath();
    ctx.arc(start.col * GRID_SIZE, start.row * GRID_SIZE, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawWheel(wheel, radius, spokeColor) {
  ctx.save();
  ctx.translate(wheel.x, wheel.y);
  ctx.rotate(wheel.angle);

  // Outer brass rim
  ctx.strokeStyle = '#c59337';
  ctx.lineWidth = 3;
  ctx.fillStyle = 'rgba(35, 24, 12, 0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating spokes
  ctx.strokeStyle = spokeColor;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -radius, Math.sin(a) * -radius);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }

  // Hub
  ctx.fillStyle = '#ffe4a1';
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function initConveyors() {
  conveyors = [
    { id: 0, minCol: 8, maxCol: 13, minRow: 10, maxRow: 11, dirX: 1, dirY: 0, phase: 0 },
    { id: 1, minCol: 14, maxCol: 19, minRow: 10, maxRow: 11, dirX: -1, dirY: 0, phase: 0 },
    { id: 2, minCol: 11, maxCol: 16, minRow: 13, maxRow: 14, dirX: 1, dirY: 0, phase: 0 },
    { id: 3, minCol: 20, maxCol: 22, minRow: 12, maxRow: 15, dirX: 0, dirY: -1, phase: 0 },
  ];
}

function isPointOnConveyor(col, row, conv) {
  return col >= conv.minCol && col <= conv.maxCol && row >= conv.minRow && row <= conv.maxRow;
}

function updateConveyors(dt) {
  if ((gameState.level !== 2 && gameState.level !== 3 && gameState.level !== 4 && gameState.level !== 5) || !gameState.started || gameState.levelCompleted) return;

  let currentConv = null;
  for (const conv of conveyors) {
    conv.phase = (conv.phase + dt * 45) % 24;
    if (isPointOnConveyor(player.col, player.row, conv)) {
      currentConv = conv;
    }
  }

  // Detect entering/activating a conveyor
  if (currentConv && gameState.activeConveyorId !== currentConv.id) {
    gameState.activeConveyorId = currentConv.id;
    gameState.conveyorActivationCount += 1;

    // Reverse adjacent conveyor directions after every third activation
    if (gameState.conveyorActivationCount % 3 === 0) {
      for (const conv of conveyors) {
        if (conv.id !== currentConv.id && Math.abs(conv.id - currentConv.id) <= 1) {
          conv.dirX *= -1;
          conv.dirY *= -1;
        }
      }
      gameState.completionMessage = '3rd conveyor activation! Adjacent conveyors reversed';
      gameState.completionTimer = 2.2;
    }
  } else if (!currentConv) {
    gameState.activeConveyorId = null;
  }

  // Conveyors influence the movement & rotation of boundary wheels
  if (currentConv) {
    boundaryWheels.tracer.angle += (currentConv.dirX + currentConv.dirY) * dt * 6;
    boundaryWheels.pivot.angle += (currentConv.dirX + currentConv.dirY) * dt * 3;
    // Gently drift the tracer wheel visually along the conveyor direction
    boundaryWheels.tracer.x += currentConv.dirX * 8;
    boundaryWheels.tracer.y += currentConv.dirY * 8;
  }
}

function drawConveyors() {
  if (gameState.level !== 2) return;
  ctx.save();

  for (const conv of conveyors) {
    const x = conv.minCol * GRID_SIZE;
    const y = conv.minRow * GRID_SIZE;
    const w = (conv.maxCol - conv.minCol) * GRID_SIZE;
    const h = (conv.maxRow - conv.minRow) * GRID_SIZE;

    // Conveyor belt base
    ctx.fillStyle = 'rgba(42, 74, 92, 0.55)';
    ctx.strokeStyle = 'rgba(126, 200, 217, 0.65)';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    // Animated directional chevrons
    ctx.strokeStyle = '#7ec8d9';
    ctx.lineWidth = 2;
    const step = 24;
    if (conv.dirX !== 0) {
      const cy = y + h / 2;
      for (let cx = x + 12; cx < x + w - 8; cx += step) {
        const offset = conv.dirX > 0 ? conv.phase : -conv.phase;
        const px = x + (((cx - x + offset) % w + w) % w);
        ctx.beginPath();
        ctx.moveTo(px - 5 * conv.dirX, cy - 6);
        ctx.lineTo(px + 5 * conv.dirX, cy);
        ctx.lineTo(px - 5 * conv.dirX, cy + 6);
        ctx.stroke();
      }
    } else if (conv.dirY !== 0) {
      const cx = x + w / 2;
      for (let cy = y + 12; cy < y + h - 8; cy += step) {
        const offset = conv.dirY > 0 ? conv.phase : -conv.phase;
        const py = y + (((cy - y + offset) % h + h) % h);
        ctx.beginPath();
        ctx.moveTo(cx - 6, py - 5 * conv.dirY);
        ctx.lineTo(cx, py + 5 * conv.dirY);
        ctx.lineTo(cx + 6, py - 5 * conv.dirY);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function initBallastObstacles(levelNum) {
  if (levelNum === 3) {
    ballastObstacles = [
      { x: 4 * GRID_SIZE, y: 3 * GRID_SIZE, vx: 85, vy: 0, radius: 13 },
      { x: 12 * GRID_SIZE, y: 7 * GRID_SIZE, vx: -95, vy: 0, radius: 13 },
      { x: 5 * GRID_SIZE, y: 5 * GRID_SIZE, length: 54, angle: 0, rotSpeed: 1.4, isBarrier: true },
      { x: 11 * GRID_SIZE, y: 5 * GRID_SIZE, length: 54, angle: Math.PI / 2, rotSpeed: -1.4, isBarrier: true },
    ];
    return;
  }
  if (levelNum === 4) {
    ballastObstacles = [
      { x: 8 * GRID_SIZE, y: 14 * GRID_SIZE, vx: 65, vy: 0, radius: 14, angle: 0, isWheel: true },
    ];
    return;
  }
  if (levelNum === 5) {
    ballastObstacles = [
      { x: 6 * GRID_SIZE, y: 6 * GRID_SIZE, vx: 60, vy: 0, radius: 14, angle: 0, isWheel: true },
      { x: 24 * GRID_SIZE, y: 14 * GRID_SIZE, vx: -70, vy: 0, radius: 14, angle: 0, isWheel: true },
    ];
    return;
  }
  ballastObstacles = [
    { x: 9 * GRID_SIZE, y: 10 * GRID_SIZE, vx: 120, vy: 0, radius: 13 },
    { x: 22 * GRID_SIZE, y: 12 * GRID_SIZE, vx: -165, vy: 0, radius: 13 },
    { x: 13 * GRID_SIZE, y: 14 * GRID_SIZE, vx: 0, vy: -140, radius: 13 },
    { x: 19 * GRID_SIZE, y: 9 * GRID_SIZE, vx: 0, vy: 185, radius: 13 },
  ];
}

function updateBallastObstacles(dt) {
  if ((gameState.level !== 2 && gameState.level !== 3 && gameState.level !== 4 && gameState.level !== 5) || !gameState.started || gameState.levelCompleted) return;

  const minX = DECK_BOUNDS.minCol * GRID_SIZE;
  const maxX = DECK_BOUNDS.maxCol * GRID_SIZE;
  const minY = DECK_BOUNDS.minRow * GRID_SIZE;
  const maxY = DECK_BOUNDS.maxRow * GRID_SIZE;

  if (gameState.level === 3) {
    // Narrow pathway guide walls (clear of START and 2x2 target goal)
    ctx.fillStyle = 'rgba(42, 28, 16, 0.85)';
    ctx.strokeStyle = '#8c6d3b';
    ctx.lineWidth = 2;
    ctx.fillRect(2 * GRID_SIZE, 2 * GRID_SIZE, 4 * GRID_SIZE, 14);
    ctx.strokeRect(2 * GRID_SIZE, 2 * GRID_SIZE, 4 * GRID_SIZE, 14);
    ctx.fillRect(10 * GRID_SIZE, 8 * GRID_SIZE - 14, 4 * GRID_SIZE, 14);
    ctx.strokeRect(10 * GRID_SIZE, 8 * GRID_SIZE - 14, 4 * GRID_SIZE, 14);
  }
  for (const obs of ballastObstacles) {
    if (obs.isBarrier) {
      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.rotate(obs.angle);
      ctx.fillStyle = '#d96b43';
      ctx.strokeStyle = '#ffe4a1';
      ctx.lineWidth = 2;
      ctx.fillRect(-obs.length / 2, -5, obs.length, 10);
      ctx.strokeRect(-obs.length / 2, -5, obs.length, 10);
      ctx.restore();
      continue;
    }
    if (obs.isBarrier) {
      obs.angle += obs.rotSpeed * dt;
      const dx = player.x - obs.x;
      const dy = player.y - obs.y;
      const cos = Math.cos(-obs.angle);
      const sin = Math.sin(-obs.angle);
      const localX = dx * cos - dy * sin;
      const localY = dx * sin + dy * cos;
      if (Math.abs(localX) < obs.length / 2 + player.radius - 3 && Math.abs(localY) < 6 + player.radius - 3) {
        gameState.levelCompleted = true;
        gameState.levelFailed = true;
        levelCompleteTitleEl.textContent = 'Game Over';
        levelCompleteDescEl.innerHTML = 'You hit a rotating barrier!';
        nextLevelBtn.textContent = 'Retry';
        levelCompleteOverlay.classList.remove('hidden');
        break;
      }
      continue;
    }
    obs.x += obs.vx * dt;
    obs.y += obs.vy * dt;

    if (obs.x <= minX || obs.x >= maxX) {
      obs.vx *= -1;
      obs.x = Math.max(minX, Math.min(maxX, obs.x));
    }
    if (obs.y <= minY || obs.y >= maxY) {
      obs.vy *= -1;
      obs.y = Math.max(minY, Math.min(maxY, obs.y));
    }

    // Check collision with player cursor
    const dist = Math.hypot(player.x - obs.x, player.y - obs.y);
    if (dist < player.radius + obs.radius - 2) {
      gameState.tracing = false;
      tracePath = [];
      player.col = LEVELS[2].startCol;
      player.row = LEVELS[2].startRow;
      player.x = player.col * GRID_SIZE;
      player.y = player.row * GRID_SIZE;
      gameState.completionMessage = 'Hit by ballast! Trace reset — avoid obstacles';
      gameState.completionTimer = 2.0;
      gameState.warningMessage = 'WARNING: Ballast hit! Tracing path reset — try again.';
      gameState.warningTimer = 2.5;
      break;
    }
  }
}

function drawBallastObstacles() {
  if (gameState.level !== 2) return;
  ctx.save();

  if (gameState.level === 3) {
    // Narrow pathway guide walls (clear of START and 2x2 target goal)
    ctx.fillStyle = 'rgba(42, 28, 16, 0.85)';
    ctx.strokeStyle = '#8c6d3b';
    ctx.lineWidth = 2;
    ctx.fillRect(2 * GRID_SIZE, 2 * GRID_SIZE, 4 * GRID_SIZE, 14);
    ctx.strokeRect(2 * GRID_SIZE, 2 * GRID_SIZE, 4 * GRID_SIZE, 14);
    ctx.fillRect(10 * GRID_SIZE, 8 * GRID_SIZE - 14, 4 * GRID_SIZE, 14);
    ctx.strokeRect(10 * GRID_SIZE, 8 * GRID_SIZE - 14, 4 * GRID_SIZE, 14);
  }
  for (const obs of ballastObstacles) {
    if (obs.isBarrier) {
      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.rotate(obs.angle);
      ctx.fillStyle = '#d96b43';
      ctx.strokeStyle = '#ffe4a1';
      ctx.lineWidth = 2;
      ctx.fillRect(-obs.length / 2, -5, obs.length, 10);
      ctx.strokeRect(-obs.length / 2, -5, obs.length, 10);
      ctx.restore();
      continue;
    }
    // Subtle danger aura
    ctx.fillStyle = 'rgba(220, 80, 60, 0.22)';
    ctx.beginPath();
    ctx.arc(obs.x, obs.y, obs.radius + 5, 0, Math.PI * 2);
    ctx.fill();

    // Iron ballast sphere
    ctx.fillStyle = '#2c3036';
    ctx.strokeStyle = '#d96b43';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(obs.x - 4, obs.y - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBoundaryWheels() {
  const { pivot, tracer } = boundaryWheels;
  ctx.save();

  // Brass planimeter arm connecting pivot wheel and tracer wheel
  ctx.strokeStyle = 'rgba(197, 147, 55, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(tracer.x, tracer.y);
  ctx.stroke();

  drawWheel(pivot, 12, '#d4a853');
  drawWheel(tracer, 10, '#7ec8d9');

  ctx.restore();
}

function drawPlayerCursor() {
  const { x, y, radius } = player;
  ctx.save();

  // Outer brass ring
  ctx.strokeStyle = '#f6d58e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Inner glow
  ctx.fillStyle = 'rgba(246, 213, 142, 0.18)';
  ctx.fill();

  // Crosshair ticks
  ctx.strokeStyle = '#7ec8d9';
  ctx.lineWidth = 1.8;
  const tick = 6;
  ctx.beginPath();
  ctx.moveTo(x - radius - tick, y);
  ctx.lineTo(x - radius + 4, y);
  ctx.moveTo(x + radius - 4, y);
  ctx.lineTo(x + radius + tick, y);
  ctx.moveTo(x, y - radius - tick);
  ctx.lineTo(x, y - radius + 4);
  ctx.moveTo(x, y + radius - 4);
  ctx.lineTo(x, y + radius + tick);
  ctx.stroke();

  // Center dot
  ctx.fillStyle = '#ffe4a1';
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function stepPlayer(dCol, dRow) {
  const nextCol = Math.max(0, Math.min(GRID_COLS, player.col + dCol));
  const nextRow = Math.max(0, Math.min(GRID_ROWS, player.row + dRow));
  if (nextCol === player.col && nextRow === player.row) return;

  const cfg = LEVELS[gameState.level] || LEVELS[1];
  if (!gameState.tracing && player.col === cfg.startCol && player.row === cfg.startRow) {
    gameState.tracing = true;
    tracePath = [{ col: player.col, row: player.row }];
  }

  player.col = nextCol;
  player.row = nextRow;

  if (gameState.tracing) {
    const last = tracePath[tracePath.length - 1];
    if (!last || last.col !== nextCol || last.row !== nextRow) {
      // Check if we closed the loop back to the start point
      if (
        tracePath.length >= 3 &&
        nextCol === tracePath[0].col &&
        nextRow === tracePath[0].row
      ) {
        const area = calculatePolygonAreaCells(tracePath);
        if (area > 0) {
          capturedTerritories.push([...tracePath]);
          gameState.capturedArea += area;
          currentAreaEl.textContent = String(gameState.capturedArea);
          const pct = Math.min(100, Math.round((gameState.capturedArea / gameState.targetArea) * 100));
          progressBarEl.style.width = `${pct}%`;
          if (gameState.capturedArea === gameState.targetArea) {
            gameState.levelCompleted = true;
            if (gameState.level === 1) {
              gameState.unlockedLevel = 2;
              levelCompleteTitleEl.textContent = 'Level 1 Completed!';
              levelCompleteDescEl.innerHTML = `You reached the exact target area of <strong>${gameState.targetArea}</strong> cells. Level 2 is now unlocked!`;
              nextLevelBtn.textContent = 'Next Level (Level 2)';
            } else if (gameState.level === 2) {
              gameState.unlockedLevel = 3;
              levelCompleteTitleEl.textContent = 'Level 2 Completed!';
              levelCompleteDescEl.innerHTML = `Success! You reached <strong>${gameState.targetArea}</strong> cells within the time limit. Level 3 is now unlocked!`;
              nextLevelBtn.textContent = 'Next Level (Level 3)';
            } else if (gameState.level === 3) {
              gameState.unlockedLevel = 4;
              levelCompleteTitleEl.textContent = 'Level 3 Completed!';
              levelCompleteDescEl.innerHTML = `You enclosed all four boxes! Level 4 is now unlocked!`;
              nextLevelBtn.textContent = 'Next Level (Level 4)';
            } else if (gameState.level === 4) {
              gameState.unlockedLevel = 5;
              levelCompleteTitleEl.textContent = 'Level 4 Completed!';
              levelCompleteDescEl.innerHTML = `You enclosed 6 cells! Level 5 is now unlocked!`;
              nextLevelBtn.textContent = 'Next Level (Level 5)';
            } else {
              levelCompleteTitleEl.textContent = 'Congratulations! All 5 Levels Completed!';
              levelCompleteDescEl.innerHTML = `You enclosed all 9 cells and mastered the Galleon Planimeter!`;
              nextLevelBtn.textContent = 'Restart Game';
              victoryParticles = Array.from({ length: 60 }, () => ({
                x: Math.random() * canvas.width,
                y: canvas.height + Math.random() * 120,
                vy: -(60 + Math.random() * 120),
                vx: (Math.random() - 0.5) * 40,
                size: 3 + Math.random() * 4,
                color: Math.random() > 0.5 ? '#ffd700' : '#7ec8d9',
              }));
            }
            levelCompleteOverlay.classList.remove('hidden');
            gameState.completionMessage = `Level ${gameState.level} Completed!`;
            gameState.completionTimer = 3;
          } else if (gameState.capturedArea > gameState.targetArea) {
            gameState.capturedArea = 0;
            capturedTerritories = [];
            currentAreaEl.textContent = '0';
            progressBarEl.style.width = '0%';
            gameState.warningMessage = `Overshot ${gameState.targetArea} cells! Area reset � try again.`;
            gameState.warningTimer = 2.5;
          } else {            gameState.completionMessage = `Boundary Completed! +${area} cells`;
            gameState.completionTimer = 2.5;
          }
        }
        tracePath = [];
        gameState.tracing = false;
      } else {
        tracePath.push({ col: nextCol, row: nextRow });
      }
    }
  }
}

function toggleTrace() {
  if (!gameState.started) return;
  if (!gameState.tracing) {
    gameState.tracing = true;
    tracePath = [{ col: player.col, row: player.row }];
  } else {
    gameState.tracing = false;
    tracePath = [];
  }
}

function updatePlayer(dt) {
  if (!gameState.started || gameState.levelCompleted) return;

  if (gameState.timeRemaining !== null) {
    gameState.timeRemaining = Math.max(0, gameState.timeRemaining - dt);
    timerDisplayEl.textContent = `${Math.ceil(gameState.timeRemaining)}s`;
    if (gameState.levelFailed || gameState.timeRemaining === 0) {
      gameState.levelCompleted = true;
      gameState.levelFailed = true;
      levelCompleteTitleEl.textContent = 'Game Over';
      levelCompleteDescEl.innerHTML = `You ran out of time before reaching <strong>${gameState.targetArea}</strong> cells.`;
      nextLevelBtn.textContent = 'Retry';
      levelCompleteOverlay.classList.remove('hidden');
      return;
    }
  }

  player.moveTimer = Math.max(0, player.moveTimer - dt);

  let dCol = 0;
  let dRow = 0;
  if (keys.ArrowLeft) dCol = -1;
  else if (keys.ArrowRight) dCol = 1;
  else if (keys.ArrowUp) dRow = -1;
  else if (keys.ArrowDown) dRow = 1;

  if ((dCol !== 0 || dRow !== 0) && player.moveTimer === 0) {
    stepPlayer(dCol, dRow);
    player.moveTimer = player.moveDelay;
  }

  // Smoothly interpolate visual cursor to the current grid intersection
  const targetX = player.col * GRID_SIZE;
  const targetY = player.row * GRID_SIZE;
  const lerpFactor = Math.min(1, 18 * dt);
  const prevX = player.x;
  const prevY = player.y;
  player.x += (targetX - player.x) * lerpFactor;
  player.y += (targetY - player.y) * lerpFactor;

  // Move and rotate the boundary wheels along with the player
  const movedDist = Math.hypot(player.x - prevX, player.y - prevY);
  boundaryWheels.tracer.x = player.x;
  boundaryWheels.tracer.y = player.y;
  boundaryWheels.tracer.angle += movedDist * 0.08;

  // Keep pivot wheel gently following on the galleon deck
  const pivotTargetX = Math.max(
    DECK_BOUNDS.minCol * GRID_SIZE,
    Math.min(DECK_BOUNDS.maxCol * GRID_SIZE, player.x - GRID_SIZE * 2)
  );
  const pivotTargetY = Math.max(
    DECK_BOUNDS.minRow * GRID_SIZE,
    Math.min(DECK_BOUNDS.maxRow * GRID_SIZE, player.y)
  );
  const prevPivotX = boundaryWheels.pivot.x;
  const prevPivotY = boundaryWheels.pivot.y;
  boundaryWheels.pivot.x += (pivotTargetX - boundaryWheels.pivot.x) * Math.min(1, 4 * dt);
  boundaryWheels.pivot.y += (pivotTargetY - boundaryWheels.pivot.y) * Math.min(1, 4 * dt);
  boundaryWheels.pivot.angle += Math.hypot(
    boundaryWheels.pivot.x - prevPivotX,
    boundaryWheels.pivot.y - prevPivotY
  ) * 0.06;

  if (gameState.completionTimer > 0) {
    gameState.completionTimer = Math.max(0, gameState.completionTimer - dt);
  }
  if (gameState.warningTimer > 0) {
    gameState.warningTimer = Math.max(0, gameState.warningTimer - dt);
  }

  const modeLabel =
    gameState.completionTimer > 0
      ? gameState.completionMessage
      : gameState.tracing
        ? 'TRACING (Return to cyan ring to close)'
        : 'Space/Click to trace';
  hudStatusEl.textContent = `Grid (${player.col}, ${player.row}) | ${modeLabel}`;
}

function drawWarningBanner() {
  if (gameState.warningTimer <= 0 || !gameState.warningMessage) return;
  ctx.save();
  const boxW = 460;
  const boxH = 40;
  const x = (canvas.width - boxW) / 2;
  const y = canvas.height - 64;

  ctx.fillStyle = 'rgba(130, 24, 24, 0.9)';
  ctx.strokeStyle = '#ff8a65';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffe4d6';
  ctx.font = 'bold 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(gameState.warningMessage, canvas.width / 2, y + boxH / 2);
  ctx.restore();
}

function updateVictoryParticles(dt) {
  if (victoryParticles.length === 0) return;
  for (const p of victoryParticles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y < -10) {
      p.y = canvas.height + 10;
      p.x = Math.random() * canvas.width;
    }
  }
}

function drawVictoryParticles() {
  if (victoryParticles.length === 0) return;
  ctx.save();
  for (const p of victoryParticles) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render() {
  drawOceanBackground();
  drawSunkenPirateShip();
  drawGrid();
  drawConveyors();
  drawTraces();
  if (gameState.started) {
    drawBallastObstacles();
    drawPlayerCursor();
    drawWarningBanner();
  }
}

function gameLoop(timestamp) {
  const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, 0.05) : 0;
  lastTime = timestamp;

  updatePlayer(dt);
  updateConveyors(dt);
  updateBallastObstacles(dt);
  updateVictoryParticles(dt);
  render();
  requestAnimationFrame(gameLoop);
}

function startLevel(levelNum) {
  console.log('[Galleon Planimeter] startLevel called:', levelNum);
  const cfg = LEVELS[levelNum] || LEVELS[1];
  GRID_SIZE = cfg.gridSize;
  GRID_COLS = canvas.width / GRID_SIZE;
  GRID_ROWS = canvas.height / GRID_SIZE;
  DECK_BOUNDS = cfg.deckBounds;

  gameState.started = true;
  gameState.level = levelNum;
  gameState.levelCompleted = false;
  gameState.levelFailed = false;
  gameState.tracing = false;
  gameState.targetArea = cfg.targetArea;
  gameState.capturedArea = 0;
  gameState.timeRemaining = cfg.timeLimit ?? null;
  gameState.completionMessage = '';
  gameState.completionTimer = 0;
  tracePath = [];
  capturedTerritories = [];

  player.col = cfg.startCol;
  player.row = cfg.startRow;
  player.x = cfg.startCol * GRID_SIZE;
  player.y = cfg.startRow * GRID_SIZE;

  boundaryWheels.pivot.x = (cfg.startCol - 2) * GRID_SIZE;
  boundaryWheels.pivot.y = cfg.startRow * GRID_SIZE;
  boundaryWheels.tracer.x = player.x;
  boundaryWheels.tracer.y = player.y;

  if (levelNum === 2) {
    initBallastObstacles();
    initConveyors();
  } else {
    ballastObstacles = [];
    conveyors = [];
  }
  gameState.conveyorActivationCount = 0;
  gameState.activeConveyorId = null;

  titleOverlay.classList.add('hidden');
  levelCompleteOverlay.classList.add('hidden');
  levelCompleteOverlay.querySelector('.title-card').classList.remove('victory-card');
  hud.classList.remove('hidden');
  levelNumberEl.textContent = String(gameState.level);
  targetAreaEl.textContent = String(gameState.targetArea);
  currentAreaEl.textContent = '0';
  progressBarEl.style.width = '0%';
  timerDisplayEl.textContent = gameState.timeRemaining !== null ? `${gameState.timeRemaining}s` : '--';
  hudStatusEl.textContent = `Grid (${player.col}, ${player.row}) | Space/Click to trace`;
}

window.addEventListener('keydown', (e) => {
  if (e.key in keys) {
    keys[e.key] = true;
    if (gameState.started) {
      e.preventDefault();
    }
  } else if (e.code === 'Space' && gameState.started) {
    e.preventDefault();
    toggleTrace();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key in keys) {
    keys[e.key] = false;
  }
});

canvas.addEventListener('mousemove', (e) => {
  if (!gameState.started) return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mouseCol = Math.round(((e.clientX - rect.left) * scaleX) / GRID_SIZE);
  const mouseRow = Math.round(((e.clientY - rect.top) * scaleY) / GRID_SIZE);

  // Move one step at a time along grid lines toward the hovered intersection
  if (mouseCol !== player.col) {
    stepPlayer(Math.sign(mouseCol - player.col), 0);
  } else if (mouseRow !== player.row) {
    stepPlayer(0, Math.sign(mouseRow - player.row));
  }
});

canvas.addEventListener('click', () => {
  toggleTrace();
});

startBtn.addEventListener('click', () => {
  console.log('[Galleon Planimeter] Start Game button clicked');
  startLevel(1);
});
nextLevelBtn.addEventListener('click', () => {
  if (gameState.levelFailed || gameState.timeRemaining === 0) {
    startLevel(gameState.level);
  } else if (gameState.level === 1 && gameState.unlockedLevel >= 2) {
    startLevel(2);
  } else if (gameState.level === 2 && gameState.unlockedLevel >= 3) {
    startLevel(3);
  } else if (gameState.level === 3 && gameState.unlockedLevel >= 4) {
    startLevel(4);
  } else if (gameState.level === 4 && gameState.unlockedLevel >= 5) {
    startLevel(5);
  } else {
    startLevel(1);
  }
});

// Start animation loop
requestAnimationFrame(gameLoop);
