import { useEffect, useMemo, useState } from 'react';
import type { ChartData, Question, TableData } from '../game/types';
import { numEquals, parseNum, shuffle } from '../game/questions';
import { PButton } from './PixelUI';
import { audio } from '../game/audio';

const CHART_COLORS = ['#38b6ff', '#ffc93c', '#52c94b', '#f072d8', '#ff5a5a', '#9a6cf0', '#22c8e0', '#ff9f1c'];
const PAIR_COLORS = ['#1273c4', '#b07800', '#1e7a30', '#a02890'];

function ChartViz({ chart }: { chart: ChartData }) {
  const max = Math.max(...chart.values, 1);
  if (chart.kind === 'pie') {
    let acc = 0;
    const total = chart.values.reduce((a, b) => a + b, 0);
    const paths = chart.values.map((v, i) => {
      const a0 = (acc / total) * Math.PI * 2 - Math.PI / 2;
      acc += v;
      const a1 = (acc / total) * Math.PI * 2 - Math.PI / 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const x0 = 70 + 56 * Math.cos(a0), y0 = 70 + 56 * Math.sin(a0);
      const x1 = 70 + 56 * Math.cos(a1), y1 = 70 + 56 * Math.sin(a1);
      return <path key={i} d={`M70,70 L${x0},${y0} A56,56 0 ${large} 1 ${x1},${y1} Z`} fill={CHART_COLORS[i % 8]} stroke="#241b3a" strokeWidth="2" />;
    });
    return (
      <div className="flex items-center gap-3 flex-wrap justify-center bg-white/70 border-[3px] border-ink rounded-lg p-2">
        <svg viewBox="0 0 140 140" className="w-28 h-28 sm:w-32 sm:h-32">{paths}</svg>
        <div className="text-xs sm:text-sm font-extrabold space-y-1">
          {chart.title && <div className="text-ink/60 text-[10px] uppercase">{chart.title}</div>}
          {chart.labels.map((l, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span className="w-3 h-3 border-2 border-ink inline-block" style={{ background: CHART_COLORS[i % 8] }} />
              {l}: {chart.values[i]}%
            </div>
          ))}
        </div>
      </div>
    );
  }
  const W = 300, H = 130, pad = 26, bw = (W - pad * 2) / chart.values.length;
  return (
    <div className="bg-white/70 border-[3px] border-ink rounded-lg p-2">
      {chart.title && <div className="text-center text-[10px] font-pixel text-ink/60 mb-1">{chart.title}</div>}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-h-36">
        <line x1={pad} y1={H - 22} x2={W - 8} y2={H - 22} stroke="#241b3a" strokeWidth="2" />
        <line x1={pad} y1={8} x2={pad} y2={H - 22} stroke="#241b3a" strokeWidth="2" />
        {chart.kind === 'bar' && chart.values.map((v, i) => {
          const h = ((H - 40) * v) / max;
          return (
            <g key={i}>
              <rect x={pad + i * bw + bw * 0.18} y={H - 22 - h} width={bw * 0.64} height={h} fill={CHART_COLORS[i % 8]} stroke="#241b3a" strokeWidth="2" />
              <text x={pad + i * bw + bw / 2} y={H - 26 - h} textAnchor="middle" fontSize="10" fontWeight="900" fill="#241b3a">{v}</text>
              <text x={pad + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#241b3a">{chart.labels[i]}</text>
            </g>
          );
        })}
        {chart.kind === 'line' && (
          <>
            <polyline
              points={chart.values.map((v, i) => `${pad + (i * (W - pad * 2)) / (chart.values.length - 1)},${H - 22 - ((H - 40) * v) / max}`).join(' ')}
              fill="none" stroke="#1273c4" strokeWidth="3"
            />
            {chart.values.map((v, i) => (
              <g key={i}>
                <rect x={pad + (i * (W - pad * 2)) / (chart.values.length - 1) - 3} y={H - 25 - ((H - 40) * v) / max} width="7" height="7" fill={CHART_COLORS[i % 8]} stroke="#241b3a" strokeWidth="1.5" />
                <text x={pad + (i * (W - pad * 2)) / (chart.values.length - 1)} y={H - 32 - ((H - 40) * v) / max} textAnchor="middle" fontSize="9" fontWeight="900" fill="#241b3a">{v}</text>
                <text x={pad + (i * (W - pad * 2)) / (chart.values.length - 1)} y={H - 8} textAnchor="middle" fontSize="8" fontWeight="800" fill="#241b3a">{chart.labels[i]}</text>
              </g>
            ))}
          </>
        )}
      </svg>
    </div>
  );
}

function TableViz({ table }: { table: TableData }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-[3px] border-ink text-sm font-extrabold bg-white/80">
        <thead>
          <tr>{table.head.map((h, i) => <th key={i} className="border-2 border-ink bg-[#ffc93c] px-2 py-1 text-ink">{h}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i} className={i % 2 ? 'bg-[#fff3d6]' : 'bg-white'}>
              {r.map((c, j) => <td key={j} className="border-2 border-ink/50 px-2 py-1 text-center">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function QuestionCard({ q, attempt, locked, onSubmit, compact = false }: {
  q: Question; attempt: number; locked: boolean; onSubmit: (correct: boolean) => void; compact?: boolean;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [tf, setTf] = useState<boolean | null>(null);
  const [seq, setSeq] = useState<number[]>([]);
  const [leftSel, setLeftSel] = useState<number | null>(null);
  const [map, setMap] = useState<Record<number, number>>({});

  useEffect(() => {
    setSel(null); setText(''); setTf(null); setSeq([]); setLeftSel(null); setMap({});
  }, [q.id, attempt]);

  const orderDisplay = useMemo(() => {
    if (q.type !== 'order' || !q.orderItems) return [];
    let s = shuffle(q.orderItems.map((t, i) => ({ t, i })));
    if (s.every((x, i) => x.i === i)) s = [...s].reverse();
    return s;
  }, [q.id, attempt, q.type, q.orderItems]);

  const rightDisplay = useMemo(() => {
    if (q.type !== 'match' || !q.pairs) return [];
    let s = shuffle(q.pairs.map((p, i) => ({ t: p.r, i })));
    if (s.every((x, i) => x.i === i)) s = [...s].reverse();
    return s;
  }, [q.id, attempt, q.type, q.pairs]);

  const ready =
    q.type === 'mcq' ? sel !== null :
    q.type === 'input' ? text.trim().length > 0 :
    q.type === 'tf' ? tf !== null :
    q.type === 'order' ? seq.length === (q.orderItems?.length ?? 0) :
    Object.keys(map).length === (q.pairs?.length ?? 0);

  const submit = () => {
    if (!ready || locked) return;
    let ok = false;
    if (q.type === 'mcq') ok = sel === q.answerIndex;
    else if (q.type === 'input') { const n = parseNum(text); ok = n !== null && numEquals(n, q.answerNum ?? 0); }
    else if (q.type === 'tf') ok = tf === q.answerBool;
    else if (q.type === 'order') ok = seq.map(i => q.orderItems![i]).join('|') === q.orderItems!.join('|');
    else if (q.type === 'match') ok = q.pairs!.every((p, i) => q.pairs![map[i]]?.r === p.r);
    onSubmit(ok);
  };

  return (
    <div className="space-y-3">
      {q.imageUrl && (
        <img src={q.imageUrl} alt="Gambar soal" className="pix max-h-40 mx-auto rounded border-[3px] border-ink" onError={e => ((e.target as HTMLImageElement).style.display = 'none')} />
      )}
      <p data-testid="q-prompt" className={`font-extrabold text-ink leading-snug whitespace-pre-line ${compact ? 'text-xl sm:text-2xl text-center' : 'text-lg sm:text-2xl'}`}>{q.prompt}</p>
      {q.table && <TableViz table={q.table} />}
      {q.chart && <ChartViz chart={q.chart} />}

      {q.type === 'mcq' && (
        <div className={`grid gap-2.5 ${compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {q.choices!.map((c, i) => {
            const cls = locked
              ? i === q.answerIndex ? 'good' : i === sel ? 'bad' : ''
              : sel === i ? 'sel' : '';
            return (
              <button key={i} data-testid="mcq-opt" disabled={locked} className={`opt-btn px-3 py-2.5 flex items-center gap-2.5 ${cls}`} onClick={() => { setSel(i); audio.sfx('click'); }}>
                <span className="pchip w-9 h-9 shrink-0 justify-center text-[18px] text-white" style={{ background: sel === i && !locked ? '#e07f10' : ['#1e7fd6', '#e0901a', '#7b4fd0', '#1e7fd6'][i] }}>{'ABCD'[i]}</span>
                <span data-testid="opt-text" className="font-black text-ink text-base sm:text-xl">{c}</span>
              </button>
            );
          })}
        </div>
      )}

      {q.type === 'input' && (
        <div className="space-y-1.5">
          <input
            data-testid="q-input"
            className="pfield w-full px-4 py-3 text-xl text-center font-black"
            value={text}
            disabled={locked}
            placeholder="Ketik jawabanmu…"
            inputMode="decimal"
            onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && submit()}
            autoFocus
          />
          <p className="text-xs font-bold text-ink/50 text-center">Contoh: 7003 · 1,25 · 3/4 (tanpa titik ribuan juga boleh)</p>
        </div>
      )}

      {q.type === 'tf' && (
        <div className="grid grid-cols-2 gap-3">
          {[true, false].map(v => (
            <button
              key={String(v)}
              data-testid={`tf-${v}`}
              disabled={locked}
              className={`opt-btn px-3 py-4 text-center ${locked ? (v === q.answerBool ? 'good' : v === tf ? 'bad' : '') : tf === v ? 'sel' : ''}`}
              onClick={() => { setTf(v); audio.sfx('click'); }}
            >
              <span className="text-2xl">{v ? '✔' : '✘'}</span>
              <span className="block font-pixel text-[10px] mt-1 text-ink">{v ? 'BENAR' : 'SALAH'}</span>
            </button>
          ))}
        </div>
      )}

      {q.type === 'order' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2 justify-center min-h-[46px] bg-[#241b3a]/10 border-[3px] border-dashed border-ink/40 rounded-lg p-2">
            {seq.length === 0 && <span className="text-sm font-bold text-ink/40 self-center">Ketuk kartu di bawah sesuai urutan…</span>}
            {seq.map((orig, pos) => (
              <button key={pos} disabled={locked} className="pchip px-3 py-2 text-[11px] bg-[#ffc93c] text-ink" onClick={() => setSeq(seq.filter((_, i) => i !== pos))}>
                <span className="text-[8px] opacity-60">{pos + 1}.</span> {q.orderItems![orig]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 justify-center">
            {orderDisplay.filter(x => !seq.includes(x.i)).map(x => (
              <button key={x.i} disabled={locked} className="opt-btn px-4 py-2.5 font-black text-ink" onClick={() => { setSeq([...seq, x.i]); audio.sfx('click'); }}>
                {x.t}
              </button>
            ))}
          </div>
          {seq.length > 0 && !locked && (
            <button className="text-xs font-bold text-ink/50 underline mx-auto block" onClick={() => setSeq([])}>↺ Ulangi urutan</button>
          )}
        </div>
      )}

      {q.type === 'match' && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            {q.pairs!.map((p, i) => {
              const linked = map[i] !== undefined;
              const color = PAIR_COLORS[i % 4];
              return (
                <button
                  key={i}
                  disabled={locked}
                  className={`opt-btn w-full px-3 py-2.5 font-black text-ink flex items-center justify-between ${leftSel === i ? 'sel' : ''}`}
                  onClick={() => {
                    if (linked) { const m = { ...map }; delete m[i]; setMap(m); setLeftSel(i); }
                    else setLeftSel(i);
                    audio.sfx('click');
                  }}
                >
                  {p.l}
                  {linked && <span className="w-4 h-4 rounded-sm border-2 border-ink" style={{ background: color }} />}
                </button>
              );
            })}
          </div>
          <div className="space-y-2">
            {rightDisplay.map(x => {
              const owner = Object.keys(map).find(k => map[Number(k)] === x.i);
              const color = owner !== undefined ? PAIR_COLORS[Number(owner) % 4] : undefined;
              return (
                <button
                  key={x.i}
                  disabled={locked || leftSel === null}
                  className={`opt-btn w-full px-3 py-2.5 font-black text-ink flex items-center justify-between ${leftSel === null && owner === undefined ? 'opacity-80' : ''}`}
                  onClick={() => {
                    if (leftSel === null) return;
                    const m = { ...map };
                    for (const k of Object.keys(m)) if (m[Number(k)] === x.i) delete m[Number(k)];
                    m[leftSel] = x.i;
                    setMap(m);
                    const next = q.pairs!.findIndex((_, i) => m[i] === undefined);
                    setLeftSel(next >= 0 ? next : null);
                    audio.sfx('click');
                  }}
                >
                  {x.t}
                  {color && <span className="w-4 h-4 rounded-sm border-2 border-ink" style={{ background: color }} />}
                </button>
              );
            })}
          </div>
          <p className="col-span-2 text-xs font-bold text-ink/50 text-center">Pilih kartu kiri, lalu ketuk pasangannya di kanan.</p>
        </div>
      )}

      {!locked && (
        <PButton color="green" data-testid="q-submit" className="w-full py-3.5 text-[11px]" disabled={!ready} onClick={submit}>
          ⚔ JAWAB SEKARANG!
        </PButton>
      )}
    </div>
  );
}