
import * as THREE from "three";

// ==============================
// НАСТРОЙКИ ИГРЫ
// ==============================

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020704);
scene.fog = new THREE.FogExp2(0x020704, 0.025);

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  150
);

camera.rotation.order = "YXZ";
camera.position.set(0, 1.7, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.style.position = "fixed";
renderer.domElement.style.inset = "0";
renderer.domElement.style.zIndex = "0";
document.body.appendChild(renderer.domElement);

// ==============================
// ЭЛЕМЕНТЫ ИНТЕРФЕЙСА
// ==============================

const screen = document.getElementById("screen");
const endScreen = document.getElementById("endScreen");
const startButton = document.getElementById("start");
const restartButton = document.getElementById("restart");
const menuText = document.getElementById("menuText");
const keysText = document.getElementById("keys");
const message = document.getElementById("message");
const endTitle = document.getElementById("endTitle");
const endText = document.getElementById("endText");

let playing = false;
let started = false;
let ended = false;
let collectedKeys = 0;
let flashlightOn = true;

const pressed = {};

// ==============================
// ОСВЕЩЕНИЕ
// ==============================

const ambient = new THREE.AmbientLight(0x607060, 0.25);
scene.add(ambient);

const moon = new THREE.DirectionalLight(0x9bb5cc, 0.35);
moon.position.set(-10, 20, 5);
scene.add(moon);

// Фонарик игрока
const flashlight = new THREE.SpotLight(
  0xddeeff,
  35,
  30,
  Math.PI / 7,
  0.45,
  1.5
);

flashlight.position.set(0, 0, 0);
camera.add(flashlight);

const flashlightTarget = new THREE.Object3D();
flashlightTarget.position.set(0, 0, -1);
camera.add(flashlightTarget);
flashlight.target = flashlightTarget;

scene.add(camera);

// ==============================
// ЗЕМЛЯ
// ==============================

const groundGeometry = new THREE.PlaneGeometry(120, 120);
const groundMaterial = new THREE.MeshStandardMaterial({
  color: 0x101b12,
  roughness: 1
});

const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2;
ground.position.y = 0;
ground.receiveShadow = true;
scene.add(ground);

// ==============================
// ДЕРЕВЬЯ
// ==============================

const obstacles = [];

function createTree(x, z, scale = 1) {
  const tree = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 3.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x302016 })
  );

  trunk.position.y = 1.6;
  trunk.castShadow = true;
  tree.add(trunk);

  const leavesMaterial = new THREE.MeshStandardMaterial({
    color: 0x102b19,
    roughness: 1
  });

  for (let i = 0; i < 3; i++) {
    const leaves = new THREE.Mesh(
      new THREE.ConeGeometry(1.5 - i * 0.25, 2.8, 7),
      leavesMaterial
    );

    leaves.position.y = 3 + i * 1.15;
    leaves.castShadow = true;
    tree.add(leaves);
  }

  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  scene.add(tree);

  obstacles.push({
    x,
    z,
    radius: 0.8 * scale
  });
}

// Создаём лес, оставляя проход в центре
for (let i = 0; i < 110; i++) {
  const x = (Math.random() - 0.5) * 65;
  const z = (Math.random() - 0.5) * 85 - 5;

  if (Math.abs(x) < 3.5) continue;

  createTree(x, z, 0.8 + Math.random() * 0.8);
}

// ==============================
// КАМНИ
// ==============================

const rockMaterial = new THREE.MeshStandardMaterial({
  color: 0x252b26,
  roughness: 1
});

for (let i = 0; i < 35; i++) {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.5 + Math.random() * 0.5, 0),
    rockMaterial
  );

  const x = (Math.random() - 0.5) * 55;
  const z = (Math.random() - 0.5) * 75;

  if (Math.abs(x) < 3) continue;

  rock.position.set(x, 0.3, z);
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  rock.castShadow = true;
  scene.add(rock);
}

// ==============================
// КЛЮЧИ
// ==============================

const keyObjects = [];

const keyPositions = [
  new THREE.Vector3(-5, 1.1, -5),
  new THREE.Vector3(5, 1.1, -18),
  new THREE.Vector3(-4, 1.1, -31)
];

function createKey(position) {
  const group = new THREE.Group();

  const goldMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd52a,
    emissive: 0x9b6100,
    emissiveIntensity: 1.5,
    metalness: 0.7,
    roughness: 0.25
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.07, 8, 20),
    goldMaterial
  );

  group.add(ring);

  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.55, 0.12),
    goldMaterial
  );

  handle.position.y = -0.38;
  group.add(handle);

  const tooth = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.12, 0.12),
    goldMaterial
  );

  tooth.position.set(0.12, -0.55, 0);
  group.add(tooth);

  group.position.copy(position);
  scene.add(group);

  keyObjects.push({
    object: group,
    collected: false,
    baseY: position.y
  });
}

keyPositions.forEach(createKey);

// ==============================
// ВОРОТА ВЫХОДА
// ==============================

const gate = new THREE.Group();

const gateMaterial = new THREE.MeshStandardMaterial({
  color: 0x29332b,
  metalness: 0.7,
  roughness: 0.5
});

const gateGlow = new THREE.MeshStandardMaterial({
  color: 0x153b20,
  emissive: 0x0b7d28,
  emissiveIntensity: 1.5
});

function makeGatePart(width, height, depth, x, y, z, material) {
  const part = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    material
  );

  part.position.set(x, y, z);
  part.castShadow = true;
  gate.add(part);
}

makeGatePart(0.5, 5, 0.5, -2.5, 2.5, 0, gateMaterial);
makeGatePart(0.5, 5, 0.5, 2.5, 2.5, 0, gateMaterial);
makeGatePart(5.5, 0.5, 0.5, 0, 5, 0, gateMaterial);

// Перекладины ворот
for (let i = 0; i < 7; i++) {
  makeGatePart(0.12, 4.5, 0.15, -2 + i * 0.67, 2.3, 0, gateMaterial);
}

const gateSign = new THREE.Mesh(
  new THREE.BoxGeometry(2.2, 0.7, 0.2),
  gateGlow
);

gateSign.position.set(0, 5.8, 0);
gate.add(gateSign);

gate.position.set(0, 0, -40);
scene.add(gate);

// ==============================
// МОНСТР
// ==============================

const monster = new THREE.Group();

const monsterMaterial = new THREE.MeshStandardMaterial({
  color: 0x090d0a,
  roughness: 0.9
});

const body = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.48, 1.2, 4, 8),
  monsterMaterial
);

body.position.y = 1.3;
monster.add(body);

const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.42, 12, 12),
  monsterMaterial
);

head.position.y = 2.35;
monster.add(head);

const eyeMaterial = new THREE.MeshBasicMaterial({
  color: 0xff1111
});

const eye1 = new THREE.Mesh(
  new THREE.SphereGeometry(0.075, 8, 8),
  eyeMaterial
);

eye1.position.set(-0.17, 2.4, -0.35);
monster.add(eye1);

const eye2 = eye1.clone();
eye2.position.x = 0.17;
monster.add(eye2);

monster.position.set(0, 0, -23);
scene.add(monster);

// ==============================
// СОСТОЯНИЕ ИГРОКА
// ==============================

const player = {
  x: 0,
  z: 12,
  yaw: 0,
  pitch: 0,
  speed: 4.5,
  runSpeed: 7.2,
  radius: 0.45
};

camera.position.set(player.x, 1.7, player.z);

// ==============================
// УПРАВЛЕНИЕ
// ==============================

startButton.addEventListener("click", () => {
  if (ended) return;

  started = true;
  playing = true;
  screen.classList.add("hidden");

  renderer.domElement.requestPointerLock?.();
});

restartButton.addEventListener("click", () => {
  location.reload();
});

renderer.domElement.addEventListener("click", () => {
  if (playing && document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock?.();
  }
});

document.addEventListener("mousemove", (event) => {
  if (!playing || document.pointerLockElement !== renderer.domElement) {
    return;
  }

  player.yaw -= event.movementX * 0.002;
  player.pitch -= event.movementY * 0.002;

  player.pitch = THREE.MathUtils.clamp(
    player.pitch,
    -1.35,
    1.35
  );

  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
});

document.addEventListener("keydown", (event) => {
  pressed[event.code] = true;

  if (
    event.code === "Escape" &&
    playing &&
    !ended
  ) {
    pauseGame();
  }

  if (event.code === "KeyF" && playing) {
    flashlightOn = !flashlightOn;
    flashlight.visible = flashlightOn;

    message.textContent = flashlightOn
      ? "Фонарик включён"
      : "Фонарик выключен";
  }
});

document.addEventListener("keyup", (event) => {
  pressed[event.code] = false;
});

document.addEventListener("pointerlockchange", () => {
  if (
    started &&
    playing &&
    document.pointerLockElement !== renderer.domElement
  ) {
    pauseGame();
  }
});

function pauseGame() {
  if (!playing || ended) return;

  playing = false;
  screen.classList.remove("hidden");

  menuText.innerHTML =
    "Игра на паузе.<br>Нажми кнопку, чтобы продолжить.";

  startButton.textContent = "ПРОДОЛЖИТЬ";

  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
}

// ==============================
// СТОЛКНОВЕНИЯ С ДЕРЕВЬЯМИ
// ==============================

function canMoveTo(x, z) {
  if (Math.abs(x) > 35 || z > 18 || z < -48) {
    return false;
  }

  for (const obstacle of obstacles) {
    const dx = x - obstacle.x;
    const dz = z - obstacle.z;
    const distance = Math.sqrt(dx * dx + dz * dz);

    if (distance < obstacle.radius + player.radius) {
      return false;
    }
  }

  return true;
}

// ==============================
// СБОР КЛЮЧЕЙ
// ==============================

function updateKeys(time) {
  for (const key of keyObjects) {
    if (key.collected) continue;

    key.object.rotation.y += 0.025;
    key.object.position.y =
      key.baseY + Math.sin(time * 2 + key.baseY) * 0.15;

    const distance = key.object.position.distanceTo(
      camera.position
    );

    if (distance < 1.7) {
      key.collected = true;
      scene.remove(key.object);

      collectedKeys++;
      keysText.textContent = `Ключи: ${collectedKeys} / 3`;

      message.textContent =
        collectedKeys === 3
          ? "Все ключи собраны! Иди к воротам!"
          : "Ты нашёл ключ!";
    }
  }
}

// ==============================
// ДВИЖЕНИЕ ИГРОКА
// ==============================

function updatePlayer(delta) {
  let forwardInput = 0;
  let sideInput = 0;

  if (pressed.KeyW || pressed.ArrowUp) forwardInput += 1;
  if (pressed.KeyS || pressed.ArrowDown) forwardInput -= 1;
  if (pressed.KeyD || pressed.ArrowRight) sideInput += 1;
  if (pressed.KeyA || pressed.ArrowLeft) sideInput -= 1;

  const inputLength = Math.hypot(forwardInput, sideInput);

  if (inputLength === 0) return;

  forwardInput /= inputLength;
  sideInput /= inputLength;

  const speed =
    pressed.ShiftLeft || pressed.ShiftRight
      ? player.runSpeed
      : player.speed;

  const forwardX = -Math.sin(player.yaw);
  const forwardZ = -Math.cos(player.yaw);

  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);

  const moveX =
    (forwardX * forwardInput + rightX * sideInput) *
    speed * delta;

  const moveZ =
    (forwardZ * forwardInput + rightZ * sideInput) *
    speed * delta;

  const nextX = player.x + moveX;
  const nextZ = player.z + moveZ;

  if (canMoveTo(nextX, player.z)) {
    player.x = nextX;
  }

  if (canMoveTo(player.x, nextZ)) {
    player.z = nextZ;
  }

  camera.position.set(player.x, 1.7, player.z);
}

// ==============================
// ДВИЖЕНИЕ МОНСТРА
// ==============================

function updateMonster(delta) {
  const dx = player.x - monster.position.x;
  const dz = player.z - monster.position.z;
  const distance = Math.sqrt(dx * dx + dz * dz);

  if (distance > 0.001) {
    const monsterSpeed = 1.5;

    monster.position.x +=
      (dx / distance) * monsterSpeed * delta;

    monster.position.z +=
      (dz / distance) * monsterSpeed * delta;
  }

  monster.lookAt(player.x, 1.3, player.z);

  // Монстр поймал игрока
  if (distance < 1.5) {
    finishGame(false);
  }
}

// ==============================
// ПОБЕДА И ПОРАЖЕНИЕ
// ==============================

function finishGame(won) {
  if (ended) return;

  ended = true;
  playing = false;

  if (document.pointerLockElement) {
    document.exitPointerLock();
  }

  endScreen.classList.remove("hidden");

  if (won) {
    endTitle.textContent = "ТЫ ВЫЖИЛ!";
    endText.textContent =
      "Ты собрал все ключи и выбрался из тёмного леса!";
  } else {
    endTitle.textContent = "ТЕБЯ ПОЙМАЛИ!";
    endText.textContent =
      "Монстр настиг тебя в лесу. Попробуй ещё раз!";
  }
}

// ==============================
// ИГРОВОЙ ЦИКЛ
// ==============================

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  if (playing && !ended) {
    updatePlayer(delta);
    updateKeys(time);
    updateMonster(delta);

    // Проверка выхода
    if (player.z < -37 && Math.abs(player.x) < 3) {
      if (collectedKeys >= 3) {
        finishGame(true);
      } else {
        message.textContent = "Нужно собрать все три ключа!";
      }
    }
  }

  renderer.render(scene, camera);
}

animate();

// ==============================
// ИЗМЕНЕНИЕ РАЗМЕРА ОКНА
// ==============================

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
});
