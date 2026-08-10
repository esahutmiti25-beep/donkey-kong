import Phaser from "phaser";

// =====================================================
// VARIABLES GLOBALES (Persisten entre niveles)
// =====================================================

let currentLevel = 1;

// Variables de estado por partida
let player;
let cursors;

let lives = 3;
let livesText;
let levelText;
let winText;

let isInvulnerable = false;
let hasHammer = false;
let isWinning = false;

let hammer;
let boss;
let barrels = [];

// Configuración
const WIDTH = 800;
const HEIGHT = 600;

const PLAYER_SPEED = 3.5;
const JUMP_FORCE = -8.5;

// Grupos de colisión
const CATEGORY_PLAYER = 0x0001;
const CATEGORY_PLATFORM = 0x0002;
const CATEGORY_BARREL = 0x0004;
const CATEGORY_ITEM = 0x0008;

// =====================================================
// PLATAFORMAS
// =====================================================

const platforms = [
  // Nivel 1 - Abajo
  { x: 400, y: 540, width: 730, height: 12, angle: -2.5, isSmall: false },

  // Nivel 2 (Hueco a la derecha)
  { x: 320, y: 440, width: 570, height: 12, angle: 2.5, isSmall: false },
  { x: 745, y: 440, width: 80, height: 12, angle: 2.5, isSmall: true },

  // Nivel 3 (Hueco a la izquierda)
  { x: 55, y: 340, width: 80, height: 12, angle: -2.5, isSmall: true },
  { x: 480, y: 340, width: 570, height: 12, angle: -2.5, isSmall: false },

  // Nivel 4 (Hueco a la derecha)
  { x: 320, y: 240, width: 570, height: 12, angle: 2.5, isSmall: false },
  { x: 745, y: 240, width: 80, height: 12, angle: 2.5, isSmall: true }, // Martillo aquí

  // Nivel 5 (Hueco a la izquierda)
  { x: 55, y: 140, width: 80, height: 12, angle: -2.5, isSmall: true },
  { x: 480, y: 140, width: 570, height: 12, angle: -2.5, isSmall: false },

  // Nivel 6 - Arriba
  { x: 320, y: 55, width: 570, height: 12, angle: 2.5, isSmall: false },
  { x: 745, y: 55, width: 80, height: 12, angle: 2.5, isSmall: true }
];

// =====================================================
// CONFIG PHASER
// =====================================================

const config = {
  type: Phaser.AUTO,
  width: WIDTH,
  height: HEIGHT,
  parent: "game",
  backgroundColor: "#181818",

  physics: {
    default: "matter",
    matter: {
      gravity: { y: 0.8 },
      debug: false
    }
  },

  scene: {
    create,
    update
  }
};

new Phaser.Game(config);

// =====================================================
// CREATE
// =====================================================

function create() {
  // Reiniciar estado por nivel
  lives = 3;
  isInvulnerable = false;
  hasHammer = false;
  isWinning = false;
  barrels = [];

  // Suelo base
  const ground = this.add.rectangle(WIDTH / 2, 595, WIDTH, 10, 0x333333);
  this.matter.add.gameObject(ground, {
    isStatic: true,
    label: "ground",
    collisionFilter: { category: CATEGORY_PLATFORM }
  });

  // Crear plataformas
  platforms.forEach((platform, index) => {
    const platformObject = this.add.rectangle(
      platform.x,
      platform.y,
      platform.width,
      platform.height,
      0xff4f5e
    );

    const maskCategory = platform.isSmall 
      ? CATEGORY_PLAYER 
      : (CATEGORY_PLAYER | CATEGORY_BARREL);

    this.matter.add.gameObject(platformObject, {
      isStatic: true,
      label: `platform-${index}`,
      friction: 0,
      restitution: 0,
      collisionFilter: { 
        category: CATEGORY_PLATFORM,
        mask: maskCategory
      }
    });

    platformObject.setAngle(platform.angle);
  });

  // =================================================
  // JEFE FINAL (Círculo Rojo)
  // =================================================
  boss = this.add.circle(70, 30, 22, 0xff0000);
  this.matter.add.gameObject(boss, { 
    isStatic: true,
    isSensor: true,
    label: "boss"
  });

  // =================================================
  // MARTILLO
  // =================================================
  hammer = this.add.rectangle(745, 215, 12, 20, 0xffd700);
  this.matter.add.gameObject(hammer, {
    isStatic: true,
    isSensor: true,
    label: "hammer",
    collisionFilter: { category: CATEGORY_ITEM }
  });

  // =================================================
  // JUGADOR
  // =================================================
  player = this.add.rectangle(80, 500, 24, 32, 0x00e5ff);

  this.matter.add.gameObject(player, {
    shape: "rectangle",
    friction: 0.005,
    frictionAir: 0.03,
    restitution: 0,
    label: "player",
    collisionFilter: { category: CATEGORY_PLAYER }
  });

  player.setFixedRotation();
  player.setCollidesWith([CATEGORY_PLATFORM, CATEGORY_BARREL, CATEGORY_ITEM]);

  // =================================================
  // INTERFAZ Y TEXTOS
  // =================================================
  cursors = this.input.keyboard.createCursorKeys();

  livesText = this.add.text(120, 20, "Vidas: 3", {
    fontSize: "20px",
    fill: "#ffffff",
    fontStyle: "bold"
  });

  levelText = this.add.text(250, 20, `Nivel: ${currentLevel}`, {
    fontSize: "20px",
    fill: "#ffea00",
    fontStyle: "bold"
  });

  winText = this.add.text(WIDTH / 2, HEIGHT / 2, "", {
    fontSize: "48px",
    fill: "#00ff00",
    fontStyle: "bold"
  }).setOrigin(0.5);

  // =================================================
  // COLISIONES / EVENTOS
  // =================================================
  this.matter.world.on("collisionstart", (event) => {
    if (isWinning) return;

    event.pairs.forEach((pair) => {
      const bodyA = pair.bodyA;
      const bodyB = pair.bodyB;

      const isPlayerA = bodyA.gameObject && bodyA.gameObject === player;
      const isPlayerB = bodyB.gameObject && bodyB.gameObject === player;

      if (isPlayerA || isPlayerB) {
        const otherBody = isPlayerA ? bodyB : bodyA;
        const otherObj = otherBody.gameObject;

        if (!otherObj) return;

        // 1. Tocar el Martillo
        if (otherObj === hammer) {
          hasHammer = true;
          hammer.destroy();
          player.setFillStyle(0xffd700);
        }

        // 2. Tocar al Jefe
        if (otherObj === boss) {
          if (hasHammer) {
            triggerWin(this);
          }
        }

        // 3. Colisión con Barriles
        if (otherObj.getData && otherObj.getData("isBarrel")) {
          hitPlayer(this, otherObj);
        }
      }
    });
  });

  // =================================================
  // LANZADOR DE BARRILES (Dificultad progresiva)
  // =================================================
  // El tiempo entre barriles disminuye con cada nivel (Mínimo 800ms)
  const spawnDelay = Math.max(800, 3000 - (currentLevel - 1) * 350);

  this.time.addEvent({
    delay: spawnDelay,
    callback: () => spawnBarrel(this),
    loop: true
  });
}

// =====================================================
// UPDATE
// =====================================================

function update() {
  if (isWinning || !player || !player.body) return;

  // Movimiento del jugador
  if (cursors.left.isDown) {
    player.setVelocityX(-PLAYER_SPEED);
  } else if (cursors.right.isDown) {
    player.setVelocityX(PLAYER_SPEED);
  } else {
    player.setVelocityX(0);
  }

  // Salto
  if (Phaser.Input.Keyboard.JustDown(cursors.up) && isOnPlatform()) {
    player.setVelocityY(JUMP_FORCE);
  }

  // =================================================
  // VELOCIDAD DE BARRILES (Aumenta según el Nivel)
  // =================================================
  const barrelSpeed = 3.2 + (currentLevel - 1) * 0.8;

  for (let i = barrels.length - 1; i >= 0; i--) {
    const barrel = barrels[i];
    if (!barrel || !barrel.body) continue;

    const y = barrel.y;

    if (y < 110) {
      barrel.setVelocityX(barrelSpeed);
    } else if (y >= 110 && y < 210) {
      barrel.setVelocityX(-barrelSpeed);
    } else if (y >= 210 && y < 310) {
      barrel.setVelocityX(barrelSpeed);
    } else if (y >= 310 && y < 410) {
      barrel.setVelocityX(-barrelSpeed);
    } else if (y >= 410 && y < 510) {
      barrel.setVelocityX(barrelSpeed);
    } else if (y >= 510) {
      barrel.setVelocityX(-barrelSpeed);

      if (barrel.x < 50 || barrel.y > HEIGHT + 20) {
        barrel.destroy();
        barrels.splice(i, 1);
      }
    }
  }
}

// =====================================================
// FUNCIONES AUXILIARES
// =====================================================

function spawnBarrel(scene) {
  if (isWinning) return;

  const barrel = scene.add.circle(90, 25, 10, 0xd2691e);

  scene.matter.add.gameObject(barrel, {
    shape: "circle",
    friction: 0,
    frictionStatic: 0,
    frictionAir: 0,
    restitution: 0,
    collisionFilter: {
      category: CATEGORY_BARREL,
      mask: CATEGORY_PLATFORM | CATEGORY_PLAYER
    }
  });

  barrel.setData("isBarrel", true);
  barrels.push(barrel);
}

function hitPlayer(scene, barrelObj) {
  if (isInvulnerable || isWinning) return;

  if (barrelObj && barrelObj.active) {
    barrelObj.destroy();
  }

  lives--;
  livesText.setText(`Vidas: ${lives}`);

  if (lives <= 0) {
    currentLevel = 1; // Si pierde todas las vidas, se reinicia al nivel 1
    scene.scene.restart();
  } else {
    isInvulnerable = true;
    const currentColor = hasHammer ? 0xffd700 : 0x00e5ff;
    player.setFillStyle(0xff0000);

    scene.tweens.add({
      targets: player,
      alpha: 0.3,
      duration: 100,
      yoyo: true,
      repeat: 5,
      onComplete: () => {
        player.alpha = 1;
        player.setFillStyle(currentColor);
        isInvulnerable = false;
      }
    });
  }
}

function triggerWin(scene) {
  isWinning = true;
  winText.setText("¡HAS GANADO!");

  // Aumentar la dificultad para la siguiente ronda
  currentLevel++;

  // Esperar 2 segundos para mostrar el texto y reiniciar en el siguiente nivel
  scene.time.delayedCall(2000, () => {
    scene.scene.restart();
  });
}

function isOnPlatform() {
  return Math.abs(player.body.velocity.y) < 0.2;
}