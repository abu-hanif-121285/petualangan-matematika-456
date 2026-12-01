import { useEffect, useRef } from 'react';
import { useGame } from '../game/store';
import { CREDIT, nextAdventureSpot, rankFor, starsTotal } from '../game/data';
import { chestSprite } from '../game/sprites';
import { audio } from '../game/audio';
import { PButton, RobotAvatar } from '../components/PixelUI';

function Chest({ size = 64 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const img = chestSprite(false);
    cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);
  }, []);
  return <canvas ref={ref} className="pix" style={{ width: size, height: 'auto' }} />;
}

export default function Home() {
  const { save, player, go } = useGame();
  const nav = (s: Parameters<typeof go>[0], p?: Parameters<typeof go>[1]) => { audio.sfx('click'); go(s, p); };
  const spot = player ? nextAdventureSpot(save, player) : null;
  const rank = player ? rankFor(player.xp) : null;

  const buttons: { label: string; icon: string; color: string; action: () => void; disabled?: boolean }[] = [
    { label: 'MULAI PETUALANGAN', icon: '▶', color: 'green', action: () => nav('players') },
    { label: 'LANJUTKAN PERMAINAN', icon: '⏩', color: 'orange', action: () => spot && nav('game', spot), disabled: !player },
    { label: 'PILIH DUNIA', icon: '🗺️', color: 'blue', action: () => nav(player ? 'worldmap' : 'players') },
    { label: 'ACHIEVEMENT', icon: '🏆', color: 'purple', action: () => nav('achievements') },
    { label: 'PAPAN PERINGKAT', icon: '🥇', color: 'purple', action: () => nav('leaderboard') },
    { label: 'PROFIL PEMAIN', icon: '👤', color: 'pink', action: () => nav(player ? 'profile' : 'players') },
    { label: 'MODE GURU', icon: '🔐', color: 'red', action: () => nav('teacher') },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 anim-kenburns bg-cover bg-center" style={{ backgroundImage: 'url(img/home-bg.jpg)' }} />
      <div className="absolute inset-0 bg-gradient-to-t from-[#1b1035]/70 via-transparent to-[#1b1035]/30" />
      {/* floating sparkles */}
      {[['8%', '18%'], ['86%', '12%'], ['70%', '70%'], ['16%', '78%'], ['45%', '10%']].map(([l, t], i) => (
        <span key={i} className="absolute text-xl anim-twinkle pointer-events-none" style={{ left: l, top: t, animationDelay: `${i * 0.5}s` }}>✦</span>
      ))}

      <div className="relative max-w-6xl mx-auto px-4 py-8 sm:py-12 grid lg:grid-cols-[1.15fr_1fr] gap-8 items-center min-h-screen">
        {/* LEFT: logo + hero */}
        <div className="text-center lg:text-left">
          <div className="anim-slideup">
            <div className="inline-flex items-center gap-3">
              <h1 className="relative font-logo leading-[1.2] text-[22px] sm:text-[36px] xl:text-[42px] text-left whitespace-nowrap">
                <span aria-hidden className="absolute inset-0 logo-stroke">PIXEL MATH<br />ADVENTURE</span>
                <span className="relative logo-fill">PIXEL MATH<br />ADVENTURE</span>
              </h1>
              <div className="grid grid-cols-2 gap-1 shrink-0">
                {[['+', '#52c94b'], ['−', '#f072d8'], ['×', '#f072d8'], ['÷', '#38b6ff']].map(([s, c], i) => (
                  <span key={i} className="pchip w-9 h-9 sm:w-11 sm:h-11 justify-center text-xl sm:text-2xl text-white anim-bob" style={{ background: c, animationDelay: `${i * 0.2}s` }}>{s}</span>
                ))}
              </div>
            </div>
            <div className="mt-3 inline-block ppanel px-4 py-2">
              <p className="font-extrabold text-ink text-xs sm:text-sm">Petualangan Menaklukkan Dunia Matematika</p>
            </div>
          </div>

          <div className="mt-6 flex items-end justify-center lg:justify-start gap-3 anim-slideup" style={{ animationDelay: '.15s' }}>
            <div className="anim-floaty"><Chest size={62} /></div>
            <div className="relative">
              <span className="absolute -top-4 -left-6 text-2xl anim-floaty" style={{ animationDelay: '.4s' }}>🪙</span>
              <span className="absolute -top-8 right-0 text-xl anim-floaty" style={{ animationDelay: '.9s' }}>🪙</span>
              <RobotAvatar id={player?.avatar ?? 'robo'} size={170} pose={player ? 'idle' : 'victory'} className="drop-shadow-[0_10px_0_rgba(0,0,0,0.25)]" />
            </div>
            <div className="flex flex-col gap-1 pb-2">
              <span className="text-xl anim-twinkle">✨</span>
              <span className="text-lg anim-twinkle" style={{ animationDelay: '.7s' }}>⭐</span>
            </div>
          </div>

          {player ? (
            <button onClick={() => nav('profile')} className="mt-4 ppanel-dark px-4 py-2.5 inline-flex items-center gap-3 hover:brightness-125 transition">
              <RobotAvatar id={player.avatar} size={30} animate={false} />
              <span className="text-left">
                <span className="font-pixel text-[9px] text-[#ffd76a] block">{player.name} · {rank!.name}</span>
                <span className="text-cream/80 text-xs font-bold">✨ {player.xp} XP · 🪙 {player.coins} · ⭐ {starsTotal(player)} · Kelas {player.grade}</span>
              </span>
            </button>
          ) : (
            <div className="mt-4 ppanel-dark px-4 py-2.5 inline-block">
              <span className="font-pixel text-[9px] text-cream">👋 Halo! Buat pemain untuk memulai</span>
            </div>
          )}

          <div className="mt-5">
            <button onClick={() => nav('info')} className="ppanel-dark px-4 py-2 font-pixel text-[8px] text-[#ffd76a] hover:brightness-125 transition inline-flex items-center gap-2">
              ⭐ {CREDIT} ⭐
            </button>
          </div>
        </div>

        {/* RIGHT: menu */}
        <div className="space-y-2.5 max-w-sm w-full mx-auto lg:ml-auto lg:mr-6">
          {buttons.map((b, i) => (
            <div key={b.label} className="anim-slideup" style={{ animationDelay: `${0.1 + i * 0.07}s` }}>
              <PButton color={b.color} disabled={b.disabled} className="w-full py-2.5 text-base sm:text-lg justify-start px-4 whitespace-nowrap" onClick={b.action}>
                <span className="text-base w-6">{b.icon}</span> {b.label}
              </PButton>
            </div>
          ))}
          <div className="anim-slideup flex gap-2" style={{ animationDelay: '.65s' }}>
            <PButton color="slate" className="flex-1 py-2.5 text-[8px]" onClick={() => nav('info')}>ℹ️ CARA MAIN & KREDIT</PButton>
          </div>
          <p className="text-center text-white/70 text-[11px] font-bold drop-shadow">7 Dunia · 70+ Level · Kelas 4–6 SD · Kurikulum Merdeka · Hingga 5 Pemain</p>
        </div>
      </div>
    </div>
  );
}