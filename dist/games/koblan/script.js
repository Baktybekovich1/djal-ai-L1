
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const scoreText = document.getElementById("score");
const recordText = document.getElementById("record");
const missedText = document.getElementById("missed");

const overlay = document.getElementById("overlay");
const startButton = document.getElementById("start");
const message = document.getElementById("message");

let score = 0;
let missed = 0;
let record = Number(localStorage.getItem("coinRecord")) || 0;
let running = false;
let coins = [];
let keys = {};
let spawnTimer = 0;
let animationId;

recordText.textContent = record;

const player = {
    x: 350,
    y: 430,
    width: 100,
    height: 35,
    speed: 7
};

function drawBackground() {
    ctx.fillStyle = "#172c4c";
    ctx.fillRect(0, 0, 800, 500);

    // Звёзды
    for (let i = 0; i < 35; i++) {
        let x = (i * 137) % 800;
        let y = (i * 83) % 400;

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, 3, 3);
    }

    // Земля
    ctx.fillStyle = "#245a48";
    ctx.fillRect(0, 475, 800, 25);
}

function drawPlayer() {
    // Корзина
    ctx.fillStyle = "#ff9f32";
    ctx.fillRect(player.x, player.y, player.width, player.height);

    ctx.fillStyle = "#ffd36b";
    ctx.fillRect(player.x + 5, player.y + 5, 90, 7);

    ctx.fillStyle = "#713d19";
    ctx.fillRect(player.x + 5, player.y + 27, 90, 5);

    // Ручки
    ctx.strokeStyle = "#ffd36b";
    ctx.lineWidth = 5;
    ctx.strokeRect(player.x + 5, player.y - 5, 90, 40);
}

function drawCoins() {
    coins.forEach(coin => {
        ctx.fillStyle = "#ffae00";
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#ffe66b";
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = "#a66a00";
        ctx.font = "bold 18px Arial";
        ctx.textAlign = "center";
        ctx.fillText("$", coin.x, coin.y + 6);
    });
}

function spawnCoin() {
    coins.push({
        x: 20 + Math.random() * 760,
        y: -20,
        speed: 2 + Math.random() * 2 + score / 30
    });
}

function update() {
    if (!running) return;

    if (keys["ArrowLeft"] || keys["a"]) {
        player.x -= player.speed;
    }

    if (keys["ArrowRight"] || keys["d"]) {
        player.x += player.speed;
    }

    player.x = Math.max(0, Math.min(700, player.x));

    spawnTimer++;

    if (spawnTimer > Math.max(15, 55 - score / 3)) {
        spawnCoin();
        spawnTimer = 0;
    }

    coins.forEach((coin, index) => {
        coin.y += coin.speed;

        // Ловим монету
        if (
            coin.y + 15 >= player.y &&
            coin.y - 15 <= player.y + player.height &&
            coin.x >= player.x &&
            coin.x <= player.x + player.width
        ) {
            score++;
            coins.splice(index, 1);
            scoreText.textContent = score;
        }

        // Монета упала
        else if (coin.y > 510) {
            missed++;
            missedText.textContent = missed;
            coins.splice(index, 1);
        }
    });

    if (missed >= 10) {
        endGame();
    }
}

function draw() {
    drawBackground();
    drawPlayer();
    drawCoins();
}

function loop() {
    if (!running) return;

    update();
    draw();

    if (running) {
        animationId = requestAnimationFrame(loop);
    }
}

function startGame() {
    score = 0;
    missed = 0;
    coins = [];
    spawnTimer = 0;

    player.x = 350;

    scoreText.textContent = score;
    missedText.textContent = missed;

    overlay.style.display = "none";
    running = true;

    cancelAnimationFrame(animationId);
    loop();
}

function endGame() {
    running = false;

    if (score > record) {
        record = score;
        localStorage.setItem("coinRecord", record);
        recordText.textContent = record;
    }

    message.textContent = "ИГРА ОКОНЧЕНА!";
    overlay.querySelector("p").textContent =
        "Ты собрал " + score + " монет!";

    startButton.textContent = "ИГРАТЬ СНОВА";
    overlay.style.display = "flex";
}

document.addEventListener("keydown", e => {
    keys[e.key] = true;
});

document.addEventListener("keyup", e => {
    keys[e.key] = false;
});

function setupButton(id, key) {
    const button = document.getElementById(id);

    button.addEventListener("pointerdown", e => {
        e.preventDefault();
        keys[key] = true;
    });

    ["pointerup", "pointerleave", "pointercancel"].forEach(event => {
        button.addEventListener(event, () => {
            keys[key] = false;
        });
    });
}

setupButton("left", "ArrowLeft");
setupButton("right", "ArrowRight");

startButton.addEventListener("click", startGame);

draw();
