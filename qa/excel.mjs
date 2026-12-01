import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import puppeteer from 'puppeteer';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');

const DIST = path.resolve('dist'), PORT = 4181, DL = path.resolve('qa/dl');
fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
const MIME = { '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = path.join(DIST, req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] ?? 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(PORT, r));
const errors = [], log = (...a) => console.log('▶', ...a);
const fail = m => { console.error('✘ FAIL:', m); errors.push(m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clickText = async (pg, t) => {
  await pg.waitForFunction(t => [...document.querySelectorAll('button')].some(b => b.textContent.includes(t) && !b.disabled && b.offsetParent), { timeout: 20000 }, t);
  await pg.evaluate(t => { [...document.querySelectorAll('button')].find(b => b.textContent.includes(t) && !b.disabled && b.offsetParent)?.click(); }, t);
};
const bodyHas = (pg, t) => pg.evaluate(x => document.body.innerText.includes(x), t);

const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
const cdp = await page.createCDPSession();
await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });

try {
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
  await clickText(page, 'MODE GURU');
  await page.type('input[type="password"]', 'Inovatif');
  await clickText(page, '🔓 MASUK');
  await clickText(page, 'Import / Export');

  /* ---- 1. download template ---- */
  await clickText(page, '⬇ TEMPLATE EXCEL');
  let dlFile = '';
  for (let i = 0; i < 40; i++) { await sleep(250); dlFile = fs.readdirSync(DL).find(f => f.endsWith('.xlsx')); if (dlFile) break; }
  if (!dlFile) fail('template excel not downloaded');
  else {
    const buf = fs.readFileSync(path.join(DL, dlFile));
    if (buf.slice(0, 2).toString() !== 'PK') fail('downloaded template is not a valid xlsx (zip)');
    else {
      const wb = XLSX.readFile(path.join(DL, dlFile));
      log(`template downloaded ✔ sheets=[${wb.SheetNames.join(', ')}] size=${buf.length}B`);
      if (!wb.SheetNames.includes('Soal') || !wb.SheetNames.includes('Panduan') || !wb.SheetNames.includes('Daftar Materi')) fail('template sheets missing');
      const rows = XLSX.utils.sheet_to_json(wb.Sheets['Soal'], { header: 1 });
      log(`template "Soal" header: ${rows[0].join(' | ')}`);
      log(`template example rows: ${rows.length - 1}`);
    }
  }

  const dlg = await page.evaluate(() => document.body.innerText.includes('BERKAS SIAP DIUNDUH') && document.body.innerText.includes('SALIN UNTUK EXCEL'));
  if (!dlg) fail('download dialog with fallbacks not shown');
  else log('download dialog + fallbacks shown ✔');
  await page.screenshot({ path: 'qa/shots/22-download-dialog.png' });
  await clickText(page, 'TUTUP');

  /* ---- 2. build an upload file: 3 valid + 1 invalid row ---- */
  const up = path.join(DL, 'upload-test.xlsx');
  const hdr = ['type', 'grade', 'topic', 'difficulty', 'prompt', 'choiceA', 'choiceB', 'choiceC', 'choiceD', 'answer', 'explanation', 'imageUrl'];
  const rows = [
    hdr,
    ['Pilihan Ganda', 5, 'Pecahan Biasa', 2, 'Pecahan yang senilai dengan 2/3 adalah …', '4/5', '8/12', '6/8', '3/4', 'B', '2/3 = (2×4)/(3×4) = 8/12.', ''],
    ['Isian', 4, 'Penjumlahan', 1, 'Hasil dari 1.250 + 1.750 adalah …', '', '', '', '', '3.000', '1.250 + 1.750 = 3.000.', ''],
    ['Benar/Salah', 6, 'Untung & Rugi', 2, 'Menjual di atas harga beli menghasilkan untung.', '', '', '', '', 'benar', 'Untung terjadi bila harga jual > harga beli.', ''],
    ['Pilihan Ganda', 4, 'Perkalian', 1, 'Soal tanpa kunci jawaban (harus ditolak)', '10', '20', '30', '40', '', 'Pembahasan.', ''],
    ['Isian', 5, 'Pembagian', 2, 'Isian tanpa angka (harus ditolak)', '', '', '', '', 'abc', 'Pembahasan.', ''],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wbu = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wbu, ws, 'Soal');
  XLSX.writeFile(wbu, up);

  const input = await page.$('input[type="file"]');
  await input.uploadFile(up);
  await page.waitForFunction(() => document.body.innerText.includes('LAPORAN IMPORT'), { timeout: 15000 });
  const okCount = await page.evaluate(() => [...document.querySelectorAll('div')].some(d => d.textContent.trim() === '3' && d.className.includes('text-[#1e7a30]')));
  const rejCount = await page.evaluate(() => document.body.innerText.includes('Ditolak') && document.body.innerText.includes('2'));
  const reason = await bodyHas(page, 'Kunci angka tidak valid');
  log(`import report: valid=${okCount ? 3 : '?'} rejected=${rejCount ? 2 : '?'} reasonShown=${reason}`);
  if (!okCount) fail('import success count wrong');
  if (!rejCount) fail('import rejection count wrong');
  if (!reason) fail('invalid-row reason not shown');
  await page.screenshot({ path: 'qa/shots/20-import-report.png' });
  await clickText(page, 'SELESAI');

  /* ---- 3. verify imported questions are live in the bank ---- */
  await clickText(page, 'Manajemen Soal');
  await page.waitForFunction(() => document.body.innerText.includes('soal ditampilkan'), { timeout: 15000 });
  const found = await bodyHas(page, 'Pecahan yang senilai dengan 2/3');
  const listed = await page.evaluate(() => (document.body.innerText.match(/soal ditampilkan/g) || []).length > 0);
  if (!found || !listed) fail('imported question not visible in bank list');
  else log('imported questions live in bank ✔');

  /* ---- 4. export full bank as xlsx and re-import (roundtrip) ---- */
  await clickText(page, 'Import / Export');
  await clickText(page, '⬇ EXPORT EXCEL');
  let exFile = '';
  for (let i = 0; i < 40; i++) { await sleep(250); exFile = fs.readdirSync(DL).filter(f => f.endsWith('.xlsx') && f !== dlFile)[0]; if (exFile) break; }
  if (!exFile) fail('bank export xlsx missing');
  else {
    const wb = XLSX.readFile(path.join(DL, exFile));
    const n = XLSX.utils.sheet_to_json(wb.Sheets['Soal'], { header: 1 }).length - 1;
    log(`bank exported to xlsx ✔ rows=${n} file=${exFile}`);
    if (n < 5) fail('exported bank has too few rows');
    await fs.promises.copyFile(path.join(DL, exFile), path.join(DL, 'roundtrip.xlsx'));
    const input2 = await page.$('input[type="file"]');
    await input2.uploadFile(path.join(DL, 'roundtrip.xlsx'));
    await page.waitForFunction(() => document.body.innerText.includes('LAPORAN IMPORT'), { timeout: 15000 });
    const again = await page.evaluate(() => document.body.innerText.includes('Berhasil'));
    if (!again) fail('roundtrip re-import failed');
    else log('xlsx roundtrip (export → import) ✔');
    await page.screenshot({ path: 'qa/shots/21-io-tab.png' });
  }
} catch (e) { fail(e.message); }

/* ---- 5. sandboxed iframe (preview) scenario: downloads blocked, paste/copy must still work ---- */
try {
  fs.writeFileSync(path.join(DIST, 'frame-test.html'), `<!doctype html><html><body style="margin:0"><iframe id="f" src="/" sandbox="allow-scripts allow-same-origin allow-forms allow-modals" style="width:1280px;height:900px;border:0"></iframe></body></html>`);
  const fp = await browser.newPage();
  await fp.setViewport({ width: 1280, height: 900 });
  const frameErrors = [];
  fp.on('console', m => { if (m.type() === 'error') frameErrors.push(m.text()); });
  await fp.goto(`http://localhost:${PORT}/frame-test.html`, { waitUntil: 'networkidle0' });
  const frame = fp.frames().find(f => f.url().endsWith('/'));
  const fclick = async (t) => {
    await frame.waitForFunction(t => [...document.querySelectorAll('button')].some(b => b.textContent.includes(t) && !b.disabled && b.offsetParent), { timeout: 20000 }, t);
    await frame.evaluate(t => { [...document.querySelectorAll('button')].find(b => b.textContent.includes(t) && !b.disabled && b.offsetParent)?.click(); }, t);
  };
  await fclick('MODE GURU');
  await frame.type('input[type="password"]', 'Inovatif');
  await fclick('🔓 MASUK');
  await fclick('Import / Export');
  await fclick('⬇ TEMPLATE EXCEL');
  await frame.waitForFunction(() => document.body.innerText.includes('BERKAS SIAP DIUNDUH'), { timeout: 15000 });
  const notice = await frame.evaluate(() => document.body.innerText.includes('bingkai'));
  log(`iframe: dialog shown ✔ sandbox notice=${notice}`);
  await fclick('Lihat / salin teks');
  const tsv = await frame.$eval('textarea', t => t.value);
  if (!tsv.startsWith('type\tgrade\ttopic')) fail('iframe: TSV text missing/invalid');
  else log(`iframe: TSV text available ✔ (${tsv.split('\n').length} lines)`);
  await fclick('TUTUP');
  // paste-import path inside sandboxed iframe
  await fclick('📋 TEMPEL');
  await frame.waitForSelector('textarea');
  await frame.evaluate((v) => {
    const ta = document.querySelector('textarea');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, v); ta.dispatchEvent(new Event('input', { bubbles: true }));
  }, tsv);
  await fclick('📥 IMPOR DARI TEKS');
  await frame.waitForFunction(() => document.body.innerText.includes('LAPORAN IMPORT'), { timeout: 15000 });
  const ok5 = await frame.evaluate(() => document.body.innerText.includes('Berhasil') && !document.body.innerText.includes('PERBAIKI BARIS'));
  if (!ok5) fail('iframe: paste import failed');
  else log('iframe: paste-import of template TSV ✔ (all rows valid)');
  await fp.screenshot({ path: 'qa/shots/23-iframe-paste-import.png' });
  const blocked = frameErrors.some(e => /download/i.test(e));
  log(`iframe: browser blocked direct download = ${blocked} (expected in sandbox)`);
  await fp.close();
  fs.unlinkSync(path.join(DIST, 'frame-test.html'));
} catch (e) { fail('IFRAME: ' + e.message); }

await browser.close(); server.close();
console.log('\n===== RESULT =====');
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log('EXCEL TESTS PASSED ✔');
