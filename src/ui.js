const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class UI {
  constructor() {
    this.el = {
      district: $('district'),
      borough: $('borough'),
      cash: $('cash'),
      clock: $('clock'),
      stars: [...document.querySelectorAll('#stars i')],
      objective: $('objective'),
      missionName: $('mission-name'),
      objText: $('obj-text'),
      objDistance: $('obj-distance'),
      subtitle: $('subtitle'),
      speaker: $('speaker'),
      line: $('line'),
      toast: $('toast'),
      prompt: $('prompt'),
      reticle: $('reticle'),
      health: $('health-bar'),
      armor: $('armor-bar'),
      stamina: $('stamina-bar'),
      weaponName: $('weapon-name'),
      ammo: $('ammo'),
      minimap: $('minimap'),
      zone: $('radar-zone'),
      loading: $('loading'),
      hints: $('hints'),
      sound: $('sound-toggle'),
      fps: $('fps'),
    };
    this.ctx = this.el.minimap.getContext('2d');
    this.subtitleTimer = 0;
    this.toastTimer = 0;
    this.lastPrompt = '';
    this.lastZone = '';
    this.missionPassed = null;
    this.damageFlash = document.createElement('div');
    Object.assign(this.damageFlash.style, {
      position: 'absolute', inset: '0', zIndex: '4', pointerEvents: 'none',
      background: 'radial-gradient(ellipse at center, transparent 38%, rgba(150,10,8,.55) 100%)',
      opacity: '0', transition: 'opacity .12s ease',
    });
    document.getElementById('app').appendChild(this.damageFlash);
    this.buildMissionBanner();
    this.el.minimap.width = 320;
    this.el.minimap.height = 320;
  }

  buildMissionBanner() {
    const b = document.createElement('div');
    b.id = 'mission-banner';
    b.innerHTML = '<div class="mb-kicker">MISSION PASSED</div><div class="mb-title">COUSIN, IT\'S ROMAN</div><div class="mb-cash">+$500</div>';
    document.getElementById('app').appendChild(b);
    const s = document.createElement('style');
    s.textContent = `
      #mission-banner{position:absolute;z-index:11;left:50%;top:34%;transform:translate(-50%,-50%) scale(.96);text-align:center;opacity:0;pointer-events:none;transition:opacity .35s,transform .35s;text-shadow:0 3px 18px #000}
      #mission-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
      .mb-kicker{font-size:12px;letter-spacing:7px;color:#e8bd62;margin-bottom:4px}
      .mb-title{font-size:clamp(24px,4vw,46px);font-weight:900;letter-spacing:3px;color:#f0ecdf;line-height:1}
      .mb-cash{font-size:20px;font-weight:800;letter-spacing:2px;color:#a9d38d;margin-top:8px}
      .mb-sub{font-size:10px;letter-spacing:3px;color:#b6b0a3;margin-top:10px}
    `;
    document.head.appendChild(s);
    this.banner = b;
  }

  hideLoading() {
    this.el.loading.classList.add('hidden');
  }

  setDistrict(name, borough) {
    if (this.lastZone === name) return;
    this.lastZone = name;
    this.el.district.textContent = name;
    this.el.borough.textContent = `${borough}, LIBERTY CITY`;
    this.el.zone.textContent = name;
    this.el.district.animate?.(
      [{ opacity: 0.25, transform: 'translateX(-4px)' }, { opacity: 1, transform: 'none' }],
      { duration: 320, easing: 'ease-out' }
    );
  }

  setCash(v) {
    this.el.cash.textContent = Math.max(0, Math.floor(v)).toLocaleString('en-US');
  }

  setWanted(n) {
    this.el.stars.forEach((s, i) => s.classList.toggle('on', i < n));
  }

  setHealth(v, max = 100) {
    this.el.health.style.width = `${clamp(v / max, 0, 1) * 100}%`;
  }

  setArmor(v, max = 50) {
    this.el.armor.style.width = `${clamp(v / max, 0, 1) * 100}%`;
  }

  setStamina(v, max = 100) {
    this.el.stamina.style.width = `${clamp(v / max, 0, 1) * 100}%`;
  }

  setWeapon(name, ammo, reserve) {
    this.el.weaponName.textContent = name;
    this.el.ammo.innerHTML = `<b>${ammo}</b> / ${reserve}`;
  }

  setObjective(name, text, distance = null) {
    this.el.missionName.textContent = name;
    this.el.objText.textContent = text;
    this.el.objDistance.textContent = distance === null ? '' : distance;
    this.el.objective.classList.remove('done');
  }

  setObjectiveDistance(distance) {
    if (distance === null) { this.el.objDistance.textContent = ''; return; }
    this.el.objDistance.textContent = distance < 1000 ? `${Math.round(distance)} M` : `${(distance / 1000).toFixed(1)} KM`;
  }

  subtitle(speaker, text, duration = 5) {
    this.el.speaker.textContent = speaker;
    this.el.line.textContent = text;
    this.el.subtitle.classList.add('show');
    this.subtitleTimer = duration;
  }

  toast(text, duration = 2.8) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    this.toastTimer = duration;
  }

  prompt(text, key = 'F') {
    if (this.lastPrompt === text) return;
    this.lastPrompt = text;
    if (!text) { this.el.prompt.classList.remove('show'); return; }
    this.el.prompt.innerHTML = `<kbd>${key}</kbd><span>${text}</span>`;
    this.el.prompt.classList.add('show');
  }

  reticle(on) {
    this.el.reticle.classList.toggle('show', on);
  }

  damage(amount = 1) {
    this.damageFlash.style.opacity = String(clamp(amount, 0, 1));
    clearTimeout(this._dmgT);
    this._dmgT = setTimeout(() => { this.damageFlash.style.opacity = '0'; }, 130);
  }

  missionPassed(title, cash, sub = '') {
    this.banner.querySelector('.mb-title').textContent = title;
    this.banner.querySelector('.mb-cash').textContent = cash > 0 ? `+$${cash.toLocaleString('en-US')}` : '';
    let extra = this.banner.querySelector('.mb-sub');
    if (!extra) {
      extra = document.createElement('div');
      extra.className = 'mb-sub';
      this.banner.appendChild(extra);
    }
    extra.textContent = sub;
    this.banner.classList.add('show');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => this.banner.classList.remove('show'), 3600);
  }

  setFps(v) {
    this.el.fps.textContent = `${v.toFixed(0)} FPS · WEBGL`;
  }

  setSound(on) {
    this.el.sound.textContent = on ? 'SOUND ON' : 'SOUND OFF';
  }

  fadeHints() {
    this.el.hints.classList.add('fade');
  }

  update(dt) {
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.el.subtitle.classList.remove('show');
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.remove('show');
    }
  }

  drawMap(city, player, marker, blips = [], extra = {}) {
    const ctx = this.ctx;
    const S = 320;
    const worldScale = 640 / 420;
    const viewRadius = 78;
    const sw = viewRadius * 2 * worldScale;
    const sx = (player.x + 210) * worldScale - sw / 2;
    const sy = (player.z + 210) * worldScale - sw / 2;
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#182022';
    ctx.fillRect(0, 0, S, S);
    ctx.drawImage(city.mapCanvas, sx, sy, sw, sw, 0, 0, S, S);
    // grid vignette
    const vg = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S / 2);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, S, S);

    const toScreen = (x, z) => {
      const px = (x - player.x) / (viewRadius * 2) * S + S / 2;
      const py = (z - player.z) / (viewRadius * 2) * S + S / 2;
      return [px, py];
    };
    // street direction ticks
    ctx.strokeStyle = 'rgba(238,232,214,.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S / 2 - 8, 0, Math.PI * 2);
    ctx.stroke();

    for (const b of blips) {
      let [x, y] = toScreen(b.x, b.z);
      const dx = x - S / 2;
      const dy = y - S / 2;
      const dist = Math.hypot(dx, dy);
      const max = S / 2 - 18;
      const edge = dist > max;
      if (edge) {
        x = S / 2 + dx / dist * max;
        y = S / 2 + dy / dist * max;
      }
      if (b.kind === 'mission') {
        ctx.save();
        ctx.translate(x, y);
        if (edge) ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
        ctx.fillStyle = '#e9bd5f';
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,20,20,.8)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (b.kind === 'police') {
        ctx.fillStyle = '#5f8cff';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d8e2ff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (b.kind === 'enemy') {
        ctx.fillStyle = '#d34537';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'car') {
        ctx.fillStyle = '#9ac7c9';
        ctx.fillRect(x - 3, y - 3, 6, 6);
      }
    }

    // player arrow
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(Math.PI - player.yaw);
    ctx.fillStyle = '#f2eee3';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(8, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // camera cone
    if (extra.cameraYaw !== undefined) {
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.rotate(Math.PI - extra.cameraYaw);
      const g = ctx.createLinearGradient(0, 0, 0, -58);
      g.addColorStop(0, 'rgba(240,232,208,.22)');
      g.addColorStop(1, 'rgba(240,232,208,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-32, -54);
      ctx.lineTo(32, -54);
      ctx.lineTo(4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // border ticks
    ctx.strokeStyle = 'rgba(230,224,208,.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S / 2 - 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}
