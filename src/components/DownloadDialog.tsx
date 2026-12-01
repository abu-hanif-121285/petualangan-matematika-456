import { useEffect, useState } from 'react';
import type { SavePayload } from '../game/io';
import { MIME, copyText, inIframe } from '../game/io';
import { Modal, PButton } from './PixelUI';

type PickerWindow = Window & {
  showSaveFilePicker?: (opts: { suggestedName?: string; types?: { description: string; accept: Record<string, string[]> }[] }) => Promise<{ createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }> }>;
};

const EXT: Record<string, string> = { xlsx: '.xlsx', csv: '.csv', json: '.json' };

export default function DownloadDialog({ payload, onClose }: { payload: (SavePayload & { url: string }) | null; onClose: () => void }) {
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [showText, setShowText] = useState(false);

  useEffect(() => { setMsg(''); setCopied(false); setShowText(false); }, [payload?.url]);
  useEffect(() => () => { if (payload?.url) setTimeout(() => URL.revokeObjectURL(payload.url), 60000); }, [payload?.url]);

  if (!payload) return null;
  const w = window as PickerWindow;
  const canPicker = typeof w.showSaveFilePicker === 'function';
  const file = typeof File !== 'undefined' ? new File([payload.blob], payload.name, { type: MIME[payload.kind] }) : null;
  const canShare = !!file && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  const framed = inIframe();
  const sizeKb = (payload.blob.size / 1024).toFixed(1);
  const isTable = payload.kind !== 'json';

  const pick = async () => {
    try {
      const h = await w.showSaveFilePicker!({ suggestedName: payload.name, types: [{ description: payload.kind.toUpperCase(), accept: { [MIME[payload.kind].split(';')[0]]: [EXT[payload.kind]] } }] });
      const ws = await h.createWritable(); await ws.write(payload.blob); await ws.close();
      setMsg('✔ Berkas berhasil disimpan!');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setMsg('Browser memblokir dialog simpan di mode ini. Coba cara lain di bawah.');
    }
  };
  const share = async () => {
    try { await navigator.share({ files: [file!], title: payload.name }); setMsg('✔ Berkas dibagikan / disimpan.'); }
    catch (e) { if ((e as Error).name !== 'AbortError') setMsg('Berbagi berkas tidak tersedia di sini.'); }
  };
  const openTab = () => {
    const win = window.open(payload.url, '_blank');
    setMsg(win ? 'Tab baru dibuka — simpan berkas dari sana.' : 'Pop-up diblokir browser. Gunakan "Salin untuk Excel".');
  };
  const copy = async () => {
    const ok = await copyText(payload.text ?? '');
    setCopied(ok);
    setMsg(ok ? '✔ Tersalin! Buka Excel → klik sel A1 → Tempel (Ctrl+V) → Simpan sebagai .xlsx.' : 'Penyalinan otomatis gagal — salin manual dari kotak teks di bawah.');
    if (!ok) setShowText(true);
  };

  return (
    <Modal open onClose={onClose} wide>
      <h3 className="font-pixel text-xs text-center mb-3">📥 BERKAS SIAP DIUNDUH</h3>
      <div className="flex items-center gap-2 flex-wrap justify-center mb-3">
        <span className="pchip bg-[#1c2a4a] text-[#ffd76a] px-3 py-1.5 text-[14px]">{payload.kind === 'xlsx' ? '📊' : payload.kind === 'csv' ? '📄' : '🧾'} {payload.name}</span>
        <span className="text-xs font-bold text-ink/50">{sizeKb} KB</span>
      </div>
      <p className="text-sm font-bold text-ink/70 text-center mb-3">
        Unduhan otomatis sudah dicoba — cek folder <b>Unduhan</b>. Jika berkas tidak muncul, pilih salah satu cara berikut:
      </p>
      {framed && (
        <div className="rounded-lg border-[3px] border-[#b07800] bg-[#fff6d6] p-2.5 mb-3 text-[12px] font-bold text-ink/75">
          ℹ️ Aplikasi sedang dibuka di dalam bingkai <i>preview</i>. Sebagian browser memblokir unduhan dari mode ini.
          Cara paling pasti: <b>Salin untuk Excel</b> → buka Excel → klik sel A1 → Tempel → Simpan sebagai .xlsx. Atau buka aplikasi di tab penuh.
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-2">
        <a href={payload.url} download={payload.name} className="pbtn pbtn-green py-3 text-[10px]" onClick={() => setMsg('Jika tidak ada respons, gunakan opsi lain di bawah.')}>💾 SIMPAN BERKAS</a>
        {canPicker && <PButton color="blue" className="py-3 text-[10px]" onClick={pick}>📁 PILIH FOLDER SIMPAN</PButton>}
        {canShare && <PButton color="purple" className="py-3 text-[10px]" onClick={share}>📤 BAGIKAN / SIMPAN KE PERANGKAT</PButton>}
        <PButton color="slate" className="py-3 text-[10px]" onClick={openTab}>🗗 BUKA DI TAB BARU</PButton>
        {payload.text && (
          <PButton color={copied ? 'green' : 'gold'} className="py-3 text-[10px] sm:col-span-2" onClick={copy}>
            {copied ? '✔ TERSALIN — TEMPEL DI EXCEL (CTRL+V)' : isTable ? '📋 SALIN UNTUK EXCEL (TEMPEL KE SEL A1)' : '📋 SALIN TEKS JSON'}
          </PButton>
        )}
      </div>
      {msg && <p className="mt-3 text-center text-sm font-extrabold text-[#1e7a30]">{msg}</p>}
      {payload.text && (
        <div className="mt-3">
          <button className="text-xs font-bold text-ink/50 underline" onClick={() => setShowText(v => !v)}>{showText ? '▲ Sembunyikan teks' : '▼ Lihat / salin teks secara manual'}</button>
          {showText && (
            <textarea
              readOnly
              className="pfield w-full mt-2 px-2 py-2 text-[11px] font-mono h-40"
              value={payload.text}
              onFocus={e => e.target.select()}
            />
          )}
        </div>
      )}
      <div className="mt-4 flex gap-2 justify-end">
        <PButton color="slate" className="px-5 py-2.5 text-[9px]" onClick={onClose}>TUTUP</PButton>
      </div>
    </Modal>
  );
}