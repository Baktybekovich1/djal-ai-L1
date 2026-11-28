const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const speedElement = document.getElementById("speed");

const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOver");

let W = 400;
let H = 650;

let running = false;
let score = 0;
let speed = 5;
let roadOffset = 0;
let obstacles = [];
let animationId;
let spawnTimer = 0;
let lastTime = 0;

const road = {
    x: 55,
    width: 290
};

const player = {
    x: 180,
    y: 520,
    width: 40,
    height: 75,
    movement: 0
};

// Адаптация canvas под экран телефона
function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    W = rect.width;
    H = rect.height;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    road.width = W * 0.72;
    road.x = (W - road.width) / 2;

    player.width = W * 0.12;
    player.height = player.width * 1.8;

    player.y = H - player.height - H * 0.08;

    if (!running) {
        player.x = W / 2 - player.width / 2;
        drawIdle();
    } else {
        player.x = Math.max(
            road.x + 10,
            Math.min(player.x, road.x + road.width - player.width - 10)
        );
    }
}

function drawIdle() {
    ctx.clearRect(0, 0, W, H);
    drawRoad();
    drawCar(player.x, player.y, "#ff3030");
}

function drawRoad() {
    ctx.fillStyle = "#267a35";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#333";
    ctx.fillRect(road.x, 0, road.width, H);

    ctx.fillStyle = "#fff";

    ctx.fillRect(road.x, 0, 4, H);
    ctx.fillRect(road.x + road.width - 4, 0, 4, H);

    roadOffset += speed * (H / 650);

    for (let y = -80 + roadOffset % 80; y < H; y += 80) {
        ctx.fillRect(road.x + road.width / 3, y, 4, 40);
        ctx.fillRect(road.x + road.width * 2 / 3, y, 4, 40);
    }
}

function drawCar(x, y, color, width = player.width, height = player.height) {
    ctx.fillStyle = "#111";
    ctx.fillRect(x - 3, y + height * 0.2, 6, height * 0.23);
    ctx.fillRect(x + width - 3, y + height * 0.2, 6, height * 0.23);

    ctx.fillRect(x - 3, y + height * 0.65, 6, height * 0.23);
    ctx.fillRect(x + width - 3, y + height * 0.65, 6, height * 0.23);

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 7);
    ctx.fill();

    ctx.fillStyle = "#9beaff";
    ctx.fillRect(x + width * 0.15, y + height * 0.17,
        width * 0.7, height * 0.2);

    ctx.fillStyle = "#222";
    ctx.fillRect(x + width * 0.15, y + height * 0.55,
        width * 0.7, height * 0.2);

    ctx.fillStyle = "#fff";
    ctx.fillRect(x + 4, y + 4, 7, 5);
    ctx.fillRect(x + width - 11, y + 4, 7, 5);
}

function createObstacle() {
    const laneWidth = road.width / 3;

    const lane = Math.floor(Math.random() * 3);

    const width = player.width;
    const height = player.height;

    obstacles.push({
        x: road.x + lane * laneWidth + (laneWidth - width) / 2,
        y: -height,
        width,
        height,
        color: ["#2196f3", "#eee", "#9c27b0", "#ff9800"][
            Math.floor(Math.random() * 4)
        ]
    });
}

function updateObstacles(dt) {
    spawnTimer += dt;

    if (spawnTimer > Math.max(650, 1500 - speed * 60)) {
        createObstacle();
        spawnTimer = 0;
    }

    obstacles.forEach(car => {
        car.y += speed * (H / 650) * dt / 16.67;
        drawCar(car.x, car.y, car.color, car.width, car.height);
    });

    obstacles = obstacles.filter(car => car.y < H + 100);
}

function checkCollision(a, b) {
    const padding = 5;

    return (
        a.x + padding < b.x + b.width - padding &&
        a.x + a.width - padding > b.x + padding &&
        a.y + padding < b.y + b.height - padding &&
        a.y + a.height - padding > b.y + padding
    );
}

function updatePlayer(dt) {
    player.x += player.movement * 6 * (W / 400) * dt / 16.67;

    player.x = Math.max(
        road.x + 10,
        Math.min(player.x, road.x + road.width - player.width - 10)
    );

    drawCar(player.x, player.y, "#ff3030");
}

function gameLoop(timestamp) {
    if (!running) return;

    const dt = Math.min(timestamp - lastTime, 40) || 16.67;
    lastTime = timestamp;

    ctx.clearRect(0, 0, W, H);

    drawRoad();
    updateObstacles(dt);
    updatePlayer(dt);

    for (const car of obstacles) {
        if (checkCollision(player, car)) {
            endGame();
            return;
        }
    }

    score += dt / 16.67;
    speed = Math.min(12, 5 + score / 1500);

    scoreElement.textContent = Math.floor(score / 10);
    speedElement.textContent = Math.floor(speed * 25);

    animationId = requestAnimationFrame(gameLoop);
}

function startGame() {
    cancelAnimationFrame(animationId);

    score = 0;
    speed = 5;
    roadOffset = 0;
    spawnTimer = 0;
    obstacles = [];

    player.x = W / 2 - player.width / 2;
    player.movement = 0;

    scoreElement.textContent = "0";
    speedElement.textContent = "125";

    startScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");

    running = true;
    lastTime = 0;

    animationId = requestAnimationFrame(gameLoop);
}

function endGame() {
    running = false;

    document.getElementById("finalScore").textContent =
        Math.floor(score / 10);

    gameOverScreen.classList.remove("hidden");
}

function bindButton(button, direction) {
    button.addEventListener("pointerdown", e => {
        e.preventDefault();

        if (running) {
            player.movement = direction;
        }
    });

    button.addEventListener("pointerup", e => {
        e.preventDefault();
        player.movement = 0;
    });

    button.addEventListener("pointercancel", () => {
        player.movement = 0;
    });

    button.addEventListener("pointerleave", () => {
        player.movement = 0;
    });
}

bindButton(document.getElementById("leftBtn"), -1);
bindButton(document.getElementById("rightBtn"), 1);

document.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft" || e.key === "a") {
        player.movement = -1;
    }

    if (e.key === "ArrowRight" || e.key === "d") {
        player.movement = 1;
    }
});

document.addEventListener("keyup", e => {
    if (["ArrowLeft", "ArrowRight", "a", "d"].includes(e.key)) {
        player.movement = 0;
    }
});

document.getElementById("startBtn").addEventListener("click", startGame);
document.getElementById("restartBtn").addEventListener("click", startGame);

window.addEventListener("resize", resizeCanvas);

resizeCanvas();