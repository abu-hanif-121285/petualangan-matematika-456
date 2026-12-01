import * as XLSXNS from 'xlsx';
import { TOPIC_GROUPS, TOPIC_LABELS, uid } from './data';
import { parseNum } from './questions';
import type { Grade, QType, Question } from './types';

const XLSX: typeof XLSXNS = ((XLSXNS as unknown as { default?: typeof XLSXNS }).default ?? XLSXNS) as typeof XLSXNS;

/* ---------------- file saving (robust) ---------------- */
export type SaveKind = 'xlsx' | 'csv' | 'json';
export interface SavePayload { name: string; blob: Blob; kind: SaveKind; text?: string; url?: string }
export const MIME: Record<SaveKind, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv;charset=utf-8',
  json: 'application/json;charset=utf-8',
};
export const TYPE_LABELS: Record<QType, string> = { mcq: 'Pilihan Ganda', input: 'Isian', tf: 'Benar/Salah', order: 'Urutkan', match: 'Pasangkan' };

/** Attempts a browser download via a DOM-attached anchor (works in Firefox/Safari too) and returns the object URL for fallbacks. */
export function startBlobDownload(p: SavePayload): string {
  const url = p.url ?? URL.createObjectURL(p.blob);
  try {
    const a = document.createElement('a');
    a.href = url; a.download = p.name; a.rel = 'noopener'; a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 0);
  } catch { /* fallbacks are offered in the dialog */ }
  return url;
}
export const inIframe = () => { try { return window.self !== window.top; } catch { return true; } };

export async function copyText(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* try legacy */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

export function textPayload(name: string, text: string, kind: 'csv' | 'json', clipboardText = text): SavePayload {
  return { name, kind, blob: new Blob(['\ufeff', text], { type: MIME[kind] }), text: clipboardText };
}

/* ---------------- normalization & aliases ---------------- */
const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const clean = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();

const TYPE_ALIASES: Record<string, QType> = {
  mcq: 'mcq', pilihanganda: 'mcq', pilihan: 'mcq', pg: 'mcq', ganda: 'mcq', multiplechoice: 'mcq',
  input: 'input', isian: 'input', isianangka: 'input', isianbilangan: 'input',
  tf: 'tf', benarsalah: 'tf', truefalse: 'tf', bs: 'tf',
  order: 'order', urutkan: 'order', urutan: 'order', menyusun: 'order',
  match: 'match', pasangkan: 'match', menjodohkan: 'match', pasangan: 'match', memasangkan: 'match',
};

const TOPIC_BY_LABEL = new Map<string, string>();
for (const g of TOPIC_GROUPS) for (const t of g.topics) TOPIC_BY_LABEL.set(norm(TOPIC_LABELS[t]), t);

const HEADER_ALIASES: Record<string, string[]> = {
  type: ['type', 'tipe', 'jenis', 'tipesoal', 'jenissoal', 'format'],
  grade: ['grade', 'kelas', 'kelassiswa', 'tingkatkelas'],
  topic: ['topic', 'materi', 'topik', 'kategori', 'kategorimateri', 'materisoal'],
  difficulty: ['difficulty', 'kesulitan', 'tingkat', 'tingkatkesulitan', 'level', 'tingkatsulit'],
  prompt: ['prompt', 'pertanyaan', 'soal', 'pertanyaansoal', 'pernyataan'],
  a: ['choicea', 'a', 'piliana', 'pilihana', 'opsia', 'pila', 'pilihan1', 'opsi1'],
  b: ['choiceb', 'b', 'pilihanb', 'pilihanb', 'opsib', 'pilb', 'pilihan2', 'opsi2'],
  c: ['choicec', 'c', 'piliana1', 'piliane', 'pilihanac', 'opsic', 'pilc', 'pilihan3', 'opsi3'],
  d: ['choiced', 'd', 'pilihand', 'opsid', 'pild', 'pilihan4', 'opsi4'],
  answer: ['answer', 'kunci', 'jawaban', 'kuncijawaban', 'jawabanbenar', 'kunciargument', 'jawabanbener'],
  explanation: ['explanation', 'pembahasan', 'penjelasan', 'pembahasanlangkah', 'pembahasanlangkahdemi langkah', 'alasan'],
  imageUrl: ['imageurl', 'urlgambar', 'gambar', 'image', 'images', 'foto', 'linkgambar'],
};

function mapHeaders(row: unknown[]): Record<string, number> | null {
  const idx: Record<string, number> = {};
  row.forEach((cell, i) => {
    const n = norm(cell);
    if (!n) return;
    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
      if (idx[field] !== undefined) continue;
      if (aliases.includes(n)) { idx[field] = i; break; }
    }
  });
  return idx.prompt !== undefined && idx.answer !== undefined ? idx : null;
}

const BOOL_TRUE = ['benar', 'true', 'ya', 'betul', 'b', 't', 'v', '1', 'setuju'];
const BOOL_FALSE = ['salah', 'false', 'tidak', 'ttd', 's', 'x', '0', 'tidaksetuju'];

const SPLIT = /[|;\n]+/;

/* ---------------- row -> question ---------------- */
export interface ImportError { row: number; reason: string }
export interface ParseResult { questions: Question[]; errors: ImportError[]; total: number }

export function rowsToQuestions(rows: unknown[][]): ParseResult {
  const errors: ImportError[] = [];
  const questions: Question[] = [];
  let headerIdx = -1;
  let map: Record<string, number> | null = null;
  for (let i = 0; i < Math.min(rows.length, 12); i++) {
    const m = mapHeaders(rows[i] ?? []);
    if (m) { headerIdx = i; map = m; break; }
  }
  if (!map) return { questions: [], errors: [{ row: 1, reason: 'Baris judul kolom tidak ditemukan. Wajib ada kolom "prompt/pertanyaan" dan "answer/kunci".' }], total: rows.length };

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const get = (f: string) => (map![f] === undefined ? '' : clean(row[map![f]]));
    const rowNo = r + 1;
    if (row.every(c => clean(c) === '')) continue;

    const tRes = TYPE_ALIASES[norm(get('type'))];
    if (!tRes) { errors.push({ row: rowNo, reason: `Tipe soal "${get('type') || '(kosong)'}" tidak dikenal. Gunakan: Pilihan Ganda, Isian, Benar/Salah, Urutkan, atau Pasangkan.` }); continue; }

    const grade = Number(get('grade')) || 4;
    const diffRaw = norm(get('difficulty'));
    const difficulty = ({ mudah: 1, sedang: 2, sulit: 3, medium: 2, hard: 3, easy: 1 } as Record<string, number>)[diffRaw] ?? (Number(get('difficulty')) || 1);
    const topicKey = norm(get('topic'));
    const topic = TOPIC_LABELS[get('topic')] ? get('topic') : (TOPIC_BY_LABEL.get(topicKey) ?? (TOPIC_LABELS[topicKey] ? topicKey : ''));

    const { q, err } = validateQuestion({
      type: tRes,
      grade: (Math.min(6, Math.max(4, grade))) as Grade,
      difficulty: (Math.min(3, Math.max(1, difficulty))) as 1 | 2 | 3,
      topic: topic || 'add',
      prompt: get('prompt'),
      explanation: get('explanation'),
      imageUrl: get('imageUrl') || undefined,
      choices: tRes === 'mcq' ? [get('a'), get('b'), get('c'), get('d')] : undefined,
      answerIndex: tRes === 'mcq' ? resolveMcqIndex(get('answer'), [get('a'), get('b'), get('c'), get('d')]) : undefined,
      answerNum: tRes === 'input' ? (parseNum(get('answer')) ?? undefined) : undefined,
      answerBool: tRes === 'tf' ? resolveBool(get('answer')) : undefined,
      orderItems: tRes === 'order' ? get('answer').split(SPLIT).map(s => s.trim()).filter(Boolean) : undefined,
      pairs: tRes === 'match' ? get('answer').split(SPLIT).map(s => s.split(/\s*[=:]\s*/)).filter(p => p.length >= 2 && p[0].trim() && p[1].trim()).map(([l, ...rest]) => ({ l: l.trim(), r: rest.join('=').trim() })) : undefined,
    });
    if (!q) { errors.push({ row: rowNo, reason: err ?? 'Data tidak valid' }); continue; }
    questions.push(q);
  }
  return { questions, errors, total: rows.length - headerIdx - 1 };
}

function resolveMcqIndex(ans: string, choices: string[]): number {
  const n = norm(ans);
  if (['a', '1'].includes(n)) return 0;
  if (['b', '2'].includes(n)) return 1;
  if (['c', '3'].includes(n)) return 2;
  if (['d', '4'].includes(n)) return 3;
  const i = choices.findIndex(c => clean(c).toLowerCase() === clean(ans).toLowerCase());
  return i;
}
function resolveBool(ans: string): boolean {
  const n = norm(ans);
  if (BOOL_TRUE.includes(n)) return true;
  if (BOOL_FALSE.includes(n)) return false;
  return n.startsWith('b') || n.startsWith('t') || n === '1';
}

/* ---------------- validation (shared with teacher UI) ---------------- */
export function validateQuestion(raw: Partial<Question>): { q?: Question; err?: string } {
  const type = raw.type as QType;
  if (!['mcq', 'input', 'tf', 'order', 'match'].includes(type)) return { err: 'Tipe soal tidak dikenal' };
  if (!raw.prompt?.trim()) return { err: 'Pertanyaan kosong' };
  const grade = Math.min(6, Math.max(4, Number(raw.grade) || 4)) as Grade;
  const difficulty = Math.min(3, Math.max(1, Number(raw.difficulty) || 1)) as 1 | 2 | 3;
  const base: Question = {
    id: raw.id || 'guru-' + uid(), type, grade, difficulty,
    topic: raw.topic && TOPIC_LABELS[raw.topic] ? raw.topic : 'add',
    prompt: raw.prompt.trim(), explanation: raw.explanation?.trim() || 'Diskusikan bersama gurumu.',
    imageUrl: raw.imageUrl || undefined, source: 'guru',
  };
  if (type === 'mcq') {
    const ch = (raw.choices ?? []).map(c => String(c).trim()).filter(Boolean);
    if (ch.length !== 4) return { err: 'Pilihan ganda butuh 4 pilihan terisi (A–D)' };
    const ai = Number(raw.answerIndex);
    if (!(ai >= 0 && ai <= 3)) return { err: 'Kunci jawaban tidak valid. Isi A/B/C/D atau tulis persis salah satu pilihan.' };
    return { q: { ...base, choices: ch, answerIndex: ai } };
  }
  if (type === 'input') {
    const n = typeof raw.answerNum === 'number' ? raw.answerNum : parseNum(String(raw.answerNum ?? ''));
    if (n === null || !Number.isFinite(n)) return { err: 'Kunci angka tidak valid. Isi angka, mis. 7003 atau 1,25.' };
    return { q: { ...base, answerNum: n } };
  }
  if (type === 'tf') return { q: { ...base, answerBool: !!raw.answerBool } };
  if (type === 'order') {
    const items = (raw.orderItems ?? []).map(s => String(s).trim()).filter(Boolean);
    if (items.length < 2) return { err: 'Minimal 2 item urutan, pisahkan dengan tanda |' };
    return { q: { ...base, orderItems: items } };
  }
  const pairs = (raw.pairs ?? []).filter(p => p.l?.trim() && p.r?.trim());
  if (pairs.length < 2) return { err: 'Minimal 2 pasangan, format "kiri=kanan" dipisah tanda |' };
  return { q: { ...base, pairs } };
}

/* ---------------- CSV ---------------- */
const csvEsc = (s: string) => `"${String(s ?? '').replace(/"/g, '""')}"`;
export const CSV_HEADERS = ['type', 'grade', 'topic', 'difficulty', 'prompt', 'choiceA', 'choiceB', 'choiceC', 'choiceD', 'answer', 'explanation', 'imageUrl'];

export function questionToRow(q: Question, friendly = true): string[] {
  let answer = '';
  if (q.type === 'mcq') answer = 'ABCD'[q.answerIndex ?? 0];
  else if (q.type === 'input') answer = String(q.answerNum ?? '');
  else if (q.type === 'tf') answer = q.answerBool ? 'BENAR' : 'SALAH';
  else if (q.type === 'order') answer = (q.orderItems ?? []).join('|');
  else answer = (q.pairs ?? []).map(p => `${p.l}=${p.r}`).join('|');
  return [friendly ? TYPE_LABELS[q.type] : q.type, String(q.grade), friendly ? (TOPIC_LABELS[q.topic] ?? q.topic) : q.topic, String(q.difficulty), q.prompt, q.choices?.[0] ?? '', q.choices?.[1] ?? '', q.choices?.[2] ?? '', q.choices?.[3] ?? '', answer, q.explanation, q.imageUrl ?? ''];
}

export function bankToCSV(bank: Question[]): string {
  return [CSV_HEADERS.join(','), ...bank.map(q => questionToRow(q).map(csvEsc).join(','))].join('\n');
}

export function detectDelimiter(text: string): string {
  const head = text.split(/\r?\n/).find(l => l.trim()) ?? '';
  const count = (ch: string) => head.split(ch).length - 1;
  if (count('\t') > 0) return '\t';
  if (count(';') > count(',')) return ';';
  return ',';
}
export function parseDelimited(textIn: string, delim = detectDelimiter(textIn)): string[][] {
  const text = textIn.replace(/^\ufeff/, '');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') inQ = false;
      else cell += c;
    } else if (c === '"') inQ = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(x => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some(x => x.trim() !== '')) rows.push(row);
  return rows;
}
export const parseCSV = (text: string) => parseDelimited(text);

const tsvEsc = (s: string) => (/[\t\n\r"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export const rowsToTSV = (rows: (string | number)[][]) => rows.map(r => r.map(c => tsvEsc(String(c ?? ''))).join('\t')).join('\n');

/** Import from pasted text: JSON array/bank, or TSV/CSV table (tab, comma, or semicolon). */
export function importFromText(text: string): ParseResult {
  const t = text.trim();
  if (t.startsWith('[') || t.startsWith('{')) {
    const qs = readJsonBank(t);
    return { questions: qs, errors: qs.length ? [] : [{ row: 1, reason: 'JSON terbaca tetapi tidak ada soal valid.' }], total: qs.length };
  }
  return rowsToQuestions(parseDelimited(t));
}

/* ---------------- Excel ---------------- */
const EXAMPLE_ROWS: string[][] = [
  ['Pilihan Ganda', '4', 'Penjumlahan', '1', 'Hasil dari 4.325 + 2.678 adalah …', '6.903', '6.983', '7.003', '7.013', 'C', 'Susun ke bawah lalu jumlahkan per nilai tempat: 4.325 + 2.678 = 7.003.', ''],
  ['Isian', '4', 'Operasi Campuran', '2', 'Hitunglah: 72 ÷ 8 × 6 = …', '', '', '', '', '54', 'Kerjakan dari kiri: 72 ÷ 8 = 9, lalu 9 × 6 = 54.', ''],
  ['Benar/Salah', '4', 'Garis & Sudut', '1', 'Sudut 120° termasuk sudut tumpul.', '', '', '', '', 'BENAR', 'Sudut tumpul besarnya antara 90° dan 180°, jadi 120° termasuk tumpul.', ''],
  ['Urutkan', '4', 'Membandingkan & Mengurutkan Pecahan', '1', 'Urutkan pecahan dari yang TERKECIL ke terbesar!', '', '', '', '', '1/8|1/4|1/3|1/2', 'Semakin besar penyebut pecahan 1/n, semakin kecil nilainya.', ''],
  ['Pasangkan', '5', 'Konversi Pecahan–Desimal–Persen', '2', 'Pasangkan pecahan dengan bentuk senilai!', '', '', '', '', '1/2=0,5|1/4=25%|3/4=0,75|1/5=20%', '1/2 = 50% = 0,5; 1/4 = 25%; 3/4 = 75%; 1/5 = 20%.', ''],
];

const TEMPLATE_HEADERS = ['type', 'grade', 'topic', 'difficulty', 'prompt', 'choiceA', 'choiceB', 'choiceC', 'choiceD', 'answer', 'explanation', 'imageUrl'];

function panduanRows(): (string | number)[][] {
  return [
    ['TEMPLATE SOAL — PIXEL MATH ADVENTURE'],
    ['Isi soal pada sheet "Soal". Jangan mengubah nama sheet maupun judul kolom. Baris contoh boleh dihapus atau diubah.'],
    ['Simpan sebagai .xlsx, lalu unggah lewat Mode Guru > Import / Export > Unggah Excel.'],
    [],
    ['Kolom', 'Wajib', 'Isi / nilai valid', 'Contoh'],
    ['type', 'Ya', 'Pilihan Ganda · Isian · Benar/Salah · Urutkan · Pasangkan', 'Pilihan Ganda'],
    ['grade', 'Ya', '4, 5, atau 6 (kelas SD)', '5'],
    ['topic', 'Ya', 'Salah satu materi pada sheet "Daftar Materi" (boleh nama materi atau kode)', 'Pecahan Biasa'],
    ['difficulty', 'Ya', '1 (mudah), 2 (sedang), 3 (sulit)', '2'],
    ['prompt', 'Ya', 'Teks pertanyaan. Gunakan Alt+Enter untuk baris baru.', 'Hasil dari 4.325 + 2.678 adalah …'],
    ['choiceA', 'Hanya Pilihan Ganda', 'Teks pilihan A', '6.903'],
    ['choiceB', 'Hanya Pilihan Ganda', 'Teks pilihan B', '6.983'],
    ['choiceC', 'Hanya Pilihan Ganda', 'Teks pilihan C', '7.003'],
    ['choiceD', 'Hanya Pilihan Ganda', 'Teks pilihan D', '7.013'],
    ['answer', 'Ya', 'Lihat aturan di bawah sesuai tipe soal', 'C'],
    ['explanation', 'Ya', 'Pembahasan langkah demi langkah untuk siswa', 'Susun ke bawah, jumlahkan per nilai tempat: 4.325 + 2.678 = 7.003.'],
    ['imageUrl', 'Tidak', 'URL gambar soal (opsional)', 'https://contoh.com/gambar.png'],
    [],
    ['ATURAN KOLOM "answer" MENURUT TIPE SOAL'],
    ['Pilihan Ganda', 'Isi A, B, C, atau D — atau tulis persis teks jawaban benar', 'C  /  7.003'],
    ['Isian', 'Isi angka saja. Desimal pakai koma (1,25) atau titik (1.25). Pecahan pakai garis miring (3/4).', '7003  /  1,25  /  3/4'],
    ['Benar/Salah', 'Isi BENAR atau SALAH', 'BENAR'],
    ['Urutkan', 'Item urutan BENAR dari terkecil, dipisah tanda |', '1/8|1/4|1/2'],
    ['Pasangkan', 'Pasangan "kiri=kanan" dipisah tanda |', '1/2=0,5|1/4=25%'],
    [],
    ['CATATAN PENTING'],
    ['1. Setiap soal wajib punya kunci jawaban yang valid, jika tidak baris itu akan ditolak saat diunggah.'],
    ['2. Untuk soal cerita atau soal berbasis gambar, isi kolom imageUrl dengan tautan gambar.'],
    ['3. Soal yang sudah ada di aplikasi dengan ID sama akan diperbarui, bukan diduplikasi.'],
    ['4. Semua soal yang berhasil diunggah langsung dipakai oleh level yang materinya sesuai.'],
  ];
}

function materiRows(): (string | number)[][] {
  return [['Kode Materi', 'Nama Materi', 'Kelompok', 'Kelas Cocok'],
    ...TOPIC_GROUPS.flatMap(g => g.topics.map(t => [t, TOPIC_LABELS[t], g.label, t === 'add' || t === 'sub' || t === 'mul' || t === 'div' ? '4 – 6' : t === 'ratio' || t === 'profit' || t === 'hots' ? '6' : '4 – 6']))];
}

function soalHeader(): string[] { return TEMPLATE_HEADERS; }

function buildWorkbook(rows: string[][]) {
  const wb = XLSX.utils.book_new();
  const wsSoal = XLSX.utils.aoa_to_sheet([soalHeader(), ...rows]);
  wsSoal['!cols'] = [{ wch: 16 }, { wch: 7 }, { wch: 20 }, { wch: 11 }, { wch: 46 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 26 }, { wch: 46 }, { wch: 24 }];
  wsSoal['!freeze'] = { xSplit: '0', ySplit: '1' };
  XLSX.utils.book_append_sheet(wb, wsSoal, 'Soal');
  const wsP = XLSX.utils.aoa_to_sheet(panduanRows());
  wsP['!cols'] = [{ wch: 16 }, { wch: 20 }, { wch: 60 }, { wch: 34 }];
  XLSX.utils.book_append_sheet(wb, wsP, 'Panduan');
  const wsM = XLSX.utils.aoa_to_sheet(materiRows());
  wsM['!cols'] = [{ wch: 16 }, { wch: 38 }, { wch: 22 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsM, 'Daftar Materi');
  return wb;
}


function xlsxPayload(name: string, rows: string[][]): SavePayload {
  const wb = buildWorkbook(rows);
  const data = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return { name, kind: 'xlsx', blob: new Blob([data], { type: MIME.xlsx }), text: rowsToTSV([soalHeader(), ...rows]) };
}
export const templateXlsxPayload = () => xlsxPayload('template-soal-pixel-math.xlsx', EXAMPLE_ROWS);
export const bankXlsxPayload = (bank: Question[]) => xlsxPayload('pixel-math-soal.xlsx', bank.map(q => questionToRow(q)));
export const templateRowsTSV = () => rowsToTSV([soalHeader(), ...EXAMPLE_ROWS]);
export const bankRowsTSV = (bank: Question[]) => rowsToTSV([soalHeader(), ...bank.map(q => questionToRow(q))]);

export function readXlsx(buf: ArrayBuffer): ParseResult {
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName = wb.SheetNames.find(n => norm(n) === 'soal') ?? wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, blankrows: false, defval: '', raw: false });
  return rowsToQuestions(rows);
}

export function readJsonBank(text: string): Question[] {
  const data = JSON.parse(text);
  const arr = Array.isArray(data) ? data : data.bank;
  if (!Array.isArray(arr)) throw new Error('format');
  const out: Question[] = [];
  for (const raw of arr) { const { q } = validateQuestion(raw); if (q) out.push(q); }
  return out;
}