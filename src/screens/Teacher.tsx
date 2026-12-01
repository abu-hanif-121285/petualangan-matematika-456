import { useMemo, useRef, useState } from 'react';
import { useGame, DEFAULT_SETTINGS } from '../game/store';
import { TOPIC_GROUPS, TOPIC_LABELS, WORLDS, accuracyOf, clearedCount, levelKey, worldLevels, uid, BASE_LEVELS } from '../game/data';
import type { Grade, LevelDef, QType, Question, SaveData } from '../game/types';
import { parseNum, questionAnswerText } from '../game/questions';
import { bankToCSV, bankRowsTSV, bankXlsxPayload, importFromText, parseCSV, readJsonBank, readXlsx, rowsToQuestions, startBlobDownload, templateRowsTSV, templateXlsxPayload, textPayload, validateQuestion } from '../game/io';
import type { ImportError, SavePayload } from '../game/io';
import DownloadDialog from '../components/DownloadDialog';
import { audio } from '../game/audio';
import { PButton, ScreenHeader, ProgressBar, Modal, ConfirmModal, StatChip } from '../components/PixelUI';

type Tab = 'dash' | 'soal' | 'level' | 'io' | 'set';
const TYPE_LABEL: Record<QType, string> = { mcq: 'Pilihan Ganda', input: 'Isian Angka', tf: 'Benar/Salah', order: 'Urutkan', match: 'Pasangkan' };

/* ================= QUESTION FORM ================= */
function QuestionForm({ initial, onSave, onClose }: { initial: Question | null; onSave: (q: Question) => void; onClose: () => void }) {
  const [d, setD] = useState<Question>(initial ?? {
    id: 'guru-' + uid(), type: 'mcq', grade: 4, topic: 'add', difficulty: 1,
    prompt: '', choices: ['', '', '', ''], answerIndex: 0, explanation: '', source: 'guru',
  });
  const [orderText, setOrderText] = useState(initial?.orderItems?.join('\n') ?? '');
  const [pairText, setPairText] = useState(initial?.pairs?.map(p => `${p.l} = ${p.r}`).join('\n') ?? '');
  const [err, setErr] = useState('');

  const setType = (t: QType) => setD(prev => ({ ...prev, type: t, choices: prev.choices ?? ['', '', '', ''], answerIndex: prev.answerIndex ?? 0, answerNum: prev.answerNum ?? 0, answerBool: prev.answerBool ?? true }));

  const save = () => {
    const raw: Partial<Question> = { ...d };
    if (d.type === 'order') raw.orderItems = orderText.split('\n').map(s => s.trim()).filter(Boolean);
    if (d.type === 'match') raw.pairs = pairText.split('\n').map(s => s.split('=').map(x => x.trim())).filter(p => p.length === 2 && p[0] && p[1]).map(([l, r]) => ({ l, r }));
    const { q, err } = validateQuestion(raw);
    if (!q) { setErr(err ?? 'Tidak valid'); audio.sfx('wrong'); return; }
    onSave(q);
  };

  return (
    <Modal open wide onClose={onClose}>
      <h3 className="font-pixel text-xs text-center mb-4">{initial ? '✎ EDIT SOAL' : '➕ SOAL BARU'}</h3>
      <div className="grid sm:grid-cols-4 gap-2 mb-3">
        <label className="block"><span className="font-pixel text-[7px] text-ink/50">TIPE</span>
          <select className="pfield w-full px-2 py-2 text-sm" value={d.type} onChange={e => setType(e.target.value as QType)}>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
        <label className="block"><span className="font-pixel text-[7px] text-ink/50">KELAS</span>
          <select className="pfield w-full px-2 py-2 text-sm" value={d.grade} onChange={e => setD({ ...d, grade: Number(e.target.value) as Grade })}>
            {[4, 5, 6].map(g => <option key={g} value={g}>Kelas {g}</option>)}
          </select></label>
        <label className="block"><span className="font-pixel text-[7px] text-ink/50">MATERI</span>
          <select className="pfield w-full px-2 py-2 text-sm" value={d.topic} onChange={e => setD({ ...d, topic: e.target.value })}>
            {TOPIC_GROUPS.map(g => <optgroup key={g.label} label={g.label}>{g.topics.map(t => <option key={t} value={t}>{TOPIC_LABELS[t]}</option>)}</optgroup>)}
          </select></label>
        <label className="block"><span className="font-pixel text-[7px] text-ink/50">KESULITAN</span>
          <select className="pfield w-full px-2 py-2 text-sm" value={d.difficulty} onChange={e => setD({ ...d, difficulty: Number(e.target.value) as 1 | 2 | 3 })}>
            {[1, 2, 3].map(x => <option key={x} value={x}>{'🔥'.repeat(x)} Level {x}</option>)}
          </select></label>
      </div>
      <label className="block mb-3"><span className="font-pixel text-[7px] text-ink/50">PERTANYAAN</span>
        <textarea className="pfield w-full px-3 py-2 text-sm min-h-[70px]" value={d.prompt} onChange={e => setD({ ...d, prompt: e.target.value })} /></label>

      {d.type === 'mcq' && (
        <div className="grid sm:grid-cols-2 gap-2 mb-3">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="flex items-center gap-2">
              <button className={`pchip w-9 h-9 justify-center text-[10px] shrink-0 ${d.answerIndex === i ? 'bg-[#52c94b] text-white' : 'bg-[#241b3a] text-cream'}`} onClick={() => setD({ ...d, answerIndex: i })} title="Tandai sebagai kunci">{'ABCD'[i]}</button>
              <input className="pfield flex-1 px-2 py-2 text-sm" placeholder={`Pilihan ${'ABCD'[i]}`} value={d.choices?.[i] ?? ''} onChange={e => { const c = [...(d.choices ?? ['', '', '', ''])]; c[i] = e.target.value; setD({ ...d, choices: c }); }} />
            </div>
          ))}
          <p className="sm:col-span-2 text-[11px] font-bold text-ink/50">Klik huruf untuk menentukan kunci jawaban (hijau).</p>
        </div>
      )}
      {d.type === 'input' && (
        <label className="block mb-3"><span className="font-pixel text-[7px] text-ink/50">KUNCI ANGKA (boleh desimal: 1.25)</span>
          <input className="pfield w-full px-3 py-2 text-sm" value={d.answerNum ?? ''} onChange={e => setD({ ...d, answerNum: parseNum(e.target.value) ?? undefined })} /></label>
      )}
      {d.type === 'tf' && (
        <div className="grid grid-cols-2 gap-2 mb-3">
          {[true, false].map(v => (
            <button key={String(v)} className={`opt-btn py-2.5 font-pixel text-[9px] ${d.answerBool === v ? 'sel' : ''}`} onClick={() => setD({ ...d, answerBool: v })}>{v ? '✔ BENAR' : '✘ SALAH'}</button>
          ))}
        </div>
      )}
      {d.type === 'order' && (
        <label className="block mb-3"><span className="font-pixel text-[7px] text-ink/50">ITEM URUTAN BENAR (SATU PER BARIS, DARI TERKECIL)</span>
          <textarea className="pfield w-full px-3 py-2 text-sm min-h-[90px]" placeholder={'1/8\n1/4\n1/2'} value={orderText} onChange={e => setOrderText(e.target.value)} /></label>
      )}
      {d.type === 'match' && (
        <label className="block mb-3"><span className="font-pixel text-[7px] text-ink/50">PASANGAN "KIRI = KANAN" (SATU PER BARIS)</span>
          <textarea className="pfield w-full px-3 py-2 text-sm min-h-[90px]" placeholder={'1/2 = 0,5\n1/4 = 25%'} value={pairText} onChange={e => setPairText(e.target.value)} /></label>
      )}
      <label className="block mb-3"><span className="font-pixel text-[7px] text-ink/50">PEMBAHASAN LANGKAH DEMI LANGKAH</span>
        <textarea className="pfield w-full px-3 py-2 text-sm min-h-[70px]" value={d.explanation} onChange={e => setD({ ...d, explanation: e.target.value })} /></label>
      <label className="block mb-3"><span className="font-pixel text-[7px] text-ink/50">URL GAMBAR (OPSIONAL)</span>
        <input className="pfield w-full px-3 py-2 text-sm" placeholder="https://… atau img/…" value={d.imageUrl ?? ''} onChange={e => setD({ ...d, imageUrl: e.target.value || undefined })} /></label>
      {err && <p className="text-[#c22a2a] font-bold text-sm mb-2">⚠ {err}</p>}
      <div className="flex gap-2">
        <PButton color="green" className="flex-1 py-3 text-[10px]" onClick={save}>💾 SIMPAN SOAL</PButton>
        <PButton color="slate" className="px-5 py-3 text-[10px]" onClick={onClose}>BATAL</PButton>
      </div>
    </Modal>
  );
}

/* ================= MAIN ================= */
export default function Teacher() {
  const game = useGame();
  const { save, go, toast, setSettings, upsertQuestion, deleteQuestion, duplicateQuestion, importQuestions, setOverride, addExtraLevel, replaceSave, resetAll } = game;
  const [authed, setAuthed] = useState(false);
  const [pass, setPass] = useState('');
  const [err, setErr] = useState(false);
  const [tab, setTab] = useState<Tab>('dash');
  const [search, setSearch] = useState('');
  const [fGrade, setFGrade] = useState('all');
  const [fTopic, setFTopic] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [delId, setDelId] = useState<string | null>(null);
  const [lvWorld, setLvWorld] = useState(1);
  const [restorePending, setRestorePending] = useState<SaveData | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [newLv, setNewLv] = useState({ name: '', topic: 'add', count: 5, grade: 4 as Grade, isBoss: false });
  const [addLvOpen, setAddLvOpen] = useState(false);
  const [importReport, setImportReport] = useState<{ questions: Question[]; errors: ImportError[]; total: number } | null>(null);
  const [dl, setDl] = useState<(SavePayload & { url: string }) | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const startDownload = (make: () => SavePayload, title: string) => {
    try {
      const p = make();
      const url = startBlobDownload(p);
      setDl({ ...p, url });
      audio.sfx('chest');
      toast({ icon: '📥', title, desc: 'Cek folder Unduhan. Jika tidak muncul, pakai opsi di jendela yang terbuka.' });
    } catch (e) {
      toast({ icon: '⚠️', title: 'Gagal menyiapkan berkas', desc: (e as Error).message });
    }
  };

  const applyImport = (res: { questions: Question[]; errors: ImportError[]; total: number }) => {
    setDl(null);
    setImportReport(res);
    if (!res.questions.length) { audio.sfx('wrong'); toast({ icon: '⚠️', title: 'Tidak ada soal valid', desc: 'Lihat laporan import untuk perbaikannya.' }); return; }
    const n = importQuestions(res.questions);
    audio.sfx('levelup');
    toast({ icon: '📥', title: `${n} soal berhasil diimport!`, desc: res.errors.length ? `${res.errors.length} baris ditolak — cek laporan.` : 'Langsung aktif di permainan siswa.' });
  };
  const fileRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);

  const agg = useMemo(() => {
    const players = save.players;
    const answered = players.reduce((a, p) => a + p.stats.answered, 0);
    const correct = players.reduce((a, p) => a + p.stats.correct, 0);
    const topics: Record<string, { c: number; w: number }> = {};
    players.forEach(p => Object.entries(p.stats.byTopic).forEach(([t, v]) => {
      topics[t] = { c: (topics[t]?.c ?? 0) + v.c, w: (topics[t]?.w ?? 0) + v.w };
    }));
    const weak = Object.entries(topics).filter(([, v]) => v.c + v.w >= 3).sort((a, b) => b[1].w / (b[1].c + b[1].w) - a[1].w / (a[1].c + a[1].w)).slice(0, 5);
    return { answered, correct, acc: answered ? Math.round((correct / answered) * 100) : 0, cleared: players.reduce((a, p) => a + clearedCount(p), 0), weak, topics };
  }, [save.players]);

  const filtered = save.bank.filter(q =>
    (fGrade === 'all' || q.grade === Number(fGrade)) &&
    (fTopic === 'all' || q.topic === fTopic) &&
    (!search || q.prompt.toLowerCase().includes(search.toLowerCase()))
  );

  const login = () => {
    if (pass === 'Inovatif') { setAuthed(true); audio.sfx('unlock'); toast({ icon: '🔓', title: 'Selamat datang, Guru!', desc: 'Perubahan langsung diterapkan ke permainan.' }); }
    else { setErr(true); audio.sfx('wrong'); setTimeout(() => setErr(false), 500); }
  };

  const doImport = async (f: File) => {
    try {
      const lower = f.name.toLowerCase();
      let res: { questions: Question[]; errors: ImportError[]; total: number };
      if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) res = readXlsx(await f.arrayBuffer());
      else if (lower.endsWith('.csv') || lower.endsWith('.txt') || lower.endsWith('.tsv')) res = rowsToQuestions(parseCSV(await f.text()));
      else { const qs = readJsonBank(await f.text()); res = { questions: qs, errors: [], total: qs.length }; }
      applyImport(res);
    } catch {
      toast({ icon: '⚠️', title: 'Gagal membaca file', desc: 'Gunakan template Excel / CSV / JSON yang disediakan.' });
    }
  };

  /* ---------- LOGIN GATE ---------- */
  if (!authed) {
    return (
      <div className="min-h-screen bg-starfield flex items-center justify-center p-4">
        <div className={`ppanel-dark p-6 sm:p-8 w-full max-w-md text-center anim-popin ${err ? 'anim-shake' : ''}`}>
          <div className="text-5xl mb-3">🔐</div>
          <h2 className="font-pixel text-sm text-[#ffd76a] mb-2">MODE GURU / ADMIN</h2>
          <p className="text-sm font-bold text-cream/70 mb-5">Halaman khusus guru. Masukkan kata sandi untuk mengelola soal, level, dan melihat progres siswa.</p>
          <input
            type="password"
            className={`pfield pfield-dark w-full px-4 py-3 text-center text-lg mb-3 ${err ? 'border-[#ff5a5a]' : ''}`}
            placeholder="Kata sandi…"
            value={pass}
            onChange={e => setPass(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && login()}
            autoFocus
          />
          {err && <p className="text-[#ff9a9a] font-bold text-sm mb-3">✘ Kata sandi salah!</p>}
          <div className="flex gap-2">
            <PButton color="red" className="flex-1 py-3 text-[10px]" onClick={login}>🔓 MASUK</PButton>
            <PButton color="slate" className="px-5 py-3 text-[10px]" onClick={() => go('home')}>KEMBALI</PButton>
          </div>
          <p className="text-[10px] font-bold text-cream/40 mt-4">🛡️ Untuk produksi multi-perangkat, gunakan autentikasi & validasi di server — bukan kata sandi di sisi klien.</p>
        </div>
      </div>
    );
  }

  const tabs: [Tab, string, string][] = [
    ['dash', '📊', 'Dashboard'], ['soal', '📝', 'Manajemen Soal'], ['level', '🗺️', 'Manajemen Level'], ['io', '💾', 'Import / Export'], ['set', '⚙️', 'Pengaturan Game'],
  ];
  const levels = worldLevels(save, lvWorld);

  return (
    <div className="min-h-screen bg-starfield pb-12">
      <div className="max-w-6xl mx-auto px-3 sm:px-5 pt-4">
        <ScreenHeader title="🤖 Mode Guru / Admin" variant="purple" onBack={() => go('home')} right={<PButton color="red" className="px-3 py-2 text-[8px]" onClick={() => { setAuthed(false); setPass(''); }}>🔒 KELUAR</PButton>} />

        <div className="grid md:grid-cols-[220px_1fr] gap-4 items-start">
        <nav className="rounded-xl border-4 border-ink bg-[#1c2348] p-2 flex md:flex-col gap-1.5 overflow-x-auto md:sticky md:top-4 shadow-[0_6px_0_#0c0f24]">
          {tabs.map(([t, ic, label]) => (
            <button key={t} className={`flex items-center gap-2 px-3 py-2.5 rounded-md border-2 font-pixel text-[15px] whitespace-nowrap shrink-0 text-left transition ${tab === t ? 'bg-[#38b6ff] border-[#0c4f8a] text-white shadow-[inset_0_2px_0_rgba(255,255,255,.4)]' : 'bg-[#2a3360] border-[#3a4680] text-white/80 hover:bg-[#344080]'}`} onClick={() => { setTab(t); audio.sfx('click'); }}>
              <span className="text-lg">{ic}</span> {label}
            </button>
          ))}
        </nav>
        <div className="min-w-0 rounded-xl border-4 border-ink bg-[#eef1fb] p-3 sm:p-4 shadow-[0_6px_0_#0c0f24]">

        {/* ============ DASHBOARD ============ */}
        {tab === 'dash' && (
          <div className="space-y-4 anim-slideup">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                ['👥', 'Jumlah Pemain', String(save.players.length), '#38b6ff'],
                ['🎯', 'Rata-rata Benar', agg.acc + '%', '#52c94b'],
                ['🗺️', 'Level Diselesaikan', String(agg.cleared), '#ffc93c'],
                ['🧯', 'Materi Tersulit', agg.weak[0] ? TOPIC_LABELS[agg.weak[0][0]] : 'Belum ada data', '#ff5a5a'],
              ].map(([ic, l, v, c]) => (
                <div key={l} className="bg-white rounded-lg border-[3px] border-ink p-3 shadow-[0_4px_0_#241b3a]">
                  <div className="text-2xl">{ic}</div>
                  <div className="font-pixel text-[11px] mt-1 leading-relaxed" style={{ color: c }}>{v}</div>
                  <div className="text-[11px] font-bold text-ink/50">{l}</div>
                </div>
              ))}
            </div>

            <div className="ppanel p-4 overflow-x-auto">
              <h3 className="font-pixel text-[10px] text-ink mb-3">📋 PROGRES PEMAIN</h3>
              {save.players.length === 0 ? <p className="font-bold text-ink/50 text-sm">Belum ada pemain. Minta siswa membuat profil di Mode Bermain.</p> : (
                <table className="w-full text-sm font-bold text-ink min-w-[560px]">
                  <thead><tr className="text-left font-pixel text-[8px] text-ink/50">
                    <th className="py-2">NO</th><th>NAMA</th><th>KELAS</th><th>LEVEL TERAKHIR</th><th>NILAI</th><th className="w-1/4">PROGRES</th>
                  </tr></thead>
                  <tbody>
                    {save.players.map((p, i) => (
                      <tr key={p.id} className="border-t-2 border-ink/10">
                        <td className="py-2.5">{i + 1}</td>
                        <td>{p.name}<div className="text-[10px] text-ink/40">✨{p.xp} XP · 🪙{p.coins}</div></td>
                        <td>{p.grade}</td>
                        <td>D{p.currentWorld} · Lv{p.currentLevel}</td>
                        <td><span className={`pchip px-2 py-0.5 text-[9px] text-white ${accuracyOf(p) >= 80 ? 'bg-[#1e7a30]' : accuracyOf(p) >= 60 ? 'bg-[#b07800]' : 'bg-[#c22a2a]'}`}>{accuracyOf(p)}%</span></td>
                        <td>
                          <ProgressBar pct={(clearedCount(p) / 70) * 100} h={10} color="#52c94b" />
                          <div className="text-[10px] text-ink/40 mt-0.5">{clearedCount(p)}/70 level · ⭐{Object.values(p.stars).reduce((a, b) => a + b, 0)}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="ppanel-dark p-4">
              <h3 className="font-pixel text-[10px] text-[#ffd76a] mb-3">🧯 MATERI PALING SERING SALAH</h3>
              {agg.weak.length === 0 ? <p className="text-sm font-bold text-cream/50">Belum cukup data (minimal 3 jawaban per materi).</p> : (
                <div className="space-y-2">
                  {agg.weak.map(([t, v]) => {
                    const pct = Math.round((v.w / (v.c + v.w)) * 100);
                    return (
                      <div key={t} className="flex items-center gap-3">
                        <span className="text-xs font-bold text-cream/80 w-44 sm:w-64 truncate">{TOPIC_LABELS[t] ?? t}</span>
                        <div className="flex-1"><ProgressBar pct={pct} color="#ff5a5a" h={12} /></div>
                        <span className="font-pixel text-[8px] text-[#ff9a9a] w-24 text-right whitespace-nowrap">{pct}% salah</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============ SOAL ============ */}
        {tab === 'soal' && (
          <div className="space-y-3 anim-slideup">
            <div className="ppanel-dark p-3 flex gap-2 flex-wrap items-center">
              <input className="pfield pfield-dark px-3 py-2 text-sm flex-1 min-w-[140px]" placeholder="🔍 Cari soal…" value={search} onChange={e => setSearch(e.target.value)} />
              <select className="pfield pfield-dark px-2 py-2 text-sm" value={fGrade} onChange={e => setFGrade(e.target.value)}>
                <option value="all">Semua Kelas</option>{[4, 5, 6].map(g => <option key={g} value={g}>Kelas {g}</option>)}
              </select>
              <select className="pfield pfield-dark px-2 py-2 text-sm max-w-[180px]" value={fTopic} onChange={e => setFTopic(e.target.value)}>
                <option value="all">Semua Materi</option>
                {TOPIC_GROUPS.map(g => <optgroup key={g.label} label={g.label}>{g.topics.map(t => <option key={t} value={t}>{TOPIC_LABELS[t]}</option>)}</optgroup>)}
              </select>
              <PButton color="green" className="px-4 py-2.5 text-[9px]" onClick={() => { setEditing(null); setFormOpen(true); }}>➕ TAMBAH SOAL</PButton>
            </div>
            <p className="text-cream/50 text-xs font-bold px-1">
              {filtered.length} soal ditampilkan · {save.bank.length} total di bank. Soal bank diprioritaskan masuk level sesuai materi & kelas; kekurangannya diisi generator soal otomatis yang selalu sesuai kurikulum.
            </p>
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {filtered.map(q => (
                <div key={q.id} className="ppanel px-3 py-2.5 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-ink text-sm truncate">{q.prompt}</p>
                    <div className="flex gap-1.5 flex-wrap mt-1">
                      <span className="pchip bg-[#7b4fd0] text-white px-1.5 py-0.5 text-[7px]">{TYPE_LABEL[q.type]}</span>
                      <span className="pchip bg-[#1273c4] text-white px-1.5 py-0.5 text-[7px]">Kelas {q.grade}</span>
                      <span className="pchip bg-[#1e7a30] text-white px-1.5 py-0.5 text-[7px]">{TOPIC_LABELS[q.topic] ?? q.topic}</span>
                      <span className="pchip bg-[#b07800] text-white px-1.5 py-0.5 text-[7px]">{'🔥'.repeat(q.difficulty)}</span>
                      <span className="pchip bg-[#241b3a] text-cream px-1.5 py-0.5 text-[7px]">{q.source ?? 'guru'}</span>
                      <span className="text-[10px] font-bold text-ink/40 self-center">Kunci: {questionAnswerText(q).slice(0, 40)}</span>
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button className="pchip w-8 h-8 justify-center bg-[#38b6ff] text-white text-xs" title="Edit" onClick={() => { setEditing(q); setFormOpen(true); }}>✎</button>
                    <button className="pchip w-8 h-8 justify-center bg-[#9a6cf0] text-white text-xs" title="Duplikasi" onClick={() => { duplicateQuestion(q.id); toast({ icon: '⧉', title: 'Soal diduplikasi' }); }}>⧉</button>
                    <button className="pchip w-8 h-8 justify-center bg-[#ff5a5a] text-white text-xs" title="Hapus" onClick={() => setDelId(q.id)}>🗑</button>
                  </div>
                </div>
              ))}
              {filtered.length === 0 && <div className="ppanel p-5 text-center font-bold text-ink/50">Tidak ada soal yang cocok dengan filter.</div>}
            </div>
          </div>
        )}

        {/* ============ LEVEL ============ */}
        {tab === 'level' && (
          <div className="space-y-3 anim-slideup">
            <div className="ppanel-dark p-3 flex gap-2 flex-wrap items-center">
              <select className="pfield pfield-dark px-3 py-2 text-sm" value={lvWorld} onChange={e => setLvWorld(Number(e.target.value))}>
                {WORLDS.map(w => <option key={w.id} value={w.id}>{w.id}. {w.name}</option>)}
              </select>
              <PButton color="green" className="px-4 py-2.5 text-[9px]" onClick={() => setAddLvOpen(true)}>➕ TAMBAH LEVEL</PButton>
              <span className="text-cream/50 text-xs font-bold ml-auto">Perubahan langsung tersimpan & berlaku ⚡</span>
            </div>
            <div className="space-y-2">
              {levels.map((l, pos) => {
                const key = levelKey(lvWorld, l.index);
                const o = save.overrides[key] ?? {};
                return (
                  <div key={key} className="ppanel p-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="pchip bg-[#241b3a] text-[#ffd76a] w-9 h-9 justify-center text-[10px]">{pos + 1}</span>
                      <div className="flex flex-col gap-0.5">
                        <button className="text-[10px] font-black text-ink/60 hover:text-ink disabled:opacity-20" disabled={pos === 0} onClick={() => {
                          const prev = levels[pos - 1];
                          const co = save.overrides[levelKey(lvWorld, prev.index)]?.order ?? prev.index;
                          const lo = o.order ?? l.index;
                          setOverride(levelKey(lvWorld, prev.index), { order: lo });
                          setOverride(key, { order: co });
                        }}>▲ naik</button>
                        <button className="text-[10px] font-black text-ink/60 hover:text-ink disabled:opacity-20" disabled={pos === levels.length - 1} onClick={() => {
                          const next = levels[pos + 1];
                          const co = save.overrides[levelKey(lvWorld, next.index)]?.order ?? next.index;
                          const lo = o.order ?? l.index;
                          setOverride(levelKey(lvWorld, next.index), { order: lo });
                          setOverride(key, { order: co });
                        }}>▼ turun</button>
                      </div>
                      <input className="pfield px-2 py-1.5 text-sm font-extrabold flex-1 min-w-[140px]" value={l.name} onChange={e => setOverride(key, { name: e.target.value })} />
                      {l.isBoss && <span className="pchip bg-[#c22a2a] text-white px-2 py-1 text-[7px]">👹 {l.bossName}</span>}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-2 items-end">
                      <label className="text-[10px] font-bold text-ink/50">Jumlah soal
                        <input type="number" min={3} max={20} className="pfield w-full px-2 py-1.5 text-sm" value={l.count} onChange={e => setOverride(key, { count: Number(e.target.value) })} /></label>
                      <label className="text-[10px] font-bold text-ink/50">Target 3★ (%)
                        <input type="number" min={50} max={100} className="pfield w-full px-2 py-1.5 text-sm" value={o.targetPct ?? 100} onChange={e => setOverride(key, { targetPct: Number(e.target.value) })} /></label>
                      <label className="text-[10px] font-bold text-ink/50">Hadiah XP
                        <input type="number" min={0} className="pfield w-full px-2 py-1.5 text-sm" value={l.rewardXp} onChange={e => setOverride(key, { rewardXp: Number(e.target.value) })} /></label>
                      <label className="text-[10px] font-bold text-ink/50">Hadiah koin
                        <input type="number" min={0} className="pfield w-full px-2 py-1.5 text-sm" value={l.rewardCoins} onChange={e => setOverride(key, { rewardCoins: Number(e.target.value) })} /></label>
                      {l.isBoss && (
                        <label className="text-[10px] font-bold text-ink/50">HP Boss
                          <input type="number" min={20} className="pfield w-full px-2 py-1.5 text-sm" value={o.bossHp ?? save.settings.bossHp} onChange={e => setOverride(key, { bossHp: Number(e.target.value) })} /></label>
                      )}
                      <label className="flex items-center gap-1.5 text-[10px] font-bold text-ink/60 pb-2">
                        <input type="checkbox" className="w-4 h-4 accent-[#c22a2a]" checked={!!o.locked} onChange={e => setOverride(key, { locked: e.target.checked })} /> Kunci 🔒
                      </label>
                      <label className="flex items-center gap-1.5 text-[10px] font-bold text-ink/60 pb-2">
                        <input type="checkbox" className="w-4 h-4 accent-[#1e7a30]" checked={!!o.unlocked} onChange={e => setOverride(key, { unlocked: e.target.checked })} /> Buka paksa 🔓
                      </label>
                    </div>
                    <p className="text-[10px] font-bold text-ink/40 mt-1">Materi: {l.topics.map(t => TOPIC_LABELS[t] ?? t).join(', ')} · Kelas target {l.grade}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============ IO ============ */}
        {tab === 'io' && (
          <div className="grid md:grid-cols-2 gap-4 anim-slideup">
            <div className="ppanel p-5">
              <h3 className="font-pixel text-[10px] text-ink mb-2">📥 IMPORT SOAL</h3>
              <p className="text-sm font-bold text-ink/60 mb-3">Format yang didukung: <b>Excel (.xlsx / .xls)</b>, <b>CSV</b>, dan <b>JSON</b>. Untuk Excel, gunakan template resmi agar kolom terbaca otomatis (nama materi boleh ditulis dalam bentuk teks, mis. "Pecahan Biasa").</p>
              <div className="flex flex-col gap-2">
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.json" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ''; }} />
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <PButton color="green" className="w-full py-3 text-[10px]" onClick={() => fileRef.current?.click()}>📂 UNGGAH EXCEL / CSV / JSON</PButton>
                  <PButton color="purple" className="px-3 py-3 text-[9px]" title="Tempel tabel dari Excel / Google Sheets" onClick={() => { setPasteText(''); setPasteOpen(true); }}>📋 TEMPEL</PButton>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <PButton color="gold" className="py-2.5 text-[8px]" onClick={() => startDownload(templateXlsxPayload, 'Template Excel disiapkan')}>⬇ TEMPLATE EXCEL</PButton>
                  <PButton color="slate" className="py-2.5 text-[8px]" onClick={() => startDownload(() => textPayload('template-soal.csv', templateRowsTSV().replace(/\t/g, ','), 'csv', templateRowsTSV()), 'Template CSV disiapkan')}>⬇ TEMPLATE CSV</PButton>
                </div>
                <PButton color="slate" className="w-full py-2.5 text-[8px]" onClick={() => startDownload(() => textPayload('template-soal.json', JSON.stringify(save.bank.slice(0, 3), null, 2), 'json'), 'Template JSON disiapkan')}>⬇ TEMPLATE JSON</PButton>
              </div>
              <div className="mt-3 rounded-lg border-[3px] border-ink/25 bg-white/70 p-2.5">
                <div className="font-pixel text-[8px] text-ink/60 mb-1">RULES KOLOM "answer"</div>
                <ul className="text-[11px] font-bold text-ink/60 space-y-0.5">
                  <li>• Pilihan Ganda → A / B / C / D (atau tulis teks jawabannya)</li>
                  <li>• Isian → angka: 7003 · 1,25 · 3/4</li>
                  <li>• Benar/Salah → BENAR atau SALAH</li>
                  <li>• Urutkan → 1/8|1/4|1/2 (urutan benar)</li>
                  <li>• Pasangkan → 1/2=0,5|1/4=25%</li>
                </ul>
              </div>
            </div>
            <div className="ppanel p-5">
              <h3 className="font-pixel text-[10px] text-ink mb-3">📤 EXPORT SOAL</h3>
              <p className="text-sm font-bold text-ink/60 mb-3">Unduh seluruh bank soal ({save.bank.length} soal) untuk dibagikan ke perangkat lain.</p>
              <PButton color="green" className="w-full py-3 text-[10px] mb-2" onClick={() => startDownload(() => bankXlsxPayload(save.bank), 'Bank soal diexport (Excel)')}>⬇ EXPORT EXCEL (.XLSX)</PButton>
              <PButton color="green" className="w-full py-3 text-[10px] mb-2" onClick={() => startDownload(() => textPayload('pixel-math-soal.json', JSON.stringify(save.bank, null, 2), 'json'), 'Bank soal diexport (JSON)')}>⬇ EXPORT JSON</PButton>
              <PButton color="green" className="w-full py-3 text-[10px]" onClick={() => startDownload(() => textPayload('pixel-math-soal.csv', bankToCSV(save.bank), 'csv', bankRowsTSV(save.bank)), 'Bank soal diexport (CSV)')}>⬇ EXPORT CSV</PButton>
            </div>
            <div className="ppanel-dark p-5">
              <h3 className="font-pixel text-[10px] text-[#ffd76a] mb-3">💾 BACKUP DATA</h3>
              <p className="text-sm font-bold text-cream/60 mb-3">Backup lengkap: pemain, progres, soal, level, dan pengaturan.</p>
              <PButton color="gold" className="w-full py-3 text-[10px]" onClick={() => startDownload(() => textPayload('pixel-math-backup.json', JSON.stringify(save, null, 2), 'json'), 'Backup disiapkan')}>⬇ DOWNLOAD BACKUP</PButton>
            </div>
            <div className="ppanel-dark p-5">
              <h3 className="font-pixel text-[10px] text-[#ff9a9a] mb-3">♻️ RESTORE DATA</h3>
              <p className="text-sm font-bold text-cream/60 mb-3">Pulihkan dari file backup. Data saat ini akan <b>diganti seluruhnya</b>.</p>
              <input ref={restoreRef} type="file" accept=".json" className="hidden" onChange={async e => {
                const f = e.target.files?.[0]; e.target.value = '';
                if (!f) return;
                try { const d = JSON.parse(await f.text()); if (d?.v === 1 && Array.isArray(d.players)) setRestorePending(d); else toast({ icon: '⚠️', title: 'File backup tidak valid' }); }
                catch { toast({ icon: '⚠️', title: 'Gagal membaca file' }); }
              }} />
              <PButton color="red" className="w-full py-3 text-[10px] mb-2" onClick={() => restoreRef.current?.click()}>📂 PILIH FILE BACKUP</PButton>
              <button className="text-xs font-bold text-[#ff9a9a] underline" onClick={() => setResetOpen(true)}>⚠ Reset SEMUA data aplikasi</button>
            </div>
          </div>
        )}

        {/* ============ SETTINGS ============ */}
        {tab === 'set' && (
          <div className="ppanel p-5 anim-slideup max-w-2xl">
            <h3 className="font-pixel text-[10px] text-ink mb-4">⚙️ PENGATURAN PERMAINAN</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {([
                ['timePerQ', '⏱ Durasi soal biasa (detik)', 10, 180, 5],
                ['bossTimePerQ', '⏱ Durasi soal boss (detik)', 10, 180, 5],
                ['playerHp', '❤ HP pemain', 20, 500, 10],
                ['bossHp', '👹 HP boss', 20, 1000, 10],
                ['wrongDamage', '💥 Damage jawaban salah', 5, 100, 5],
              ] as const).map(([k, label, min, max, step]) => (
                <label key={k} className="block">
                  <span className="font-bold text-sm text-ink/70 flex justify-between">{label}<b className="text-[#7b4fd0]">{save.settings[k]}</b></span>
                  <input type="range" min={min} max={max} step={step} value={save.settings[k]} className="w-full accent-[#7b4fd0]" onChange={e => setSettings({ [k]: Number(e.target.value) })} />
                </label>
              ))}
              {([
                ['xpMult', '✨ Pengali XP', 0.5, 5, 0.5],
                ['coinMult', '🪙 Pengali koin', 0.5, 5, 0.5],
              ] as const).map(([k, label, min, max, step]) => (
                <label key={k} className="block">
                  <span className="font-bold text-sm text-ink/70 flex justify-between">{label}<b className="text-[#b07800]">×{save.settings[k]}</b></span>
                  <input type="range" min={min} max={max} step={step} value={save.settings[k]} className="w-full accent-[#ffc93c]" onChange={e => setSettings({ [k]: Number(e.target.value) })} />
                </label>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-3 flex-wrap">
              <StatChip icon="✔" value="Tersimpan otomatis & langsung berlaku" bg="#1e7a30" />
              <PButton color="slate" className="px-4 py-2.5 text-[8px] ml-auto" onClick={() => { setSettings({ ...DEFAULT_SETTINGS, volume: save.settings.volume, muted: save.settings.muted }); toast({ icon: '↺', title: 'Pengaturan kembali ke default' }); }}>↺ DEFAULT</PButton>
            </div>
          </div>
        )}
        </div>
        </div>
      </div>

      <DownloadDialog payload={dl} onClose={() => setDl(null)} />
      <Modal open={pasteOpen} onClose={() => setPasteOpen(false)} wide>
        <h3 className="font-pixel text-xs text-center mb-2">📋 TEMPEL DATA SOAL</h3>
        <p className="text-sm font-bold text-ink/60 mb-3 text-center">Blok tabel di Excel / Google Sheets (termasuk baris judul kolom), salin, lalu tempel di sini. Teks CSV, TSV, atau JSON juga diterima.</p>
        <textarea className="pfield w-full h-52 px-3 py-2 text-[12px] font-mono" placeholder={'type\tgrade\ttopic\tdifficulty\tprompt\tchoiceA\t…\nPilihan Ganda\t4\tPenjumlahan\t1\tHasil 12 + 8 = …\t18\t20\t22\t24\tB\tPembahasan…'} value={pasteText} onChange={e => setPasteText(e.target.value)} autoFocus />
        <div className="flex gap-2 mt-3">
          <PButton color="green" className="flex-1 py-3 text-[10px]" disabled={!pasteText.trim()} onClick={() => { try { applyImport(importFromText(pasteText)); setPasteOpen(false); } catch { toast({ icon: '⚠️', title: 'Teks tidak terbaca', desc: 'Pastikan ada baris judul kolom (prompt & answer).' }); } }}>📥 IMPOR DARI TEKS</PButton>
          <PButton color="slate" className="px-5 py-3 text-[10px]" onClick={() => setPasteOpen(false)}>BATAL</PButton>
        </div>
      </Modal>
      <Modal open={!!importReport} onClose={() => setImportReport(null)} wide>
        <h3 className="font-pixel text-xs text-center mb-3">📋 LAPORAN IMPORT</h3>
        {importReport && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border-[3px] border-ink bg-[#e2ffe6] p-2"><div className="font-logo text-2xl text-[#1e7a30]">{importReport.questions.length}</div><div className="text-[11px] font-bold text-ink/60">Berhasil</div></div>
              <div className="rounded-lg border-[3px] border-ink bg-[#ffe4e4] p-2"><div className="font-logo text-2xl text-[#c22a2a]">{importReport.errors.length}</div><div className="text-[11px] font-bold text-ink/60">Ditolak</div></div>
              <div className="rounded-lg border-[3px] border-ink bg-white p-2"><div className="font-logo text-2xl text-ink">{importReport.total}</div><div className="text-[11px] font-bold text-ink/60">Baris dibaca</div></div>
            </div>
            {importReport.questions.length > 0 && (
              <div className="rounded-lg border-[3px] border-[#1e7a30] bg-[#f2fff4] p-2 max-h-32 overflow-y-auto">
                {importReport.questions.slice(0, 20).map(q => <p key={q.id} className="text-[12px] font-bold text-ink/70 truncate">✔ [{TYPE_LABEL[q.type]} · Kelas {q.grade}] {q.prompt}</p>)}
              </div>
            )}
            {importReport.errors.length > 0 && (
              <div className="rounded-lg border-[3px] border-[#c22a2a] bg-[#fff4f4] p-2 max-h-44 overflow-y-auto">
                <div className="font-pixel text-[8px] text-[#c22a2a] mb-1">PERBAIKI BARIS BERIKUT</div>
                {importReport.errors.slice(0, 40).map((e, i) => <p key={i} className="text-[12px] font-bold text-ink/70"><b className="text-[#c22a2a]">Baris {e.row}:</b> {e.reason}</p>)}
              </div>
            )}
            <PButton color="green" className="w-full py-3 text-[10px]" onClick={() => setImportReport(null)}>SELESAI</PButton>
          </div>
        )}
      </Modal>
      {formOpen && <QuestionForm initial={editing} onClose={() => setFormOpen(false)} onSave={q => { upsertQuestion(q); setFormOpen(false); audio.sfx('correct'); toast({ icon: '💾', title: 'Soal disimpan', desc: 'Langsung dipakai di level terkait.' }); }} />}
      <ConfirmModal open={!!delId} title="Hapus soal ini?" desc="Soal akan dihapus dari bank. Level tetap memiliki soal dari generator." yes="YA, HAPUS"
        onYes={() => { if (delId) { deleteQuestion(delId); toast({ icon: '🗑', title: 'Soal dihapus' }); } setDelId(null); }} onNo={() => setDelId(null)} />
      <ConfirmModal open={!!restorePending} title="Restore backup?" desc="Seluruh data saat ini (pemain, progres, soal) akan diganti dengan isi backup." yes="YA, RESTORE"
        onYes={() => { if (restorePending && replaceSave(restorePending)) toast({ icon: '♻️', title: 'Data berhasil direstore!' }); setRestorePending(null); }} onNo={() => setRestorePending(null)} />
      <ConfirmModal open={resetOpen} title="Reset semua data?" desc="Semua pemain, progres, soal guru, dan pengaturan kembali ke kondisi awal." yes="YA, RESET SEMUA"
        onYes={() => { resetAll(); setResetOpen(false); toast({ icon: '↺', title: 'Aplikasi direset total' }); }} onNo={() => setResetOpen(false)} />

      <Modal open={addLvOpen} onClose={() => setAddLvOpen(false)}>
        <h3 className="font-pixel text-xs text-center mb-4">➕ LEVEL BARU — {WORLDS[lvWorld - 1].name}</h3>
        <input className="pfield w-full px-3 py-2.5 mb-3" placeholder="Nama level" value={newLv.name} onChange={e => setNewLv({ ...newLv, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-2 mb-3">
          <select className="pfield px-2 py-2 text-sm" value={newLv.topic} onChange={e => setNewLv({ ...newLv, topic: e.target.value })}>
            {TOPIC_GROUPS.map(g => <optgroup key={g.label} label={g.label}>{g.topics.map(t => <option key={t} value={t}>{TOPIC_LABELS[t]}</option>)}</optgroup>)}
          </select>
          <select className="pfield px-2 py-2 text-sm" value={newLv.grade} onChange={e => setNewLv({ ...newLv, grade: Number(e.target.value) as Grade })}>
            {[4, 5, 6].map(g => <option key={g} value={g}>Kelas {g}</option>)}
          </select>
          <label className="text-xs font-bold text-ink/60">Jumlah soal
            <input type="number" min={3} max={20} className="pfield w-full px-2 py-2" value={newLv.count} onChange={e => setNewLv({ ...newLv, count: Number(e.target.value) })} /></label>
          <label className="flex items-end gap-2 text-xs font-bold text-ink/60 pb-2">
            <input type="checkbox" className="w-4 h-4 accent-[#c22a2a]" checked={newLv.isBoss} onChange={e => setNewLv({ ...newLv, isBoss: e.target.checked })} /> Boss battle 👹
          </label>
        </div>
        <PButton color="green" className="w-full py-3 text-[10px]" disabled={!newLv.name.trim()} onClick={() => {
          const maxIdx = Math.max(...BASE_LEVELS.filter(l => l.world === lvWorld).map(l => l.index), ...save.extraLevels.filter(l => l.world === lvWorld).map(l => l.index));
          const lv: LevelDef = {
            world: lvWorld, index: maxIdx + 1, name: newLv.name.trim(), topics: [newLv.topic], grade: newLv.grade,
            count: Math.max(3, Math.min(20, newLv.count)), isBoss: newLv.isBoss, bossName: newLv.isBoss ? newLv.name.trim() : undefined,
            mission: `Tantangan tambahan dari gurumu: ${newLv.name.trim()}!`, rewardXp: 60, rewardCoins: 50,
          };
          addExtraLevel(lv); setAddLvOpen(false); setNewLv({ name: '', topic: 'add', count: 5, grade: 4, isBoss: false });
          audio.sfx('levelup'); toast({ icon: '🗺️', title: 'Level baru ditambahkan!', desc: `${lv.name} muncul di akhir dunia ${lvWorld}.` });
        }}>✔ TAMBAH LEVEL</PButton>
      </Modal>
    </div>
  );
}