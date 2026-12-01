import { useGame } from '../game/store';
import { ACHIEVEMENTS, WORLDS, levelKey } from '../game/data';
import { PButton, RobotAvatar, ScreenHeader, StatChip } from '../components/PixelUI';

export default function Achievements() {
  const { player, go } = useGame();
  const owned = player?.achievements ?? [];

  return (
    <div className="min-h-screen bg-starfield pb-12">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pt-4">
        <ScreenHeader
          title="Achievement / Pencapaian" variant="gold"
          onBack={() => go('home')}
          right={<StatChip icon="🏆" value={`${owned.length}/${ACHIEVEMENTS.length}`} bg="#9c6a12" />}
        />
        {!player && (
          <div className="ppanel p-5 text-center mb-5">
            <p className="font-pixel text-[10px] mb-3">Buat pemain untuk mengumpulkan achievement!</p>
            <PButton color="green" className="px-5 py-3 text-[10px]" onClick={() => go('players')}>BUAT PEMAIN</PButton>
          </div>
        )}

        <div className="grid sm:grid-cols-[1fr_240px] gap-5 items-start">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {ACHIEVEMENTS.map((a, i) => {
              const got = owned.includes(a.id);
              return (
                <div key={a.id} className="relative rounded-xl border-4 p-2.5 text-center anim-popin" style={{ animationDelay: `${i * 0.05}s`, ...(got ? { background: 'linear-gradient(180deg,#a47cf5,#5f35b0)', borderColor: '#ffc93c', boxShadow: '0 5px 0 #9c6a12, 0 0 0 2px #241b3a, 0 0 22px rgba(255,201,60,.45)' } : { background: 'linear-gradient(180deg,#4a3a70,#2a1d48)', borderColor: '#5a4a80', boxShadow: '0 5px 0 #140a28, 0 0 0 2px #241b3a' }) }}>
                  <div className={`text-5xl my-1 drop-shadow-[0_3px_0_rgba(0,0,0,.35)] ${got ? '' : 'grayscale opacity-50'}`}>{a.icon}</div>
                  <div className={`font-pixel text-[15px] leading-tight ${got ? 'text-white' : 'text-white/60'}`}>{a.name}</div>
                  <p className="text-[11px] font-bold text-white/60 mt-1 leading-snug">{a.desc}</p>
                  {got ? <span className="absolute top-1 right-1.5 text-[#7dff8a] font-black">✔</span> : <span className="absolute top-1 right-1.5 text-sm">🔒</span>}
                </div>
              );
            })}
          </div>

          <div className="space-y-4">
            <div className="ppanel p-4 text-center">
              <div className="flex items-end justify-center gap-1 pt-6"><RobotAvatar id={player?.avatar ?? 'robo'} size={110} hat="crown" pose="victory" /><span className="text-5xl anim-bob">🏆</span></div>
              <div className="font-pixel text-[9px] mt-2 text-ink">{player?.name ?? 'Petualang'}</div>
              <p className="text-xs font-bold text-ink/60 mt-1">
                {owned.includes('ultimate-champion') ? '👑 ULTIMATE MATH CHAMPION!' : 'Kumpulkan semua lencana untuk menjadi juara!'}
              </p>
            </div>
            <div className="ppanel-dark p-4">
              <h3 className="font-pixel text-[9px] text-[#ffd76a] mb-3 text-center">🏅 LENCANA BOSS</h3>
              <div className="grid grid-cols-4 gap-2">
                {WORLDS.map(w => {
                  const got = (player?.stars[levelKey(w.id, 10)] ?? 0) > 0;
                  return (
                    <div key={w.id} className={`pchip aspect-square justify-center text-xl ${got ? 'bg-[#9c6a12]' : 'bg-[#1c1236] grayscale opacity-60'}`} title={`${w.bossName} ${got ? '(dikalahkan!)' : '(belum)'}`}>
                      {got ? '🏅' : '👹'}
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] font-bold text-cream/60 mt-2 text-center">Kalahkan boss level 10 di tiap dunia!</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}