import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Grade, LevelDef, LevelOverride, NavParams, Player, Question, SaveData, Screen, SessionResult, Settings } from './types';
import { ACHIEVEMENTS, AVATARS, levelKey, nextAdventureSpot, uid } from './data';
import type { AchievementDef } from './data';
import { SEED_BANK } from './questions';
import { audio } from './audio';

const KEY = 'pixel-math-adventure-v1';

export const DEFAULT_SETTINGS: Settings = {
  timePerQ: 45, bossTimePerQ: 35, playerHp: 100, bossHp: 100, wrongDamage: 20,
  xpMult: 1, coinMult: 1, volume: 0.8, muted: false,
};

export function newPlayer(name: string, avatar: string, grade: Grade): Player {
  return {
    id: uid(), name, avatar, grade, xp: 0, coins: 0, stars: {}, owned: ['robo'],
    achievements: [],
    stats: { answered: 0, correct: 0, firstTry: 0, fast: 0, bestStreak: 0, coinsEarned: 0, perfect: 0, byTopic: {} },
    currentWorld: 1, currentLevel: 1, created: Date.now(), lastPlayed: Date.now(),
  };
}

function defaultSave(): SaveData {
  return { v: 1, players: [], active: null, settings: { ...DEFAULT_SETTINGS }, bank: SEED_BANK, overrides: {}, extraLevels: [] };
}

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const d = JSON.parse(raw) as SaveData;
    if (!d || d.v !== 1 || !Array.isArray(d.players)) return defaultSave();
    return {
      ...defaultSave(), ...d,
      settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
      bank: Array.isArray(d.bank) && d.bank.length ? d.bank : SEED_BANK,
      overrides: d.overrides ?? {},
      extraLevels: d.extraLevels ?? [],
    };
  } catch {
    return defaultSave();
  }
}

export interface Toast { id: string; icon: string; title: string; desc?: string; gold?: boolean }

interface GameCtx {
  save: SaveData;
  player: Player | null;
  screen: Screen;
  params: NavParams;
  go: (s: Screen, p?: NavParams) => void;
  toasts: Toast[];
  toast: (t: Omit<Toast, 'id'>) => void;
  addPlayer: (name: string, avatar: string, grade: Grade) => Player | null;
  updatePlayer: (id: string, patch: Partial<Player>) => void;
  deletePlayer: (id: string) => void;
  setActive: (id: string) => void;
  finishSession: (res: SessionResult) => AchievementDef[];
  buyAvatar: (avatarId: string) => boolean;
  equipAvatar: (avatarId: string) => void;
  setSettings: (patch: Partial<Settings>) => void;
  upsertQuestion: (q: Question) => void;
  deleteQuestion: (id: string) => void;
  duplicateQuestion: (id: string) => void;
  importQuestions: (qs: Question[]) => number;
  setOverride: (key: string, patch: LevelOverride) => void;
  addExtraLevel: (l: LevelDef) => void;
  replaceSave: (d: SaveData) => boolean;
  resetAll: () => void;
  resetPlayer: (id: string) => void;
}

const Ctx = createContext<GameCtx | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [save, setSave] = useState<SaveData>(load);
  const [screen, setScreen] = useState<Screen>('home');
  const [params, setParams] = useState<NavParams>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage full */ }
  }, [save]);

  useEffect(() => {
    audio.setVolume(save.settings.volume);
    audio.setMuted(save.settings.muted);
  }, [save.settings.volume, save.settings.muted]);

  const player = save.players.find(p => p.id === save.active) ?? null;

  const go = (s: Screen, p: NavParams = {}) => {
    setScreen(s); setParams(p);
    window.scrollTo({ top: 0 });
  };

  const toast = (t: Omit<Toast, 'id'>) => {
    const id = uid();
    setToasts(prev => [...prev.slice(-3), { ...t, id }]);
    window.setTimeout(() => setToasts(prev => prev.filter(x => x.id !== id)), 4500);
  };

  const commit = (d: SaveData) => { saveRef.current = d; setSave(d); };
  const cur = () => saveRef.current;

  const addPlayer = (name: string, avatar: string, grade: Grade): Player | null => {
    const s = cur();
    if (s.players.length >= 5) return null;
    const p = newPlayer(name.trim().slice(0, 14) || `Siswa ${s.players.length + 1}`, avatar, grade);
    if (avatar !== 'robo') p.owned = ['robo', avatar];
    commit({ ...s, players: [...s.players, p], active: p.id });
    return p;
  };

  const updatePlayer = (id: string, patch: Partial<Player>) => {
    const s = cur();
    commit({ ...s, players: s.players.map(p => (p.id === id ? { ...p, ...patch } : p)) });
  };

  const deletePlayer = (id: string) => {
    const s = cur();
    const players = s.players.filter(p => p.id !== id);
    commit({ ...s, players, active: s.active === id ? (players[0]?.id ?? null) : s.active });
  };

  const setActive = (id: string) => commit({ ...cur(), active: id });

  const finishSession = (res: SessionResult): AchievementDef[] => {
    const s = cur();
    const p = s.players.find(x => x.id === s.active);
    if (!p) return [];
    const byTopic = { ...p.stats.byTopic };
    for (const [t, v] of Object.entries(res.topicStats)) {
      const old = byTopic[t] ?? { c: 0, w: 0 };
      byTopic[t] = { c: old.c + v.c, w: old.w + v.w };
    }
    const stars = { ...p.stars };
    if (res.won) stars[res.key] = Math.max(stars[res.key] ?? 0, res.stars);
    let updated: Player = {
      ...p,
      xp: p.xp + res.xp,
      coins: p.coins + res.coins,
      stars,
      lastPlayed: Date.now(),
      stats: {
        answered: p.stats.answered + res.answered,
        correct: p.stats.correct + res.correct,
        firstTry: p.stats.firstTry + res.firstTry,
        fast: p.stats.fast + res.fast,
        bestStreak: Math.max(p.stats.bestStreak, res.bestStreak),
        coinsEarned: p.stats.coinsEarned + res.coins,
        perfect: p.stats.perfect + (res.won && res.firstTry >= res.target && res.answered === res.correct ? 1 : 0),
        byTopic,
      },
    };
    if (res.won) {
      const spot = nextAdventureSpot({ ...s }, updated);
      updated = { ...updated, currentWorld: spot.world, currentLevel: spot.level };
    }
    const unlocked = ACHIEVEMENTS.filter(a => !updated.achievements.includes(a.id) && a.check(updated));
    if (unlocked.length) updated = { ...updated, achievements: [...updated.achievements, ...unlocked.map(a => a.id)] };
    commit({ ...s, players: s.players.map(x => (x.id === updated.id ? updated : x)) });
    unlocked.forEach((a, i) => window.setTimeout(() => {
      audio.sfx('unlock');
      toast({ icon: a.icon, title: 'Achievement Terbuka!', desc: a.name, gold: true });
    }, 600 + i * 900));
    return unlocked;
  };

  const buyAvatar = (avatarId: string): boolean => {
    const s = cur();
    const p = s.players.find(x => x.id === s.active);
    const a = AVATARS.find(x => x.id === avatarId);
    if (!p || !a || p.owned.includes(avatarId) || p.coins < a.price) return false;
    updatePlayer(p.id, { coins: p.coins - a.price, owned: [...p.owned, avatarId], avatar: avatarId });
    audio.sfx('chest');
    toast({ icon: '🤖', title: `${a.name} terbuka!`, desc: 'Karakter baru langsung dipakai.' });
    return true;
  };
  const equipAvatar = (avatarId: string) => {
    const s = cur();
    const p = s.players.find(x => x.id === s.active);
    if (p && p.owned.includes(avatarId)) { updatePlayer(p.id, { avatar: avatarId }); audio.sfx('click'); }
  };

  const setSettings = (patch: Partial<Settings>) => commit({ ...cur(), settings: { ...cur().settings, ...patch } });

  const upsertQuestion = (q: Question) => {
    const s = cur();
    const exists = s.bank.some(x => x.id === q.id);
    commit({ ...s, bank: exists ? s.bank.map(x => (x.id === q.id ? q : x)) : [...s.bank, q] });
  };
  const deleteQuestion = (id: string) => commit({ ...cur(), bank: cur().bank.filter(q => q.id !== id) });
  const duplicateQuestion = (id: string) => {
    const s = cur();
    const q = s.bank.find(x => x.id === id);
    if (q) commit({ ...s, bank: [...s.bank, { ...q, id: 'guru-' + uid(), prompt: q.prompt + ' (salinan)', source: 'guru' }] });
  };
  const importQuestions = (qs: Question[]): number => {
    const s = cur();
    const map = new Map(s.bank.map(q => [q.id, q]));
    let n = 0;
    for (const q of qs) { map.set(q.id || 'guru-' + uid(), { ...q, source: q.source === 'bawaan' ? 'guru' : (q.source ?? 'guru') }); n++; }
    commit({ ...s, bank: [...map.values()] });
    return n;
  };

  const setOverride = (key: string, patch: LevelOverride) => {
    const s = cur();
    commit({ ...s, overrides: { ...s.overrides, [key]: { ...s.overrides[key], ...patch } } });
  };
  const addExtraLevel = (l: LevelDef) => commit({ ...cur(), extraLevels: [...cur().extraLevels, l] });

  const replaceSave = (d: SaveData): boolean => {
    if (!d || d.v !== 1 || !Array.isArray(d.players) || !Array.isArray(d.bank)) return false;
    commit({ ...defaultSave(), ...d, settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) } });
    return true;
  };

  const resetAll = () => { commit(defaultSave()); };
  const resetPlayer = (id: string) => {
    const s = cur();
    const p = s.players.find(x => x.id === id);
    if (!p) return;
    const fresh = newPlayer(p.name, 'robo', p.grade);
    commit({ ...s, players: s.players.map(x => (x.id === id ? { ...fresh, id: p.id, created: p.created } : x)) });
  };

  const value = useMemo<GameCtx>(() => ({
    save, player, screen, params, go, toasts, toast,
    addPlayer, updatePlayer, deletePlayer, setActive, finishSession,
    buyAvatar, equipAvatar, setSettings, upsertQuestion, deleteQuestion, duplicateQuestion,
    importQuestions, setOverride, addExtraLevel, replaceSave, resetAll, resetPlayer,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [save, screen, params, toasts]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame(): GameCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useGame outside provider');
  return v;
}

export const keyOf = levelKey;