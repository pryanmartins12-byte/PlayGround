export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 820;
    this.moveX = 0;
    this.moveY = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.attackHeld = false;
    this.aim = false;
    this.aimToggle = false;
    this.run = false;
    this.pressed = { jump: false, enter: false, attack: false, horn: false, interact: false };
    this.joystick = { active: false, id: null, x: 0, y: 0 };
    this.drag = { active: false, id: null, x: 0, y: 0 };
    this.locked = false;
    this.sensitivity = 0.0022;
    this.bindKeyboard();
    this.bindMouse();
    this.bindTouch();
    this.bindButtons();
  }

  bindKeyboard() {
    addEventListener('keydown', (e) => {
      if (e.repeat) {
        this.keys.add(e.code);
        return;
      }
      this.keys.add(e.code);
      if (e.code === 'Space') { this.pressed.jump = true; e.preventDefault(); }
      if (e.code === 'KeyF' || e.code === 'KeyE') { this.pressed.enter = true; }
      if (e.code === 'KeyH') this.pressed.horn = true;
      if (e.code === 'KeyQ') this.pressed.interact = true;
      if (e.code === 'KeyM') this.pressed.mute = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.attackHeld = false; this.run = false; });
  }

  bindMouse() {
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.mobile) return;
      if (e.button === 0) {
        if (!this.locked) {
          this.canvas.requestPointerLock?.();
        }
        this.attackHeld = true;
        this.pressed.attack = true;
      }
      if (e.button === 2) {
        this.aim = true;
      }
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.attackHeld = false;
      if (e.button === 2) this.aim = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
    });
    addEventListener('mousemove', (e) => {
      if (this.locked) {
        this.lookX += e.movementX * this.sensitivity;
        this.lookY += e.movementY * this.sensitivity;
      }
    });
  }

  bindTouch() {
    const zone = document.getElementById('stick-zone');
    const base = document.getElementById('stick-base');
    const knob = document.getElementById('stick-knob');
    if (!zone) return;
    const updateStick = (e) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const max = rect.width * 0.4;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.joystick.x = dx / max;
      this.joystick.y = dy / max;
      this.moveX = this.joystick.x;
      this.moveY = -this.joystick.y;
    };
    zone.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      this.joystick.active = true;
      this.joystick.id = e.pointerId;
      zone.setPointerCapture?.(e.pointerId);
      updateStick(e);
    });
    zone.addEventListener('pointermove', (e) => {
      if (!this.joystick.active || e.pointerId !== this.joystick.id) return;
      e.preventDefault();
      updateStick(e);
    });
    const end = (e) => {
      if (e.pointerId !== this.joystick.id) return;
      this.joystick.active = false;
      this.joystick.id = null;
      this.moveX = 0;
      this.moveY = 0;
      this.joystick.x = 0;
      this.joystick.y = 0;
      knob.style.transform = 'translate(-50%,-50%)';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.mobile) return;
      if (e.target !== this.canvas) return;
      this.drag.active = true;
      this.drag.id = e.pointerId;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.drag.active || e.pointerId !== this.drag.id) return;
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.lookX += dx * 0.0045;
      this.lookY += dy * 0.0045;
    });
    const endDrag = (e) => {
      if (e.pointerId === this.drag.id) this.drag.active = false;
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  bindButtons() {
    document.querySelectorAll('.tbtn').forEach((btn) => {
      const action = btn.dataset.action;
      const down = (e) => {
        e.preventDefault();
        btn.classList.add('on');
        if (action === 'attack') { this.attackHeld = true; this.pressed.attack = true; }
        if (action === 'aim') { this.aimToggle = !this.aimToggle; this.aim = this.aimToggle; btn.classList.toggle('on', this.aimToggle); }
        if (action === 'run') this.run = true;
        if (action === 'jump') this.pressed.jump = true;
        if (action === 'enter') this.pressed.enter = true;
      };
      const up = (e) => {
        e.preventDefault();
        if (action !== 'aim') btn.classList.remove('on');
        if (action === 'attack') this.attackHeld = false;
        if (action === 'run') this.run = false;
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', (e) => { if (e.buttons === 0) return; up(e); });
    });
  }

  consume(action) {
    const v = this.pressed[action];
    this.pressed[action] = false;
    return v;
  }

  get forward() {
    return (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) + this.moveY;
  }

  get strafe() {
    return (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) + this.moveX;
  }

  get sprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.run;
  }

  get braking() {
    return this.keys.has('Space') && !this.mobile;
  }

  get look() {
    const x = this.lookX;
    const y = this.lookY;
    this.lookX = 0;
    this.lookY = 0;
    return { x, y };
  }

  setMobileVisible(v) {
    this.mobile = v;
  }
}
