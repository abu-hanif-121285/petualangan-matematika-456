import { useState } from 'react';
import { useGame } from '../game/store';
import { AVATARS, RANKS, WORLDS, accuracyOf, clearedCount, levelKey, rankFor, starsTotal } from '../game/data';
import type { Grade } from '../game/types';
import { audio } from '../game/audio';
import { PButton, RobotAvatar, ScreenHeader, ProgressBar, Modal, ConfirmModal, StatChip } from '../components/PixelUI';

export default function Profile() {
  const { player, updatePlayer, buyAvatar, equipAvatar, resetPlayer, go, toast } = useGame();
  const [buyId, setBuyId] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(player?.name ?? '');

  if (!player) {
    return (
      <div className="min-h-screen bg-starfield flex items-center justify-center p-5">
        <div className="ppanel p-6 text-center">
          <p className="font-pixel text-[10px] mb-4">Belum ada pemain aktif</p>
          <PButton color="green" className="px-5 py-3 text-[10px]" onClick={() => go('players')}>PILIH PEMAIN</PButton>
        </div>
      </div>
    );
  }

  const rank = rankFor(player.xp);
  const nextRank = RANKS[rank.idx + 1];
  const buyTarget = AVATARS.find(a => a.id === buyId);
  const st = player.stats;

  const stats: [string, string | number][] = [
    ['📝 Soal dijawab', st.answered], ['✔ Jawaban benar', st.correct], ['🎯 Akurasi', accuracyOf(player) + '%'],
    ['🔥 Streak terbaik', st.bestStreak], ['⚡ Jawab kilat (<8s)', st.fast], ['💰 Koin diperoleh', st.coinsEarned],
    ['🎳 Level sempurna', st.perfect], ['🗺️ Level selesai', clearedCount(player)],
  ];

  return (
    <div className="min-h-screen bg-starfield pb-12">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pt-4">
        <ScreenHeader title="PROFIL PEMAIN" onBack={() => go('home')} right={<StatChip icon="🪙" value={player.coins} bg="#9c6a12" />} />

        <div className="grid lg:grid-cols-[300px_1fr] gap-5 items-start">
          {/* identity */}
          <div className="ppanel p-5 text-center anim-popin">
            <div className="rounded-lg border-[3px] border-ink bg-gradient-to-b from-[#57c7ff] to-[#9fe3ff] py-3 flex justify-center">
              <RobotAvatar id={player.avatar} size={100} pose="victory" />
            </div>
            <div className="font-pixel text-xs text-ink mt-3">{player.name}</div>
            <div className="font-pixel text-[8px] text-[#7b4fd0] mt-1">{rank.name} · Lv.{rank.level}</div>
            <div className="mt-3 text-left">
              <div className="flex justify-between text-[10px] font-extrabold text-ink/60 mb-1">
                <span>✨ {player.xp} XP</span><span>{nextRank ? `${nextRank.xp} XP → ${nextRank.name}` : 'RANK MAX!'}</span>
              </div>
              <ProgressBar pct={rank.pct} color="#9a6cf0" h={12} stripes />
            </div>
            <div className="flex justify-center gap-2 mt-3 flex-wrap">
              <StatChip icon="⭐" value={starsTotal(player)} bg="#9c6a12" />
              <StatChip icon="🏆" value={player.achievements.length} bg="#7b4fd0" />
              <StatChip icon="🎓" value={`Kelas ${player.grade}`} bg="#1273c4" />
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4">
              <PButton color="blue" className="py-2.5 text-[8px]" onClick={() => { setName(player.name); setEditOpen(true); }}>✎ EDIT</PButton>
              <PButton color="pink" className="py-2.5 text-[8px]" onClick={() => go('players')}>👥 GANTI</PButton>
            </div>
            <button className="mt-3 text-xs font-bold text-[#c22a2a] underline" onClick={() => setResetOpen(true)}>↺ Reset progres pemain ini</button>
          </div>

          <div className="space-y-5">
            {/* stats */}
            <div className="ppanel-dark p-4 anim-slideup">
              <h3 className="font-pixel text-[10px] text-[#ffd76a] mb-3">📊 STATISTIK PETUALANGAN</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {stats.map(([l, v]) => (
                  <div key={l} className="bg-[#1c1236] border-2 border-[#7b4fd0] rounded p-2 text-center">
                    <div className="font-pixel text-[11px] text-cream">{v}</div>
                    <div className="text-[10px] font-bold text-cream/50 mt-1">{l}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* shop */}
            <div className="ppanel p-4 anim-slideup" style={{ animationDelay: '.1s' }}>
              <h3 className="font-pixel text-[10px] text-ink mb-1">🤖 TOKO KARAKTER ROBOT</h3>
              <p className="text-xs font-bold text-ink/50 mb-3">Gunakan koin hasil petualangan untuk membuka robot baru!</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {AVATARS.map(a => {
                  const owned = player.owned.includes(a.id);
                  const active = player.avatar === a.id;
                  return (
                    <div key={a.id} className={`border-[3px] border-ink rounded-lg p-3 text-center ${active ? 'bg-[#e2ffe6]' : 'bg-white/70'}`}>
                      <div className="flex justify-center rounded py-1" style={{ background: `${a.accent}22` }}>
                        <RobotAvatar id={a.id} size={54} animate={active} />
                      </div>
                      <div className="font-pixel text-[8px] mt-2 text-ink">{a.name}</div>
                      {owned ? (
                        <PButton color={active ? 'green' : 'blue'} disabled={active} className="w-full mt-2 py-2 text-[8px]" onClick={() => equipAvatar(a.id)}>
                          {active ? '✔ DIPAKAI' : 'PAKAI'}
                        </PButton>
                      ) : (
                        <PButton color="gold" className="w-full mt-2 py-2 text-[8px]" disabled={player.coins < a.price} onClick={() => setBuyId(a.id)}>
                          🪙 {a.price}
                        </PButton>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* collection */}
            <div className="ppanel-dark p-4 anim-slideup" style={{ animationDelay: '.18s' }}>
              <h3 className="font-pixel text-[10px] text-[#ffd76a] mb-3">🎒 KOLEKSI LENCANA DUNIA</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {WORLDS.map(w => {
                  const got = (player.stars[levelKey(w.id, 10)] ?? 0) > 0;
                  return (
                    <div key={w.id} className={`rounded border-2 p-2 text-center ${got ? 'border-[#ffc93c] bg-[#3a2a10]' : 'border-[#7b4fd0]/40 bg-[#1c1236] opacity-70'}`}>
                      <div className="text-2xl">{got ? '🏅' : w.icon}</div>
                      <div className="text-[9px] font-bold text-cream/70 mt-1 leading-tight">{w.bossName}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)}>
        <h3 className="font-pixel text-xs text-center mb-4">✎ EDIT PROFIL</h3>
        <input className="pfield w-full px-3 py-2.5 mb-3" maxLength={14} value={name} onChange={e => setName(e.target.value)} />
        <div className="grid grid-cols-3 gap-2 mb-4">
          {([4, 5, 6] as Grade[]).map(g => (
            <button key={g} className={`opt-btn py-2.5 font-pixel text-[10px] ${player.grade === g ? 'sel' : ''}`} onClick={() => updatePlayer(player.id, { grade: g })}>KELAS {g}</button>
          ))}
        </div>
        <PButton color="green" className="w-full py-3 text-[10px]" onClick={() => { if (name.trim()) { updatePlayer(player.id, { name: name.trim().slice(0, 14) }); setEditOpen(false); toast({ icon: '✔', title: 'Profil disimpan' }); } }}>SIMPAN NAMA</PButton>
      </Modal>

      <ConfirmModal
        open={!!buyTarget}
        danger={false}
        title={`Beli ${buyTarget?.name}?`}
        desc={`Harga ${buyTarget?.price} koin. Koinmu: ${player.coins}.`}
        yes="🪙 BELI SEKARANG"
        onYes={() => { if (buyId) buyAvatar(buyId); setBuyId(null); }}
        onNo={() => setBuyId(null)}
      />
      <ConfirmModal
        open={resetOpen}
        title={`Reset progres ${player.name}?`}
        desc="XP, koin, bintang, achievement, dan karakter kembali ke awal. Nama & kelas tetap."
        yes="YA, RESET"
        onYes={() => { resetPlayer(player.id); setResetOpen(false); audio.sfx('wrong'); toast({ icon: '↺', title: 'Progres direset', desc: 'Petualangan dimulai dari awal!' }); }}
        onNo={() => setResetOpen(false)}
      />
    </div>
  );
}