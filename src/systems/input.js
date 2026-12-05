export class InputController {
  constructor(canvas, sensitivity = 0.9) {
    this.canvas = canvas;
    this.mode = 'desktop';
    this.sensitivity = sensitivity;
    this.invertY = false;
    this.keys = new Set();
    this.touches = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.pointerLocked = false;
    this.actions = { interact: false, flashlight: false, inventory: false, pause: false, crouch: false, run: false };
    this.onLook = null;
    this._bind();
  }
  setMode(mode) {
    this.mode = mode === 'mobile' ? 'mobile' : 'desktop';
    this._clearHeldInput();
    const controls = document.getElementById('mobile-controls');
    controls?.classList.toggle('active', this.mode === 'mobile');
    controls?.classList.toggle('hidden', this.mode !== 'mobile');
  }
  _bind() {
    window.addEventListener('keydown', e => {
      if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'KeyE') this.actions.interact = true;
      if (e.code === 'KeyF') this.actions.flashlight = true;
      if (e.code === 'KeyI') this.actions.inventory = true;
      if (e.code === 'Escape') this.actions.pause = true;
      if (e.code === 'ControlLeft' || e.code === 'ControlRight') this.actions.crouch = true;
      if (e.code === 'KeyC' && !this.keys.has('ControlLeft') && !this.keys.has('ControlRight')) this.actions.crouch = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.actions.run = true;
    });
    window.addEventListener('keyup', e => {
      this.keys.delete(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.actions.run = false;
    });
    document.addEventListener('pointerlockchange', () => { this.pointerLocked = document.pointerLockElement === this.canvas; });
    window.addEventListener('blur', () => this._clearHeldInput());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this._clearHeldInput(); });
    window.addEventListener('mousemove', e => {
      if (this.mode !== 'desktop' || !this.pointerLocked) return;
      this.yaw -= e.movementX * 0.0022 * this.sensitivity;
      this.pitch -= e.movementY * 0.0022 * this.sensitivity * (this.invertY ? -1 : 1);
      this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch));
      this.onLook?.(this.yaw, this.pitch);
    });
    const pad = document.getElementById('touch-look');
    let lastX = 0, lastY = 0;
    pad?.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); lastX = e.clientX; lastY = e.clientY; });
    pad?.addEventListener('pointermove', e => {
      if (!e.buttons || this.mode !== 'mobile') return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      this.yaw -= dx * 0.006 * this.sensitivity;
      this.pitch -= dy * 0.006 * this.sensitivity * (this.invertY ? -1 : 1);
      this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch));
      this.onLook?.(this.yaw, this.pitch);
    });
    document.querySelectorAll('[data-move]').forEach(button => {
      const code = ({forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD'})[button.dataset.move];
      button.addEventListener('pointerdown', e => { e.preventDefault(); this.keys.add(code); button.setPointerCapture(e.pointerId); });
      ['pointerup','pointercancel','lostpointercapture'].forEach(type => button.addEventListener(type, () => this.keys.delete(code)));
    });
    document.querySelectorAll('[data-action]').forEach(button => {
      const action = button.dataset.action;
      button.addEventListener('pointerdown', e => {
        e.preventDefault();
        button.setPointerCapture?.(e.pointerId);
        if (action === 'interact') this.actions.interact = true;
        if (action === 'flashlight') this.actions.flashlight = true;
        if (action === 'inventory') this.actions.inventory = true;
        if (action === 'crouch') this.actions.crouch = !this.actions.crouch;
        if (action === 'run') this.actions.run = true;
      });
      ['pointerup','pointercancel','lostpointercapture'].forEach(type => button.addEventListener(type, () => { if (action === 'run') this.actions.run = false; }));
    });
  }
  _clearHeldInput() {
    this.keys.clear();
    this.touches.clear();
    for (const action of Object.keys(this.actions)) this.actions[action] = false;
  }
  requestLock() { if (this.mode === 'desktop' && !this.pointerLocked) this.canvas.requestPointerLock?.(); }
  movement() {
    const forward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    return { forward, strafe, moving: Boolean(forward || strafe) };
  }
  consume(name) { const value = Boolean(this.actions[name]); this.actions[name] = false; return value; }
}