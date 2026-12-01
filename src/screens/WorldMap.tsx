import { useEffect, useRef } from 'react';
import { useGame } from '../game/store';
import { WORLDS, levelKey, levelUnlocked, worldLevels, worldUnlocked } from '../game/data';
import { WORLD_PALS, bossSprite } from '../game/sprites';
import { audio } from '../game/audio';
import { PButton, Stars, ScreenHeader, ProgressBar, StatChip } from '../components/PixelUI';
import type { RibbonColor } from '../components/PixelUI';

const POS: [number, number][] = [[12, 33], [37, 28], [62, 32], [87, 34], [22, 76], [50, 79], [78, 76]];

export const WORLD_UI: Record<string, { c1: string; c2: string; b: string; rib: RibbonColor }> = {
  valley: { c1: '#d4f58a', c2: '#8fd14f', b: '#2e7a23', rib: 'green' },
  desert: { c1: '#ffeeb0', c2: '#f5c45a', b: '#9a6418', rib: 'gold' },
  forest: { c1: '#b8f0c0', c2: '#5cc46a', b: '#1f6a35', rib: 'green' },
  castle: { c1: '#dde4ff', c2: '#93a3e0', b: '#39457a', rib: 'blue' },
  mountain: { c1: '#eef8ff', c2: '#a6d4f2', b: '#3a6a9e', rib: 'blue' },
  dungeon: { c1: '#e2d2ff', c2: '#a07ae0', b: '#41247a', rib: 'purple' },
  kingdom: { c1: '#ffe8f4', c2: '#f5a8d0', b: '#8a2a60', rib: 'red' },
};

function BossMini({ kind, pal }: { kind: string; pal: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const img = bossSprite(kind, pal, 0);
    const cv = ref.current!;
    cv.width = img.width; cv.height = img.height;
    cv.getContext('2d')!.drawImage(img, 0, 0);
  }, [kind, pal]);
  return <canvas ref={ref} className="pix mx-auto h-10 w-auto" />;
}

export function WorldMap() {
  const { save, player, go, toast } = useGame();
  const open = (w: number) => {
    if (!player) { go('players'); return; }
    if (!worldUnlocked(save, player, w)) {
      audio.sfx('wrong');
      toast({ icon: '🔒', title: `${WORLDS[w - 1].name} terkunci!`, desc: `Kalahkan boss ${WORLDS[w - 2].name} terlebih dahulu.` });
      return;
    }
    audio.sfx('unlock');
    go('levels', { world: w });
  };
  const worldStars = (w: number) => Object.entries(player?.stars ?? {}).filter(([k]) => k.startsWith(w + '-')).reduce((a, [, v]) => a + v, 0);

  return (
    <div className="min-h-screen relative bg-[#57c7ff]">
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: 'url(img/map-bg.jpg)' }} />
      <div className="absolute inset-0 bg-gradient-to-b from-[#1b1035]/20 via-transparent to-[#1b1035]/40" />
      <div className="relative max-w-6xl mx-auto px-3 sm:px-5 pt-4 pb-10">
        <ScreenHeader title="PETA DUNIA MATEMATIKA" variant="wood" onBack={() => go('home')} right={player && <StatChip icon="⭐" value={Object.values(player.stars).reduce((a, b) => a + b, 0)} bg="#7b4fd0" className="!text-[15px]" />} />

        <div className="hidden md:block relative w-full aspect-[16/8.4]">
          {WORLDS.map((w, i) => {
            const unlocked = worldUnlocked(save, player, w.id);
            const st = worldStars(w.id);
            return (
              <button
                key={w.id}
                onClick={() => open(w.id)}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-48 transition hover:scale-110 hover:z-10 anim-popin"
                style={{ left: `${POS[i][0]}%`, top: `${POS[i][1]}%`, animationDelay: `${i * 0.08}s` }}
              >
                <div className="relative text-center">
                  {!unlocked && <span className="absolute -top-6 right-1 text-3xl drop-shadow-[0_3px_0_#241b3a]">🔒</span>}
                  {st >= 30 && <span className="absolute -top-6 right-1 text-3xl">🏆</span>}
                  <div className="font-pixel text-white text-[22px] leading-tight pixel-outline-sm">{w.id}. {w.name}</div>
                  <div className="font-pixel text-white text-[15px] pixel-outline-sm">({w.sub})</div>
                  <div className={`mt-1 inline-flex pchip px-2 py-0.5 text-[14px] ${unlocked ? 'bg-[#241b3a]/85 text-[#ffd76a]' : 'bg-[#241b3a]/60 text-white/70'}`}>⭐ {st}/30</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="md:hidden space-y-3">
          {WORLDS.map((w, i) => {
            const unlocked = worldUnlocked(save, player, w.id);
            const pal = WORLD_PALS[w.pal];
            const st = worldStars(w.id);
            return (
              <button key={w.id} onClick={() => open(w.id)} className={`w-full anim-slideup ${unlocked ? '' : 'grayscale-[.6]'}`} style={{ animationDelay: `${i * 0.06}s` }}>
                <div className="ppanel p-0 overflow-hidden text-left flex items-stretch">
                  <div className="w-20 flex items-center justify-center text-4xl border-r-4 border-ink" style={{ background: `linear-gradient(160deg, ${pal.skyTop}, ${pal.skyBot})` }}>
                    {unlocked ? w.icon : '🔒'}
                  </div>
                  <div className="flex-1 px-3 py-2.5">
                    <div className="font-pixel text-lg text-ink leading-tight">{w.id}. {w.name}</div>
                    <div className="text-xs font-extrabold text-ink/60 mb-1">{w.sub} · ⭐ {st}/30</div>
                    <ProgressBar pct={(st / 30) * 100} h={10} color="#ffc93c" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-center mt-6 font-pixel text-lg text-white pixel-outline-sm">Kalahkan boss level 10 untuk membuka dunia berikutnya! 🔓</p>
      </div>
    </div>
  );
}

export function LevelSelect() {
  const { save, player, params, go, toast } = useGame();
  const world = WORLDS.find(w => w.id === (params.world ?? 1)) ?? WORLDS[0];
  const pal = WORLD_PALS[world.pal];
  const ui = WORLD_UI[world.pal];
  const levels = worldLevels(save, world.id);
  const stars = levels.reduce((a, l) => a + (player?.stars[levelKey(world.id, l.index)] ?? 0), 0);

  const play = (idx: number) => {
    if (!player) { go('players'); return; }
    if (!levelUnlocked(save, player, world.id, idx)) {
      audio.sfx('wrong');
      toast({ icon: '🔒', title: 'Level terkunci!', desc: 'Selesaikan level sebelumnya dulu ya.' });
      return;
    }
    audio.sfx('click');
    go('game', { world: world.id, level: idx });
  };

  return (
    <div className="min-h-screen relative pb-28" style={{ background: `linear-gradient(180deg, ${pal.skyTop}, ${pal.skyBot})` }}>
      <div className="absolute bottom-0 inset-x-0 h-28" style={{ background: `repeating-linear-gradient(90deg, ${pal.ground} 0 24px, ${pal.dirt} 24px 26px)` }}>
        <div className="h-5" style={{ background: pal.groundTop, boxShadow: 'inset 0 3px 0 rgba(255,255,255,.35), 0 3px 0 rgba(0,0,0,.25)' }} />
      </div>
      <div className="relative max-w-5xl mx-auto px-3 sm:px-5 pt-4">
        <ScreenHeader title={`${world.name} – Dunia ${world.sub}`} variant={ui.rib} onBack={() => go('worldmap')} />

        <div className="rounded-xl border-4 p-3 sm:p-4" style={{ borderColor: '#241b3a', background: `linear-gradient(180deg, ${ui.b}cc, ${ui.b}ee)`, boxShadow: `0 6px 0 #241b3a, inset 0 3px 0 rgba(255,255,255,.25)` }}>
          <div className="flex items-center gap-3 flex-wrap mb-3 px-1">
            <span className="text-3xl">{world.icon}</span>
            <p className="flex-1 min-w-[180px] font-bold text-white/90 text-sm">{world.desc}</p>
            <div className="w-40">
              <div className="font-pixel text-[15px] text-[#ffd76a] mb-1">⭐ {stars}/{levels.length * 3}</div>
              <ProgressBar pct={(stars / (levels.length * 3)) * 100} color="#ffc93c" h={12} />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {levels.map((l, i) => {
              const unlocked = levelUnlocked(save, player, world.id, l.index);
              const st = player?.stars[levelKey(world.id, l.index)] ?? 0;
              return (
                <button key={l.index} onClick={() => play(l.index)} className="anim-popin transition hover:-translate-y-1" style={{ animationDelay: `${i * 0.05}s` }}>
                  <div
                    className="relative rounded-lg border-4 px-2 pt-2 pb-2.5 text-center h-full flex flex-col"
                    style={{
                      borderColor: '#241b3a',
                      background: l.isBoss ? 'linear-gradient(180deg,#ffd9a0,#ff9a3c)' : `linear-gradient(180deg, ${ui.c1}, ${ui.c2})`,
                      boxShadow: `inset 0 3px 0 rgba(255,255,255,.65), inset 0 -4px 0 rgba(0,0,0,.12), 0 5px 0 ${l.isBoss ? '#a0480f' : ui.b}`,
                    }}
                  >
                    {!unlocked && <div className="absolute inset-0 z-10 bg-[#241b3a]/50 rounded flex items-center justify-center"><span className="text-4xl drop-shadow">🔒</span></div>}
                    <div className="font-logo text-2xl text-ink">{l.index}</div>
                    <div className="font-pixel text-[15px] leading-tight text-ink mt-1 min-h-[36px] flex items-center justify-center">{l.isBoss ? <span>Boss<br /><span className="text-[13px]">{l.bossName}</span></span> : l.name}</div>
                    {l.isBoss && <BossMini kind={world.bossSprite} pal={world.pal} />}
                    <div className="mt-auto pt-1.5"><div className="rounded-md py-0.5 bg-black/15"><Stars n={st} size="text-xl" /></div></div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex justify-center gap-3 flex-wrap">
          <PButton color="blue" className="px-5 py-3 text-[15px]" onClick={() => go('worldmap')}>🗺️ PETA DUNIA</PButton>
          <PButton color="pink" className="px-5 py-3 text-[15px]" onClick={() => go('players')}>👥 GANTI PEMAIN</PButton>
        </div>
      </div>
    </div>
  );
}

export default WorldMap;