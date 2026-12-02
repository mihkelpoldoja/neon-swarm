// input.js — unified keyboard + mouse state for Neon Swarm.
// Keyboard drives movement (WASD / arrows) and a few actions (fire, pause, restart);
// the mouse drives aiming and shooting. Every read is a plain boolean or number, so the
// rest of the game never touches the DOM.

export class Input {
  constructor() {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, inside: false };
    this.justPressed = new Set();
    this.click = null; // the last left-click this frame, with its position
    this._listeners = [];

    const on = (target, type, fn, opts) => {
      target.addEventListener(type, fn, opts);
      this._listeners.push([target, type, fn, opts]);
    };

    on(window, 'keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.justPressed.add(e.code);
      // Keep Space from scrolling the page.
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    on(window, 'keyup', (e) => {
      this.keys.delete(e.code);
    });
    on(window, 'blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
    on(window, 'mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.inside = true;
    });
    on(window, 'mouseleave', () => {
      this.mouse.inside = false;
      this.mouse.down = false;
    });
    on(window, 'mousedown', (e) => {
      if (e.button === 0) {
        this.mouse.down = true;
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;
        this.click = { x: e.clientX, y: e.clientY };
      }
    });
    on(window, 'mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
    });
    // Ignore the context menu so right-clicks never interrupt play.
    on(window, 'contextmenu', (e) => e.preventDefault());
  }

  // Movement vector from WASD + arrows, normalised to length 1 at most.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  get firing() {
    return this.mouse.down || this.keys.has('Space') || this.keys.has('KeyJ') || this.keys.has('KeyZ');
  }

  get pausePressed() {
    return this.keys.has('KeyP') || this.keys.has('Escape');
  }

  get restartPressed() {
    return this.keys.has('KeyR');
  }

  get mutePressed() {
    return this.keys.has('KeyM');
  }

  // The last left-click of this frame, with its screen position, consumed once.
  consumeClick() {
    const c = this.click;
    this.click = null;
    return c;
  }

  // "Just pressed" edges, consumed once per frame.
  consume(code) {
    const had = this.justPressed.has(code);
    this.justPressed.delete(code);
    return had;
  }

  endFrame() {
    this.justPressed.clear();
  }

  destroy() {
    for (const [target, type, fn, opts] of this._listeners) {
      target.removeEventListener(type, fn, opts);
    }
    this._listeners.length = 0;
  }
}
