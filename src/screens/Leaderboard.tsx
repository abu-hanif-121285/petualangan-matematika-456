import { useGame } from '../game/store';
import { accuracyOf, clearedCount, rankFor, starsTotal } from '../game/data';
import { PButton, RobotAvatar, ScreenHeader, ProgressBar } from '../components/PixelUI';

const MEDALS = ['🥇', '🥈', '🥉', '4', '5'];

export default function Leaderboard() {
  const { save, player, go } = useGame();
  const ranked = [...save.players].sort((a, b) => b.xp - a.xp || starsTotal(b) - starsTotal(a));
  const maxXp = Math.max(1, ...ranked.map(p => p.xp));

  return (
    <div className="min-h-screen bg-starfield pb-12">
      <div className="max-w-4xl mx-auto px-3 sm:px-5 pt-4">
        <ScreenHeader title="PAPAN PERINGKAT" onBack={() => go('home')} />

        {ranked.length === 0 ? (
          <div className="ppanel p-6 text-center">
            <div className="text-5xl mb-3">🏟️</div>
            <p className="font-pixel text-[10px] mb-4">Belum ada petualang terdaftar!</p>
            <PButton color="green" className="px-5 py-3 text-[10px]" onClick={() => go('players')}>BUAT PEMAIN PERTAMA</PButton>
          </div>
        ) : (
          <>
            {ranked.length >= 2 && (
              <div className="flex items-end justify-center gap-3 mb-6">
                {[1, 0, 2].map(pos => {
                  const p = ranked[pos];
                  if (!p) return <div key={pos} className="w-24" />;
                  const h = pos === 0 ? 'h-28' : pos === 1 ? 'h-20' : 'h-14';
                  return (
                    <div key={p.id} className="text-center anim-slideup" style={{ animationDelay: `${pos * 0.12}s` }}>
                      <RobotAvatar id={p.avatar} size={pos === 0 ? 64 : 46} pose={pos === 0 ? 'victory' : 'idle'} className="mx-auto" />
                      <div className="font-pixel text-[8px] text-cream mt-1 truncate max-w-[90px]">{p.name}</div>
                      <div className={`mt-1 ${h} w-24 ppanel-dark flex flex-col items-center justify-start pt-2`} style={{ boxShadow: pos === 0 ? '0 0 0 3px #ffc93c, 0 6px 0 3px #9c6a12' : undefined }}>
                        <span className="text-2xl">{MEDALS[pos]}</span>
                        <span className="font-pixel text-[8px] text-[#ffd76a] mt-1">{p.xp} XP</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2.5">
              {ranked.map((p, i) => (
                <div key={p.id} className={`ppanel-dark px-3 py-3 flex items-center gap-3 anim-slideup ${player?.id === p.id ? 'outline-3 outline-[#52c94b]' : ''}`} style={{ animationDelay: `${i * 0.07}s` }}>
                  <span className="font-pixel text-sm w-9 text-center text-[#ffd76a]">{typeof MEDALS[i] === 'string' && MEDALS[i].length <= 2 && i < 3 ? MEDALS[i] : i + 1}</span>
                  <RobotAvatar id={p.avatar} size={38} animate={false} />
                  <div className="flex-1 min-w-0">
                    <div className="font-pixel text-[9px] text-cream truncate">{p.name} {player?.id === p.id && <span className="text-[#52c94b]">◂ KAMU</span>}</div>
                    <div className="text-[11px] font-bold text-cream/60">Kelas {p.grade} · {rankFor(p.xp).name}</div>
                    <ProgressBar pct={(p.xp / maxXp) * 100} color={['#ffc93c', '#c8d2e0', '#e0a050', '#9a6cf0', '#38b6ff'][i]} h={8} className="mt-1" />
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-pixel text-[9px] text-[#ffd76a]">{p.xp} XP</div>
                    <div className="text-[11px] font-bold text-cream/60">⭐ {starsTotal(p)} · 🗺️ {clearedCount(p)} level</div>
                    <div className="text-[11px] font-bold text-cream/60">🎯 {accuracyOf(p)}% benar</div>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-center text-cream/50 text-xs font-bold mt-5">Peringkat dihitung dari XP antar pemain di perangkat ini. Ajak hingga 5 teman bermain bergantian! 👥</p>
          </>
        )}
      </div>
    </div>
  );
}