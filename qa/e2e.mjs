import http from 'http';
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer';

const DIST = path.resolve('dist');
const PORT = 4173;
const MIME = { '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  let p = path.join(DIST, req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] ?? 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(PORT, r));
fs.mkdirSync('qa/shots', { recursive: true });

const errors = [];
const log = (...a) => console.log('▶', ...a);
const fail = (m) => { console.error('✘ FAIL:', m); errors.push(m); };

const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (n) => page.screenshot({ path: `qa/shots/${n}.png` });
async function clickText(t) {
  await page.waitForFunction((t) => [...document.querySelectorAll('button')].some(b => b.textContent.includes(t) && !b.disabled && b.offsetParent), { timeout: 20000 }, t);
  await page.evaluate((t) => { [...document.querySelectorAll('button')].find(b => b.textContent.includes(t) && !b.disabled && b.offsetParent)?.click(); }, t);
}
async function waitText(t, timeout = 20000) {
  await page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, t);
}
const norm = s => {
  let x = String(s).replace(/[^\d.,\-/]/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) x = x.replace(/\./g, '').replace(',', '.');
  else x = x.replace(',', '.');
  if (x.includes('/')) { const [a, b] = x.split('/').map(Number); return b ? a / b : NaN; }
  return parseFloat(x);
};
function evalArith(prompt) {
  let s = prompt.split('Pernyataan')[0];
  s = s.replace(/(\d)\.(\d{3})/g, '$1$2').replace(/(\d)\.(\d{3})/g, '$1$2').replace(/,/g, '.');
  const m = s.match(/[\d(][\d+\-−×÷(). ]*[\d)]/);
  if (!m) return NaN;
  const expr = m[0].replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  try { const v = Function(`"use strict";return (${expr})`)(); return typeof v === 'number' && isFinite(v) ? v : NaN; } catch { return NaN; }
}

async function answerWith(correctText) {
  // choose answer matching correctText across types
  const opts = await page.$$('[data-testid="mcq-opt"]');
  if (opts.length === 4) {
    const texts = await Promise.all(opts.map(o => o.$eval('[data-testid="opt-text"]', e => e.textContent)));
    let idx = texts.findIndex(t => Math.abs(norm(t) - norm(correctText)) < 1e-6 || t.trim() === String(correctText).trim());
    if (idx < 0) idx = 0;
    await opts[idx].click();
  } else if (await page.$('[data-testid="q-input"]')) {
    await page.click('[data-testid="q-input"]', { clickCount: 3 });
    await page.type('[data-testid="q-input"]', String(correctText).replace(/\./g, ''));
  } else if (await page.$('[data-testid="tf-true"]')) {
    await page.click(String(correctText).includes('BENAR') ? '[data-testid="tf-true"]' : '[data-testid="tf-false"]');
  } else {
    throw new Error('Unsupported question type in solver: ' + correctText);
  }
  await page.click('[data-testid="q-submit"]');
}

async function solveQuestion() {
  await page.waitForSelector('[data-testid="q-prompt"]', { timeout: 25000 });
  await sleep(150);
  const prompt = await page.$eval('[data-testid="q-prompt"]', e => e.textContent);
  let correct = null;
  if (prompt.includes('Pernyataan')) {
    const v = evalArith(prompt);
    const shown = norm(prompt.split('adalah')[1] ?? '');
    if (!isNaN(v) && !isNaN(shown)) correct = Math.abs(v - shown) < 1e-6 ? 'BENAR' : 'SALAH';
  } else {
    const v = evalArith(prompt);
    if (!isNaN(v)) correct = String(Math.round(v * 100) / 100);
  }
  if (correct !== null) {
    await answerWith(correct);
  } else {
    // fallback: pick first, learn answer from feedback
    const opts = await page.$$('[data-testid="mcq-opt"]');
    if (opts.length) await opts[0].click();
    else if (await page.$('[data-testid="q-input"]')) await page.type('[data-testid="q-input"]', '1');
    else await page.click('[data-testid="tf-true"]');
    await page.click('[data-testid="q-submit"]');
  }
  await page.waitForSelector('[data-testid="feedback"]', { timeout: 8000 });
  let ok = await page.$eval('[data-testid="feedback"]', e => e.dataset.ok === '1');
  if (!ok) {
    const ans = await page.$eval('[data-testid="q-correct"]', e => e.textContent);
    await page.click('[data-testid="fb-retry"]');
    await page.waitForSelector('[data-testid="q-prompt"]', { timeout: 8000 });
    await sleep(120);
    await answerWith(ans);
    await page.waitForSelector('[data-testid="feedback"]', { timeout: 8000 });
    ok = await page.$eval('[data-testid="feedback"]', e => e.dataset.ok === '1');
    if (!ok) throw new Error('Retry still wrong for: ' + prompt + ' correct=' + ans);
  }
  await page.click('[data-testid="fb-next"]');
}

async function walkToQuestion() {
  await page.keyboard.down('ArrowRight');
  try { await page.waitForSelector('[data-testid="q-prompt"]', { timeout: 20000 }); }
  finally { await page.keyboard.up('ArrowRight'); }
}

try {
  /* ---------- HOME + PLAYER ---------- */
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0', timeout: 60000 });
  await waitText('PIXEL MATH');
  await sleep(800);
  await shot('01-home');
  log('home rendered');

  await clickText('MULAI PETUALANGAN');
  await waitText('Mode Bermain');
  await clickText('TAMBAH PEMAIN');
  await page.waitForSelector('input[placeholder="cth: Raka"]');
  await page.type('input[placeholder="cth: Raka"]', 'Raka');
  await clickText('BUAT PEMAIN');
  await sleep(400);
  await shot('02-players');
  await clickText('MULAI BERMAIN');
  await waitText('PETA DUNIA MATEMATIKA');
  await sleep(600);
  await shot('03-worldmap');
  log('player created, map shown');

  // locked world check
  await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.includes('2. Number Desert'))?.click(); });
  await sleep(400);
  const lockedToast = await page.evaluate(() => document.body.innerText.includes('terkunci'));
  if (!lockedToast) fail('locked world did not show lock toast');
  else log('world lock works');

  await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.includes('1. Green Valley'))?.click(); });
  await waitText('Gerbang Angka');
  await shot('04-levels');
  await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.includes('Gerbang Angka'))?.click(); });
  await waitText('MULAI!');
  await shot('05-intro');
  await clickText('▶ MULAI!');
  log('level 1 started');

  /* ---------- PLAY LEVEL 1 ---------- */
  for (let i = 0; i < 5; i++) {
    await walkToQuestion();
    if (i === 0) await shot('06-question');
    await solveQuestion();
    log(`question ${i + 1}/5 solved`);
    await sleep(250);
  }
  // walk to chest
  await page.keyboard.down('ArrowRight');
  let won = false;
  for (let i = 0; i < 30; i++) {
    await sleep(350);
    await page.keyboard.down('e');
    await sleep(120);
    await page.keyboard.up('e');
    won = await page.evaluate(() => document.body.innerText.includes('LEVEL SELESAI'));
    if (won) break;
  }
  await page.keyboard.up('ArrowRight');
  if (!won) { await shot('06b-stuck'); throw new Error('never reached victory'); }
  await sleep(900);
  await shot('07-victory');
  log('LEVEL 1 COMPLETE ✔');

  await clickText('LEVEL BERIKUTNYA');
  await waitText('Jembatan Perkalian');
  log('auto-advance to level 2 ✔');

  /* ---------- BOSS ---------- */
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('pixel-math-adventure-v1'));
    s.players[0].stars = { '1-1': 3, '1-2': 2, '1-3': 3, '1-4': 3 };
    s.settings.playerHp = 300;
    localStorage.setItem('pixel-math-adventure-v1', JSON.stringify(s));
  });
  await page.reload({ waitUntil: 'networkidle0' });
  await clickText('LANJUTKAN PERMAINAN');
  await waitText('Number Dragon');
  await shot('08-boss-intro');
  await clickText('▶ MULAI!');
  for (let i = 0; i < 10; i++) {
    await page.waitForSelector('[data-testid="q-prompt"]', { timeout: 25000 });
    if (i === 0) { await sleep(200); await shot('09-boss-question'); }
    await solveQuestion();
    log(`boss question ${i + 1}/10 solved`);
  }
  await waitText('BOSS DIKALAHKAN', 15000);
  await sleep(1000);
  await shot('10-boss-victory');
  log('BOSS DEFEATED ✔');

  // persistence check
  const persisted = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('pixel-math-adventure-v1'));
    return { stars: s.players[0].stars['1-5'], xp: s.players[0].xp, ach: s.players[0].achievements.length };
  });
  if (!persisted.stars) fail('boss stars not saved');
  else log(`persistence ✔ stars=${persisted.stars} xp=${persisted.xp} achievements=${persisted.ach}`);

  /* ---------- TEACHER ---------- */
  await clickText('PETA');
  await sleep(300);
  await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'Kembali')?.click(); });
  await sleep(300);
  await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'Kembali')?.click(); });
  await waitText('MODE GURU');
  await clickText('MODE GURU');
  await waitText('kata sandi');
  await page.type('input[type="password"]', 'salah');
  await clickText('🔓 MASUK');
  await sleep(300);
  if (!(await page.evaluate(() => document.body.innerText.includes('salah!')))) fail('wrong password not rejected');
  else log('wrong password rejected ✔');
  await page.click('input[type="password"]', { clickCount: 3 });
  await page.type('input[type="password"]', 'Inovatif');
  await clickText('🔓 MASUK');
  await waitText('PROGRES PEMAIN');
  await shot('11-teacher-dash');
  log('teacher dashboard ✔');

  await clickText('Manajemen Soal');
  await waitText('TAMBAH SOAL');
  await clickText('➕ TAMBAH SOAL');
  await page.waitForSelector('textarea');
  await page.type('textarea', 'Berapa hasil 9 + 9?');
  const choiceInputs = await page.$$('input[placeholder^="Pilihan"]');
  const vals = ['18', '17', '19', '20'];
  for (let i = 0; i < 4; i++) await choiceInputs[i].type(vals[i]);
  const tas = await page.$$('textarea');
  await tas[1].type('9 + 9 = 18. Jumlahkan satuan lalu puluhan.');
  await clickText('💾 SIMPAN SOAL');
  await sleep(500);
  if (!(await page.evaluate(() => document.body.innerText.includes('9 + 9')))) fail('new question not listed');
  else log('teacher question CRUD ✔');
  await clickText('Pengaturan Game');
  await waitText('HP pemain');
  await shot('12-teacher-settings');
  await clickText('Import / Export');
  await waitText('BACKUP DATA');
  log('teacher IO tab ✔');
} catch (e) {
  fail(e.message);
  await shot('99-error').catch(() => {});
}

/* ---------- MOBILE ---------- */
try {
  const mp = await browser.newPage();
  mp.on('pageerror', e => errors.push('MOBILE PAGEERROR: ' + e.message));
  await mp.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await mp.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
  await sleep(700);
  await mp.screenshot({ path: 'qa/shots/13-mobile-home.png' });
  const mclick = async (t) => {
    await mp.waitForFunction((t) => [...document.querySelectorAll('button')].some(b => b.textContent.includes(t) && !b.disabled), { timeout: 15000 }, t);
    await mp.evaluate((t) => { [...document.querySelectorAll('button')].find(b => b.textContent.includes(t) && !b.disabled)?.click(); }, t);
  };
  await mclick('LANJUTKAN PERMAINAN');
  await mp.waitForFunction(() => document.body.innerText.includes('MULAI!'), { timeout: 15000 });
  await mclick('▶ MULAI!');
  await sleep(600);
  const dpadCount = await mp.$$eval('.dpad-btn', els => els.length);
  if (dpadCount < 4) fail('mobile touch controls missing: ' + dpadCount);
  else log('mobile touch controls ✔');
  // hold right via pointer events
  await mp.evaluate(() => {
    const btns = [...document.querySelectorAll('.dpad-btn')];
    const right = btns.find(b => b.textContent === '▶');
    right.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });
  await mp.waitForFunction(() => document.querySelector('[data-testid="q-prompt"]'), { timeout: 25000 });
  await mp.evaluate(() => {
    const btns = [...document.querySelectorAll('.dpad-btn')];
    btns.find(b => b.textContent === '▶')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  });
  await sleep(300);
  await mp.screenshot({ path: 'qa/shots/14-mobile-question.png' });
  log('mobile question opens via touch movement ✔');
  await mp.close();
} catch (e) {
  fail('MOBILE: ' + e.message);
}

await browser.close();
server.close();
console.log('\n================ RESULT ================');
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('ALL CHECKS PASSED ✔');
