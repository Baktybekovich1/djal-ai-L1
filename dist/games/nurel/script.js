
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const levelText = document.getElementById("level");
const scoreText = document.getElementById("score");

let score = 0;
let level = 1;
let paused = false;
let won = false;
let scareTimer;

const keys = {
  left: false,
  right: false
};

const mario = {
  x: 50,
  y: 300,
  w: 32,
  h: 48,
  vx: 0,
  vy: 0,
  ground: false,
  facing: 1
};

let platforms = [];
let pipes = [];
let skulls = [];
let enemies = [];

const layouts = [
  [ [150,300,110], [340,245,110], [550,300,100] ],
  [ [120,300,100], [280,250,100], [450,200,110], [620,280,90] ],
  [ [170,260,120], [390,310,100], [570,230,110] ],
  [ [100,300,110], [290,220,120], [510,280,120] ],
  [ [150,250,100], [320,300,100], [490,220,100], [650,280,80] ],
  [ [100,270,100], [270,210,100], [440,270,100], [610,210,100] ],
  [ [160,300,100], [330,240,100], [500,180,100], [650,280,80] ],
  [ [100,250,100], [270,300,100], [440,220,100], [610,260,100] ],
  [ [130,300,100], [290,220,100], [450,170,100], [620,260,100] ],
  [ [100,280,100], [260,220,100], [420,280,100], [580,200,100] ]
];

function createLevel() {
  mario.x = 50;
  mario.y = 290;
  mario.vx = 0;
  mario.vy = 0;

  platforms = [
    {x:0, y:410, w:800, h:40}
  ];

  layouts[level-1].forEach(p => {
    platforms.push({
      x:p[0], y:p[1], w:p[2], h:16
    });
  });

  pipes = [
    {x:300, y:350, w:55, h:60},
    {x:600, y:340, w:55, h:70}
  ];

  skulls = [];

  for(let i=0; i<6; i++) {
    skulls.push({
      x:130+i*105,
      y:level%2===0 ? 240 : 320,
      got:false
    });
  }

  enemies = [
    {x:400, y:378, v:2, alive:true},
    {x:650, y:378, v:-2, alive:true}
  ];

  levelText.textContent = level;
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0,0,0,450);
  gradient.addColorStop(0,"#ff3333");
  gradient.addColorStop(1,"#700000");

  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,800,450);

  // Красные облака
  ctx.fillStyle = "#9e0000";

  for(let i=0;i<6;i++) {
    ctx.beginPath();
    ctx.arc(i*160+60,75,35,0,Math.PI*2);
    ctx.fill();
  }

  // Тёмные горы
  ctx.fillStyle = "#400000";

  for(let i=0;i<5;i++) {
    ctx.beginPath();
    ctx.moveTo(i*200,410);
    ctx.lineTo(i*200+100,270);
    ctx.lineTo(i*200+200,410);
    ctx.fill();
  }
}

function drawPlatforms() {
  platforms.forEach(p => {
    ctx.fillStyle = "#382020";
    ctx.fillRect(p.x,p.y,p.w,p.h);

    ctx.fillStyle = "#f33";
    ctx.fillRect(p.x,p.y,p.w,6);

    ctx.strokeStyle = "#150000";
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x,p.y,p.w,p.h);
  });

  // Трубы
  pipes.forEach(p => {
    ctx.fillStyle = "#008b24";
    ctx.fillRect(p.x,p.y+12,p.w,p.h-12);

    ctx.fillStyle = "#16d34c";
    ctx.fillRect(p.x-7,p.y,p.w+14,17);

    ctx.strokeStyle = "#004b10";
    ctx.lineWidth = 3;
    ctx.strokeRect(p.x,p.y+12,p.w,p.h-12);
  });
}

function drawMario() {
  ctx.save();

  ctx.translate(mario.x+16,0);
  ctx.scale(mario.facing,1);
  ctx.translate(-16,0);

  // Ноги
  ctx.fillStyle = "#252080";
  ctx.fillRect(3,mario.y+35,12,11);
  ctx.fillRect(18,mario.y+35,12,11);

  // Ботинки
  ctx.fillStyle = "#542000";
  ctx.fillRect(0,mario.y+43,16,5);
  ctx.fillRect(17,mario.y+43,16,5);

  // Тело
  ctx.fillStyle = "#1749dc";
  ctx.fillRect(5,mario.y+24,25,16);

  // Руки
  ctx.fillStyle = "#ffbd86";
  ctx.fillRect(0,mario.y+24,7,12);
  ctx.fillRect(29,mario.y+24,7,12);

  // Лицо
  ctx.fillStyle = "#ffc28a";
  ctx.fillRect(7,mario.y+9,23,19);

  // Усы
  ctx.fillStyle = "#52210d";
  ctx.fillRect(13,mario.y+23,16,4);

  // Глаза
  ctx.fillStyle = "black";
  ctx.fillRect(23,mario.y+15,3,4);

  // Красная шапка
  ctx.fillStyle = "#f00000";
  ctx.fillRect(4,mario.y+4,29,9);
  ctx.fillRect(9,mario.y,19,7);

  // Буква M
  ctx.fillStyle = "white";
  ctx.font = "bold 9px Arial";
  ctx.fillText("M",17,mario.y+10);

  ctx.restore();
}

function drawObjects() {
  skulls.forEach(s => {
    if(!s.got) {
      ctx.font = "27px Arial";
      ctx.fillText("💀",s.x,s.y);
    }
  });

  enemies.forEach(e => {
    if(e.alive) {
      ctx.font = "32px Arial";
      ctx.fillText("🐢",e.x,e.y);
    }
  });

  // Финишный флаг
  ctx.fillStyle = "#fff";
  ctx.fillRect(765,280,5,130);

  ctx.fillStyle = "#ffeb00";
  ctx.beginPath();
  ctx.moveTo(770,280);
  ctx.lineTo(800,295);
  ctx.lineTo(770,310);
  ctx.fill();

  ctx.fillStyle = "white";
  ctx.font = "16px Arial";
  ctx.fillText("ФИНИШ",710,260);
}

function draw() {
  drawBackground();
  drawPlatforms();
  drawObjects();
  drawMario();
}

function update() {
  if(!paused && !won) {
    mario.vx = 0;

    if(keys.left) {
      mario.vx = -4;
      mario.facing = -1;
    }

    if(keys.right) {
      mario.vx = 4;
      mario.facing = 1;
    }

    mario.x += mario.vx;
    mario.x = Math.max(0,Math.min(768,mario.x));

    // Прыжок и гравитация
    const oldBottom = mario.y + mario.h;

    mario.vy += 0.55;
    mario.y += mario.vy;
    mario.ground = false;

    // Столкновение с платформами
    platforms.forEach(p => {
      const newBottom = mario.y + mario.h;

      if(
        mario.x+mario.w > p.x &&
        mario.x < p.x+p.w &&
        oldBottom <= p.y &&
        newBottom >= p.y &&
        mario.vy >= 0
      ) {
        mario.y = p.y-mario.h;
        mario.vy = 0;
        mario.ground = true;
      }
    });

    // Черепа
    skulls.forEach(s => {
      if(
        !s.got &&
        Math.abs(mario.x+16-s.x)<25 &&
        Math.abs(mario.y+24-s.y)<28
      ) {
        s.got = true;
        score++;
        scoreText.textContent = score;
      }
    });

    // Враги
    enemies.forEach(e => {
      if(!e.alive) return;

      e.x += e.v;

      if(e.x < 250 || e.x > 750) {
        e.v *= -1;
      }

      const hit =
        mario.x+30 > e.x &&
        mario.x < e.x+30 &&
        mario.y+48 > e.y-25 &&
        mario.y < e.y+5;

      if(hit) {
        if(mario.vy > 0 && mario.y+48 < e.y+5) {
          e.alive = false;
          mario.vy = -8;
        } else {
          mario.x = 50;
          mario.y = 290;
          mario.vy = 0;
        }
      }
    });

    // Переход на следующий уровень
    if(mario.x >= 750) {
      if(level < 10) {
        level++;
        createLevel();
      } else {
        winGame();
      }
    }
  }

  draw();
  requestAnimationFrame(update);
}

// Прыжок
function jump() {
  if(!paused && mario.ground) {
    mario.vy = -12;
    mario.ground = false;
  }
}

// Клавиатура
document.addEventListener("keydown",e => {
  if(["ArrowLeft","ArrowRight","ArrowUp"," "].includes(e.key)) {
    e.preventDefault();
  }

  if(e.key==="ArrowLeft" || e.key==="a") keys.left=true;
  if(e.key==="ArrowRight" || e.key==="d") keys.right=true;

  if(e.key===" " || e.key==="ArrowUp" || e.key==="w") jump();
});

document.addEventListener("keyup",e => {
  if(e.key==="ArrowLeft" || e.key==="a") keys.left=false;
  if(e.key==="ArrowRight" || e.key==="d") keys.right=false;
});

// Кнопки управления
function holdButton(id,direction) {
  const button=document.getElementById(id);

  button.addEventListener("pointerdown",e => {
    e.preventDefault();
    keys[direction]=true;
  });

  ["pointerup","pointerleave","pointercancel"].forEach(event => {
    button.addEventListener(event,() => {
      keys[direction]=false;
    });
  });
}

holdButton("left","left");
holdButton("right","right");

document.getElementById("jump").onclick=jump;

// Скример
function showScare() {
  if(paused || won) return;

  paused=true;
  document.getElementById("scare").style.display="flex";

  try {
    const audio=new AudioContext();
    const osc=audio.createOscillator();
    const gain=audio.createGain();

    osc.type="sawtooth";
    osc.frequency.setValueAtTime(200,audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(45,audio.currentTime+1);

    gain.gain.setValueAtTime(0.2,audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001,audio.currentTime+1);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime+1);
  } catch(e) {}
}

function scheduleScare() {
  clearTimeout(scareTimer);

  scareTimer=setTimeout(
    showScare,
    40000+Math.random()*10000
  );
}

function continueGame() {
  document.getElementById("scare").style.display="none";
  paused=false;
  scheduleScare();
}

document.getElementById("continue").onclick=continueGame;

// Победа
function winGame() {
  won=true;
  paused=true;
  clearTimeout(scareTimer);
  document.getElementById("victory").style.display="flex";
}

// Начать заново
function resetGame() {
  score=0;
  level=1;
  paused=false;
  won=false;

  scoreText.textContent=0;
  levelText.textContent=1;

  document.getElementById("scare").style.display="none";
  document.getElementById("victory").style.display="none";

  createLevel();
  scheduleScare();
}

document.getElementById("reset").onclick=resetGame;
document.getElementById("again").onclick=resetGame;

createLevel();
scheduleScare();
requestAnimationFrame(update);


let scareSpaceCount = 0;

function continueGame() {
  document.getElementById("scare").style.display = "none";
  paused = false;
  scareSpaceCount = 0;
  scheduleScare();
}

// Два нажатия пробела для закрытия скримера
document.addEventListener("keydown", function(e) {
  if (e.code === "Space" &&
      document.getElementById("scare").style.display === "flex") {

    e.preventDefault();

    scareSpaceCount++;

    if (scareSpaceCount >= 2) {
      continueGame();
    }
  }
});
