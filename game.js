const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOver');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const finalScoreEl = document.getElementById('finalScore');
const finalBestEl = document.getElementById('finalBest');
const soundButton = document.getElementById('soundButton');

let W = 0, H = 0, dpr = 1;
let state = 'menu';
let best = Number(localStorage.getItem('skywardBest') || 0);
let score = 0;
let elapsed = 0;
let worldSpeed = 0;
let bird = { x: 0, y: 0, vy: 0, tilt: 0, flap: 0 };
let gates = [];
let particles = [];
let clouds = [];
let muted = false;
let audio = null;
bestEl.textContent = best;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!bird.x) bird.x = W * (W < 700 ? .38 : .33);
  if (!bird.y) bird.y = H * .54;
}

function initClouds() {
  clouds = [];
  for (let i = 0; i < 38; i++) {
    clouds.push({
      x: Math.random() * 1800 - 400,
      y: Math.random() * H * .75 + 40,
      z: 0.15 + Math.random() * .85,
      r: 20 + Math.random() * 70
    });
  }
}

function resetGame() {
  score = 0;
  elapsed = 0;
  worldSpeed = W < 700 ? 155 : 210;
  bird.x = W * (W < 700 ? .38 : .33);
  bird.y = H * .53;
  bird.vy = 0;
  bird.tilt = 0;
  gates = [];
  particles = [];
  for (let i = 0; i < 5; i++) addGate(W + 360 + i * (W < 700 ? 260 : 330));
  scoreEl.textContent = '0';
}

function addGate(x) {
  const margin = W < 700 ? 120 : 150;
  const gap = Math.max(180, Math.min(250, H * .28));
  const center = margin + gap / 2 + Math.random() * Math.max(100, H - margin * 2 - gap);
  gates.push({ x, center, gap, width: W < 700 ? 64 : 78, passed: false, phase: Math.random() * 6.28 });
}

function startGame() {
  resetGame();
  state = 'playing';
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  hud.classList.add('visible');
  flap();
}

function endGame() {
  if (state !== 'playing') return;
  state = 'over';
  best = Math.max(best, score);
  localStorage.setItem('skywardBest', best);
  bestEl.textContent = best;
  finalScoreEl.textContent = score;
  finalBestEl.textContent = best;
  document.getElementById('resultTitle').textContent = score >= best && score > 0 ? 'NEW RECORD' : 'CRASHED';
  hud.classList.remove('visible');
  setTimeout(() => gameOverScreen.classList.remove('hidden'), 380);
  burst(bird.x, bird.y, 22);
  playTone(55, .18, 'sawtooth');
}

function flap() {
  if (state !== 'playing') return;
  bird.vy = W < 700 ? -390 : -420;
  bird.flap = 1;
  burst(bird.x - 18, bird.y + 8, 3);
  playTone(520, .045, 'triangle');
}

function burst(x, y, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 160;
    particles.push({ x, y, vx: Math.cos(angle) * speed - worldSpeed * .1, vy: Math.sin(angle) * speed, life: .4 + Math.random() * .5, size: 2 + Math.random() * 5 });
  }
}

function playTone(freq, duration, type) {
  if (muted) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(.025, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
    osc.connect(gain); gain.connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + duration);
  } catch (_) {}
}

function update(dt) {
  elapsed += dt;

  if (state === 'menu') {
    bird.y = H * .53 + Math.sin(elapsed * 2.2) * 12;
    bird.tilt = Math.sin(elapsed * 2.2) * .06;
  }

  if (state === 'playing') {
    bird.vy += 980 * dt;
    bird.y += bird.vy * dt;
    bird.tilt += ((bird.vy / 700) - bird.tilt) * Math.min(1, dt * 8);
    bird.flap = Math.max(0, bird.flap - dt * 5);

    for (const gate of gates) gate.x -= worldSpeed * dt;
    if (gates.length && gates[0].x < -120) gates.shift();
    const last = gates[gates.length - 1];
    if (last && last.x < W - (W < 700 ? 260 : 330)) addGate(last.x + (W < 700 ? 260 : 330));

    for (const gate of gates) {
      if (!gate.passed && gate.x + gate.width / 2 < bird.x) {
        gate.passed = true;
        score++;
        scoreEl.textContent = score;
        playTone(760 + score * 8, .08, 'sine');
      }
      const bx = bird.x, by = bird.y;
      const radiusX = W < 700 ? 14 : 18;
      const radiusY = W < 700 ? 11 : 14;
      if (bx + radiusX > gate.x - gate.width / 2 && bx - radiusX < gate.x + gate.width / 2) {
        if (by - radiusY < gate.center - gate.gap / 2 || by + radiusY > gate.center + gate.gap / 2) endGame();
      }
    }

    if (bird.y < 60 || bird.y > H - 68) endGame();
  }

  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt;
  }
  particles = particles.filter(p => p.life > 0);
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#b8c9c3');
  gradient.addColorStop(.55, '#99afa7');
  gradient.addColorStop(1, '#718c82');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  const horizon = H * .76;
  ctx.fillStyle = 'rgba(58,84,77,.12)';
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= W + 120; x += 120) {
    const y = horizon - 25 - 18 * Math.sin(x * .006 + elapsed * .08);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();

  ctx.save();
  ctx.globalAlpha = .13;
  ctx.strokeStyle = '#243a36';
  ctx.lineWidth = 1;
  for (let i = 0; i < 13; i++) {
    const y = horizon + i * i * 3.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();

  for (const c of clouds) {
    const parallax = state === 'playing' ? worldSpeed * c.z * .025 : 2 * c.z;
    let x = c.x - elapsed * parallax;
    x = ((x + 500) % (W + 900)) - 500;
    ctx.globalAlpha = .10 + c.z * .055;
    ctx.fillStyle = '#eff1df';
    ctx.beginPath();
    ctx.ellipse(x, c.y, c.r * 1.2, c.r * .28, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#101c1b';
  ctx.fillRect(0, H - 62, W, 62);
  ctx.fillStyle = '#d0d6c2';
  ctx.fillRect(0, H - 62, W, 4);
  ctx.fillStyle = 'rgba(207,249,93,.18)';
  for (let x = -elapsed * worldSpeed * .18 % 48; x < W; x += 48) {
    ctx.fillRect(x, H - 58, 22, 54);
  }
}

function drawGate(gate) {
  const x = gate.x;
  const w = gate.width;
  const topEnd = gate.center - gate.gap / 2;
  const bottomStart = gate.center + gate.gap / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(25,43,39,.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 12;

  const topGrad = ctx.createLinearGradient(x - w, 0, x + w, 0);
  topGrad.addColorStop(0, '#263c38');
  topGrad.addColorStop(.55, '#587066');
  topGrad.addColorStop(1, '#263a36');
  ctx.fillStyle = topGrad;
  ctx.fillRect(x - w / 2, 0, w, topEnd);
  ctx.fillStyle = '#172927';
  ctx.fillRect(x - w / 2 - 8, topEnd - 34, w + 16, 34);
  ctx.fillStyle = '#cdd4bc';
  ctx.fillRect(x - w / 2 - 8, topEnd - 34, w + 16, 5);

  ctx.fillStyle = topGrad;
  ctx.fillRect(x - w / 2, bottomStart, w, H - bottomStart);
  ctx.fillStyle = '#172927';
  ctx.fillRect(x - w / 2 - 8, bottomStart, w + 16, 34);
  ctx.fillStyle = '#cdd4bc';
  ctx.fillRect(x - w / 2 - 8, bottomStart + 29, w + 16, 5);

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(207,249,93,.38)';
  ctx.fillRect(x - w / 2 + 9, 0, 3, topEnd - 34);
  ctx.fillRect(x - w / 2 + 9, bottomStart + 34, 3, H - bottomStart - 34);
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.fillRect(x - w / 2 + w - 10, 0, 2, topEnd - 34);
  ctx.fillRect(x - w / 2 + w - 10, bottomStart + 34, 2, H - bottomStart - 34);
}

function drawBird() {
  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(bird.tilt);

  ctx.globalAlpha = .18;
  ctx.fillStyle = '#1b302b';
  ctx.beginPath();
  ctx.ellipse(-5, 21, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#d8ef66';
  ctx.strokeStyle = '#13201e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 25, 18, -.08, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#aeca45';
  ctx.beginPath();
  ctx.ellipse(-14, 3, 17, 10, -.45, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  ctx.save();
  ctx.translate(-14, 1);
  ctx.rotate(-.35 - bird.flap * .7);
  ctx.fillStyle = '#eef5bd';
  ctx.beginPath();
  ctx.moveTo(-2, -7);
  ctx.quadraticCurveTo(-26, -16 - bird.flap * 8, -30, 1);
  ctx.quadraticCurveTo(-19, 11, -2, 7);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#f3f2dc';
  ctx.beginPath();
  ctx.arc(12, -4, 7, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#101817';
  ctx.beginPath(); ctx.arc(15, -4, 2.5, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#e17c4f';
  ctx.beginPath();
  ctx.moveTo(22, 3);
  ctx.lineTo(40, 8);
  ctx.lineTo(22, 12);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.restore();
}

function drawParticles() {
  ctx.save();
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = '#eff5c2';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function frame(now) {
  const dt = Math.min(.032, (now - (frame.last || now)) / 1000);
  frame.last = now;
  update(dt);
  drawBackground();
  if (state !== 'menu') for (const gate of gates) drawGate(gate);
  drawParticles();
  drawBird();
  requestAnimationFrame(frame);
}

document.getElementById('startButton').addEventListener('click', e => { e.stopPropagation(); startGame(); });
document.getElementById('restartButton').addEventListener('click', e => { e.stopPropagation(); startGame(); });
soundButton.addEventListener('click', e => {
  e.stopPropagation();
  muted = !muted;
  soundButton.classList.toggle('muted', muted);
});

window.addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    if (state === 'menu') startGame();
    else if (state === 'playing') flap();
  }
});

canvas.addEventListener('pointerdown', () => {
  if (state === 'playing') flap();
});

window.addEventListener('resize', () => { resize(); initClouds(); });
resize();
initClouds();
bird.x = W * (W < 700 ? .38 : .33);
bird.y = H * .53;
requestAnimationFrame(frame);
