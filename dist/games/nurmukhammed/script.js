
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreText = document.getElementById("score");
const livesText = document.getElementById("lives");
const bossStatus = document.getElementById("boss-status");
const bossHealth = document.getElementById("bossHealth");
const bossPercent = document.getElementById("boss-percent");

const startScreen = document.getElementById("startScreen");
const endScreen = document.getElementById("endScreen");
const pauseScreen = document.getElementById("pauseScreen");

const W = 900;
const H = 520;

canvas.width = W;
canvas.height = H;

let running = false;
let paused = false;
let gameOver = false;

let score = 0;
let lives = 3;
let keys = {};

let player;
let boss;
let bullets = [];
let enemyBullets = [];
let asteroids = [];
let particles = [];
let stars = [];

let elapsed = 0;
let asteroidTimer = 0;
let bossTimer = 0;
let lastTime = 0;
let animationId = null;

let bestScore = Number(localStorage.getItem("spaceBest")) || 0;

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function createStars() {
    stars = [];

    for (let i = 0; i < 130; i++) {
        stars.push({
            x: random(0, W),
            y: random(0, H),
            size: random(0.5, 2),
            speed: random(15, 65),
            alpha: random(0.2, 1)
        });
    }
}

function drawBackground(dt) {
    ctx.fillStyle = "#030611";
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(
        W / 2, H / 2, 20,
        W / 2, H / 2, 520
    );

    glow.addColorStop(0, "#111a3c");
    glow.addColorStop(1, "#030611");

    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    stars.forEach(star => {
        star.y += star.speed * dt;

        if (star.y > H) {
            star.y = 0;
            star.x = random(0, W);
        }

        ctx.globalAlpha = star.alpha;
        ctx.fillStyle = "#bdefff";
        ctx.fillRect(star.x, star.y, star.size, star.size);
    });

    ctx.globalAlpha = 1;
}

function createPlayer() {
    return {
        x: 130,
        y: H / 2,
        width: 38,
        height: 32,
        speed: 290,
        cooldown: 0,
        invulnerable: 0
    };
}

function createBoss() {
    return {
        x: 740,
        y: H / 2,
        width: 95,
        height: 105,
        health: 100,
        maxHealth: 100,
        speed: 105,
        direction: 1,
        cooldown: 1.2,
        phase: 1,
        active: false
    };
}

function drawPlayer() {
    if (player.invulnerable > 0 &&
        Math.floor(performance.now() / 100) % 2 === 0) {
        return;
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    ctx.shadowBlur = 20;
    ctx.shadowColor = "#00eaff";

    // Engine flame
    ctx.fillStyle = "#ff9b40";
    ctx.beginPath();
    ctx.moveTo(-17, -8);
    ctx.lineTo(-34 - random(0, 8), 0);
    ctx.lineTo(-17, 8);
    ctx.closePath();
    ctx.fill();

    // Spaceship
    ctx.fillStyle = "#00eaff";
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.lineTo(-16, -17);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-16, 17);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-9, -6);
    ctx.lineTo(-9, 6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function shoot() {
    if (player.cooldown > 0) return;

    bullets.push({
        x: player.x + 25,
        y: player.y,
        speed: 570,
        damage: 5,
        radius: 4
    });

    player.cooldown = 0.19;
}

function drawBullets(dt) {
    bullets.forEach((b, i) => {
        b.x += b.speed * dt;

        ctx.save();
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#00eaff";
        ctx.fillStyle = "#00eaff";
        ctx.fillRect(b.x, b.y - 2, 18, 4);
        ctx.restore();

        if (b.x > W + 30) bullets.splice(i, 1);
    });
}

function createAsteroid() {
    asteroids.push({
        x: W + 30,
        y: random(35, H - 35),
        radius: random(13, 29),
        speed: random(110, 210),
        rotation: random(0, 6),
        spin: random(-2, 2)
    });
}

function drawAsteroids(dt) {
    asteroids.forEach((a, i) => {
        a.x -= a.speed * dt;
        a.rotation += a.spin * dt;

        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.rotation);

        ctx.fillStyle = "#59647a";
        ctx.strokeStyle = "#a6b1c7";
        ctx.lineWidth = 2;

        ctx.beginPath();

        for (let j = 0; j < 9; j++) {
            const angle = j / 9 * Math.PI * 2;
            const r = a.radius * (j % 2 === 0 ? 1 : 0.78);

            const x = Math.cos(angle) * r;
            const y = Math.sin(angle) * r;

            if (j === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }

        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        if (a.x < -40) asteroids.splice(i, 1);
    });
}

function drawBoss(dt) {
    if (!boss.active) return;

    boss.y += boss.speed * boss.direction * dt;

    if (boss.y > H - 75 || boss.y < 75) {
        boss.direction *= -1;
    }

    // Boss phases
    if (boss.health <= 30) {
        boss.phase = 3;
        boss.speed = 175;
    } else if (boss.health <= 65) {
        boss.phase = 2;
        boss.speed = 135;
    }

    ctx.save();
    ctx.translate(boss.x, boss.y);

    ctx.shadowBlur = 25;
    ctx.shadowColor = "#ff245c";

    // Outer body
    ctx.fillStyle = "#561c48";
    ctx.strokeStyle = "#ff376f";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(-45, -48);
    ctx.lineTo(-15, -58);
    ctx.lineTo(28, -44);
    ctx.lineTo(48, -15);
    ctx.lineTo(42, 20);
    ctx.lineTo(20, 48);
    ctx.lineTo(-25, 55);
    ctx.lineTo(-48, 25);
    ctx.lineTo(-53, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wings
    ctx.fillStyle = "#9c215e";

    ctx.beginPath();
    ctx.moveTo(-32, -30);
    ctx.lineTo(-75, -65);
    ctx.lineTo(-62, -10);
    ctx.lineTo(-43, 0);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-32, 30);
    ctx.lineTo(-75, 65);
    ctx.lineTo(-62, 10);
    ctx.lineTo(-43, 0);
    ctx.fill();

    // Core
    ctx.fillStyle = "#ff3c85";
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#ffb0d0";
    ctx.fillRect(-35, -10, 13, 5);
    ctx.fillRect(-35, 5, 13, 5);

    ctx.restore();

    // Phase label
    ctx.fillStyle = "#ff668d";
    ctx.font = "bold 12px Orbitron";
    ctx.fillText("TITAN-X // PHASE " + boss.phase, boss.x - 80, boss.y - 73);

    // Boss attacks
    boss.cooldown -= dt;

    if (boss.cooldown <= 0) {
        enemyBullets.push({
            x: boss.x - 50,
            y: boss.y,
            speed: boss.phase === 3 ? 340 : 245,
            radius: 7,
            angle: Math.atan2(
                player.y - boss.y,
                player.x - boss.x
            )
        });

        if (boss.phase >= 2) {
            enemyBullets.push({
                x: boss.x - 50,
                y: boss.y - 22,
                speed: 245,
                radius: 6,
                angle: Math.atan2(
                    player.y - boss.y - 22,
                    player.x - boss.x
                )
            });

            enemyBullets.push({
                x: boss.x - 50,
                y: boss.y + 22,
                speed: 245,
                radius: 6,
                angle: Math.atan2(
                    player.y - boss.y + 22,
                    player.x - boss.x
                )
            });
        }

        boss.cooldown = boss.phase === 3 ? 0.55 : 1.1;
    }
}

function drawEnemyBullets(dt) {
    enemyBullets.forEach((b, i) => {
        b.x += Math.cos(b.angle) * b.speed * dt;
        b.y += Math.sin(b.angle) * b.speed * dt;

        ctx.save();
        ctx.shadowBlur = 16;
        ctx.shadowColor = "#ff286c";
        ctx.fillStyle = "#ff286c";

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        if (b.x < -30 || b.x > W + 30 ||
            b.y < -30 || b.y > H + 30) {
            enemyBullets.splice(i, 1);
        }
    });
}

function createExplosion(x, y, color = "#00eaff") {
    for (let i = 0; i < 12; i++) {
        const angle = random(0, Math.PI * 2);

        particles.push({
            x,
            y,
            vx: Math.cos(angle) * random(40, 170),
            vy: Math.sin(angle) * random(40, 170),
            life: random(0.25, 0.65),
            maxLife: 0.65,
            color,
            size: random(2, 5)
        });
    }
}

function drawParticles(dt) {
    particles.forEach((p, i) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;

        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);

        if (p.life <= 0) particles.splice(i, 1);
    });

    ctx.globalAlpha = 1;
}

function distance(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
}

function checkCollisions() {
    // Player lasers vs boss
    bullets.forEach((b, i) => {
        if (boss.active &&
            distance(b.x, b.y, boss.x, boss.y) < 62) {

            boss.health -= b.damage;
            score += 10;

            bullets.splice(i, 1);
            createExplosion(b.x, b.y, "#ff4b8c");

            if (boss.health <= 0) {
                boss.health = 0;
                score += 1000;
                createExplosion(boss.x, boss.y, "#ff245c");
                finishGame(true);
            }
        }
    });

    // Player vs asteroids
    asteroids.forEach((a, i) => {
        if (distance(player.x, player.y, a.x, a.y) <
            a.radius + 18) {

            asteroids.splice(i, 1);
            damagePlayer();
        }
    });

    // Player vs enemy projectiles
    enemyBullets.forEach((b, i) => {
        if (distance(player.x, player.y, b.x, b.y) <
            b.radius + 14) {

            enemyBullets.splice(i, 1);
            damagePlayer();
        }
    });
}

function damagePlayer() {
    if (player.invulnerable > 0 || gameOver) return;

    lives--;
    player.invulnerable = 1.4;

    createExplosion(player.x, player.y, "#ff4d80");

    updateHUD();

    if (lives <= 0) {
        finishGame(false);
    }
}

function updateHUD() {
    scoreText.textContent = String(score).padStart(6, "0");

    livesText.textContent =
        "♥ ".repeat(Math.max(0, lives)).trim() || "0";

    const hp = Math.max(0, boss.health);

    bossHealth.style.width =
        (hp / boss.maxHealth * 100) + "%";

    bossPercent.textContent = Math.ceil(hp) + "%";

    if (!boss.active) {
        bossStatus.textContent = "SEARCHING";
    } else {
        bossStatus.textContent = "PHASE " + boss.phase;
    }
}

function finishGame(victory) {
    if (gameOver) return;

    gameOver = true;
    running = false;

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
    }

    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem("spaceBest", bestScore);
    }

    endScreen.classList.remove("hidden");

    document.getElementById("endIcon").textContent =
        victory ? "🏆" : "💥";

    document.getElementById("endEyebrow").textContent =
        victory ? "MISSION COMPLETE" : "MISSION FAILED";

    document.getElementById("endTitle").textContent =
        victory ? "VICTORY!" : "GAME OVER";

    document.getElementById("endText").textContent =
        victory
        ? "Titan-X уничтожен. Галактика спасена!"
        : "Твой корабль потерял все жизни. Попробуй снова.";

    document.getElementById("finalScore").textContent =
        score + " / BEST: " + bestScore;

    bossStatus.textContent = victory ? "DESTROYED" : "FAILED";
}

function update(dt) {
    elapsed += dt;
    asteroidTimer += dt;
    bossTimer += dt;

    // Move player
    let dx = 0;
    let dy = 0;

    if (keys.ArrowUp || keys.KeyW) dy--;
    if (keys.ArrowDown || keys.KeyS) dy++;
    if (keys.ArrowLeft || keys.KeyA) dx--;
    if (keys.ArrowRight || keys.KeyD) dx++;

    if (dx !== 0 && dy !== 0) {
        dx *= 0.707;
        dy *= 0.707;
    }

    player.x += dx * player.speed * dt;
    player.y += dy * player.speed * dt;

    player.x = Math.max(30, Math.min(W - 30, player.x));
    player.y = Math.max(25, Math.min(H - 25, player.y));

    if (player.cooldown > 0) player.cooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    if (keys.Space) shoot();

    // Boss appears after 5 seconds
    if (elapsed > 5 && !boss.active) {
        boss.active = true;
        bossStatus.textContent = "DETECTED";
    }

    // Asteroids
    if (asteroidTimer > 1.4) {
        createAsteroid();
        asteroidTimer = 0;
    }

    drawBullets(dt);
    drawAsteroids(dt);
    drawBoss(dt);
    drawEnemyBullets(dt);
    drawParticles(dt);

    checkCollisions();
    updateHUD();
}

function render(dt) {
    drawBackground(dt);
    drawPlayer();
    drawBullets(dt);
    drawAsteroids(dt);
    drawBoss(dt);
    drawEnemyBullets(dt);
    drawParticles(dt);
}

function loop(timestamp) {
    if (!running || paused) return;

    const dt = Math.min((timestamp - lastTime) / 1000, 0.04);
    lastTime = timestamp;

    update(dt);
    render(dt);

    if (running && !paused) {
        animationId = requestAnimationFrame(loop);
    }
}

function startGame() {
    if (animationId !== null) {
        cancelAnimationFrame(animationId);
    }

    score = 0;
    lives = 3;
    elapsed = 0;
    asteroidTimer = 0;
    bossTimer = 0;

    bullets = [];
    enemyBullets = [];
    asteroids = [];
    particles = [];

    player = createPlayer();
    boss = createBoss();

    running = true;
    paused = false;
    gameOver = false;

    startScreen.classList.add("hidden");
    endScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");

    updateHUD();

    lastTime = performance.now();
    animationId = requestAnimationFrame(loop);
}

function togglePause() {
    if (!running || gameOver) return;

    paused = !paused;

    pauseScreen.classList.toggle("hidden", !paused);

    if (!paused) {
        lastTime = performance.now();
        animationId = requestAnimationFrame(loop);
    } else {
        cancelAnimationFrame(animationId);
    }
}

// Keyboard controls
window.addEventListener("keydown", (e) => {
    const gameKeys = [
        "ArrowUp", "ArrowDown",
        "ArrowLeft", "ArrowRight", "Space"
    ];

    if (gameKeys.includes(e.code)) e.preventDefault();

    keys[e.code] = true;

    if (e.code === "KeyP" && !e.repeat) {
        togglePause();
    }
});

window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
});

window.addEventListener("blur", () => {
    keys = {};

    if (running && !paused) {
        togglePause();
    }
});

// Buttons
document.getElementById("startBtn")
    .addEventListener("click", startGame);

document.getElementById("restartBtn")
    .addEventListener("click", startGame);

// Initial screen
createStars();
player = createPlayer();
boss = createBoss();
updateHUD();
render(0);