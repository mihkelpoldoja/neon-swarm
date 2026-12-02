// world.js — the simulation: wave composition and spawning, the combo scoring system, and
// every collision. It owns the entities and the run state (score, lives, wave, combo) and
// reports deaths and kills back through callbacks so main.js can switch to the game-over
// screen or play sounds and particles.

import { Player, Bullet, Enemy, ENEMY_TYPES } from './entities.js';

const COMBO_WINDOW = 2.5;
const COMBO_MAX = 8;
const FIRE_COOLDOWN = 0.1;
const BULLET_SPEED = 560;
const PLAYER_INVULN = 1.6;

export class World {
  constructor(audio, particles) {
    this.audio = audio;
    this.particles = particles;
    this.state = null;
    this.player = null;
    this.enemies = [];
    this.bullets = [];
    this.ebullets = [];
    this.toSpawn = 0;
    this.spawnTimer = 0;
    this.onDeath = null;
    this.onKill = null;
  }

  reset(w, h, wave = 1) {
    this.bounds = { w, h };
    this.state = {
      score: 0,
      lives: 3,
      wave,
      combo: 1,
      comboTimer: 0,
      waveBanner: '',
      waveBannerTimer: 0,
      newBest: false,
    };
    this.player = new Player(w / 2, h / 2);
    this.enemies.length = 0;
    this.bullets.length = 0;
    this.ebullets.length = 0;
    this.particles.clear();
    this.startWave(wave);
  }

  // Empty the arena back to a blank field (used when the player leaves the game over
  // screen for the menu): no player, no enemies, no bullets.
  clearScene() {
    this.enemies.length = 0;
    this.bullets.length = 0;
    this.ebullets.length = 0;
    this.player = null;
    this.state = null;
    this.toSpawn = 0;
  }

  startWave(wave) {
    this.state.wave = wave;
    // Escalating enemy budget: more enemies, and a heavier mix, each wave.
    this.toSpawn = Math.min(40, 4 + wave * 2);
    this.spawnTimer = 0.6;
    this.state.waveBanner = 'WAVE ' + wave;
    this.state.waveBannerTimer = 1.8;
  }

  // Pick an enemy type for the current wave, weighting new kinds in as waves climb.
  _pickType(wave) {
    const table = [];
    const add = (type, weight) => { for (let i = 0; i < weight; i++) table.push(type); };
    add('drone', 5);
    if (wave >= 1) add('weaver', 3);
    if (wave >= 2) add('pulsar', 2 + Math.min(3, wave - 1));
    if (wave >= 3) add('splitter', 1 + Math.min(2, Math.floor((wave - 2) / 2)));
    if (wave >= 4) add('reaper', 1);
    return table[Math.floor(Math.random() * table.length)];
  }

  _spawnEnemy() {
    const type = this._pickType(this.state.wave);
    // Spawn just off a random edge.
    const m = 30;
    const w = this.bounds.w;
    const h = this.bounds.h;
    const side = Math.floor(Math.random() * 4);
    let x;
    let y;
    if (side === 0) { x = Math.random() * w; y = -m; }
    else if (side === 1) { x = w + m; y = Math.random() * h; }
    else if (side === 2) { x = Math.random() * w; y = h + m; }
    else { x = -m; y = Math.random() * h; }
    this.enemies.push(new Enemy(type, x, y, this.state.wave));
  }

  update(dt, input, mouse) {
    const s = this.state;
    const p = this.player;

    // Wave banner fade.
    if (s.waveBannerTimer > 0) s.waveBannerTimer -= dt;
    if (s.waveBannerTimer <= 0) s.waveBanner = '';

    // Combo decays after a quiet spell.
    if (s.combo > 1) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.combo = 1;
    }

    // Player movement + aiming.
    const move = input.moveVector();
    const aimAngle = Math.atan2(mouse.y - p.y, mouse.x - p.x);
    p.update(dt, move, aimAngle, input.firing, this.bounds);

    // Firing.
    if (input.firing && p.cooldown <= 0 && p.alive) {
      p.cooldown = FIRE_COOLDOWN;
      const mx = p.x + Math.cos(p.angle) * 18;
      const my = p.y + Math.sin(p.angle) * 18;
      const jx = (Math.random() - 0.5) * 1.5;
      const jy = (Math.random() - 0.5) * 1.5;
      this.bullets.push(new Bullet(mx, my, Math.cos(p.angle) * BULLET_SPEED + jx, Math.sin(p.angle) * BULLET_SPEED + jy, 4, '#aef4ff', 'player', 1.6));
      this.audio.shoot();
    }

    // Enemies move and (some) fire back.
    for (const e of this.enemies) {
      const shots = e.update(dt, p, this.bounds);
      for (const b of shots) {
        this.ebullets.push(b);
        this.audio.enemyShot();
      }
    }

    // Bullets.
    for (const b of this.bullets) b.update(dt);
    for (const b of this.ebullets) b.update(dt);
    this._reapBullets();

    this._collide(dt);

    // Spawning.
    if (this.toSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = Math.max(0.32, 0.85 - this.state.wave * 0.035);
        this._spawnEnemy();
        this.toSpawn--;
      }
    }

    // Wave cleared?
    if (this.toSpawn === 0 && this.enemies.length === 0 && this.ebullets.length === 0 && p.alive) {
      const bonus = 50 * this.state.wave;
      this.state.score += bonus;
      this.particles.popup(p.x, p.y - 24, 'WAVE BONUS +' + bonus, '#ffd66b');
      this.startWave(this.state.wave + 1);
      this.audio.waveStart();
    }
  }

  _reapBullets() {
    const keep = (list) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        if (b.life <= 0 || b.x < -40 || b.x > this.bounds.w + 40 || b.y < -40 || b.y > this.bounds.h + 40) {
          list.splice(i, 1);
        }
      }
    };
    keep(this.bullets);
    keep(this.ebullets);
  }

  _collide(dt) {
    const p = this.player;
    const s = this.state;

    // Player bullets vs enemies.
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies[ei];
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d < e.radius + b.r) {
          this.bullets.splice(bi, 1);
          const dead = e.hit(1);
          this.particles.burst(b.x, b.y, e.cfg.color, 6, 180, 0.35);
          if (dead) this._killEnemy(ei);
          break;
        }
      }
    }

    // Anything touching the player.
    if (p.alive && p.invuln <= 0) {
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies[ei];
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius) {
          this._hitPlayer();
          break;
        }
      }
      if (p.alive && p.invuln <= 0) {
        for (const b of this.ebullets) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.radius) {
            this._hitPlayer();
            break;
          }
        }
      }
    }
  }

  _killEnemy(index) {
    const e = this.enemies[index];
    this.enemies.splice(index, 1);
    // Close kills pay double: staying near the threat is the risk that scores.
    const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
    const nearBonus = dist < 110 ? 2 : 1;
    const gained = e.cfg.points * this.state.combo * nearBonus;
    this.state.score += gained;
    this.particles.burst(e.x, e.y, e.cfg.color, 26, 260, 0.55);
    this.particles.ring(e.x, e.y, e.cfg.color, 12, 220);
    this.particles.popup(e.x, e.y - 12, '+' + gained, e.cfg.color);
    this.particles.addShake(e.type === 'reaper' ? 10 : 4);
    this.audio.explode(e.type === 'reaper' || e.type === 'splitter');

    // Combo: each kill chains, and a splitter spawns two drones.
    if (this.state.combo < COMBO_MAX) this.state.combo += 1;
    this.state.comboTimer = COMBO_WINDOW;
    if (this.state.combo > 1) this.audio.combo(this.state.combo);

    if (e.type === 'splitter') {
      for (let i = 0; i < 2; i++) {
        const d = new Enemy('drone', e.x + (Math.random() - 0.5) * 20, e.y + (Math.random() - 0.5) * 20, this.state.wave);
        this.enemies.push(d);
      }
    }
  }

  _hitPlayer() {
    const p = this.player;
    this.state.lives -= 1;
    this.state.combo = 1;
    p.invuln = PLAYER_INVULN;
    p.vx = 0;
    p.vy = 0;
    this.particles.burst(p.x, p.y, '#35e6ff', 30, 300, 0.6);
    this.particles.addShake(14);
    this.audio.hit();
    if (this.state.lives <= 0) {
      p.alive = false;
      if (this.onDeath) this.onDeath(this.state);
    }
  }

  draw(ctx) {
    // Before the first reset the world is empty (the menu screen), so the player is null.
    if (this.player) {
      for (const b of this.ebullets) b.draw(ctx);
      for (const e of this.enemies) e.draw(ctx);
      for (const b of this.bullets) b.draw(ctx);
      if (this.player.alive) this.player.draw(ctx);
    }
  }
}
