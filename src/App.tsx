import { useEffect, useRef, useState } from 'react';
import { GameProvider, useGame } from './game/store';
import { audio } from './game/audio';
import { CREDIT } from './game/data';
import { PButton, Modal, ConfirmModal } from './components/PixelUI';
import Home from './screens/Home';
import Players from './screens/Players';
import WorldMap, { LevelSelect } from './screens/WorldMap';
import GameScreen from './screens/GameScreen';
import Achievements from './screens/Achievements';
import Leaderboard from './screens/Leaderboard';
import Profile from './screens/Profile';
import Teacher from './screens/Teacher';
import Info from './screens/Info';

function Shell() {
  const { screen, params, save, setSettings, toasts, resetAll, go } = useGame();
  const [setOpen, setSetOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const unlocked = useRef(false);

  useEffect(() => {
    const unlock = () => {
      audio.unlock();
      if (!unlocked.current) {
        unlocked.current = true;
        audio.startMusic('adventure');
      }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (screen !== 'game') audio.startMusic('adventure');
  }, [screen]);

  const muted = save.settings.muted;

  return (
    <div className="min-h-screen font-sans">
      {screen === 'home' && <Home />}
      {screen === 'players' && <Players />}
      {screen === 'worldmap' && <WorldMap />}
      {screen === 'levels' && <LevelSelect />}
      {screen === 'game' && <GameScreen key={`${params.world}-${params.level}`} />}
      {screen === 'achievements' && <Achievements />}
      {screen === 'leaderboard' && <Leaderboard />}
      {screen === 'profile' && <Profile />}
      {screen === 'teacher' && <Teacher />}
      {screen === 'info' && <Info />}

      {/* global audio / settings cluster */}
      <div className="fixed top-2 right-2 z-[45] flex gap-1.5">
        <button
          className={`pbtn ${muted ? 'pbtn-red' : 'pbtn-slate'} w-10 h-10 text-base`}
          title={muted ? 'Nyalakan suara' : 'Matikan semua suara'}
          onClick={() => { audio.unlock(); setSettings({ muted: !muted }); }}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <button className="pbtn pbtn-purple w-10 h-10 text-base" title="Pengaturan" onClick={() => { audio.sfx('click'); setSetOpen(true); }}>⚙</button>
      </div>

      {/* toasts */}
      <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[70] space-y-2 w-[min(94vw,380px)] pointer-events-none">
        {toasts.map(t => (
          <div key={t.id} className={`anim-popin px-3.5 py-2.5 flex items-center gap-3 rounded-md border-[3px] border-[#241b3a] shadow-[0_5px_0_#241b3a,0_10px_24px_rgba(0,0,0,.4)] ${t.gold ? 'bg-gradient-to-r from-[#ffd76a] to-[#ffc93c]' : 'bg-[#372361]'}`} style={t.gold ? { boxShadow: '0 5px 0 #9c6a12, 0 0 26px rgba(255,201,60,.5)' } : undefined}>
            <span className="text-2xl">{t.icon}</span>
            <div className="min-w-0">
              <div className={`font-pixel text-[8px] leading-relaxed ${t.gold ? 'text-[#6b3400]' : 'text-[#ffd76a]'}`}>{t.title}</div>
              {t.desc && <div className={`text-xs font-bold truncate ${t.gold ? 'text-[#6b3400]/80' : 'text-cream/70'}`}>{t.desc}</div>}
            </div>
          </div>
        ))}
      </div>

      {/* settings modal */}
      <Modal open={setOpen} onClose={() => setSetOpen(false)}>
        <h3 className="font-pixel text-xs text-center mb-4">⚙ PENGATURAN</h3>
        <div className="space-y-4">
          <div>
            <div className="flex justify-between font-bold text-sm text-ink/70 mb-1"><span>🔊 Volume musik & efek</span><b>{Math.round(save.settings.volume * 100)}%</b></div>
            <input type="range" min={0} max={100} value={Math.round(save.settings.volume * 100)} className="w-full accent-[#ffc93c]" onChange={e => { audio.unlock(); setSettings({ volume: Number(e.target.value) / 100 }); }} />
          </div>
          <PButton color={muted ? 'red' : 'slate'} className="w-full py-3 text-[9px]" onClick={() => setSettings({ muted: !muted })}>
            {muted ? '🔇 SEMUA SUARA MATI — KETUK UNTUK MENYALAKAN' : '🔊 SUARA NYALA — KETUK UNTUK MEMATIKAN'}
          </PButton>
          <div className="border-t-[3px] border-ink/10 pt-3">
            <PButton color="red" className="w-full py-3 text-[9px]" onClick={() => { setSetOpen(false); setResetOpen(true); }}>🗑 RESET GAME (SEMUA DATA)</PButton>
            <p className="text-[11px] font-bold text-ink/40 mt-2 text-center">Progres tersimpan otomatis di perangkat ini 💾</p>
          </div>
          <p className="text-center font-pixel text-[7px] text-[#7b4fd0]">⭐ {CREDIT} ⭐</p>
        </div>
      </Modal>

      <ConfirmModal
        open={resetOpen}
        title="Reset seluruh permainan?"
        desc="Semua pemain, progres, koin, achievement, dan soal buatan guru akan dihapus. Tindakan ini tidak bisa dibatalkan."
        yes="YA, RESET SEMUA"
        onYes={() => { resetAll(); setResetOpen(false); go('home'); }}
        onNo={() => setResetOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <Shell />
    </GameProvider>
  );
}