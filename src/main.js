const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Elementos de interfaz UI
const speedText = document.getElementById("speedText");
const scoreText = document.getElementById("scoreText");
const overlay = document.getElementById("overlay");
const finalScoreText = document.getElementById("finalScoreText");
const restartBtn = document.getElementById("restartBtn");

// Estado global del juego
let width = 0;
let height = 0;
let gameOver = false;
let score = 0;

// Propiedades de la moto y movimiento
let motoX = 0;
let targetMotoX = 0; 
let speed = 0;
let targetSpeed = 0;
let lastWheelTime = 0;

// Configuración general
const CONFIG = {
  baseSpeed: 12,
  maxExtraSpeed: 50,
  friction: 20,
  accel: 15,
  trackWidthRatio: 0.45, // Proporción de la pista respecto al ancho de pantalla
};

// Colección de entidades y efectos
let obstacles = [];
let particles = [];
let roadLines = [];

function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
  if (motoX === 0) {
    motoX = width / 2;
    targetMotoX = width / 2;
  }
}

window.addEventListener("resize", resize);
resize();

// Eventos de entrada
window.addEventListener("mousemove", (e) => {
  targetMotoX = e.clientX;
});

window.addEventListener("touchmove", (e) => {
  if (e.touches[0]) targetMotoX = e.touches[0].clientX;
}, { passive: true });

// Scroll sensible al ritmo/frecuencia del giro
window.addEventListener("wheel", (e) => {
  if (gameOver) return;

  const now = performance.now();
  const timeDelta = Math.max(8, now - lastWheelTime) / 1000;
  lastWheelTime = now;

  const rawDelta = Math.abs(e.deltaY);
  const scrollIntensity = rawDelta / timeDelta;
  const boost = scrollIntensity * 0.015;

  targetSpeed = Math.min(
    targetSpeed + boost,
    CONFIG.baseSpeed + CONFIG.maxExtraSpeed
  );
}, { passive: true });

window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && gameOver) resetGame();
});

restartBtn.addEventListener("click", resetGame);

// Sistema de Partículas
function createSparkles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8,
      life: 1.0,
      decay: Math.random() * 0.04 + 0.02,
      size: Math.random() * 4 + 2,
      color
    });
  }
}

function spawnObstacle() {
  const trackWidth = width * CONFIG.trackWidthRatio;
  const trackLeft = (width - trackWidth) / 2;
  const size = Math.random() * 20 + 35;
  const x = trackLeft + Math.random() * (trackWidth - size);

  obstacles.push({
    x,
    y: -100,
    width: size,
    height: size,
    color: "#ff0055"
  });
}

let spawnTimer = 0;

function update(dt) {
  if (gameOver) return;

  // Física de velocidad e inercia por desaceleración
  targetSpeed = Math.max(CONFIG.baseSpeed, targetSpeed - CONFIG.friction * dt);
  speed += (targetSpeed - speed) * (1 - Math.exp(-CONFIG.accel * dt));

  score += dt * speed * 8;

  // Movimiento lateral suave de la moto
  const trackWidth = width * CONFIG.trackWidthRatio;
  const trackLeft = (width - trackWidth) / 2 + 25;
  const trackRight = (width + trackWidth) / 2 - 25;

  const clampedTargetX = Math.max(trackLeft, Math.min(trackRight, targetMotoX));
  motoX += (clampedTargetX - motoX) * (1 - Math.exp(-12 * dt));

  // Generación periódica de obstáculos basada en velocidad
  spawnTimer += dt;
  if (spawnTimer > Math.max(0.3, 1.2 - speed * 0.015)) {
    spawnTimer = 0;
    spawnObstacle();
  }

  // Actualizar movimiento de obstáculos
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const ob = obstacles[i];
    ob.y += speed * 30 * dt;

    // Colisión 
    const motoY = height - 100;
    const motoWidth = 36;
    const motoHeight = 60;

    if (
      motoX - motoWidth / 2 < ob.x + ob.width &&
      motoX + motoWidth / 2 > ob.x &&
      motoY - motoHeight / 2 < ob.y + ob.height &&
      motoY + motoHeight / 2 > ob.y
    ) {
      triggerGameOver();
    }

    // Despawn fuera de la pantalla
    if (ob.y > height + 100) {
      obstacles.splice(i, 1);
    }
  }

  // Emisión de estela brillante de la moto
  if (Math.random() < 0.6) {
    particles.push({
      x: motoX + (Math.random() - 0.5) * 8,
      y: height - 70,
      vx: (Math.random() - 0.5) * 2,
      vy: Math.random() * 5 + 4,
      life: 1.0,
      decay: 0.05,
      size: Math.random() * 6 + 3,
      color: "#00f0ff"
    });
  }

  // Actualizar partículas
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= p.decay;
    if (p.life <= 0) particles.splice(i, 1);
  }

  // Actualización de la Interfaz HUD
  speedText.innerHTML = `${Math.floor(speed * 4)} <small style="font-size: 14px;">km/h</small>`;
  scoreText.textContent = Math.floor(score);
}

function draw() {
  // Fondo oscuro elegante
  ctx.fillStyle = "#05050d";
  ctx.fillRect(0, 0, width, height);

  const trackWidth = width * CONFIG.trackWidthRatio;
  const trackLeft = (width - trackWidth) / 2;

  // Dibujar pista de carreras con degradado neón
  const trackGradient = ctx.createLinearGradient(trackLeft, 0, trackLeft + trackWidth, 0);
  trackGradient.addColorStop(0, "rgba(12, 16, 35, 0.95)");
  trackGradient.addColorStop(0.5, "rgba(20, 27, 55, 0.95)");
  trackGradient.addColorStop(1, "rgba(12, 16, 35, 0.95)");

  ctx.fillStyle = trackGradient;
  ctx.fillRect(trackLeft, 0, trackWidth, height);

  // Bordes laterales brillante Neón (Glow Effect)
  ctx.shadowBlur = 15;
  ctx.shadowColor = "#00f0ff";
  ctx.strokeStyle = "#00f0ff";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(trackLeft, 0);
  ctx.lineTo(trackLeft, height);
  ctx.moveTo(trackLeft + trackWidth, 0);
  ctx.lineTo(trackLeft + trackWidth, height);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Líneas dislocadas del centro animadas por velocidad
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = 6;
  ctx.setLineDash([40, 40]);
  ctx.lineDashOffset = -performance.now() * (speed * 0.005);
  ctx.beginPath();
  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, height);
  ctx.stroke();
  ctx.setLineDash([]); // Reset de líneas punteadas

  // Renderizar Partículas
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Obstáculos
  for (const ob of obstacles) {
    ctx.save();
    ctx.shadowBlur = 15;
    ctx.shadowColor = ob.color;
    ctx.fillStyle = ob.color;
    ctx.fillRect(ob.x, ob.y, ob.width, ob.height);

    // Detalle interior del obstáculo
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(ob.x + 4, ob.y + 4, ob.width - 8, ob.height - 8);
    ctx.restore();
  }

  //  Moto 
  ctx.save();
  const motoY = height - 100;
  const tilt = (targetMotoX - motoX) * 0.03; // Inclinación dinámica de la moto según giro

  ctx.translate(motoX, motoY);
  ctx.rotate(tilt);

  // Sombras y resplandor estilo Cyberpunk
  ctx.shadowBlur = 20;
  ctx.shadowColor = "#00f0ff";

  // Cuerpo principal de la moto
  ctx.fillStyle = "#00f0ff";
  ctx.beginPath();
  ctx.roundRect(-16, -30, 32, 60, 8);
  ctx.fill();

  // Cabina/Casco del piloto
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, -6, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function triggerGameOver() {
  gameOver = true;
  createSparkles(motoX, height - 100, "#ff0055", 40);
  createSparkles(motoX, height - 100, "#00f0ff", 40);

  finalScoreText.textContent = `Puntuación final: ${Math.floor(score)}`;
  overlay.classList.add("active");
}

function resetGame() {
  obstacles = [];
  particles = [];
  score = 0;
  speed = CONFIG.baseSpeed;
  targetSpeed = CONFIG.baseSpeed;
  gameOver = false;
  overlay.classList.remove("active");
}

// Bucle principal a 60 FPS
let lastTime = performance.now();
function gameLoop() {
  const now = performance.now();
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  update(dt);
  draw();

  requestAnimationFrame(gameLoop);
}

gameLoop();