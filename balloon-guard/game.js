(function () {
  'use strict';

  class BalloonGuardGame {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.W = 360;
      this.H = 640;
      this.dpr = 1;
      this.state = 'menu';
      this.animationFrame = null;
      this.lastTime = 0;
      this.score = 0;
      this.waves = 0;
      this.elapsedSec = 0;
      this._secAcc = 0;
      this.spawnTimer = 0;
      this.obstacles = [];
      this.powerups = [];
      this.particles = [];
      this.stars = Array.from({ length: 28 }, () => ({ x: Math.random(), y: Math.random(), s: 1 + Math.random() * 2 }));
      this.shake = 0;
      this.bigShieldTimer = 0;
      this.combo = 0;
      this.comboTimer = 0;
      this.fireShieldTimer = 0;
      this.balloon = { x: 180, y: 500, r: 17, sway: 0 };
      this.shield = { x: 180, y: 390, prevX: 180, prevY: 390, vx: 0, vy: 0, baseR: 22, r: 22 };
      this.settings = { sfxVol: 0.8, haptics: true, reducedMotion: false, sensitivity: 1.0, shieldSize: 'normal' };
      this.onScoreChange = null;
      this.onWaveChange = null;
      this.onPaused = null;
      this.onResumed = null;
      this.onQuit = null;
      this.onGameOver = null;
      this._audioCtx = null;
      this._boundMove = this._onPointerMove.bind(this);
      this._boundDown = this._onPointerDown.bind(this);
      this._boundKey = this._onKeyDown.bind(this);
      this._boundResize = this.resize.bind(this);
    }

    setSettings(s) {
      Object.assign(this.settings, s || {});
      const map = { small: 17, normal: 22, large: 28 };
      this.shield.baseR = map[this.settings.shieldSize] || 22;
      this.shield.r = this.bigShieldTimer > 0 ? this.shield.baseR * 1.65 : this.shield.baseR;
    }

    _beep(freq, dur, type) {
      if (!this.settings.sfxVol || this.settings.sfxVol <= 0) return;
      try {
        if (!this._audioCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this._audioCtx = new AC();
        }
        if (!this._audioCtx) return;
        const ctx = this._audioCtx;
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.14 * this.settings.sfxVol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch (e) {}
    }

    _vibrate(ms) {
      if (this.settings.haptics && navigator.vibrate) {
        try { navigator.vibrate(ms); } catch (e) {}
      }
    }

    attach(canvas) {
      this.detach();
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', this._boundResize);
      window.addEventListener('keydown', this._boundKey);
      canvas.addEventListener('pointermove', this._boundMove);
      canvas.addEventListener('pointerdown', this._boundDown);
    }

    detach() {
      if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
      window.removeEventListener('resize', this._boundResize);
      window.removeEventListener('keydown', this._boundKey);
      if (this.canvas) {
        this.canvas.removeEventListener('pointermove', this._boundMove);
        this.canvas.removeEventListener('pointerdown', this._boundDown);
      }
    }

    resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.W = Math.max(240, rect.width);
      this.H = Math.max(320, rect.height);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.balloon.x = this.W / 2;
      this.balloon.y = this.H * 0.8;
    }
    startPreview(canvas) {
      if (!canvas) return;
      this.attach(canvas);
      this.state = 'preview';
      this.obstacles = [];
      this.powerups = [];
      let t = 0;
      const step = () => {
        if (this.state !== 'preview') return;
        t += 0.025;
        this.balloon.x = this.W * 0.5 + Math.sin(t) * 26;
        this.balloon.y = this.H * 0.82 + Math.cos(t * 1.4) * 7;
        this.shield.x = this.W * 0.5 + Math.sin(t * 1.3) * 40;
        this.shield.y = this.H * 0.68 + Math.cos(t) * 9;
        this.draw();
        this.animationFrame = requestAnimationFrame(step);
      };
      this.animationFrame = requestAnimationFrame(step);
    }

    startGame() {
      this.score = 0;
      this.waves = 0;
      this.elapsedSec = 0;
      this._secAcc = 0;
      this.spawnTimer = 0.25;
      this.bigShieldTimer = 0;
      this.combo = 0;
      this.comboTimer = 0;
      this.fireShieldTimer = 0;
      this.shake = 0;
      this.obstacles = [];
      this.powerups = [];
      this.particles = [];
      this.balloon.x = this.W / 2;
      this.balloon.y = this.H * 0.8;
      this.shield.r = this.shield.baseR;
      this.shield.x = this.shield.prevX = this.W / 2;
      this.shield.y = this.shield.prevY = this.H * 0.62;
      this.shield.vx = 0;
      this.shield.vy = 0;
      if (this.onScoreChange) this.onScoreChange(0);
      if (this.onWaveChange) this.onWaveChange(0);
      this.state = 'playing';
      this.lastTime = performance.now();
      const step = (ts) => {
        if (this.state !== 'playing') return;
        const dt = Math.min((ts - this.lastTime) / 1000, 0.05);
        this.lastTime = ts;
        this.update(dt);
        this.draw();
        this.animationFrame = requestAnimationFrame(step);
      };
      this.animationFrame = requestAnimationFrame(step);
    }

    togglePause() {
      if (this.state === 'playing') {
        this.state = 'paused';
        if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
        if (this.onPaused) this.onPaused();
      } else if (this.state === 'paused') {
        this.state = 'playing';
        this.lastTime = performance.now();
        if (this.onResumed) this.onResumed();
        const step = (ts) => {
          if (this.state !== 'playing') return;
          const dt = Math.min((ts - this.lastTime) / 1000, 0.05);
          this.lastTime = ts;
          this.update(dt);
          this.draw();
          this.animationFrame = requestAnimationFrame(step);
        };
        this.animationFrame = requestAnimationFrame(step);
      }
    }

    _onPointerDown(e) {
      if (this.state === 'playing') this._moveShieldTo(e.clientX, e.clientY);
    }

    _onPointerMove(e) {
      if (this.state === 'playing') this._moveShieldTo(e.clientX, e.clientY);
    }

    _moveShieldTo(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sens = this.settings.sensitivity || 1.0;
      const cx = this.W / 2;
      let tx = cx + (clientX - rect.left - cx) * sens;
      let ty = clientY - rect.top;

      tx = Math.max(this.shield.r, Math.min(this.W - this.shield.r, tx));
      ty = Math.max(this.shield.r + 24, Math.min(this.H - this.shield.r, ty));

      const dx = tx - this.balloon.x;
      const dy = ty - this.balloon.y;
      const dist = Math.hypot(dx, dy);
      const minDist = this.balloon.r + this.shield.r + 8;

      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : 0;
        const ny = dist > 0.001 ? dy / dist : -1;
        tx = this.balloon.x + nx * minDist;
        ty = this.balloon.y + ny * minDist;
        this.balloon.vx = (this.balloon.vx || 0) - nx * 90;
      }

      this.shield.x = Math.max(this.shield.r, Math.min(this.W - this.shield.r, tx));
      this.shield.y = Math.max(this.shield.r + 24, Math.min(this.H - this.shield.r, ty));
    }

    _onKeyDown(e) {
      if (e.key === 'p' || e.key === 'P') this.togglePause();
      else if (e.key === 'Escape' && this.onQuit) this.onQuit();
    }

    _addBody(opts) {
      this.obstacles.push(Object.assign({
        x: this.W / 2, y: -40, r: 18, vx: 0, vy: 145,
        rot: 0, vrot: 0, mass: 1, color: '#ff5c8a', shape: 'circle', hit: false,
        orbitParent: null, orbitAngle: 0, orbitSpeed: 0, orbitDist: 0,
        pendulumCenter: null, pendulumAmp: 0, pendulumFreq: 0, pendulumPhase: 0,
        turretSide: 0, turretTimer: 0, turretFired: false, turretAim: 0
      }, opts));
      return this.obstacles[this.obstacles.length - 1];
    }

    _spawnWave() {
      const diff = 1 + Math.min(this.waves * 0.032, 2.2);
      const vy = (165 + Math.random() * 35) * diff;
      const type = Math.floor(Math.random() * 12);

      if (type === 0) {
        const cx = this.W * (0.35 + Math.random() * 0.3);
        const satCount = this.waves > 15 ? 6 : 4;
        const core = this._addBody({ x: cx, y: -75, r: 24, vy: vy * 0.85, vrot: 1.3 * diff, mass: 3.5, color: '#ff9f43', shape: 'hex' });
        for (let i = 0; i < satCount; i++) {
          this._addBody({
            x: cx, y: -75, r: 11, vy: vy * 0.85, mass: 0.7, color: '#feca57', shape: 'circle',
            orbitParent: core, orbitAngle: (i * Math.PI * 2) / satCount, orbitSpeed: 2.3 * Math.min(diff, 1.5), orbitDist: 56
          });
        }
      } else if (type === 1) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        this._addBody({
          x: this.W * 0.5, y: -50, r: 23, vy: vy * 0.9, vrot: dir * 3, mass: 2.5, color: '#ff5c8a', shape: 'hex',
          pendulumCenter: this.W * 0.5, pendulumAmp: this.W * 0.35, pendulumFreq: 2.3 * Math.min(diff, 1.5), pendulumPhase: dir > 0 ? 0 : Math.PI
        });
        this._addBody({
          x: this.W * 0.5, y: -125, r: 16, vy: vy * 0.9, mass: 1.2, color: '#feca57', shape: 'circle',
          pendulumCenter: this.W * 0.5, pendulumAmp: this.W * 0.35, pendulumFreq: 2.3 * Math.min(diff, 1.5), pendulumPhase: dir > 0 ? Math.PI : 0
        });
      } else if (type === 2) {
        this._addBody({ x: this.W * 0.27, y: -55, r: 42, vy: vy * 0.88, vrot: 2.4 * diff, mass: 2.4, color: '#a29bfe', shape: 'bar' });
        this._addBody({ x: this.W * 0.73, y: -55, r: 42, vy: vy * 0.88, vrot: -2.4 * diff, mass: 2.4, color: '#a29bfe', shape: 'bar' });
      } else if (type === 3) {
        const cx = this.W * (0.35 + Math.random() * 0.3);
        const r = 12;
        for (let row = 0; row < 5; row++) {
          for (let col = 0; col <= row; col++) {
            this._addBody({
              x: cx + (col - row / 2) * (r * 2.1),
              y: -30 - (4 - row) * (r * 1.85),
              r, vy, mass: 0.6, color: row === 4 ? '#facc15' : '#ff6b6b', shape: 'circle'
            });
          }
        }
      } else if (type === 4) {
        const cols = 6;
        const step = (this.W - 32) / cols;
        const hole = 1 + Math.floor(Math.random() * (cols - 2));
        for (let i = 0; i < cols; i++) {
          if (i === hole) continue;
          const isLock = i === hole - 1 || i === hole + 1;
          this._addBody({
            x: 16 + step * (i + 0.5), y: -35, r: step * 0.43, vy,
            mass: isLock ? 0.65 : 4.2, color: isLock ? '#38bdf8' : '#334155', shape: 'box'
          });
        }
      } else if (type === 5) {
        const count = 7;
        for (let i = 0; i < count; i++) {
          const t = (i / (count - 1)) - 0.5;
          this._addBody({
            x: this.W * 0.5 + t * (this.W * 0.74),
            y: -40 - Math.abs(t) * 95,
            r: 14, vx: t * 65 * diff, vy: vy * 1.05, vrot: t * 4, mass: 0.85, color: '#4ecdc4', shape: 'triangle'
          });
        }
      } else if (type === 6) {
        const side = Math.random() < 0.5 ? 0.25 : 0.75;
        this._addBody({ x: this.W * side, y: -45, r: 54, vy: vy * 0.9, vrot: 0, mass: 2.6, color: '#ff5c8a', shape: 'bar' });
        this._addBody({ x: this.W * (1 - side), y: -115, r: 54, vy: vy * 0.9, vrot: 0, mass: 2.6, color: '#54a0ff', shape: 'bar' });
      } else if (type === 7) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          this._addBody({
            x: this.W * 0.5 + Math.cos(a) * 55, y: -70 - i * 26,
            r: 14, vx: -Math.sin(a) * 85 * diff, vy: vy * 0.96, vrot: 3, mass: 0.85, color: '#feca57', shape: 'hex'
          });
        }
      } else if (type === 8) {
        for (let i = 0; i < 5; i++) {
          const left = i % 2 === 0;
          this._addBody({
            x: left ? 22 : this.W - 22, y: -30 - i * 48,
            r: 13, vx: (left ? 130 : -130) * diff, vy: vy * 1.12, vrot: left ? 5 : -5, mass: 0.75, color: '#fb7185', shape: 'triangle'
          });
        }
      } else if (type === 9) {
        const cx = this.W * 0.5;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this._addBody({
            x: cx + Math.cos(a) * 28, y: -75 + Math.sin(a) * 28,
            r: 12, vx: Math.cos(a) * 75 * diff, vy: vy * 0.92 + Math.sin(a) * 45, mass: 0.8, color: '#38bdf8', shape: 'circle'
          });
        }
      } else if (type === 10) {
        this._addBody({
          x: 34, y: -50, r: 26, vx: 55 * diff, vy: vy * 0.9,
          mass: 2.8, color: '#f97316', shape: 'turret', turretSide: 1, turretTimer: 2.0
        });
        this._addBody({
          x: this.W - 34, y: -50, r: 26, vx: -55 * diff, vy: vy * 0.9,
          mass: 2.8, color: '#f97316', shape: 'turret', turretSide: -1, turretTimer: 2.3
        });
      } else {
        const c1 = this._addBody({ x: this.W * 0.3, y: -65, r: 17, vy: vy * 0.9, mass: 2.0, color: '#a855f7', shape: 'hex' });
        const c2 = this._addBody({ x: this.W * 0.7, y: -65, r: 17, vy: vy * 0.9, mass: 2.0, color: '#a855f7', shape: 'hex' });
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3;
          this._addBody({ x: c1.x, y: c1.y, r: 9, vy: vy * 0.9, mass: 0.6, color: '#e879f9', shape: 'circle', orbitParent: c1, orbitAngle: ang, orbitSpeed: 2.8, orbitDist: 38 });
          this._addBody({ x: c2.x, y: c2.y, r: 9, vy: vy * 0.9, mass: 0.6, color: '#e879f9', shape: 'circle', orbitParent: c2, orbitAngle: ang, orbitSpeed: -2.8, orbitDist: 38 });
        }
      }

      if (this.waves > 12 && Math.random() < 0.45) {
        this._addBody({
          x: Math.random() < 0.5 ? 26 : this.W - 26,
          y: -140, r: 12, vx: (Math.random() - 0.5) * 90, vy: vy * 1.25, mass: 0.7, color: '#f43f5e', shape: 'triangle'
        });
      }

      if (this.waves > 0 && this.waves % 5 === 0) {
        this.powerups.push({
          x: 48 + Math.random() * (this.W - 96),
          y: -95, r: 16, vy: 125,
          type: Math.random() < 0.55 ? 'big' : 'blast'
        });
      const bombCount = this.waves > 10 && Math.random() < 0.4 ? 2 : 1;
      for (let b = 0; b < bombCount; b++) {
        this._addBody({
          x: this.W * (0.35 + Math.random() * 0.3),
          y: 20 + b * 35,
          r: 17,
          vy: vy * 0.85,
          mass: 0.6,
          color: '#1e293b',
          shape: 'bomb',
          armed: false
        });
      }

      }
    }

    _spawnParticles(x, y, color, count) {
      if (this.settings.reducedMotion) return;
      const n = count || 12;
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n + Math.random() * 0.3;
        const sp = 70 + Math.random() * 150;
        this.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.4, maxLife: 0.4, color
        });
      }
    }
    _explodeBomb(bomb) {
      if (bomb.exploded) return;
      bomb.exploded = true;
      this.shake = 16;
      this._beep(95, 0.32, 'sawtooth');
      this._vibrate(65);
      this._spawnParticles(bomb.x, bomb.y, '#ef4444', 28);
      this._spawnParticles(bomb.x, bomb.y, '#facc15', 18);

      const blastR = 165;
      let hitCount = 0;
      for (let k = this.obstacles.length - 1; k >= 0; k--) {
        const other = this.obstacles[k];
        if (other === bomb || other.exploded) continue;
        const d = Math.hypot(other.x - bomb.x, other.y - bomb.y);
        if (d < blastR + other.r) {
          other.exploded = true;
          hitCount++;
          this._spawnParticles(other.x, other.y, other.color, 10);
          this.obstacles.splice(k, 1);
        }
      }

      if (hitCount > 0) {
        this.score += hitCount * 35;
        if (this.onScoreChange) this.onScoreChange(this.score);
        if (this.fireShieldTimer <= 0) {
          this.combo = Math.min(10, this.combo + Math.min(hitCount, 2));
          this.comboTimer = 2.2;
          if (this.combo >= 10) this._triggerShockwave();
        }
      }
    }
    _triggerShockwave() {
      this.combo = 0;
      const blastR = 190;
      this.shockwave = { x: this.shield.x, y: this.shield.y, r: this.shield.r, maxR: blastR, alpha: 1.0 };
      this.shake = 7;
      this.score += 100;
      if (this.onScoreChange) this.onScoreChange(this.score);
      this._beep(420, 0.25, 'sine');
      this._vibrate(45);
      this._spawnParticles(this.shield.x, this.shield.y, '#38bdf8', 24);
      this._spawnParticles(this.shield.x, this.shield.y, '#ffffff', 14);

      for (const ob of this.obstacles) {
        const dx = ob.x - this.shield.x;
        const dy = ob.y - this.shield.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < blastR) {
          ob.hit = true;
          ob.orbitParent = null;
          ob.pendulumCenter = null;
          ob.isBullet = true;

          const nx = dx / d;
          const ny = dy / d;
          const power = 780 + (1 - d / blastR) * 420;
          ob.vx = nx * power;
          ob.vy = ny * power - 200;
          ob.vrot = (Math.random() - 0.5) * 14;

          if (ob.shape === 'bomb') ob.armed = true;
          this._spawnParticles(ob.x, ob.y, ob.color, 5);
        }
      }
    }

    update(dt) {
      this._secAcc += dt;
      if (this._secAcc >= 1) {
        this.elapsedSec += Math.floor(this._secAcc);
        this._secAcc %= 1;
        this.score += 5;
        if (this.onScoreChange) this.onScoreChange(this.score);
      }

      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
      if (this.bigShieldTimer > 0) {
        this.bigShieldTimer = Math.max(0, this.bigShieldTimer - dt);
        this.shield.r = this.bigShieldTimer > 0 ? this.shield.baseR * 1.65 : this.shield.baseR;
      }
      if (this.shockwave) {
        this.shockwave.r += 680 * dt;
        this.shockwave.alpha = Math.max(0, 1 - this.shockwave.r / this.shockwave.maxR);
        if (this.shockwave.r >= this.shockwave.maxR) this.shockwave = null;
      }

      this.balloon.sway += dt * 2.6;
      const targetBX = this.W / 2 + Math.sin(this.balloon.sway) * 8;
      this.balloon.vx = ((this.balloon.vx || 0) + (targetBX - this.balloon.x) * 18 * dt) * Math.pow(0.08, dt);
      this.balloon.x = Math.max(this.balloon.r + 8, Math.min(this.W - this.balloon.r - 8, this.balloon.x + this.balloon.vx * dt));

      const bdx = this.shield.x - this.balloon.x;
      const bdy = this.shield.y - this.balloon.y;
      const bdist = Math.hypot(bdx, bdy);
      const bMin = this.balloon.r + this.shield.r + 8;
      if (bdist < bMin) {
        const nx = bdist > 0.001 ? bdx / bdist : 0;
        const ny = bdist > 0.001 ? bdy / bdist : -1;
        this.shield.x = Math.max(this.shield.r, Math.min(this.W - this.shield.r, this.balloon.x + nx * bMin));
        this.shield.y = Math.max(this.shield.r + 24, Math.min(this.H - this.shield.r, this.balloon.y + ny * bMin));
      }

      this.shield.vx = (this.shield.x - this.shield.prevX) / (dt || 0.016);
      this.shield.vy = (this.shield.y - this.shield.prevY) / (dt || 0.016);
      this.shield.prevX = this.shield.x;
      this.shield.prevY = this.shield.y;

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnWave();
        this.waves += 1;
        this.score += 10;
        if (this.onWaveChange) this.onWaveChange(this.waves);
        if (this.onScoreChange) this.onScoreChange(this.score);
        this.spawnTimer = Math.max(0.75, 1.95 - this.waves * 0.020);
      }

      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const p = this.powerups[i];
        p.y += p.vy * dt;
        if (!this.settings.reducedMotion && Math.random() < 0.35) {
          const a = Math.random() * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * (p.r + 4), y: p.y + Math.sin(a) * (p.r + 4),
            vx: Math.cos(a) * 25, vy: Math.sin(a) * 25 - 20,
            life: 0.35, maxLife: 0.35, color: p.type === 'big' ? '#7dd3fc' : '#fef08a'
          });
        }
        const hitShield = Math.hypot(p.x - this.shield.x, p.y - this.shield.y) < p.r + this.shield.r;
        const hitBalloon = Math.hypot(p.x - this.balloon.x, p.y - this.balloon.y) < p.r + this.balloon.r;
        if (hitShield || hitBalloon) {
          if (p.type === 'big') {
            this.bigShieldTimer = 6.5;
            this.shield.r = this.shield.baseR * 1.65;
            this._beep(620, 0.15, 'sine');
            this._spawnParticles(p.x, p.y, '#38bdf8', 14);
          } else {
            this.shake = 10;
            this._beep(260, 0.22, 'triangle');
            this._spawnParticles(p.x, p.y, '#facc15', 22);
            for (const o of this.obstacles) {
              const dx = o.x - this.balloon.x;
              const dy = o.y - this.balloon.y;
              const d = Math.hypot(dx, dy) || 1;
              o.vx += (dx / d) * 420;
              o.vy = -260;
            }
          }
          this.score += 30;
          if (this.onScoreChange) this.onScoreChange(this.score);
          this._vibrate(25);
          this.powerups.splice(i, 1);
          continue;
        }
        if (p.y - p.r > this.H + 40) this.powerups.splice(i, 1);
      }

      for (const o of this.obstacles) {
        if (o.orbitParent && !o.hit && this.obstacles.includes(o.orbitParent)) {
          o.orbitAngle += o.orbitSpeed * dt;
          o.x = o.orbitParent.x + Math.cos(o.orbitAngle) * o.orbitDist;
          o.y = o.orbitParent.y + Math.sin(o.orbitAngle) * o.orbitDist;
          o.vx = -Math.sin(o.orbitAngle) * o.orbitSpeed * o.orbitDist;
          o.vy = o.orbitParent.vy + Math.cos(o.orbitAngle) * o.orbitSpeed * o.orbitDist;
        } else if (o.pendulumCenter !== null && !o.hit) {
          o.pendulumPhase += o.pendulumFreq * dt;
          const prevX = o.x;
          o.x = o.pendulumCenter + Math.sin(o.pendulumPhase) * o.pendulumAmp;
          o.vx = (o.x - prevX) / (dt || 0.016);
          o.y += o.vy * dt;
          o.rot += o.vrot * dt;
          o.vrot *= Math.pow(0.35, dt);
        } else {
            o.x += o.vx * dt; 
            o.y += o.vy * dt; 
            o.rot += o.vrot * dt;
            o.vrot *= Math.pow(0.35, dt);
        if (!o.isBullet || o.hit) o.vx *= Math.pow(0.25, dt);
          if (o.vy < 130) o.vy += 260 * dt;
        }
        if (o.shape === 'turret' && !o.hit && !o.turretFired && o.y > 45 && o.y < this.H * 0.65) {
          o.turretAim = Math.atan2(this.balloon.y - o.y, this.balloon.x - o.x);
          o.turretTimer -= dt;
          if (o.turretTimer <= 0) {
            o.turretFired = true;
            const speed = 400;
            this._addBody({
              x: o.x + Math.cos(o.turretAim) * (o.r + 14),
              y: o.y + Math.sin(o.turretAim) * (o.r + 14),
              r: 11,
              vx: Math.cos(o.turretAim) * speed,
              vy: Math.sin(o.turretAim) * speed,
              rot: o.turretAim + Math.PI / 2,
              vrot: 0,
              mass: 0.7,
              color: '#facc15',
              shape: 'triangle',
              isBullet: true
            });
            this._beep(520, 0.12, 'sawtooth');
            this._spawnParticles(o.x + Math.cos(o.turretAim) * o.r, o.y + Math.sin(o.turretAim) * o.r, '#facc15', 8);
          }
        }
        
        const effectiveR = o.shape === 'bar' ? o.r * 0.72 : o.r;
        if (o.x - effectiveR < 0) { o.x = effectiveR; o.vx = Math.abs(o.vx) * 0.75; }
        if (o.x + effectiveR > this.W) { o.x = this.W - effectiveR; o.vx = -Math.abs(o.vx) * 0.75; }
      }

      for (let i = 0; i < this.obstacles.length; i++) {
        for (let j = i + 1; j < this.obstacles.length; j++) {
          const a = this.obstacles[i];
          const b = this.obstacles[j];
          const ra = a.shape === 'bar' ? a.r * 0.65 : a.r;
          const rb = b.shape === 'bar' ? b.r * 0.65 : b.r;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minDist = ra + rb;
          if (dist < minDist && dist > 0.001) {
            if ((a.shape === 'bomb' && a.armed) || (b.shape === 'bomb' && b.armed)) {
              const bomb = a.shape === 'bomb' ? a : b;
              this._explodeBomb(bomb);
              const idx = this.obstacles.indexOf(bomb);
              if (idx !== -1) this.obstacles.splice(idx, 1);
              break;
            }
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;
            const totalMass = a.mass + b.mass;
            a.x -= nx * overlap * (b.mass / totalMass);
            a.y -= ny * overlap * (b.mass / totalMass);
            b.x += nx * overlap * (a.mass / totalMass);
            b.y += ny * overlap * (a.mass / totalMass);
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const impulse = -(1.65 * velAlongNormal) / (1 / a.mass + 1 / b.mass);
              a.vx -= (impulse / a.mass) * nx;
              a.vy -= (impulse / a.mass) * ny;
              b.vx += (impulse / b.mass) * nx;
              b.vy += (impulse / b.mass) * ny;
              if (a.shape === 'bomb' && a.armed) a.fuse = 0;
              if (b.shape === 'bomb' && b.armed) b.fuse = 0;
            }
          }
        }
      }

      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];
        const hitR = o.shape === 'bar' ? o.r * 0.72 : o.r;
        const dx = o.x - this.shield.x;
        const dy = o.y - this.shield.y;
        const dist = Math.hypot(dx, dy);
        if (dist < hitR + this.shield.r && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          o.x += nx * (hitR + this.shield.r - dist + 1);
          o.y += ny * (hitR + this.shield.r - dist + 1);
          const shieldSpeed = Math.hypot(this.shield.vx, this.shield.vy);
          const massFactor = 1 / Math.max(0.7, o.mass * 0.65);
          const force = (310 + Math.min(shieldSpeed * 0.45, 500)) * massFactor;
          o.vx = nx * force + this.shield.vx * 0.22 * massFactor;
          o.vy = Math.min(ny * force + this.shield.vy * 0.22 * massFactor, 160);
          const spinAdd = (nx * this.shield.vy - ny * this.shield.vx) * 0.0015 * massFactor;
          o.vrot = Math.max(-6, Math.min(6, o.vrot + spinAdd));
          if (!o.hit) {
            if (o.shape === 'bomb') {
              o.armed = true;
              this._beep(780, 0.08, 'square');
            }
            o.hit = true;
            this.score += 3;
            if (shieldSpeed > 200 && this.fireShieldTimer <= 0) {
              this.combo += 1;
              this.comboTimer = 3.0;
            if (this.combo >= 10) this._triggerShockwave();
            }
            if (this.onScoreChange) this.onScoreChange(this.score);
            this._beep(380 + Math.random() * 120, 0.06, 'triangle');
            this._vibrate(12);
            this._spawnParticles(o.x - nx * hitR, o.y - ny * hitR, '#ffffff', 5);
            if (shieldSpeed > 450) this.shake = 4;
          }
        }
        if (Math.hypot(o.x - this.balloon.x, o.y - this.balloon.y) < hitR + this.balloon.r - 4) {
          this.state = 'gameover';
          this.shake = 12;
          this._beep(130, 0.35, 'sawtooth');
          this._vibrate(90);
          this._spawnParticles(this.balloon.x, this.balloon.y, '#38bdf8', 22);
          this.draw();
          if (this.onGameOver) this.onGameOver({ score: this.score, waves: this.waves, timeSec: this.elapsedSec });
          return;
        }
        if (o.y - hitR > this.H + 140 || o.y + hitR < -300) this.obstacles.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
    }

    _drawObstacle(ctx, o) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rot);
      ctx.fillStyle = o.color;
      if (o.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-o.r * 0.3, -o.r * 0.3, o.r * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fill();
      } else if (o.shape === 'bar') {
        ctx.fillRect(-o.r, -8, o.r * 2, 16);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.shape === 'triangle') {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
          const px = Math.cos(a) * o.r * 1.15;
          const py = Math.sin(a) * o.r * 1.15;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else if (o.shape === 'hex') {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const px = Math.cos(a) * o.r;
          const py = Math.sin(a) * o.r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else if (o.shape === 'bomb') {
        const blink = o.armed ? Math.sin(performance.now() * 0.035) > 0 : Math.sin(performance.now() * 0.008) > 0;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, o.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = blink ? '#ef4444' : '#f97316';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -o.r);
        ctx.quadraticCurveTo(6, -o.r - 7, 10, -o.r - 4);
        ctx.stroke();

        ctx.fillStyle = blink ? '#ef4444' : '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, o.r * 0.42, 0, Math.PI * 2);
        ctx.fill();

        if (o.armed) {
          ctx.beginPath();
          ctx.arc(0, 0, 175, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.18)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }} else if (o.shape === 'turret') {
        ctx.fillRect(-o.r, -o.r, o.r * 2, o.r * 2);
        ctx.strokeStyle = o.hit ? 'rgba(255,255,255,0.2)' : '#facc15';
        ctx.lineWidth = 3;
        ctx.strokeRect(-o.r + 4, -o.r + 4, o.r * 2 - 8, o.r * 2 - 8);
        if (!o.turretFired && !o.hit) {
          ctx.rotate(o.turretAim - o.rot);
          const pulse = 1 + Math.max(0, (1.5 - o.turretTimer) * 0.25);
          ctx.scale(pulse, pulse);
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(o.r + 16, 0);
          ctx.lineTo(o.r - 2, -10);
          ctx.lineTo(o.r - 2, 10);
          ctx.closePath();
          ctx.fill();
        }} else {
        ctx.fillRect(-o.r, -o.r, o.r * 2, o.r * 2);
      }
      ctx.restore();
    }

    draw() {
      const ctx = this.ctx;
      ctx.save();
      if (this.shake > 0 && !this.settings.reducedMotion) {
        ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      }

      const biomes = [
        { top: Array(30, 58, 138),  bot: Array(15, 23, 42) },
        { top: Array(126, 34, 206), bot: Array(30, 27, 75) },
        { top: Array(49, 16, 101),  bot: Array(15, 12, 41) },
        { top: Array(9, 13, 22),    bot: Array(17, 24, 39) }
      ];

      const stage = Math.min(biomes.length - 1, this.waves / 22);
      const idx = Math.floor(stage);
      const frac = stage - idx;
      const b1 = biomes[idx];
      const b2 = biomes[Math.min(biomes.length - 1, idx + 1)];
      const mix = (a, b) => Math.round(a + (b - a) * frac);
      const topC = `rgb(${mix(b1.top[0], b2.top[0])},${mix(b1.top[1], b2.top[1])},${mix(b1.top[2], b2.top[2])})`;
      const botC = `rgb(${mix(b1.bot[0], b2.bot[0])},${mix(b1.bot[1], b2.bot[1])},${mix(b1.bot[2], b2.bot[2])})`;

      const grad = ctx.createLinearGradient(0, 0, 0, this.H);
      grad.addColorStop(0, topC);
      grad.addColorStop(1, botC);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.W, this.H);

      if (stage > 1.2) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, (stage - 1.2) * 0.55)})`;
        for (const st of this.stars) {
          ctx.fillRect(st.x * this.W, ((st.y * this.H + performance.now() * 0.03) % this.H), st.s, st.s);
        }
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 2;
      const offset = (performance.now() * 0.14) % 80;
      for (let x = 36; x < this.W; x += 68) {
        for (let y = offset - 80; y < this.H; y += 80) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 22);
          ctx.stroke();
        }
      }

      const now = performance.now();
      for (const p of this.powerups) {
        const isBig = p.type === 'big';
        const mainC = isBig ? '#38bdf8' : '#facc15';
        const pulse = (Math.sin(now * 0.008) + 1) * 0.5;
        const ringR = p.r + 6 + pulse * 12;

        ctx.save();
        ctx.translate(p.x, p.y);

        const glow = ctx.createRadialGradient(0, 0, p.r * 0.4, 0, 0, p.r + 22);
        glow.addColorStop(0, isBig ? 'rgba(56,189,248,0.55)' : 'rgba(250,204,21,0.55)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = isBig ? `rgba(125,211,252,${0.65 - pulse * 0.5})` : `rgba(254,240,138,${0.65 - pulse * 0.5})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.save();
        ctx.rotate(now * 0.003);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(p.r + 3, 0);
          ctx.lineTo(p.r + 9, 0);
          ctx.stroke();
        }
        ctx.restore();

        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fillStyle = mainC;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isBig ? '+' : '⚡', 0, 1);
        ctx.restore();
      }


      ctx.beginPath();
      ctx.moveTo(this.balloon.x, this.balloon.y + this.balloon.r);
      ctx.quadraticCurveTo(this.balloon.x - 5, this.balloon.y + this.balloon.r + 18, this.balloon.x + 2, this.balloon.y + this.balloon.r + 36);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (this.state !== 'gameover') {
        ctx.beginPath();
        ctx.arc(this.balloon.x, this.balloon.y, this.balloon.r, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(this.balloon.x - 5, this.balloon.y - 5, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fill();
        }
      if (this.bigShieldTimer > 0) {
        ctx.beginPath();
        ctx.arc(this.shield.x, this.shield.y, this.shield.r + 6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      if (this.combo > 0) {
        const ratio = Math.min(1, this.combo / 10);
        const isHot = this.combo >= 7;
        const arcColor = isHot ? '#facc15' : '#38bdf8';

        ctx.beginPath();
        ctx.arc(this.shield.x, this.shield.y, this.shield.r + 7, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(this.shield.x, this.shield.y, this.shield.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(this.shield.x, this.shield.y, this.shield.r, 0, Math.PI * 2);
      ctx.fillStyle = this.combo >= 7 ? '#fef9c3' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = this.combo >= 7 ? '#facc15' : '#38bdf8';
      ctx.stroke();

      if (this.combo > 1) {
        ctx.fillStyle = this.combo >= 7 ? '#b45309' : '#0284c7';
        ctx.font = '800 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('x' + this.combo, this.shield.x, this.shield.y + 1);
      }

      if (this.shockwave) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.shockwave.x, this.shockwave.y, this.shockwave.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${this.shockwave.alpha})`;
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(this.shockwave.x, this.shockwave.y, Math.max(0, this.shockwave.r - 18), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${this.shockwave.alpha * 0.6})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

    for (const o of this.obstacles) this._drawObstacle(ctx, o);
    for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
}
}
    window.BalloonGuardGame = BalloonGuardGame;
})();