// demo.js — the debug screenshot hook. When the page is opened with ?shot=play|action|end,
// the game composes a representative scene from its own real entities (the same Player,
// Enemy and Bullet objects the live game uses) and runs it, so a headless browser can
// capture a deterministic screenshot of the game actually rendering. Normal play never
// reaches this code, and the scenes are not used to fake anything: they run through the
// same update and draw path as a real game.

import { Enemy, Bullet } from './entities.js';

// Build an enemy with a deterministic phase and fire timer for reproducible captures.
function mk(type, x, y, wave, seed) {
  const e = new Enemy(type, x, y, wave);
  e.angle = (seed * 1.7) % (Math.PI * 2);
  e.phase = (seed * 2.3) % (Math.PI * 2);
  e.fireCooldown = 0.5 + (seed % 7) * 0.18;
  e.time = seed * 0.1;
  return e;
}

// Arrange the world into the scene the screenshot asks for and return the game mode.
export function applyShot(world, particles, shot, w, h) {
  const st = world.state;
  const p = world.player;
  world.bounds = { w, h };
  world.enemies.length = 0;
  world.bullets.length = 0;
  world.ebullets.length = 0;
  particles.clear();
  p.x = w / 2;
  p.y = h / 2;
  p.angle = -Math.PI / 2;
  p.invuln = 0;
  p.alive = true;
  st.combo = 1;
  st.comboTimer = 0;
  st.waveBanner = '';

  if (shot === 'play') {
    st.score = 1250;
    st.lives = 3;
    st.wave = 3;
    world.enemies.push(
      mk('drone', w * 0.28, h * 0.30, 3, 1),
      mk('drone', w * 0.72, h * 0.26, 3, 2),
      mk('weaver', w * 0.78, h * 0.66, 3, 3),
      mk('weaver', w * 0.22, h * 0.70, 3, 4),
      mk('pulsar', w * 0.50, h * 0.14, 3, 5),
      mk('splitter', w * 0.60, h * 0.86, 3, 6),
    );
    // A couple of player bullets mid-flight.
    world.bullets.push(new Bullet(w / 2 + 30, h / 2 - 40, 420, -180, 4, '#aef4ff', 'player', 1.4));
    world.bullets.push(new Bullet(w / 2 - 20, h / 2 - 60, 300, -260, 4, '#aef4ff', 'player', 1.4));
    return 'playing';
  }

  if (shot === 'action') {
    st.score = 4820;
    st.lives = 2;
    st.wave = 5;
    st.combo = 4;
    st.comboTimer = 2.2;
    world.enemies.push(
      mk('drone', w * 0.16, h * 0.22, 5, 10),
      mk('drone', w * 0.30, h * 0.34, 5, 11),
      mk('weaver', w * 0.72, h * 0.20, 5, 12),
      mk('weaver', w * 0.86, h * 0.42, 5, 13),
      mk('pulsar', w * 0.12, h * 0.62, 5, 14),
      mk('pulsar', w * 0.88, h * 0.70, 5, 15),
      mk('splitter', w * 0.40, h * 0.80, 5, 16),
      mk('splitter', w * 0.64, h * 0.80, 5, 17),
      mk('reaper', w * 0.78, h * 0.52, 5, 18),
    );
    // Player bullets and enemy bullets crossing, plus a spray of particles.
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.14;
      world.bullets.push(new Bullet(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20, Math.cos(a) * 560, Math.sin(a) * 560, 4, '#aef4ff', 'player', 1.2));
    }
    world.ebullets.push(new Bullet(w * 0.78, h * 0.52, -150, -90, 6, '#ff5a5a', 'enemy', 3));
    world.ebullets.push(new Bullet(w * 0.12, h * 0.62, 210, 30, 5, '#4dff88', 'enemy', 3));
    world.ebullets.push(new Bullet(w * 0.88, h * 0.70, -180, 120, 5, '#4dff88', 'enemy', 3));
    particles.burst(w * 0.40, h * 0.40, '#ff4fd8', 18, 240, 0.5);
    particles.burst(w * 0.60, h * 0.30, '#ffb020', 14, 220, 0.5);
    particles.addShake(3);
    return 'playing';
  }

  // 'end': the game-over screen, with a settled final score.
  st.score = 12840;
  st.lives = 0;
  st.wave = 8;
  st.combo = 1;
  p.alive = false;
  return 'over';
}
