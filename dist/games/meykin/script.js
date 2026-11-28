
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const $ = id => document.getElementById(id);

// СОХРАНЕНИЯ
const save = {
    get(key, fallback) {
        try {
            const value = localStorage.getItem("gemrush_" + key);
            return value === null ? fallback : JSON.parse(value);
        } catch {
            return fallback;
        }
    },
    set(key, value) {
        localStorage.setItem("gemrush_" + key, JSON.stringify(value));
    }
};

let coins = save.get("coins", 0);
let best = save.get("best", 0);
let owned = save.get("owned", [0]);
let selectedSkin = save.get("skin", 0);

// ПЕРСОНАЖИ
const skins = [
    { name: "PURPLE SPIRIT", emoji: "💜", price: 0 },
    { name: "BLUE STAR", emoji: "💙", price: 100 },
    { name: "GOLD KING", emoji: "💛", price: 250 },
    { name: "PINK DREAM", emoji: "💖", price: 400 },
    { name: "FIRE SOUL", emoji: "❤️", price: 600 },
    { name: "GREEN MAGIC", emoji: "💚", price: 800 }
];

let W = 0;
let H = 0;
let dpr = 1;

let player;
let objects = [];
let particles = [];
let stars = [];

let score = 0;
let lives = 3;
let combo = 1;
let comboTimer = 0;
let earned = 0;
let speed = 220;
let spawnTimer = 0;
let lastTime = 0;

let running = false;
let paused = false;
let frame = 0;

let currentLane = 1;
let screenShake = 0;

function saveData() {
    save.set("coins", coins);
    save.set("best", best);
    save.set("owned", owned);
    save.set("skin", selectedSkin);
}

function updateCoins() {
    $("coins").textContent = coins;
    $("shopCoins").textContent = coins;
}

function updateBest() {
    $("bestScore").textContent = best;
}

// РАЗМЕР CANVAS
function resize() {
    const rect = canvas.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    W = rect.width;
    H = rect.height;

    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (player) {
        player.y = H - 65;
        player.x = laneX(currentLane);
        player.targetX = player.x;
    }

    stars = Array.from({ length: 45 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        size: Math.random() * 2 + 0.5,
        alpha: Math.random()
    }));
}

window.addEventListener("resize", resize);

function laneX(lane) {
    return W * (lane + 0.5) / 3;
}

// ЭКРАНЫ
function showScreen(name) {
    ["homeScreen", "gameScreen", "shopScreen"].forEach(id => {
        $(id).classList.toggle("hidden", id !== name);
    });
}

function startGame() {
    $("overScreen").classList.add("hidden");
    $("pauseScreen").classList.add("hidden");

    showScreen("gameScreen");
    resize();

    score = 0;
    lives = 3;
    combo = 1;
    comboTimer = 0;
    earned = 0;
    speed = 220;
    spawnTimer = 0;
    screenShake = 0;

    currentLane = 1;
    objects = [];
    particles = [];

    player = {
        x: laneX(1),
        targetX: laneX(1),
        y: H - 65,
        radius: 16,
        invincible: 0
    };

    $("score").textContent = score;
    $("combo").textContent = "x1";
    $("lives").textContent = "❤️❤️❤️";
    $("waveLabel").textContent = "LEVEL 1";

    running = true;
    paused = false;

    lastTime = performance.now();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
}

// ДВИЖЕНИЕ
function move(direction) {
    if (!running || paused) return;

    currentLane += direction;
    currentLane = Math.max(0, Math.min(2, currentLane));

    player.targetX = laneX(currentLane);
}

let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener("pointerdown", e => {
    if (!running || paused) return;

    touchStartX = e.clientX;
    touchStartY = e.clientY;
});

canvas.addEventListener("pointerup", e => {
    if (!running || paused) return;

    const dx = e.clientX - touchStartX;
    const dy = e.clientY - touchStartY;

    if (Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy)) {
        move(dx > 0 ? 1 : -1);
    }
});

window.addEventListener("keydown", e => {
    if (e.repeat) return;

    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
        move(-1);
    }

    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
        move(1);
    }

    if (e.key === "Escape" && running) {
        togglePause();
    }
});

// СОЗДАНИЕ ОБЪЕКТОВ
function spawnObject() {
    const lane = Math.floor(Math.random() * 3);
    const isBomb = Math.random() < Math.min(0.34, 0.20 + score / 1500);

    objects.push({
        x: laneX(lane),
        y: -35,
        lane,
        type: isBomb ? "bomb" : "gem",
        rotation: Math.random() * 6,
        size: isBomb ? 17 : 15,
        collected: false
    });
}

// ЧАСТИЦЫ
function burst(x, y, color, amount = 12) {
    for (let i = 0; i < amount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const velocity = 45 + Math.random() * 160;

        particles.push({
            x,
            y,
            vx: Math.cos(angle) * velocity,
            vy: Math.sin(angle) * velocity,
            life: 0.5 + Math.random() * 0.4,
            maxLife: 0.9,
            color,
            size: 2 + Math.random() * 4
        });
    }
}

function showCombo() {
    const pop = $("comboPop");

    pop.textContent = combo >= 2 ? `COMBO x${combo}!` : "+10";

    pop.classList.remove("show");
    void pop.offsetWidth;
    pop.classList.add("show");
}

// ПОДБОР КРИСТАЛЛА
function collectGem(obj) {
    comboTimer = 2.5;

    combo = comboTimer > 0 ? Math.min(combo + 1, 5) : 1;

    const points = 10 * combo;

    score += points;
    earned += combo;

    coins += combo;

    burst(obj.x, obj.y, "#61eaff", 16);

    $("score").textContent = score;
    $("combo").textContent = "x" + combo;

    updateCoins();
    showCombo();
    saveData();
}

// УРОН
function hitBomb(obj) {
    lives--;
    combo = 1;
    comboTimer = 0;

    screenShake = 8;
    player.invincible = 1.2;

    $("combo").textContent = "x1";
    $("lives").textContent = "❤️".repeat(lives) + "🖤".repeat(3 - lives);

    burst(obj.x, obj.y, "#ff477f", 22);

    if (lives <= 0) {
        endGame();
    }
}

// ОБНОВЛЕНИЕ ИГРЫ
function update(dt) {
    if (!running || paused) return;

    // Движение персонажа
    player.x += (player.targetX - player.x) * Math.min(1, dt * 15);

    player.invincible = Math.max(0, player.invincible - dt);

    // Увеличение сложности
    speed = Math.min(520, 220 + score * 0.15);

    // Комбо
    if (comboTimer > 0) {
        comboTimer -= dt;

        if (comboTimer <= 0) {
            combo = 1;
            $("combo").textContent = "x1";
        }
    }

    // Появление объектов
    spawnTimer += dt;

    const spawnDelay = Math.max(0.38, 0.85 - score / 3000);

    if (spawnTimer >= spawnDelay) {
        spawnObject();
        spawnTimer = 0;
    }

    // Объекты
    for (const obj of objects) {
        obj.y += speed * dt;
        obj.rotation += dt * 2;

        const distance = Math.hypot(
            player.x - obj.x,
            player.y - obj.y
        );

        if (distance < player.radius + obj.size && !obj.collected) {
            obj.collected = true;

            if (obj.type === "gem") {
                collectGem(obj);
            } else if (player.invincible <= 0) {
                hitBomb(obj);
            }
        }

        if (obj.y > H + 50) {
            obj.collected = true;
        }
    }

    objects = objects.filter(obj => !obj.collected);

    // Частицы
    for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        p.vx *= 0.96;
        p.vy *= 0.96;

        p.life -= dt;
    }

    particles = particles.filter(p => p.life > 0);

    // Уровни
    const level = Math.floor(score / 150) + 1;
    $("waveLabel").textContent = "LEVEL " + level;
}

// РИСОВАНИЕ ФОНА
function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    gradient.addColorStop(0, "#1e1744");
    gradient.addColorStop(1, "#101b3c");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Светящиеся дорожки
    for (let i = 0; i < 3; i++) {
        const x = laneX(i);

        ctx.fillStyle = "#ffffff04";
        ctx.fillRect(x - W / 6 + 4, 0, W / 3 - 8, H);

        ctx.strokeStyle = "#9d81ff20";
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
    }

    // Звёзды
    for (const star of stars) {
        ctx.globalAlpha = 0.25 + Math.sin(Date.now() / 500 + star.alpha * 10) * 0.2;
        ctx.fillStyle = "#ffffff";

        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;
}

// КРИСТАЛЛЫ
function drawGem(obj) {
    ctx.save();

    ctx.translate(obj.x, obj.y);
    ctx.rotate(obj.rotation);

    ctx.shadowColor = "#4deaff";
    ctx.shadowBlur = 20;

    ctx.fillStyle = "#38cfff";

    ctx.beginPath();
    ctx.moveTo(0, -obj.size);
    ctx.lineTo(obj.size, -4);
    ctx.lineTo(obj.size * 0.65, obj.size);
    ctx.lineTo(-obj.size * 0.65, obj.size);
    ctx.lineTo(-obj.size, -4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#c9ffff";

    ctx.beginPath();
    ctx.moveTo(0, -obj.size);
    ctx.lineTo(0, obj.size);
    ctx.lineTo(-obj.size * 0.65, obj.size);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

// БОМБЫ
function drawBomb(obj) {
    ctx.save();

    ctx.translate(obj.x, obj.y);

    ctx.shadowColor = "#ff477f";
    ctx.shadowBlur = 20;

    ctx.fillStyle = "#fa4279";

    ctx.beginPath();
    ctx.arc(0, 0, obj.size, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.fillStyle = "#58143d";

    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// ПЕРСОНАЖ
function drawPlayer() {
    ctx.save();

    ctx.translate(player.x, player.y);

    if (player.invincible > 0) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.7;

        ctx.beginPath();
        ctx.arc(0, 0, 25, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 1;
    }

    // Тень
    ctx.fillStyle = "#00000044";

    ctx.beginPath();
    ctx.ellipse(0, 15, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Тело
    ctx.shadowColor = "#b178ff";
    ctx.shadowBlur = 24;

    ctx.fillStyle = "#b18aff";

    ctx.beginPath();
    ctx.roundRect(-16, -17, 32, 34, 12);
    ctx.fill();

    ctx.shadowBlur = 0;

    // Глаза
    ctx.fillStyle = "#ffffff";

    ctx.beginPath();
    ctx.arc(-6, -3, 3.5, 0, Math.PI * 2);
    ctx.arc(6, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Улыбка
    ctx.strokeStyle = "#553b8c";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(0, 3, 5, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Эффект движения
    ctx.fillStyle = "#a77aff66";
    ctx.beginPath();
    ctx.ellipse(0, 23, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// ЧАСТИЦЫ
function drawParticles() {
    for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;
}

// ОТРИСОВКА
function render() {
    if (!W || !H) return;

    ctx.save();

    if (screenShake > 0) {
        ctx.translate(
            (Math.random() - 0.5) * screenShake,
            (Math.random() - 0.5) * screenShake
        );

        screenShake *= 0.85;
        if (screenShake < 0.2) screenShake = 0;
    }

    drawBackground();

    for (const obj of objects) {
        if (obj.type === "gem") drawGem(obj);
        else drawBomb(obj);
    }

    drawParticles();

    if (player) drawPlayer();

    ctx.restore();
}

// КОНЕЦ ИГРЫ
function endGame() {
    running = false;

    if (score > best) {
        best = score;
        save.set("best", best);
    }

    $("finalScore").textContent = score;
    $("earnedCoins").textContent = earned;

    updateBest();
    saveData();

    $("overScreen").classList.remove("hidden");
}

// ИГРОВОЙ ЦИКЛ
function loop(time) {
    const dt = Math.min((time - lastTime) / 1000, 0.035);

    lastTime = time;

    if (running && !paused) {
        update(dt);
        render();

        frame = requestAnimationFrame(loop);
    }
}

// ПАУЗА
function togglePause() {
    if (!running) return;

    paused = !paused;

    $("pauseScreen").classList.toggle("hidden", !paused);

    if (!paused) {
        lastTime = performance.now();
        frame = requestAnimationFrame(loop);
    } else {
        cancelAnimationFrame(frame);
    }
}

// МАГАЗИН
let shopChoice = selectedSkin;

function renderShop() {
    $("shopCoins").textContent = coins;
    $("skins").innerHTML = "";

    skins.forEach((skin, index) => {
        const card = document.createElement("button");
        card.className = "skin";

        if (shopChoice === index) {
            card.classList.add("selected");
        }

        const emoji = document.createElement("div");
        emoji.className = "emoji";
        emoji.textContent = skin.emoji;

        const name = document.createElement("p");
        name.textContent = skin.name;

        const price = document.createElement("small");
        price.textContent = owned.includes(index)
            ? (selectedSkin === index ? "ВЫБРАН" : "КУПЛЕНО")
            : "🪙 " + skin.price;

        card.append(emoji, name, price);

        card.addEventListener("click", () => {
            shopChoice = index;
            renderShop();
        });

        $("skins").appendChild(card);
    });

    const skin = skins[shopChoice];

    $("previewCharacter").textContent = skin.emoji;
    $("selectedName").textContent = skin.name;

    if (owned.includes(shopChoice)) {
        $("buyBtn").textContent =
            selectedSkin === shopChoice ? "ВЫБРАНО ✓" : "ВЫБРАТЬ";
    } else {
        $("buyBtn").textContent = "КУПИТЬ — 🪙 " + skin.price;
    }
}

function openShop() {
    running = false;
    cancelAnimationFrame(frame);

    shopChoice = selectedSkin;

    showScreen("shopScreen");
    renderShop();
}

function buySkin() {
    const skin = skins[shopChoice];

    if (owned.includes(shopChoice)) {
        selectedSkin = shopChoice;
        saveData();
        renderShop();
        return;
    }

    if (coins < skin.price) {
        $("buyBtn").textContent = "НЕДОСТАТОЧНО МОНЕТ!";
        setTimeout(renderShop, 1200);
        return;
    }

    coins -= skin.price;
    owned.push(shopChoice);
    selectedSkin = shopChoice;

    saveData();
    updateCoins();
    renderShop();
}

// КНОПКИ
$("playBtn").addEventListener("click", startGame);
$("shopBtn").addEventListener("click", openShop);
$("buyBtn").addEventListener("click", buySkin);

$("backBtn").addEventListener("click", () => {
    showScreen("homeScreen");
    updateCoins();
});

$("pauseBtn").addEventListener("click", togglePause);
$("resumeBtn").addEventListener("click", togglePause);

$("homeBtn").addEventListener("click", () => {
    running = false;
    paused = false;
    cancelAnimationFrame(frame);

    $("pauseScreen").classList.add("hidden");
    showScreen("homeScreen");
});

$("retryBtn").addEventListener("click", startGame);

$("overHomeBtn").addEventListener("click", () => {
    $("overScreen").classList.add("hidden");
    showScreen("homeScreen");
});

// ЗАПУСК
updateCoins();
updateBest();
renderShop();
