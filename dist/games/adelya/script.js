const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const timeEl = document.getElementById('time');
const bestEl = document.getElementById('best');
const overlay = document.getElementById('overlay');
const titleEl = document.getElementById('title');
const subtitleEl = document.getElementById('subtitle');
const startBtn = document.getElementById('startBtn');

// Внутреннее разрешение для пиксель-арта
const WIDTH = 640;
const HEIGHT = 360;
canvas.width = WIDTH;
canvas.height = HEIGHT;

const GROUND_Y = 300;
let isPlaying = false;
let startTime = 0;
let currentTime = 0;
let bestTime = parseFloat(localStorage.getItem('royalCatBest')) || 0;
let gameSpeed = 5;
let frameCount = 0;

bestEl.textContent = bestTime.toFixed(1);

// --- ПИКСЕЛЬНЫЕ СПРАЙТЫ (Матрицы цветов) ---
const PALETTE = {
    'B': '#222222', // Черный (кот)
    'W': '#FFFFFF', // Белый (глаза/блики)
    'G': '#FFD700', // Золотой (корона)
    'R': '#E53935', // Красный (камень в короне)
    'P': '#FF8A80', // Розовый (нос/уши)
    'T': '#5D4037', // Коричневый (пень/камни)
    'L': '#8D6E63', // Светло-коричневый (срез пня)
    'S': '#757575', // Серый (камень)
    'D': '#424242'  // Темно-серый
};

// Кот с короной (16x18 пикселей)
const catSprite = [
    "....G..G..G.....",
    "....GGGGGGG.....",
    "....GGRGRGG.....",
    "..B.........B...",
    ".BPB.......BPB..",
    ".BBBBBBBBBBBBB..",
    ".BBWWBBBBBWWBB..",
    ".BBWBWBBBWBWBB..",
    ".BBBBBBPBBBBBB..",
    "..BBBBBBBBBBB...",
    "....BBBBBBB.....",
    "...BBBBBBBBB..B.",
    "...BBBBBBBBB.BB.",
    "...BBBBBBBBB.B..",
    "...BBBBBBBBB....",
    "....BB...BB.....",
    "....BB...BB.....",
    "...BBB..BBB....."
];

// Препятствие: Пень (14x12 пикселей)
const stumpSprite = [
    "...LLLLLLLL...",
    "..LLLLLLLLLL..",
    ".TTTTTTTTTTTT.",
    ".TTTTTTTTTTTT.",
    ".TTDTTTTTDTTT.",
    ".TTTTTTTTTTTT.",
    ".TTTTDTTTTTTT.",
    ".TTTTTTTTTTTT.",
    ".TTTTTTTTTTTT.",
    "TTTTTTTTTTTTTT",
    "TTTTTTTTTTTTTT",
    "TTTTTTTTTTTTTT"
];

function drawSprite(sprite, x, y, scale) {
    for (let r = 0; r < sprite.length; r++) {
        for (let c = 0; c < sprite[r].length; c++) {
            const char = sprite[r][c];
            if (char !== '.') {
                ctx.fillStyle = PALETTE[char];
                ctx.fillRect(Math.floor(x + c * scale), Math.floor(y + r * scale), scale, scale);
            }
        }
    }
}

// --- ОБЪЕКТЫ ИГРЫ ---
const cat = {
    x: 70,
    y: GROUND_Y - 18 * 3,
    w: 16 * 3,
    h: 18 * 3,
    vy: 0,
    gravity: 0.65,
    jumpPower: -12.5,
    isGrounded: true,

    jump() {
        if (this.isGrounded) {
            this.vy = this.jumpPower;
            this.isGrounded = false;
        }
    },

    update() {
        this.y += this.vy;
        if (this.y + this.h < GROUND_Y) {
            this.vy += this.gravity;
        } else {
            this.y = GROUND_Y - this.h;
            this.vy = 0;
            this.isGrounded = true;
        }
    },

    draw() {
        // Легкое покачивание при беге
        const bobbing = this.isGrounded ? Math.sin(frameCount * 0.3) * 2 : 0;
        drawSprite(catSprite, this.x, this.y + bobbing, 3);
    }
};

// Фоновые деревья для параллакса
const trees = [];
for (let i = 0; i < 8; i++) {
    trees.push({
        x: i * 100,
        w: 40 + Math.random() * 20,
        h: 120 + Math.random() * 60,
        speedFactor: 0.4
    });
}

let obstacles = [];
let spawnTimer = 0;

function spawnObstacle() {
    obstacles.push({
        x: WIDTH + 20,
        y: GROUND_Y - 12 * 3,
        w: 14 * 3,
        h: 12 * 3
    });
}

// --- ОТРИСОВКА ФОНА (ЛЕС) ---
function drawBackground() {
    // Небо
    ctx.fillStyle = '#87CEEB';
    ctx.fillRect(0, 0, WIDTH, GROUND_Y);

    // Дальний лес (силуэты)
    ctx.fillStyle = '#4A7c59';
    for (let i = 0; i < WIDTH; i += 40) {
        ctx.fillRect(i, GROUND_Y - 110 - (i % 3) * 15, 42, 110 + (i % 3) * 15);
    }

    // Деревья среднего плана
    trees.forEach(t => {
        if (isPlaying) t.x -= gameSpeed * t.speedFactor;
        if (t.x + t.w < 0) t.x = WIDTH + 20;

        // Ствол
        ctx.fillStyle = '#4E342E';
        ctx.fillRect(t.x + t.w * 0.35, GROUND_Y - t.h, t.w * 0.3, t.h);

        // Крона (пиксельные ярусы)
        ctx.fillStyle = '#2E7D32';
        ctx.fillRect(t.x, GROUND_Y - t.h - 20, t.w, 50);
        ctx.fillStyle = '#388E3C';
        ctx.fillRect(t.x + 6, GROUND_Y - t.h - 40, t.w - 12, 30);
    });

    // Земля и трава
    ctx.fillStyle = '#388E3C'; // Верхний слой травы
    ctx.fillRect(0, GROUND_Y, WIDTH, 12);
    ctx.fillStyle = '#5D4037'; // Почва
    ctx.fillRect(0, GROUND_Y + 12, WIDTH, HEIGHT - GROUND_Y - 12);
}

// --- ИГРОВОЙ ЦИКЛ ---
function resetGame() {
    obstacles = [];
    cat.y = GROUND_Y - cat.h;
    cat.vy = 0;
    cat.isGrounded = true;
    gameSpeed = 5;
    spawnTimer = 60;
    startTime = performance.now();
    isPlaying = true;
    overlay.classList.add('hidden');
}

function gameOver() {
    isPlaying = false;
    if (currentTime > bestTime) {
        bestTime = currentTime;
        localStorage.setItem('royalCatBest', bestTime.toFixed(1));
        bestEl.textContent = bestTime.toFixed(1);
        titleEl.textContent = 'НОВЫЙ РЕКОРД!';
    } else {
        titleEl.textContent = 'ИГРА ОКОНЧЕНА';
    }
    subtitleEl.textContent = `Ты продержался ${currentTime.toFixed(1)} сек.`;
    startBtn.textContent = 'ЕЩЁ РАЗ';
    overlay.classList.remove('hidden');
}

function update() {
    frameCount++;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();

    if (isPlaying) {
        // Обновление таймера
        currentTime = (performance.now() - startTime) / 1000;
        timeEl.textContent = currentTime.toFixed(1);

        // Постепенное усложнение (ускорение)
        gameSpeed = 5 + Math.min(currentTime * 0.12, 7);

        // Спавн препятствий
        spawnTimer--;
        if (spawnTimer <= 0) {
            spawnObstacle();
            spawnTimer = Math.floor(70 + Math.random() * 60 - gameSpeed * 3);
        }

        // Движение препятствий и проверка столкновений
        for (let i = obstacles.length - 1; i >= 0; i--) {
            let obs = obstacles[i];
            obs.x -= gameSpeed;

            // Уменьшенный хитбокс для честных прыжков
            const pad = 8;
            if (
                cat.x + pad < obs.x + obs.w - pad &&
                cat.x + cat.w - pad > obs.x + pad &&
                cat.y + pad < obs.y + obs.h - pad &&
                cat.y + cat.h - pad > obs.y + pad
            ) {
                gameOver();
            }

            if (obs.x + obs.w < 0) {
                obstacles.splice(i, 1);
            }
        }

        cat.update();
    }

    // Отрисовка препятствий и кота
    obstacles.forEach(obs => drawSprite(stumpSprite, obs.x, obs.y, 3));
    cat.draw();

    requestAnimationFrame(update);
}

// --- УПРАВЛЕНИЕ (ПК + ТЕЛЕФОН) ---
function handleJump(e) {
    if (e.type === 'keydown' && e.code !== 'Space' && e.code !== 'ArrowUp') return;
    if (e.target === startBtn) return; // Не мешаем клику по кнопке

    if (isPlaying) {
        cat.jump();
    }
}

window.addEventListener('keydown', handleJump);
window.addEventListener('touchstart', handleJump, { passive: true });
window.addEventListener('mousedown', handleJump);

startBtn.addEventListener('click', resetGame);

// Первый рендер сцены
update();