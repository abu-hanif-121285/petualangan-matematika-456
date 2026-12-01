import { useGame } from '../game/store';
import { CREDIT, TOPIC_GROUPS, TOPIC_LABELS } from '../game/data';
import { RobotAvatar, ScreenHeader } from '../components/PixelUI';

export default function Info() {
  const { go } = useGame();
  return (
    <div className="min-h-screen bg-starfield pb-12">
      <div className="max-w-4xl mx-auto px-3 sm:px-5 pt-4">
        <ScreenHeader title="INFORMASI & KREDIT" onBack={() => go('home')} />

        <div className="ppanel p-6 text-center mb-5 anim-popin">
          <div className="flex justify-center gap-4 items-end mb-3">
            <RobotAvatar id="bolt" size={54} />
            <RobotAvatar id="robo" size={84} pose="victory" />
            <RobotAvatar id="pinky" size={54} />
          </div>
          <h2 className="font-pixel text-sm sm:text-lg text-[#ffd76a] pixel-outline-sm leading-relaxed">PIXEL MATH ADVENTURE</h2>
          <p className="font-extrabold text-ink/70 mt-2">Petualangan Menaklukkan Dunia Matematika</p>
          <div className="ptitle inline-block px-6 py-3 mt-4">
            <span className="font-pixel text-[9px] sm:text-[11px]">⭐ {CREDIT} ⭐</span>
          </div>
          <p className="text-xs font-bold text-ink/50 mt-3">Game edukasi matematika · Kelas 4, 5, 6 SD · Kurikulum Merdeka · v1.0</p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="ppanel-dark p-5 anim-slideup">
            <h3 className="font-pixel text-[10px] text-[#ffd76a] mb-3">🎮 CARA BERMAIN</h3>
            <ol className="space-y-2.5 text-sm font-bold text-cream/85 list-none">
              {[
                'Buat pemain (hingga 5 siswa), masukkan nama & pilih kelas.',
                'Jelajahi dunia: berjalan ← →, melompat ↑/Spasi, kumpulkan koin 🪙 dan hindari duri.',
                'Sentuh monster untuk memulai tantangan matematika. Jawaban benar = serangan laser! ⚡',
                'Jawaban salah mengurangi energi ❤ — baca pembahasan lalu coba lagi.',
                'Kalahkan semua musuh lalu buka peti harta 📦 untuk menyelesaikan level.',
                'Level 5 & 10 adalah BOSS BATTLE dengan 10 soal dan HP bar!',
                'Raih bintang ⭐, XP, koin, achievement, dan buka karakter robot baru.',
                'Progres tersimpan otomatis di perangkat ini. Selamat bertualang!',
              ].map((s, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="pchip bg-[#7b4fd0] text-white w-6 h-6 shrink-0 justify-center text-[9px]">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-5">
            <div className="ppanel p-5 anim-slideup" style={{ animationDelay: '.1s' }}>
              <h3 className="font-pixel text-[10px] text-ink mb-3">📚 CAKUPAN MATERI</h3>
              <div className="space-y-2.5">
                {TOPIC_GROUPS.map(g => (
                  <div key={g.label}>
                    <div className="font-pixel text-[8px] text-[#7b4fd0] mb-1">{g.label.toUpperCase()}</div>
                    <p className="text-xs font-bold text-ink/70 leading-relaxed">{g.topics.map(t => TOPIC_LABELS[t]).join(' · ')}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="ppanel-dark p-5 anim-slideup" style={{ animationDelay: '.18s' }}>
              <h3 className="font-pixel text-[10px] text-[#ffd76a] mb-2">🛠️ TEKNOLOGI</h3>
              <p className="text-xs font-bold text-cream/70 leading-relaxed">
                HTML5 Canvas · React · WebAudio chiptune · LocalStorage (progres tersimpan otomatis, tanpa internet setelah dimuat).
                Mendukung keyboard & layar sentuh (Android, tablet, laptop, desktop).
              </p>
              <p className="text-xs font-bold text-cream/50 mt-2">
                Mode Guru dilindungi kata sandi. Untuk penggunaan produksi multi-perangkat, gunakan autentikasi &amp; validasi server.
              </p>
              <div className="mt-3 rounded-lg border-2 border-[#7b4fd0]/60 bg-[#1c1236] p-3">
                <div className="font-pixel text-[8px] text-[#ffd76a] mb-1">📊 TEMPLATE SOAL EXCEL</div>
                <p className="text-xs font-bold text-cream/60 leading-relaxed">
                  Guru dapat mengunduh template <b>.xlsx</b> (sheet Soal · Panduan · Daftar Materi), mengisinya di Excel/WPS/LibreOffice, lalu mengunggahnya kembali.
                  Format CSV dan JSON juga didukung. Setiap baris divalidasi: soal tanpa kunci jawaban yang valid akan dilaporkan per baris dan tidak dimasukkan.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}