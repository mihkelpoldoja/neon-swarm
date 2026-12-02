// main.js — entry point and game loop for Neon Swarm. It wires the input, audio, particles,
// renderer and world together and runs the three states (menu, playing, game over). It also
// applies the ?shot= debug scenes so the game can be screenshotted deterministically.

import { Input } from './input.js';
import { AudioFX } from './audio.js';
import { Particles } from './particles.js';
import { Renderer } from './render.js';
import { World } from './world.js';
import { applyShot } from './demo.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input();
const audio = new AudioFX();
const particles = new Particles();
const renderer = new Renderer();
const world = new World(audio, particles);

let W = 0;
let H = 0;
let mode = 'menu'; // 'menu' | 'playing' | 'over'
let best = loadBest();
let overCooldown = 0;
let last = performance.now();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderer.initStars(W, H);
  world.bounds = { w: W, h: H };
}

function loadBest() {
  try {
    const v = parseInt(localStorage.getItem('neon-swarm-best') || '0', 10);
    return Number.isFinite(v) ? v : 0;
  } catch (e) {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem('neon-swarm-best', String(value));
  } catch (e) {
    /* storage may be unavailable; the game still plays */
  }
}

function startGame() {
  audio.unlock();
  world.reset(W, H, 1);
  mode = 'playing';
  audio.start();
}

function endGame(state) {
  mode = 'over';
  overCooldown = 0.6;
  audio.gameOver();
  if (state.score > best) {
    best = state.score;
    state.newBest = true;
    saveBest(best);
  }
}

function inRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function goToMenu() {
  world.clearScene();
  particles.clear();
  mode = 'menu';
}

function update(dt) {
  if (input.mutePressed) {
    if (audio.toggleMute()) { /* muted */ }
  }

  if (mode === 'menu') {
    if (input.consume('Space') || input.consume('Enter') || input.consumeClick()) {
      startGame();
    }
  } else if (mode === 'playing') {
    world.update(dt, input, input.mouse);
  } else if (mode === 'over') {
    if (overCooldown > 0) overCooldown -= dt;
    if (overCooldown <= 0) {
      if (input.consume('KeyR') || input.consume('Enter')) {
        startGame();
        return;
      }
      const click = input.consumeClick();
      if (click) {
        const b = renderer.gameOverButtons(W, H);
        if (inRect(click.x, click.y, b.yes)) startGame();
        else if (inRect(click.x, click.y, b.no)) goToMenu();
      }
    }
  }
}

function draw() {
  renderer.background(ctx, W, H);

  // Apply screen shake to the world, then draw entities and particles.
  const off = particles.offset();
  ctx.save();
  ctx.translate(off.x, off.y);
  world.draw(ctx);
  particles.draw(ctx);
  ctx.restore();

  if (mode === 'playing' || mode === 'over') {
    renderer.hud(ctx, W, world.state);
  }

  if (mode === 'menu') {
    renderer.overlay(ctx, W, H, 'NEON SWARM', 'Move: WASD / arrows   Aim: mouse   Fire: hold click or Space   ·   Press Space to start', '#35e6ff');
  } else if (mode === 'over') {
    renderer.gameOver(ctx, W, H, world.state, best, input.mouse);
  }
}

function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05; // clamp big pauses so nothing teleports
  if (dt < 0) dt = 0;

  update(dt);
  renderer.update(dt);
  particles.update(dt);
  draw();

  input.endFrame();
  requestAnimationFrame(frame);
}

// Boot.
resize();
window.addEventListener('resize', resize);

// Apply a debug screenshot scene before the first frame, if one was requested.
if (shot === 'play' || shot === 'action' || shot === 'end') {
  world.reset(W, H, 1);
  const result = applyShot(world, particles, shot, W, H);
  if (result === 'over') {
    mode = 'over';
    world.state.newBest = true;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
  } else {
    mode = 'playing';
  }
}

// Paint one frame synchronously so a headless screenshot, which captures the page right
// after load without advancing virtual time, always sees the game rendered.
draw();

requestAnimationFrame(frame);
