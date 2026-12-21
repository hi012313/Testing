import { sound } from './audio';
import { JETS, LEVELS } from './data';
import { BossDrawPart, drawBoss, drawEnemy, drawPlayerJet, drawWingmanDrone, EnemyKind } from './sprites';
import {
  BossId,
  GamePhase,
  HudSnapshot,
  JetId,
  LevelSpec,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  color: string;
  core: string;
  kind: 'cannon' | 'missile' | 'rail' | 'enemy_orb' | 'enemy_needle' | 'enemy_missile' | 'bomb_carpet';
  homing?: boolean;
  life: number;
  maxLife: number;
  angle: number;
}

interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  score: number;
  age: number;
  fireTimer: number;
  pattern: 'straight' | 'sine' | 'swoop_l' | 'swoop_r' | 'hover' | 'carrier';
  baseX: number;
  flash: number;
  dropKind?: PickupKind;
  angle: number;
}

type PickupKind = 'medal' | 'power' | 'repair' | 'special' | 'wingman';

interface Pickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: PickupKind;
  age: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  grow: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'spark' | 'smoke' | 'ring' | 'debris' | 'trail';
  angle?: number;
  spin?: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface Cloud {
  x: number;
  y: number;
  r: number;
  speed: number;
  layer: 0 | 1;
  alpha: number;
  lobes: { ox: number; oy: number; r: number }[];
}

interface Island {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  speed: number;
  hasBase: boolean;
  hasRig: boolean;
  seed: number;
}

interface LaserBeam {
  ox: number; // offset from boss center
  oy: number;
  width: number;
  angle: number;
  warnTimer: number;
  activeTimer: number;
  maxWarn: number;
  maxActive: number;
  color: string;
  didDamageTick: number;
}

interface BossPart {
  id: string;
  ox: number;
  oy: number;
  hp: number;
  maxHp: number;
  radius: number;
  alive: boolean;
  flash: number;
  fireTimer: number;
}

interface BossState {
  id: BossId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  hp: number;
  maxHp: number;
  phase: number;
  maxPhases: number;
  entering: boolean;
  dying: boolean;
  dyingTimer: number;
  age: number;
  flash: number;
  attackTimer: number;
  subTimer: number;
  patternIndex: number;
  cloakAlpha: number;
  cloakTarget: number;
  radarRing: number; // 0..1 when scanning
  wingSweep: number; // 0..1 for Tu-160
  wingSweepTarget: number;
  dashTimer: number;
  parts: BossPart[];
  lasers: LaserBeam[];
  scale: number;
}

interface ContrailPoint {
  x: number;
  y: number;
  life: number;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHud: (hud: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private hudAccum = 0;
  private time = 0;

  private phase: GamePhase = 'TITLE_MENU';
  private jetId: JetId = 'f22';
  private levelIndex = 0;
  private loopCount = 0;
  private autoFire = true;
  private bestScore = 0;
  private clearedLevels: number[] = [];

  // Score & stats
  private score = 0;
  private combo = 1;
  private comboTimer = 0;
  private medals = 0;
  private enemiesDestroyed = 0;
  private bossesDefeated = 0;
  private damageTakenStage = 0;
  private stageTime = 0;

  // Player state
  private px = WORLD_WIDTH / 2;
  private py = WORLD_HEIGHT - 120;
  private pvx = 0;
  private pvy = 0;
  private bank = 0;
  private hp = 110;
  private maxHp = 110;
  private powerLevel = 1;
  private wingmen = 0;
  private specials = 2;
  private maxSpecials = 4;
  private specialCharge = 0;
  private fireTimer = 0;
  private missileTimer = 0;
  private invulnTimer = 0;
  private specialActiveTimer = 0;
  private specialKind: JetId | null = null;
  private cloakAlpha = 1;
  private contrailsL: ContrailPoint[] = [];
  private contrailsR: ContrailPoint[] = [];

  // Stage pacing
  private waveTimer = 0;
  private nextWaveIn = 0.8;
  private carrierTimer = 11;
  private boatTimer = 6.5;
  private waveCounter = 0;
  private bossWarningTimer = 0;
  private bossSpawned = false;
  private stageClearDelay = 0;

  // Entities
  private enemyIdSeq = 1;
  private playerBullets: Bullet[] = [];
  private enemyBullets: Bullet[] = [];
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private particles: Particle[] = [];
  private floats: FloatingText[] = [];
  private boss: BossState | null = null;

  // Environment
  private scrollY = 0;
  private clouds: Cloud[] = [];
  private islands: Island[] = [];
  private lightningAlpha = 0;
  private nextLightning = 5;
  private shake = 0;
  private hitStop = 0;
  private screenFlash = 0;
  private screenFlashColor = '#FFFFFF';
  private rainDrops: { x: number; y: number; len: number; speed: number }[] = [];

  // Inputs
  private keys = new Set<string>();
  private pointerActive = false;
  private pointerTargetX = WORLD_WIDTH / 2;
  private pointerTargetY = WORLD_HEIGHT - 120;
  private dpr = 1;

  // Title background showcase planes
  private titleScroll = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHud: (hud: HudSnapshot) => void,
    initialBestScore = 0,
    initialCleared: number[] = [],
    initialJet: JetId = 'f22'
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.onHud = onHud;
    this.bestScore = initialBestScore;
    this.clearedLevels = [...initialCleared];
    this.jetId = initialJet;

    this.initEnvironment();
    this.bindEvents();
    this.resize();
    this.emitHud();
  }

  private get level(): LevelSpec {
    return LEVELS[this.levelIndex] || LEVELS[0];
  }

  private initEnvironment() {
    this.clouds = [];
    for (let i = 0; i < 16; i++) {
      const layer: 0 | 1 = i < 10 ? 0 : 1;
      const baseR = layer === 0 ? 34 + Math.random() * 44 : 52 + Math.random() * 58;
      const lobes = [];
      const count = 4 + Math.floor(Math.random() * 3);
      for (let j = 0; j < count; j++) {
        lobes.push({
          ox: (Math.random() - 0.5) * baseR * 1.4,
          oy: (Math.random() - 0.5) * baseR * 0.75,
          r: baseR * (0.45 + Math.random() * 0.45),
        });
      }
      this.clouds.push({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * (WORLD_HEIGHT + 200) - 100,
        r: baseR,
        speed: layer === 0 ? 48 + Math.random() * 24 : 92 + Math.random() * 34,
        layer,
        alpha: layer === 0 ? 0.5 : 0.32,
        lobes,
      });
    }

    this.islands = [];
    for (let i = 0; i < 5; i++) {
      this.islands.push(this.makeIsland(Math.random() * WORLD_HEIGHT));
    }

    this.rainDrops = [];
    for (let i = 0; i < 45; i++) {
      this.rainDrops.push({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * WORLD_HEIGHT,
        len: 14 + Math.random() * 16,
        speed: 480 + Math.random() * 220,
      });
    }
  }

  private makeIsland(y: number): Island {
    const side = Math.random() < 0.5 ? 0 : 1;
    return {
      x: side === 0 ? 45 + Math.random() * 130 : WORLD_WIDTH - 45 - Math.random() * 130,
      y,
      rx: 46 + Math.random() * 54,
      ry: 32 + Math.random() * 44,
      rot: Math.random() * Math.PI,
      speed: 28,
      hasBase: Math.random() < 0.45,
      hasRig: Math.random() < 0.32,
      seed: Math.random() * 100,
    };
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private handleResize = () => {
    this.resize();
  };

  public resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * this.dpr));
    const h = Math.max(1, Math.round(rect.height * this.dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    sound.unlock();
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    if (this.phase === 'PLAYING') {
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyX' || code === 'KeyE') {
        this.triggerSpecial();
      } else if (code === 'Escape' || code === 'KeyP') {
        this.togglePause();
      }
    } else if (this.phase === 'PAUSED') {
      if (code === 'Escape' || code === 'KeyP') {
        this.togglePause();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private clientToWorld(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = (clientX - rect.left) / Math.max(1, rect.width);
    const sy = (clientY - rect.top) / Math.max(1, rect.height);
    return {
      x: Math.max(18, Math.min(WORLD_WIDTH - 18, sx * WORLD_WIDTH)),
      y: Math.max(40, Math.min(WORLD_HEIGHT - 28, sy * WORLD_HEIGHT)),
    };
  }

  private handlePointerDown = (e: PointerEvent) => {
    sound.unlock();
    if (this.phase !== 'PLAYING') return;
    this.pointerActive = true;
    const p = this.clientToWorld(e.clientX, e.clientY);
    const touchOffset = e.pointerType === 'touch' ? 48 : 0;
    this.pointerTargetX = p.x;
    this.pointerTargetY = Math.max(40, p.y - touchOffset);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.pointerActive || this.phase !== 'PLAYING') return;
    const p = this.clientToWorld(e.clientX, e.clientY);
    const touchOffset = e.pointerType === 'touch' ? 48 : 0;
    this.pointerTargetX = p.x;
    this.pointerTargetY = Math.max(40, p.y - touchOffset);
  };

  private handlePointerUp = () => {
    this.pointerActive = false;
  };

  // --- Public controls ---

  public start() {
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(rawDt, 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setJet(jetId: JetId) {
    this.jetId = jetId;
    this.emitHud();
  }

  public setLevel(levelIdx: number) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIdx));
    this.emitHud();
  }

  public toggleAutoFire() {
    this.autoFire = !this.autoFire;
    this.emitHud();
  }

  public toggleMute() {
    sound.unlock();
    sound.toggleMute();
    this.emitHud();
  }

  public startNewSortie(jetId?: JetId, levelIdx?: number) {
    sound.unlock();
    if (jetId) this.jetId = jetId;
    if (levelIdx !== undefined) this.levelIndex = levelIdx;
    this.loopCount = 0;
    this.score = 0;
    this.medals = 0;
    this.enemiesDestroyed = 0;
    this.bossesDefeated = 0;
    this.combo = 1;
    this.comboTimer = 0;

    const spec = JETS[this.jetId];
    this.maxHp = spec.maxHp;
    this.hp = spec.maxHp;
    this.powerLevel = 1;
    this.wingmen = 0;
    this.specials = 2;
    this.specialCharge = 0;

    this.resetStageEntities();
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public restartStage() {
    sound.unlock();
    const spec = JETS[this.jetId];
    this.maxHp = spec.maxHp;
    this.hp = spec.maxHp;
    this.specials = Math.max(2, this.specials);
    this.combo = 1;
    this.comboTimer = 0;
    this.resetStageEntities();
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public nextStage() {
    sound.unlock();
    if (this.levelIndex < LEVELS.length - 1) {
      this.levelIndex += 1;
    } else {
      this.levelIndex = 0;
      this.loopCount += 1;
    }
    this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.45));
    this.specials = Math.min(this.maxSpecials, this.specials + 1);
    this.resetStageEntities();
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTs = performance.now();
    }
    this.emitHud();
  }

  public returnToTitle() {
    this.resetStageEntities();
    this.phase = 'TITLE_MENU';
    this.emitHud();
  }

  private resetStageEntities() {
    this.px = WORLD_WIDTH / 2;
    this.py = WORLD_HEIGHT - 120;
    this.pvx = 0;
    this.pvy = 0;
    this.bank = 0;
    this.pointerActive = false;
    this.invulnTimer = 1.6;
    this.specialActiveTimer = 0;
    this.specialKind = null;
    this.cloakAlpha = 1;
    this.contrailsL = [];
    this.contrailsR = [];

    this.waveTimer = 0;
    this.stageTime = 0;
    this.damageTakenStage = 0;
    this.nextWaveIn = 0.7;
    this.carrierTimer = 10.5;
    this.boatTimer = 6.2;
    this.waveCounter = 0;
    this.bossWarningTimer = 0;
    this.bossSpawned = false;
    this.stageClearDelay = 0;

    this.playerBullets = [];
    this.enemyBullets = [];
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.floats = [];
    this.boss = null;
    this.shake = 0;
    this.hitStop = 0;
    this.screenFlash = 0;
  }

  public triggerSpecial() {
    if (this.phase !== 'PLAYING') return;
    if (this.specials <= 0 || this.specialActiveTimer > 0.25) return;

    sound.unlock();
    this.specials -= 1;
    this.specialKind = this.jetId;
    this.specialActiveTimer = this.jetId === 'f16' ? 2.1 : 1.55;
    this.invulnTimer = Math.max(this.invulnTimer, 2.5);
    this.shake = 12;
    this.screenFlash = 0.55;
    this.screenFlashColor =
      this.jetId === 'f22' ? '#38BDF8' : this.jetId === 'su57' ? '#FB923C' : this.jetId === 'f16' ? '#FDE047' : '#34D399';
    sound.playSpecial();

    // Clear enemy bullets and convert them into medal dust!
    for (const b of this.enemyBullets) {
      this.spawnParticle(b.x, b.y, (Math.random() - 0.5) * 80, (Math.random() - 0.5) * 80, 4, 0.35, '#FDE68A', 'spark');
      if (Math.random() < 0.28) {
        this.pickups.push({ x: b.x, y: b.y, vx: 0, vy: 55, kind: 'medal', age: 0 });
      }
    }
    this.enemyBullets = [];

    // Shockwave ring
    this.particles.push({
      x: this.px,
      y: this.py,
      vx: 0,
      vy: 0,
      size: 20,
      grow: 780,
      life: 0.6,
      maxLife: 0.6,
      color: this.screenFlashColor,
      kind: 'ring',
    });

    if (this.jetId === 'f22') {
      // EMP Stealth Burst — rail volley across the lane
      this.cloakAlpha = 0.55;
      for (let i = -3; i <= 3; i++) {
        this.playerBullets.push({
          x: this.px + i * 26,
          y: this.py - 20,
          vx: i * 18,
          vy: -980,
          damage: 95,
          radius: 10,
          color: '#38BDF8',
          core: '#FFFFFF',
          kind: 'rail',
          life: 1.4,
          maxLife: 1.4,
          angle: 0,
        });
      }
      this.damageAllScreenEnemies(115);
    } else if (this.jetId === 'su57') {
      // Cluster Salvo — heavy explosions everywhere
      for (let i = 0; i < 14; i++) {
        const bx = 50 + Math.random() * (WORLD_WIDTH - 100);
        const by = 80 + Math.random() * (WORLD_HEIGHT - 260);
        this.spawnExplosion(bx, by, 1.35);
      }
      this.damageAllScreenEnemies(165);
    } else if (this.jetId === 'f16') {
      // Afterburner Rush — invulnerable dash + rapid homing burst
      this.damageAllScreenEnemies(95);
    } else {
      // Eurofighter Meteor Storm — 12 high-velocity homing missiles
      for (let i = 0; i < 12; i++) {
        const ang = -Math.PI / 2 + (i - 5.5) * 0.24;
        this.playerBullets.push({
          x: this.px + (i % 2 === 0 ? -18 : 18),
          y: this.py - 6,
          vx: Math.cos(ang) * 420,
          vy: Math.sin(ang) * 420,
          damage: 65,
          radius: 7,
          color: '#10B981',
          core: '#ECFDF5',
          kind: 'missile',
          homing: true,
          life: 2.6,
          maxLife: 2.6,
          angle: ang + Math.PI / 2,
        });
      }
      this.damageAllScreenEnemies(80);
    }

    this.addFloat(this.px, this.py - 46, JETS[this.jetId].specialName.toUpperCase(), this.screenFlashColor, 18);
    this.emitHud();
  }

  private damageAllScreenEnemies(dmg: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hp -= dmg;
      e.flash = 0.14;
      if (e.hp <= 0) {
        this.killEnemy(e, i);
      }
    }
    if (this.boss && !this.boss.dying) {
      this.damageBoss(dmg * 1.4, this.boss.x, this.boss.y);
    }
  }

  // --- Update Loop ---

  private update(dt: number) {
    this.time += dt;
    this.titleScroll += dt * 75;

    // Update environment in all non-paused states
    if (this.phase !== 'PAUSED') {
      const speedMult = this.phase === 'PLAYING' && this.specialActiveTimer > 0 && this.specialKind === 'f16' ? 2.1 : 1;
      this.scrollY += dt * 130 * speedMult;
      for (const isl of this.islands) {
        isl.y += isl.speed * dt * speedMult;
        if (isl.y - isl.ry > WORLD_HEIGHT + 80) {
          Object.assign(isl, this.makeIsland(-100 - Math.random() * 140));
        }
      }
      for (const c of this.clouds) {
        c.y += c.speed * dt * speedMult;
        if (c.y - c.r > WORLD_HEIGHT + 120) {
          c.y = -c.r - 80 - Math.random() * 80;
          c.x = Math.random() * WORLD_WIDTH;
        }
      }
      if (this.level.weather === 'storm') {
        for (const r of this.rainDrops) {
          r.x -= r.speed * 0.24 * dt;
          r.y += r.speed * dt;
          if (r.y > WORLD_HEIGHT + 20) {
            r.y = -20;
            r.x = Math.random() * (WORLD_WIDTH + 120);
          }
        }
        this.nextLightning -= dt;
        if (this.nextLightning <= 0) {
          this.lightningAlpha = 0.28 + Math.random() * 0.16;
          this.nextLightning = 4.5 + Math.random() * 5;
        }
        this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.4);
      } else {
        this.lightningAlpha = 0;
      }
    }

    if (this.phase !== 'PLAYING') {
      this.shake = Math.max(0, this.shake - dt * 28);
      this.screenFlash = Math.max(0, this.screenFlash - dt * 1.8);
      this.updateParticles(dt);
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    this.stageTime += dt;
    this.shake = Math.max(0, this.shake - dt * 28);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 1.8);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    if (this.specialActiveTimer > 0) {
      this.specialActiveTimer -= dt;
      if (this.specialKind === 'f16' && Math.random() < dt * 18) {
        this.playerBullets.push({
          x: this.px + (Math.random() - 0.5) * 32,
          y: this.py - 18,
          vx: (Math.random() - 0.5) * 140,
          vy: -760,
          damage: 24,
          radius: 6,
          color: '#FDE047',
          core: '#FFFFFF',
          kind: 'missile',
          homing: true,
          life: 1.8,
          maxLife: 1.8,
          angle: 0,
        });
      }
      if (this.specialKind === 'su57' && Math.random() < dt * 9) {
        const bx = 60 + Math.random() * (WORLD_WIDTH - 120);
        const by = 90 + Math.random() * (WORLD_HEIGHT - 300);
        this.spawnExplosion(bx, by, 1.0);
      }
      if (this.specialActiveTimer <= 0) {
        this.specialKind = null;
        this.cloakAlpha = 1;
      }
    } else {
      this.cloakAlpha = Math.min(1, this.cloakAlpha + dt * 2.5);
    }

    this.updatePlayer(dt);
    this.updateStageWaves(dt);
    this.updateBullets(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);

    if (this.stageClearDelay > 0) {
      this.stageClearDelay -= dt;
      if (this.stageClearDelay <= 0) {
        this.completeStage();
      }
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.065) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number) {
    const spec = JETS[this.jetId];
    let dx = 0;
    let dy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      this.pvx = dx * spec.speed;
      this.pvy = dy * spec.speed;
      this.px += this.pvx * dt;
      this.py += this.pvy * dt;
    } else if (this.pointerActive) {
      const toX = this.pointerTargetX - this.px;
      const toY = this.pointerTargetY - this.py;
      const dist = Math.hypot(toX, toY);
      const maxMove = spec.speed * 1.45 * dt;
      if (dist > 1) {
        const move = Math.min(dist, maxMove);
        this.pvx = (toX / dist) * (move / dt);
        this.pvy = (toY / dist) * (move / dt);
        this.px += (toX / dist) * move;
        this.py += (toY / dist) * move;
      } else {
        this.pvx = 0;
        this.pvy = 0;
      }
    } else {
      this.pvx *= 0.78;
      this.pvy *= 0.78;
    }

    this.px = Math.max(24, Math.min(WORLD_WIDTH - 24, this.px));
    this.py = Math.max(54, Math.min(WORLD_HEIGHT - 34, this.py));

    const targetBank = Math.max(-1, Math.min(1, this.pvx / spec.speed));
    this.bank += (targetBank - this.bank) * Math.min(1, dt * 12);

    // Wingtip contrails
    const span = this.jetId === 'f16' ? 22 : 26;
    if (Math.random() < 0.75) {
      this.contrailsL.push({ x: this.px - span * (1 - Math.abs(this.bank) * 0.14), y: this.py + 14, life: 0.42 });
      this.contrailsR.push({ x: this.px + span * (1 - Math.abs(this.bank) * 0.14), y: this.py + 14, life: 0.42 });
    }
    for (let i = this.contrailsL.length - 1; i >= 0; i--) {
      this.contrailsL[i].y += 160 * dt;
      this.contrailsL[i].life -= dt;
      if (this.contrailsL[i].life <= 0) this.contrailsL.splice(i, 1);
    }
    for (let i = this.contrailsR.length - 1; i >= 0; i--) {
      this.contrailsR[i].y += 160 * dt;
      this.contrailsR[i].life -= dt;
      if (this.contrailsR[i].life <= 0) this.contrailsR.splice(i, 1);
    }

    // Weapons
    const firing = this.autoFire || this.keys.has('Space') || this.keys.has('KeyZ') || this.pointerActive;
    this.fireTimer -= dt;
    this.missileTimer -= dt;

    if (firing && this.fireTimer <= 0 && this.stageClearDelay <= 0) {
      this.fireTimer = 1 / (spec.fireRate * (1 + (this.powerLevel - 1) * 0.1));
      this.firePrimaryWeapons();
    }
    if (firing && this.missileTimer <= 0 && this.stageClearDelay <= 0) {
      const mInterval = this.jetId === 'eurofighter' ? 0.65 : this.jetId === 'f16' ? 0.78 : this.jetId === 'su57' ? 0.92 : 0.72;
      this.missileTimer = Math.max(0.36, mInterval - (this.powerLevel - 1) * 0.08);
      if (this.powerLevel >= 2 || this.jetId === 'eurofighter') {
        this.fireSecondaryMissiles();
      }
    }
  }

  private firePrimaryWeapons() {
    const spec = JETS[this.jetId];
    const dmg = spec.damage * (1 + (this.powerLevel - 1) * 0.12);
    const spd = spec.bulletSpeed;
    const c = spec.colors.afterburner;

    const push = (ox: number, oy: number, vx: number, vy: number, d: number, col = c, r = 4.2) => {
      this.playerBullets.push({
        x: this.px + ox,
        y: this.py + oy,
        vx,
        vy,
        damage: d,
        radius: r,
        color: col,
        core: '#FFFFFF',
        kind: 'cannon',
        life: 1.4,
        maxLife: 1.4,
        angle: Math.atan2(vy, vx) + Math.PI / 2,
      });
    };

    if (this.jetId === 'f22') {
      push(-7, -20, 0, -spd, dmg, '#38BDF8', 4.6);
      push(7, -20, 0, -spd, dmg, '#38BDF8', 4.6);
      if (this.powerLevel >= 2) {
        push(-18, -8, -32, -spd * 0.97, dmg * 0.72, '#FBBF24', 3.8);
        push(18, -8, 32, -spd * 0.97, dmg * 0.72, '#FBBF24', 3.8);
      }
      if (this.powerLevel >= 3) {
        push(0, -28, 0, -spd * 1.12, dmg * 0.95, '#E0F2FE', 5.2);
      }
      if (this.powerLevel >= 4) {
        push(-22, 0, -145, -spd * 0.92, dmg * 0.65, '#38BDF8', 3.8);
        push(22, 0, 145, -spd * 0.92, dmg * 0.65, '#38BDF8', 3.8);
      }
    } else if (this.jetId === 'su57') {
      push(-10, -20, -20, -spd, dmg, '#FB923C', 5.2);
      push(10, -20, 20, -spd, dmg, '#FB923C', 5.2);
      if (this.powerLevel >= 2) {
        push(-20, -6, -95, -spd * 0.94, dmg * 0.8, '#EF4444', 4.5);
        push(20, -6, 95, -spd * 0.94, dmg * 0.8, '#EF4444', 4.5);
      }
      if (this.powerLevel >= 3) {
        push(0, -26, 0, -spd * 1.05, dmg * 1.05, '#FDE047', 5.6);
      }
      if (this.powerLevel >= 4) {
        push(-26, 0, -185, -spd * 0.88, dmg * 0.75, '#FB923C', 4.5);
        push(26, 0, 185, -spd * 0.88, dmg * 0.75, '#FB923C', 4.5);
      }
    } else if (this.jetId === 'f16') {
      push(-5, -24, 0, -spd, dmg, '#FDE047', 3.8);
      push(5, -24, 0, -spd, dmg, '#FDE047', 3.8);
      if (this.powerLevel >= 2) {
        push(-19, -2, -25, -spd, dmg * 0.68, '#F97316', 3.5);
        push(19, -2, 25, -spd, dmg * 0.68, '#F97316', 3.5);
      }
      if (this.powerLevel >= 3) {
        push(-12, -16, -80, -spd * 0.96, dmg * 0.65, '#FDE047', 3.6);
        push(12, -16, 80, -spd * 0.96, dmg * 0.65, '#FDE047', 3.6);
      }
      if (this.powerLevel >= 4) {
        push(-23, 2, -140, -spd * 0.94, dmg * 0.62, '#F97316', 3.5);
        push(23, 2, 140, -spd * 0.94, dmg * 0.62, '#F97316', 3.5);
      }
    } else {
      // Eurofighter
      push(-6, -22, 0, -spd, dmg, '#34D399', 4.2);
      push(6, -22, 0, -spd, dmg, '#34D399', 4.2);
      if (this.powerLevel >= 2) {
        push(-18, -2, -60, -spd * 0.96, dmg * 0.72, '#60A5FA', 3.9);
        push(18, -2, 60, -spd * 0.96, dmg * 0.72, '#60A5FA', 3.9);
      }
      if (this.powerLevel >= 3) {
        push(-12, -14, -120, -spd * 0.92, dmg * 0.65, '#34D399', 3.8);
        push(12, -14, 120, -spd * 0.92, dmg * 0.65, '#34D399', 3.8);
      }
      if (this.powerLevel >= 4) {
        push(0, -28, 0, -spd * 1.12, dmg * 0.95, '#6EE7B7', 5.0);
      }
    }

    // Autonomous wingman drones fire!
    for (let w = 0; w < this.wingmen; w++) {
      const wx = this.px + (w === 0 ? -46 : 46);
      const wy = this.py + 14 + Math.sin(this.time * 4 + w * Math.PI) * 5;
      this.playerBullets.push({
        x: wx,
        y: wy - 10,
        vx: 0,
        vy: -spd * 0.95,
        damage: dmg * 0.55,
        radius: 3.5,
        color: c,
        core: '#FFFFFF',
        kind: 'cannon',
        life: 1.2,
        maxLife: 1.2,
        angle: 0,
      });
    }

    sound.playShot(this.jetId === 'f16' ? 1.18 : this.jetId === 'su57' ? 0.82 : 1.0);
  }

  private fireSecondaryMissiles() {
    const count = this.powerLevel >= 4 ? 4 : this.jetId === 'eurofighter' && this.powerLevel >= 2 ? 4 : 2;
    const dmg = this.jetId === 'su57' ? 42 : this.jetId === 'eurofighter' ? 32 : 28;
    const color = JETS[this.jetId].colors.accent;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = Math.floor(i / 2) * 14 + 18;
      this.playerBullets.push({
        x: this.px + side * spread,
        y: this.py + 4,
        vx: side * (90 + Math.floor(i / 2) * 70),
        vy: -260,
        damage: dmg,
        radius: 5.5,
        color,
        core: '#FFFFFF',
        kind: 'missile',
        homing: true,
        life: 2.3,
        maxLife: 2.3,
        angle: 0,
      });
    }
    sound.playMissile();
  }

  // --- Wave Choreography ---

  private updateStageWaves(dt: number) {
    if (this.bossSpawned) return;

    this.waveTimer += dt;
    const dur = this.level.durationSec;

    if (this.waveTimer >= dur - 3.6 && this.bossWarningTimer <= 0 && !this.boss) {
      this.bossWarningTimer = 3.5;
      sound.playBossWarning();
      this.emitHud();
    }

    if (this.bossWarningTimer > 0) {
      this.bossWarningTimer -= dt;
      if (this.bossWarningTimer <= 0) {
        this.spawnBoss(this.level.bossId);
      }
      return;
    }

    // Regular supply chopper drops power/repair/wingman
    this.carrierTimer -= dt;
    if (this.carrierTimer <= 0) {
      this.carrierTimer = 11.5;
      const dropPool: PickupKind[] = ['power', 'wingman', 'repair', 'special'];
      let drop: PickupKind = 'power';
      if (this.hp < this.maxHp * 0.52) drop = 'repair';
      else if (this.powerLevel < 4 && Math.random() < 0.52) drop = 'power';
      else if (this.wingmen < 2 && Math.random() < 0.45) drop = 'wingman';
      else drop = dropPool[Math.floor(Math.random() * dropPool.length)];
      this.spawnEnemy('carrier', 80 + Math.random() * (WORLD_WIDTH - 160), -35, 'carrier', drop);
    }

    // Sea missile frigate
    this.boatTimer -= dt;
    if (this.boatTimer <= 0) {
      this.boatTimer = 8.5 - this.levelIndex * 1.1;
      this.spawnEnemy('boat', 70 + Math.random() * (WORLD_WIDTH - 140), -50, 'straight');
    }

    // Air squadron waves
    this.nextWaveIn -= dt;
    if (this.nextWaveIn <= 0) {
      this.waveCounter += 1;
      const diff = 1 + this.levelIndex * 0.25 + this.loopCount * 0.3;
      const roll = this.waveCounter % 6;

      if (roll === 1) {
        // V-formation drone sweep
        const cx = 120 + Math.random() * (WORLD_WIDTH - 240);
        for (let i = -2; i <= 2; i++) {
          this.spawnEnemy('drone', cx + i * 42, -30 - Math.abs(i) * 28, 'straight');
        }
        this.nextWaveIn = Math.max(2.1, 3.0 / Math.sqrt(diff));
      } else if (roll === 2) {
        // Sine-weaving interceptor squad
        const sx = 100 + Math.random() * (WORLD_WIDTH - 200);
        for (let i = 0; i < 4; i++) {
          this.spawnEnemy('interceptor', sx, -30 - i * 54, 'sine');
        }
        this.nextWaveIn = Math.max(2.4, 3.4 / Math.sqrt(diff));
      } else if (roll === 3) {
        // Flank swoopers
        for (let i = 0; i < 3; i++) {
          this.spawnEnemy('drone', 85 + i * 24, -30 - i * 40, 'swoop_r');
          this.spawnEnemy('drone', WORLD_WIDTH - 85 - i * 24, -30 - i * 40, 'swoop_l');
        }
        this.nextWaveIn = 2.8;
      } else if (roll === 4) {
        // Twin-rotor heavy gunship
        this.spawnEnemy('gunship', 150 + Math.random() * (WORLD_WIDTH - 300), -50, 'hover');
        this.spawnEnemy('interceptor', 70, -70, 'straight');
        this.spawnEnemy('interceptor', WORLD_WIDTH - 70, -70, 'straight');
        this.nextWaveIn = 4.0;
      } else if (roll === 5) {
        // Medium twin-engine bombers
        this.spawnEnemy('bomber_sm', 130, -55, 'straight');
        this.spawnEnemy('bomber_sm', WORLD_WIDTH - 130, -90, 'straight');
        this.nextWaveIn = 3.8;
      } else {
        // Ace swarm
        for (let i = 0; i < 5; i++) {
          this.spawnEnemy('interceptor', 75 + i * 96, -30 - (i % 2) * 38, i % 2 === 0 ? 'sine' : 'straight');
        }
        this.nextWaveIn = 3.2;
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, pattern: Enemy['pattern'], dropKind?: PickupKind) {
    const scale = 1 + this.levelIndex * 0.28 + this.loopCount * 0.55;
    const baseStats: Record<EnemyKind, { hp: number; r: number; score: number; vy: number; fire: number }> = {
      drone: { hp: 20, r: 15, score: 150, vy: 185, fire: 1.4 + Math.random() * 1.4 },
      interceptor: { hp: 46, r: 19, score: 320, vy: 145, fire: 1.1 + Math.random() * 0.9 },
      gunship: { hp: 210, r: 28, score: 1100, vy: 82, fire: 0.95 },
      bomber_sm: { hp: 165, r: 30, score: 850, vy: 76, fire: 1.15 },
      carrier: { hp: 85, r: 22, score: 600, vy: 95, fire: 999 },
      boat: { hp: 140, r: 24, score: 700, vy: 36, fire: 1.6 },
    };
    const st = baseStats[kind];
    this.enemies.push({
      id: this.enemyIdSeq++,
      kind,
      x,
      y,
      vx: 0,
      vy: st.vy,
      hp: Math.round(st.hp * scale),
      maxHp: Math.round(st.hp * scale),
      radius: st.r,
      score: st.score,
      age: 0,
      fireTimer: st.fire,
      pattern,
      baseX: x,
      flash: 0,
      dropKind,
      angle: 0,
    });
  }

  private updateEnemies(dt: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.age += dt;
      e.flash = Math.max(0, e.flash - dt);

      if (e.pattern === 'sine') {
        e.x = e.baseX + Math.sin(e.age * 2.8) * 68;
        e.y += e.vy * dt;
      } else if (e.pattern === 'swoop_r') {
        e.x += (85 + e.age * 60) * dt;
        e.y += e.vy * 0.85 * dt;
      } else if (e.pattern === 'swoop_l') {
        e.x -= (85 + e.age * 60) * dt;
        e.y += e.vy * 0.85 * dt;
      } else if (e.pattern === 'hover') {
        if (e.y < 155) e.y += e.vy * dt;
        else if (e.age > 9.5) e.y += e.vy * 1.4 * dt;
        else e.x = e.baseX + Math.sin(e.age * 1.3) * 85;
      } else if (e.pattern === 'carrier') {
        e.y += e.vy * dt;
        e.x = e.baseX + Math.sin(e.age * 2) * 32;
      } else {
        e.y += e.vy * dt;
      }

      if (e.kind !== 'boat' && e.kind !== 'carrier') {
        e.angle = Math.max(-0.35, Math.min(0.35, (e.x - e.baseX) * -0.002));
      }

      // Enemy firing logic
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 20 && e.y < WORLD_HEIGHT - 160 && this.stageClearDelay <= 0) {
        this.enemyFire(e);
      }

      // Player collision
      if (this.invulnTimer <= 0 && Math.hypot(e.x - this.px, e.y - this.py) < e.radius + 7) {
        this.damagePlayer(22);
        e.hp -= 60;
        e.flash = 0.12;
        if (e.hp <= 0) {
          this.killEnemy(e, i);
          continue;
        }
      }

      if (e.y > WORLD_HEIGHT + 90 || e.x < -100 || e.x > WORLD_WIDTH + 100) {
        this.enemies.splice(i, 1);
      }
    }
  }

  private enemyFire(e: Enemy) {
    const aim = Math.atan2(this.py - e.y, this.px - e.x);
    const bSpd = 215 + this.levelIndex * 28 + this.loopCount * 22;

    if (e.kind === 'drone') {
      e.fireTimer = 2.6;
      this.spawnEnemyBullet(e.x, e.y + 12, Math.cos(aim) * bSpd, Math.sin(aim) * bSpd, 'enemy_orb', 5.2, '#EF4444');
    } else if (e.kind === 'interceptor') {
      e.fireTimer = 1.65;
      this.spawnEnemyBullet(e.x - 8, e.y + 10, Math.cos(aim) * (bSpd + 35), Math.sin(aim) * (bSpd + 35), 'enemy_needle', 4.6, '#F97316');
      this.spawnEnemyBullet(e.x + 8, e.y + 10, Math.cos(aim) * (bSpd + 35), Math.sin(aim) * (bSpd + 35), 'enemy_needle', 4.6, '#F97316');
    } else if (e.kind === 'gunship') {
      e.fireTimer = 1.35;
      for (let k = -2; k <= 2; k++) {
        const a = aim + k * 0.22;
        this.spawnEnemyBullet(e.x, e.y + 18, Math.cos(a) * bSpd, Math.sin(a) * bSpd, 'enemy_orb', 6.2, '#EF4444');
      }
    } else if (e.kind === 'bomber_sm') {
      e.fireTimer = 1.6;
      for (let k = -1; k <= 1; k++) {
        const a = Math.PI / 2 + k * 0.34;
        this.spawnEnemyBullet(e.x, e.y + 16, Math.cos(a) * (bSpd - 20), Math.sin(a) * (bSpd - 20), 'enemy_orb', 6.5, '#F59E0B');
      }
    } else if (e.kind === 'boat') {
      e.fireTimer = 2.0;
      for (let k = -1; k <= 1; k++) {
        const a = aim + k * 0.25;
        this.spawnEnemyBullet(e.x, e.y + 10, Math.cos(a) * (bSpd - 15), Math.sin(a) * (bSpd - 15), 'enemy_missile', 5.5, '#F97316');
      }
    }
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    vx: number,
    vy: number,
    kind: Bullet['kind'],
    radius: number,
    color: string
  ) {
    this.enemyBullets.push({
      x,
      y,
      vx,
      vy,
      damage: 18,
      radius,
      color,
      core: '#FEF2F2',
      kind,
      life: 6,
      maxLife: 6,
      angle: Math.atan2(vy, vx) + Math.PI / 2,
    });
  }

  private killEnemy(e: Enemy, idx: number) {
    this.enemies.splice(idx, 1);
    this.enemiesDestroyed += 1;
    const pts = e.score * this.combo;
    this.addScore(pts);
    this.bumpCombo();

    const scale = e.kind === 'gunship' || e.kind === 'bomber_sm' ? 1.45 : e.kind === 'boat' ? 1.25 : 0.9;
    this.spawnExplosion(e.x, e.y, scale);
    sound.playExplosion(scale > 1.3 ? 'large' : scale > 1.0 ? 'medium' : 'small');
    if (scale > 1.2) this.shake = Math.max(this.shake, 5.5);

    this.addFloat(e.x, e.y - 10, `+${pts}`, '#FDE68A', 13);

    // Special charge gain
    this.specialCharge += e.kind === 'gunship' ? 0.14 : 0.045;
    if (this.specialCharge >= 1) {
      this.specialCharge -= 1;
      if (this.specials < this.maxSpecials) {
        this.specials += 1;
        this.addFloat(this.px, this.py - 32, 'SPECIAL +1', '#38BDF8', 14);
      }
    }

    if (e.dropKind) {
      this.pickups.push({ x: e.x, y: e.y, vx: 0, vy: 70, kind: e.dropKind, age: 0 });
    } else if (Math.random() < (e.kind === 'drone' ? 0.35 : 0.68)) {
      const mCount = e.kind === 'gunship' || e.kind === 'bomber_sm' ? 3 : 1;
      for (let m = 0; m < mCount; m++) {
        this.pickups.push({
          x: e.x + (Math.random() - 0.5) * 26,
          y: e.y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 35,
          vy: 75 + Math.random() * 25,
          kind: 'medal',
          age: 0,
        });
      }
    }
  }

  // --- Boss Architecture (B-52, B-2, Tu-160) ---

  private spawnBoss(bossId: BossId) {
    this.bossSpawned = true;
    const loopMul = 1 + this.loopCount * 0.6;
    const hpMap: Record<BossId, number> = { b52: 3400, b2: 4300, tu160: 5400 };
    const maxHp = Math.round(hpMap[bossId] * loopMul);

    let parts: BossPart[] = [];
    if (bossId === 'b52') {
      const pHp = Math.round(620 * loopMul);
      parts = [
        { id: 'L_OUT', ox: -108, oy: -28, hp: pHp, maxHp: pHp, radius: 22, alive: true, flash: 0, fireTimer: 1.5 },
        { id: 'L_IN', ox: -58, oy: -8, hp: pHp, maxHp: pHp, radius: 22, alive: true, flash: 0, fireTimer: 1.0 },
        { id: 'R_IN', ox: 58, oy: -8, hp: pHp, maxHp: pHp, radius: 22, alive: true, flash: 0, fireTimer: 1.2 },
        { id: 'R_OUT', ox: 108, oy: -28, hp: pHp, maxHp: pHp, radius: 22, alive: true, flash: 0, fireTimer: 1.8 },
      ];
    } else if (bossId === 'tu160') {
      const pHp = Math.round(980 * loopMul);
      parts = [
        { id: 'ENG_L', ox: -46, oy: -6, hp: pHp, maxHp: pHp, radius: 26, alive: true, flash: 0, fireTimer: 1.1 },
        { id: 'ENG_R', ox: 46, oy: -6, hp: pHp, maxHp: pHp, radius: 26, alive: true, flash: 0, fireTimer: 1.4 },
      ];
    }

    this.boss = {
      id: bossId,
      x: WORLD_WIDTH / 2,
      y: -140,
      targetX: WORLD_WIDTH / 2,
      targetY: 165,
      hp: maxHp,
      maxHp,
      phase: 1,
      maxPhases: bossId === 'tu160' ? 3 : 2,
      entering: true,
      dying: false,
      dyingTimer: 0,
      age: 0,
      flash: 0,
      attackTimer: 1.5,
      subTimer: 0,
      patternIndex: 0,
      cloakAlpha: 1,
      cloakTarget: 1,
      radarRing: 0,
      wingSweep: 0,
      wingSweepTarget: 0,
      dashTimer: 0,
      parts,
      lasers: [],
      scale: bossId === 'b52' ? 0.94 : bossId === 'b2' ? 1.0 : 0.96,
    };
    this.emitHud();
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    b.age += dt;
    b.flash = Math.max(0, b.flash - dt);
    b.radarRing = b.radarRing > 0 ? Math.max(0, b.radarRing - dt * 1.1) : 0;

    for (const p of b.parts) {
      p.flash = Math.max(0, p.flash - dt);
    }

    if (b.dying) {
      b.dyingTimer -= dt;
      if (Math.random() < dt * 18) {
        const ex = b.x + (Math.random() - 0.5) * 230 * b.scale;
        const ey = b.y + (Math.random() - 0.5) * 110 * b.scale;
        this.spawnExplosion(ex, ey, 1.3 + Math.random() * 0.6);
        sound.playExplosion('large');
        this.shake = Math.max(this.shake, 9);
      }
      b.y += 22 * dt;
      if (b.dyingTimer <= 0) {
        this.finishBossKill();
      }
      return;
    }

    // Smooth entrance
    if (b.entering) {
      b.y += (b.targetY - b.y) * Math.min(1, dt * 2.4);
      if (Math.abs(b.y - b.targetY) < 4) {
        b.entering = false;
      }
      return;
    }

    // Smooth wing sweep animation for Tu-160
    b.wingSweep += (b.wingSweepTarget - b.wingSweep) * Math.min(1, dt * 2.6);
    // Smooth cloak fade for B-2
    b.cloakAlpha += (b.cloakTarget - b.cloakAlpha) * Math.min(1, dt * 2.8);

    // Horizontal patrol / supersonic dash
    if (b.id === 'tu160' && b.dashTimer > 0) {
      b.dashTimer -= dt;
      b.wingSweepTarget = 1;
      b.x += (b.targetX - b.x) * Math.min(1, dt * 5.2);
      b.y = 148 + Math.sin(b.age * 5) * 16;
    } else {
      b.wingSweepTarget = b.phase >= 3 ? 0.45 : 0;
      const swayAmp = b.id === 'b52' ? 92 : b.id === 'b2' ? 128 : 112;
      const swaySpeed = b.id === 'b52' ? 0.62 : b.id === 'b2' ? 0.85 : 0.78;
      b.x = WORLD_WIDTH / 2 + Math.sin(b.age * swaySpeed) * swayAmp;
      b.y = 165 + Math.cos(b.age * 1.1) * 18;
    }

    // Phase transitions
    const hpRatio = b.hp / b.maxHp;
    if (b.id === 'b52' && b.phase === 1 && (hpRatio < 0.52 || b.parts.every((p) => !p.alive))) {
      b.phase = 2;
      this.onBossPhaseChange('PHASE 2 · FULL BARRAGE', '#EF4444');
    } else if (b.id === 'b2' && b.phase === 1 && hpRatio < 0.52) {
      b.phase = 2;
      b.cloakTarget = 1;
      this.onBossPhaseChange('PAYLOAD BAYS OPEN', '#F59E0B');
    } else if (b.id === 'tu160') {
      if (b.phase === 1 && hpRatio < 0.66) {
        b.phase = 2;
        this.onBossPhaseChange('MACH 2 SWEEP ENGAGED', '#38BDF8');
      } else if (b.phase === 2 && hpRatio < 0.34) {
        b.phase = 3;
        this.onBossPhaseChange('FINAL OVERDRIVE', '#EF4444');
      }
    }

    // Run boss-specific attack patterns
    if (b.id === 'b52') {
      this.updateB52Attacks(b, dt);
    } else if (b.id === 'b2') {
      this.updateB2Attacks(b, dt);
    } else {
      this.updateTu160Attacks(b, dt);
    }

    // Update boss laser beams
    for (let i = b.lasers.length - 1; i >= 0; i--) {
      const l = b.lasers[i];
      if (l.warnTimer > 0) {
        l.warnTimer -= dt;
      } else if (l.activeTimer > 0) {
        l.activeTimer -= dt;
        l.didDamageTick -= dt;
        if (l.didDamageTick <= 0 && this.invulnTimer <= 0) {
          const lx = b.x + l.ox * b.scale;
          const ly = b.y + l.oy * b.scale;
          const dx = this.px - lx;
          const dy = this.py - ly;
          const dirX = Math.sin(l.angle);
          const dirY = Math.cos(l.angle);
          const proj = dx * dirX + dy * dirY;
          if (proj > 0) {
            const perp = Math.abs(dx * dirY - dy * dirX);
            if (perp < l.width * 0.45 + 6) {
              this.damagePlayer(20);
              l.didDamageTick = 0.25;
            }
          }
        }
      } else {
        b.lasers.splice(i, 1);
      }
    }

    // Subtle body collision warning
    if (this.invulnTimer <= 0 && Math.abs(this.px - b.x) < 110 * b.scale && Math.abs(this.py - b.y) < 38 * b.scale) {
      this.damagePlayer(24);
    }
  }

  private onBossPhaseChange(label: string, color: string) {
    if (!this.boss) return;
    this.shake = 10;
    this.screenFlash = 0.35;
    this.screenFlashColor = color;
    this.spawnExplosion(this.boss.x, this.boss.y, 1.5);
    sound.playExplosion('large');
    this.addFloat(this.boss.x, this.boss.y + 62, label, color, 16);
    // Clear existing bullets lightly so phase switch feels fair
    this.enemyBullets = [];
    this.emitHud();
  }

  private updateB52Attacks(b: BossState, dt: number) {
    // Each living wing engine pod fires independently
    for (const p of b.parts) {
      if (!p.alive) continue;
      p.fireTimer -= dt;
      if (p.fireTimer <= 0) {
        p.fireTimer = b.phase >= 2 ? 1.55 : 2.1;
        const wx = b.x + p.ox * b.scale;
        const wy = b.y + p.oy * b.scale + 16;
        const aim = Math.atan2(this.py - wy, this.px - wx);
        this.spawnEnemyBullet(wx, wy, Math.cos(aim) * 235, Math.sin(aim) * 235, 'enemy_orb', 5.8, '#F59E0B');
        if (b.phase >= 2) {
          this.spawnEnemyBullet(wx, wy, Math.cos(aim - 0.22) * 215, Math.sin(aim - 0.22) * 215, 'enemy_orb', 5.2, '#EF4444');
          this.spawnEnemyBullet(wx, wy, Math.cos(aim + 0.22) * 215, Math.sin(aim + 0.22) * 215, 'enemy_orb', 5.2, '#EF4444');
        }
      }
    }

    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.patternIndex = (b.patternIndex + 1) % 3;
      if (b.patternIndex === 0) {
        // Carpet-bomb spread lanes
        const count = b.phase >= 2 ? 9 : 7;
        for (let i = 0; i < count; i++) {
          const ang = Math.PI / 2 + (i - (count - 1) / 2) * 0.22;
          this.spawnEnemyBullet(b.x, b.y + 42, Math.cos(ang) * 205, Math.sin(ang) * 205, 'enemy_missile', 6.5, '#EF4444');
        }
        b.attackTimer = b.phase >= 2 ? 1.85 : 2.4;
      } else if (b.patternIndex === 1) {
        // Sweeping double-curtain burst
        for (let i = -3; i <= 3; i++) {
          this.spawnEnemyBullet(b.x + i * 44, b.y + 24, i * 16, 210, 'enemy_orb', 6.4, '#F97316');
        }
        b.attackTimer = 2.0;
      } else {
        // Radial nose turret burst
        const rays = b.phase >= 2 ? 14 : 10;
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * Math.PI * 2 + b.age * 0.6;
          this.spawnEnemyBullet(b.x, b.y + 38, Math.cos(a) * 195, Math.sin(a) * 195, 'enemy_orb', 5.4, '#EF4444');
        }
        b.attackTimer = 2.2;
      }
    }
  }

  private updateB2Attacks(b: BossState, dt: number) {
    // Periodic stealth cloak cycle in phase 1
    if (b.phase === 1) {
      b.subTimer += dt;
      if (b.subTimer > 6.5) {
        b.subTimer = 0;
        b.cloakTarget = b.cloakTarget < 0.5 ? 1 : 0.22;
        b.radarRing = 1;
      }
    } else {
      b.cloakTarget = 1;
    }

    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.patternIndex = (b.patternIndex + 1) % 3;
      if (b.patternIndex === 0) {
        // Twin rail laser beams with clear telegraph
        const spread = b.phase >= 2 ? 78 : 56;
        [-spread, spread].forEach((ox) => {
          b.lasers.push({
            ox,
            oy: 18,
            width: b.phase >= 2 ? 22 : 16,
            angle: 0,
            warnTimer: 0.95,
            activeTimer: 1.15,
            maxWarn: 0.95,
            maxActive: 1.15,
            color: b.phase >= 2 ? '#EF4444' : '#38BDF8',
            didDamageTick: 0,
          });
        });
        b.attackTimer = b.phase >= 2 ? 2.8 : 3.2;
      } else if (b.patternIndex === 1) {
        // Smart-bomb stealth ring bursts
        b.cloakTarget = 1;
        b.radarRing = 1;
        const count = b.phase >= 2 ? 16 : 12;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + b.age;
          this.spawnEnemyBullet(b.x - 16, b.y + 18, Math.cos(a) * 195, Math.sin(a) * 195, 'enemy_orb', 5.6, '#38BDF8');
          if (b.phase >= 2) {
            this.spawnEnemyBullet(b.x + 16, b.y + 18, Math.cos(-a) * 165, Math.sin(-a) * 165, 'enemy_needle', 5.0, '#F59E0B');
          }
        }
        b.attackTimer = b.phase >= 2 ? 1.9 : 2.3;
      } else {
        // Spawn stealth interceptor escort drones
        for (let i = -1; i <= 1; i += 2) {
          this.spawnEnemy('drone', b.x + i * 110, b.y + 20, 'sine');
        }
        for (let k = -2; k <= 2; k++) {
          const aim = Math.atan2(this.py - b.y, this.px - b.x) + k * 0.16;
          this.spawnEnemyBullet(b.x, b.y + 42, Math.cos(aim) * 265, Math.sin(aim) * 265, 'enemy_needle', 5.2, '#EF4444');
        }
        b.attackTimer = 2.1;
      }
    }
  }

  private updateTu160Attacks(b: BossState, dt: number) {
    // Engine nacelle side turrets
    for (const p of b.parts) {
      if (!p.alive) continue;
      p.fireTimer -= dt;
      if (p.fireTimer <= 0) {
        p.fireTimer = b.phase >= 3 ? 1.05 : 1.5;
        const wx = b.x + p.ox * b.scale;
        const wy = b.y + p.oy * b.scale + 22;
        const aim = Math.atan2(this.py - wy, this.px - wx);
        for (let k = -1; k <= 1; k++) {
          this.spawnEnemyBullet(wx, wy, Math.cos(aim + k * 0.18) * 245, Math.sin(aim + k * 0.18) * 245, 'enemy_needle', 5.2, '#38BDF8');
        }
      }
    }

    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.patternIndex = (b.patternIndex + 1) % 4;
      if (b.patternIndex === 0) {
        // Supersonic wing-sweep dash + cruise missile fan!
        b.dashTimer = 1.6;
        b.targetX = b.x < WORLD_WIDTH / 2 ? WORLD_WIDTH - 135 : 135;
        const count = b.phase >= 3 ? 11 : 8;
        for (let i = 0; i < count; i++) {
          const ang = Math.PI / 2 + (i - (count - 1) / 2) * 0.2;
          this.spawnEnemyBullet(b.x, b.y + 44, Math.cos(ang) * 255, Math.sin(ang) * 255, 'enemy_missile', 6.4, '#DC2626');
        }
        sound.playMissile();
        b.attackTimer = b.phase >= 3 ? 2.1 : 2.6;
      } else if (b.patternIndex === 1) {
        // Center rotary plasma spirals
        const rays = b.phase >= 3 ? 18 : 14;
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * Math.PI * 2 + b.age * 1.4;
          this.spawnEnemyBullet(b.x, b.y + 6, Math.cos(a) * 215, Math.sin(a) * 215, 'enemy_orb', 5.6, '#F59E0B');
        }
        b.attackTimer = 1.65;
      } else if (b.patternIndex === 2) {
        // Center heavy beam + flanking angled beams in phase 3
        b.lasers.push({
          ox: 0,
          oy: 58,
          width: b.phase >= 3 ? 32 : 24,
          angle: 0,
          warnTimer: 0.9,
          activeTimer: 1.2,
          maxWarn: 0.9,
          maxActive: 1.2,
          color: '#EF4444',
          didDamageTick: 0,
        });
        if (b.phase >= 3) {
          [-0.36, 0.36].forEach((ang) => {
            b.lasers.push({
              ox: ang * 60,
              oy: 34,
              width: 18,
              angle: ang,
              warnTimer: 0.9,
              activeTimer: 1.2,
              maxWarn: 0.9,
              maxActive: 1.2,
              color: '#F59E0B',
              didDamageTick: 0,
            });
          });
        }
        b.attackTimer = 2.8;
      } else {
        // Rapid alternating salvo
        for (let i = -3; i <= 3; i++) {
          this.spawnEnemyBullet(b.x + i * 32, b.y + 38, i * 28, 250 + Math.abs(i) * 18, 'enemy_orb', 5.8, '#EF4444');
        }
        b.attackTimer = 1.75;
      }
    }
  }

  private damageBoss(dmg: number, hitX: number, hitY: number) {
    const b = this.boss;
    if (!b || b.dying) return;
    // Slight stealth damage reduction while B-2 is cloaked
    const effDmg = b.id === 'b2' && b.cloakAlpha < 0.5 ? dmg * 0.65 : dmg;
    b.hp = Math.max(0, b.hp - effDmg);
    b.flash = 0.055;
    this.spawnParticle(hitX, hitY, (Math.random() - 0.5) * 90, (Math.random() - 0.5) * 90, 3.8, 0.22, '#FDE68A', 'spark');
    sound.playHit();

    if (b.hp <= 0) {
      b.dying = true;
      b.dyingTimer = 2.1;
      b.lasers = [];
      this.enemyBullets = [];
      this.hitStop = 0.08;
      this.shake = 14;
      this.screenFlash = 0.7;
      this.screenFlashColor = '#FEF3C7';
      sound.playExplosion('boss');
    }
  }

  private finishBossKill() {
    if (!this.boss) return;
    const bonus = (this.boss.id === 'b52' ? 15000 : this.boss.id === 'b2' ? 22000 : 30000) * (this.loopCount + 1);
    this.addScore(bonus);
    this.bossesDefeated += 1;
    this.spawnExplosion(this.boss.x, this.boss.y, 2.8);
    this.addFloat(this.boss.x, this.boss.y, `BOSS DOWN +${bonus}`, '#FDE047', 22);
    // Shower of victory medals
    for (let i = 0; i < 16; i++) {
      this.pickups.push({
        x: this.boss.x + (Math.random() - 0.5) * 180,
        y: this.boss.y + (Math.random() - 0.5) * 80,
        vx: (Math.random() - 0.5) * 90,
        vy: 50 + Math.random() * 60,
        kind: 'medal',
        age: 0,
      });
    }
    this.boss = null;
    sound.playStageClear();
    this.stageClearDelay = 2.0;
    if (!this.clearedLevels.includes(this.levelIndex)) {
      this.clearedLevels.push(this.levelIndex);
    }
    this.emitHud();
  }

  private completeStage() {
    if (this.levelIndex === LEVELS.length - 1) {
      this.phase = 'VICTORY';
    } else {
      this.phase = 'STAGE_CLEAR';
    }
    this.emitHud();
  }

  // --- Bullets & Collisions ---

  private updateBullets(dt: number) {
    // Player bullets
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const b = this.playerBullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      if (b.homing) {
        let tx = 0;
        let ty = 0;
        let bestDist = 420;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - b.x, e.y - b.y);
          if (d < bestDist && e.y > 0) {
            bestDist = d;
            tx = e.x;
            ty = e.y;
          }
        }
        if (this.boss && !this.boss.dying) {
          const d = Math.hypot(this.boss.x - b.x, this.boss.y - b.y);
          if (d < bestDist + 80) {
            bestDist = d;
            tx = this.boss.x;
            ty = this.boss.y;
          }
        }
        if (bestDist < 500) {
          const curA = Math.atan2(b.vy, b.vx);
          const desA = Math.atan2(ty - b.y, tx - b.x);
          let diff = desA - curA;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turn = Math.max(-7.5 * dt, Math.min(7.5 * dt, diff));
          const spd = Math.min(640, Math.hypot(b.vx, b.vy) + 460 * dt);
          const na = curA + turn;
          b.vx = Math.cos(na) * spd;
          b.vy = Math.sin(na) * spd;
          b.angle = na + Math.PI / 2;
        } else {
          b.vy -= 420 * dt;
        }
        if (Math.random() < 0.7) {
          this.spawnParticle(b.x, b.y + 4, 0, 40, 3.2, 0.22, 'rgba(226,232,240,0.45)', 'smoke');
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y < -40 || b.y > WORLD_HEIGHT + 40 || b.x < -40 || b.x > WORLD_WIDTH + 40) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      // Check enemies
      let hit = false;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + b.radius) {
          e.hp -= b.damage;
          e.flash = 0.065;
          this.spawnParticle(b.x, b.y, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 3, 0.16, '#FDE68A', 'spark');
          sound.playHit();
          if (e.hp <= 0) this.killEnemy(e, j);
          hit = true;
          break;
        }
      }
      if (hit) {
        if (b.kind !== 'rail') this.playerBullets.splice(i, 1);
        continue;
      }

      // Check boss destructible parts first, then hull
      if (this.boss && !this.boss.dying) {
        const boss = this.boss;
        for (const p of boss.parts) {
          if (!p.alive) continue;
          const px = boss.x + p.ox * boss.scale;
          const py = boss.y + p.oy * boss.scale;
          if (Math.hypot(b.x - px, b.y - py) < p.radius * boss.scale + b.radius) {
            p.hp -= b.damage;
            p.flash = 0.065;
            boss.hp = Math.max(1, boss.hp - b.damage * 0.45);
            this.spawnParticle(b.x, b.y, (Math.random() - 0.5) * 80, (Math.random() - 0.5) * 80, 3.8, 0.2, '#FBBF24', 'spark');
            sound.playHit();
            if (p.hp <= 0) {
              p.alive = false;
              this.spawnExplosion(px, py, 1.8);
              sound.playExplosion('large');
              this.shake = Math.max(this.shake, 9);
              this.addScore(5000);
              this.addFloat(px, py - 12, 'ENGINE DESTROYED +5000', '#FDE047', 14);
              this.pickups.push({ x: px, y: py, vx: 0, vy: 70, kind: Math.random() < 0.5 ? 'power' : 'medal', age: 0 });
            }
            hit = true;
            break;
          }
        }
        if (hit) {
          if (b.kind !== 'rail') this.playerBullets.splice(i, 1);
          continue;
        }

        // Main hull hitbox
        const hw = (boss.id === 'b52' ? 148 : boss.id === 'b2' ? 132 : 120) * boss.scale;
        const hh = 48 * boss.scale;
        const wingHit = Math.abs(b.x - boss.x) < hw && Math.abs(b.y - (boss.y - 16)) < 26 * boss.scale;
        const bodyHit = Math.abs(b.x - boss.x) < 32 * boss.scale && Math.abs(b.y - boss.y) < hh + 18;
        if (wingHit || bodyHit) {
          this.damageBoss(b.damage, b.x, b.y);
          if (b.kind !== 'rail') this.playerBullets.splice(i, 1);
        }
      }
    }

    // Enemy bullets
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life <= 0 || b.y < -30 || b.y > WORLD_HEIGHT + 30 || b.x < -30 || b.x > WORLD_WIDTH + 30) {
        this.enemyBullets.splice(i, 1);
        continue;
      }

      // Generous shmup cockpit hitbox (radius 5.5px)
      if (this.invulnTimer <= 0 && Math.hypot(b.x - this.px, b.y - this.py) < b.radius * 0.72 + 5.5) {
        this.damagePlayer(b.damage);
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  private damagePlayer(amount: number) {
    if (this.invulnTimer > 0 || this.stageClearDelay > 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.damageTakenStage += amount;
    this.invulnTimer = 1.25;
    this.shake = 10;
    this.screenFlash = 0.45;
    this.screenFlashColor = '#EF4444';
    this.combo = 1;
    this.comboTimer = 0;
    sound.playPlayerHit();
    this.spawnExplosion(this.px, this.py, 0.85);

    if (this.hp <= 0) {
      this.spawnExplosion(this.px, this.py, 2.2);
      sound.playExplosion('boss');
      this.phase = 'GAME_OVER';
    }
    this.emitHud();
  }

  // --- Pickups ---

  private updatePickups(dt: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;

      // Soft magnet toward player when close (stronger for medals)
      const magnetDist = p.kind === 'medal' ? 125 : 88;
      const dist = Math.hypot(this.px - p.x, this.py - p.y);
      if (dist < magnetDist) {
        const pull = (1 - dist / magnetDist) * 440;
        p.x += ((this.px - p.x) / Math.max(1, dist)) * pull * dt;
        p.y += ((this.py - p.y) / Math.max(1, dist)) * pull * dt;
      }

      if (dist < 28) {
        this.collectPickup(p);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.y > WORLD_HEIGHT + 40) {
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(p: Pickup) {
    sound.playPickup(p.kind);
    if (p.kind === 'medal') {
      this.medals += 1;
      const pts = 200 * this.combo;
      this.addScore(pts);
      this.bumpCombo();
      this.addFloat(p.x, p.y - 8, `+${pts}`, '#FDE047', 12);
    } else if (p.kind === 'power') {
      if (this.powerLevel < 4) {
        this.powerLevel += 1;
        this.addFloat(p.x, p.y - 12, `WEAPON LV.${this.powerLevel}`, '#38BDF8', 15);
      } else {
        this.addScore(2500);
        this.addFloat(p.x, p.y - 12, 'MAX +2500', '#38BDF8', 15);
      }
    } else if (p.kind === 'repair') {
      const heal = Math.round(this.maxHp * 0.35);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.addFloat(p.x, p.y - 12, `HULL +${heal}`, '#34D399', 15);
    } else if (p.kind === 'special') {
      if (this.specials < this.maxSpecials) {
        this.specials += 1;
        this.addFloat(p.x, p.y - 12, 'SPECIAL +1', '#F59E0B', 15);
      } else {
        this.addScore(2500);
        this.addFloat(p.x, p.y - 12, 'SPECIAL MAX +2500', '#F59E0B', 15);
      }
    } else if (p.kind === 'wingman') {
      if (this.wingmen < 2) {
        this.wingmen += 1;
        this.addFloat(p.x, p.y - 12, 'WINGMAN ONLINE', '#60A5FA', 15);
      } else {
        this.addScore(3000);
        this.addFloat(p.x, p.y - 12, 'SQUAD MAX +3000', '#60A5FA', 15);
      }
    }
    this.emitHud();
  }

  private bumpCombo() {
    this.combo = Math.min(8, this.combo + (this.comboTimer > 0.35 ? 1 : 0));
    this.comboTimer = 3.2;
  }

  private addScore(pts: number) {
    this.score += pts;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
  }

  // --- FX ---

  private spawnExplosion(x: number, y: number, scale = 1) {
    // Shockwave ring
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 6 * scale,
      grow: 170 * scale,
      life: 0.32,
      maxLife: 0.32,
      color: '#FDE047',
      kind: 'ring',
    });

    const fireCount = Math.round(12 * scale);
    for (let i = 0; i < fireCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (40 + Math.random() * 145) * scale;
      const colors = ['#FFFFFF', '#FEF08A', '#FB923C', '#EF4444'];
      this.spawnParticle(
        x + (Math.random() - 0.5) * 10 * scale,
        y + (Math.random() - 0.5) * 10 * scale,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        (6 + Math.random() * 9) * scale,
        0.28 + Math.random() * 0.25,
        colors[Math.floor(Math.random() * colors.length)],
        'spark'
      );
    }

    const smokeCount = Math.round(7 * scale);
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (20 + Math.random() * 55) * scale;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd + 25,
        (10 + Math.random() * 12) * scale,
        0.55 + Math.random() * 0.35,
        'rgba(30,41,59,0.72)',
        'smoke'
      );
    }

    const debrisCount = Math.round(5 * scale);
    for (let i = 0; i < debrisCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (90 + Math.random() * 170) * scale;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3.5,
        grow: 0,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        color: '#94A3B8',
        kind: 'debris',
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 16,
      });
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    kind: Particle['kind']
  ) {
    this.particles.push({ x, y, vx, vy, size, grow: kind === 'smoke' ? 24 : 0, life: maxLife, maxLife, color, kind });
  }

  private addFloat(x: number, y: number, text: string, color: string, size = 14) {
    this.floats.push({ x, y, vy: -42, text, color, life: 0.95, maxLife: 0.95, size });
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += p.grow * dt;
      if (p.kind === 'debris' && p.angle !== undefined && p.spin !== undefined) {
        p.angle += p.spin * dt;
      }
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  // --- Rendering ---

  private render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.canvas.width / WORLD_WIDTH, this.canvas.height / WORLD_HEIGHT);

    // Apply micro screen shake
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    this.renderBackground(ctx);
    this.renderLowerClouds(ctx);

    if (this.phase === 'TITLE_MENU') {
      // Live flyover squadron on title screen
      this.renderTitleShowcase(ctx);
    } else {
      // Water/ground enemies beneath clouds
      for (const e of this.enemies) {
        if (e.kind === 'boat') {
          drawEnemy(ctx, e.kind, e.x, e.y, e.angle, this.time, e.flash, e.hp / e.maxHp);
        }
      }

      // Contrails
      this.renderContrail(ctx, this.contrailsL);
      this.renderContrail(ctx, this.contrailsR);

      // Pickups
      this.renderPickups(ctx);

      // Air enemies
      for (const e of this.enemies) {
        if (e.kind !== 'boat') {
          drawEnemy(ctx, e.kind, e.x, e.y, e.angle, this.time, e.flash, e.hp / e.maxHp);
        }
      }

      // Boss
      if (this.boss) {
        this.renderBoss(ctx, this.boss);
      }

      // Player wingmen
      for (let w = 0; w < this.wingmen; w++) {
        const wx = this.px + (w === 0 ? -46 : 46);
        const wy = this.py + 14 + Math.sin(this.time * 4 + w * Math.PI) * 5;
        drawWingmanDrone(ctx, this.jetId, wx, wy, this.time);
      }

      // Player jet (blink subtly during invulnerability)
      if (this.phase !== 'GAME_OVER') {
        const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0 ? 0.55 : 1;
        const thrust = this.specialActiveTimer > 0 && this.specialKind === 'f16' ? 1.45 : this.pvy < -40 ? 1.15 : 0.72;
        drawPlayerJet(ctx, this.jetId, this.px, this.py, 1.0, this.bank, this.time, thrust, true, this.cloakAlpha * blink);
      }

      // Bullets
      this.renderBullets(ctx);

      // Particles & explosions
      this.renderParticles(ctx);

      // Upper parallax wisps
      this.renderUpperClouds(ctx);

      // Storm rain
      if (this.level.weather === 'storm') {
        this.renderRain(ctx);
      }

      // Floating score popups
      this.renderFloats(ctx);
    }

    // Lightning or special flash overlay
    if (this.lightningAlpha > 0.01) {
      ctx.fillStyle = `rgba(219, 234, 254, ${this.lightningAlpha})`;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }
    if (this.screenFlash > 0.01) {
      ctx.globalAlpha = this.screenFlash;
      ctx.fillStyle = this.screenFlashColor;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      ctx.globalAlpha = 1;
    }

    // Subtle atmospheric vignette framing
    const vig = ctx.createRadialGradient(
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      WORLD_WIDTH * 0.4,
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      WORLD_HEIGHT * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,6,23,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    ctx.restore();
  }

  private renderBackground(ctx: CanvasRenderingContext2D) {
    const t = this.level.theme;
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    grad.addColorStop(0, t.waterDeep);
    grad.addColorStop(0.55, t.waterMid);
    grad.addColorStop(1, t.waterDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle scrolling ocean caustic bands & wave glints
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 2;
    const bandStep = 64;
    const offset = this.scrollY % bandStep;
    for (let y = offset - bandStep; y < WORLD_HEIGHT + bandStep; y += bandStep) {
      ctx.beginPath();
      for (let x = 0; x <= WORLD_WIDTH; x += 28) {
        const wy = y + Math.sin(x * 0.025 + this.time * 0.9 + y * 0.01) * 5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Soft sun / horizon glow
    const sunGrad = ctx.createRadialGradient(WORLD_WIDTH * 0.78, 120, 20, WORLD_WIDTH * 0.78, 120, 320);
    sunGrad.addColorStop(0, t.sunGlow);
    sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Parallax islands / fjords / reefs
    for (const isl of this.islands) {
      ctx.save();
      ctx.translate(isl.x, isl.y);
      ctx.rotate(isl.rot);

      // Shallow water coral / ice shelf halo
      ctx.fillStyle = t.waterShallow;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(0, 0, isl.rx + 18, isl.ry + 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Sandy beach or ice lip
      ctx.fillStyle = t.landAccent;
      ctx.beginPath();
      ctx.ellipse(0, 0, isl.rx + 4, isl.ry + 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main terrain mass
      ctx.fillStyle = t.landBase;
      ctx.beginPath();
      ctx.ellipse(0, 0, isl.rx - 3, isl.ry - 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Elevated ridge
      ctx.fillStyle = t.landHigh;
      ctx.beginPath();
      ctx.ellipse(-6, -4, isl.rx * 0.55, isl.ry * 0.52, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Small airbase runway on some islands
      if (isl.hasBase) {
        ctx.fillStyle = 'rgba(30,41,59,0.7)';
        ctx.fillRect(-26, -4, 52, 8);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Coastal helipad / beacon oil rig
      if (isl.hasRig && this.level.weather !== 'clear') {
        ctx.fillStyle = '#334155';
        ctx.fillRect(isl.rx + 8, -10, 18, 18);
        ctx.fillStyle = Math.sin(this.time * 4 + isl.seed) > 0 ? '#F59E0B' : '#78350F';
        ctx.beginPath();
        ctx.arc(isl.rx + 17, -1, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderLowerClouds(ctx: CanvasRenderingContext2D) {
    const col = this.level.theme.cloudColor;
    for (const c of this.clouds) {
      if (c.layer !== 0) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = col;
      ctx.globalAlpha = c.alpha * 0.7;
      for (const l of c.lobes) {
        ctx.beginPath();
        ctx.arc(l.ox, l.oy, l.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderUpperClouds(ctx: CanvasRenderingContext2D) {
    const col = this.level.theme.cloudColor;
    for (const c of this.clouds) {
      if (c.layer !== 1) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = col;
      ctx.globalAlpha = c.alpha * 0.52;
      for (const l of c.lobes) {
        ctx.beginPath();
        ctx.arc(l.ox, l.oy, l.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderTitleShowcase(ctx: CanvasRenderingContext2D) {
    // Distant bomber silhouette cruising silently high across the theater
    const bx = WORLD_WIDTH / 2 + Math.sin(this.time * 0.4) * 58;
    const by = 185 + Math.cos(this.time * 0.55) * 14;
    drawBoss(ctx, this.level.bossId, bx, by, this.time, 1, 0, 0.85, 0.25 + 0.2 * Math.sin(this.time), [], 0.76);

    // Selected hero jet soaring gracefully below in formation
    const px = WORLD_WIDTH / 2 + Math.sin(this.time * 0.85) * 42;
    const py = WORLD_HEIGHT - 165 + Math.cos(this.time * 1.1) * 18;
    const bank = Math.cos(this.time * 0.85) * 0.35;
    drawPlayerJet(ctx, this.jetId, px, py, 1.15, bank, this.time, 1.0, true, 1);
  }

  private renderContrail(ctx: CanvasRenderingContext2D, pts: ContrailPoint[]) {
    if (pts.length < 2) return;
    const color = JETS[this.jetId].colors.contrail;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      const a = Math.max(0, pts[i].life / 0.42);
      ctx.strokeStyle = color;
      ctx.globalAlpha = a * 0.55;
      ctx.lineWidth = a * 2.8;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderBoss(ctx: CanvasRenderingContext2D, b: BossState) {
    // B-2 radar sweep ring reveal
    if (b.radarRing > 0.02) {
      ctx.save();
      const rad = (1 - b.radarRing) * 240;
      ctx.strokeStyle = `rgba(56, 189, 248, ${b.radarRing * 0.75})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const drawParts: BossDrawPart[] = b.parts.map((p) => ({
      id: p.id,
      ox: p.ox,
      oy: p.oy,
      alive: p.alive,
      hpRatio: Math.max(0, p.hp / p.maxHp),
      flash: p.flash,
    }));

    drawBoss(ctx, b.id, b.x, b.y, this.time, b.phase, b.flash, b.cloakAlpha, b.wingSweep, drawParts, b.scale);

    // Draw telegraphed / active laser beams
    for (const l of b.lasers) {
      const lx = b.x + l.ox * b.scale;
      const ly = b.y + l.oy * b.scale;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(-l.angle);
      if (l.warnTimer > 0) {
        const pulse = 0.35 + 0.55 * Math.sin(this.time * 36);
        ctx.strokeStyle = l.color;
        ctx.globalAlpha = pulse;
        ctx.setLineDash([12, 8]);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, WORLD_HEIGHT);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const ratio = Math.min(1, l.activeTimer / 0.25);
        const w = l.width * (0.88 + 0.14 * Math.sin(this.time * 60)) * ratio;
        ctx.fillStyle = l.color;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(-w / 2, 0, w, WORLD_HEIGHT);
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.95;
        ctx.fillRect(-w * 0.24, 0, w * 0.48, WORLD_HEIGHT);
      }
      ctx.restore();
    }
  }

  private renderBullets(ctx: CanvasRenderingContext2D) {
    // Player shots
    for (const b of this.playerBullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      if (b.kind === 'rail') {
        ctx.fillStyle = b.color;
        ctx.fillRect(-5, -24, 10, 48);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-2, -22, 4, 44);
      } else if (b.kind === 'missile') {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(-2.6, -9, 5.2, 16);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(3.2, -8);
        ctx.lineTo(-3.2, -8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FB923C';
        ctx.fillRect(-2, 7, 4, 6);
      } else {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(-2.8, -10, 5.6, 18, 2.8);
        ctx.fill();
        ctx.fillStyle = b.core;
        ctx.fillRect(-1.3, -8.5, 2.6, 13);
      }
      ctx.restore();
    }

    // Enemy shots (high visibility crisp ringed projectiles)
    for (const b of this.enemyBullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      if (b.kind === 'enemy_missile') {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(4.2, 8);
        ctx.lineTo(-4.2, 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, 9, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'enemy_needle') {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(-2.8, -8, 5.6, 16, 2.8);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(-1.2, -5.5, 2.4, 11, 1.2);
        ctx.fill();
      } else {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderPickups(ctx: CanvasRenderingContext2D) {
    for (const p of this.pickups) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const bob = 1 + Math.sin(this.time * 7 + p.age) * 0.1;
      ctx.scale(bob, bob);

      if (p.kind === 'medal') {
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 8.5 : 4;
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        const bg =
          p.kind === 'power'
            ? '#0284C7'
            : p.kind === 'repair'
            ? '#059669'
            : p.kind === 'wingman'
            ? '#4F46E5'
            : '#D97706';
        const label = p.kind === 'power' ? 'P' : p.kind === 'repair' ? 'R' : p.kind === 'wingman' ? 'W' : 'S';

        ctx.fillStyle = bg;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-13, -13, 26, 26, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 14px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, 1);
      }
      ctx.restore();
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * a + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'debris') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1 : a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderRain(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.strokeStyle = 'rgba(203,213,225,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const r of this.rainDrops) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.24, r.y + r.len);
    }
    ctx.stroke();
    ctx.restore();
  }

  private renderFloats(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const f of this.floats) {
      const a = Math.max(0, Math.min(1, (f.life / f.maxLife) * 1.4));
      ctx.globalAlpha = a;
      ctx.font = `700 ${f.size}px "Barlow Condensed", sans-serif`;
      ctx.fillStyle = '#020617';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  private emitHud() {
    const levelProgress = this.bossSpawned ? 1 : Math.min(1, this.waveTimer / this.level.durationSec);
    this.onHud({
      phase: this.phase,
      score: this.score,
      bestScore: this.bestScore,
      combo: this.combo,
      comboTimer: Math.max(0, this.comboTimer / 3.2),
      medals: this.medals,
      enemiesDestroyed: this.enemiesDestroyed,
      bossesDefeated: this.bossesDefeated,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      specials: this.specials,
      maxSpecials: this.maxSpecials,
      specialCharge: this.specialCharge,
      powerLevel: this.powerLevel,
      wingmen: this.wingmen,
      levelIndex: this.levelIndex,
      levelProgress,
      bossWarning: this.bossWarningTimer > 0,
      boss: this.boss
        ? {
            name: this.level.bossName,
            code: this.level.bossCode,
            hp: Math.ceil(this.boss.hp),
            maxHp: this.boss.maxHp,
            phase: this.boss.phase,
            maxPhases: this.boss.maxPhases,
            subPartsAlive: this.boss.parts.filter((p) => p.alive).length,
            subPartsTotal: this.boss.parts.length,
          }
        : null,
      jetId: this.jetId,
      autoFire: this.autoFire,
      muted: sound.isMuted(),
      stageTimeSec: Math.round(this.stageTime),
      damageTakenStage: Math.round(this.damageTakenStage),
      loopCount: this.loopCount,
      clearedLevels: [...this.clearedLevels],
    });
  }
}
