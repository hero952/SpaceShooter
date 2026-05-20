const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const overlay = document.querySelector("#overlay");
const overlayText = document.querySelector("#overlayText");
const startButton = document.querySelector("#startButton");
const scoreEl = document.querySelector("#score");
const levelEl = document.querySelector("#level");
const livesEl = document.querySelector("#lives");

const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;

const state = {
    running: false,
    paused: false,
    gameOver: false,
    lastTime: 0,
    keys: new Set(),
    score: 0,
    level: 1,
    lives: 3,
    fireCooldown: 0,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    enemyDirection: 1,
    enemySpeed: 40,
    enemyTimer: 0,
    enemyFireTimer: 0,
};

const player = {
    width: 38,
    height: 42,
    x: GAME_WIDTH / 2 - 19,
    y: GAME_HEIGHT - 80,
    speed: 260,
    color: "#58d4ff",
};

const ENEMY_TYPES = [
    { color: "#ff4d6d", points: 80 },
    { color: "#ffb952", points: 50 },
    { color: "#7cdaff", points: 30 },
];

function resetGame() {
    state.running = true;
    state.paused = false;
    state.gameOver = false;
    state.lastTime = performance.now();
    state.score = 0;
    state.level = 1;
    state.lives = 3;
    state.fireCooldown = 0;
    state.enemies = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.enemyDirection = 1;
    state.enemySpeed = 40;
    state.enemyTimer = 0;
    state.enemyFireTimer = 0;
    player.x = GAME_WIDTH / 2 - player.width / 2;
    player.y = GAME_HEIGHT - 80;
    spawnEnemies();
    updateHud();
    overlay.classList.add("hidden");
}

function updateHud() {
    scoreEl.textContent = state.score;
    levelEl.textContent = state.level;
    livesEl.textContent = state.lives;
}

function spawnEnemies() {
    state.enemies = [];
    const rows = 4 + state.level;
    const cols = 7;
    const spacingX = 44;
    const spacingY = 42;
    const offsetX = (GAME_WIDTH - cols * spacingX + 12) / 2;
    const offsetY = 60;

    for (let row = 0; row < rows; row += 1) {
        const type = ENEMY_TYPES[Math.min(row, ENEMY_TYPES.length - 1)];
        for (let col = 0; col < cols; col += 1) {
            state.enemies.push({
                x: offsetX + col * spacingX,
                y: offsetY + row * spacingY,
                width: 34,
                height: 26,
                color: type.color,
                points: type.points,
                alive: true,
            });
        }
    }
}

function createBullet(x, y, vy, color, isEnemy = false) {
    return { x, y, width: 4, height: 12, vy, color, isEnemy };
}

function drawPlayer() {
    ctx.fillStyle = player.color;
    ctx.beginPath();
    ctx.moveTo(player.x + player.width / 2, player.y);
    ctx.lineTo(player.x + player.width, player.y + player.height);
    ctx.lineTo(player.x, player.y + player.height);
    ctx.closePath();

    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(player.x + 12, player.y + 12, 14, 18);
}

function drawBullet(bullet) {
    ctx.fillStyle = bullet.color;
    ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
}

function drawEnemy(enemy) {
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y + enemy.height);
    ctx.lineTo(enemy.x + enemy.width / 2, enemy.y);
    ctx.lineTo(enemy.x + enemy.width, enemy.y + enemy.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(enemy.x + 8, enemy.y + 10, enemy.width - 16, 6);
}

function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    gradient.addColorStop(0, "#07101b");
    gradient.addColorStop(1, "#04080f");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < GAME_WIDTH; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, GAME_HEIGHT);
        ctx.stroke();
    }
}

function collide(rectA, rectB) {
    return (
        rectA.x < rectB.x + rectB.width &&
        rectA.x + rectA.width > rectB.x &&
        rectA.y < rectB.y + rectB.height &&
        rectA.y + rectA.height > rectB.y
    );
}

function updatePlayer(deltaTime) {
    const moveAmount = player.speed * deltaTime;
    if (state.keys.has("ArrowLeft") || state.keys.has("a") || state.keys.has("A")) {
        player.x = Math.max(0, player.x - moveAmount);
    }
    if (state.keys.has("ArrowRight") || state.keys.has("d") || state.keys.has("D")) {
        player.x = Math.min(GAME_WIDTH - player.width, player.x + moveAmount);
    }
    if (state.keys.has(" ") || state.keys.has("Space")) {
        if (state.fireCooldown <= 0) {
            state.bullets.push(createBullet(player.x + player.width / 2 - 2, player.y - 14, -520, "#93ffff"));
            state.fireCooldown = 0.2;
        }
    }
    state.fireCooldown = Math.max(0, state.fireCooldown - deltaTime);
}

function updateBullets(deltaTime) {
    state.bullets.forEach((bullet) => {
        bullet.y += bullet.vy * deltaTime;
    });
    state.enemyBullets.forEach((bullet) => {
        bullet.y += bullet.vy * deltaTime;
    });

    state.bullets = state.bullets.filter((bullet) => bullet.y + bullet.height > 0);
    state.enemyBullets = state.enemyBullets.filter((bullet) => bullet.y < GAME_HEIGHT);
}

function updateEnemies(deltaTime) {
    state.enemyTimer += deltaTime;
    const boundary = state.enemies.reduce((acc, enemy) => {
        if (!enemy.alive) return acc;
        return {
            min: Math.min(acc.min, enemy.x),
            max: Math.max(acc.max, enemy.x + enemy.width),
        };
    }, { min: GAME_WIDTH, max: 0 });

    if (state.enemyTimer > 0.9) {
        state.enemyTimer = 0;
        const moveX = state.enemyDirection * state.enemySpeed * deltaTime * 1.4;
        let shouldReverse = false;
        if (boundary.min + moveX <= 0 || boundary.max + moveX >= GAME_WIDTH) {
            shouldReverse = true;
        }

        state.enemies.forEach((enemy) => {
            if (!enemy.alive) return;
            if (shouldReverse) {
                enemy.y += 22;
            }
            enemy.x += shouldReverse ? 0 : moveX;
        });
        if (shouldReverse) state.enemyDirection *= -1;
    }

    state.enemyFireTimer += deltaTime;
    if (state.enemyFireTimer > 0.9) {
        state.enemyFireTimer = 0;
        const shooters = state.enemies.filter((enemy) => enemy.alive);
        if (shooters.length > 0) {
            const enemy = shooters[Math.floor(Math.random() * shooters.length)];
            state.enemyBullets.push(createBullet(enemy.x + enemy.width / 2 - 2, enemy.y + enemy.height + 6, 260, "#ff6f78", true));
        }
    }
}

function handleCollisions() {
    state.enemies.forEach((enemy) => {
        if (!enemy.alive) return;
        state.bullets.forEach((bullet) => {
            if (collide(bullet, enemy)) {
                enemy.alive = false;
                bullet.y = -100;
                state.score += enemy.points;
            }
        });
    });

    state.enemyBullets.forEach((bullet) => {
        if (collide(bullet, player)) {
            bullet.y = GAME_HEIGHT + 100;
            state.lives -= 1;
            if (state.lives <= 0) {
                endGame();
            }
        }
    });

    state.enemyBullets = state.enemyBullets.filter((bullet) => bullet.y < GAME_HEIGHT);
    state.enemies = state.enemies.filter((enemy) => enemy.alive || enemy.y < GAME_HEIGHT);
}

function checkWaveClear() {
    const alive = state.enemies.filter((enemy) => enemy.alive);
    if (alive.length === 0) {
        state.level += 1;
        state.enemySpeed += 8;
        spawnEnemies();
    }
}

function endGame() {
    state.running = false;
    state.gameOver = true;
    overlayText.textContent = `游戏结束，得分 ${state.score}`;
    startButton.textContent = "重新开始";
    overlay.classList.remove("hidden");
}

function drawScene() {
    drawBackground();
    drawPlayer();
    state.bullets.forEach(drawBullet);
    state.enemyBullets.forEach(drawBullet);
    state.enemies.forEach((enemy) => {
        if (enemy.alive) drawEnemy(enemy);
    });
}

function update(time = 0) {
    const deltaTime = (time - state.lastTime) / 1000;
    state.lastTime = time;

    if (state.running && !state.paused) {
        updatePlayer(deltaTime);
        updateBullets(deltaTime);
        updateEnemies(deltaTime);
        handleCollisions();
        checkWaveClear();
    }

    updateHud();
    drawScene();
    requestAnimationFrame(update);
}

function togglePause() {
    if (!state.running || state.gameOver) return;
    state.paused = !state.paused;
    overlayText.textContent = state.paused ? "已暂停，按 P 继续" : "";
    overlay.classList.toggle("hidden", !state.paused);
    startButton.textContent = state.paused ? "继续" : "重新开始";
    state.lastTime = performance.now();
}

function handleKeyDown(event) {
    state.keys.add(event.key);
    const isEnter = event.key === "Enter" || event.key === "NumpadEnter";
    if (isEnter) {
        if (!state.running || state.gameOver || state.paused) {
            resetGame();
        }
    }
    if (event.key === "p" || event.key === "P") {
        togglePause();
    }
}

function handleKeyUp(event) {
    state.keys.delete(event.key);
}

startButton.addEventListener("click", () => {
    resetGame();
});

document.addEventListener("keydown", (event) => {
    const allowed = ["ArrowLeft", "ArrowRight", "a", "A", "d", "D", " ", "Space", "p", "P", "Enter", "NumpadEnter"];
    if (allowed.includes(event.key)) event.preventDefault();
    handleKeyDown(event);
});
document.addEventListener("keyup", handleKeyUp);

window.addEventListener("blur", () => {
    state.keys.clear();
});

requestAnimationFrame(update);
