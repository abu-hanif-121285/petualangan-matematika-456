import type { Grade, MatchPair, Question } from './types';
import { uid } from './data';

/* ---------------- RNG & helpers ---------------- */
export type RNG = () => number;
export const rng = (): RNG => Math.random;
const ri = (R: RNG, a: number, b: number) => a + Math.floor(R() * (b - a + 1));
const pick = <T,>(R: RNG, arr: T[]): T => arr[Math.floor(R() * arr.length)];
export const shuffle = <T,>(arr: T[], R: RNG = Math.random): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const dpOf = (n: number) => { const s = String(Math.round(n * 1000) / 1000); const i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };
export const fmtN = (n: number) => {
  const dp = dpOf(n);
  if (dp === 0) return Math.round(n).toLocaleString('id-ID');
  return n.toFixed(dp).replace('.', ',');
};
const frac = (a: number, b: number) => `${a}/${b}`;
const simp = (a: number, b: number): [number, number] => { const g = gcd(a, b) || 1; return [a / g, b / g]; };


export function parseNum(raw: string): number | null {
  let s = raw.trim().replace(/\s+/g, '');
  if (!s) return null;
  if (/^-?\d+\/\d+$/.test(s)) { const [a, b] = s.split('/').map(Number); return b ? a / b : null; }
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export const numEquals = (a: number, b: number) => Math.abs(a - b) < 1e-6;

interface Core { prompt: string; ans: number; expl: string; unit?: string }
type Meta = { topic: string; grade: Grade; diff: 1 | 2 | 3 };

function numericQ(c: Core, m: Meta, R: RNG, forceType?: 'mcq' | 'input' | 'tf'): Question {
  const base = { id: 'gen-' + uid(), grade: m.grade, topic: m.topic, difficulty: m.diff, explanation: c.expl, source: 'generator' as const };
  const roll = R();
  const type = forceType ?? (roll < 0.2 ? 'input' : roll < 0.32 ? 'tf' : 'mcq');
  const prompt = c.unit ? `${c.prompt} (dalam ${c.unit})` : c.prompt;
  if (type === 'input') return { ...base, type: 'input', prompt, answerNum: c.ans };
  const dp = dpOf(c.ans);
  const step = dp > 0 ? Math.pow(10, -dp) : Math.max(1, Math.round(Math.abs(c.ans) * 0.06));
  if (type === 'tf') {
    const truth = R() < 0.5;
    const shown = truth ? c.ans : c.ans + step * ri(R, 1, 5) * (R() < 0.5 ? -1 : 1);
    return { ...base, type: 'tf', prompt: `${prompt}\n\nPernyataan: hasilnya adalah ${fmtN(shown)}${c.unit ? ' ' + c.unit : ''}.`, answerBool: truth, explanation: (truth ? 'Benar! ' : `Salah. Hasil yang tepat adalah ${fmtN(c.ans)}${c.unit ? ' ' + c.unit : ''}.\n`) + c.expl };
  }
  const set = new Set<number>([c.ans]);
  let guard = 0;
  while (set.size < 4 && guard++ < 60) {
    const off = step * ri(R, 1, dp > 0 ? 9 : 6) * (R() < 0.5 ? -1 : 1);
    const v = Math.round((c.ans + off) * 1000) / 1000;
    if (v >= 0 || c.ans < 0) set.add(v);
  }
  while (set.size < 4) set.add(c.ans + set.size * step);
  const choices = shuffle([...set], R).map(v => fmtN(v) + (c.unit ? ' ' + c.unit : ''));
  const answerIndex = choices.findIndex(s => s.startsWith(fmtN(c.ans)));
  return { ...base, type: 'mcq', prompt, choices, answerIndex };
}

function mcq(prompt: string, correct: string, wrong: string[], expl: string, m: Meta, R: RNG, extra?: Partial<Question>): Question {
  const uniq = [...new Set(wrong.filter(w => w !== correct))].slice(0, 3);
  const filler = ['Tidak dapat dihitung', 'Semua jawaban benar', '—'];
  for (const f of filler) { if (uniq.length >= 3) break; if (f !== correct && !uniq.includes(f)) uniq.push(f); }
  const choices = shuffle([correct, ...uniq], R);
  return { id: 'gen-' + uid(), type: 'mcq', grade: m.grade, topic: m.topic, difficulty: m.diff, prompt, choices, answerIndex: choices.indexOf(correct), explanation: expl, source: 'generator', ...extra };
}

/* ---------------- topic generators ---------------- */
export function genOne(topics: string[], grade: Grade, diff: 1 | 2 | 3, R: RNG = Math.random): Question {
  const topic = pick(R, topics);
  const m: Meta = { topic, grade, diff };
  const g = grade - 3; // 1..3
  const D = diff;

  const arithRange = () => (D === 1 ? 20 * g + 30 : D === 2 ? 300 * g + 200 : 4000 * g + 1000);

  switch (topic) {
    case 'add': case 'sub': {
      const N = arithRange();
      let a = ri(R, Math.floor(N / 4), N), b = ri(R, Math.floor(N / 5), N);
      if (topic === 'sub' && b > a) [a, b] = [b, a];
      const ans = topic === 'add' ? a + b : a - b;
      const op = topic === 'add' ? '+' : '−';
      return numericQ({ prompt: `Hasil dari ${fmtN(a)} ${op} ${fmtN(b)} adalah …`, ans, expl: `${fmtN(a)} ${op} ${fmtN(b)} = ${fmtN(ans)}.\nHitung per nilai tempat: satuan, puluhan, ratusan, lalu jumlahkan.` }, m, R);
    }
    case 'mul': {
      const a = D === 1 ? ri(R, 3, 9 + g * 3) : D === 2 ? ri(R, 12, 25 + g * 20) : ri(R, 12, 60 + g * 40);
      const b = D === 1 ? ri(R, 3, 9) : D === 2 ? ri(R, 3, 9) : ri(R, 11, 25);
      return numericQ({ prompt: `Hasil dari ${a} × ${b} adalah …`, ans: a * b, expl: `${a} × ${b} = ${fmtN(a * b)}.\nIngat: perkalian adalah penjumlahan berulang ${a} sebanyak ${b} kali.` }, m, R);
    }
    case 'div': {
      const b = ri(R, 3, 6 + g * 2 + D * 2);
      const q = D === 1 ? ri(R, 4, 12) : ri(R, 6, 15 + g * 10 + D * 8);
      return numericQ({ prompt: `Hasil dari ${fmtN(b * q)} ÷ ${b} adalah …`, ans: q, expl: `${fmtN(b * q)} ÷ ${b} = ${q}, karena ${b} × ${q} = ${fmtN(b * q)}.` }, m, R);
    }
    case 'mixed': {
      const a = ri(R, 12, 60 + g * 20), b = ri(R, 2, 9), c = ri(R, 2, 9);
      const kind = ri(R, 0, 2);
      if (kind === 0) return numericQ({ prompt: `Hasil dari ${a} + ${b} × ${c} adalah …`, ans: a + b * c, expl: `Kerjakan perkalian dulu: ${b} × ${c} = ${b * c}.\nLalu ${a} + ${b * c} = ${a + b * c}.` }, m, R);
      if (kind === 1) { const q = ri(R, 3, 12); return numericQ({ prompt: `Hasil dari ${b * q} ÷ ${b} × ${c} adalah …`, ans: q * c, expl: `Kerjakan dari kiri: ${b * q} ÷ ${b} = ${q}, lalu ${q} × ${c} = ${q * c}.` }, m, R); }
      return numericQ({ prompt: `Hasil dari (${a} − ${b}) × ${c} adalah …`, ans: (a - b) * c, expl: `Kurung dulu: ${a} − ${b} = ${a - b}.\nLalu (${a - b}) × ${c} = ${(a - b) * c}.` }, m, R);
    }
    case 'place': {
      const digits = D + 3 + (g > 1 ? 1 : 0);
      const n = ri(R, Math.pow(10, digits - 1), Math.pow(10, digits) - 1);
      const s = String(n); const pos = ri(R, 0, s.length - 2);
      const d = Number(s[pos]); const val = d * Math.pow(10, s.length - 1 - pos);
      const names = ['satuan', 'puluhan', 'ratusan', 'ribuan', 'puluh ribuan', 'ratus ribuan', 'jutaan'];
      const placeName = names[s.length - 1 - pos];
      if (R() < 0.25 && D >= 2) {
        const nums = shuffle(Array.from({ length: 4 }, () => ri(R, 10000, 99999)), R);
        const sorted = [...nums].sort((a, b) => a - b).map(fmtN);
        return { id: 'gen-' + uid(), type: 'order', grade, topic, difficulty: diff, source: 'generator', prompt: 'Urutkan bilangan dari yang TERKECIL ke terbesar!', orderItems: sorted, explanation: 'Bandingkan mulai dari nilai tempat terbesar (puluh ribuan), lalu ribuan, dan seterusnya.\nUrutan benar: ' + sorted.join(' < ') };
      }
      return mcq(`Nilai angka ${d} pada bilangan ${fmtN(n)} adalah …`, fmtN(val), [fmtN(d), fmtN(val * 10), fmtN(Math.max(1, val / 10))], `Angka ${d} menempati tempat ${placeName}, jadi nilainya ${d} × ${fmtN(Math.pow(10, s.length - 1 - pos))} = ${fmtN(val)}.`, m, R);
    }
    case 'round': {
      const n = ri(R, 120, 9800 + g * 20000);
      const to = pick(R, D === 1 ? [10, 100] : [100, 1000]);
      const ans = Math.round(n / to) * to;
      return numericQ({ prompt: `Pembulatan ${fmtN(n)} ke ${to === 10 ? 'puluhan' : to === 100 ? 'ratusan' : 'ribuan'} terdekat adalah …`, ans, expl: `Lihat angka di kanan tempat pembulatan. Jika ≥ 5 bulatkan ke atas, jika < 5 ke bawah.\n${fmtN(n)} ≈ ${fmtN(ans)}.` }, m, R);
    }
    case 'factors': {
      const n = pick(R, [12, 16, 18, 20, 24, 28, 30, 36]);
      if (R() < 0.5) {
        const facs: number[] = []; for (let i = 1; i <= n; i++) if (n % i === 0) facs.push(i);
        const notFac = [n - 1, n + 1, n + 2].find(x => n % x !== 0 && x > 1)!;
        return mcq(`Manakah yang merupakan faktor dari ${n}?`, String(pick(R, facs.slice(1, -1))), [String(notFac), String(notFac + 2), String(n * 2)], `Faktor ${n}: ${facs.join(', ')}.\nFaktor adalah bilangan yang membagi habis ${n}.`, m, R);
      }
      const k = ri(R, 3, 9); const start = ri(R, 2, 5) * k;
      const ans = start + k * 2;
      return mcq(`Kelipatan ${k} setelah ${start}, ${start + k} adalah …`, String(ans), [String(ans + 1), String(ans + k + 1), String(ans - 1)], `Kelipatan ${k}: ${start}, ${start + k}, ${ans}, … (selalu bertambah ${k}).`, m, R);
    }
    case 'fpbkpk': {
      const pairs: [number, number][] = [[6, 8], [8, 12], [9, 12], [10, 15], [12, 18], [12, 16], [15, 20], [18, 24]];
      const [a, b] = pick(R, pairs);
      const isKpk = R() < 0.5;
      const G = gcd(a, b); const L = (a * b) / G;
      const ans = isKpk ? L : G;
      return numericQ({ prompt: `${isKpk ? 'KPK' : 'FPB'} dari ${a} dan ${b} adalah …`, ans, expl: isKpk ? `Kelipatan ${a}: ${a}, ${2 * a}, ${3 * a}, …\nKelipatan ${b}: ${b}, ${2 * b}, ${3 * b}, …\nKelipatan persekutuan terkecil = ${L}.` : `Faktor ${a}: ${Array.from({ length: a }, (_, i) => i + 1).filter(i => a % i === 0).join(', ')}.\nFaktor ${b}: ${Array.from({ length: b }, (_, i) => i + 1).filter(i => b % i === 0).join(', ')}.\nFaktor persekutuan terbesar = ${G}.` }, m, R, 'mcq');
    }
    case 'fracBasic': {
      const b = ri(R, 3, 8 + g); const a = ri(R, 1, b - 1);
      return mcq(`Sebuah pizza dipotong menjadi ${b} bagian sama besar. Adik memakan ${a} bagian. Bagian yang dimakan adik adalah …`, frac(a, b), [frac(b, a), frac(a, b + 1), frac(a + 1 === b ? 1 : a + 1, b)], `Yang dimakan ${a} dari ${b} bagian → ${a}/${b}.\nPembilang = bagian yang diambil (${a}), penyebut = seluruh bagian (${b}).`, m, R);
    }
    case 'fracEquiv': {
      const [a, b] = pick(R, [[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [3, 5]]);
      const k = ri(R, 2, 5);
      return mcq(`Pecahan yang senilai dengan ${frac(a, b)} adalah …`, frac(a * k, b * k), [frac(a + k, b + k), frac(a * k, b), frac(a, b * k)], `Kalikan pembilang dan penyebut dengan bilangan yang sama:\n${a}/${b} = (${a}×${k})/(${b}×${k}) = ${frac(a * k, b * k)}.`, m, R);
    }
    case 'fracCompare': {
      if (R() < 0.45) {
        const bs = shuffle([2, 3, 4, 6, 8], R).slice(0, 4);
        const items = bs.map(b => frac(1, b)).sort((x, y) => Number(x.split('/')[1]) - 0 - (Number(y.split('/')[1]) - 0)).reverse();
        return { id: 'gen-' + uid(), type: 'order', grade, topic, difficulty: diff, source: 'generator', prompt: 'Urutkan pecahan dari yang TERKECIL ke terbesar!', orderItems: items, explanation: 'Untuk pecahan 1/n, semakin BESAR penyebutnya semakin KECIL nilainya.\n' + items.join(' < ') };
      }
      const b = ri(R, 4, 9); const a1 = ri(R, 1, b - 2); const a2 = a1 + ri(R, 1, b - 1 - a1);
      const bigger = R() < 0.5;
      return mcq(`Manakah tanda yang tepat? ${frac(a1, b)} … ${frac(a2, b)}`, bigger ? '<' : '>', bigger ? ['>', '=', '≤'] : ['<', '=', '≥'], `Penyebutnya sama (${b}), jadi bandingkan pembilangnya: ${a1} ${bigger ? '<' : '>'} ${a2}.`, m, R);
    }
    case 'fracMixed': {
      const b = ri(R, 2, 6); const w = ri(R, 1, 4); const r = ri(R, 1, b - 1);
      const improper = w * b + r;
      if (R() < 0.5) return mcq(`Bentuk pecahan campuran dari ${frac(improper, b)} adalah …`, `${w} ${r}/${b}`, [`${w} ${b}/${r}`, `${w + 1} ${r}/${b}`, `${w - 1 || 1} ${r}/${b}`], `${improper} ÷ ${b} = ${w} sisa ${r}.\nJadi ${improper}/${b} = ${w} ${r}/${b}.`, m, R);
      return mcq(`Bentuk pecahan biasa dari ${w} ${r}/${b} adalah …`, frac(improper, b), [frac(w + r, b), frac(w * r, b), frac(improper, w)], `${w} ${r}/${b} = (${w}×${b} + ${r})/${b} = ${improper}/${b}.`, m, R);
    }
    case 'fracAddSub': {
      const same = D === 1 || R() < 0.4;
      const den = same ? ri(R, 4, 9) : pick(R, [4, 6, 8, 10, 12]);
      const den2 = same ? den : den / 2;
      let f1 = { n: ri(R, 1, den - 1), d: den };
      let f2 = { n: ri(R, 1, den2 - 1), d: den2 };
      let add = R() < 0.5;
      if (!add && f1.n / f1.d < f2.n / f2.d) { const t = f1; f1 = f2; f2 = t; }
      if (!add && f1.n / f1.d === f2.n / f2.d) add = true;
      const n1 = f1.n * (den / f1.d), n2 = f2.n * (den / f2.d);
      const num = add ? n1 + n2 : n1 - n2;
      const [sn, sd] = simp(num, den);
      const ansStr = sd === 1 ? String(sn) : frac(sn, sd);
      const wrongs = [frac(sn + 1, sd), frac(sn, sd + 1), frac(Math.max(1, sn + 2), sd)].map(w => {
        const [p, q] = w.split('/').map(Number); const [sp, sq] = simp(p, q);
        return sq === 1 ? String(sp) : frac(sp, sq);
      });
      const expl = (same ? `Penyebut sudah sama (${den}), ${add ? 'jumlahkan' : 'kurangkan'} pembilangnya:\n${n1}/${den} ${add ? '+' : '−'} ${n2}/${den} = ${num}/${den}.` : `Samakan penyebut ke ${den}:\n${f1.n}/${f1.d} = ${n1}/${den} dan ${f2.n}/${f2.d} = ${n2}/${den}.\n${n1}/${den} ${add ? '+' : '−'} ${n2}/${den} = ${num}/${den}.`) + (ansStr !== frac(num, den) ? `\nSederhanakan: ${num}/${den} = ${ansStr}.` : '');
      return mcq(`Hasil dari ${frac(f1.n, f1.d)} ${add ? '+' : '−'} ${frac(f2.n, f2.d)} adalah …`, ansStr, wrongs, expl, m, R);
    }
    case 'fracMulDiv': {
      const a = ri(R, 1, 4), b = ri(R, 2, 6), c = ri(R, 1, 4), d = ri(R, 2, 6);
      const mul = D < 3 || R() < 0.6;
      const n = mul ? a * c : a * d; const den = mul ? b * d : b * c;
      const [sn, sd] = simp(n, den);
      return mcq(`Hasil dari ${frac(a, b)} ${mul ? '×' : '÷'} ${frac(c, d)} adalah …`, sd === 1 ? String(sn) : frac(sn, sd), [frac(a * c, b * d + 1), frac(n + 1, den), frac(mul ? a + c : a * d, mul ? b + d : b * c + 1)].map(x => { const [p, q] = simp(Number(x.split('/')[0]), Number(x.split('/')[1])); return q === 1 ? String(p) : frac(p, q); }), mul ? `Kalikan pembilang dengan pembilang, penyebut dengan penyebut:\n(${a}×${c})/(${b}×${d}) = ${n}/${den}${sn !== n ? ' = ' + frac(sn, sd) : ''}.` : `Membagi = mengalikan kebalikannya:\n${a}/${b} × ${d}/${c} = ${n}/${den}${sn !== n ? ' = ' + (sd === 1 ? sn : frac(sn, sd)) : ''}.`, m, R);
    }
    case 'fracStory': {
      const b = pick(R, [4, 5, 8, 10]); const a = ri(R, 1, b - 2); const c = ri(R, 1, b - a - 1);
      const total = b * ri(R, 2, 6) * 10;
      const ans = (total * (a + c)) / b;
      return numericQ({ prompt: `Ibu memiliki ${fmtN(total)} gram tepung. Sebanyak ${a}/${b} bagian dipakai membuat kue dan ${c}/${b} bagian untuk roti. Berapa gram tepung yang terpakai seluruhnya?`, ans, unit: 'gram', expl: `Bagian terpakai = ${a}/${b} + ${c}/${b} = ${a + c}/${b}.\n${a + c}/${b} × ${fmtN(total)} = ${fmtN(ans)} gram.` }, m, R, 'mcq');
    }
    case 'decimal': {
      const dp = D === 1 ? 1 : 2;
      const f = Math.pow(10, dp);
      const a = ri(R, 5, 90 * f) / f, b = ri(R, 5, 60 * f) / f;
      if (D >= 2 && R() < 0.3) {
        const k = pick(R, [10, 100]);
        return numericQ({ prompt: `Hasil dari ${fmtN(a)} × ${k} adalah …`, ans: Math.round(a * k * 100) / 100, expl: `Mengalikan ${k} menggeser koma ${k === 10 ? 1 : 2} langkah ke kanan:\n${fmtN(a)} × ${k} = ${fmtN(a * k)}.` }, m, R);
      }
      const add = R() < 0.5; const big = Math.max(a, b), small = Math.min(a, b);
      const ans = Math.round((add ? a + b : big - small) * f) / f;
      return numericQ({ prompt: `Hasil dari ${fmtN(add ? a : big)} ${add ? '+' : '−'} ${fmtN(add ? b : small)} adalah …`, ans, expl: `Sejajarkan tanda koma lalu hitung seperti bilangan biasa:\n${fmtN(add ? a : big)} ${add ? '+' : '−'} ${fmtN(add ? b : small)} = ${fmtN(ans)}.` }, m, R);
    }
    case 'percent': {
      const p = pick(R, [10, 20, 25, 50, 75]); const n = pick(R, [40, 60, 80, 100, 120, 200, 240, 300, 400]);
      return numericQ({ prompt: `${p}% dari ${fmtN(n)} adalah …`, ans: (p * n) / 100, expl: `${p}% = ${p}/100.\n${p}/100 × ${fmtN(n)} = ${fmtN((p * n) / 100)}.` }, m, R);
    }
    case 'convert': {
      const pool: [string, string][] = [['1/2', '0,5'], ['1/4', '0,25'], ['3/4', '0,75'], ['1/5', '0,2'], ['2/5', '0,4'], ['1/10', '0,1'], ['1/2', '50%'], ['1/4', '25%'], ['3/4', '75%'], ['1/5', '20%'], ['1/10', '10%']];
      if (R() < 0.35) {
        const ps = shuffle(pool, R).slice(0, 4);
        const pairs: MatchPair[] = ps.map(([l, r]) => ({ l, r }));
        return { id: 'gen-' + uid(), type: 'match', grade, topic, difficulty: diff, source: 'generator', prompt: 'Pasangkan pecahan dengan bentuk desimal / persen yang senilai!', pairs, explanation: 'Ubah pecahan menjadi per seratus: 1/2 = 50/100 = 0,5 = 50%, dan seterusnya.' };
      }
      const [f, dcm] = pick(R, pool);
      const isPct = dcm.includes('%');
      return mcq(`Bentuk ${isPct ? 'persen' : 'desimal'} dari ${f} adalah …`, dcm, shuffle(pool.filter(x => x[1] !== dcm), R).slice(0, 3).map(x => x[1]), `${f} = ${f.split('/')[0]} ÷ ${f.split('/')[1]} = ${dcm.includes('%') ? dcm : dcm}.\nKalikan 100% untuk bentuk persen.`, m, R);
    }
    case 'length': case 'mass': case 'volumeUnit': {
      const conv: Record<string, [string, string, number][]> = {
        length: [['km', 'm', 1000], ['m', 'cm', 100], ['cm', 'mm', 10]],
        mass: [['kg', 'gram', 1000], ['ton', 'kg', 1000], ['kwintal', 'kg', 100]],
        volumeUnit: [['liter', 'mL', 1000], ['m³', 'liter', 1000]],
      };
      const [u1, u2, k] = pick(R, conv[topic]);
      const v = ri(R, 2, 25) / (k === 100 ? 1 : pick(R, [1, 2]));
      return numericQ({ prompt: `${fmtN(v)} ${u1} = … ${u2}`, ans: Math.round(v * k * 100) / 100, unit: u2, expl: `1 ${u1} = ${fmtN(k)} ${u2}.\n${fmtN(v)} × ${fmtN(k)} = ${fmtN(v * k)} ${u2}.` }, m, R, 'mcq');
    }
    case 'time': {
      const h = ri(R, 1, 4), mnt = pick(R, [15, 20, 30, 45]);
      if (R() < 0.5) return numericQ({ prompt: `${h} jam ${mnt} menit = … menit`, ans: h * 60 + mnt, unit: 'menit', expl: `1 jam = 60 menit.\n${h} × 60 + ${mnt} = ${h * 60 + mnt} menit.` }, m, R, 'mcq');
      const start = ri(R, 7, 12); const dur = ri(R, 45, 150);
      const endMin = start * 60 + dur;
      return mcq(`Raka belajar mulai pukul ${String(start).padStart(2, '0')}.00 selama ${dur} menit. Ia selesai pukul …`, `${String(Math.floor(endMin / 60)).padStart(2, '0')}.${String(endMin % 60).padStart(2, '0')}`, [`${String(Math.floor(endMin / 60) + 1).padStart(2, '0')}.${String(endMin % 60).padStart(2, '0')}`, `${String(Math.floor(endMin / 60)).padStart(2, '0')}.${String((endMin + 15) % 60).padStart(2, '0')}`, `${String(Math.floor(endMin / 60) - 1).padStart(2, '0')}.${String(endMin % 60).padStart(2, '0')}`], `${dur} menit = ${Math.floor(dur / 60)} jam ${dur % 60} menit.\n${String(start).padStart(2, '0')}.00 + ${Math.floor(dur / 60)} jam ${dur % 60} menit = ${String(Math.floor(endMin / 60)).padStart(2, '0')}.${String(endMin % 60).padStart(2, '0')}.`, m, R);
    }
    case 'temp': {
      const rise = ri(R, 4, 18);
      if (R() < 0.5) {
        const t0 = -ri(R, 2, 9);
        return numericQ({ prompt: `Suhu freezer ${t0}°C. Suhu dinaikkan ${rise}°C. Suhu freezer sekarang adalah … °C`, ans: t0 + rise, expl: `${t0} + ${rise} = ${t0 + rise}°C.\nGunakan garis bilangan: mulai dari ${t0}, melangkah ${rise} ke kanan.` }, m, R, 'mcq');
      }
      const a = ri(R, 12, 28); const drop = ri(R, 3, 10);
      return numericQ({ prompt: `Suhu siang ${a}°C, malam hari turun ${drop}°C. Suhu malam adalah … °C`, ans: a - drop, expl: `${a} − ${drop} = ${a - drop}°C.` }, m, R, 'mcq');
    }
    case 'speed': {
      const v = pick(R, [30, 40, 50, 60, 70, 80]); const t = ri(R, 2, 5);
      if (R() < 0.5) return numericQ({ prompt: `Ayah mengendarai motor ${v} km/jam selama ${t} jam. Jarak yang ditempuh adalah … km`, ans: v * t, unit: 'km', expl: `Jarak = kecepatan × waktu = ${v} × ${t} = ${v * t} km.` }, m, R, 'mcq');
      return numericQ({ prompt: `Bus menempuh ${v * t} km dalam ${t} jam. Kecepatan rata-rata bus adalah … km/jam`, ans: v, unit: 'km/jam', expl: `Kecepatan = jarak ÷ waktu = ${v * t} ÷ ${t} = ${v} km/jam.` }, m, R, 'mcq');
    }
    case 'debit': {
      const d = pick(R, [5, 10, 12, 15, 20, 25]); const t = ri(R, 3, 8);
      return numericQ({ prompt: `Kran mengalirkan ${d * t} liter air dalam ${t} menit. Debit kran tersebut adalah … liter/menit`, ans: d, unit: 'liter/menit', expl: `Debit = volume ÷ waktu = ${d * t} ÷ ${t} = ${d} liter/menit.` }, m, R, 'mcq');
    }
    case 'scale': {
      const sc = pick(R, [100000, 200000, 500000]); const cm = ri(R, 2, 9);
      const km = (cm * sc) / 100000;
      return numericQ({ prompt: `Skala peta 1 : ${fmtN(sc)}. Jarak dua kota di peta ${cm} cm. Jarak sebenarnya adalah … km`, ans: km, unit: 'km', expl: `Jarak sebenarnya = ${cm} × ${fmtN(sc)} = ${fmtN(cm * sc)} cm.\n${fmtN(cm * sc)} cm = ${fmtN(km)} km (bagi 100.000).` }, m, R, 'mcq');
    }
    case 'angle': {
      const deg = pick(R, [30, 45, 60, 90, 120, 135, 150, 170]);
      const kind = deg < 90 ? 'lancip' : deg === 90 ? 'siku-siku' : 'tumpul';
      if (R() < 0.3) return { id: 'gen-' + uid(), type: 'tf', grade, topic, difficulty: diff, source: 'generator', prompt: `Sudut ${deg}° adalah sudut ${pick(R, ['lancip', 'siku-siku', 'tumpul'])}.`, answerBool: false, explanation: `Sudut ${deg}° sebenarnya sudut ${kind}.\nLancip < 90°, siku-siku = 90°, tumpul antara 90° dan 180°.`, };
      return mcq(`Sudut sebesar ${deg}° termasuk sudut …`, kind, ['lancip', 'siku-siku', 'tumpul', 'lurus'].filter(x => x !== kind), `Lancip: kurang dari 90°. Siku-siku: tepat 90°. Tumpul: 90°–180°.\n${deg}° → ${kind}.`, m, R);
    }
    case 'shape': {
      const qs: [string, string, string[]][] = [
        ['Bangun datar dengan 4 sisi sama panjang dan 4 sudut siku-siku adalah …', 'persegi', ['persegi panjang', 'belah ketupat', 'trapesium']],
        ['Bangun datar yang memiliki tepat 3 sisi adalah …', 'segitiga', ['persegi', 'lingkaran', 'jajargenjang']],
        ['Bangun datar dengan sepasang sisi sejajar yang tidak sama panjang adalah …', 'trapesium', ['persegi', 'segitiga', 'layang-layang']],
        ['Jumlah sisi bangun segi enam (heksagon) adalah …', '6', ['5', '7', '8']],
        ['Bangun datar yang tidak memiliki sudut adalah …', 'lingkaran', ['segitiga', 'persegi', 'trapesium']],
      ];
      const [p, c, w] = pick(R, qs);
      return mcq(p, c, w, 'Ingat ciri-ciri bangun datar: jumlah sisi, panjang sisi, dan besar sudutnya.', m, R);
    }
    case 'perimeter': {
      const p = ri(R, 5, 20 + D * 6), l = ri(R, 3, 15 + D * 4);
      if (R() < 0.4) return numericQ({ prompt: `Sebuah persegi memiliki sisi ${p} cm. Kelilingnya adalah … cm`, ans: 4 * p, unit: 'cm', expl: `Keliling persegi = 4 × sisi = 4 × ${p} = ${4 * p} cm.` }, m, R, 'mcq');
      return numericQ({ prompt: `Persegi panjang berukuran ${p} cm × ${l} cm. Kelilingnya adalah … cm`, ans: 2 * (p + l), unit: 'cm', expl: `Keliling = 2 × (panjang + lebar) = 2 × (${p} + ${l}) = 2 × ${p + l} = ${2 * (p + l)} cm.` }, m, R, 'mcq');
    }
    case 'areaRect': {
      const p = ri(R, 6, 15 + D * 8), l = ri(R, 4, 12 + D * 4);
      if (R() < 0.4) return numericQ({ prompt: `Luas persegi dengan sisi ${p} cm adalah … cm²`, ans: p * p, unit: 'cm²', expl: `Luas persegi = sisi × sisi = ${p} × ${p} = ${p * p} cm².` }, m, R, 'mcq');
      return numericQ({ prompt: `Lantai kelas berbentuk persegi panjang ${p} m × ${l} m. Luasnya adalah … m²`, ans: p * l, unit: 'm²', expl: `Luas persegi panjang = panjang × lebar = ${p} × ${l} = ${p * l} m².` }, m, R, 'mcq');
    }
    case 'areaTri': {
      const a = ri(R, 4, 20) * 2, t = ri(R, 3, 16);
      return numericQ({ prompt: `Segitiga memiliki alas ${a} cm dan tinggi ${t} cm. Luasnya adalah … cm²`, ans: (a * t) / 2, unit: 'cm²', expl: `Luas segitiga = ½ × alas × tinggi = ½ × ${a} × ${t} = ${(a * t) / 2} cm².` }, m, R, 'mcq');
    }
    case 'areaQuad': {
      if (R() < 0.5) { const a = ri(R, 5, 18), t = ri(R, 3, 12); return numericQ({ prompt: `Jajargenjang dengan alas ${a} cm dan tinggi ${t} cm. Luasnya adalah … cm²`, ans: a * t, unit: 'cm²', expl: `Luas jajargenjang = alas × tinggi = ${a} × ${t} = ${a * t} cm².` }, m, R, 'mcq'); }
      const a = ri(R, 6, 16), b = a + ri(R, 2, 8), t = ri(R, 2, 6) * 2;
      return numericQ({ prompt: `Trapesium dengan sisi sejajar ${a} cm dan ${b} cm serta tinggi ${t} cm. Luasnya adalah … cm²`, ans: ((a + b) * t) / 2, unit: 'cm²', expl: `Luas trapesium = ½ × (jumlah sisi sejajar) × tinggi\n= ½ × (${a} + ${b}) × ${t} = ½ × ${a + b} × ${t} = ${((a + b) * t) / 2} cm².` }, m, R, 'mcq');
    }
    case 'areaRhomb': {
      const d1 = ri(R, 3, 12) * 2, d2 = ri(R, 3, 10) * 2;
      const nm = R() < 0.5 ? 'Belah ketupat' : 'Layang-layang';
      return numericQ({ prompt: `${nm} memiliki diagonal ${d1} cm dan ${d2} cm. Luasnya adalah … cm²`, ans: (d1 * d2) / 2, unit: 'cm²', expl: `Luas = ½ × d₁ × d₂ = ½ × ${d1} × ${d2} = ${(d1 * d2) / 2} cm².` }, m, R, 'mcq');
    }
    case 'solid': {
      const qs: [string, string, string[]][] = [
        ['Bangun ruang dengan 6 sisi berbentuk persegi yang sama besar adalah …', 'kubus', ['balok', 'prisma', 'limas']],
        ['Jumlah rusuk pada kubus adalah …', '12', ['6', '8', '10']],
        ['Jumlah titik sudut balok adalah …', '8', ['6', '10', '12']],
        ['Bangun ruang yang memiliki alas lingkaran dan satu titik puncak adalah …', 'kerucut', ['tabung', 'bola', 'kubus']],
        ['Bangun ruang yang semua titiknya berjarak sama dari pusat adalah …', 'bola', ['kubus', 'kerucut', 'balok']],
      ];
      const [p, c, w] = pick(R, qs);
      return mcq(p, c, w, 'Bayangkan bentuknya: kubus & balok punya 6 sisi, 12 rusuk, 8 titik sudut.', m, R);
    }
    case 'volume': {
      if (R() < 0.5) { const s = ri(R, 3, 12); return numericQ({ prompt: `Volume kubus dengan rusuk ${s} cm adalah … cm³`, ans: s ** 3, unit: 'cm³', expl: `Volume kubus = rusuk × rusuk × rusuk = ${s} × ${s} × ${s} = ${fmtN(s ** 3)} cm³.` }, m, R, 'mcq'); }
      const p = ri(R, 4, 12), l = ri(R, 3, 8), t = ri(R, 2, 6);
      return numericQ({ prompt: `Balok berukuran ${p} cm × ${l} cm × ${t} cm. Volumenya adalah … cm³`, ans: p * l * t, unit: 'cm³', expl: `Volume balok = p × l × t = ${p} × ${l} × ${t} = ${fmtN(p * l * t)} cm³.` }, m, R, 'mcq');
    }
    case 'surface': {
      if (R() < 0.5) { const s = ri(R, 3, 10); return numericQ({ prompt: `Luas permukaan kubus dengan rusuk ${s} cm adalah … cm²`, ans: 6 * s * s, unit: 'cm²', expl: `Kubus punya 6 sisi persegi.\nLuas permukaan = 6 × s² = 6 × ${s * s} = ${6 * s * s} cm².` }, m, R, 'mcq'); }
      const p = ri(R, 3, 8), l = ri(R, 2, 6), t = ri(R, 2, 5);
      return numericQ({ prompt: `Balok ${p}×${l}×${t} cm. Luas permukaannya adalah … cm²`, ans: 2 * (p * l + p * t + l * t), unit: 'cm²', expl: `L = 2 × (pl + pt + lt) = 2 × (${p * l} + ${p * t} + ${l * t}) = ${2 * (p * l + p * t + l * t)} cm².` }, m, R, 'mcq');
    }
    case 'nets': {
      const qs: [string, string, string[]][] = [
        ['Jaring-jaring kubus tersusun dari … buah persegi.', '6', ['4', '5', '8']],
        ['Jaring-jaring tabung terdiri dari …', '2 lingkaran dan 1 persegi panjang', ['1 lingkaran dan 1 segitiga', '3 lingkaran', '4 persegi']],
        ['Jaring-jaring limas segi empat terdiri dari …', '1 persegi dan 4 segitiga', ['5 persegi', '2 persegi dan 3 segitiga', '6 segitiga']],
        ['Jaring-jaring kerucut terdiri dari …', '1 lingkaran dan 1 juring', ['2 lingkaran', '1 persegi dan 1 juring', '2 juring']],
      ];
      const [p, c, w] = pick(R, qs);
      return mcq(p, c, w, 'Bayangkan membuka bangun ruang hingga menjadi bentuk datar.', m, R);
    }
    case 'table': case 'bar': case 'line': {
      const labels = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].slice(0, 4 + (D > 1 ? 1 : 0));
      const values = labels.map(() => ri(R, 2, 9) * 5);
      const total = values.reduce((a, b) => a + b, 0);
      const maxI = values.indexOf(Math.max(...values));
      const chart = topic === 'table' ? undefined : { kind: (topic === 'bar' ? 'bar' : 'line') as 'bar' | 'line', labels, values, title: 'Buku Terjual di Koperasi' };
      const table = topic === 'table' ? { head: ['Hari', 'Buku Terjual'], rows: labels.map((l, i) => [l, String(values[i])]) } : undefined;
      if (R() < 0.5) return mcq(`Perhatikan data penjualan buku! Pada hari apa penjualan TERBANYAK?`, labels[maxI], labels.filter((_, i) => i !== maxI), `Bandingkan semua nilai: penjualan tertinggi ${values[maxI]} buku pada hari ${labels[maxI]}.`, m, R, { chart, table });
      return { ...numericQ({ prompt: 'Perhatikan data penjualan buku! Berapa TOTAL buku yang terjual selama seluruh hari?', ans: total, unit: 'buku', expl: `Jumlahkan semua: ${values.join(' + ')} = ${total} buku.` }, m, R, 'mcq'), chart, table };
    }
    case 'pie': {
      const parts = [40, 25, 20, 15]; const labels = ['Sepak bola', 'Bulu tangkis', 'Basket', 'Renang'];
      const total = pick(R, [100, 200, 400]);
      const i = ri(R, 0, 3);
      return mcq(`Diagram menunjukkan olahraga favorit ${total} siswa. Berapa siswa yang memilih ${labels[i]}?`, fmtN((parts[i] * total) / 100), [fmtN((parts[(i + 1) % 4] * total) / 100), fmtN((parts[(i + 2) % 4] * total) / 100), fmtN((parts[(i + 3) % 4] * total) / 100)], `${labels[i]} = ${parts[i]}% dari ${total}.\n${parts[i]}/100 × ${total} = ${fmtN((parts[i] * total) / 100)} siswa.`, m, R, { chart: { kind: 'pie', labels, values: parts, title: 'Olahraga Favorit (%)' } });
    }
    case 'mean': {
      const n = D === 1 ? 4 : 5;
      const mean = ri(R, 8, 30); const vals: number[] = [];
      let rem = mean * n;
      for (let i = 0; i < n - 1; i++) { const v = ri(R, Math.max(1, mean - 8), mean + 8); vals.push(v); rem -= v; }
      vals.push(rem);
      if (rem <= 0) return genOne(['mean'], grade, diff, R);
      return numericQ({ prompt: `Nilai ulangan Dita: ${vals.join(', ')}. Rata-ratanya adalah …`, ans: mean, expl: `Jumlah = ${vals.join(' + ')} = ${mean * n}.\nRata-rata = ${mean * n} ÷ ${n} = ${mean}.` }, m, R);
    }
    case 'median': {
      const vals = shuffle(Array.from({ length: 5 }, () => ri(R, 4, 40)), R);
      const sorted = [...vals].sort((a, b) => a - b);
      return numericQ({ prompt: `Data: ${vals.join(', ')}. Median (nilai tengah) data tersebut adalah …`, ans: sorted[2], expl: `Urutkan dulu: ${sorted.join(', ')}.\nNilai tengahnya (data ke-3) adalah ${sorted[2]}.` }, m, R, 'mcq');
    }
    case 'mode': {
      const mo = ri(R, 5, 9); const others = [mo + 1, mo + 2, mo + 3];
      const vals = shuffle([mo, mo, mo, ...others, pick(R, others)], R);
      return numericQ({ prompt: `Data nilai kuis: ${vals.join(', ')}. Modus data tersebut adalah …`, ans: mo, expl: `Modus = nilai yang paling sering muncul.\nNilai ${mo} muncul 3 kali, paling banyak.` }, m, R, 'mcq');
    }
    case 'probability': {
      const kind = ri(R, 0, 2);
      if (kind === 0) return mcq('Sebuah dadu dilempar sekali. Peluang muncul mata dadu lebih dari 4 adalah …', '2/6', ['1/6', '3/6', '4/6'], 'Mata dadu lebih dari 4: {5, 6} → 2 kejadian.\nTotal sisi dadu 6. Peluang = 2/6 (= 1/3).', m, R);
      if (kind === 1) { const r = ri(R, 2, 5), b = ri(R, 2, 5); return mcq(`Kantong berisi ${r} kelereng merah dan ${b} kelereng biru. Peluang terambil kelereng merah adalah …`, frac(r, r + b), [frac(b, r + b), frac(r, b), frac(r + b, r)], `Merah = ${r}, total = ${r} + ${b} = ${r + b}.\nPeluang = ${r}/${r + b}.`, m, R); }
      return { id: 'gen-' + uid(), type: 'tf', grade, topic, difficulty: diff, source: 'generator', prompt: 'Peluang muncul angka pada pelemparan satu koin adil adalah 1/2.', answerBool: true, explanation: 'Koin punya 2 sisi (angka & gambar), masing-masing berpeluang sama: 1/2.' };
    }
    case 'logic': {
      const kind = ri(R, 0, 2);
      if (kind === 0) { const a = ri(R, 2, 6), step = ri(R, 3, 7); const seq = [a, a + step, a + 2 * step, a + 3 * step]; return numericQ({ prompt: `Perhatikan pola: ${seq.join(', ')}, … Bilangan berikutnya adalah …`, ans: a + 4 * step, expl: `Polanya bertambah ${step} setiap langkah.\n${seq[3]} + ${step} = ${a + 4 * step}.` }, m, R, 'mcq'); }
      if (kind === 1) { const a = ri(R, 1, 4); const seq = [a, a * 2, a * 4, a * 8]; return numericQ({ prompt: `Perhatikan pola: ${seq.join(', ')}, … Bilangan berikutnya adalah …`, ans: a * 16, expl: `Polanya dikali 2 setiap langkah.\n${a * 8} × 2 = ${a * 16}.` }, m, R, 'mcq'); }
      const chick = ri(R, 3, 8); const goat = ri(R, 2, 5);
      return mcq(`Di kandang ada ${chick} ayam dan ${goat} kambing. Jumlah semua kaki hewan adalah …`, String(chick * 2 + goat * 4), [String(chick * 4 + goat * 2), String((chick + goat) * 2), String((chick + goat) * 4)], `Ayam berkaki 2: ${chick} × 2 = ${chick * 2}.\nKambing berkaki 4: ${goat} × 4 = ${goat * 4}.\nTotal = ${chick * 2 + goat * 4} kaki.`, m, R);
    }
    case 'ratio': {
      const k = ri(R, 2, 6); const a = ri(R, 2, 5), b = ri(R, 2, 5) + (a === 2 ? 1 : 0);
      if (R() < 0.5) { const [sa, sb] = simp(a * k, b * k); return mcq(`Bentuk paling sederhana dari perbandingan ${a * k} : ${b * k} adalah …`, `${sa} : ${sb}`, [`${a * k} : ${b * k}`, `${sa + 1} : ${sb}`, `${sb} : ${sa}`], `Bagi keduanya dengan FPB ${gcd(a * k, b * k)}:\n${a * k} : ${b * k} = ${sa} : ${sb}.`, m, R); }
      const total = (a + b) * ri(R, 4, 10);
      return numericQ({ prompt: `Perbandingan kelereng Andi : Budi = ${a} : ${b}. Jumlah kelereng mereka ${total} butir. Kelereng Andi adalah … butir`, ans: (total * a) / (a + b), expl: `Total bagian = ${a} + ${b} = ${a + b}.\nAndi = ${a}/${a + b} × ${total} = ${(total * a) / (a + b)} butir.` }, m, R, 'mcq');
    }
    case 'social': {
      const price = pick(R, [2000, 2500, 3000, 4000, 5000]); const n = ri(R, 3, 12);
      const pay = Math.ceil((price * n) / 10000) * 10000 + 10000;
      return numericQ({ prompt: `Sinta membeli ${n} buku seharga Rp${fmtN(price)} per buku. Ia membayar Rp${fmtN(pay)}. Uang kembaliannya adalah … (rupiah)`, ans: pay - price * n, expl: `Total belanja = ${n} × ${fmtN(price)} = Rp${fmtN(price * n)}.\nKembalian = ${fmtN(pay)} − ${fmtN(price * n)} = Rp${fmtN(pay - price * n)}.` }, m, R, 'mcq');
    }
    case 'profit': {
      const buy = pick(R, [40, 50, 60, 80, 100]) * 1000;
      const pct = pick(R, [10, 20, 25, 50]); const loss = R() < 0.35;
      const delta = (buy * pct) / 100;
      if (R() < 0.5) return numericQ({ prompt: `Pedagang membeli tas Rp${fmtN(buy)} lalu menjualnya ${loss ? 'rugi' : 'untung'} ${pct}%. Harga ${loss ? 'jual' : 'jual'} tas adalah … (rupiah)`, ans: loss ? buy - delta : buy + delta, expl: `${pct}% × ${fmtN(buy)} = ${fmtN(delta)}.\nHarga jual = ${fmtN(buy)} ${loss ? '−' : '+'} ${fmtN(delta)} = Rp${fmtN(loss ? buy - delta : buy + delta)}.` }, m, R, 'mcq');
      return mcq(`Beli Rp${fmtN(buy)}, dijual Rp${fmtN(buy + delta)}. Pedagang mengalami …`, `untung ${pct}%`, [`rugi ${pct}%`, `untung ${pct + 10}%`, `rugi ${pct + 5}%`], `Untung = ${fmtN(buy + delta)} − ${fmtN(buy)} = ${fmtN(delta)}.\nPersentase = ${fmtN(delta)}/${fmtN(buy)} × 100% = ${pct}%.`, m, R);
    }
    case 'percentDaily': {
      const price = pick(R, [50, 80, 100, 120, 150, 200]) * 1000; const disc = pick(R, [10, 20, 25, 30, 50]);
      return numericQ({ prompt: `Sepatu seharga Rp${fmtN(price)} mendapat diskon ${disc}%. Harga setelah diskon adalah … (rupiah)`, ans: price - (price * disc) / 100, expl: `Diskon = ${disc}% × ${fmtN(price)} = ${fmtN((price * disc) / 100)}.\nHarga bayar = ${fmtN(price)} − ${fmtN((price * disc) / 100)} = Rp${fmtN(price - (price * disc) / 100)}.` }, m, R, 'mcq');
    }
    case 'story': {
      const boxes = ri(R, 3, 8), per = ri(R, 6, 12), give = ri(R, 5, 15);
      return numericQ({ prompt: `Pak Guru punya ${boxes} kotak pensil, tiap kotak berisi ${per} pensil. Sebanyak ${give} pensil dibagikan kepada siswa. Sisa pensil Pak Guru adalah … batang`, ans: boxes * per - give, expl: `Total pensil = ${boxes} × ${per} = ${boxes * per}.\nSisa = ${boxes * per} − ${give} = ${boxes * per - give} batang.` }, m, R, 'mcq');
    }
    case 'hots': {
      const kind = ri(R, 0, 2);
      if (kind === 0) { const s = ri(R, 6, 15); return numericQ({ prompt: `Keliling sebuah persegi ${4 * s} cm. Berapa LUAS persegi itu? (cm²)`, ans: s * s, unit: 'cm²', expl: `Sisi = keliling ÷ 4 = ${4 * s} ÷ 4 = ${s} cm.\nLuas = sisi × sisi = ${s} × ${s} = ${s * s} cm².` }, m, R, 'mcq'); }
      if (kind === 1) { const rows = ri(R, 4, 9); return numericQ({ prompt: `Kursi bioskop tersusun ${rows} baris. Baris pertama ${5} kursi, tiap baris berikutnya bertambah 2 kursi. Berapa kursi pada baris terakhir?`, ans: 5 + (rows - 1) * 2, expl: `Pola: +2 tiap baris.\nBaris ke-${rows} = 5 + (${rows}−1) × 2 = ${5 + (rows - 1) * 2} kursi.` }, m, R, 'mcq'); }
      const half = ri(R, 4, 10); const total0 = half * 4;
      return numericQ({ prompt: `Setengah uang Ali dibelikan buku, seperempatnya ditabung, sisanya Rp${fmtN(half * 1000)} untuk jajan. Berapa uang Ali mula-mula? (rupiah)`, ans: total0 * 1000, expl: `Sisa = 1 − 1/2 − 1/4 = 1/4 bagian = Rp${fmtN(half * 1000)}.\nTotal = 4 × ${fmtN(half * 1000)} = Rp${fmtN(total0 * 1000)}.` }, m, R, 'mcq');
    }
    default:
      return genOne(['add'], grade, 1, R);
  }
}

/* ---------------- quiz builder ---------------- */
export function buildQuiz(opts: { topics: string[]; count: number; grade: Grade; diff: 1 | 2 | 3; bank: Question[]; avoid?: Set<string> }): Question[] {
  const { topics, count, grade, diff, bank } = opts;
  const used = opts.avoid ?? new Set<string>();
  const out: Question[] = [];
  const pool = shuffle(bank.filter(q => topics.includes(q.topic) && q.grade <= grade && !used.has(q.prompt)), Math.random)
    .sort((a, b) => Math.abs(a.grade - grade) - Math.abs(b.grade - grade));
  const fromBank = Math.min(pool.length, Math.max(1, Math.floor(count * 0.4)));
  for (let i = 0; i < fromBank; i++) { out.push(pool[i]); used.add(pool[i].prompt); }
  let guard = 0;
  while (out.length < count && guard++ < count * 12) {
    const q = genOne(topics, grade, diff);
    if (used.has(q.prompt)) continue;
    used.add(q.prompt);
    out.push(q);
  }
  while (out.length < count) out.push(genOne(topics, grade, diff));
  return shuffle(out, Math.random);
}

export function questionAnswerText(q: Question): string {
  switch (q.type) {
    case 'mcq': return q.choices?.[q.answerIndex ?? 0] ?? '-';
    case 'input': return fmtN(q.answerNum ?? 0);
    case 'tf': return q.answerBool ? 'BENAR' : 'SALAH';
    case 'order': return (q.orderItems ?? []).join(' → ');
    case 'match': return (q.pairs ?? []).map(p => `${p.l} ↔ ${p.r}`).join(', ');
  }
}

/* ---------------- seed bank (curated, all types) ---------------- */
const S = (q: Omit<Question, 'id' | 'source'> & { id: string }): Question => ({ ...q, source: 'bawaan' });
export const SEED_BANK: Question[] = [
  S({ id: 'seed-1', type: 'mcq', grade: 4, topic: 'add', difficulty: 2, prompt: 'Hasil dari 4.325 + 2.678 adalah …', choices: ['6.903', '6.983', '7.003', '7.013'], answerIndex: 2, explanation: 'Susun ke bawah:\n  4.325\n+ 2.678\n= 7.003\n5+8=13 (tulis 3 simpan 1), 2+7+1=10 (tulis 0 simpan 1), 3+6+1=10 (tulis 0 simpan 1), 4+2+1=7.' }),
  S({ id: 'seed-2', type: 'input', grade: 4, topic: 'mixed', difficulty: 2, prompt: 'Hitunglah: 72 ÷ 8 × 6 = …', answerNum: 54, explanation: 'Kerjakan dari kiri ke kanan:\n72 ÷ 8 = 9, lalu 9 × 6 = 54.' }),
  S({ id: 'seed-3', type: 'mcq', grade: 4, topic: 'place', difficulty: 1, prompt: 'Nilai angka 8 pada bilangan 386.245 adalah …', choices: ['800', '8.000', '80.000', '800.000'], answerIndex: 2, explanation: '386.245 → angka 8 menempati tempat puluh ribuan.\nNilainya 8 × 10.000 = 80.000.' }),
  S({ id: 'seed-4', type: 'tf', grade: 4, topic: 'factors', difficulty: 1, prompt: 'Semua bilangan genap habis dibagi 2.', answerBool: true, explanation: 'Benar! Bilangan genap adalah bilangan kelipatan 2, jadi selalu habis dibagi 2.' }),
  S({ id: 'seed-5', type: 'mcq', grade: 5, topic: 'fpbkpk', difficulty: 2, prompt: 'KPK dari 12 dan 18 adalah …', choices: ['24', '36', '54', '72'], answerIndex: 1, explanation: 'Kelipatan 12: 12, 24, 36, 48…\nKelipatan 18: 18, 36, 54…\nKelipatan persekutuan terkecil = 36.' }),
  S({ id: 'seed-6', type: 'mcq', grade: 5, topic: 'fpbkpk', difficulty: 2, prompt: 'FPB dari 24 dan 36 adalah …', choices: ['6', '8', '12', '18'], answerIndex: 2, explanation: 'Faktor 24: 1,2,3,4,6,8,12,24.\nFaktor 36: 1,2,3,4,6,9,12,18,36.\nFaktor persekutuan terbesar = 12.' }),
  S({ id: 'seed-7', type: 'order', grade: 4, topic: 'fracCompare', difficulty: 1, prompt: 'Urutkan pecahan dari yang TERKECIL ke terbesar!', orderItems: ['1/8', '1/4', '1/3', '1/2'], explanation: 'Semakin besar penyebut, semakin kecil nilai pecahan 1/n.\n1/8 < 1/4 < 1/3 < 1/2.' }),
  S({ id: 'seed-8', type: 'match', grade: 5, topic: 'convert', difficulty: 2, prompt: 'Pasangkan pecahan dengan bentuk senilai!', pairs: [{ l: '1/2', r: '0,5' }, { l: '1/4', r: '25%' }, { l: '3/4', r: '0,75' }, { l: '1/5', r: '20%' }], explanation: '1/2 = 0,5 = 50% · 1/4 = 0,25 = 25% · 3/4 = 0,75 = 75% · 1/5 = 0,2 = 20%.' }),
  S({ id: 'seed-9', type: 'mcq', grade: 4, topic: 'fracEquiv', difficulty: 1, prompt: 'Pecahan yang senilai dengan 2/3 adalah …', choices: ['4/5', '8/12', '6/8', '3/4'], answerIndex: 1, explanation: '2/3 = (2×4)/(3×4) = 8/12.\nPembilang dan penyebut dikalikan bilangan yang sama.' }),
  S({ id: 'seed-10', type: 'input', grade: 5, topic: 'fracAddSub', difficulty: 1, prompt: 'Hitung: 1/4 + 2/4 = … (tulis sebagai pecahan, mis. 3/4)', answerNum: 0.75, explanation: 'Penyebut sama, jumlahkan pembilangnya:\n1/4 + 2/4 = 3/4.' }),
  S({ id: 'seed-11', type: 'mcq', grade: 5, topic: 'percent', difficulty: 1, prompt: '25% dari 200 adalah …', choices: ['25', '40', '50', '75'], answerIndex: 2, explanation: '25% = 25/100 = 1/4.\n1/4 × 200 = 50.' }),
  S({ id: 'seed-12', type: 'mcq', grade: 5, topic: 'decimal', difficulty: 1, prompt: 'Hasil dari 0,75 + 0,5 adalah …', choices: ['0,80', '1,25', '1,05', '0,125'], answerIndex: 1, explanation: 'Sejajarkan koma: 0,75 + 0,50 = 1,25.' }),
  S({ id: 'seed-13', type: 'mcq', grade: 5, topic: 'speed', difficulty: 2, prompt: 'Sebuah mobil menempuh 60 km dalam 2 jam. Kecepatan rata-ratanya adalah …', choices: ['20 km/jam', '30 km/jam', '40 km/jam', '120 km/jam'], answerIndex: 1, explanation: 'Kecepatan = jarak ÷ waktu = 60 ÷ 2 = 30 km/jam.' }),
  S({ id: 'seed-14', type: 'mcq', grade: 6, topic: 'debit', difficulty: 2, prompt: 'Sebuah kran mengalirkan 120 liter air dalam 4 menit. Debitnya adalah …', choices: ['20 liter/menit', '30 liter/menit', '40 liter/menit', '480 liter/menit'], answerIndex: 1, explanation: 'Debit = volume ÷ waktu = 120 ÷ 4 = 30 liter/menit.' }),
  S({ id: 'seed-15', type: 'mcq', grade: 6, topic: 'scale', difficulty: 2, prompt: 'Skala peta 1 : 100.000. Jarak dua kota di peta 5 cm. Jarak sebenarnya adalah …', choices: ['500 m', '5 km', '50 km', '500 km'], answerIndex: 1, explanation: '5 × 100.000 = 500.000 cm = 5 km.' }),
  S({ id: 'seed-16', type: 'mcq', grade: 5, topic: 'areaTri', difficulty: 2, prompt: 'Segitiga dengan alas 12 cm dan tinggi 8 cm. Luasnya adalah …', choices: ['96 cm²', '48 cm²', '40 cm²', '20 cm²'], answerIndex: 1, explanation: 'Luas = ½ × alas × tinggi = ½ × 12 × 8 = 48 cm².' }),
  S({ id: 'seed-17', type: 'input', grade: 5, topic: 'volume', difficulty: 2, prompt: 'Volume kubus dengan rusuk 6 cm adalah … cm³', answerNum: 216, explanation: 'V = s × s × s = 6 × 6 × 6 = 216 cm³.' }),
  S({ id: 'seed-18', type: 'mcq', grade: 6, topic: 'surface', difficulty: 3, prompt: 'Luas permukaan kubus dengan rusuk 5 cm adalah …', choices: ['125 cm²', '150 cm²', '100 cm²', '30 cm²'], answerIndex: 1, explanation: 'Kubus punya 6 sisi persegi.\nL = 6 × s² = 6 × 25 = 150 cm².' }),
  S({ id: 'seed-19', type: 'tf', grade: 4, topic: 'angle', difficulty: 1, prompt: 'Sudut 120° termasuk sudut tumpul.', answerBool: true, explanation: 'Benar. Sudut tumpul besarnya antara 90° dan 180°, dan 120° berada di antaranya.' }),
  S({ id: 'seed-20', type: 'mcq', grade: 4, topic: 'shape', difficulty: 1, prompt: 'Bangun datar dengan 4 sisi sama panjang dan 4 sudut siku-siku adalah …', choices: ['persegi panjang', 'belah ketupat', 'persegi', 'trapesium'], answerIndex: 2, explanation: 'Persegi: keempat sisinya sama panjang DAN keempat sudutnya siku-siku (90°).' }),
  S({ id: 'seed-21', type: 'mcq', grade: 5, topic: 'mean', difficulty: 2, prompt: 'Tabel menunjukkan banyak pengunjung perpustakaan. Berapa rata-rata pengunjung per hari?', choices: ['25', '30', '35', '40'], answerIndex: 1, table: { head: ['Hari', 'Pengunjung'], rows: [['Senin', '20'], ['Selasa', '35'], ['Rabu', '25'], ['Kamis', '40'], ['Jumat', '30']] }, explanation: 'Jumlah = 20+35+25+40+30 = 150.\nRata-rata = 150 ÷ 5 = 30 pengunjung.' }),
  S({ id: 'seed-22', type: 'mcq', grade: 4, topic: 'bar', difficulty: 1, prompt: 'Diagram batang menunjukkan buku yang terjual. Hari apa penjualan paling sedikit?', choices: ['Senin', 'Selasa', 'Rabu', 'Kamis'], answerIndex: 2, chart: { kind: 'bar', labels: ['Senin', 'Selasa', 'Rabu', 'Kamis'], values: [15, 20, 10, 25], title: 'Buku Terjual' }, explanation: 'Batang paling pendek adalah Rabu (10 buku).' }),
  S({ id: 'seed-23', type: 'mcq', grade: 5, topic: 'line', difficulty: 2, prompt: 'Diagram garis menunjukkan suhu kota. Pukul berapa suhu tertinggi?', choices: ['09.00', '10.00', '11.00', '13.00'], answerIndex: 2, chart: { kind: 'line', labels: ['09.00', '10.00', '11.00', '12.00', '13.00'], values: [26, 28, 31, 30, 27], title: 'Suhu (°C)' }, explanation: 'Titik tertinggi diagram ada pada pukul 11.00 dengan suhu 31°C.' }),
  S({ id: 'seed-24', type: 'mcq', grade: 6, topic: 'pie', difficulty: 3, prompt: 'Diagram lingkaran menunjukkan olahraga favorit 200 siswa. Berapa siswa yang memilih sepak bola?', choices: ['40', '50', '80', '100'], answerIndex: 2, chart: { kind: 'pie', labels: ['Sepak bola', 'Bulu tangkis', 'Basket', 'Renang'], values: [40, 25, 20, 15], title: 'Olahraga Favorit (%)' }, explanation: 'Sepak bola 40% dari 200 = 40/100 × 200 = 80 siswa.' }),
  S({ id: 'seed-25', type: 'mcq', grade: 6, topic: 'probability', difficulty: 2, prompt: 'Sebuah dadu dilempar sekali. Peluang muncul mata dadu lebih dari 4 adalah …', choices: ['1/6', '1/3', '1/2', '2/3'], answerIndex: 1, explanation: 'Mata dadu > 4 adalah {5, 6} → 2 dari 6.\n2/6 disederhanakan menjadi 1/3.' }),
  S({ id: 'seed-26', type: 'order', grade: 4, topic: 'place', difficulty: 2, prompt: 'Urutkan bilangan dari yang TERKECIL ke terbesar!', orderItems: ['45.670', '45.760', '46.057', '46.507'], explanation: 'Bandingkan puluh ribuan (sama 4), lalu ribuan (5 vs 6), lalu ratusan.\n45.670 < 45.760 < 46.057 < 46.507.' }),
  S({ id: 'seed-27', type: 'mcq', grade: 6, topic: 'ratio', difficulty: 1, prompt: 'Bentuk paling sederhana dari perbandingan 12 : 18 adalah …', choices: ['6 : 9', '2 : 3', '3 : 2', '4 : 6'], answerIndex: 1, explanation: 'FPB dari 12 dan 18 adalah 6.\n12÷6 : 18÷6 = 2 : 3.' }),
  S({ id: 'seed-28', type: 'mcq', grade: 6, topic: 'profit', difficulty: 2, prompt: 'Pedagang membeli sepeda Rp500.000 dan menjualnya Rp600.000. Persentase keuntungannya adalah …', choices: ['10%', '15%', '20%', '25%'], answerIndex: 2, explanation: 'Untung = 600.000 − 500.000 = 100.000.\n100.000/500.000 × 100% = 20%.' }),
  S({ id: 'seed-29', type: 'mcq', grade: 4, topic: 'story', difficulty: 2, prompt: 'Ada 3 kotak pensil, tiap kotak berisi 12 pensil. Jika 9 pensil dibagikan, sisa pensil adalah …', choices: ['27', '28', '30', '36'], answerIndex: 0, explanation: 'Total = 3 × 12 = 36 pensil.\nSisa = 36 − 9 = 27 pensil.' }),
  S({ id: 'seed-30', type: 'mcq', grade: 6, topic: 'hots', difficulty: 3, prompt: 'Keliling sebuah persegi 48 cm. Luas persegi tersebut adalah …', choices: ['96 cm²', '144 cm²', '192 cm²', '576 cm²'], answerIndex: 1, explanation: 'Sisi = 48 ÷ 4 = 12 cm.\nLuas = 12 × 12 = 144 cm².' }),
  S({ id: 'seed-31', type: 'tf', grade: 5, topic: 'convert', difficulty: 2, prompt: '0,5 lebih besar daripada 3/5.', answerBool: false, explanation: 'Salah. 3/5 = 0,6 sedangkan 0,5 = 0,50.\n0,50 < 0,60, jadi 0,5 lebih KECIL dari 3/5.' }),
  S({ id: 'seed-32', type: 'mcq', grade: 5, topic: 'logic', difficulty: 2, prompt: 'Perhatikan pola bilangan: 3, 6, 12, 24, … Bilangan berikutnya adalah …', choices: ['30', '36', '48', '54'], answerIndex: 2, explanation: 'Setiap bilangan dikalikan 2: 3→6→12→24→48.' }),
  S({ id: 'seed-33', type: 'input', grade: 4, topic: 'sub', difficulty: 2, prompt: 'Hitunglah: 5.000 − 2.450 = …', answerNum: 2550, explanation: '5.000 − 2.450 = 2.550.\nPinjam pada nilai tempat saat mengurangkan.' }),
  S({ id: 'seed-34', type: 'mcq', grade: 6, topic: 'median', difficulty: 2, prompt: 'Data nilai: 6, 8, 5, 9, 7. Median data tersebut adalah …', choices: ['6', '7', '8', '9'], answerIndex: 1, explanation: 'Urutkan: 5, 6, 7, 8, 9.\nNilai tengah (ke-3) = 7.' }),
  S({ id: 'seed-35', type: 'mcq', grade: 5, topic: 'mode', difficulty: 1, prompt: 'Data nilai kuis: 7, 8, 7, 9, 7, 8. Modusnya adalah …', choices: ['7', '8', '9', '7,5'], answerIndex: 0, explanation: 'Nilai 7 muncul 3 kali (paling sering), jadi modus = 7.' }),
  S({ id: 'seed-36', type: 'match', grade: 4, topic: 'length', difficulty: 2, prompt: 'Pasangkan satuan panjang yang senilai!', pairs: [{ l: '2 km', r: '2.000 m' }, { l: '150 cm', r: '1,5 m' }, { l: '3 m', r: '300 cm' }, { l: '5.000 m', r: '5 km' }], explanation: '1 km = 1.000 m; 1 m = 100 cm.\nJadi 2 km = 2.000 m; 150 cm = 1,5 m; 3 m = 300 cm; 5.000 m = 5 km.' }),
];