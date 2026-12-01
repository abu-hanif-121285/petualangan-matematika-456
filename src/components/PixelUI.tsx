import { useEffect, useRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { robotSprite } from '../game/sprites';
import type { RobotFrame } from '../game/sprites';

export function PButton({ color = 'green', className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { color?: string }) {
  return (
    <button className={`pbtn pbtn-${color} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export type RibbonColor = 'wood' | 'green' | 'purple' | 'gold' | 'red' | 'blue';
export function TitleBanner({ children, className = '', variant = 'wood' }: { children: ReactNode; className?: string; variant?: RibbonColor }) {
  return (
    <div className={`ribbon-wrap rb-${variant} ${className}`}>
      <span className="ribbon-tail l" />
      <span className="ribbon-tail r" />
      <div className="ribbon text-base sm:text-xl md:text-2xl leading-tight text-center">{children}</div>
    </div>
  );
}

export function Modal({ open, children, onClose, wide = false }: { open: boolean; children: ReactNode; onClose?: () => void; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-[#0a0520]/75 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`relative anim-popin w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[92vh] overflow-y-auto ppanel p-4 sm:p-6`}>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({ open, title, desc, yes = 'Ya, Lanjutkan', no = 'Batal', danger = true, onYes, onNo }: {
  open: boolean; title: string; desc: string; yes?: string; no?: string; danger?: boolean; onYes: () => void; onNo: () => void;
}) {
  return (
    <Modal open={open} onClose={onNo}>
      <div className="text-center">
        <div className="text-4xl mb-2">{danger ? '⚠️' : '❓'}</div>
        <h3 className="font-pixel text-xs sm:text-sm text-ink mb-3 leading-relaxed">{title}</h3>
        <p className="font-bold text-ink/70 mb-5">{desc}</p>
        <div className="flex gap-3 justify-center flex-wrap">
          <PButton color={danger ? 'red' : 'green'} className="px-4 py-3 text-[9px]" onClick={onYes}>{yes}</PButton>
          <PButton color="slate" className="px-4 py-3 text-[9px]" onClick={onNo}>{no}</PButton>
        </div>
      </div>
    </Modal>
  );
}

export function Stars({ n, size = 'text-xl', animate = false }: { n: number; size?: string; animate?: boolean }) {
  return (
    <span className={`inline-flex gap-0.5 ${size}`} aria-label={`${n} bintang`}>
      {[0, 1, 2].map(i => (
        <span
          key={i}
          className={i < n ? 'text-[#ffc93c] drop-shadow-[0_2px_0_#9c6a12]' : 'text-[#3a3050]/40 drop-shadow-[0_2px_0_rgba(0,0,0,0.2)]'}
          style={animate && i < n ? { animation: `starpop .5s ${0.2 + i * 0.28}s cubic-bezier(.2,1.4,.4,1) both` } : undefined}
        >
          ★
        </span>
      ))}
    </span>
  );
}

export function ProgressBar({ pct, color = '#52c94b', h = 14, className = '', stripes = false }: { pct: number; color?: string; h?: number; className?: string; stripes?: boolean }) {
  return (
    <div className={`border-[3px] border-[#241b3a] rounded bg-[#1c1236] overflow-hidden ${className}`} style={{ height: h }}>
      <div
        className="h-full transition-[width] duration-500"
        style={{
          width: `${Math.max(0, Math.min(100, pct))}%`,
          background: stripes
            ? `repeating-linear-gradient(45deg, ${color} 0 8px, ${color}cc 8px 16px)`
            : `linear-gradient(180deg, ${color}, ${color}bb)`,
          boxShadow: 'inset 0 2px 0 rgba(255,255,255,.4)',
        }}
      />
    </div>
  );
}

export function Hearts({ hp, max }: { hp: number; max: number }) {
  const hearts = 5;
  return (
    <span className="inline-flex gap-0.5 text-lg leading-none" aria-label={`HP ${hp}/${max}`}>
      {Array.from({ length: hearts }, (_, i) => {
        const full = hp >= ((i + 0.6) * max) / hearts;
        const half = !full && hp > (i * max) / hearts;
        return (
          <span key={i} className={full ? 'text-[#ff4f6a] drop-shadow-[0_2px_0_#7a1020]' : half ? 'text-[#ff9a9a]' : 'text-[#3a3050]/50'}>
            {full ? '♥' : half ? '♥' : '♡'}
          </span>
        );
      })}
    </span>
  );
}

export function RobotAvatar({ id, size = 64, pose = 'idle', animate = true, className = '', hat }: {
  id: string; size?: number; pose?: 'idle' | 'victory' | 'walk'; animate?: boolean; className?: string; hat?: 'grad' | 'crown';
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    let raf = 0;
    let lastFrame: RobotFrame | '' = '';
    const t0 = performance.now();
    const render = (now: number) => {
      const t = (now - t0) / 1000;
      let frame: RobotFrame = 'idle0';
      if (pose === 'victory') frame = Math.floor(t * 5) % 2 ? 'victory0' : 'victory1';
      else if (pose === 'walk') frame = (['run0', 'run1', 'run2', 'run1'] as RobotFrame[])[Math.floor(t * 8) % 4];
      else frame = Math.floor(t * 1.6) % 4 === 3 ? 'idle1' : 'idle0';
      if (frame !== lastFrame) {
        lastFrame = frame;
        ctx.clearRect(0, 0, 24, 28);
        ctx.drawImage(robotSprite(id, frame), 0, 0);
      }
      if (animate) raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [id, pose, animate]);
  return (
    <span className={`relative inline-block align-bottom ${className}`} style={{ width: size, height: (size * 28) / 24 }}>
      <canvas ref={ref} width={24} height={28} className="pix block" style={{ width: size, height: (size * 28) / 24 }} />
      {hat && (
        <span className="absolute left-1/2 -translate-x-1/2 leading-none drop-shadow-[0_3px_0_rgba(0,0,0,.35)]" style={{ top: -size * 0.3, fontSize: size * 0.5 }}>
          {hat === 'grad' ? '🎓' : '👑'}
        </span>
      )}
    </span>
  );
}

export function StatChip({ icon, value, className = '', bg = '#241b3a' }: { icon: ReactNode; value: ReactNode; className?: string; bg?: string }) {
  return (
    <span className={`pchip px-2.5 py-1.5 text-[9px] sm:text-[10px] text-white ${className}`} style={{ background: bg }}>
      <span className="text-sm leading-none">{icon}</span>
      <span>{value}</span>
    </span>
  );
}

export function ScreenHeader({ title, onBack, right, variant = 'wood' }: { title: string; onBack: () => void; right?: ReactNode; variant?: RibbonColor }) {
  return (
    <div className="flex items-center gap-3 mb-6 flex-wrap pr-[84px]">
      <PButton color="orange" className="w-12 h-12 text-lg shrink-0" onClick={onBack} aria-label="Kembali">◀</PButton>
      <div className="flex-1 min-w-[200px] flex justify-center"><TitleBanner variant={variant}>{title}</TitleBanner></div>
      {right}
    </div>
  );
}