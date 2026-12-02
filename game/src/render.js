// render.js — everything drawn that is not an entity: the drifting starfield and neon grid,
// the HUD (score, wave, lives, combo), and the menu / game-over / pause overlays. It also
// owns the helper that gives shapes their neon glow.

export class Renderer {
  constructor() {
    this.stars = [];
    this.time = 0;
  }

  // Seed a fixed field of stars across an arena of the given size.
  initStars(w, h) {
    this.stars.length = 0;
    const count = Math.floor((w * h) / 6000);
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        z: 0.25 + Math.random() * 0.75,
        tw: Math.random() * Math.PI * 2,
      });
    }
  }

  update(dt) {
    this.time += dt;
  }

  // Draw the background: solid space, drifting stars, a soft vignette and a neon grid.
  background(ctx, w, h) {
    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, w, h);

    // Grid (subtle, parallax-free).
    ctx.save();
    ctx.strokeStyle = 'rgba(40, 80, 140, 0.16)';
    ctx.lineWidth = 1;
    const gap = 48;
    ctx.beginPath();
    for (let x = gap; x < w; x += gap) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = gap; y < h; y += gap) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
    ctx.restore();

    // Stars.
    ctx.save();
    for (const s of this.stars) {
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 1.4 + s.tw));
      ctx.globalAlpha = 0.35 * s.z * twinkle;
      ctx.fillStyle = '#cfe6ff';
      ctx.fillRect(s.x, s.y, s.z > 0.7 ? 2 : 1, s.z > 0.7 ? 2 : 1);
    }
    ctx.restore();
  }

  // The glow helper: stroke a path multiple times with a blur for a neon look.
  glow(ctx, color, blur, fn) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    fn();
    ctx.restore();
  }

  // HUD — score across the top, lives in the top-left, wave in the top-right, combo under score.
  hud(ctx, w, state) {
    ctx.save();
    ctx.textBaseline = 'top';

    // Score, centred.
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#eaffff';
    ctx.shadowColor = '#35e6ff';
    ctx.shadowBlur = 14;
    ctx.fillText(String(state.score).padStart(7, '0'), w / 2, 12);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(180, 220, 240, 0.75)';
    ctx.fillText('SCORE', w / 2, 50);

    // Combo, under the score.
    if (state.combo > 1) {
      const hue = Math.min(60, 120 + state.combo * 12);
      ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = `hsl(${hue}, 95%, 65%)`;
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 10;
      ctx.fillText('x' + state.combo + ' COMBO', w / 2, 66);
      ctx.shadowBlur = 0;
    }

    // Lives, top-left.
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(180, 220, 240, 0.75)';
    ctx.fillText('LIVES', 16, 14);
    for (let i = 0; i < state.lives; i++) {
      this.drawShipIcon(ctx, 20 + i * 22, 34, '#35e6ff');
    }

    // Wave, top-right.
    ctx.textAlign = 'right';
    ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffd66b';
    ctx.shadowColor = '#ffb020';
    ctx.shadowBlur = 10;
    ctx.fillText('WAVE ' + state.wave, w - 18, 18);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(255, 214, 107, 0.7)';
    ctx.fillText(state.waveBanner ? state.waveBanner : '', w - 18, 46);

    ctx.restore();
  }

  drawShipIcon(ctx, x, y, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.restore();
  }

  overlay(ctx, w, h, title, subtitle, color) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 8, 18, 0.62)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 28;
    ctx.fillText(title, w / 2, h / 2 - 44);
    ctx.shadowBlur = 0;

    ctx.font = '18px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(230, 245, 255, 0.92)';
    ctx.fillText(subtitle, w / 2, h / 2 + 26);
    ctx.restore();
  }

  gameOver(ctx, w, h, state, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 8, 18, 0.7)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 72px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ff5a7a';
    ctx.shadowColor = '#ff2244';
    ctx.shadowBlur = 30;
    ctx.fillText('GAME OVER', w / 2, h / 2 - 90);
    ctx.shadowBlur = 0;

    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#eaffff';
    ctx.fillText('FINAL SCORE  ' + state.score, w / 2, h / 2 - 8);
    ctx.font = '16px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(200, 225, 240, 0.9)';
    ctx.fillText('BEST  ' + best + (state.newBest ? '   (NEW BEST!)' : ''), w / 2, h / 2 + 34);

    ctx.font = '18px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#8be0ff';
    ctx.fillText('Reached wave ' + state.wave + '   ·   press R or click to restart', w / 2, h / 2 + 92);
    ctx.restore();
  }
}
