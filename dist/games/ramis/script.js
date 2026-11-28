
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const hpText = document.getElementById("hp");
const killsText = document.getElementById("kills");
const timeText = document.getElementById("time");

let player, zombies, bullets;
let kills = 0;
let hp = 100;
let seconds = 0;
let gameRunning = true;
let keys = {};
let mouse = { x: 0, y: 0 };
let lastShot = 0;
let spawnTimer = 0;
let startTime = 0;
let animationId;

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

function createPlayer() {
    return {
        x: canvas.width / 2,
        y: canvas.height / 2,
        size: 22,
        speed: 4
    };
}

function restartGame() {
    cancelAnimationFrame(animationId);

    player = createPlayer();
    zombies = [];
    bullets = [];
    kills = 0;
    hp = 100;
    seconds = 0;
    spawnTimer = 0;
    lastShot = 0;
    startTime = Date.now();
    gameRunning = true;

    document.getElementById("gameOver").style.display = "none";

    updateUI();
    loop();
}

function updateUI() {
    hpText.textContent = hp;
    killsText.textContent = kills;
    timeText.textContent = seconds;
}

document.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;
});

document.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener("mousemove", e => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * canvas.width / rect.width;
    mouse.y = (e.clientY - rect.top) * canvas.height / rect.height;
});

canvas.addEventListener("mousedown", shoot);
canvas.addEventListener("touchstart", e => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    mouse.x = (touch.clientX - rect.left) * canvas.width / rect.width;
    mouse.y = (touch.clientY - rect.top) * canvas.height / rect.height;
    shoot();
}, { passive: false });

function shoot() {
    if (!gameRunning) return;

    const now = Date.now();
    if (now - lastShot < 250) return;
    lastShot = now;

    let angle = Math.atan2(
        mouse.y - player.y,
        mouse.x - player.x
    );

    bullets.push({
        x: player.x,
        y: player.y,
        vx: Math.cos(angle) * 9,
        vy: Math.sin(angle) * 9,
        life: 80
    });
}

function spawnZombie() {
    let side = Math.floor(Math.random() * 4);
    let x, y;

    if (side === 0) {
        x = Math.random() * canvas.width;
        y = 70;
    } else if (side === 1) {
        x = canvas.width - 10;
        y = Math.random() * canvas.height;
    } else if (side === 2) {
        x = Math.random() * canvas.width;
        y = canvas.height - 10;
    } else {
        x = 10;
        y = Math.random() * canvas.height;
    }

    zombies.push({
        x, y,
        size: 23,
        speed: 0.8 + Math.random() * 0.6,
        hp: 2
    });
}

function movePlayer() {
    if (keys["w"] || keys["arrowup"] || keys["up"]) player.y -= player.speed;
    if (keys["s"] || keys["arrowdown"] || keys["down"]) player.y += player.speed;
    if (keys["a"] || keys["arrowleft"] || keys["left"]) player.x -= player.speed;
    if (keys["d"] || keys["arrowright"] || keys["right"]) player.x += player.speed;

    player.x = Math.max(15, Math.min(canvas.width - 15, player.x));
    player.y = Math.max(75, Math.min(canvas.height - 15, player.y));
}

function update() {
    if (!gameRunning) return;

    movePlayer();

    seconds = Math.floor((Date.now() - startTime) / 1000);

    spawnTimer++;
    if (spawnTimer > Math.max(25, 90 - seconds)) {
        spawnZombie();
        spawnTimer = 0;
    }

    bullets.forEach(b => {
        b.x += b.vx;
        b.y += b.vy;
        b.life--;
    });

    bullets = bullets.filter(b => b.life > 0);

    zombies.forEach(z => {
        let angle = Math.atan2(player.y - z.y, player.x - z.x);
        z.x += Math.cos(angle) * z.speed;
        z.y += Math.sin(angle) * z.speed;

        let distance = Math.hypot(player.x - z.x, player.y - z.y);

        if (distance < player.size + z.size) {
            hp -= 0.25;
        }

        bullets.forEach(b => {
            if (Math.hypot(b.x - z.x, b.y - z.y) < z.size) {
                z.hp--;
                b.life = 0;
                if (z.hp <= 0) {
                    z.dead = true;
                    kills++;
                }
            }
        });
    });

    zombies = zombies.filter(z => !z.dead);

    if (hp <= 0) {
        hp = 0;
        gameOver();
    }

    updateUI();
}

function drawBackground() {
    ctx.fillStyle = "#273629";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;

    for (let x = 0; x < canvas.width; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }

    for (let y = 0; y < canvas.height; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

function drawPlayer() {
    let angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(angle);

    ctx.fillStyle = "#3687ed";
    ctx.beginPath();
    ctx.arc(0, 0, player.size, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#222";
    ctx.fillRect(5, -5, 30, 10);

    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.arc(7, -7, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawZombies() {
    zombies.forEach(z => {
        ctx.fillStyle = "#85a83e";
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.size, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#202020";
        ctx.beginPath();
        ctx.arc(z.x - 7, z.y - 5, 4, 0, Math.PI * 2);
        ctx.arc(z.x + 7, z.y - 5, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "red";
        ctx.fillRect(z.x - 15, z.y - 32, 30, 5);

        ctx.fillStyle = "#42e34d";
        ctx.fillRect(z.x - 15, z.y - 32, 30 * (z.hp / 2), 5);
    });
}

function drawBullets() {
    bullets.forEach(b => {
        ctx.fillStyle = "#ffe45c";
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
        ctx.fill();
    });
}

function draw() {
    drawBackground();
    drawBullets();
    drawZombies();
    drawPlayer();
}

function gameOver() {
    gameRunning = false;

    document.getElementById("finalKills").textContent = kills;
    document.getElementById("finalTime").textContent = seconds;
    document.getElementById("gameOver").style.display = "block";
}

function loop() {
    if (!gameRunning) return;

    update();
    draw();

    animationId = requestAnimationFrame(loop);
}

// Мобильное управление
document.querySelectorAll("[data-key]").forEach(btn => {
    const key = btn.dataset.key;

    btn.addEventListener("pointerdown", e => {
        e.preventDefault();
        keys[key] = true;
    });

    ["pointerup", "pointerleave", "pointercancel"].forEach(event => {
        btn.addEventListener(event, () => keys[key] = false);
    });
});

const shootBtn = document.getElementById("shootBtn");

shootBtn.addEventListener("pointerdown", e => {
    e.preventDefault();

    if (!gameRunning) return;

    const nearest = zombies.reduce((best, z) => {
        const d = Math.hypot(z.x - player.x, z.y - player.y);
        return d < best.d ? { z, d } : best;
    }, { z: null, d: Infinity });

    if (nearest.z) {
        mouse.x = nearest.z.x;
        mouse.y = nearest.z.y;
    }

    shoot();
});

restartGame();
