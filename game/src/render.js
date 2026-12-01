// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Canvas shapes and text only — every sprite is drawn, nothing is loaded.
import { FIELD, FONT, FOES, LIVES, MAX_LIVES, PALETTE, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function fmt(n) {
  return n.toLocaleString('en-US');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let gradient = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.spaceTop);
    gradient.addColorStop(1, PALETTE.spaceBottom);
  }

  window.addEventListener('resize', resize);
  resize();

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = 600) {
    const key = `${weight}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawBackground(state) {
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of state.nebulae) {
      const g = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      g.addColorStop(0, nebula.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = g;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of state.stars) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(star.tw));
      context.globalAlpha = alpha;
      context.fillStyle = PALETTE.star;
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
    for (const rock of state.rocks) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.rot);
      context.fillStyle = '#161e30';
      context.strokeStyle = '#28334d';
      context.lineWidth = 2;
      context.beginPath();
      const n = rock.verts.length;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU;
        const r = rock.r * rock.verts[i];
        if (i === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.restore();
    }
  }

  function drawShip(x, y, angle, scale, color, dark, shield, invulnerable, flame) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.scale(scale, scale);
    if (invulnerable > 0 && Math.floor(invulnerable * 10) % 2 === 0) context.globalAlpha = 0.35;
    if (flame) {
      const flick = 10 + Math.random() * 6;
      context.fillStyle = '#ffb347';
      context.beginPath();
      context.moveTo(-14, 6);
      context.lineTo(-14 - flick, 0);
      context.lineTo(-14, -6);
      context.closePath();
      context.fill();
    }
    context.fillStyle = color;
    context.strokeStyle = dark;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-12, 12);
    context.lineTo(-7, 0);
    context.lineTo(-12, -12);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = PALETTE.cockpit;
    context.beginPath();
    context.arc(4, 0, 4.5, 0, TAU);
    context.fill();
    context.restore();
    if (shield) {
      context.save();
      context.globalAlpha = 0.55;
      context.strokeStyle = '#8ff7ff';
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(x, y, PLAYER.radius + 10, 0, TAU);
      context.stroke();
      context.restore();
    }
  }

  function drawEnemy(enemy) {
    const def = FOES[enemy.kind];
    context.save();
    context.translate(enemy.x, enemy.y);
    context.rotate(enemy.angle);
    context.fillStyle = def.color;
    context.strokeStyle = def.dark;
    context.lineWidth = 2;
    const r = enemy.radius;
    if (enemy.kind === 'scuttler') {
      context.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        if (i === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = def.dark;
      context.beginPath();
      context.arc(0, 0, r * 0.4, 0, TAU);
      context.fill();
      context.fillStyle = '#ff5a5a';
      context.beginPath();
      context.arc(r * 0.35, 0, 3, 0, TAU);
      context.fill();
    } else if (enemy.kind === 'darter') {
      context.beginPath();
      context.moveTo(r, 0);
      context.lineTo(-r * 0.8, r * 0.7);
      context.lineTo(-r * 0.3, 0);
      context.lineTo(-r * 0.8, -r * 0.7);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(r * 0.2, 0, 3, 0, TAU);
      context.fill();
    } else if (enemy.kind === 'spitter') {
      context.beginPath();
      context.moveTo(0, -r);
      context.lineTo(r, 0);
      context.lineTo(0, r);
      context.lineTo(-r, 0);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(0, 0, r * 0.32, 0, TAU);
      context.fill();
      context.fillStyle = def.dark;
      context.beginPath();
      context.arc(0, 0, r * 0.16, 0, TAU);
      context.fill();
    } else if (enemy.kind === 'brood') {
      context.beginPath();
      context.arc(0, 0, r, 0, TAU);
      context.fill();
      context.stroke();
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * TAU + enemy.t * 0.5;
        context.fillStyle = def.dark;
        context.beginPath();
        context.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.22, 0, TAU);
        context.fill();
      }
      context.fillStyle = '#ff5a5a';
      context.beginPath();
      context.arc(r * 0.3, -r * 0.2, 4, 0, TAU);
      context.arc(r * 0.3, r * 0.2, 4, 0, TAU);
      context.fill();
    } else {
      // mite
      context.beginPath();
      context.moveTo(r, 0);
      context.lineTo(-r, r * 0.75);
      context.lineTo(-r, -r * 0.75);
      context.closePath();
      context.fill();
      context.stroke();
    }
    context.restore();
    if (enemy.hp > 1) {
      context.fillStyle = 'rgba(0,0,0,0.5)';
      context.fillRect(enemy.x - 14, enemy.y - enemy.radius - 10, 28, 4);
      context.fillStyle = def.color;
      context.fillRect(enemy.x - 14, enemy.y - enemy.radius - 10, 28 * (enemy.hp / FOES[enemy.kind].hp), 4);
    }
  }

  function drawCore(core) {
    const pulse = 0.75 + 0.25 * Math.sin(core.life * 6);
    context.save();
    context.globalAlpha = Math.min(1, core.life) * pulse;
    context.translate(core.x, core.y);
    context.rotate(core.life * 2);
    context.fillStyle = PALETTE.core;
    context.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      const r = i % 2 === 0 ? 11 : 4.5;
      if (i === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawPowerup(power) {
    const blink = power.life < 3 ? (Math.floor(power.life * 6) % 2 === 0 ? 0.3 : 1) : 1;
    context.save();
    context.globalAlpha = blink;
    context.translate(power.x, power.y);
    context.fillStyle = '#0a1030';
    context.strokeStyle = '#8ff7ff';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, 16, 0, TAU);
    context.fill();
    context.stroke();
    context.fillStyle = '#8ff7ff';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '700 15px ' + FONT;
    const glyph = power.kind === 'tri' ? 'W' : power.kind === 'rapid' ? '»' : power.kind === 'aegis' ? '◉' : '+';
    context.fillText(glyph, 0, 1);
    context.restore();
    const label = power.kind === 'tri' ? 'TRI-SHOT' : power.kind === 'rapid' ? 'OVERDRIVE' : power.kind === 'aegis' ? 'AEGIS' : 'REPAIR';
    text(label, power.x, power.y + 30, 11, PALETTE.muted, 'center');
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      context.save();
      context.globalAlpha = alpha;
      if (p.shape === 'ring') {
        context.strokeStyle = p.color;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(p.x, p.y, (1 - alpha) * 46 + 6, 0, TAU);
        context.stroke();
      } else {
        context.fillStyle = p.color;
        context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      context.restore();
    }
    for (const f of state.floaters) {
      context.save();
      context.globalAlpha = Math.max(0, f.life / f.maxLife);
      text(f.text, f.x, f.y, 18, f.color, 'center', 800);
      context.restore();
    }
  }

  function drawHud(state) {
    context.textBaseline = 'alphabetic';
    // Score, top left.
    text('SCORE', 24, 30, 13, PALETTE.muted, 'left', 700);
    text(fmt(state.score), 24, 62, 34, PALETTE.text, 'left', 800);
    if (state.combo > 1) {
      text(`x${state.combo} COMBO`, 24, 88, 16, PALETTE.gold, 'left', 800);
    }
    // Power-up timers under the score.
    let py = state.combo > 1 ? 112 : 92;
    const player = state.player;
    const timers = [];
    if (player.triTimer > 0) timers.push(['TRI-SHOT', player.triTimer / 12]);
    if (player.rapidTimer > 0) timers.push(['OVERDRIVE', player.rapidTimer / 10]);
    if (player.shield) timers.push(['AEGIS', 1]);
    for (const [label, frac] of timers) {
      text(label, 24, py, 12, '#8ff7ff', 'left', 700);
      context.fillStyle = 'rgba(255,255,255,0.18)';
      context.fillRect(24, py + 5, 110, 5);
      context.fillStyle = '#8ff7ff';
      context.fillRect(24, py + 5, 110 * Math.max(0, Math.min(1, frac)), 5);
      py += 26;
    }
    // Wave, top centre.
    text(`WAVE ${state.wave}`, FIELD.width / 2, 34, 26, PALETTE.text, 'center', 800);
    const hostiles = state.enemies.length + state.spawnQueue.length;
    const waveNote = state.waveState === 'intro' ? 'GET READY' : state.waveState === 'clear' ? 'WAVE CLEAR!' : `${hostiles} HOSTILE${hostiles === 1 ? '' : 'S'}`;
    text(waveNote, FIELD.width / 2, 60, 14, state.waveState === 'clear' ? PALETTE.gold : PALETTE.muted, 'center', 700);
    // Lives, top right corner.
    text('LIVES', FIELD.width - 24, 30, 13, PALETTE.muted, 'right', 700);
    for (let i = 0; i < MAX_LIVES; i += 1) {
      const x = FIELD.width - 24 - i * 30;
      if (i < state.lives) {
        drawShip(x - 10, 52, -Math.PI / 2, 0.62, PALETTE.player, PALETTE.playerDark, false, 0, false);
      } else {
        context.save();
        context.globalAlpha = 0.25;
        context.strokeStyle = PALETTE.muted;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(x - 10, 52, 9, 0, TAU);
        context.stroke();
        context.restore();
      }
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const lineHeight = 30;
    const height = 150 + lines.length * lineHeight + 66;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.save();
    context.fillStyle = 'rgba(3, 5, 12, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.rect(x, y, width, height);
    context.fill();
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 74, 44, accent || PALETTE.text, 'center', 800);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i].text, FIELD.width / 2, y + 128 + i * lineHeight, lines[i].size || 20, lines[i].color || PALETTE.muted, 'center', lines[i].weight || 500);
    }
    text(prompt, FIELD.width / 2, y + height - 34, 20, PALETTE.gold, 'center', 700);
    context.restore();
  }

  function drawField(state, screen) {
    drawBackground(state);
    for (const core of state.cores) drawCore(core);
    for (const power of state.powerups) drawPowerup(power);
    for (const orb of state.orbs) {
      context.save();
      context.fillStyle = '#c07bff';
      context.shadowColor = '#b06bff';
      context.shadowBlur = 12;
      context.beginPath();
      context.arc(orb.x, orb.y, orb.radius, 0, TAU);
      context.fill();
      context.restore();
    }
    for (const enemy of state.enemies) drawEnemy(enemy);
    for (const bullet of state.bullets) {
      context.save();
      context.fillStyle = PALETTE.bullet;
      context.shadowColor = PALETTE.bullet;
      context.shadowBlur = 10;
      context.beginPath();
      context.arc(bullet.x, bullet.y, PLAYER.bulletRadius, 0, TAU);
      context.fill();
      context.restore();
    }
    const player = state.player;
    if (screen !== SCREEN_OVER) {
      drawShip(player.x, player.y, player.angle, 1, PALETTE.player, PALETTE.playerDark, player.shield, player.invulnerable, screen === SCREEN_PLAY);
    }
    drawParticles(state);
    if (state.flash > 0) {
      context.save();
      context.globalAlpha = state.flash;
      context.fillStyle = '#ff5a5a';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.restore();
    }
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (state.shake > 0) {
      const mag = state.shake;
      context.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    drawField(state, screen);
    if (screen === SCREEN_TITLE) {
      drawHud(state);
      drawPanel('STARFORGE SALVAGE', [
        { text: 'Salvage the star-cores. Scrap the drones. Survive the waves.', size: 20, color: PALETTE.text },
        { text: 'WASD / arrows — fly      Mouse — aim      Hold click / Space — fire', size: 18 },
        { text: 'Chain kills for a combo up to x8. Grab cores, power-ups and repairs.', size: 18 },
        { text: 'P — pause      M — mute      R — restart', size: 18 },
        { text: best > 0 ? `BEST  ${fmt(best)}` : 'No runs yet — be the first salvager.', size: 18, color: PALETTE.gold },
      ], 'CLICK OR PRESS SPACE TO LAUNCH');
    } else if (screen === SCREEN_PLAY) {
      drawHud(state);
      if (state.waveState === 'intro') {
        text(`WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2 - 20, 52, PALETTE.text, 'center', 800);
        text(state.wave === 1 ? 'Scuttlers incoming — hold fire and stay moving!' : 'Hostiles incoming!', FIELD.width / 2, FIELD.height / 2 + 22, 20, PALETTE.gold, 'center', 700);
      }
      if (state.elapsed < 6 && state.wave === 1 && state.waveState === 'active') {
        text('WASD move  ·  mouse aim  ·  hold click to fire', FIELD.width / 2, FIELD.height - 24, 16, PALETTE.muted, 'center', 600);
      }
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state);
      drawPanel('PAUSED', [
        { text: 'The drones will wait for you.', size: 20, color: PALETTE.text },
        { text: `Score ${fmt(state.score)}  ·  Wave ${state.wave}`, size: 18 },
      ], 'PRESS P OR CLICK TO RESUME');
    } else if (screen === SCREEN_OVER) {
      drawHud(state);
      drawPanel('SALVAGE RUN OVER', [
        { text: `FINAL SCORE  ${fmt(state.score)}`, size: 30, color: PALETTE.text, weight: 800 },
        { text: `BEST  ${fmt(Math.max(best, state.score))}`, size: 20, color: PALETTE.gold },
        { text: `Wave ${state.wave}  ·  ${state.kills} drones scrapped  ·  ${state.coresCollected} cores salvaged`, size: 18 },
      ], 'PRESS SPACE OR CLICK TO FLY AGAIN');
    }
  }

  return { draw };
}
