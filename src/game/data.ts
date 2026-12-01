import type { Grade, LevelDef, Player, SaveData, WorldDef } from './types';

export const CREDIT = 'Created by Wiyanto Abu Hanif';

export const WORLDS: WorldDef[] = [
  { id: 1, name: 'Green Valley', sub: 'Bilangan', icon: '🌳', pal: 'valley', bossName: 'Number Dragon', bossSprite: 'dragon', desc: 'Padang rumput tempat semua petualang angka memulai perjalanan.' },
  { id: 2, name: 'Number Desert', sub: 'Desimal & Pecahan', icon: '🏜️', pal: 'desert', bossName: 'Sphinx Desimal', bossSprite: 'sphinx', desc: 'Gurun angka penuh teka-teki desimal, persen, dan pecahan.' },
  { id: 3, name: 'Fraction Forest', sub: 'Pecahan Lanjutan', icon: '🌲', pal: 'forest', bossName: 'Fraction Monster', bossSprite: 'slime', desc: 'Hutan lebat tempat pecahan bersembunyi di balik pepohonan.' },
  { id: 4, name: 'Geometry Castle', sub: 'Geometri', icon: '🏰', pal: 'castle', bossName: 'Geometry Golem', bossSprite: 'golem', desc: 'Kastel penuh sudut, bangun datar, dan bangun ruang.' },
  { id: 5, name: 'Multiplication Mountain', sub: 'Perkalian & Pengukuran', icon: '⛰️', pal: 'mountain', bossName: 'Multiplication Titan', bossSprite: 'titan', desc: 'Pegunungan tinggi ujian perkalian, satuan, kecepatan, dan debit.' },
  { id: 6, name: 'Logic Dungeon', sub: 'Data & Logika', icon: '🕯️', pal: 'dungeon', bossName: 'Logic Demon', bossSprite: 'demon', desc: 'Gua gelap tantangan data, statistika, peluang, dan logika.' },
  { id: 7, name: 'Ultimate Math Kingdom', sub: 'Matematika Terapan', icon: '👑', pal: 'kingdom', bossName: 'Math Overlord', bossSprite: 'king', desc: 'Kerajaan terakhir: rasio, aritmetika sosial, dan soal HOTS.' },
];

export const TOPIC_LABELS: Record<string, string> = {
  add: 'Penjumlahan', sub: 'Pengurangan', mul: 'Perkalian', div: 'Pembagian',
  mixed: 'Operasi Campuran', place: 'Nilai Tempat', round: 'Pembulatan & Taksiran',
  factors: 'Faktor & Kelipatan', fpbkpk: 'FPB & KPK',
  fracBasic: 'Pecahan Biasa', fracEquiv: 'Pecahan Senilai', fracCompare: 'Membandingkan & Mengurutkan Pecahan',
  fracMixed: 'Pecahan Campuran', fracAddSub: 'Jumlah & Kurang Pecahan', fracMulDiv: 'Kali & Bagi Pecahan',
  fracStory: 'Soal Cerita Pecahan', decimal: 'Desimal', percent: 'Persen', convert: 'Konversi Pecahan–Desimal–Persen',
  length: 'Panjang', mass: 'Berat', time: 'Waktu', temp: 'Suhu', volumeUnit: 'Volume (Satuan)',
  speed: 'Kecepatan', debit: 'Debit', scale: 'Skala & Jarak',
  angle: 'Garis & Sudut', shape: 'Bangun Datar', perimeter: 'Keliling', areaRect: 'Luas Persegi & Persegi Panjang',
  areaTri: 'Luas Segitiga', areaQuad: 'Luas Jajargenjang & Trapesium', areaRhomb: 'Luas Belah Ketupat & Layang-layang',
  solid: 'Bangun Ruang', volume: 'Volume Kubus & Balok', surface: 'Luas Permukaan', nets: 'Jaring-jaring',
  table: 'Membaca Tabel', bar: 'Diagram Batang', line: 'Diagram Garis', pie: 'Diagram Lingkaran',
  mean: 'Rata-rata', median: 'Median', mode: 'Modus', probability: 'Peluang', logic: 'Logika',
  ratio: 'Perbandingan & Rasio', social: 'Aritmetika Sosial', profit: 'Untung & Rugi',
  percentDaily: 'Persentase Sehari-hari', story: 'Soal Cerita', hots: 'Pemecahan Masalah HOTS',
};

export const TOPIC_GROUPS: { label: string; topics: string[] }[] = [
  { label: 'Bilangan', topics: ['add', 'sub', 'mul', 'div', 'mixed', 'place', 'round', 'factors', 'fpbkpk'] },
  { label: 'Pecahan & Desimal', topics: ['fracBasic', 'fracEquiv', 'fracCompare', 'fracMixed', 'fracAddSub', 'fracMulDiv', 'fracStory', 'decimal', 'percent', 'convert'] },
  { label: 'Pengukuran', topics: ['length', 'mass', 'time', 'temp', 'volumeUnit', 'speed', 'debit', 'scale'] },
  { label: 'Geometri', topics: ['angle', 'shape', 'perimeter', 'areaRect', 'areaTri', 'areaQuad', 'areaRhomb', 'solid', 'volume', 'surface', 'nets'] },
  { label: 'Data & Peluang', topics: ['table', 'bar', 'line', 'pie', 'mean', 'median', 'mode', 'probability', 'logic'] },
  { label: 'Matematika Terapan', topics: ['ratio', 'social', 'profit', 'percentDaily', 'story', 'hots'] },
];

type Entry = [string, string[], string, boolean?];

const E: Record<number, Entry[]> = {
  1: [
    ['Gerbang Angka', ['add', 'sub'], 'Jawab soal penjumlahan & pengurangan untuk membuka gerbang desa!'],
    ['Jembatan Perkalian', ['mul'], 'Perkuat papan jembatan dengan kekuatan perkalian!'],
    ['Gua Pembagian', ['div'], 'Bagi rata harta karun untuk mendapatkan kunci gua!'],
    ['Hutan Bilangan', ['place', 'round'], 'Baca nilai tempat bilangan besar di antara pepohonan!'],
    ['Boss: Number Dragon', ['add', 'sub', 'mul', 'div'], 'Naga angka muda menghadang! Kalahkan dengan hitungan cepat!', true],
    ['Faktor & Kelipatan', ['factors'], 'Kumpulkan permata faktor dan kelipatan!'],
    ['Menara FPB & KPK', ['fpbkpk'], 'Susun bata FPB dan KPK hingga menara berdiri!'],
    ['Bukit Pembulatan', ['round', 'place'], 'Taksirkan jumlah harta di bukit pembulatan!'],
    ['Sungai Campuran', ['mixed'], 'Seberangi sungai dengan urutan operasi yang benar!'],
    ['Boss: Number Dragon Agung', ['add', 'sub', 'mul', 'div', 'mixed', 'factors', 'fpbkpk', 'round'], 'Number Dragon sejati bangkit! Taklukkan seluruh ilmu bilangan!', true],
  ],
  2: [
    ['Oase Pecahan', ['fracBasic'], 'Temukan oase dengan membaca pecahan pada peta kuno!'],
    ['Kemah Pecahan Senilai', ['fracEquiv'], 'Pasangkan pecahan senilai untuk membuka kemah pengembara!'],
    ['Karavan Perbandingan', ['fracCompare'], 'Urutkan muatan karavan dari yang terkecil!'],
    ['Badai Desimal', ['decimal'], 'Bertahan dari badai pasir dengan hitungan desimal!'],
    ['Boss: Sphinx Pasir', ['fracBasic', 'decimal'], 'Sphinx muda menguji pecahan dan desimalmu!', true],
    ['Pasar Persen', ['percent'], 'Tawar-menawar di pasar dengan ilmu persen!'],
    ['Jembatan Konversi', ['convert'], 'Ubah pecahan–desimal–persen agar jembatan tersambung!'],
    ['Piramida Desimal', ['decimal', 'percent'], 'Naiki piramida dengan operasi desimal!'],
    ['Gerbang Kuno', ['convert', 'fracEquiv'], 'Buka segel gerbang kuno dengan konversi tepat!'],
    ['Boss: Sphinx Desimal', ['fracBasic', 'fracEquiv', 'fracCompare', 'decimal', 'percent', 'convert'], 'Sphinx Desimal penjaga gurun menantangmu!', true],
  ],
  3: [
    ['Rimba Campuran', ['fracMixed'], 'Ubah pecahan campuran untuk menebang duri rimba!'],
    ['Sungai Penjumlahan', ['fracAddSub'], 'Jumlahkan batu loncatan agar bisa menyeberang!'],
    ['Air Terjun Pengurangan', ['fracAddSub'], 'Kurangkan aliran air terjun pecahan!'],
    ['Pohon Perkalian', ['fracMulDiv'], 'Kalikan buah pecahan di pohon ajaib!'],
    ['Boss: Jamur Fraksi', ['fracAddSub', 'fracMulDiv'], 'Jamur raksasa penyihir pecahan menghadang!', true],
    ['Jembatan Penyebut Beda', ['fracAddSub'], 'Samakan penyebut untuk menyambung jembatan!'],
    ['Lembah Pembagian', ['fracMulDiv'], 'Bagi pecahan untuk membuka jalan lembah!'],
    ['Hutan Soal Cerita', ['fracStory'], 'Pecahkan misteri cerita penduduk hutan!'],
    ['Jalan Akar Rumit', ['fracMixed', 'fracStory'], 'Telusuri jalan akar dengan pecahan kompleks!'],
    ['Boss: Fraction Monster', ['fracMixed', 'fracAddSub', 'fracMulDiv', 'fracStory', 'fracEquiv'], 'Fraction Monster menunggumu di jantung hutan!', true],
  ],
  4: [
    ['Gerbang Sudut', ['angle'], 'Ukur sudut gerbang kastel agar terbuka!'],
    ['Halaman Bangun Datar', ['shape'], 'Kenali penghuni halaman berwujud bangun datar!'],
    ['Tembok Keliling', ['perimeter'], 'Hitung keliling untuk membangun tembok pertahanan!'],
    ['Aula Luas', ['areaRect'], 'Pasang ubin aula dengan hitungan luas!'],
    ['Boss: Golem Batu', ['angle', 'shape', 'perimeter'], 'Golem batu penjaga gerbang dalam terbangun!', true],
    ['Menara Segitiga', ['areaTri'], 'Hitung luas layar segitiga menara!'],
    ['Benteng Trapesium', ['areaQuad'], 'Perbaiki atap jajargenjang & trapesium benteng!'],
    ['Ruang Layang-layang', ['areaRhomb'], 'Terbangkan layang-layang belah ketupat kerajaan!'],
    ['Gudang Bangun Ruang', ['solid', 'volume', 'nets'], 'Susun peti kubus dan balok di gudang kastel!'],
    ['Boss: Geometry Golem', ['perimeter', 'areaRect', 'areaTri', 'areaQuad', 'areaRhomb', 'volume', 'surface', 'nets'], 'Geometry Golem raksasa bangkit dari singgasana!', true],
  ],
  5: [
    ['Pendakian Perkalian', ['mul'], 'Daki tebing dengan perkalian bilangan besar!'],
    ['Jembatan Pembagian', ['div'], 'Bagi persediaan pendaki agar jembatan aman!'],
    ['Pos Satuan Panjang', ['length'], 'Ukur tali pendakian dengan konversi panjang!'],
    ['Lembah Berat & Waktu', ['mass', 'time'], 'Tim bekal dan atur waktu perjalanan!'],
    ['Boss: Yeti Perkalian', ['mul', 'div'], 'Yeti penjaga salju menguji kali-bagimu!', true],
    ['Gua Suhu & Volume', ['temp', 'volumeUnit'], 'Baca termometer gua dan takar air es!'],
    ['Tebing Kecepatan', ['speed'], 'Hitung kecepatan kereta gantung di tebing!'],
    ['Sungai Debit', ['debit'], 'Kendalikan debit sungai es pegunungan!'],
    ['Puncak Skala', ['scale'], 'Baca peta berskala menuju puncak!'],
    ['Boss: Multiplication Titan', ['mul', 'div', 'length', 'mass', 'time', 'speed', 'debit', 'scale'], 'Multiplication Titan penguasa puncak menantangmu!', true],
  ],
  6: [
    ['Gerbang Tabel', ['table'], 'Baca tabel rahasia para penjaga dungeon!'],
    ['Lorong Diagram Batang', ['bar'], 'Nyalakan obor sesuai diagram batang!'],
    ['Ruang Diagram Garis', ['line'], 'Ikuti jalur diagram garis yang bersinar!'],
    ['Aula Diagram Lingkaran', ['pie'], 'Putar roda lingkaran data dengan tepat!'],
    ['Boss: Data Guardian', ['table', 'bar', 'line'], 'Data Guardian menguji kemampuan baca datamu!', true],
    ['Bilik Rata-rata', ['mean'], 'Seimbangkan timbangan rata-rata!'],
    ['Gua Median & Modus', ['median', 'mode'], 'Temukan nilai tengah & terbanyak di kegelapan!'],
    ['Labirin Peluang', ['probability'], 'Pilih pintu dengan peluang terbaik!'],
    ['Ruang Teka-teki', ['logic', 'mean'], 'Pecahkan teka-teki logika kuno!'],
    ['Boss: Logic Demon', ['table', 'bar', 'pie', 'mean', 'median', 'mode', 'probability', 'logic'], 'Logic Demon penguasa dungeon menantang nalarmu!', true],
  ],
  7: [
    ['Gerbang Perbandingan', ['ratio'], 'Buka gerbang kerajaan dengan perbandingan tepat!'],
    ['Jalan Rasio', ['ratio'], 'Bagi rasio bekal ksatria kerajaan!'],
    ['Pasar Kerajaan', ['social'], 'Berdagang dengan aritmetika sosial!'],
    ['Kios Untung Rugi', ['profit'], 'Hitung untung dan rugi para pedagang!'],
    ['Boss: Ksatria Kegelapan', ['ratio', 'social', 'profit'], 'Ksatria bayangan Math Overlord menghadang!', true],
    ['Taman Persentase', ['percentDaily'], 'Rawat taman dengan diskon dan pajak!'],
    ['Menara Soal Cerita', ['story'], 'Pecahkan masalah warga kerajaan!'],
    ['Arena HOTS', ['hots'], 'Buktikan nalarmu di arena berpikir tingkat tinggi!'],
    ['Tangga Singgasana', ['ratio', 'profit', 'percentDaily', 'story', 'hots'], 'Daki tangga terakhir menuju singgasana!'],
    ['Boss: Math Overlord', ['ratio', 'social', 'profit', 'percentDaily', 'story', 'hots', 'mixed'], 'Math Overlord menantimu! Rebut gelar Ultimate Math Champion!', true],
  ],
};

export const BASE_LEVELS: LevelDef[] = Object.entries(E).flatMap(([w, entries]) =>
  entries.map((e, i) => {
    const world = Number(w);
    const index = i + 1;
    const isBoss = !!e[3];
    const grade: Grade = index <= 4 ? 4 : index <= 7 ? 5 : 6;
    return {
      world, index, name: e[0], topics: e[1], mission: e[2], grade, isBoss,
      count: isBoss ? 10 : 5,
      bossName: isBoss ? e[0].replace('Boss: ', '') : undefined,
      rewardXp: isBoss ? 200 : 40 + i * 12,
      rewardCoins: isBoss ? 150 : 30 + i * 8,
    };
  })
);

export const AVATARS = [
  { id: 'robo', name: 'Robo', price: 0, accent: '#e64545', body: '#f4f7fb', shade: '#a9b6c8', visor: '#3ae0ff', cape: '#e8423a' },
  { id: 'pinky', name: 'Pinky', price: 150, accent: '#ff5fb0', body: '#ffd6ee', shade: '#d58ab6', visor: '#7af0ff', cape: '#9a6cf0' },
  { id: 'bolt', name: 'Bolt', price: 250, accent: '#ff9f1c', body: '#ffe58a', shade: '#d6a43a', visor: '#41e6ff', cape: '#e8423a' },
  { id: 'verde', name: 'Verde', price: 350, accent: '#2fae4a', body: '#bff0b0', shade: '#7cc27a', visor: '#40e8ff', cape: '#38b6ff' },
  { id: 'violet', name: 'Violet', price: 500, accent: '#7b4fd0', body: '#dccbff', shade: '#9f86d6', visor: '#54f0e0', cape: '#ffc93c' },
  { id: 'aqua', name: 'Aqua', price: 700, accent: '#1aa6c0', body: '#c8f4fb', shade: '#7fbfcc', visor: '#ffd76a', cape: '#ff5fb0' },
];
export const avatarById = (id: string) => AVATARS.find(a => a.id === id) ?? AVATARS[0];

export interface AchievementDef { id: string; name: string; desc: string; icon: string; check: (p: Player) => boolean }
const cleared = (p: Player, k: string) => (p.stars[k] ?? 0) > 0;
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'beginner', name: 'Math Beginner', desc: 'Selesaikan level pertamamu.', icon: '⭐', check: p => Object.keys(p.stars).length >= 1 },
  { id: 'number-master', name: 'Number Master', desc: 'Kalahkan Number Dragon di Green Valley.', icon: '🔢', check: p => cleared(p, '1-10') },
  { id: 'fraction-hero', name: 'Fraction Hero', desc: 'Kalahkan Fraction Monster di Fraction Forest.', icon: '🍕', check: p => cleared(p, '3-10') },
  { id: 'geometry-expert', name: 'Geometry Expert', desc: 'Kalahkan Geometry Golem di kastel.', icon: '📐', check: p => cleared(p, '4-10') },
  { id: 'speed-calculator', name: 'Speed Calculator', desc: 'Jawab benar 15 soal di bawah 8 detik.', icon: '⚡', check: p => p.stats.fast >= 15 },
  { id: 'data-analyst', name: 'Data Analyst', desc: 'Kalahkan Logic Demon sang penjaga data.', icon: '📊', check: p => cleared(p, '6-10') },
  { id: 'logic-solver', name: 'Logic Solver', desc: 'Jawab benar 20 soal logika / peluang.', icon: '🧠', check: p => (p.stats.byTopic.logic?.c ?? 0) + (p.stats.byTopic.probability?.c ?? 0) >= 20 },
  { id: 'world-explorer', name: 'World Explorer', desc: 'Taklukkan setidaknya 1 level di setiap dunia.', icon: '🗺️', check: p => WORLDS.every(w => Object.keys(p.stars).some(k => k.startsWith(w.id + '-'))) },
  { id: 'sharp-shooter', name: 'Sharp Shooter', desc: 'Selesaikan 5 level tanpa satu pun salah.', icon: '🎯', check: p => p.stats.perfect >= 5 },
  { id: 'coin-collector', name: 'Coin Collector', desc: 'Kumpulkan total 1.000 koin.', icon: '💰', check: p => p.stats.coinsEarned >= 1000 },
  { id: 'streak-master', name: 'Streak Master', desc: 'Raih 10 jawaban benar beruntun.', icon: '🔥', check: p => p.stats.bestStreak >= 10 },
  { id: 'ultimate-champion', name: 'Ultimate Math Champion', desc: 'Kalahkan Math Overlord dan selamatkan kerajaan!', icon: '👑', check: p => cleared(p, '7-10') },
];

export const RANKS = [
  { xp: 0, name: 'Novis Pixel' }, { xp: 150, name: 'Penjelajah Angka' }, { xp: 400, name: 'Ksatria Berhitung' },
  { xp: 900, name: 'Ahli Matematika' }, { xp: 1600, name: 'Master Pixel' }, { xp: 2600, name: 'Legenda Matematika' },
  { xp: 4000, name: 'Ultimate Champion' },
];
export function rankFor(xp: number) {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].xp) idx = i;
  const cur = RANKS[idx]; const next = RANKS[idx + 1];
  const pct = next ? Math.min(100, Math.round(((xp - cur.xp) / (next.xp - cur.xp)) * 100)) : 100;
  return { idx, name: cur.name, next: next?.name, pct, level: idx + 1 };
}

export const levelKey = (w: number, l: number) => `${w}-${l}`;

export function worldLevels(save: SaveData, world: number): LevelDef[] {
  const base = BASE_LEVELS.filter(l => l.world === world).concat(save.extraLevels.filter(l => l.world === world));
  const merged = base.map(l => {
    const o = save.overrides[levelKey(l.world, l.index)];
    if (!o) return l;
    return {
      ...l,
      name: o.name ?? l.name,
      count: Math.max(3, Math.min(20, o.count ?? l.count)),
      isBoss: o.isBoss ?? l.isBoss,
      rewardXp: o.rewardXp ?? l.rewardXp,
      rewardCoins: o.rewardCoins ?? l.rewardCoins,
    };
  });
  return merged.sort((a, b) => {
    const oa = save.overrides[levelKey(a.world, a.index)]?.order ?? a.index;
    const ob = save.overrides[levelKey(b.world, b.index)]?.order ?? b.index;
    return oa - ob;
  });
}

export function worldUnlocked(save: SaveData, p: Player | null, w: number): boolean {
  if (w === 1) return true;
  if (!p) return false;
  const prevBoss = worldLevels(save, w - 1).slice(-1)[0];
  if (prevBoss && (p.stars[levelKey(w - 1, prevBoss.index)] ?? 0) > 0) return true;
  return Object.keys(p.stars).some(k => k.startsWith(w + '-'));
}

export function levelUnlocked(save: SaveData, p: Player | null, world: number, index: number): boolean {
  const o = save.overrides[levelKey(world, index)];
  if (o?.locked) return false;
  if (!worldUnlocked(save, p, world)) return false;
  if (o?.unlocked) return true;
  if (!p) return false;
  const list = worldLevels(save, world);
  const pos = list.findIndex(l => l.index === index);
  if (pos <= 0) return true;
  const prev = list[pos - 1];
  return (p.stars[levelKey(world, prev.index)] ?? 0) > 0 || (p.stars[levelKey(world, index)] ?? 0) > 0;
}

export function starsTotal(p: Player) { return Object.values(p.stars).reduce((a, b) => a + b, 0); }
export function clearedCount(p: Player) { return Object.keys(p.stars).length; }
export function accuracyOf(p: Player) { return p.stats.answered ? Math.round((p.stats.correct / p.stats.answered) * 100) : 0; }

export function nextAdventureSpot(save: SaveData, p: Player): { world: number; level: number } {
  for (const w of WORLDS) {
    for (const l of worldLevels(save, w.id)) {
      if (!p.stars[levelKey(w.id, l.index)]) {
        return { world: w.id, level: l.index };
      }
    }
  }
  return { world: 7, level: 10 };
}

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);