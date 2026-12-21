export type JetId = 'f22' | 'su57' | 'f16' | 'eurofighter';
export type BossId = 'b52' | 'b2' | 'tu160';
export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export interface JetSpec {
  id: JetId;
  name: string;
  nickname: string;
  role: string;
  specialName: string;
  specialDesc: string;
  speed: number; // px/sec in logical coords
  fireRate: number; // shots/sec base
  maxHp: number;
  damage: number;
  bulletSpeed: number;
  stats: {
    speed: number; // 1-10
    firepower: number; // 1-10
    armor: number; // 1-10
    agility: number; // 1-10
  };
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    canopy: string;
    afterburner: string;
    contrail: string;
  };
}

export interface LevelSpec {
  index: number; // 0, 1, 2
  number: number; // 1, 2, 3
  title: string;
  theater: string;
  bossId: BossId;
  bossName: string;
  bossCode: string;
  durationSec: number; // wave duration before boss arrives
  theme: {
    waterDeep: string;
    waterMid: string;
    waterShallow: string;
    landBase: string;
    landHigh: string;
    landAccent: string;
    cloudColor: string;
    sunGlow: string;
    hudAccent: string;
  };
  weather: 'clear' | 'storm' | 'dusk';
}

export interface BossHudInfo {
  name: string;
  code: string;
  hp: number;
  maxHp: number;
  phase: number;
  maxPhases: number;
  subPartsAlive: number;
  subPartsTotal: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  combo: number;
  comboTimer: number; // 0..1
  medals: number;
  enemiesDestroyed: number;
  bossesDefeated: number;
  hp: number;
  maxHp: number;
  specials: number;
  maxSpecials: number;
  specialCharge: number; // 0..1 toward next charge
  powerLevel: number; // 1..4
  wingmen: number; // 0..2
  levelIndex: number;
  levelProgress: number; // 0..1 to boss
  bossWarning: boolean;
  boss: BossHudInfo | null;
  jetId: JetId;
  autoFire: boolean;
  muted: boolean;
  stageTimeSec: number;
  damageTakenStage: number;
  loopCount: number;
  clearedLevels: number[];
}

export interface SavedProgress {
  bestScore: number;
  clearedLevels: number[];
  selectedJet: JetId;
}

export const WORLD_WIDTH = 540;
export const WORLD_HEIGHT = 760;
