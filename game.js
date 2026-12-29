const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const titleOverlay = document.getElementById('titleOverlay');
const startBtn = document.getElementById('startBtn');
const hud = document.getElementById('hud');
const levelNumberEl = document.getElementById('levelNumber');
const hudStatusEl = document.getElementById('hudStatus');

const GRID_SIZE = 40;

const gameState = {
  started: false,
  level: 1,
};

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

function drawSunkenPirateShip() {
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

function drawGrid() {
  const { width, height } = canvas;
  ctx.save();

  for (let x = 0; x <= width; x += GRID_SIZE) {
    const isMajor = x % (GRID_SIZE * 4) === 0;
    ctx.strokeStyle = isMajor ? 'rgba(130, 210, 230, 0.3)' : 'rgba(130, 210, 230, 0.14)';
    ctx.lineWidth = isMajor ? 1.2 : 0.8;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += GRID_SIZE) {
    const isMajor = y % (GRID_SIZE * 4) === 0;
    ctx.strokeStyle = isMajor ? 'rgba(130, 210, 230, 0.3)' : 'rgba(130, 210, 230, 0.14)';
    ctx.lineWidth = isMajor ? 1.2 : 0.8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.restore();
}

function render() {
  drawOceanBackground();
  drawSunkenPirateShip();
  drawGrid();
}

function startLevel1() {
  gameState.started = true;
  gameState.level = 1;
  titleOverlay.classList.add('hidden');
  hud.classList.remove('hidden');
  levelNumberEl.textContent = String(gameState.level);
  hudStatusEl.textContent = 'Level 1: Survey the sunken galleon';
  render();
}

startBtn.addEventListener('click', startLevel1);

// Initial render
render();
