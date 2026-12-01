// The game's rules and state, with no drawing and no browser in it: the salvage ship, the
// scrap drones, waves, cores, power-ups, the combo, score, lives and wave. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (sounds, banners)
// without the world knowing about screens or sound. Nothing here touches the network.
import { BULLET, COMBO, CORE, FIELD, FOES, LIVES, MAX_LIVES, ORB, PLAYER, POWER, WAVE } from './config.js';

export const EVENT_SHOOT = 1;
export const EVENT_HIT = 2;
export const EVENT_KILL = 4;
export const EVENT_CORE = 8;
export const EVENT_POWER = 16;
export const EVENT_WAVE_CLEAR = 32;
export const EVENT_WAVE_START = 64;
export const EVENT_OVER = 128;
export const EVENT_SHIELD_DOWN = 256;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function pickWeighted(random, entries) {
  let total = 0;
  for (const entry of entries) total += entry.weight;
  let roll = random() * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll <= 0) return entry.kind;
  }
  return entries[entries.length - 1].kind;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2 + 120, vx: 0, vy: 0, angle: -Math.PI / 2,
    fireTimer: 0, invulnerable: 0, shield: false, triTimer: 0, rapidTimer: 0,
  };
  const state = {
    player,
    bullets: [], orbs: [], enemies: [], cores: [], powerups: [], particles: [], floaters: [],
    stars: [], nebulae: [], rocks: [],
    score: 0, lives: LIVES, wave: 1, combo: 0, comboTimer: 0,
    kills: 0, coresCollected: 0, shotsFired: 0,
    waveState: 'intro', waveTimer: WAVE.introSeconds, spawnQueue: [], spawnTimer: 0,
    elapsed: 0, shake: 0, flash: 0,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 120;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.fireTimer = 0;
    player.invulnerable = 0;
    player.shield = false;
    player.triTimer = 0;
    player.rapidTimer = 0;
    state.bullets.length = 0;
    state.orbs.length = 0;
    state.enemies.length = 0;
    state.cores.length = 0;
    state.powerups.length = 0;
    state.particles.length = 0;
    state.floaters.length = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.kills = 0;
    state.coresCollected = 0;
    state.shotsFired = 0;
    state.elapsed = 0;
    state.shake = 0;
    state.flash = 0;
    state.stars.length = 0;
    for (let i = 0; i < 150; i += 1) {
      state.stars.push({
        x: random() * FIELD.width, y: random() * FIELD.height,
        size: 0.6 + random() * 1.8, layer: 0.3 + random() * 0.7, tw: random() * TAU,
      });
    }
    state.nebulae.length = 0;
    const nebulaColors = ['rgba(64, 40, 160, 0.20)', 'rgba(16, 120, 140, 0.16)', 'rgba(180, 60, 120, 0.12)'];
    for (let i = 0; i < 5; i += 1) {
      state.nebulae.push({
        x: random() * FIELD.width, y: random() * FIELD.height,
        r: 180 + random() * 220, color: nebulaColors[i % nebulaColors.length],
      });
    }
    state.rocks.length = 0;
    for (let i = 0; i < 6; i += 1) {
      const verts = [];
      const n = 7 + Math.floor(random() * 3);
      for (let v = 0; v < n; v += 1) verts.push(0.7 + random() * 0.6);
      state.rocks.push({
        x: random() * FIELD.width, y: random() * FIELD.height,
        r: 10 + random() * 18, rot: random() * TAU, vr: (random() - 0.5) * 0.3,
        vx: (random() - 0.5) * 12, vy: (random() - 0.5) * 8, verts,
      });
    }
    startWave(1);
  }

  function buildQueue(n) {
    const count = WAVE.base + WAVE.perWave * (n - 1);
    const entries = [{ kind: 'scuttler', weight: 10 }];
    if (n >= 2) entries.push({ kind: 'darter', weight: 3 + n });
    if (n >= 3) entries.push({ kind: 'spitter', weight: 2 + n * 0.5 });
    if (n >= 4) entries.push({ kind: 'brood', weight: 1 + n * 0.4 });
    const queue = [];
    for (let i = 0; i < count; i += 1) queue.push(pickWeighted(random, entries));
    // Shuffle so squads are mixed.
    for (let i = queue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const tmp = queue[i];
      queue[i] = queue[j];
      queue[j] = tmp;
    }
    return queue;
  }

  function startWave(n) {
    state.wave = n;
    state.spawnQueue = buildQueue(n);
    state.spawnTimer = 0.4;
    state.waveState = 'intro';
    state.waveTimer = WAVE.introSeconds;
  }

  function spawnInterval() {
    return Math.max(WAVE.spawnIntervalMin, WAVE.spawnInterval * 0.94 ** (state.wave - 1));
  }

  function edgePoint() {
    const side = Math.floor(random() * 4);
    const margin = 30;
    if (side === 0) return { x: random() * FIELD.width, y: -margin };
    if (side === 1) return { x: FIELD.width + margin, y: random() * FIELD.height };
    if (side === 2) return { x: random() * FIELD.width, y: FIELD.height + margin };
    return { x: -margin, y: random() * FIELD.height };
  }

  /**
   * Where a drone enters: on a ring around the ship, far enough to react to (300+ px) but
   * close enough to be on screen and in the fight at once — edge spawns left the field empty.
   */
  function spawnPoint() {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const angle = random() * TAU;
      const distance = 340 + random() * 200;
      const x = player.x + Math.cos(angle) * distance;
      const y = player.y + Math.sin(angle) * distance;
      if (x > 40 && x < FIELD.width - 40 && y > 40 && y < FIELD.height - 40) return { x, y };
    }
    return edgePoint();
  }

  function spawnEnemy(kind, point) {
    const def = FOES[kind];
    const p = point ?? spawnPoint();
    // Never spawn on top of the player.
    if (dist(p.x, p.y, player.x, player.y) < 220) {
      p.x = FIELD.width - p.x;
      p.y = FIELD.height - p.y;
    }
    state.enemies.push({
      kind, x: p.x, y: p.y, vx: 0, vy: 0, hp: def.hp, radius: def.radius,
      speed: def.speed * (1 + 0.05 * (state.wave - 1)), score: def.score,
      angle: random() * TAU, t: random() * 10, shootTimer: 1.5 + random() * 1.5,
    });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * TAU;
      const s = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.4 + random() * 0.5, maxLife: 0.9, size: 2 + random() * 3.5,
        color, shape: 'dot',
      });
    }
    state.particles.push({ x, y, vx: 0, vy: 0, life: 0.35, maxLife: 0.35, size: 6, color, shape: 'ring' });
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, life: 1.1, maxLife: 1.1, color });
  }

  function killEnemy(index, awardScore) {
    const enemy = state.enemies[index];
    const def = FOES[enemy.kind];
    state.enemies.splice(index, 1);
    burst(enemy.x, enemy.y, def.color, enemy.kind === 'brood' ? 26 : 14, 260);
    state.shake = Math.max(state.shake, enemy.kind === 'brood' ? 7 : 4);
    if (!awardScore) return 0;
    state.kills += 1;
    if (state.comboTimer > 0) state.combo = Math.min(COMBO.max, state.combo + 1);
    else state.combo = 1;
    state.comboTimer = COMBO.window;
    const points = enemy.score * state.combo;
    state.score += points;
    floater(enemy.x, enemy.y - 10, `+${points}`, state.combo > 1 ? '#ffd94d' : '#eef3ff');
    if (enemy.kind === 'brood') {
      for (let i = 0; i < 2; i += 1) {
        state.enemies.push({
          kind: 'mite', x: enemy.x + (random() - 0.5) * 30, y: enemy.y + (random() - 0.5) * 30,
          vx: 0, vy: 0, hp: 1, radius: FOES.mite.radius, speed: FOES.mite.speed,
          score: FOES.mite.score, angle: random() * TAU, t: random() * 10, shootTimer: 0,
        });
      }
    }
    const roll = random();
    if (roll < POWER.dropChance) {
      const kinds = ['tri', 'rapid', 'aegis'];
      if (state.lives < MAX_LIVES) kinds.push('repair');
      const kind = kinds[Math.floor(random() * kinds.length)];
      state.powerups.push({ x: enemy.x, y: enemy.y, vx: (random() - 0.5) * 30, vy: 20, kind, life: POWER.life });
    } else if (roll < POWER.dropChance + POWER.coreChance) {
      state.cores.push({
        x: enemy.x, y: enemy.y, vx: (random() - 0.5) * 60, vy: (random() - 0.5) * 60,
        life: CORE.life, value: CORE.value,
      });
    }
    return points;
  }

  function damagePlayer() {
    if (player.invulnerable > 0) return 0;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = PLAYER.shieldInvulnerable;
      burst(player.x, player.y, '#8ff7ff', 18, 300);
      return EVENT_SHIELD_DOWN;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    player.invulnerable = PLAYER.invulnerable;
    state.shake = 12;
    state.flash = 0.35;
    burst(player.x, player.y, '#ff5a5a', 30, 340);
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  function updatePlayer(dt, input) {
    const move = input.move();
    player.vx += move.x * PLAYER.accel * dt;
    player.vy += move.y * PLAYER.accel * dt;
    const damp = Math.max(0, 1 - PLAYER.drag * dt);
    player.vx *= damp;
    player.vy *= damp;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.speed) {
      player.vx = (player.vx / speed) * PLAYER.speed;
      player.vy = (player.vy / speed) * PLAYER.speed;
    }
    player.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, player.x + player.vx * dt));
    player.y = Math.min(FIELD.height - PLAYER.radius, Math.max(PLAYER.radius, player.y + player.vy * dt));
    const aim = input.aim();
    player.angle = Math.atan2(aim.y - player.y, aim.x - player.x);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.triTimer > 0) player.triTimer = Math.max(0, player.triTimer - dt);
    if (player.rapidTimer > 0) player.rapidTimer = Math.max(0, player.rapidTimer - dt);
    player.fireTimer -= dt;
    let events = 0;
    if (input.firing() && player.fireTimer <= 0) {
      player.fireTimer = player.rapidTimer > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
      const angles = player.triTimer > 0 ? [-0.22, 0, 0.22] : [0];
      for (const offset of angles) {
        const a = player.angle + offset;
        state.bullets.push({
          x: player.x + Math.cos(a) * (PLAYER.radius + 6),
          y: player.y + Math.sin(a) * (PLAYER.radius + 6),
          vx: Math.cos(a) * PLAYER.bulletSpeed + player.vx * 0.3,
          vy: Math.sin(a) * PLAYER.bulletSpeed + player.vy * 0.3,
          life: BULLET.life,
        });
      }
      state.shotsFired += 1;
      events |= EVENT_SHOOT;
    }
    return events;
  }

  function updateEnemy(enemy, dt) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    enemy.t += dt;
    if (enemy.kind === 'scuttler' || enemy.kind === 'brood') {
      enemy.vx = (dx / d) * enemy.speed;
      enemy.vy = (dy / d) * enemy.speed;
      enemy.angle = Math.atan2(dy, dx);
    } else if (enemy.kind === 'darter') {
      const wobble = Math.sin(enemy.t * 6) * 0.9;
      const px = -dy / d;
      const py = dx / d;
      enemy.vx = (dx / d) * enemy.speed + px * wobble * enemy.speed * 0.6;
      enemy.vy = (dy / d) * enemy.speed + py * wobble * enemy.speed * 0.6;
      enemy.angle = Math.atan2(enemy.vy, enemy.vx);
    } else if (enemy.kind === 'mite') {
      enemy.vx = (dx / d) * enemy.speed;
      enemy.vy = (dy / d) * enemy.speed;
      enemy.angle = Math.atan2(dy, dx);
    } else if (enemy.kind === 'spitter') {
      let mx = 0;
      let my = 0;
      if (d > 330) {
        mx = dx / d;
        my = dy / d;
      } else if (d < 230) {
        mx = -dx / d;
        my = -dy / d;
      } else {
        mx = -dy / d;
        my = dx / d;
      }
      enemy.vx = mx * enemy.speed;
      enemy.vy = my * enemy.speed;
      enemy.angle = Math.atan2(dy, dx);
      enemy.shootTimer -= dt;
      if (enemy.shootTimer <= 0 && d < 560) {
        enemy.shootTimer = 2.1 + random() * 0.8;
        state.orbs.push({
          x: enemy.x + Math.cos(enemy.angle) * (enemy.radius + 6),
          y: enemy.y + Math.sin(enemy.angle) * (enemy.radius + 6),
          vx: Math.cos(enemy.angle) * ORB.speed,
          vy: Math.sin(enemy.angle) * ORB.speed,
          life: ORB.life, radius: ORB.radius,
        });
      }
    }
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    enemy.x = Math.min(FIELD.width + 60, Math.max(-60, enemy.x));
    enemy.y = Math.min(FIELD.height + 60, Math.max(-60, enemy.y));
  }

  function updateAmbient(dt) {
    // Title-screen backdrop: drones drift across the field, nothing fights.
    if (state.enemies.length < 6 && random() < dt * 0.6) {
      const kinds = ['scuttler', 'darter', 'spitter'];
      const kind = kinds[Math.floor(random() * kinds.length)];
      const p = edgePoint();
      const def = FOES[kind];
      const target = { x: random() * FIELD.width, y: random() * FIELD.height };
      const d = Math.hypot(target.x - p.x, target.y - p.y) || 1;
      state.enemies.push({
        kind, x: p.x, y: p.y, vx: ((target.x - p.x) / d) * def.speed, vy: ((target.y - p.y) / d) * def.speed,
        hp: def.hp, radius: def.radius, speed: def.speed, score: def.score,
        angle: Math.atan2(target.y - p.y, target.x - p.x), t: 0, shootTimer: 99,
      });
    }
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      if (enemy.x < -80 || enemy.x > FIELD.width + 80 || enemy.y < -80 || enemy.y > FIELD.height + 80) {
        state.enemies.splice(i, 1);
      }
    }
    player.x = FIELD.width / 2 + Math.sin(state.elapsed * 0.5) * 40;
    player.y = FIELD.height / 2 + 120 + Math.sin(state.elapsed * 0.8) * 10;
    player.angle = -Math.PI / 2 + Math.sin(state.elapsed * 0.3) * 0.2;
  }

  function updateDecor(dt) {
    for (const star of state.stars) {
      star.tw += dt * 2;
      star.x -= 4 * star.layer * dt;
      if (star.x < 0) star.x += FIELD.width;
    }
    for (const rock of state.rocks) {
      rock.rot += rock.vr * dt;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      if (rock.x < -60) rock.x = FIELD.width + 50;
      if (rock.x > FIELD.width + 60) rock.x = -50;
      if (rock.y < -60) rock.y = FIELD.height + 50;
      if (rock.y > FIELD.height + 60) rock.y = -50;
    }
  }

  /**
   * One fixed step. `input` supplies move/aim/firing. With `harmless` set (the title screen's
   * backdrop) drones drift but nothing fights and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    updateDecor(dt);

    if (harmless) {
      updateAmbient(dt);
      updateParticles(dt);
      return 0;
    }

    // Wave flow.
    if (state.waveState === 'intro') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        state.waveState = 'active';
        events |= EVENT_WAVE_START;
      }
    } else if (state.waveState === 'active') {
      if (state.spawnQueue.length > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnEnemy(state.spawnQueue.shift());
          // Squads: sometimes a second drone drops in beside the first, so waves arrive
          // in clusters instead of a thin trickle.
          if (state.spawnQueue.length > 2 && random() < 0.35) spawnEnemy(state.spawnQueue.shift());
          state.spawnTimer = spawnInterval() * (0.7 + random() * 0.6);
        }
      } else if (state.enemies.length === 0) {
        const bonus = WAVE.clearBonus * state.wave;
        state.score += bonus;
        floater(FIELD.width / 2, FIELD.height / 2 - 60, `WAVE ${state.wave} CLEAR  +${bonus}`, '#ffd94d');
        state.waveState = 'clear';
        state.waveTimer = WAVE.clearSeconds;
        events |= EVENT_WAVE_CLEAR;
      }
    } else if (state.waveState === 'clear') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) startWave(state.wave + 1);
    }

    events |= updatePlayer(dt, input);

    for (const enemy of state.enemies) updateEnemy(enemy, dt);

    // Bullets vs drones.
    for (let b = state.bullets.length - 1; b >= 0; b -= 1) {
      const bullet = state.bullets[b];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20) {
        state.bullets.splice(b, 1);
        continue;
      }
      for (let e = state.enemies.length - 1; e >= 0; e -= 1) {
        const enemy = state.enemies[e];
        if (dist(bullet.x, bullet.y, enemy.x, enemy.y) < enemy.radius + PLAYER.bulletRadius) {
          state.bullets.splice(b, 1);
          burst(bullet.x, bullet.y, '#8ff7ff', 4, 160);
          enemy.hp -= 1;
          if (enemy.hp <= 0) {
            killEnemy(e, true);
            events |= EVENT_KILL;
          }
          break;
        }
      }
    }

    // Enemy orbs vs the ship.
    for (let o = state.orbs.length - 1; o >= 0; o -= 1) {
      const orb = state.orbs[o];
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.life -= dt;
      if (orb.life <= 0 || orb.x < -20 || orb.x > FIELD.width + 20 || orb.y < -20 || orb.y > FIELD.height + 20) {
        state.orbs.splice(o, 1);
        continue;
      }
      if (dist(orb.x, orb.y, player.x, player.y) < orb.radius + PLAYER.radius - 4) {
        state.orbs.splice(o, 1);
        const result = damagePlayer();
        if (result & EVENT_HIT) events |= EVENT_HIT;
        if (result & EVENT_SHIELD_DOWN) events |= EVENT_SHIELD_DOWN;
        if (result & EVENT_OVER) events |= EVENT_OVER;
      }
    }

    // Drones vs the ship.
    if (player.invulnerable <= 0) {
      for (let e = state.enemies.length - 1; e >= 0; e -= 1) {
        const enemy = state.enemies[e];
        if (dist(enemy.x, enemy.y, player.x, player.y) < enemy.radius + PLAYER.radius - 4) {
          killEnemy(e, false);
          const result = damagePlayer();
          if (result & EVENT_HIT) events |= EVENT_HIT;
          if (result & EVENT_SHIELD_DOWN) events |= EVENT_SHIELD_DOWN;
          if (result & EVENT_OVER) events |= EVENT_OVER;
          break;
        }
      }
    }

    // Star cores: drift, magnetise, collect.
    for (let c = state.cores.length - 1; c >= 0; c -= 1) {
      const core = state.cores[c];
      core.life -= dt;
      const d = dist(core.x, core.y, player.x, player.y);
      if (d < CORE.magnet) {
        core.vx += ((player.x - core.x) / (d || 1)) * 900 * dt;
        core.vy += ((player.y - core.y) / (d || 1)) * 900 * dt;
      }
      core.vx *= Math.max(0, 1 - 2 * dt);
      core.vy *= Math.max(0, 1 - 2 * dt);
      core.x += core.vx * dt;
      core.y += core.vy * dt;
      if (core.life <= 0) {
        state.cores.splice(c, 1);
        continue;
      }
      if (d < CORE.collect) {
        state.cores.splice(c, 1);
        state.score += core.value;
        state.coresCollected += 1;
        floater(player.x, player.y - 24, `+${core.value}`, '#ffd94d');
        events |= EVENT_CORE;
      }
    }

    // Power-ups: drift, collect.
    for (let p = state.powerups.length - 1; p >= 0; p -= 1) {
      const power = state.powerups[p];
      power.life -= dt;
      power.x += power.vx * dt;
      power.y += power.vy * dt;
      if (power.life <= 0) {
        state.powerups.splice(p, 1);
        continue;
      }
      if (dist(power.x, power.y, player.x, player.y) < 30 + PLAYER.radius) {
        state.powerups.splice(p, 1);
        if (power.kind === 'tri') {
          player.triTimer = POWER.triSeconds;
          floater(player.x, player.y - 24, 'TRI-SHOT!', '#8ff7ff');
        } else if (power.kind === 'rapid') {
          player.rapidTimer = POWER.rapidSeconds;
          floater(player.x, player.y - 24, 'OVERDRIVE!', '#8ff7ff');
        } else if (power.kind === 'aegis') {
          player.shield = true;
          floater(player.x, player.y - 24, 'AEGIS SHIELD!', '#8ff7ff');
        } else if (power.kind === 'repair') {
          state.lives = Math.min(MAX_LIVES, state.lives + 1);
          floater(player.x, player.y - 24, '+1 LIFE!', '#7dffa8');
        }
        events |= EVENT_POWER;
      }
    }

    updateParticles(dt);
    return events;
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.max(0, 1 - 2.5 * dt);
      p.vy *= Math.max(0, 1 - 2.5 * dt);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
  }

  reset();

  return { state, reset, step };
}
