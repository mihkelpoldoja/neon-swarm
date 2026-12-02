// entities.js — the game's actors: the Player ship, enemy types, and bullets. Each class
// owns its own update (movement / behaviour) and draw (neon vector shapes). Collision and
// spawning decisions live in world.js; here we only say how a thing moves and looks.

export const ENEMY_TYPES = {
  drone:   { radius: 14, hp: 1, speed: 92,  points: 10, color: '#ff4fd8', glow: '#ff2ab0' },
  weaver:  { radius: 16, hp: 1, speed: 118, points: 20, color: '#ffb020', glow: '#ff8c00' },
  pulsar:  { radius: 18, hp: 2, speed: 70,  points: 30, color: '#4dff88', glow: '#18ff5e' },
  splitter:{ radius: 26, hp: 4, speed: 46,  points: 40, color: '#b26bff', glow: '#8e2bff' },
  reaper:  { radius: 34, hp: 12, speed: 30, points: 150, color: '#ff5a5a', glow: '#ff2020' },
};

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.radius = 13;
    this.speed = 265;
    this.cooldown = 0;
    this.invuln = 0;
    this.alive = true;
    this.thrust = 0;
  }

  update(dt, move, aimAngle, firing, bounds) {
    // Smooth, responsive motion: accelerate toward the desired velocity.
    const targetX = move.x * this.speed;
    const targetY = move.y * this.speed;
    const k = Math.min(1, dt * 14);
    this.vx += (targetX - this.vx) * k;
    this.vy += (targetY - this.vy) * k;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Keep inside the arena.
    const m = this.radius + 2;
    if (this.x < m) { this.x = m; this.vx = Math.max(0, this.vx); }
    if (this.x > bounds.w - m) { this.x = bounds.w - m; this.vx = Math.min(0, this.vx); }
    if (this.y < m) { this.y = m; this.vy = Math.max(0, this.vy); }
    if (this.y > bounds.h - m) { this.y = bounds.h - m; this.vy = Math.min(0, this.vy); }

    this.angle = aimAngle;
    this.cooldown -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    this.thrust = (move.x !== 0 || move.y !== 0) ? 1 : 0;
  }

  draw(ctx) {
    // Blink while invulnerable.
    if (this.invuln > 0 && Math.floor(this.invuln * 14) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.shadowColor = '#35e6ff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#35e6ff';
    ctx.strokeStyle = '#dffaff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export class Bullet {
  constructor(x, y, vx, vy, r, color, owner, life) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.r = r;
    this.color = color;
    this.owner = owner;
    this.life = life;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Enemy keeps a per-type behaviour: drone chases, weaver weaves, pulsar holds range and
// fires, splitter advances and splits, reaper is a slow tank that fires rings. update()
// returns an array of newly fired enemy bullets (empty when the type does not fire now).
export class Enemy {
  constructor(type, x, y, wave) {
    const cfg = ENEMY_TYPES[type];
    this.type = type;
    this.cfg = cfg;
    this.x = x;
    this.y = y;
    this.angle = Math.random() * Math.PI * 2;
    this.phase = Math.random() * Math.PI * 2;
    this.radius = cfg.radius;
    this.hp = cfg.hp;
    this.wave = wave;
    this.speed = cfg.speed * (1 + (wave - 1) * 0.06);
    this.fireCooldown = 1.2 + Math.random() * 0.8;
    this.flash = 0;
    this.time = 0;
  }

  hit(damage) {
    this.hp -= damage;
    this.flash = 0.08;
    return this.hp <= 0;
  }

  update(dt, player, bounds) {
    this.flash -= dt;
    this.fireCooldown -= dt;
    this.time += dt;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    let vx = 0;
    let vy = 0;
    const bullets = [];

    if (this.type === 'drone') {
      vx = ux * this.speed;
      vy = uy * this.speed;
    } else if (this.type === 'weaver') {
      // Sine-wave strafe perpendicular to the line to the player.
      const px = -uy;
      const py = ux;
      const wobble = Math.sin(this.time * 4 + this.phase) * 130;
      vx = ux * this.speed + px * wobble;
      vy = uy * this.speed + py * wobble;
    } else if (this.type === 'pulsar') {
      const target = 250;
      const pull = dist > target ? this.speed : (dist < target - 40 ? -this.speed : 0);
      vx = ux * pull;
      vy = uy * pull;
      if (this.fireCooldown <= 0 && dist < 420) {
        this.fireCooldown = 1.7 - Math.min(0.7, this.wave * 0.04);
        const bs = 240;
        bullets.push(new Bullet(this.x, this.y, ux * bs, uy * bs, 5, '#4dff88', 'enemy', 3.5));
      }
    } else if (this.type === 'splitter') {
      vx = ux * this.speed;
      vy = uy * this.speed;
    } else if (this.type === 'reaper') {
      // Hover toward the player, firing radial rings.
      vx = ux * this.speed;
      vy = uy * this.speed;
      if (this.fireCooldown <= 0) {
        this.fireCooldown = 2.0;
        const n = 10;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + this.angle;
          const bs = 170;
          bullets.push(new Bullet(this.x, this.y, Math.cos(a) * bs, Math.sin(a) * bs, 6, '#ff5a5a', 'enemy', 4));
        }
      }
    }

    this.angle += dt * (this.type === 'pulsar' ? 1.6 : 1.1);
    this.x += vx * dt;
    this.y += vy * dt;
    // Soft arena bounds: enemies hover at the edge rather than vanishing.
    const m = this.radius;
    this.x = Math.max(m, Math.min(bounds.w - m, this.x));
    this.y = Math.max(m, Math.min(bounds.h - m, this.y));
    return bullets;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const col = this.flash > 0 ? '#ffffff' : this.cfg.color;
    const glow = this.cfg.glow;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 16;
    ctx.fillStyle = col;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.5;

    ctx.rotate(this.angle);
    if (this.type === 'drone') {
      this._poly(ctx, [[15, 0], [-9, -9], [-4, 0], [-9, 9]]);
    } else if (this.type === 'weaver') {
      this._poly(ctx, [[0, -14], [13, 0], [0, 14], [-13, 0]]);
    } else if (this.type === 'pulsar') {
      ctx.beginPath();
      ctx.rect(-12, -12, 24, 24);
      ctx.fill();
      ctx.stroke();
    } else if (this.type === 'splitter') {
      this._poly(ctx, [[0, -24], [21, -12], [21, 12], [0, 24], [-21, 12], [-21, -12]]);
    } else if (this.type === 'reaper') {
      this._poly(ctx, [[0, -30], [28, -9], [18, 24], [-18, 24], [-28, -9]]);
    }
    // Small centre dot so every enemy reads as a "target".
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}


