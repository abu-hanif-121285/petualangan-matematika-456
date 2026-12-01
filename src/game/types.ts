export type Grade = 4 | 5 | 6;
export type QType = 'mcq' | 'input' | 'tf' | 'order' | 'match';

export interface MatchPair { l: string; r: string }
export interface ChartData { kind: 'bar' | 'line' | 'pie'; labels: string[]; values: number[]; title?: string }
export interface TableData { head: string[]; rows: string[][] }

export interface Question {
  id: string;
  type: QType;
  grade: Grade;
  topic: string;
  difficulty: 1 | 2 | 3;
  prompt: string;
  imageUrl?: string;
  choices?: string[];
  answerIndex?: number;
  answerNum?: number;
  answerBool?: boolean;
  orderItems?: string[];   // stored in CORRECT order
  pairs?: MatchPair[];
  explanation: string;
  table?: TableData;
  chart?: ChartData;
  source?: 'bawaan' | 'guru' | 'generator';
}

export interface WorldDef {
  id: number;
  name: string;
  sub: string;
  icon: string;
  pal: string;
  bossName: string;
  bossSprite: string;
  desc: string;
}

export interface LevelDef {
  world: number;
  index: number;
  name: string;
  topics: string[];
  grade: Grade;
  count: number;
  isBoss: boolean;
  bossName?: string;
  mission: string;
  rewardXp: number;
  rewardCoins: number;
}

export interface LevelOverride {
  name?: string;
  count?: number;
  targetPct?: number;
  rewardXp?: number;
  rewardCoins?: number;
  bossHp?: number;
  isBoss?: boolean;
  locked?: boolean;
  unlocked?: boolean;
  order?: number;
}

export interface PlayerStats {
  answered: number;
  correct: number;
  firstTry: number;
  fast: number;
  bestStreak: number;
  coinsEarned: number;
  perfect: number;
  byTopic: Record<string, { c: number; w: number }>;
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
  grade: Grade;
  xp: number;
  coins: number;
  stars: Record<string, number>;
  owned: string[];
  achievements: string[];
  stats: PlayerStats;
  currentWorld: number;
  currentLevel: number;
  created: number;
  lastPlayed: number;
}

export interface Settings {
  timePerQ: number;
  bossTimePerQ: number;
  playerHp: number;
  bossHp: number;
  wrongDamage: number;
  xpMult: number;
  coinMult: number;
  volume: number;
  muted: boolean;
}

export interface SaveData {
  v: number;
  players: Player[];
  active: string | null;
  settings: Settings;
  bank: Question[];
  overrides: Record<string, LevelOverride>;
  extraLevels: LevelDef[];
}

export interface TopicStat { c: number; w: number }

export interface SessionResult {
  key: string;
  world: number;
  levelIndex: number;
  isBoss: boolean;
  won: boolean;
  stars: number;
  firstTry: number;
  target: number;
  answered: number;
  correct: number;
  coins: number;
  xp: number;
  avgTime: number;
  fast: number;
  bestStreak: number;
  topicStats: Record<string, TopicStat>;
}

export type Screen =
  | 'home' | 'players' | 'worldmap' | 'levels' | 'game'
  | 'achievements' | 'leaderboard' | 'profile' | 'teacher' | 'info';

export interface NavParams { world?: number; level?: number }