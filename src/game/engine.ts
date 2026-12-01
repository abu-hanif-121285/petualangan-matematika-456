import type { RobotFrame } from './sprites';
import { WORLD_PALS, LAVA_PAL, robotSprite, enemySprite, batAlt, bossSprite, coinSprite, chestSprite } from './sprites';
import type { WorldPal } from './sprites';

export type EngineEvent =
  | { type: 'coin'; total: number }
  | { type: 'jump' }
  | { type: 'enemy'; index: number }
  | { type: 'spike' }
  | { type: 'chest' }
  | { type: 'chestNear'; near: boolean }
  | { type: 'bossdown' };

export interface EngineOpts {
  palKey: string;
  avatar: string;
  enemyCount: number;
  boss?: { sprite: string };
  onEvent: (e: EngineEvent) => void;
}

export const VIEW_W = 480;
export const VIEW_H = 270;
const GROUND = 214;

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; grav: number }
interface Beam { x1: number; y1: number; x2: number; y2: number; t: number }

const lcg = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

export class Engine {
  private cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private opts: EngineOpts;
  private pal: WorldPal;
  private raf = 0;
  private last = 0;
  private t = 0;
  paused = true;
  private destroyed = false;

  private player = { x: 60, y: GROUND, vx: 0, vy: 0, ground: true, face: 1, animT: 0, attackT: 0, hurtT: 0, invuln: 0, victory: false, dead: false };
  private enemies: { x: number; kind: string; alive: boolean; triggered: boolean; seed: number }[] = [];
  private coins: { x: number; y: number; got: boolean; phase: number }[] = [];
  private spikes: { x: number; w: number }[] = [];
  private platforms: { x: number; y: number; w: number }[] = [];
  private blocks: { x: number; y: number; used: boolean; bump: number }[] = [];
  private coinCount = 0;
  private chest = { x: 0, open: false };
  private chestNear = false;
  private worldW = VIEW_W;
  private cam = 0;
  private shake = 0;
  private particles: Particle[] = [];
  private beams: Beam[] = [];
  private bossState = { flash: 0, dead: false, deathT: 0, fireT: 2, notified: false, boomT: 0 };
  private bossX = 372;
  private keys = { L: false, R: false, J: false, A: false };
  private pj = false;
  private pa = false;
  private qJ = false;
  private qA = false;
  private confT = 0;
  private farCv: HTMLCanvasElement;
  private midCv: HTMLCanvasElement;
  private tileCv: HTMLCanvasElement;
  private clouds: { x: number; y: number; s: number }[] = [];
  private stars: { x: number; y: number; p: number }[] = [];

  constructor(canvas: HTMLCanvasElement, opts: EngineOpts) {
    this.cv = canvas;
    this.cv.width = VIEW_W; this.cv.height = VIEW_H;
    this.ctx = canvas.getContext('2d')!;
    this.opts = opts;
    const basePal = WORLD_PALS[opts.palKey] ?? WORLD_PALS.valley;
    this.pal = opts.boss ? { ...basePal, ...LAVA_PAL } : basePal;
    const R = lcg(opts.palKey.length * 7919 + opts.enemyCount * 131);

    if (opts.boss) {
      this.worldW = VIEW_W;
      this.player.x = 80;
    } else {
      const n = opts.enemyCount;
      this.worldW = 260 + n * 240 + 340;
      for (let i = 0; i < n; i++) {
        const ex = 250 + i * 240;
        this.enemies.push({ x: ex, kind: this.pal.enemies[i % this.pal.enemies.length], alive: true, triggered: false, seed: R() * 10 });
        if (i % 2 === 1) this.platforms.push({ x: ex - 160, y: GROUND - 44, w: 74 });
        if (i % 2 === 0) this.blocks.push({ x: ex - 105, y: GROUND - 92, used: false, bump: 0 });
        if (i % 2 === 0 && i > 0) this.spikes.push({ x: ex - 170, w: 32 });
        const from = i === 0 ? 110 : 250 + (i - 1) * 240 + 70;
        for (let c = 0; c < 5; c++) {
          const cx = from + ((ex - 80 - from) * (c + 1)) / 6;
          this.coins.push({ x: cx, y: GROUND - 34 - Math.sin(((c + 1) / 6) * Math.PI) * 34, got: false, phase: R() * 6 });
        }
      }
      for (const pl of this.platforms) for (let c = 0; c < 3; c++) this.coins.push({ x: pl.x + 14 + c * 22, y: pl.y - 16, got: false, phase: R() * 6 });
      this.chest.x = this.worldW - 120;
    }
    for (let i = 0; i < 7; i++) this.clouds.push({ x: R() * 1200, y: 16 + R() * 70, s: 0.7 + R() * 0.9 });
    for (let i = 0; i < 46; i++) this.stars.push({ x: R() * VIEW_W, y: R() * 150, p: R() * 6 });

    this.farCv = this.makeLayer(true, R);
    this.midCv = this.makeLayer(false, R);
    this.tileCv = this.makeTile(R);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'ArrowDown'].includes(k)) e.preventDefault();
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.keys.L = true;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') this.keys.R = true;
    if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { if (!this.keys.J) this.qJ = true; this.keys.J = true; this.keys.A = true; this.qA = true; }
    if (k === 'e' || k === 'E' || k === 'Enter') { if (!this.keys.A) this.qA = true; this.keys.A = true; }
  };
  private onKeyUp = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.keys.L = false;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') this.keys.R = false;
    if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { this.keys.J = false; this.keys.A = false; }
    if (k === 'e' || k === 'E' || k === 'Enter') this.keys.A = false;
  };

  setKey(k: 'L' | 'R' | 'J' | 'A', down: boolean) {
    if (down && !this.keys[k]) { if (k === 'J') this.qJ = true; if (k === 'A') this.qA = true; }
    this.keys[k] = down;
  }
  setPaused(b: boolean) { this.paused = b; if (!b) this.last = performance.now(); }

  resolveEnemy(i: number, ok: boolean) {
    const e = this.enemies[i];
    if (!e) return;
    if (ok) {
      e.alive = false;
      this.player.attackT = 0.45;
      this.beams.push({ x1: this.player.x + 20, y1: this.player.y - 26, x2: e.x, y2: GROUND - 14, t: 1 });
      this.burst(e.x, GROUND - 12, [this.pal.enemyBody, this.pal.enemyDark, '#ffffff', '#ffd76a'], 26, 130);
      this.shake = 5;
    } else {
      this.player.hurtT = 0.6;
      this.player.invuln = 0.8;
      this.shake = 8;
      this.burst(this.player.x, this.player.y - 16, ['#ff5a5a', '#ffffff'], 10, 90);
    }
    this.paused = false;
    this.last = performance.now();
  }

  bossHit() {
    this.player.attackT = 0.45;
    this.bossState.flash = 0.3;
    this.beams.push({ x1: this.player.x + 20, y1: this.player.y - 26, x2: this.bossX - 20, y2: GROUND - 56, t: 1 });
    this.burst(this.bossX - 16, GROUND - 56, ['#ffffff', '#57f0ff', '#ffd76a'], 16, 120);
    this.shake = 5;
  }
  bossDie() {
    this.bossState.dead = true;
    this.bossState.deathT = 0;
    this.shake = 12;
  }
  setVictory() {
    this.player.victory = true;
    this.player.vx = 0;
    this.paused = false;
    this.last = performance.now();
  }
  setDefeat() {
    this.player.dead = true;
    this.paused = false;
    this.last = performance.now();
  }
  openChestNow() {
    if (!this.chest.open) {
      this.chest.open = true;
      this.burst(this.chest.x, GROUND - 20, ['#ffd76a', '#fff2b0', '#ffc93c'], 30, 140);
    }
  }

  private burst(x: number, y: number, colors: string[], n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0, max: 0.5 + Math.random() * 0.5, color: colors[i % colors.length], size: 2 + Math.floor(Math.random() * 3), grav: 260 });
    }
  }

  private loop = (now: number) => {
    if (this.destroyed) return;
    const dt = Math.min(0.033, (now - this.last) / 1000);
    this.last = now;
    if (!this.paused) { this.t += dt; this.update(dt); }
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    const p = this.player;
    p.attackT = Math.max(0, p.attackT - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    this.shake = Math.max(0, this.shake - dt * 22);

    if (!p.victory && !p.dead) {
      const dir = (this.keys.R ? 1 : 0) - (this.keys.L ? 1 : 0);
      p.vx += (dir * 132 - p.vx) * Math.min(1, dt * 12);
      if (dir !== 0) p.face = dir;
      if (((this.keys.J && !this.pj) || this.qJ) && p.ground) {
        p.vy = -290; p.ground = false;
        this.opts.onEvent({ type: 'jump' });
      }
      this.pj = this.keys.J;
      this.qJ = false;
      const py = p.y;
      p.vy += 690 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vy < 0) for (const b of this.blocks) {
        const head = p.y - 54;
        if (Math.abs(p.x - b.x) < 16 && head <= b.y + 16 && head > b.y + 2) {
          p.y = b.y + 16 + 54; p.vy = 40; b.bump = 0.15;
          if (!b.used) {
            b.used = true; this.coinCount += 5;
            this.burst(b.x, b.y - 6, ['#ffd76a', '#fff2b0', '#ffc93c'], 14, 90);
            this.opts.onEvent({ type: 'coin', total: this.coinCount });
          }
        }
      }
      p.ground = false;
      if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.ground = true; }
      else if (p.vy >= 0) {
        for (const pl of this.platforms) {
          if (p.x > pl.x - 4 && p.x < pl.x + pl.w + 4 && py <= pl.y && p.y >= pl.y) { p.y = pl.y; p.vy = 0; p.ground = true; }
        }
      }
      const maxX = this.opts.boss ? 210 : Math.min(this.worldW - 20, this.chest.x + 30);
      p.x = Math.max(16, Math.min(maxX, p.x));
      p.animT += dt * (Math.abs(p.vx) > 12 ? 1 : 0);

      if (!this.opts.boss) {
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e.alive) continue;
          if (p.x > e.x - 54) { p.x = e.x - 54; p.vx = Math.min(0, p.vx); }
          if (!e.triggered && p.x > e.x - 78) {
            e.triggered = true;
            this.paused = true;
            this.opts.onEvent({ type: 'enemy', index: i });
          }
          break;
        }
        for (const s of this.spikes) {
          if (p.ground && p.invuln <= 0 && p.x > s.x - 4 && p.x < s.x + s.w + 4) {
            p.invuln = 1.2; p.vy = -180; p.ground = false;
            this.shake = 6;
            this.opts.onEvent({ type: 'spike' });
          }
        }
        const allDead = this.enemies.every(e => !e.alive);
        const near = allDead && Math.abs(p.x - this.chest.x) < 40;
        if (near !== this.chestNear) { this.chestNear = near; this.opts.onEvent({ type: 'chestNear', near }); }
        if (near && ((this.keys.A && !this.pa) || this.qA) && !this.chest.open) {
          this.openChestNow();
          this.opts.onEvent({ type: 'chest' });
        }
      }
      this.pa = this.keys.A;
      this.qA = false;

      for (const c of this.coins) {
        if (!c.got && Math.abs(p.x - c.x) < 13 && Math.abs(p.y - 26 - c.y) < 30) {
          c.got = true;
          this.burst(c.x, c.y, ['#ffd76a', '#fff2b0'], 6, 70);
          this.coinCount++;
          const total = this.coinCount;
          this.opts.onEvent({ type: 'coin', total });
        }
      }
    }

    if (p.victory) {
      this.confT -= dt;
      if (this.confT <= 0) {
        this.confT = 0.12;
        const colors = ['#ffd76a', '#57f0ff', '#f072d8', '#52c94b', '#ff5a5a'];
        for (let i = 0; i < 4; i++) this.particles.push({ x: p.x - 40 + Math.random() * 80, y: p.y - 70, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60, life: 0, max: 1.1, color: colors[i % 5], size: 3, grav: 190 });
      }
    }

    if (this.opts.boss && !this.bossState.dead) {
      this.bossState.flash = Math.max(0, this.bossState.flash - dt);
      this.bossState.fireT -= dt;
      if (this.bossState.fireT <= 0) {
        this.bossState.fireT = 2 + Math.random() * 1.6;
        for (let i = 0; i < 7; i++) this.particles.push({ x: this.bossX - 44, y: GROUND - 62, vx: -90 - Math.random() * 90, vy: -30 + Math.random() * 40, life: 0, max: 0.8, color: i % 2 ? '#ff9a2a' : '#ff5a3c', size: 3, grav: 30 });
      }
    }
    if (this.bossState.dead && !this.bossState.notified) {
      this.bossState.deathT += dt;
      this.bossState.boomT -= dt;
      if (this.bossState.boomT <= 0) {
        this.bossState.boomT = 0.12;
        this.burst(this.bossX - 40 + Math.random() * 80, GROUND - 20 - Math.random() * 80, ['#ff9a2a', '#ffd76a', '#ffffff', '#ff5a3c'], 14, 150);
        this.shake = 8;
      }
      if (this.bossState.deathT > 1.5) {
        this.bossState.notified = true;
        this.opts.onEvent({ type: 'bossdown' });
      }
    }

    for (const b of this.blocks) b.bump = Math.max(0, b.bump - dt);
    if (this.opts.boss && Math.random() < dt * 14) this.particles.push({ x: this.cam + Math.random() * VIEW_W, y: GROUND + 4, vx: (Math.random() - 0.5) * 10, vy: -20 - Math.random() * 40, life: 0, max: 2 + Math.random() * 1.5, color: Math.random() < 0.5 ? '#ff9a2a' : '#ffd76a', size: 2, grav: -4 });
    for (const pt of this.particles) { pt.life += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pt.grav * dt; }
    this.particles = this.particles.filter(pt => pt.life < pt.max);
    for (const b of this.beams) b.t -= dt * 3;
    this.beams = this.beams.filter(b => b.t > 0);

    const target = Math.max(0, Math.min(this.worldW - VIEW_W, p.x - 170));
    this.cam += (target - this.cam) * Math.min(1, dt * 6);
  }

  /* ---------------- drawing ---------------- */
  private draw() {
    const ctx = this.ctx;
    const pal = this.pal;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const shx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const shy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    ctx.translate(Math.round(shx), Math.round(shy));

    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, pal.skyTop); g.addColorStop(1, pal.skyBot);
    ctx.fillStyle = g;
    ctx.fillRect(-8, -8, VIEW_W + 16, VIEW_H + 16);

    // sun / moon
    this.pixelCircle(410 - this.cam * 0.04, 42, 16, pal.sun);
    if (pal.night) {
      for (const s of this.stars) {
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(this.t * 1.4 + s.p));
        ctx.fillStyle = '#fff';
        ctx.fillRect(s.x, s.y, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    // clouds
    for (const c of this.clouds) {
      const cx = ((c.x + this.t * 5) % 1300) - 100 - this.cam * 0.2;
      if (cx < -120 || cx > VIEW_W + 40) continue;
      ctx.fillStyle = pal.cloud;
      ctx.globalAlpha = pal.night ? 0.25 : 0.9;
      ctx.fillRect(cx, c.y, 56 * c.s, 10 * c.s);
      ctx.fillRect(cx + 10 * c.s, c.y - 7 * c.s, 30 * c.s, 8 * c.s);
      ctx.fillRect(cx + 24 * c.s, c.y + 8 * c.s, 24 * c.s, 5 * c.s);
      ctx.globalAlpha = 1;
    }
    // parallax layers
    const fo = -((this.cam * 0.3) % 960);
    ctx.drawImage(this.farCv, fo, 0); ctx.drawImage(this.farCv, fo + 960, 0);
    const mo = -((this.cam * 0.6) % 960);
    ctx.drawImage(this.midCv, mo, 0); ctx.drawImage(this.midCv, mo + 960, 0);

    // ground
    const start = Math.floor(this.cam / 24) * 24;
    for (let x = start; x < this.cam + VIEW_W + 24; x += 24) ctx.drawImage(this.tileCv, Math.round(x - this.cam), GROUND);

    // platforms
    for (const pl of this.platforms) {
      const x = Math.round(pl.x - this.cam);
      if (x < -100 || x > VIEW_W + 20) continue;
      ctx.fillStyle = '#1d1330'; ctx.fillRect(x - 2, pl.y - 2, pl.w + 4, 22); ctx.fillRect(x + 6, pl.y + 20, pl.w - 12, 6);
      ctx.fillStyle = pal.ground; ctx.fillRect(x, pl.y, pl.w, 18); ctx.fillRect(x + 8, pl.y + 18, pl.w - 16, 6);
      ctx.fillStyle = pal.dirt; for (let k = 0; k < pl.w - 8; k += 12) { ctx.fillRect(x + k + 3, pl.y + 10, 4, 3); ctx.fillRect(x + k + 8, pl.y + 15, 3, 2); }
      ctx.fillStyle = pal.groundTop; ctx.fillRect(x, pl.y, pl.w, 6); for (let k = 2; k < pl.w - 3; k += 8) ctx.fillRect(x + k, pl.y + 6, 4, 2);
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x, pl.y, pl.w, 2);
    }
    // spikes
    for (const s of this.spikes) {
      const x = Math.round(s.x - this.cam);
      if (x < -60 || x > VIEW_W + 20) continue;
      for (let i = 0; i < 3; i++) {
        const sx = x + i * 11;
        ctx.fillStyle = '#c8d2e0';
        for (let r = 0; r < 6; r++) ctx.fillRect(sx + r, GROUND - 12 + r * 2, 10 - r * 2 + 1, 2);
        ctx.fillStyle = '#7c8aa5';
        ctx.fillRect(sx + 4, GROUND - 10, 2, 10);
      }
    }
    // ? blocks
    for (const b of this.blocks) {
      const bx = Math.round(b.x - this.cam - 9), by = Math.round(b.y - (b.bump > 0 ? 4 : 0));
      if (bx < -30 || bx > VIEW_W + 10) continue;
      ctx.fillStyle = '#1d1330'; ctx.fillRect(bx - 1, by - 1, 20, 20);
      ctx.fillStyle = b.used ? '#9a6a3a' : '#ffb020'; ctx.fillRect(bx + 1, by + 1, 16, 16);
      ctx.fillStyle = b.used ? '#b8865a' : '#ffd76a'; ctx.fillRect(bx + 1, by + 1, 16, 3);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(bx + 1, by + 14, 16, 3);
      if (!b.used) {
        const q = Math.sin(this.t * 4) > -0.6 ? '#fff6d0' : '#ffe08a';
        ctx.fillStyle = '#9c5a10'; [[6, 4, 6, 2], [11, 5, 2, 4], [8, 9, 3, 2], [8, 13, 2, 2]].forEach(([a, c, w, h]) => ctx.fillRect(bx + a + 1, by + c + 1, w, h));
        ctx.fillStyle = q; [[6, 4, 6, 2], [11, 5, 2, 4], [8, 9, 3, 2], [8, 13, 2, 2]].forEach(([a, c, w, h]) => ctx.fillRect(bx + a, by + c, w, h));
      }
    }
    // chest
    if (!this.opts.boss) {
      const cs = chestSprite(this.chest.open);
      const cx = Math.round(this.chest.x - this.cam);
      if (this.chest.open) {
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(this.t * 5);
        ctx.fillStyle = '#ffd76a';
        ctx.fillRect(cx - 18, GROUND - 60, 36, 44);
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(cs, cx - 21, GROUND - 33, 42, 33);
    }
    // coins
    const coin = coinSprite();
    for (const c of this.coins) {
      if (c.got) continue;
      const x = c.x - this.cam;
      if (x < -20 || x > VIEW_W + 20) continue;
      const sx = Math.abs(Math.cos(this.t * 5 + c.phase));
      const w = Math.max(3, 14 * sx);
      const bobY = c.y + Math.sin(this.t * 3 + c.phase) * 2;
      ctx.drawImage(coin, x - w / 2, bobY - 7, w, 14);
    }
    // enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const x = e.x - this.cam;
      if (x < -60 || x > VIEW_W + 60) continue;
      const bob = Math.sin(this.t * 3 + e.seed) * 2;
      let img = enemySprite(e.kind, this.opts.palKey);
      let ey = GROUND - img.height * 3;
      if (e.kind === 'bat') {
        img = Math.floor(this.t * 8 + e.seed) % 2 ? batAlt(this.opts.palKey) : img;
        ey = GROUND - 72 + Math.sin(this.t * 2.4 + e.seed) * 6;
      }
      const squish = e.kind === 'slime' ? 1 + Math.sin(this.t * 5 + e.seed) * 0.06 : 1;
      const h = img.height * 3 * squish;
      ctx.drawImage(img, Math.round(x - img.width * 1.5), Math.round(ey + bob + (img.height * 3 - h)), img.width * 3, h);
      // warning !
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 10px monospace';
      if (Math.sin(this.t * 4 + e.seed) > 0) ctx.fillText('!', Math.round(x - 3), Math.round(ey - 6));
    }
    // boss
    if (this.opts.boss) this.drawBoss(ctx);
    // player
    this.drawPlayer(ctx);
    // beams
    for (const b of this.beams) {
      ctx.globalAlpha = Math.max(0, b.t);
      ctx.strokeStyle = '#57f0ff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(b.x1 - this.cam, b.y1); ctx.lineTo(b.x2 - this.cam, b.y2); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(b.x1 - this.cam, b.y1); ctx.lineTo(b.x2 - this.cam, b.y2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - this.cam), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    if (this.opts.boss) {
      const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 90, VIEW_W / 2, VIEW_H / 2, 300);
      vg.addColorStop(0, 'rgba(10,0,30,0)');
      vg.addColorStop(1, 'rgba(10,0,30,0.55)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    ctx.restore();
  }

  private drawBoss(ctx: CanvasRenderingContext2D) {
    const bs = this.bossState;
    if (bs.dead && bs.deathT > 1.3) return;
    const img = bossSprite(this.opts.boss!.sprite, this.opts.palKey, Math.floor(this.t * 3));
    const scale = 3;
    const bob = Math.sin(this.t * 2) * 4;
    const x = this.bossX - (img.width * scale) / 2;
    const y = GROUND - img.height * scale + bob;
    ctx.save();
    if (bs.dead) ctx.globalAlpha = Math.max(0, 1 - bs.deathT / 1.3);
    if (bs.flash > 0) ctx.filter = 'brightness(2.6)';
    ctx.drawImage(img, Math.round(x), Math.round(y), img.width * scale, img.height * scale);
    ctx.restore();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(Math.round(this.bossX - 50), GROUND + 2, 100, 4);
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    const p = this.player;
    if (p.invuln > 0 && !p.victory && Math.floor(this.t * 18) % 2 === 0 && p.hurtT <= 0) return;
    let frame: RobotFrame;
    if (p.dead) frame = 'hurt';
    else if (p.victory) frame = Math.floor(this.t * 5) % 2 ? 'victory0' : 'victory1';
    else if (p.hurtT > 0) frame = 'hurt';
    else if (p.attackT > 0) frame = 'attack';
    else if (!p.ground) frame = 'jump';
    else if (Math.abs(p.vx) > 14) frame = (['run0', 'run1', 'run2', 'run1'] as RobotFrame[])[Math.floor(p.animT * 9) % 4];
    else frame = Math.floor(this.t * 1.6) % 4 === 3 ? 'idle1' : 'idle0';
    const img = robotSprite(this.opts.avatar, frame);
    const scale = 2;
    const x = Math.round(p.x - this.cam);
    const y = Math.round(p.y - 56 + (frame.startsWith('idle') ? Math.sin(this.t * 3) * 1 : 0));
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x - 14, GROUND + 2, 28, 3);
    if (p.dead) {
      ctx.translate(x, p.y - 12);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(img, -28, -24, 48, 56);
    } else {
      if (p.face < 0) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      const hop = p.victory ? Math.abs(Math.sin(this.t * 6)) * -6 : 0;
      ctx.drawImage(img, x - 12 * scale, y + hop, 24 * scale, 28 * scale);
    }
    ctx.restore();
  }

  private pixelCircle(cx: number, cy: number, r: number, color: string) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    for (let dy = -r; dy <= r; dy += 2) {
      const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2, 2);
    }
  }

  private makeTile(R: () => number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 24; c.height = VIEW_H - GROUND;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = this.pal.ground;
    ctx.fillRect(0, 0, 24, c.height);
    ctx.fillStyle = this.pal.dirt;
    for (let i = 0; i < 7; i++) ctx.fillRect(Math.floor(R() * 22), 10 + Math.floor(R() * (c.height - 12)), 2, 2);
    ctx.fillStyle = this.pal.groundTop;
    ctx.fillRect(0, 0, 24, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(0, 0, 24, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 6, 24, 2);
    return c;
  }

  private makeLayer(far: boolean, R: () => number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 960; c.height = VIEW_H;
    const ctx = c.getContext('2d')!;
    const pal = this.pal;
    const key = this.opts.boss ? 'lava' : this.opts.palKey;
    const blob = (cx: number, cy: number, r: number, col: string) => { ctx.fillStyle = col; for (let dy = -r; dy <= r; dy += 2) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy))); ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2, 2); } };
    if (far) {
      ctx.fillStyle = pal.far;
      if (key === 'castle' || key === 'kingdom') {
        for (let x = 20; x < 960; x += 130) {
          const h = 60 + R() * 50;
          ctx.fillRect(x, GROUND - h, 44, h);
          ctx.fillRect(x - 8, GROUND - h - 12, 14, 14);
          ctx.fillRect(x + 38, GROUND - h - 12, 14, 14);
          for (let m = 0; m < 4; m++) ctx.fillRect(x + m * 12, GROUND - h - 6, 7, 7);
        }
      } else if (key === 'dungeon' || key === 'lava') {
        for (let x = 0; x < 960; x += 40) {
          const h = 30 + R() * 70;
          ctx.fillRect(x, 0, 22, h);
          ctx.fillRect(x + 6, h, 10, 14);
        }
        for (let x = 60; x < 960; x += 180) ctx.fillRect(x, GROUND - 90 - R() * 40, 50, 140);
      } else {
        for (let x = -40; x < 980; x += 90) {
          const h = 50 + R() * 70;
          const w = 110 + R() * 70;
          for (let r = 0; r < h; r += 3) {
            const ww = Math.max(4, w * (r / h));
            ctx.fillRect(Math.round(x + (w - ww) / 2), GROUND - h + r, Math.round(ww), 3);
          }
          if (key === 'mountain') {
            ctx.fillStyle = '#ffffff';
            for (let r = 0; r < h * 0.3; r += 3) {
              const ww = Math.max(4, w * (r / h));
              ctx.fillRect(Math.round(x + (w - ww) / 2), GROUND - h + r, Math.round(ww), 3);
            }
            ctx.fillStyle = pal.far;
          }
        }
      }
    } else {
      // mid hills
      ctx.fillStyle = pal.mid;
      for (let x = -60; x < 1000; x += 150) {
        const h = 26 + R() * 30;
        const w = 170 + R() * 60;
        for (let r = 0; r < h; r += 3) {
          const ww = w * Math.sqrt(Math.max(0, 1 - Math.pow(r / h, 2)));
          ctx.fillRect(Math.round(x + (w - ww) / 2), GROUND - r - 3, Math.round(ww), 3);
        }
      }
      // decorations
      for (let x = 40; x < 960; x += 85 + R() * 50) {
        const y = GROUND;
        if (key === 'valley' || key === 'forest') {
          ctx.fillStyle = '#1d1330'; ctx.fillRect(x + 8, y - 34, 9, 34);
          ctx.fillStyle = pal.deco2; ctx.fillRect(x + 9, y - 34, 7, 34);
          blob(x + 12, y - 48, 20, '#1d1330'); blob(x + 1, y - 40, 12, '#1d1330'); blob(x + 24, y - 40, 12, '#1d1330');
          blob(x + 12, y - 48, 18, pal.deco); blob(x + 1, y - 40, 10, pal.deco); blob(x + 24, y - 40, 10, pal.deco);
          blob(x + 8, y - 54, 9, pal.mid); blob(x - 1, y - 43, 5, pal.mid);
          ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 4, y - 58, 4, 2); ctx.fillRect(x + 18, y - 50, 3, 2);
        } else if (key === 'desert') {
          ctx.fillStyle = pal.deco;
          ctx.fillRect(x + 6, y - 30, 7, 30); ctx.fillRect(x, y - 22, 6, 4); ctx.fillRect(x, y - 26, 4, 8); ctx.fillRect(x + 13, y - 18, 6, 4); ctx.fillRect(x + 16, y - 24, 3, 8);
        } else if (key === 'mountain') {
          ctx.fillStyle = pal.deco;
          for (let r = 0; r < 26; r += 4) ctx.fillRect(x + 10 - r / 3, y - 34 + r, 2 + (r / 3) * 2, 4);
          ctx.fillStyle = '#fff'; ctx.fillRect(x + 7, y - 34, 8, 4);
        } else if (key === 'dungeon') {
          ctx.fillStyle = pal.deco;
          ctx.fillRect(x + 6, y - 20, 5, 20); ctx.fillRect(x + 3, y - 13, 4, 13); ctx.fillRect(x + 12, y - 11, 4, 11);
          ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 7, y - 18, 2, 6);
        } else if (key === 'lava') {
          ctx.fillStyle = '#2a1612'; ctx.fillRect(x, y - 18, 26, 18); ctx.fillRect(x + 4, y - 26, 16, 8);
          ctx.fillStyle = '#ff7a1c'; ctx.fillRect(x + 8, y - 14, 2, 10); ctx.fillRect(x + 16, y - 20, 2, 8);
        } else {
          ctx.fillStyle = pal.deco2; ctx.fillRect(x + 8, y - 36, 5, 36);
          ctx.fillStyle = pal.accent; ctx.fillRect(x + 2, y - 36, 17, 10);
          ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x + 2, y - 28, 17, 2);
        }
      }
    }
    return c;
  }
}