const PIECE_UNICODE = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" }
};

const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

function createInitialBoard() {
  const backRank = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));

  for (let col = 0; col < 8; col++) {
    board[0][col] = { color: "b", type: backRank[col] };
    board[1][col] = { color: "b", type: "p" };
    board[6][col] = { color: "w", type: "p" };
    board[7][col] = { color: "w", type: backRank[col] };
  }

  return board;
}

function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

class ChessGame {
  constructor() {
    this.boardEl = document.getElementById("board");
    this.statusTextEl = document.getElementById("statusText");
    this.turnDotEl = document.getElementById("turnDot");
    this.checkBannerEl = document.getElementById("checkBanner");
    this.moveHistoryEl = document.getElementById("moveHistory");
    this.capturedByWhiteEl = document.getElementById("capturedByWhite");
    this.capturedByBlackEl = document.getElementById("capturedByBlack");
    this.gameModeEl = document.getElementById("gameMode");
    this.undoBtn = document.getElementById("undoBtn");
    this.restartBtn = document.getElementById("restartBtn");
    this.promotionModal = document.getElementById("promotionModal");
    this.promotionChoicesEl = document.getElementById("promotionChoices");

    this.pendingPromotion = null;
    this.aiTimer = null;
    this.bindEvents();
    this.resetGame();
  }

  bindEvents() {
    this.restartBtn.addEventListener("click", () => this.resetGame());
    this.undoBtn.addEventListener("click", () => this.undoMove());
    this.gameModeEl.addEventListener("change", () => this.resetGame());
  }

  resetGame() {
    clearTimeout(this.aiTimer);
    this.board = createInitialBoard();
    this.turn = "w";
    this.selected = null;
    this.legalMovesForSelected = [];
    this.lastMove = null;
    this.gameOver = false;
    this.pendingPromotion = null;
    this.promotionModal.classList.add("hidden");

    // Права на рокировку и цель взятия на проходе
    this.castling = {
      w: { kingSide: true, queenSide: true },
      b: { kingSide: true, queenSide: true }
    };
    this.enPassantTarget = null; // { row, col }
    this.historyStack = [];
    this.moveList = [];
    this.captured = { w: [], b: [] }; // w — фигуры, взятые белыми (т.е. чёрные фигуры)

    this.render();
    this.maybeTriggerAI();
  }

  getAIModeColor() {
    const mode = this.gameModeEl.value;
    if (mode === "ai-black") return "b";
    if (mode === "ai-white") return "w";
    return null;
  }

  isAITurn() {
    const aiColor = this.getAIModeColor();
    return !this.gameOver && aiColor && this.turn === aiColor;
  }

  maybeTriggerAI() {
    clearTimeout(this.aiTimer);
    if (!this.isAITurn()) return;

    this.aiTimer = setTimeout(() => {
      if (!this.isAITurn()) return;
      const move = this.chooseAIMove(this.turn);
      if (move) {
        this.executeMove(move, move.promotion || "q");
      }
    }, 260);
  }

  chooseAIMove(color) {
    const allMoves = this.getAllLegalMoves(color);
    if (allMoves.length === 0) return null;

    let bestScore = -Infinity;
    let bestMoves = [];

    for (const move of allMoves) {
      const snapshot = this.createSnapshot();
      this.applyMoveRaw(move, move.promotion || "q");
      const score = this.evaluateBoard(color) + (Math.random() * 14 - 7);
      this.restoreSnapshot(snapshot);

      if (score > bestScore) {
        bestScore = score;
        bestMoves = [move];
      } else if (Math.abs(score - bestScore) < 1e-6) {
        bestMoves.push(move);
      }
    }

    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  evaluateBoard(perspectiveColor) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = this.board[r][c];
        if (!piece) continue;
        const val = PIECE_VALUES[piece.type] || 0;
        // Небольшой бонус за контроль центра
        const centerBonus = (r >= 2 && r <= 5 && c >= 2 && c <= 5) ? 12 : 0;
        if (piece.color === perspectiveColor) {
          score += val + centerBonus;
        } else {
          score -= val + centerBonus;
        }
      }
    }
    return score;
  }

  createSnapshot() {
    return {
      board: cloneBoard(this.board),
      turn: this.turn,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      castling: JSON.parse(JSON.stringify(this.castling)),
      enPassantTarget: this.enPassantTarget ? { ...this.enPassantTarget } : null,
      captured: { w: [...this.captured.w], b: [...this.captured.b] },
      moveList: [...this.moveList],
      gameOver: this.gameOver
    };
  }

  restoreSnapshot(snap) {
    this.board = cloneBoard(snap.board);
    this.turn = snap.turn;
    this.lastMove = snap.lastMove ? { ...snap.lastMove } : null;
    this.castling = JSON.parse(JSON.stringify(snap.castling));
    this.enPassantTarget = snap.enPassantTarget ? { ...snap.enPassantTarget } : null;
    this.captured = { w: [...snap.captured.w], b: [...snap.captured.b] };
    this.moveList = [...snap.moveList];
    this.gameOver = snap.gameOver;
  }

  undoMove() {
    if (this.historyStack.length === 0 || this.pendingPromotion) return;
    clearTimeout(this.aiTimer);

    const aiColor = this.getAIModeColor();
    // Если играем против ИИ и сейчас ход человека, откатываем 2 полухода (ход ИИ + свой ход)
    const steps = aiColor && this.turn !== aiColor && this.historyStack.length >= 2 ? 2 : 1;

    for (let i = 0; i < steps; i++) {
      if (this.historyStack.length > 0) {
        const prev = this.historyStack.pop();
        this.restoreSnapshot(prev);
      }
    }

    this.selected = null;
    this.legalMovesForSelected = [];
    this.render();
    this.maybeTriggerAI();
  }

  inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  findKing(color, board = this.board) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.color === color && p.type === "k") {
          return { row: r, col: c };
        }
      }
    }
    return null;
  }

  isSquareAttacked(row, col, byColor, board = this.board) {
    // Атаки пешек
    const pawnDir = byColor === "w" ? -1 : 1; // белые идут вверх (-1), атакуют (row - pawnDir)
    const pawnSourceRow = row - pawnDir;
    if (this.inBounds(pawnSourceRow, col - 1)) {
      const p = board[pawnSourceRow][col - 1];
      if (p && p.color === byColor && p.type === "p") return true;
    }
    if (this.inBounds(pawnSourceRow, col + 1)) {
      const p = board[pawnSourceRow][col + 1];
      if (p && p.color === byColor && p.type === "p") return true;
    }

    // Атаки коней
    const knightOffsets = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1]
    ];
    for (const [dr, dc] of knightOffsets) {
      const nr = row + dr;
      const nc = col + dc;
      if (this.inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === "n") return true;
      }
    }

    // Атаки короля
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (this.inBounds(nr, nc)) {
          const p = board[nr][nc];
          if (p && p.color === byColor && p.type === "k") return true;
        }
      }
    }

    // Прямые линии (ладья / ферзь)
    const straightDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of straightDirs) {
      let nr = row + dr;
      let nc = col + dc;
      while (this.inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === "r" || p.type === "q")) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    // Диагонали (слон / ферзь)
    const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of diagDirs) {
      let nr = row + dr;
      let nc = col + dc;
      while (this.inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === "b" || p.type === "q")) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    return false;
  }

  isInCheck(color, board = this.board) {
    const kingPos = this.findKing(color, board);
    if (!kingPos) return false;
    const enemy = color === "w" ? "b" : "w";
    return this.isSquareAttacked(kingPos.row, kingPos.col, enemy, board);
  }

  getPseudoLegalMovesForSquare(row, col) {
    const piece = this.board[row][col];
    if (!piece) return [];

    const moves = [];
    const { color, type } = piece;
    const enemy = color === "w" ? "b" : "w";

    if (type === "p") {
      const dir = color === "w" ? -1 : 1;
      const startRow = color === "w" ? 6 : 1;
      const promoRow = color === "w" ? 0 : 7;

      // Шаг вперёд
      const oneStep = row + dir;
      if (this.inBounds(oneStep, col) && !this.board[oneStep][col]) {
        moves.push({
          from: { row, col },
          to: { row: oneStep, col },
          promotion: oneStep === promoRow
        });

        // Двойной шаг с начальной позиции
        const twoStep = row + dir * 2;
        if (row === startRow && this.inBounds(twoStep, col) && !this.board[twoStep][col]) {
          moves.push({
            from: { row, col },
            to: { row: twoStep, col },
            doublePawnPush: true
          });
        }
      }

      // Взятия по диагонали
      for (const dc of [-1, 1]) {
        const nc = col + dc;
        if (!this.inBounds(oneStep, nc)) continue;

        const target = this.board[oneStep][nc];
        if (target && target.color === enemy) {
          moves.push({
            from: { row, col },
            to: { row: oneStep, col: nc },
            capture: { row: oneStep, col: nc },
            promotion: oneStep === promoRow
          });
        } else if (
          this.enPassantTarget &&
          this.enPassantTarget.row === oneStep &&
          this.enPassantTarget.col === nc
        ) {
          moves.push({
            from: { row, col },
            to: { row: oneStep, col: nc },
            capture: { row, col: nc },
            enPassant: true
          });
        }
      }
    } else if (type === "n") {
      const jumps = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1]
      ];
      for (const [dr, dc] of jumps) {
        const nr = row + dr;
        const nc = col + dc;
        if (!this.inBounds(nr, nc)) continue;
        const target = this.board[nr][nc];
        if (!target || target.color === enemy) {
          moves.push({
            from: { row, col },
            to: { row: nr, col: nc },
            capture: target ? { row: nr, col: nc } : null
          });
        }
      }
    } else if (type === "k") {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = row + dr;
          const nc = col + dc;
          if (!this.inBounds(nr, nc)) continue;
          const target = this.board[nr][nc];
          if (!target || target.color === enemy) {
            moves.push({
              from: { row, col },
              to: { row: nr, col: nc },
              capture: target ? { row: nr, col: nc } : null
            });
          }
        }
      }

      // Рокировка
      const homeRow = color === "w" ? 7 : 0;
      if (row === homeRow && col === 4 && !this.isInCheck(color)) {
        // Короткая рокировка (g-файл / col 6)
        if (
          this.castling[color].kingSide &&
          !this.board[homeRow][5] &&
          !this.board[homeRow][6] &&
          this.board[homeRow][7]?.type === "r" &&
          this.board[homeRow][7]?.color === color &&
          !this.isSquareAttacked(homeRow, 5, enemy) &&
          !this.isSquareAttacked(homeRow, 6, enemy)
        ) {
          moves.push({
            from: { row, col },
            to: { row: homeRow, col: 6 },
            castle: "kingSide"
          });
        }

        // Длинная рокировка (c-файл / col 2)
        if (
          this.castling[color].queenSide &&
          !this.board[homeRow][1] &&
          !this.board[homeRow][2] &&
          !this.board[homeRow][3] &&
          this.board[homeRow][0]?.type === "r" &&
          this.board[homeRow][0]?.color === color &&
          !this.isSquareAttacked(homeRow, 2, enemy) &&
          !this.isSquareAttacked(homeRow, 3, enemy)
        ) {
          moves.push({
            from: { row, col },
            to: { row: homeRow, col: 2 },
            castle: "queenSide"
          });
        }
      }
    } else {
      // Ладья, слон, ферзь
      const dirs = [];
      if (type === "r" || type === "q") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      if (type === "b" || type === "q") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);

      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        while (this.inBounds(nr, nc)) {
          const target = this.board[nr][nc];
          if (!target) {
            moves.push({ from: { row, col }, to: { row: nr, col: nc } });
          } else {
            if (target.color === enemy) {
              moves.push({
                from: { row, col },
                to: { row: nr, col: nc },
                capture: { row: nr, col: nc }
              });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    }

    return moves;
  }

  getLegalMovesForSquare(row, col) {
    const piece = this.board[row][col];
    if (!piece) return [];

    const pseudoMoves = this.getPseudoLegalMovesForSquare(row, col);
    const legal = [];

    for (const move of pseudoMoves) {
      const testBoard = cloneBoard(this.board);
      const movingPiece = testBoard[move.from.row][move.from.col];
      testBoard[move.from.row][move.from.col] = null;

      if (move.capture) {
        testBoard[move.capture.row][move.capture.col] = null;
      }

      testBoard[move.to.row][move.to.col] = movingPiece;

      if (move.castle) {
        const homeRow = move.from.row;
        if (move.castle === "kingSide") {
          testBoard[homeRow][5] = testBoard[homeRow][7];
          testBoard[homeRow][7] = null;
        } else {
          testBoard[homeRow][3] = testBoard[homeRow][0];
          testBoard[homeRow][0] = null;
        }
      }

      if (!this.isInCheck(piece.color, testBoard)) {
        legal.push(move);
      }
    }

    return legal;
  }

  getAllLegalMoves(color) {
    const all = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (p && p.color === color) {
          const moves = this.getLegalMovesForSquare(r, c);
          for (const m of moves) {
            if (m.promotion) {
              for (const promoType of ["q", "r", "b", "n"]) {
                all.push({ ...m, promotionPiece: promoType });
              }
            } else {
              all.push(m);
            }
          }
        }
      }
    }
    return all;
  }

  formatCoords(row, col) {
    return `${FILES[col]}${8 - row}`;
  }

  applyMoveRaw(move, promotionPiece = "q") {
    const movingPiece = this.board[move.from.row][move.from.col];
    const enemy = movingPiece.color === "w" ? "b" : "w";

    let capturedPiece = null;
    if (move.capture) {
      capturedPiece = this.board[move.capture.row][move.capture.col];
      this.board[move.capture.row][move.capture.col] = null;
      if (capturedPiece) {
        this.captured[movingPiece.color].push(capturedPiece);
      }
    }

    this.board[move.from.row][move.from.col] = null;
    this.board[move.to.row][move.to.col] = movingPiece;

    if (move.castle) {
      const homeRow = move.from.row;
      if (move.castle === "kingSide") {
        this.board[homeRow][5] = this.board[homeRow][7];
        this.board[homeRow][7] = null;
      } else {
        this.board[homeRow][3] = this.board[homeRow][0];
        this.board[homeRow][0] = null;
      }
    }

    if (move.promotion) {
      movingPiece.type = promotionPiece;
    }

    // Обновление прав на рокировку
    if (movingPiece.type === "k") {
      this.castling[movingPiece.color].kingSide = false;
      this.castling[movingPiece.color].queenSide = false;
    }
    if (movingPiece.type === "r") {
      const homeRow = movingPiece.color === "w" ? 7 : 0;
      if (move.from.row === homeRow && move.from.col === 0) {
        this.castling[movingPiece.color].queenSide = false;
      }
      if (move.from.row === homeRow && move.from.col === 7) {
        this.castling[movingPiece.color].kingSide = false;
      }
    }
    if (capturedPiece && capturedPiece.type === "r") {
      const enemyHome = enemy === "w" ? 7 : 0;
      if (move.capture.row === enemyHome && move.capture.col === 0) {
        this.castling[enemy].queenSide = false;
      }
      if (move.capture.row === enemyHome && move.capture.col === 7) {
        this.castling[enemy].kingSide = false;
      }
    }

    // Взятие на проходе
    if (move.doublePawnPush) {
      this.enPassantTarget = {
        row: (move.from.row + move.to.row) / 2,
        col: move.from.col
      };
    } else {
      this.enPassantTarget = null;
    }

    this.lastMove = { from: move.from, to: move.to };

    const notation = move.castle
      ? move.castle === "kingSide" ? "O-O" : "O-O-O"
      : `${PIECE_UNICODE[movingPiece.color][movingPiece.type]}${this.formatCoords(move.from.row, move.from.col)}${move.capture ? "x" : "→"}${this.formatCoords(move.to.row, move.to.col)}${move.promotion ? `=${PIECE_UNICODE[movingPiece.color][promotionPiece]}` : ""}`;

    this.moveList.push({
      color: movingPiece.color,
      text: notation
    });

    this.turn = enemy;

    const nextMoves = this.getAllLegalMoves(this.turn);
    if (nextMoves.length === 0) {
      this.gameOver = true;
    }
  }

  executeMove(move, promotionPiece = "q") {
    this.historyStack.push(this.createSnapshot());
    this.applyMoveRaw(move, promotionPiece);
    this.selected = null;
    this.legalMovesForSelected = [];
    this.render();
    this.maybeTriggerAI();
  }

  openPromotionModal(move) {
    this.pendingPromotion = move;
    const color = this.board[move.from.row][move.from.col].color;
    this.promotionChoicesEl.innerHTML = "";

    for (const type of ["q", "r", "b", "n"]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "promotion-btn";
      btn.textContent = PIECE_UNICODE[color][type];
      btn.addEventListener("click", () => {
        const targetMove = this.pendingPromotion;
        this.pendingPromotion = null;
        this.promotionModal.classList.add("hidden");
        if (targetMove) {
          this.executeMove(targetMove, type);
        }
      });
      this.promotionChoicesEl.appendChild(btn);
    }

    this.promotionModal.classList.remove("hidden");
  }

  handleSquareClick(row, col) {
    if (this.gameOver || this.pendingPromotion || this.isAITurn()) return;

    const clickedPiece = this.board[row][col];

    // Проверяем, является ли клик допустимым ходом для выбранной фигуры
    if (this.selected) {
      const matchingMoves = this.legalMovesForSelected.filter(
        (m) => m.to.row === row && m.to.col === col
      );

      if (matchingMoves.length > 0) {
        const chosenMove = matchingMoves[0];
        if (chosenMove.promotion) {
          this.openPromotionModal(chosenMove);
        } else {
          this.executeMove(chosenMove);
        }
        return;
      }
    }

    // Выбор своей фигуры
    if (clickedPiece && clickedPiece.color === this.turn) {
      this.selected = { row, col };
      this.legalMovesForSelected = this.getLegalMovesForSquare(row, col);
    } else {
      this.selected = null;
      this.legalMovesForSelected = [];
    }

    this.render();
  }

  render() {
    const flipBoard = this.getAIModeColor() === "w";
    const inCheck = this.isInCheck(this.turn);
    const kingPos = inCheck ? this.findKing(this.turn) : null;

    this.boardEl.innerHTML = "";

    for (let visualRow = 0; visualRow < 8; visualRow++) {
      for (let visualCol = 0; visualCol < 8; visualCol++) {
        const row = flipBoard ? 7 - visualRow : visualRow;
        const col = flipBoard ? 7 - visualCol : visualCol;

        const squareEl = document.createElement("div");
        const isLight = (row + col) % 2 === 0;
        squareEl.className = `square ${isLight ? "light" : "dark"}`;
        squareEl.setAttribute("role", "gridcell");

        if (
          this.lastMove &&
          ((this.lastMove.from.row === row && this.lastMove.from.col === col) ||
            (this.lastMove.to.row === row && this.lastMove.to.col === col))
        ) {
          squareEl.classList.add("last-move");
        }

        if (this.selected && this.selected.row === row && this.selected.col === col) {
          squareEl.classList.add("selected");
        }

        if (kingPos && kingPos.row === row && kingPos.col === col) {
          squareEl.classList.add("in-check");
        }

        const moveForSquare = this.legalMovesForSelected.find(
          (m) => m.to.row === row && m.to.col === col
        );
        if (moveForSquare) {
          const isCapture = Boolean(moveForSquare.capture || this.board[row][col]);
          squareEl.classList.add(isCapture ? "valid-capture" : "valid-move");
        }

        // Координаты по краям доски
        if (visualCol === 0) {
          const rankEl = document.createElement("span");
          rankEl.className = "coord-rank";
          rankEl.textContent = String(8 - row);
          squareEl.appendChild(rankEl);
        }
        if (visualRow === 7) {
          const fileEl = document.createElement("span");
          fileEl.className = "coord-file";
          fileEl.textContent = FILES[col];
          squareEl.appendChild(fileEl);
        }

        const piece = this.board[row][col];
        if (piece) {
          const pieceEl = document.createElement("span");
          pieceEl.className = `piece ${piece.color === "w" ? "white" : "black"}`;
          pieceEl.textContent = PIECE_UNICODE[piece.color][piece.type];
          squareEl.appendChild(pieceEl);
        }

        squareEl.addEventListener("click", () => this.handleSquareClick(row, col));
        this.boardEl.appendChild(squareEl);
      }
    }

    // Статус и ход
    this.turnDotEl.className = `dot ${this.turn === "w" ? "white-dot" : "black-dot"}`;
    const turnLabel = this.turn === "w" ? "белых" : "чёрных";

    if (this.gameOver) {
      const winner = this.turn === "w" ? "Чёрные" : "Белые";
      this.statusTextEl.textContent = inCheck
        ? `Мат! Победили ${winner.toLowerCase()}`
        : "Пат — ничья";
      this.checkBannerEl.classList.add("hidden");
    } else {
      this.statusTextEl.textContent = this.isAITurn()
        ? `ИИ думает (${turnLabel})...`
        : `Ход ${turnLabel}`;
      this.checkBannerEl.classList.toggle("hidden", !inCheck);
    }

    // Взятые фигуры
    this.capturedByWhiteEl.textContent = this.captured.w
      .map((p) => PIECE_UNICODE.b[p.type])
      .join(" ");
    this.capturedByBlackEl.textContent = this.captured.b
      .map((p) => PIECE_UNICODE.w[p.type])
      .join(" ");

    // История ходов парами (1. e2→e4 e7→e5)
    this.moveHistoryEl.innerHTML = "";
    for (let i = 0; i < this.moveList.length; i += 2) {
      const li = document.createElement("li");
      const whiteMove = this.moveList[i]?.text || "";
      const blackMove = this.moveList[i + 1]?.text || "";
      li.textContent = `${whiteMove}  ${blackMove}`.trim();
      this.moveHistoryEl.appendChild(li);
    }
    this.moveHistoryEl.scrollTop = this.moveHistoryEl.scrollHeight;

    this.undoBtn.disabled = this.historyStack.length === 0 || Boolean(this.pendingPromotion);
  }
}

new ChessGame();