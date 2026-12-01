/* Procedural pixel-art sprites — everything drawn on integer grids, cached offscreen. */
import { avatarById } from './data';

export interface WorldPal {
  skyTop: string; skyBot: string; far: string; mid: string;
  ground: string; groundTop: string; dirt: string; cloud: string;
  deco: string; deco2: string; accent: string; night: boolean;
  enemies: string[]; enemyBody: string; enemyDark: string; sun: string;
}

export const WORLD_PALS: Record<string, WorldPal> = {
  valley: { skyTop: '#2ea3f2', skyBot: '#b8ecff', far: '#79c9e8', mid: '#58c04a', ground: '#8a5a2b', groundTop: '#58c04a', dirt: '#6e4620', cloud: '#ffffff', deco: '#2e933c', deco2: '#7a4a21', accent: '#ffc93c', night: false, enemies: ['slime', 'slime', 'imp'], enemyBody: '#a05ae0', enemyDark: '#6a2fa8', sun: '#fff2a0' },
  desert: { skyTop: '#ff9a3c', skyBot: '#ffe9b0', far: '#e8b25a', mid: '#d99a3e', ground: '#c98a3a', groundTop: '#e8c06a', dirt: '#a06a28', cloud: '#fff5dd', deco: '#3e9e4f', deco2: '#b07830', accent: '#ff5a3c', night: false, enemies: ['scorpion', 'bat'], enemyBody: '#e0a030', enemyDark: '#a06a10', sun: '#fff0c0' },
  forest: { skyTop: '#2fae7e', skyBot: '#d2f5c8', far: '#1f7a4d', mid: '#2e933c', ground: '#5a3b22', groundTop: '#3aa54a', dirt: '#46301c', cloud: '#e8ffe8', deco: '#1c6b3a', deco2: '#6a4a2a', accent: '#b06af0', night: false, enemies: ['slime', 'bat'], enemyBody: '#8a3fd0', enemyDark: '#5a2490', sun: '#f0ffd0' },
  castle: { skyTop: '#4a6fd8', skyBot: '#cfd8ff', far: '#4a5a9e', mid: '#6a7ac0', ground: '#7c86a0', groundTop: '#9aa5c0', dirt: '#5a6478', cloud: '#eef0ff', deco: '#3a4a8e', deco2: '#8a93a8', accent: '#ff5a5a', night: false, enemies: ['imp', 'bat'], enemyBody: '#5a6a9e', enemyDark: '#39456e', sun: '#fff2c0' },
  mountain: { skyTop: '#6ab0f0', skyBot: '#eaf6ff', far: '#cfe4f5', mid: '#8fb4d8', ground: '#6a7f96', groundTop: '#eef7ff', dirt: '#51637a', cloud: '#ffffff', deco: '#4a7a9e', deco2: '#dceefc', accent: '#38e0ff', night: false, enemies: ['bat', 'imp'], enemyBody: '#7ad0e8', enemyDark: '#3a8aa8', sun: '#ffffff' },
  dungeon: { skyTop: '#160b2e', skyBot: '#3a2050', far: '#241540', mid: '#31184f', ground: '#3a2a55', groundTop: '#5a3f85', dirt: '#2a1d40', cloud: '#4a3070', deco: '#b06af0', deco2: '#ff5a3c', accent: '#b06af0', night: true, enemies: ['imp', 'bat'], enemyBody: '#b03ae0', enemyDark: '#701f96', sun: '#e8e0ff' },
  kingdom: { skyTop: '#e070c8', skyBot: '#ffe9a0', far: '#c05aa0', mid: '#e0a050', ground: '#9a6a30', groundTop: '#e8c05a', dirt: '#7a5222', cloud: '#fff0e0', deco: '#a04a80', deco2: '#ffd76a', accent: '#ffd76a', night: false, enemies: ['imp', 'scorpion'], enemyBody: '#e04545', enemyDark: '#96201f', sun: '#fff5c0' },
};

export const LAVA_PAL: Partial<WorldPal> = { skyTop: '#1a0610', skyBot: '#6e1a12', far: '#3a1216', mid: '#4e1c18', ground: '#3b2320', groundTop: '#ff8a1c', dirt: '#24140f', cloud: '#ff6a3a', deco: '#ff5a1c', deco2: '#2a1612', night: true, sun: '#ffb04a' };

type Px = (x: number, y: number, w: number, h: number, c: string) => void;
const cache = new Map<string, HTMLCanvasElement>();

function painted(key: string, w: number, h: number, fn: (px: Px) => void): HTMLCanvasElement {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  fn((x, y, ww, hh, col) => { if (!col) { ctx.clearRect(x, y, ww, hh); return; } ctx.fillStyle = col; ctx.fillRect(x, y, ww, hh); });
  cache.set(key, c);
  return c;
}

function fromMatrix(key: string, rows: string[], colors: Record<string, string>): HTMLCanvasElement {
  return painted(key, rows[0].length, rows.length, px => {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = colors[row[x]];
        if (col) px(x, y, 1, 1, col);
      }
    });
  });
}

/* ---------------- ROBOT (chibi 24x28) ---------------- */
export type RobotFrame = 'idle0' | 'idle1' | 'run0' | 'run1' | 'run2' | 'run3' | 'jump' | 'attack' | 'victory0' | 'victory1' | 'hurt';
interface RoboPal { body: string; shade: string; visor: string; accent: string; cape: string; eyeBg?: string }
const darken = (hex: string, f = 0.68) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(v * f).toString(16).padStart(2, '0');
  return '#' + c((n >> 16) & 255) + c((n >> 8) & 255) + c(n & 255);
};

function drawRobot(px: Px, c: RoboPal, frame: RobotFrame) {
  const O = '#1d1330', W = '#ffffff', Y = '#ffd76a', V = c.eyeBg ?? '#16203a';
  const cd = darken(c.cape);
  const R = (x: number, y: number, w: number, h: number, col: string) => { px(x - 1, y - 1, w + 2, h + 2, O); px(x, y, w, h, col); };
  const run = frame.startsWith('run');
  const rf = run ? Number(frame[3]) % 4 : 0;
  const vic = frame.startsWith('victory');
  const up = frame === 'victory1' ? -1 : 0;
  // cape
  if (run || frame === 'jump') { const w = rf % 2; R(3, 15, 6, 2, c.cape); R(1, 17 + w, 6, 2, c.cape); R(0, 19 + w, 4, 2, cd); }
  else { R(4, 16, 4, 3, c.cape); R(3, 19, 4, 3, c.cape); R(3, 22, 3, 2, cd); }
  if (!vic) R(5, 17, 2, 4, c.shade);
  // legs
  const legs: Record<string, number[]> = { run0: [7, 22, 14, 21], run1: [9, 21, 12, 22], run2: [6, 21, 15, 22], run3: [9, 22, 12, 21], jump: [8, 21, 13, 21] };
  const [a1, b1, a2, b2] = legs[frame] ?? [8, 22, 13, 22];
  R(a1, b1, 3, 3, c.shade); R(a1 - 1, b1 + 3, 4, 2, c.body);
  R(a2, b2, 3, 3, c.shade); R(a2, b2 + 3, 4, 2, c.body);
  // torso
  R(7, 16, 10, 6, c.body); px(7, 20, 10, 1, c.accent); px(7, 21, 10, 1, c.shade);
  px(11, 17, 2, 2, '#7af0ff'); px(11, 17, 1, 1, W);
  // headphones + head
  R(2, 7, 2, 6, c.accent); R(20, 7, 2, 6, c.accent);
  R(5, 4, 14, 11, c.body);
  px(4, 3, 1, 1, ''); px(19, 3, 1, 1, ''); px(4, 15, 1, 1, ''); px(19, 15, 1, 1, '');
  px(5, 4, 1, 1, O); px(18, 4, 1, 1, O); px(5, 14, 1, 1, O); px(18, 14, 1, 1, O);
  px(6, 13, 12, 1, c.shade); px(7, 5, 4, 1, W); px(6, 6, 1, 2, W);
  px(2, 8, 1, 2, W);
  // visor + eyes
  R(7, 7, 10, 5, V);
  px(7, 7, 1, 1, O); px(16, 7, 1, 1, O); px(7, 11, 1, 1, O); px(16, 11, 1, 1, O);
  const eye = (ex: number) => {
    if (frame === 'hurt') [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]].forEach(([a, b]) => px(ex + a, 8 + b, 1, 1, '#ff5a5a'));
    else if (vic) { px(ex, 9, 1, 1, c.visor); px(ex + 1, 8, 1, 1, c.visor); px(ex + 2, 9, 1, 1, c.visor); }
    else if (frame === 'idle1') px(ex, 10, 3, 1, c.visor);
    else { px(ex, 8, 3, 3, c.visor); px(ex, 8, 1, 1, W); }
  };
  eye(8); eye(13);
  // antenna
  px(11, 1, 2, 3, O); px(10, 0, 4, 2, O); px(11, 0, 2, 1, Y);
  // scarf
  R(6, 15, 12, 2, c.cape); px(6, 16, 12, 1, cd);
  // front arm
  if (frame === 'attack') { R(17, 17, 5, 2, c.body); px(22, 17, 1, 2, c.visor); }
  else if (frame === 'hurt') R(17, 14, 2, 3, c.body);
  else if (!vic) R(17, 17, 2, 4, c.body);
  if (vic) { R(3, 9 + up, 2, 5, c.body); R(19, 9 + up, 2, 5, c.body); }
}

export function robotSprite(avatarId: string, frame: RobotFrame): HTMLCanvasElement {
  const a = avatarById(avatarId);
  return painted(`robo2-${avatarId}-${frame}`, 24, 28, px => drawRobot(px, { body: a.body, shade: a.shade, visor: a.visor, accent: a.accent, cape: a.cape }, frame));
}

/* ---------------- SMALL ENEMIES ---------------- */
const SLIME = [
  '....oooo....',
  '..ooBBBBBBo.',
  '.oBBBBBBBBBo',
  '.oBWeBBeWBBo',
  'oBBWeBBeWBBo',
  'oBBBBBBBBBBo',
  'oBBBBDDBBBBo',
  '.oBBBBBBBBo.',
  '..oooooooo..',
];
const BAT0 = [
  'oo..........oo',
  'oBo........oBo',
  'oBBo..oo..oBBo',
  '.oBBooBBooBBo.',
  '.oBBBBBBBBBBo.',
  '..oBWeBBeWBo..',
  '..oBBBBBBBBo..',
  '...oBBBBBBo...',
  '....oo..oo....',
  '..............',
];
const BAT1 = [
  '..............',
  '......oo......',
  '..oo.oBBo.oo..',
  '.oBBooBBooBBo.',
  'oBBBBBBBBBBBBo',
  'oBoBWeBBeWBoBo',
  '.o.oBBBBBBo.o.',
  '...oBBBBBBo...',
  '....oo..oo....',
  '..............',
];
const IMP = [
  '.y........y.',
  '.oy......yo.',
  '..oBBBBBBo..',
  '.oBBBBBBBBo.',
  '.oBWeBBeWBo.',
  '.oBBBBBBBBo.',
  '.oBWWWWWWBo.',
  '.oBBBBBBBBo.',
  '..oBBBBBBo..',
  '..oBo..oBo..',
  '..oo....oo..',
  '............',
];
const SCORP = [
  '..............y.',
  '.............yY.',
  '............oYo.',
  '...........oYo..',
  '..oo.......oYo..',
  '.oGGo..oooooYo..',
  'oGGGoooGGGGGGo..',
  'oGeGGGGGGGGGGo..',
  '.oGGGooGoGoGo...',
  '..oo..o.o.o.....',
];

export function enemySprite(kind: string, palKey: string): HTMLCanvasElement {
  const p = WORLD_PALS[palKey] ?? WORLD_PALS.valley;
  const colors = { o: '#1d1330', B: p.enemyBody, D: p.enemyDark, W: '#ffffff', e: '#101020', G: p.enemyBody, y: '#ffd76a', Y: p.accent };
  if (kind === 'bat') return fromMatrix(`bat-${palKey}`, BAT0, colors);
  if (kind === 'imp') return fromMatrix(`imp-${palKey}`, IMP, colors);
  if (kind === 'scorpion') return fromMatrix(`scorp-${palKey}`, SCORP, colors);
  return fromMatrix(`slime-${palKey}`, SLIME, colors);
}
export function batAlt(palKey: string): HTMLCanvasElement {
  const p = WORLD_PALS[palKey] ?? WORLD_PALS.valley;
  return fromMatrix(`bat1-${palKey}`, BAT1, { o: '#1d1330', B: p.enemyBody, D: p.enemyDark, W: '#ffffff', e: '#101020' });
}

/* ---------------- BOSSES (procedural painters) ---------------- */
function dragon(px: Px, frame: number, body = '#e03a2a', dark = '#a02015', belly = '#ffd06a', mem = '#8a1a10', eye = '#7fff4a') {
  // tail
  [[34, 20], [36, 19], [38, 17], [40, 15], [42, 13]].forEach(([x, y]) => px(x, y, 3, 3, body));
  px(44, 10, 2, 4, '#ffd76a');
  // wing
  if (frame === 0) { for (let k = 0; k < 9; k++) px(26 + k, 4 + k, 9 - k, 1, mem); px(25, 3, 2, 12, dark); }
  else { for (let k = 0; k < 8; k++) px(27 + k, 10 + k, 8 - k, 1, mem); px(26, 9, 2, 9, dark); }
  // body
  px(20, 16, 18, 2, body); px(18, 18, 22, 12, body); px(20, 30, 18, 2, body);
  px(18, 29, 22, 2, dark); px(20, 22, 10, 8, belly);
  px(20, 24, 10, 1, '#e0a030'); px(20, 27, 10, 1, '#e0a030');
  [[26, 13], [30, 14], [33, 16]].forEach(([x, y]) => px(x, y, 2, 2, '#ffd76a'));
  // head
  px(8, 8, 14, 10, body); px(2, 12, 8, 6, body);
  px(16, 4, 2, 4, '#ffd76a'); px(20, 5, 2, 3, '#ffd76a');
  px(13, 10, 4, 3, '#ffffff'); px(14, 11, 2, 2, eye); px(14, 11, 1, 1, '#101020');
  px(3, 13, 1, 1, dark);
  if (frame === 0) { px(2, 18, 10, 3, dark); px(3, 17, 1, 1, '#fff'); px(6, 17, 1, 1, '#fff'); px(9, 17, 1, 1, '#fff'); }
  else { px(4, 17, 7, 3, '#ff9a2a'); px(2, 20, 10, 3, dark); px(3, 16, 1, 2, '#fff'); px(6, 16, 1, 2, '#fff'); px(9, 16, 1, 2, '#fff'); px(4, 20, 1, 1, '#fff'); px(8, 20, 1, 1, '#fff'); }
  // legs
  px(22, 31, 4, 4, body); px(22, 34, 4, 1, '#fff'); px(32, 31, 4, 4, body); px(32, 34, 4, 1, '#fff');
}

function golem(px: Px, frame: number, stone = '#8a93a8', dark = '#5a6274', light = '#b0bacc', core = '#38e0ff') {
  const oy = frame;
  px(13, 2, 14, 10, stone); px(13, 4, 14, 2, dark);
  px(16, 7, 3, 2, core); px(23, 7, 3, 2, core);
  if (frame === 1) { px(16, 7, 3, 1, '#fff'); px(23, 7, 3, 1, '#fff'); }
  px(9, 13, 22, 14, stone); px(9, 13, 22, 2, light);
  px(12, 18, 3, 1, dark); px(24, 22, 4, 1, dark); px(15, 24, 2, 2, dark);
  px(18, 17, 4, 4, core); px(19, 18, 2, 2, '#ffffff');
  px(3, 12 + oy, 7, 7, light); px(30, 12 + oy, 7, 7, light);
  px(4, 19 + oy, 5, 9, stone); px(31, 19 + oy, 5, 9, stone);
  px(3, 27 + oy, 7, 5, light); px(30, 27 + oy, 7, 5, light);
  px(12, 27, 7, 10, stone); px(21, 27, 7, 10, stone);
  px(11, 35, 9, 3, dark); px(20, 35, 9, 3, dark);
  px(4, 12 + oy, 3, 2, '#4cbf45'); px(24, 2, 3, 2, '#4cbf45');
}

function demon(px: Px, frame: number, body = '#7b2fb0', dark = '#4a1a70', eye = '#ffe04a') {
  px(10, 2, 3, 6, '#ffd76a'); px(27, 2, 3, 6, '#ffd76a');
  px(9, 1, 2, 2, '#ffd76a'); px(29, 1, 2, 2, '#ffd76a');
  px(12, 6, 16, 12, body); px(12, 6, 16, 2, dark);
  px(15, 10, 4, 3, eye); px(21, 10, 4, 3, eye);
  px(16, 11, 2, 2, '#c02020'); px(22, 11, 2, 2, '#c02020');
  px(15, 15, 10, 2, '#fff'); px(17, 15, 1, 2, dark); px(20, 15, 1, 2, dark); px(23, 15, 1, 2, dark);
  px(14, 18, 12, 4, body); px(11, 22, 18, 5, dark); px(8, 27, 24, 5, dark); px(5, 32, 30, 5, dark);
  px(16, 20, 8, 10, body);
  const hy = frame === 1 ? 18 : 20;
  px(5, hy, 5, 5, body); px(30, hy, 5, 5, body);
  px(5, hy + 5, 1, 2, '#fff'); px(7, hy + 5, 1, 2, '#fff'); px(31, hy + 5, 1, 2, '#fff'); px(33, hy + 5, 1, 2, '#fff');
  if (frame === 1) { px(7, 35, 3, 2, '#ff9a2a'); px(18, 36, 4, 1, '#ff9a2a'); px(29, 35, 3, 2, '#ff9a2a'); }
}

function scorpionBoss(px: Px, frame: number) {
  const G = '#e0a030', H = '#a06a10';
  px(14, 18, 20, 8, G); for (let i = 0; i < 4; i++) px(17 + i * 4, 18, 1, 8, H);
  px(8, 18, 8, 8, G); px(9, 20, 2, 2, '#e03030');
  px(2, 13, 7, 6, G); px(4, 15, 2, 2, H); px(2, 22, 7, 5, G); px(4, 24, 2, 1, H);
  px(16, 26, 2, 4, H); px(22, 26, 2, 4, H); px(28, 26, 2, 4, H);
  const t = frame;
  px(34, 16, 4, 4, G); px(37 + t, 12, 4, 4, G); px(40 + t, 8, 4, 4, G); px(41 + t, 4, 4, 4, G);
  px(42 + t, 1, 3, 3, '#e03030'); px(43 + t, 0, 1, 1, '#fff');
}

function slimeBoss(px: Px, frame: number) {
  const S = '#9a4fe0', D = '#6a2fa8';
  const sq = frame;
  px(8, 2 + sq, 20, 3, S); px(4, 5 + sq, 28, 4, S); px(2, 9 + sq, 32, 12 - sq, S); px(4, 21, 28, 3, S); px(8, 24, 20, 2, D);
  px(9, 11 + sq, 6, 6, '#fff'); px(21, 11 + sq, 6, 6, '#fff');
  px(11, 13 + sq, 3, 3, '#101020'); px(23, 13 + sq, 3, 3, '#101020');
  px(13, 19, 10, 3, D); px(14, 19, 2, 2, '#fff'); px(20, 19, 2, 2, '#fff');
  px(12, 0, 12, 3, '#ffd76a'); px(12, -1 + 1, 2, 1, '#ffd76a'); px(17, 0, 2, 1, '#ffd76a'); px(22, 0, 2, 1, '#ffd76a');
  px(7, 6 + sq, 3, 2, '#c89af5');
}

export function bossSprite(kind: string, palKey: string, frame: number): HTMLCanvasElement {
  const f = frame % 2;
  const key = `boss-${kind}-${palKey}-${f}`;
  switch (kind) {
    case 'dragon': return painted(key, 48, 36, px => dragon(px, f));
    case 'sphinx': case 'scorpion': return painted(key, 48, 30, px => scorpionBoss(px, f));
    case 'slime': return painted(key, 36, 27, px => slimeBoss(px, f));
    case 'golem': return painted(key, 40, 40, px => golem(px, f));
    case 'titan': return painted(key, 40, 40, px => golem(px, f, '#9fc4e0', '#5a86a8', '#dceefc', '#38e0ff'));
    case 'demon': return painted(key, 40, 40, px => demon(px, f));
    case 'king': return painted(key, 24, 30, px => {
      const p2: Px = (x, y, w, h, c) => px(x, y + 2, w, h, c);
      drawRobot(p2, { body: '#3a3050', shade: '#241b3a', visor: '#ff3a3a', accent: '#ffd76a', cape: '#8a1a2a', eyeBg: '#120810' }, f ? 'attack' : 'idle0');
      px(7, 1, 10, 3, '#1d1330'); px(8, 1, 8, 2, '#ffd76a'); px(8, 0, 2, 1, '#ffd76a'); px(11, 0, 2, 1, '#ffd76a'); px(14, 0, 2, 1, '#ffd76a'); px(11, 2, 2, 1, '#e03030');
    });
    default: return painted(key, 40, 40, px => golem(px, f));
  }
}

/* ---------------- ITEMS ---------------- */
const COIN = [
  '..oooo..',
  '.oyyyyo.',
  'oyYWWYyo',
  'oyWyyyYo',
  'oyyyyyYo',
  'oyYyyYyo',
  '.oyyyyo.',
  '..oooo..',
];
export function coinSprite(): HTMLCanvasElement {
  return fromMatrix('coin', COIN, { o: '#9c6a12', y: '#ffc93c', Y: '#e09a18', W: '#fff2b0' });
}
const CHEST_C = [
  '..oooooooooo..',
  '.oWWWWWWWWWWo.',
  'oWyyyyyyyyyyWo',
  'oWyyyyyyyyyyWo',
  'oooooooooooooo',
  'oWyyyooYYYYyyWo'.slice(0, 14),
  'oWyyyooYYYYyyWo'.slice(0, 14),
  'oWyyyyooYYyyyWo'.slice(0, 14),
  'oWyyyyyyyyyyWo',
  'oWWWWWWWWWWWWo'.slice(0, 14),
  '.oooooooooooo.',
];
const CHEST_O = [
  '.oooooooooooo.',
  'oWyyyyyyyyyyWo',
  'oWyyyyyyyyyyWo',
  '.oooooooooooo.',
  '..o........o..',
  'oWGGGGGGGGGGWo',
  'oWGgGGgGGgGGWo',
  'oWGGGGGGGGGGWo',
  'oWyyyyyyyyyyWo',
  'oWWWWWWWWWWWWo',
  '.oooooooooooo.',
];
export function chestSprite(open: boolean): HTMLCanvasElement {
  return fromMatrix(open ? 'chest-o' : 'chest-c', open ? CHEST_O : CHEST_C, {
    o: '#4a2c10', W: '#8a5a2b', y: '#a86a32', Y: '#ffd76a', G: '#ffd76a', g: '#fff2b0',
  });
}