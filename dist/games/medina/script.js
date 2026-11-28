

"use strict";

const SIZE = 5;
const TOTAL = SIZE * SIZE;

let board = Array(TOTAL).fill(0);
let score = 0;
let best = Number(localStorage.getItem("2048-best")) || 0;
let locked = false;
let gameOver = false;

const boardElement = document.getElementById("board");
const scoreElement = document.getElementById("score");
const bestElement = document.getElementById("best");
const messageElement = document.getElementById("message");

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function index(row, col) {
    return row * SIZE + col;
}

function newGame() {
    board = Array(TOTAL).fill(0);
    score = 0;
    locked = false;
    gameOver = false;

    addTile();
    addTile();

    messageElement.textContent = "Сделай первый ход!";
    render();
}

function addTile() {
    const empty = [];

    board.forEach((value, i) => {
        if (value === 0) empty.push(i);
    });

    if (!empty.length) return;

    const i = empty[Math.floor(Math.random() * empty.length)];
    board[i] = Math.random() < 0.9 ? 2 : 4;
}

function render() {
    boardElement.innerHTML = "";

    board.forEach((value, i) => {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.id = `cell-${i}`;

        if (value) {
            cell.dataset.value = value;

            const tile = document.createElement("div");
            tile.className = "tile";
            tile.id = `tile-${i}`;
            tile.textContent = value;

            cell.appendChild(tile);
        }

        boardElement.appendChild(cell);
    });

    scoreElement.textContent = score;
    bestElement.textContent = best;
}

// КЛАССИЧЕСКОЕ ДВИЖЕНИЕ 5×5

function getLines(direction) {
    const lines = [];

    for (let n = 0; n < SIZE; n++) {
        const line = [];

        for (let p = 0; p < SIZE; p++) {
            let row, col;

            if (direction === "left") {
                row = n;
                col = p;
            } else if (direction === "right") {
                row = n;
                col = SIZE - 1 - p;
            } else if (direction === "up") {
                row = p;
                col = n;
            } else {
                row = SIZE - 1 - p;
                col = n;
            }

            line.push(index(row, col));
        }

        lines.push(line);
    }

    return lines;
}

function moveBoard(direction) {
    const next = Array(TOTAL).fill(0);
    let gained = 0;

    for (const line of getLines(direction)) {
        const values = line
            .map(i => board[i])
            .filter(v => v !== 0);

        const result = [];

        for (let i = 0; i < values.length; i++) {
            if (values[i] === values[i + 1]) {
                const merged = values[i] * 2;
                result.push(merged);
                gained += merged;
                i++;
            } else {
                result.push(values[i]);
            }
        }

        line.forEach((cell, i) => {
            next[cell] = result[i] || 0;
        });
    }

    const changed = next.some((v, i) => v !== board[i]);

    if (changed) {
        board = next;
        score += gained;
    }

    return changed;
}

// ТОЛЬКО СОСЕДИ ПО ГОРИЗОНТАЛИ И ВЕРТИКАЛИ
// ДИАГОНАЛИ НЕ ПРОВЕРЯЮТСЯ

function findAdjacentPair() {
    for (let row = 0; row < SIZE; row++) {
        for (let col = 0; col < SIZE; col++) {
            const a = index(row, col);

            if (board[a] === 0) continue;

            // Сосед справа
            if (col < SIZE - 1) {
                const right = index(row, col + 1);

                if (board[a] === board[right]) {
                    return [a, right];
                }
            }

            // Сосед снизу
            if (row < SIZE - 1) {
                const down = index(row + 1, col);

                if (board[a] === board[down]) {
                    return [a, down];
                }
            }
        }
    }

    return null;
}

// АНИМАЦИЯ ДВИЖЕНИЯ К СОСЕДУ

async function animateMerge(source, target) {
    const sourceTile = document.getElementById(`tile-${source}`);
    const targetTile = document.getElementById(`tile-${target}`);

    if (!sourceTile || !targetTile) return;

    const from = sourceTile.getBoundingClientRect();
    const to = targetTile.getBoundingClientRect();

    const dx = to.left - from.left;
    const dy = to.top - from.top;

    const animation = sourceTile.animate([
        { transform: "translate(0px, 0px)" },
        { transform: `translate(${dx}px, ${dy}px)` }
    ], {
        duration: 200,
        easing: "ease-in-out",
        fill: "forwards"
    });

    await animation.finished.catch(() => {});

    board[target] *= 2;
    board[source] = 0;

    score += board[target];

    render();
}

// ЦЕПОЧНЫЕ ОБЪЕДИНЕНИЯ

async function mergeChains() {
    let count = 0;
    let safety = 0;

    while (safety < 100) {
        safety++;

        const pair = findAdjacentPair();

        if (!pair) break;

        messageElement.textContent = "Объединение...";

        await animateMerge(pair[0], pair[1]);

        count++;
    }

    return count;
}

// ПРОВЕРКА КОНЦА ИГРЫ

function canMove() {
    if (board.includes(0)) return true;

    for (let row = 0; row < SIZE; row++) {
        for (let col = 0; col < SIZE; col++) {
            const a = index(row, col);

            if (
                col < SIZE - 1 &&
                board[a] === board[index(row, col + 1)]
            ) return true;

            if (
                row < SIZE - 1 &&
                board[a] === board[index(row + 1, col)]
            ) return true;
        }
    }

    return false;
}

// ОСНОВНОЙ ХОД

async function makeMove(direction) {
    if (locked || gameOver) return;

    locked = true;

    const changed = moveBoard(direction);

    if (!changed) {
        locked = false;
        return;
    }

    render();

    await sleep(80);

    // Проверяем только реальные соседние клетки
    const chains = await mergeChains();

    addTile();

    if (score > best) {
        best = score;

        try {
            localStorage.setItem("2048-best", String(best));
        } catch (e) {}
    }

    render();

    if (board.includes(2048)) {
        messageElement.textContent = "Ты собрал 2048!";
    } else if (chains > 0) {
        messageElement.textContent =
            `Цепочка объединений: ${chains}`;
    } else {
        messageElement.textContent = "Отличный ход!";
    }

    if (!canMove()) {
        gameOver = true;
        messageElement.textContent = "Игра окончена!";
    }

    locked = false;
}

// СВАЙПЫ НА ТЕЛЕФОНЕ

let startX = 0;
let startY = 0;

boardElement.addEventListener("pointerdown", event => {
    if (locked || gameOver) return;

    startX = event.clientX;
    startY = event.clientY;
});

boardElement.addEventListener("pointerup", event => {
    if (locked || gameOver) return;

    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;

    if (Math.abs(dx) > Math.abs(dy)) {
        makeMove(dx > 0 ? "right" : "left");
    } else {
        makeMove(dy > 0 ? "down" : "up");
    }
});

// КЛАВИАТУРА

document.addEventListener("keydown", event => {
    const keys = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down"
    };

    if (keys[event.key]) {
        event.preventDefault();
        makeMove(keys[event.key]);
    }
});

// КНОПКИ

document.getElementById("restart")
    .addEventListener("click", newGame);

document.getElementById("newGame")
    .addEventListener("click", newGame);

newGame();
