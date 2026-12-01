import { useState } from 'react';
import { useGame } from '../game/store';
import { AVATARS, rankFor, starsTotal } from '../game/data';
import type { Grade, Player } from '../game/types';
import { audio } from '../game/audio';
import { PButton, RobotAvatar, Modal, ConfirmModal, ScreenHeader } from '../components/PixelUI';

export default function Players() {
  const { save, player, addPlayer, updatePlayer, deletePlayer, setActive, go, toast } = useGame();
  const [createOpen, setCreateOpen] = useState(false);
  const [editP, setEditP] = useState<Player | null>(null);
  const [delP, setDelP] = useState<Player | null>(null);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<Grade>(4);
  const [avatar, setAvatar] = useState('robo');

  const openCreate = () => {
    if (save.players.length >= 5) { toast({ icon: '👥', title: 'Maksimal 5 pemain', desc: 'Hapus salah satu pemain untuk menambah baru.' }); return; }
    setName(''); setGrade(4); setAvatar('robo'); setCreateOpen(true);
  };

  const doCreate = () => {
    const p = addPlayer(name, avatar, grade);
    if (p) { audio.sfx('levelup'); toast({ icon: '🤖', title: `${p.name} siap bertualang!`, desc: `Kelas ${grade} · Semangat!` }); setCreateOpen(false); }
  };

  return (
    <div className="min-h-screen bg-skyday relative pb-10">
      <div className="absolute bottom-0 inset-x-0 h-24 bg-grassstrip border-t-8 border-[#2e933c]" />
      <div className="relative max-w-5xl mx-auto px-3 sm:px-5 pt-4">
        <ScreenHeader title="Mode Bermain (Hingga 5 Siswa)" variant="purple" onBack={() => go('home')} />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {save.players.map((p, idx) => {
            const active = player?.id === p.id;
            const av = AVATARS.find(a => a.id === p.avatar) ?? AVATARS[0];
            return (
              <div key={p.id} className={`relative anim-popin transition ${active ? '-translate-y-1.5' : ''}`}>
                <button className="absolute -top-2 -right-2 w-8 h-8 rounded-md border-[3px] border-ink bg-[#ff4f4f] text-white font-black z-10 shadow-[0_3px_0_#241b3a]" onClick={() => setDelP(p)} aria-label={`Hapus ${p.name}`}>✕</button>
                <button className="absolute -top-2 -left-2 w-8 h-8 rounded-md border-[3px] border-ink bg-[#38b6ff] text-white font-black z-10 shadow-[0_3px_0_#241b3a]" onClick={() => { setEditP(p); setName(p.name); setGrade(p.grade); }} aria-label={`Edit ${p.name}`}>✎</button>
                <button className="w-full rounded-xl border-4 border-ink p-2 pt-4 text-center" onClick={() => { setActive(p.id); audio.sfx('click'); }}
                  style={{ background: `linear-gradient(180deg, ${av.accent}66, ${av.accent}bb)`, boxShadow: active ? `0 0 0 4px #ffd76a, 0 7px 0 4px #9c6a12` : `inset 0 3px 0 rgba(255,255,255,.5), 0 6px 0 #241b3a` }}>
                  <div className="flex justify-center"><RobotAvatar id={p.avatar} size={78} pose={active ? 'victory' : 'idle'} /></div>
                  <div className="mt-2 bg-white rounded-lg border-[3px] border-ink py-1.5">
                    <div className="font-pixel text-[15px] leading-none" style={{ color: av.accent }}>Siswa {idx + 1}</div>
                    <div className="font-pixel text-xl text-ink truncate px-1">{p.name}</div>
                  </div>
                  <div className="text-[12px] font-extrabold text-ink/80 mt-1.5">Kelas {p.grade} · Lv.{rankFor(p.xp).level} · ⭐{starsTotal(p)}</div>
                  {active && <div className="mt-1 font-pixel text-[13px] text-white bg-[#2e9a35] rounded border-2 border-ink">✔ DIPILIH</div>}
                </button>
              </div>
            );
          })}
          {save.players.length < 5 && (
            <button onClick={openCreate} className="min-h-[190px] rounded-lg border-4 border-dashed border-[#241b3a]/50 bg-white/40 hover:bg-white/70 transition flex flex-col items-center justify-center gap-2 anim-popin">
              <span className="text-4xl">➕</span>
              <span className="font-pixel text-[9px] text-ink/70">TAMBAH PEMAIN</span>
              <span className="text-xs font-bold text-ink/50">{5 - save.players.length} slot tersisa</span>
            </button>
          )}
        </div>

        <div className="mt-7 flex flex-col sm:flex-row gap-4 justify-center items-center">
          <PButton color="blue" className="px-6 py-4 text-xl" onClick={openCreate}>＋ Tambah Pemain</PButton>
          <PButton color="green" className="px-8 py-3 text-xl flex-col !gap-0 leading-tight" disabled={!player} onClick={() => { audio.sfx('unlock'); go('worldmap'); }}>
            <span>▶ MULAI BERMAIN</span><span className="text-sm">({save.players.length} Pemain)</span>
          </PButton>
          {player && <p className="font-bold text-ink/70 text-sm bg-white/60 rounded px-3 py-1.5">Aktif: <b>{player.name}</b> — progres tersimpan otomatis 💾</p>}
        </div>
        <p className="text-center mt-3 text-ink/60 text-xs font-bold">Setiap siswa punya progres, koin, dan achievement sendiri. Ganti pemain kapan saja di sini.</p>
      </div>

      {/* CREATE */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)}>
        <h3 className="font-pixel text-xs text-center mb-4">🤖 PEMAIN BARU</h3>
        <label className="font-pixel text-[8px] text-ink/60 block mb-1">NAMA PEMAIN</label>
        <input className="pfield w-full px-3 py-2.5 mb-3" maxLength={14} value={name} placeholder="cth: Raka" onChange={e => setName(e.target.value)} autoFocus />
        <label className="font-pixel text-[8px] text-ink/60 block mb-1">KELAS</label>
        <div className="grid grid-cols-3 gap-2 mb-3">
          {([4, 5, 6] as Grade[]).map(g => (
            <button key={g} className={`opt-btn py-2.5 text-center font-pixel text-[10px] ${grade === g ? 'sel' : ''}`} onClick={() => setGrade(g)}>KELAS {g}</button>
          ))}
        </div>
        <label className="font-pixel text-[8px] text-ink/60 block mb-1">AVATAR ROBOT</label>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {AVATARS.map(a => {
            const locked = a.price > 0;
            return (
              <button key={a.id} className={`opt-btn p-2 flex flex-col items-center ${avatar === a.id ? 'sel' : ''} ${locked ? 'opacity-60' : ''}`} onClick={() => { if (!locked) setAvatar(a.id); else toast({ icon: '🔒', title: `${a.name} terkunci`, desc: `Beli dengan ${a.price} koin di Toko Karakter (Profil).` }); }}>
                <RobotAvatar id={a.id} size={40} animate={false} />
                <span className="font-pixel text-[7px] mt-1">{a.name}</span>
                <span className="text-[10px] font-bold text-ink/50">{locked ? `🔒 ${a.price}🪙` : 'GRATIS'}</span>
              </button>
            );
          })}
        </div>
        <PButton color="green" className="w-full py-3 text-[10px]" disabled={!name.trim()} onClick={doCreate}>✔ BUAT PEMAIN</PButton>
      </Modal>

      {/* EDIT */}
      <Modal open={!!editP} onClose={() => setEditP(null)}>
        <h3 className="font-pixel text-xs text-center mb-4">✎ EDIT PEMAIN</h3>
        <input className="pfield w-full px-3 py-2.5 mb-3" maxLength={14} value={name} onChange={e => setName(e.target.value)} />
        <div className="grid grid-cols-3 gap-2 mb-4">
          {([4, 5, 6] as Grade[]).map(g => (
            <button key={g} className={`opt-btn py-2.5 text-center font-pixel text-[10px] ${grade === g ? 'sel' : ''}`} onClick={() => setGrade(g)}>KELAS {g}</button>
          ))}
        </div>
        <p className="text-xs font-bold text-ink/50 mb-3 text-center">Mengganti kelas menyesuaikan tingkat kesulitan soal.</p>
        <PButton color="green" className="w-full py-3 text-[10px]" onClick={() => { if (editP && name.trim()) { updatePlayer(editP.id, { name: name.trim().slice(0, 14), grade }); setEditP(null); toast({ icon: '✔', title: 'Profil diperbarui' }); } }}>SIMPAN</PButton>
      </Modal>

      <ConfirmModal
        open={!!delP}
        title={`Hapus ${delP?.name}?`}
        desc="Semua progres, koin, dan achievement pemain ini akan hilang permanen."
        yes="YA, HAPUS"
        onYes={() => { if (delP) { deletePlayer(delP.id); toast({ icon: '🗑️', title: `${delP.name} dihapus` }); } setDelP(null); }}
        onNo={() => setDelP(null)}
      />
    </div>
  );
}