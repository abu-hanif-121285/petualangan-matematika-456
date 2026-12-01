import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../game/store';
import { TOPIC_LABELS, WORLDS, levelKey, worldLevels, rankFor, starsTotal } from '../game/data';
import type { Question, SessionResult, TopicStat } from '../game/types';
import { buildQuiz, genOne, questionAnswerText } from '../game/questions';
import { Engine } from '../game/engine';
import type { EngineEvent } from '../game/engine';
import { bossSprite } from '../game/sprites';
import { audio } from '../game/audio';
import { PButton, ProgressBar, Hearts, RobotAvatar, Stars, StatChip, Modal, TitleBanner } from '../components/PixelUI';
import QuestionCard from '../components/QuestionCard';
import type { AchievementDef } from '../game/data';

type Phase = 'intro' | 'play' | 'question' | 'feedback' | 'victory' | 'defeat';
const IS_TOUCH = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
const PRAISE = ['Hebat!', 'Luar biasa!', 'Mantap!', 'Keren!', 'Jenius!', 'Laser tepat sasaran!'];

interface Sess {
  hp: number; correct: number; answered: number; firstTry: number; streak: number; bestStreak: number;
  fast: number; pickups: number; bossHits: number; retried: boolean; finished: boolean;
  topic: Record<string, TopicStat>; times: number[]; qStart: number; enemy: number; qIdx: number;
}

function BossPreview({ kind, pal, size = 150 }: { kind: string; pal: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    let raf = 0; const t0 = performance.now(); let last = -1;
    const loop = (now: number) => {
      const f = Math.floor(((now - t0) / 1000) * 3) % 2;
      if (f !== last) {
        last = f;
        const img = bossSprite(kind, pal, f);
        cv.width = img.width; cv.height = img.height;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [kind, pal]);
  return <canvas ref={ref} className="pix anim-bob" style={{ width: size, height: 'auto' }} />;
}

export default function GameScreen() {
  const { save, player, params, go, finishSession, setSettings, toast } = useGame();
  const world = WORLDS.find(w => w.id === params.world) ?? WORLDS[0];
  const levels = worldLevels(save, world.id);
  const level = levels.find(l => l.index === (params.level ?? 1)) ?? levels[0];
  const lkey = levelKey(world.id, level.index);
  const settings = save.settings;
  const override = save.overrides[lkey];
  const required = level.count;
  const bossMaxHp = override?.bossHp ?? settings.bossHp;
  const diff = (level.index <= 3 ? 1 : level.index <= 7 ? 2 : 3) as 1 | 2 | 3;
  const grade = player?.grade ?? 4;

  const freshSess = useCallback((): Sess => ({
    hp: settings.playerHp, correct: 0, answered: 0, firstTry: 0, streak: 0, bestStreak: 0,
    fast: 0, pickups: 0, bossHits: 0, retried: false, finished: false,
    topic: {}, times: [], qStart: 0, enemy: 0, qIdx: 0,
  }), [settings.playerHp]);

  const st = useRef<Sess>(freshSess());
  const usedPrompts = useRef<Set<string>>(new Set());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const phaseRef = useRef<Phase>('intro');
  phaseRef.current = phase;

  const [quiz, setQuiz] = useState<Question[]>(() => buildQuiz({ topics: level.topics, count: required, grade, diff, bank: save.bank, avoid: usedPrompts.current }));
  const quizRef = useRef(quiz);
  quizRef.current = quiz;
  const [attempt, setAttempt] = useState(0);
  const [hp, setHp] = useState(settings.playerHp);
  const [bossHp, setBossHp] = useState(bossMaxHp);
  const [hudCoins, setHudCoins] = useState(0);
  const [hudCorrect, setHudCorrect] = useState(0);
  const [timeLeft, setTimeLeft] = useState(level.isBoss ? settings.bossTimePerQ : settings.timePerQ);
  const timeLimit = level.isBoss ? settings.bossTimePerQ : settings.timePerQ;
  const [feedback, setFeedback] = useState<{ ok: boolean; timeout: boolean; praise: string } | null>(null);
  const [chestHint, setChestHint] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const bossStarted = useRef(false);
  const chestToastShown = useRef(false);
  const [result, setResult] = useState<{ stars: number; coins: number; xp: number; acc: number; avg: number; ach: AchievementDef[]; bonus: number } | null>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  const q = quiz[Math.min(st.current.qIdx, quiz.length - 1)];

  /* ---------- session end ---------- */
  const buildResult = (won: boolean): SessionResult => {
    const s = st.current;
    const acc = s.firstTry / required;
    const targetPct = override?.targetPct ?? 100;
    const stars = won ? (acc * 100 >= targetPct ? 3 : acc >= 0.7 ? 2 : 1) : 0;
    const avg = s.times.length ? s.times.reduce((a, b) => a + b, 0) / s.times.length : 0;
    const bonus = won && avg > 0 && avg < 10 ? 25 : 0;
    const coins = Math.round((s.pickups + s.correct * 5 + (won ? level.rewardCoins + bonus : 0)) * settings.coinMult);
    const xp = Math.round((s.correct * 10 + (won ? level.rewardXp : 0)) * settings.xpMult);
    return {
      key: lkey, world: world.id, levelIndex: level.index, isBoss: level.isBoss, won,
      stars, firstTry: s.firstTry, target: required, answered: s.answered, correct: s.correct,
      coins, xp, avgTime: avg, fast: s.fast, bestStreak: s.bestStreak, topicStats: s.topic,
    };
  };

  const win = useCallback(() => {
    if (st.current.finished) return;
    st.current.finished = true;
    const res = buildResult(true);
    const ach = finishSession(res);
    engineRef.current?.setVictory();
    audio.sfx('victory');
    later(() => audio.sfx('levelup'), 900);
    if (level.isBoss) toast({ icon: '🏅', title: 'Lencana Boss Diraih!', desc: `${level.bossName} dikalahkan!`, gold: true });
    setResult({ stars: res.stars, coins: res.coins, xp: res.xp, acc: res.answered ? Math.round((res.correct / res.answered) * 100) : 100, avg: res.avgTime, ach, bonus: res.avgTime < 10 ? 25 : 0 });
    setPhase('victory');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lose = useCallback(() => {
    if (st.current.finished) return;
    st.current.finished = true;
    const res = buildResult(false);
    finishSession(res);
    engineRef.current?.setDefeat();
    audio.sfx('defeat');
    setResult({ stars: 0, coins: res.coins, xp: res.xp, acc: res.answered ? Math.round((res.correct / res.answered) * 100) : 0, avg: res.avgTime, ach: [], bonus: 0 });
    setPhase('defeat');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- questions ---------- */
  const openQuestion = useCallback(() => {
    const s = st.current;
    if (s.qIdx >= quizRef.current.length) {
      const nq = genOne(level.topics, grade, diff);
      setQuiz(prev => { const nx = [...prev, nq]; quizRef.current = nx; return nx; });
    }
    s.retried = false;
    s.qStart = Date.now();
    setTimeLeft(timeLimit);
    setAttempt(a => a + 1);
    setFeedback(null);
    setPhase('question');
    engineRef.current?.setPaused(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLimit]);

  const submit = useCallback((ok: boolean, timeout = false) => {
    if (phaseRef.current !== 'question' || st.current.finished) return;
    const s = st.current;
    const cur = quizRef.current[Math.min(s.qIdx, quizRef.current.length - 1)];
    const t = (Date.now() - s.qStart) / 1000;
    s.times.push(t);
    s.answered++;
    const ts = s.topic[cur.topic] ?? { c: 0, w: 0 };
    s.topic[cur.topic] = ok ? { c: ts.c + 1, w: ts.w } : { c: ts.c, w: ts.w + 1 };
    if (ok) {
      s.correct++;
      if (!s.retried) s.firstTry++;
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      if (t < 8) s.fast++;
      audio.sfx('correct');
    } else {
      s.streak = 0;
      s.retried = true;
      s.hp = Math.max(0, s.hp - settings.wrongDamage);
      setHp(s.hp);
      audio.sfx('wrong');
    }
    setHudCoins(s.pickups + s.correct * 5);
    setFeedback({ ok, timeout, praise: PRAISE[Math.floor(Math.random() * PRAISE.length)] });
    setPhase('feedback');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const submitRef = useRef(submit);
  submitRef.current = submit;

  const continueCorrect = () => {
    const s = st.current;
    s.qIdx++;
    setFeedback(null);
    if (level.isBoss) {
      engineRef.current?.bossHit();
      engineRef.current?.setPaused(false);
      audio.sfx('laser');
      s.bossHits++;
      const left = Math.max(0, Math.round(bossMaxHp * (1 - s.bossHits / required)));
      setBossHp(left);
      setHudCorrect(s.bossHits);
      if (s.bossHits >= required) {
        engineRef.current?.bossDie();
        audio.sfx('explode');
        setPhase('play');
      } else {
        later(() => openQuestion(), 650);
        setPhase('play');
      }
    } else {
      engineRef.current?.resolveEnemy(s.enemy, true);
      audio.sfx('hit');
      setHudCorrect(s.correct);
      setPhase('play');
      if (s.correct >= required && !chestToastShown.current) {
        chestToastShown.current = true;
        toast({ icon: '🗝️', title: 'Semua musuh kalah!', desc: 'Lari ke kanan dan buka peti harta!' });
      }
    }
  };

  const retry = (sameQuestion: boolean) => {
    const s = st.current;
    if (s.hp <= 0) { lose(); return; }
    if (!level.isBoss) {
      engineRef.current?.resolveEnemy(s.enemy, false);
      audio.sfx('hurt');
    } else {
      audio.sfx('hurt');
    }
    if (!sameQuestion) {
      const nq = genOne(level.topics, grade, diff);
      setQuiz(prev => { const nx = [...prev]; nx[s.qIdx] = nq; quizRef.current = nx; return nx; });
    }
    setFeedback(null);
    s.qStart = Date.now();
    setTimeLeft(timeLimit);
    setAttempt(a => a + 1);
    setPhase('question');
    engineRef.current?.setPaused(true);
  };

  /* ---------- engine ---------- */
  const handleEvent = useCallback((e: EngineEvent) => {
    const s = st.current;
    switch (e.type) {
      case 'coin':
        s.pickups = e.total;
        setHudCoins(s.pickups + s.correct * 5);
        audio.sfx('coin');
        break;
      case 'jump': audio.sfx('jump'); break;
      case 'spike':
        s.hp = Math.max(0, s.hp - 10);
        setHp(s.hp);
        audio.sfx('hurt');
        if (s.hp <= 0) lose();
        break;
      case 'enemy':
        s.enemy = e.index;
        openQuestion();
        break;
      case 'chestNear': setChestHint(e.near); break;
      case 'chest':
        audio.sfx('chest');
        setChestHint(false);
        later(() => win(), 700);
        break;
      case 'bossdown': win(); break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openQuestion, win, lose]);
  const eventRef = useRef(handleEvent);
  eventRef.current = handleEvent;

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !player) return;
    const eng = new Engine(cv, {
      palKey: world.pal,
      avatar: player.avatar,
      enemyCount: level.isBoss ? 0 : required,
      boss: level.isBoss ? { sprite: world.bossSprite } : undefined,
      onEvent: e => eventRef.current(e),
    });
    eng.setPaused(true);
    engineRef.current = eng;
    return () => { eng.destroy(); engineRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);

  useEffect(() => {
    audio.startMusic(level.isBoss ? 'boss' : 'adventure');
    return () => audio.startMusic('adventure');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);

  // boss auto-start
  useEffect(() => {
    if (phase === 'play' && level.isBoss && !bossStarted.current) {
      bossStarted.current = true;
      later(() => openQuestion(), 1300);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // timer
  useEffect(() => {
    if (phase !== 'question') return;
    const started = Date.now();
    const iv = window.setInterval(() => {
      const left = timeLimit - (Date.now() - started) / 1000;
      setTimeLeft(Math.max(0, left));
      if (left <= 5.2 && left > 0 && Math.abs(left - Math.round(left)) < 0.13) audio.sfx('tick');
      if (left <= 0) {
        clearInterval(iv);
        submitRef.current(false, true);
      }
    }, 120);
    return () => clearInterval(iv);
  }, [phase, attempt, timeLimit]);

  const start = () => {
    audio.unlock();
    audio.sfx(level.isBoss ? 'roar' : 'unlock');
    setPhase('play');
    engineRef.current?.setPaused(false);
  };

  const restart = () => {
    st.current = freshSess();
    usedPrompts.current = new Set([...usedPrompts.current, ...quizRef.current.map(x => x.prompt)]);
    const nq = buildQuiz({ topics: level.topics, count: required, grade, diff, bank: save.bank, avoid: usedPrompts.current });
    setQuiz(nq); quizRef.current = nq;
    setHp(settings.playerHp); setBossHp(bossMaxHp); setHudCoins(0); setHudCorrect(0);
    setFeedback(null); setResult(null); setChestHint(false); setPauseOpen(false);
    bossStarted.current = false; chestToastShown.current = false;
    setPhase('intro');
    setRunId(r => r + 1);
  };

  const nextSpot = useMemo(() => {
    const pos = levels.findIndex(l => l.index === level.index);
    if (pos >= 0 && pos < levels.length - 1) return { world: world.id, level: levels[pos + 1].index };
    if (world.id < 7) { const nl = worldLevels(save, world.id + 1); return { world: world.id + 1, level: nl[0].index }; }
    return null;
  }, [levels, level.index, world.id, save]);

  if (!player) {
    return (
      <div className="min-h-screen bg-starfield flex items-center justify-center p-6">
        <div className="ppanel p-6 text-center">
          <p className="font-pixel text-xs mb-4">Pilih pemain dulu!</p>
          <PButton color="green" className="px-4 py-3 text-[10px]" onClick={() => go('players')}>KE PEMILIHAN PEMAIN</PButton>
        </div>
      </div>
    );
  }

  const timePct = (timeLeft / timeLimit) * 100;
  const rank = rankFor(player.xp);

  return (
    <div className="min-h-screen bg-starfield pb-8">
      <div className={`${level.isBoss ? 'max-w-3xl' : 'max-w-5xl'} mx-auto px-2 sm:px-4 pt-3`}>
        {/* HUD */}
        <div className="flex items-center gap-2 flex-wrap pr-[96px]">
          <div className="pchip bg-[#1c2a4a] p-1"><RobotAvatar id={player.avatar} size={32} animate={false} /></div>
          <div className="min-w-[130px]">
            <Hearts hp={hp} max={settings.playerHp} />
            <div className="relative mt-0.5">
              <ProgressBar pct={rank.pct} color="#52c94b" h={16} />
              <span className="absolute right-2 inset-y-0 flex items-center font-pixel text-[13px] text-white drop-shadow">Lv. {rank.level}</span>
            </div>
          </div>
          <div className="flex-1" />
          <StatChip icon="🪙" value={player.coins + hudCoins} bg="#1c2a4a" className="!text-[15px]" />
          <StatChip icon="⭐" value={starsTotal(player)} bg="#1c2a4a" className="!text-[15px]" />
          <StatChip icon={<span className="text-[#57f0ff] font-pixel text-[13px]">XP</span>} value={player.xp} bg="#1c2a4a" className="!text-[15px]" />
          {!level.isBoss && <StatChip icon="👾" value={`${hudCorrect}/${required}`} bg="#1c2a4a" className="!text-[15px]" />}
          <PButton color="orange" className="w-10 h-10 text-sm" onClick={() => { setPauseOpen(true); engineRef.current?.setPaused(true); }} aria-label="Pause">▐▐</PButton>
        </div>
        {level.isBoss && (
          <div className="grid grid-cols-[1fr_auto_1fr] gap-2 sm:gap-4 mt-3 items-center">
            <div>
              <div className="font-pixel text-[15px] text-white drop-shadow mb-0.5">❤️ HP Pemain</div>
              <div className="relative"><ProgressBar pct={(hp / settings.playerHp) * 100} color="#52c94b" h={20} /><span className="absolute inset-0 flex items-center pl-3 font-pixel text-[14px] text-white drop-shadow">{hp} / {settings.playerHp}</span></div>
            </div>
            <div className="ribbon-wrap rb-red"><span className="ribbon-tail l" /><span className="ribbon-tail r" /><div className="ribbon flex-col !gap-0 px-3 sm:px-5 text-center leading-tight"><span className="text-[13px] sm:text-[15px]">Boss Battle</span><span className="text-base sm:text-xl">{level.bossName}</span></div></div>
            <div className="text-right">
              <div className="font-pixel text-[15px] text-white drop-shadow mb-0.5">HP Boss 🐲</div>
              <div className="relative"><ProgressBar pct={(bossHp / bossMaxHp) * 100} color="#ff4f4f" h={20} /><span className="absolute inset-0 flex items-center justify-end pr-3 font-pixel text-[14px] text-white drop-shadow">{bossHp} / {bossMaxHp}</span></div>
            </div>
          </div>
        )}

        {/* CANVAS */}
        <div className="relative mt-2 select-none">
          <canvas ref={canvasRef} className="pix w-full block rounded-md border-4 border-[#241b3a] shadow-[0_0_0_3px_#ffc93c,0_12px_30px_rgba(0,0,0,.5)]" style={{ aspectRatio: '16/9' }} />
          <div className="absolute top-2 left-2 pchip bg-[#241b3a]/80 px-2 py-1 text-[8px] text-[#ffd76a]">
            {world.icon} {world.name} — {level.name}
          </div>
          {chestHint && phase === 'play' && (
            <div className="absolute bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 pchip bg-[#ffc93c] text-ink px-3 py-2 text-[9px] anim-bob">
              {IS_TOUCH ? 'Tekan ✋ untuk buka peti!' : 'Tekan E / ↑ untuk buka peti!'}
            </div>
          )}
          {phase === 'play' && (
            <div className="absolute inset-x-0 bottom-2 px-3 flex justify-between items-end pointer-events-none">
              <div className="flex gap-2 pointer-events-auto">
                {(IS_TOUCH || !level.isBoss) && (
                  <>
                    <button className="dpad-btn" onPointerDown={e => { e.preventDefault(); engineRef.current?.setKey('L', true); }} onPointerUp={() => engineRef.current?.setKey('L', false)} onPointerLeave={() => engineRef.current?.setKey('L', false)}>◀</button>
                    <button className="dpad-btn" onPointerDown={e => { e.preventDefault(); engineRef.current?.setKey('R', true); }} onPointerUp={() => engineRef.current?.setKey('R', false)} onPointerLeave={() => engineRef.current?.setKey('R', false)}>▶</button>
                  </>
                )}
              </div>
              <div className="flex gap-2 pointer-events-auto">
                {(IS_TOUCH || !level.isBoss) && (
                  <>
                    <button className="dpad-btn" onPointerDown={e => { e.preventDefault(); engineRef.current?.setKey('A', true); }} onPointerUp={() => engineRef.current?.setKey('A', false)} onPointerLeave={() => engineRef.current?.setKey('A', false)}>✋</button>
                    <button className="dpad-btn" onPointerDown={e => { e.preventDefault(); engineRef.current?.setKey('J', true); engineRef.current?.setKey('A', true); }} onPointerUp={() => { engineRef.current?.setKey('J', false); engineRef.current?.setKey('A', false); }} onPointerLeave={() => { engineRef.current?.setKey('J', false); engineRef.current?.setKey('A', false); }}>▲</button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
        {!IS_TOUCH && (
          <p className="text-center text-cream/60 font-bold text-xs mt-2">⌨ ← → bergerak · ↑ / Spasi melompat · E membuka peti · Hindari duri!</p>
        )}
        {IS_TOUCH && <p className="text-center text-cream/60 font-bold text-xs mt-2">🪙 Kumpulkan koin · ⤒ melompat · Hindari duri!</p>}
      </div>

      {/* ---------- INTRO ---------- */}
      {phase === 'intro' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-3 bg-[#0a0520]/80 overflow-y-auto">
          <div className="ppanel w-full max-w-xl p-5 sm:p-7 text-center anim-popin my-auto">
            <div className="font-pixel text-[9px] text-ink/50 mb-2">{world.icon} {world.name} · Level {level.index}</div>
            <h2 className="font-pixel text-sm sm:text-lg text-ink leading-relaxed mb-3">{level.name}</h2>
            {level.isBoss && <div className="flex justify-center mb-2"><BossPreview kind={world.bossSprite} pal={world.pal} /></div>}
            <p className="font-extrabold text-ink/80 mb-4">{level.mission}</p>
            <div className="flex flex-wrap justify-center gap-2 mb-5">
              <StatChip icon="📝" value={`${required} soal`} bg="#7b4fd0" />
              <StatChip icon="🎓" value={`Kelas ${grade}`} bg="#1273c4" />
              <StatChip icon="⏱" value={`${timeLimit}s/soal`} bg="#b07800" />
              <StatChip icon="✨" value={`+${level.rewardXp} XP`} bg="#1e7a30" />
              <StatChip icon="🪙" value={`+${level.rewardCoins}`} bg="#9c6a12" />
            </div>
            {level.isBoss && <p className="font-pixel text-[8px] text-[#c22a2a] mb-4 leading-relaxed">⚠ BOSS BATTLE! Setiap jawaban benar menembakkan laser. Salah = energi berkurang!</p>}
            <div className="flex gap-3 justify-center flex-wrap">
              <PButton color="green" className="px-8 py-4 text-xs" onClick={start}>▶ MULAI!</PButton>
              <PButton color="slate" className="px-5 py-4 text-[10px]" onClick={() => go('levels', { world: world.id })}>KEMBALI</PButton>
            </div>
          </div>
        </div>
      )}

      {/* ---------- QUESTION / FEEDBACK ---------- */}
      {(phase === 'question' || phase === 'feedback') && q && (
        <div className={level.isBoss ? 'fixed inset-x-0 bottom-0 z-40 p-2 sm:p-3 flex justify-center pointer-events-none' : 'fixed inset-0 z-40 bg-[#0a0520]/75 overflow-y-auto'}>
          <div className={level.isBoss ? 'w-full max-w-3xl pointer-events-auto' : 'min-h-full flex items-center justify-center p-2 sm:p-5'}>
            <div className={level.isBoss ? 'relative anim-slideup pt-4' : 'ppanel-dark w-full max-w-3xl px-3 pb-3 pt-10 sm:px-5 sm:pb-5 anim-popin relative mt-8'}>
              {level.isBoss ? (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 z-10 pchip bg-[#1c2a4a] text-[#ffd76a] px-4 py-1 text-[15px] whitespace-nowrap">Soal {Math.min(st.current.correct + 1, required)} dari {required}</div>
              ) : (
                <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap"><TitleBanner variant="wood">Tantangan Matematika</TitleBanner></div>
              )}
              <div className={level.isBoss ? '' : 'grid md:grid-cols-[1fr_130px] gap-3 items-end'}>
              <div className={`bg-gradient-to-b from-[#fff8e6] to-[#ffe7b8] border-4 border-[#241b3a] rounded-lg p-3 sm:p-5 ${level.isBoss ? 'max-h-[56vh] overflow-y-auto pt-6 shadow-[0_0_0_3px_#c98a3a,0_6px_0_3px_#6b3612]' : 'shadow-[inset_0_3px_0_#fff,0_0_0_3px_#c98a3a]'}`}>
              <div className="flex items-center gap-2 flex-wrap mb-3">
                {!level.isBoss && <span className="pchip bg-[#1c2a4a] text-white px-3 py-1 text-[15px]">Soal {Math.min(st.current.correct + 1, required)} dari {required}</span>}
                <span className="font-extrabold text-ink/75 text-sm">{TOPIC_LABELS[q.topic] ?? q.topic} (Kelas {q.grade}) · {'🔥'.repeat(Math.min(3, diff))}</span>
                <span className={`pchip px-3 py-1 text-[15px] ml-auto ${timeLeft <= 8 ? 'bg-[#c22a2a] text-white anim-hpflash' : 'bg-[#fff3d6] text-ink'}`}>⏱ 00:{String(Math.ceil(timeLeft)).padStart(2, '0')}</span>
              </div>
              <ProgressBar pct={phase === 'question' ? timePct : 0} color={timeLeft <= 8 ? '#ff4f4f' : '#ffc93c'} h={13} className="mb-4" />
              <QuestionCard q={q} attempt={attempt} locked={phase === 'feedback'} compact={level.isBoss} onSubmit={ok => submit(ok)} />

              {phase === 'feedback' && feedback && (
                <div data-testid="feedback" data-ok={feedback.ok ? '1' : '0'} className={`mt-4 anim-slideup border-[3px] rounded-lg p-3 sm:p-4 ${feedback.ok ? 'bg-[#e2ffe6] border-[#1e7a30]' : 'bg-[#ffe4e4] border-[#c22a2a]'}`}>
                  <div className="font-pixel text-[10px] sm:text-xs mb-2" style={{ color: feedback.ok ? '#1e7a30' : '#c22a2a' }}>
                    {feedback.ok ? `✔ ${feedback.praise} ${level.isBoss ? 'Laser mengenai boss!' : 'Monster terkena serangan!'}` : feedback.timeout ? '⏱ WAKTU HABIS!' : '✘ BELUM TEPAT!'}
                  </div>
                  {!feedback.ok && (
                    <p className="font-extrabold text-sm text-ink mb-1">Jawaban benar: <span data-testid="q-correct" className="text-[#1e7a30]">{questionAnswerText(q)}</span> · ❤ −{settings.wrongDamage} energi</p>
                  )}
                  <div className="bg-white/80 border-2 border-ink/30 rounded p-2.5 text-sm font-bold text-ink/80 whitespace-pre-line max-h-36 overflow-y-auto">
                    <span className="font-pixel text-[8px] text-[#7b4fd0] block mb-1">📖 PEMBAHASAN</span>
                    {q.explanation}
                  </div>
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {feedback.ok ? (
                      <PButton color="green" data-testid="fb-next" className="flex-1 py-3 text-[10px]" onClick={continueCorrect}>LANJUT ▶</PButton>
                    ) : st.current.hp <= 0 ? (
                      <PButton color="red" data-testid="fb-lose" className="flex-1 py-3 text-[10px]" onClick={lose}>LIHAT HASIL…</PButton>
                    ) : (
                      <>
                        <PButton color="orange" data-testid="fb-retry" className="flex-1 py-3 text-[10px]" onClick={() => retry(true)}>↺ COBA LAGI</PButton>
                        <PButton color="blue" data-testid="fb-new" className="flex-1 py-3 text-[10px]" onClick={() => retry(false)}>🎲 SOAL BARU</PButton>
                      </>
                    )}
                  </div>
                </div>
              )}
              </div>
              {!level.isBoss && (
                <div className="hidden md:flex flex-col items-center gap-2 pb-1">
                  <div className="relative bg-white border-[3px] border-ink rounded-xl px-2 py-2 text-[13px] font-extrabold text-ink text-center shadow-[0_3px_0_#241b3a]">
                    {phase === 'feedback' ? (feedback?.ok ? 'Keren sekali!' : 'Baca pembahasannya ya!') : 'Pilih jawaban yang paling tepat!'}
                    <span className="absolute -bottom-2 left-1/2 w-3 h-3 bg-white border-r-[3px] border-b-[3px] border-ink rotate-45 -translate-x-1/2" />
                  </div>
                  <RobotAvatar id={player.avatar} size={90} hat="grad" pose={phase === 'feedback' && feedback?.ok ? 'victory' : 'idle'} />
                </div>
              )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- VICTORY ---------- */}
      {phase === 'victory' && result && (
        <div className="fixed inset-0 z-40 bg-[#0a0520]/70 overflow-y-auto">
          <div className="min-h-full flex items-center justify-center p-3">
            <div className="ppanel w-full max-w-lg p-5 sm:p-7 text-center anim-popin">
              <div className="font-pixel text-base sm:text-xl text-[#1e7a30] mb-1">{level.isBoss ? 'BOSS DIKALAHKAN!' : 'LEVEL SELESAI!'}</div>
              <div className="font-pixel text-[8px] text-ink/50 mb-3">{level.name}</div>
              <div className="flex justify-center mb-2"><Stars n={result.stars} size="text-5xl" animate /></div>
              <div className="flex justify-center mb-3"><RobotAvatar id={player.avatar} size={72} pose="victory" /></div>
              <div className="grid grid-cols-2 gap-2 mb-3 text-left">
                <div className="pchip bg-[#1e7a30] text-white px-3 py-2 text-[9px] justify-between w-full"><span>✨ XP</span><span>+{result.xp}</span></div>
                <div className="pchip bg-[#9c6a12] text-white px-3 py-2 text-[9px] justify-between w-full"><span>🪙 Koin</span><span>+{result.coins}</span></div>
                <div className="pchip bg-[#1273c4] text-white px-3 py-2 text-[9px] justify-between w-full"><span>🎯 Akurasi</span><span>{result.acc}%</span></div>
                <div className="pchip bg-[#7b4fd0] text-white px-3 py-2 text-[9px] justify-between w-full"><span>⚡ Rata²</span><span>{result.avg.toFixed(1)}s</span></div>
              </div>
              {result.bonus > 0 && <p className="font-pixel text-[8px] text-[#b07800] mb-2">⚡ BONUS KECEPATAN +{result.bonus} KOIN!</p>}
              {result.ach.length > 0 && (
                <div className="mb-3 flex justify-center gap-2 flex-wrap">
                  {result.ach.map(a => <span key={a.id} className="pchip bg-[#ffc93c] text-ink px-2 py-1.5 text-[8px]">{a.icon} {a.name}</span>)}
                </div>
              )}
              <div className="flex gap-2 justify-center flex-wrap">
                {nextSpot ? (
                  <PButton color="green" className="px-5 py-3.5 text-[10px]" onClick={() => go('game', nextSpot)}>LEVEL BERIKUTNYA ▶</PButton>
                ) : (
                  <PButton color="gold" className="px-5 py-3.5 text-[10px]" onClick={() => go('achievements')}>🏆 KAMU JUARA MATEMATIKA!</PButton>
                )}
                <PButton color="orange" className="px-4 py-3.5 text-[10px]" onClick={restart}>↺ ULANGI</PButton>
                <PButton color="purple" className="px-4 py-3.5 text-[10px]" onClick={() => go('levels', { world: world.id })}>PETA</PButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- DEFEAT ---------- */}
      {phase === 'defeat' && result && (
        <div className="fixed inset-0 z-40 bg-[#0a0520]/80 overflow-y-auto">
          <div className="min-h-full flex items-center justify-center p-3">
            <div className="ppanel w-full max-w-md p-6 text-center anim-popin">
              <div className="text-5xl mb-2">🔋</div>
              <div className="font-pixel text-sm text-[#c22a2a] mb-3">ENERGI HABIS!</div>
              <p className="font-extrabold text-ink/70 mb-2">Jangan menyerah, {player.name}! Baca pembahasan lalu coba lagi — kamu pasti bisa!</p>
              <p className="font-bold text-ink/50 text-sm mb-4">Koin yang terkumpul tetap disimpan: 🪙 {result.coins} · ✨ +{result.xp} XP</p>
              <div className="flex gap-2 justify-center flex-wrap">
                <PButton color="green" className="px-6 py-3.5 text-[10px]" onClick={restart}>↺ COBA LAGI</PButton>
                <PButton color="purple" className="px-5 py-3.5 text-[10px]" onClick={() => go('levels', { world: world.id })}>PETA LEVEL</PButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- PAUSE ---------- */}
      <Modal open={pauseOpen} onClose={() => { setPauseOpen(false); if (phase === 'play') engineRef.current?.setPaused(false); }}>
        <h3 className="font-pixel text-xs text-center mb-4">⏸ JEDA PERMAINAN</h3>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="font-pixel text-[9px] w-20">🔊 Volume</span>
            <input type="range" min={0} max={100} value={Math.round(settings.volume * 100)} className="flex-1 accent-[#ffc93c]" onChange={e => setSettings({ volume: Number(e.target.value) / 100 })} />
          </div>
          <button className="pbtn pbtn-slate w-full py-2.5 text-[9px]" onClick={() => setSettings({ muted: !settings.muted })}>
            {settings.muted ? '🔇 SUARA MATI — NYALAKAN' : '🔊 SUARA NYALA — MATIKAN'}
          </button>
          <PButton color="green" className="w-full py-3 text-[10px]" onClick={() => { setPauseOpen(false); if (phase === 'play') engineRef.current?.setPaused(false); }}>▶ LANJUTKAN</PButton>
          <PButton color="orange" className="w-full py-3 text-[10px]" onClick={restart}>↺ ULANGI LEVEL</PButton>
          <PButton color="red" className="w-full py-3 text-[10px]" onClick={() => go('levels', { world: world.id })}>🚪 KELUAR KE PETA</PButton>
        </div>
      </Modal>
    </div>
  );
}