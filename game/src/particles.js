// particles.js — visual juice: a pooled particle system, a decaying screen-shake offset,
// and floating score popups. Particles are drawn as additive glowing dots and sparks.

const MAX_PARTICLES = 1200;

export class Particles {
  constructor() {
    this.list = [];
    this.popups = [];
    this.shake = 0; // current shake magnitude, decays each frame
  }

  clear() {
    this.list.length = 0;
    this.popups.length = 0;
    this.shake = 0;
  }

  addShake(amount) {
    this.shake = Math.min(22, this.shake + amount);
  }

  burst(x, y, color, count, speed, life) {
    for (let i = 0; i < count; i++) {
      if (this.list.length >= MAX_PARTICLES) break;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.3 + Math.random() * 0.7);
      this.list.push({
        x, y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: life * (0.5 + Math.random() * 0.5),
        maxLife: life,
        size: 1.5 + Math.random() * 2.5,
        color,
      });
    }
  }

  ring(x, y, color, radius, count, speed) {
    for (let i = 0; i < count; i++) {
      if (this.list.length >= MAX_PARTICLES) break;
      const angle = (i / count) * Math.PI * 2;
      this.list.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.4,
        maxLife: 0.4,
        size: 2.5,
        color,
      });
    }
  }

  popup(x, y, text, color) {
    this.popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  update(dt) {
    this.shake *= Math.pow(0.001, dt); // fast exponential decay
    if (this.shake < 0.05) this.shake = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.list[i] = this.list[this.list.length - 1];
        this.list.pop();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.02, dt);
      p.vy *= Math.pow(0.02, dt);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.y -= 26 * dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
  }

  offset() {
    if (this.shake <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() * 2 - 1) * this.shake,
      y: (Math.random() * 2 - 1) * this.shake,
    };
  }

  draw(ctx) {
    // Particles: additive glow dots.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Popups: crisp text, no additive blending.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
    for (const p of this.popups) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
  }
}
