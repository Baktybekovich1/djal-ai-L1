
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);

const W = canvas.width;
const H = canvas.height;

let state = "ready";
let score = 0;
let best = Number(localStorage.getItem("neonRunBest") || 0);

let lives = 3;
let frame = 0;
let speed = 3.2;

let obstacles = [];
let gems = [];
let particles = [];
let stars = [];

let keys = {};
let pointer = null;
let lastTime = 0;

const player = {
    x: W / 2,
    y: H - 115,
    w: 42,
    h: 48,
    vx: 0
};

$("best").textContent = String(best).padStart(4, "0");

// Звёздное небо
for (let i = 0; i < 90; i++) {
    stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.8 + 0.3,
        s: Math.random() * 1.2 + 0.3
    });
}

// Сброс игры
function reset() {
    score = 0;
    lives = 3;
    frame = 0;
    speed = 3.2;

    obstacles = [];
    gems = [];
    particles = [];

    player.x = W / 2;
    player.vx = 0;
    player.target = undefined;

    updateHUD();
}

// Обновление интерфейса
function updateHUD() {
    $("score").textContent =
        String(Math.floor(score)).padStart(4, "0");

    $("best").textContent =
        String(best).padStart(4, "0");

    $("lives").textContent =
        "♥".repeat(lives) + "♡".repeat(3 - lives);
}

// Начало игры
function start() {
    reset();

    state = "playing";

    $("overlay").style.display = "none";

    lastTime = performance.now();

    requestAnimationFrame(loop);
}

// Конец игры
function end() {
    state = "over";

    if (Math.floor(score) > best) {
        best = Math.floor(score);

        localStorage.setItem("neonRunBest", best);
    }

    updateHUD();

    $("overlayTitle").textContent = "ИГРА ОКОНЧЕНА";

    $("overlayText").innerHTML =
        `Твой результат:
        <b style="color:#55f6ff">${Math.floor(score)}</b>
        <br>
        Отличный забег! Попробуешь побить рекорд?`;

    $("startBtn").textContent = "ИГРАТЬ СНОВА";

    $("overlay").style.display = "grid";
}

$("startBtn").addEventListener("click", start);

// Управление
function setMove(dir) {
    keys.left = dir < 0;
    keys.right = dir > 0;
}

$("leftBtn").addEventListener("pointerdown", e => {
    e.preventDefault();
    setMove(-1);
});

$("rightBtn").addEventListener("pointerdown", e => {
    e.preventDefault();
    setMove(1);
});

["leftBtn", "rightBtn"].forEach(id => {
    $(id).addEventListener("pointerup", () => {
        keys.left = false;
        keys.right = false;
    });

    $(id).addEventListener("pointerleave", () => {
        keys.left = false;
        keys.right = false;
    });
});

// Клавиатура
window.addEventListener("keydown", e => {
    if (
        ["ArrowLeft", "ArrowRight", "a", "d", "A", "D", " "]
        .includes(e.key)
    ) {
        e.preventDefault();
    }

    if (
        e.key === "ArrowLeft" ||
        e.key.toLowerCase() === "a"
    ) {
        keys.left = true;
    }

    if (
        e.key === "ArrowRight" ||
        e.key.toLowerCase() === "d"
    ) {
        keys.right = true;
    }

    if (e.key === " " && state !== "playing") {
        start();
    }
});

window.addEventListener("keyup", e => {
    if (
        e.key === "ArrowLeft" ||
        e.key.toLowerCase() === "a"
    ) {
        keys.left = false;
    }

    if (
        e.key === "ArrowRight" ||
        e.key.toLowerCase() === "d"
    ) {
        keys.right = false;
    }
});

// Управление пальцем на экране
canvas.addEventListener("pointerdown", e => {
    pointer = canvas.getBoundingClientRect();
    movePointer(e);
});

canvas.addEventListener("pointermove", e => {
    if (e.buttons) movePointer(e);
});

canvas.addEventListener("pointerup", () => {
    pointer = null;
});

function movePointer(e) {
    const r = canvas.getBoundingClientRect();

    player.target =
        (e.clientX - r.left) / r.width * W;
}

// Создание препятствий и кристаллов
function spawn() {
    if (
        frame % Math.max(24, Math.floor(65 - speed * 5)) === 0
    ) {
        obstacles.push({
            x: 35 + Math.random() * (W - 70),
            y: -50,
            r: 19 + Math.random() * 13,
            rot: Math.random() * 6
        });
    }

    if (frame % 100 === 0) {
        gems.push({
            x: 35 + Math.random() * (W - 70),
            y: -30,
            r: 11,
            spin: 0
        });
    }
}

// Эффект взрыва
function burst(x, y, color, n = 12) {
    for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 1 + Math.random() * 4;

        particles.push({
            x,
            y,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v,
            life: 35 + Math.random() * 20,
            color
        });
    }
}

// Игровая логика
function update() {
    frame++;

    speed = Math.min(8.5, 3.2 + frame / 1700);

    score += 0.12 * speed;

    // Движение звёзд
    stars.forEach(s => {
        s.y += s.s * speed * 0.55;

        if (s.y > H) {
            s.y = 0;
            s.x = Math.random() * W;
        }
    });

    // Движение корабля
    const dir =
        (keys.right ? 1 : 0) -
        (keys.left ? 1 : 0);

    if (pointer && player.target !== undefined) {
        player.x += (player.target - player.x) * 0.18;
    } else {
        player.vx += (dir * 0.85 - player.vx) * 0.22;
        player.x += player.vx * 5;
    }

    player.x = Math.max(30, Math.min(W - 30, player.x));

    spawn();

    // Движение метеоритов
    obstacles.forEach(o => {
        o.y += speed;
        o.rot += 0.025;
    });

    // Движение кристаллов
    gems.forEach(g => {
        g.y += speed * 0.85;
        g.spin += 0.08;
    });

    // Столкновения с метеоритами
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i];

        if (
            Math.hypot(
                o.x - player.x,
                o.y - player.y
            ) < o.r + 22
        ) {
            obstacles.splice(i, 1);

            lives--;

            burst(player.x, player.y, "#ff4f82", 22);

            updateHUD();

            if (lives <= 0) {
                end();
                return;
            }
        } else if (o.y > H + 40) {
            obstacles.splice(i, 1);
        }
    }

    // Сбор кристаллов
    for (let i = gems.length - 1; i >= 0; i--) {
        const g = gems[i];

        if (
            Math.hypot(
                g.x - player.x,
                g.y - player.y
            ) < g.r + 24
        ) {
            gems.splice(i, 1);

            score += 50;

            burst(g.x, g.y, "#55f6ff", 16);

            updateHUD();

        } else if (g.y > H + 30) {
            gems.splice(i, 1);
        }
    }

    // Частицы
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;

        p.vx *= 0.98;
        p.vy *= 0.98;

        p.life--;
    });

    particles = particles.filter(p => p.life > 0);

    if (frame % 8 === 0) {
        updateHUD();
    }
}

// Рисование корабля
function drawShip() {
    ctx.save();

    ctx.translate(player.x, player.y);

    ctx.shadowBlur = 24;
    ctx.shadowColor = "#55f6ff";

    ctx.fillStyle = "#55f6ff";

    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(23, 20);
    ctx.lineTo(0, 12);
    ctx.lineTo(-23, 20);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#eaffff";

    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(8, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();

    // Пламя двигателя
    ctx.fillStyle = "#ff4fc8";

    ctx.beginPath();
    ctx.moveTo(-8, 19);
    ctx.lineTo(0, 34 + Math.random() * 8);
    ctx.lineTo(8, 19);
    ctx.fill();

    ctx.restore();
}

// Отрисовка игры
function draw() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);

    bg.addColorStop(0, "#0b1530");
    bg.addColorStop(1, "#080a1a");

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Сетка
    ctx.strokeStyle = "#55f6ff0d";
    ctx.lineWidth = 1;

    for (let x = 0; x < W; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
    }

    for (let y = 0; y < H; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
    }

    // Звёзды
    stars.forEach(s => {
        ctx.fillStyle =
            `rgba(190,225,255,${0.25 + s.r / 3})`;

        ctx.fillRect(s.x, s.y, s.r, s.r * 2);
    });

    // Кристаллы
    gems.forEach(g => {
        ctx.save();

        ctx.translate(g.x, g.y);
        ctx.rotate(g.spin);

        ctx.shadowBlur = 22;
        ctx.shadowColor = "#55f6ff";

        ctx.fillStyle = "#55f6ff";

        ctx.beginPath();
        ctx.moveTo(0, -g.r);
        ctx.lineTo(g.r, 0);
        ctx.lineTo(0, g.r);
        ctx.lineTo(-g.r, 0);
        ctx.closePath();

        ctx.fill();

        ctx.restore();
    });

    // Метеориты
    obstacles.forEach(o => {
        ctx.save();

        ctx.translate(o.x, o.y);
        ctx.rotate(o.rot);

        ctx.shadowBlur = 18;
        ctx.shadowColor = "#ff477d";

        ctx.fillStyle = "#ff477d";

        ctx.beginPath();

        for (let i = 0; i < 9; i++) {
            const a = i * Math.PI * 2 / 9;

            const r = o.r * (i % 2 ? 0.72 : 1);

            ctx.lineTo(
                Math.cos(a) * r,
                Math.sin(a) * r
            );
        }

        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffb1c8";

        ctx.beginPath();
        ctx.arc(-5, -5, 4, 0, 7);
        ctx.fill();

        ctx.restore();
    });

    // Частицы
    particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life / 45);

        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
    });

    ctx.globalAlpha = 1;

    drawShip();

    ctx.fillStyle = "#8fa5d855";
    ctx.fillRect(0, H - 3, W, 3);
}

// Главный игровой цикл
function loop(t) {
    if (state !== "playing") return;

    const dt = Math.min(32, t - lastTime);

    lastTime = t;

    update();
    draw();

    if (state === "playing") {
        requestAnimationFrame(loop);
    }
}

// Первый экран
draw();

