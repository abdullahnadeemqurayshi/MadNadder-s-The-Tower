// Hand-crafted 16-bit pixel art sprite bakery rendering to crisp 2x offscreen canvases
// Uses Scale2x (EPX) corner smoothing + top-left warm specular highlights + deep chromatic shadows.

const cache = new Map<string, HTMLCanvasElement>();
const dataUrlCache = new Map<string, string>();

function hexToRgba(hex: string): [number, number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function colorEq(a: number, b: number): boolean {
  return a === b;
}

function bake(key: string, grid: string[], palette: Record<string, string>): HTMLCanvasElement {
  const existing = cache.get(key);
  if (existing) return existing;
  const h = grid.length;
  const w = grid[0].length;

  // 1. Rasterize base source sprite into packed RGBA Uint32 buffer
  const src = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      const [r, g, b, a] = hexToRgba(col);
      src[y * w + x] = (a << 24) | (b << 16) | (g << 8) | r;
    }
  }

  // 2. Apply Scale2x (EPX) for razor-sharp 16-bit curved silhouettes & zero blurry pixels
  const dw = w * 2;
  const dh = h * 2;
  const cv = document.createElement('canvas');
  cv.width = dw;
  cv.height = dh;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const img = ctx.createImageData(dw, dh);
  const dst = img.data;

  const sample = (sx: number, sy: number): number => {
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) return 0;
    return src[sy * w + sx];
  };

  const writePx = (dx: number, dy: number, p: number, shade: number) => {
    if (p === 0) return;
    const r = p & 255;
    const g = (p >> 8) & 255;
    const b = (p >> 16) & 255;
    const a = (p >>> 24) & 255;
    const idx = (dy * dw + dx) * 4;
    // Detect dark ink outline so outlines stay crisp deep obsidian-violet
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    if (lum < 26) {
      dst[idx] = r;
      dst[idx + 1] = g;
      dst[idx + 2] = b;
      dst[idx + 3] = a;
      return;
    }
    // 16-bit hue-shifted lighting: warm lift on top-left, cool deep violet shadow on bottom-right
    if (shade > 0) {
      dst[idx] = clampByte(r + shade * 1.15);
      dst[idx + 1] = clampByte(g + shade * 1.0);
      dst[idx + 2] = clampByte(b + shade * 0.72);
    } else if (shade < 0) {
      dst[idx] = clampByte(r + shade * 1.1);
      dst[idx + 1] = clampByte(g + shade * 1.15);
      dst[idx + 2] = clampByte(b + shade * 0.7);
    } else {
      dst[idx] = r;
      dst[idx + 1] = g;
      dst[idx + 2] = b;
    }
    dst[idx + 3] = a;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const P = sample(x, y);
      if (P === 0) continue;
      const A = sample(x, y - 1); // N
      const B = sample(x + 1, y); // E
      const C = sample(x - 1, y); // W
      const D = sample(x, y + 1); // S

      const distinct = !colorEq(C, B) && !colorEq(A, D);
      const p0 = distinct && colorEq(C, A) ? A : P;
      const p1 = distinct && colorEq(A, B) ? B : P;
      const p2 = distinct && colorEq(C, D) ? C : P;
      const p3 = distinct && colorEq(D, B) ? D : P;

      // Subtle 16-bit pixel bevel across every upscaled 2x2 sub-quad
      const litEdge = A === 0 || C === 0 || (A !== P && (A & 255) < 40);
      const shdEdge = D === 0 || B === 0 || (D !== P && (D & 255) < 40);

      writePx(x * 2, y * 2, p0, litEdge ? 18 : 6);
      writePx(x * 2 + 1, y * 2, p1, litEdge ? 8 : 0);
      writePx(x * 2, y * 2 + 1, p2, shdEdge ? -12 : -2);
      writePx(x * 2 + 1, y * 2 + 1, p3, shdEdge ? -22 : -8);
    }
  }

  ctx.putImageData(img, 0, 0);
  cache.set(key, cv);
  return cv;
}

const INK = '#0a0810';

export function initSprites(): void {
  if (cache.size > 0) return;

  // --- PLAYER: WARRIOR (20x20, 3 frames: idle, step A, step B) ---
  const warriorPal = {
    k: INK,
    s: '#8f98a6', // steel
    l: '#dce4f0', // bright steel highlight
    d: '#454c5c', // dark steel
    r: '#c23f30', // crimson plume & cape
    p: '#e86858', // plume highlight
    h: '#e8b992', // skin
    g: '#e3a942', // gold trim
    b: '#5c3c24', // leather/wood
    w: '#875832', // shield wood
  };
  bake(
    'hero_warrior_0',
    [
      '.......ppprr........',
      '......pprrrrr.......',
      '.....rrksssskrr.....',
      '.....kslssssllk.....',
      '....kssllssllssk....',
      '....kdkggggggkdk....',
      '....kdkhdkkdhkdk..lk',
      '...kggksssssskggk.lk',
      '..ksslrssggssrlssksk',
      '.kssgsrssggssrgssksk',
      '.klsgkrdsggsdkrgk.gk',
      '.kggg.kbbggbbk.k..bk',
      '.kwwg.kdsggsdk....bk',
      '.kggg.kds..sdk......',
      '..kkk.kds..sdk......',
      '......kdk..kdk......',
      '......kdk..kdk......',
      '......kkk..kkk......',
      '....................',
      '....................',
    ],
    warriorPal
  );
  bake(
    'hero_warrior_1',
    [
      '......ppprr.........',
      '.....pprrrrrr.......',
      '.....rrksssskrr.....',
      '.....kslssssllk.....',
      '....kssllssllssk....',
      '....kdkggggggkdk..lk',
      '....kdkhdkkdhkdk..lk',
      '...kggksssssskggk.sk',
      '..ksslrssggssrlssksk',
      '.kssgsrssggssrgsskgk',
      '.klsgkrdsggsdkrgk.bk',
      '.kggg.kbbggbbk.k..bk',
      '.kwwg.kdsggsdk......',
      '.kggg.kds..kds......',
      '..kkk.kdk...sdk.....',
      '.....kdk....kdk.....',
      '.....kkk.....kk.....',
      '....................',
      '....................',
      '....................',
    ],
    warriorPal
  );
  bake(
    'hero_warrior_2',
    [
      '........ppprr.......',
      '.......pprrrrr......',
      '.....rrksssskrr.....',
      '.....kslssssllk.....',
      '....kssllssllssk....',
      '....kdkggggggkdk....',
      '....kdkhdkkdhkdk....',
      '...kggksssssskggk.lk',
      '..ksslrssggssrlssklk',
      '.kssgsrssggssrgssksk',
      '.klsgkrdsggsdkrgk.gk',
      '.kggg.kbbggbbk.k..bk',
      '.kwwg.kdsggsdk....bk',
      '.kggg.sdk..kds......',
      '..kkk.kds..kdk......',
      '......kdk...kdk.....',
      '......kk....kkk.....',
      '....................',
      '....................',
      '....................',
    ],
    warriorPal
  );

  // --- PLAYER: MAGE (20x20, 3 frames) ---
  const magePal = {
    k: INK,
    b: '#2c4d85', // arcane robe
    l: '#528ce0', // robe highlight
    d: '#18284a', // robe shadow
    g: '#ebba57', // gold trim
    c: '#72d4ff', // arcane crystal
    m: '#e0f7ff', // crystal core
    h: '#e8b992', // face
    w: '#6e492e', // staff
    p: '#8c54d9', // starlight sash
  };
  bake(
    'hero_mage_0',
    [
      '.........kk.........',
      '........kllk....cc..',
      '.......klbblk..cmmc.',
      '......kllbbblk.cggc.',
      '.....kdbbbggdk..kk..',
      '...kkggbbbbggkk.ww..',
      '..kgglbbbbbbllgkww..',
      '...kkkdkhkkhkdk.ww..',
      '.....kbbgppgbbk.ww..',
      '....kblbbbbbbldkww..',
      '....kdbggggggbdkww..',
      '...kdbblbbbpplbdkw..',
      '...kdlbbbbbbblbdkw..',
      '..kdbbbpbbbbpbbdk...',
      '..kdbbbbbbbbbbbdk...',
      '...kggbggkkggbggk...',
      '...kggk..kk..kggk...',
      '....kk........kk....',
      '....................',
      '....................',
    ],
    magePal
  );
  bake(
    'hero_mage_1',
    [
      '.........kk.....cc..',
      '........kllk...cmmc.',
      '.......klbblk..cggc.',
      '......kllbbblk..kk..',
      '.....kdbbbggdk..ww..',
      '...kkggbbbbggkk.ww..',
      '..kgglbbbbbbllgkww..',
      '...kkkdkhkkhkdk.ww..',
      '.....kbbgppgbbk.ww..',
      '....kblbbbbbbldkww..',
      '....kdbggggggbdkww..',
      '...kdbblbbbpplbdk...',
      '...kdlbbbbbbblbdk...',
      '..kdbbbpbbbbpbbdk...',
      '..kdbbbbbbbbbbbdk...',
      '...kggbgg.kggbggk...',
      '....kggk...kggk.....',
      '.....kk.....kk......',
      '....................',
      '....................',
    ],
    magePal
  );
  bake(
    'hero_mage_2',
    [
      '.........kk.........',
      '........kllk........',
      '.......klbblk...cc..',
      '......kllbbblk.cmmc.',
      '.....kdbbbggdk.cggc.',
      '...kkggbbbbggkk.kk..',
      '..kgglbbbbbbllgkww..',
      '...kkkdkhkkhkdk.ww..',
      '.....kbbgppgbbk.ww..',
      '....kblbbbbbbldkww..',
      '....kdbggggggbdkww..',
      '...kdbblbbbpplbdkw..',
      '...kdlbbbbbbblbdkw..',
      '..kdbbbpbbbbpbbdk...',
      '...kdbbbbbbbbbdk....',
      '...kggkggkkggkggk...',
      '....kk........kk....',
      '....................',
      '....................',
      '....................',
    ],
    magePal
  );

  // --- PLAYER: ROGUE (20x20, 3 frames) ---
  const roguePal = {
    k: INK,
    c: '#2a333b', // cloak
    l: '#4f626b', // highlight
    d: '#161c21', // shadow
    g: '#5ec97e', // venom emerald
    e: '#b3ffc9', // eye glow
    s: '#dce5f2', // dagger blade
    t: '#8fa3a3', // dagger shadow
    b: '#5c3c24', // belt leather
    r: '#2f6e52', // scarf
  };
  bake(
    'hero_rogue_0',
    [
      '......kkkkkkk.......',
      '.....kclllllck......',
      '....kccllllclck.....',
      '....kcccllcllck.....',
      '....kcdkkkkkdck.....',
      '....kdkkekkekdk.....',
      '...kckcrggggcrck....',
      '..ksskcclrrlckksk...',
      '.kst.kccgrrgcck.sk..',
      '.ks..kdcbbbbcdk..sk.',
      '.k...kccgbbgcck...k.',
      '.....kdccllccdk.....',
      '....kdccl..lccdk....',
      '....kdc.k..k.cdk....',
      '....kdc.k..k.cdk....',
      '....kdk......kdk....',
      '....kkk......kkk....',
      '....................',
      '....................',
      '....................',
    ],
    roguePal
  );
  bake(
    'hero_rogue_1',
    [
      '......kkkkkkk.......',
      '.....kclllllck......',
      '....kccllllclck.....',
      '....kcccllcllck.....',
      '....kcdkkkkkdck.....',
      '....kdkkekkekdk.....',
      '...kckcrggggcrck....',
      '..ks.kcclrrlck.ssk..',
      '.kst.kccgrrgcck.tsk.',
      '.k...kdcbbbbcdk..sk.',
      '.....kccgbbgcck...k.',
      '....kdcclllccdk.....',
      '...kdccl....lccdk...',
      '...kdk.k....k.kdk...',
      '...kdk........kdk...',
      '...kkk........kkk...',
      '....................',
      '....................',
      '....................',
      '....................',
    ],
    roguePal
  );
  bake(
    'hero_rogue_2',
    [
      '......kkkkkkk.......',
      '.....kclllllck......',
      '....kccllllclck.....',
      '....kcccllcllck.....',
      '....kcdkkkkkdck.....',
      '....kdkkekkekdk.....',
      '...kckcrggggcrck....',
      '.kss.kcclrrlck..sk..',
      '.kst.kccgrrgcck.tsk.',
      '..k..kdcbbbbcdk..sk.',
      '.....kccgbbgcck...k.',
      '.....kdccllccdk.....',
      '....kdc.l..l.cdk....',
      '.....kdk....kdk.....',
      '.....kdk....kdk.....',
      '.....kkk....kkk.....',
      '....................',
      '....................',
      '....................',
      '....................',
    ],
    roguePal
  );

  // --- ENEMIES ---
  bake(
    'enemy_slime',
    [
      '................',
      '................',
      '................',
      '................',
      '.....kkkkkk.....',
      '...kkggggggkk...',
      '..kgllgggggggk..',
      '.kgllgggggggggk.',
      '.kgggkggggkgggk.',
      '.kggkggggggkggk.',
      '.kddddggggddddk.',
      '.kddddddddddddk.',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
    ],
    { k: INK, g: '#4c995f', l: '#8ce399', d: '#285233' }
  );

  bake(
    'enemy_skeleton',
    [
      '.....kkkkkk.....',
      '....kwwwwwwk....',
      '...kwwkkkkwwk...',
      '...kwkrkkrkwk...',
      '...kwwwwwwwwk...',
      '....kdkkkdkk....',
      '...kwkwwwwkwk...',
      '..kswk.ww.kwsk..',
      '..k.wkwwwwkw.k..',
      '....k.kwwk.k....',
      '....k.kddk.k....',
      '....kwk..kwk....',
      '....kwk..kwk....',
      '....kdk..kdk....',
      '....kkk..kkk....',
      '................',
    ],
    { k: INK, w: '#d8d4cc', d: '#8b857b', r: '#ff5252', s: '#a4aebd' }
  );

  bake(
    'enemy_goblin',
    [
      '................',
      '....k......k....',
      '...kgk.kk.kgk...',
      '..kggklgglkggk..',
      '...kgykyykygk...',
      '....kggkkggk....',
      '...kbbggggbbk...',
      '..ksbbggggbbk...',
      '..k.kbbggbbk.w..',
      '....kdd..ddk.w..',
      '....kgk..kgk....',
      '....kdk..kdk....',
      '....kkk..kkk....',
      '................',
      '................',
      '................',
    ],
    { k: INK, g: '#5a8f3e', l: '#85ba56', d: '#355423', y: '#ffd84d', b: '#69472a', s: '#b4bcc9', w: '#8a5d36' }
  );

  bake(
    'enemy_cultist',
    [
      '......kkkk......',
      '.....kppppk.....',
      '....kplllppk....',
      '...kpkkkkkkpk...',
      '...kpkrkkrkpk...',
      '...kpkkkkkkpk...',
      '...kppggggppk...',
      '..kppplllpppk...',
      '..kdppggggppdk..',
      '..kdppllllppdk..',
      '..kdppppppppdk..',
      '...kdppppppdk...',
      '...kggkkkkggk...',
      '....kkk..kkk....',
      '................',
      '................',
    ],
    { k: INK, p: '#5c285e', l: '#964999', d: '#321436', g: '#c98836', r: '#ff5cf4' }
  );

  bake(
    'enemy_hound',
    [
      '................',
      '................',
      '...kk.....kk....',
      '..kfrk...krfk...',
      '..kffrkkkrffk...',
      '.kfffoyyyofffk..',
      '.kffoofffooffk..',
      '.kdffofffofddk..',
      '..kddfffffddk...',
      '..kdfk...kdfk...',
      '..kdkk...kdkk...',
      '...kk.....kk....',
      '................',
      '................',
      '................',
      '................',
    ],
    { k: INK, f: '#a83623', r: '#e0582f', o: '#ff9e36', y: '#fff06e', d: '#521b13' }
  );

  bake(
    'enemy_golem',
    [
      '....kkkkkkkk....',
      '..kkssllllsskk..',
      '.kssllssssllssk.',
      '.ksdkksssskkdsk.',
      '.ksdkckkkkckdsk.',
      '.kddssssssssddk.',
      'kkssslcggclssskk',
      'kssddssssssddssk',
      'kdsd.sdddds.dsdk',
      'kdk..sdddds..kdk',
      'kk...sd..ds...kk',
      '....kss..ssk....',
      '....kdd..ddk....',
      '....kkk..kkk....',
      '................',
      '................',
    ],
    { k: INK, s: '#6e707a', l: '#a4a7b5', d: '#3e404a', c: '#63d8ff', g: '#d99a3e' }
  );

  bake(
    'enemy_wraith',
    [
      '.....kkkkkk.....',
      '....kcccccck....',
      '...kclllllcck...',
      '...kckkkkkkck...',
      '...kckwkkwkck...',
      '...kcckkkkcck...',
      '..kcccllllccck..',
      '..kdcccllcccddk.',
      '.kdccddddddccdk.',
      '.k.kddccccddk.k.',
      '....kdc..cdk....',
      '...kdc.kd.cdk...',
      '...kk..kk..kk...',
      '................',
      '................',
      '................',
    ],
    { k: INK, c: '#336b87', l: '#68b6d9', d: '#1c394a', w: '#d6fbff' }
  );

  bake(
    'enemy_knight',
    [
      '.....gkkkkk.....',
      '....gklssslk....',
      '....kslssslk....',
      '....kdkrrkdk....',
      '....kdkkkkdk....',
      '...kgssssssgk...',
      '..kssgrrrrgssk..',
      '.klssgrrrrgssdl.',
      '.k.kgssssssgk.k.',
      '....kdggggdk....',
      '....kds..sdk....',
      '....kds..sdk....',
      '....kdk..kdk....',
      '....kkk..kkk....',
      '................',
      '................',
    ],
    { k: INK, s: '#52576b', l: '#8c94b0', d: '#282b38', g: '#c99438', r: '#b83244' }
  );

  // --- FLOOR 5 MINI-BOSS: IRON WARDEN (20x20) ---
  bake(
    'boss_warden',
    [
      '..gg....kkkk....gg..',
      '..kgk..kssslk..kgk..',
      '..kggkkslssslkkggk..',
      '...kssdkkkkkkdssk...',
      '...ksdkrkkkkkrkdsk..',
      '...kssdkkkkkkdssk...',
      '..kssllggggggllssk..',
      '.kssllgssssssgllssk.',
      '.kssdggssrrssggdssk.',
      'kssddggssrrssggddssk',
      'kssddggssssssggddssk',
      'kdsdk.kggggggk.kdsdk',
      'kdk...kdsddsdk...kdk',
      'kk....kss..ssk....kk',
      '......kss..ssk......',
      '......kds..sdk......',
      '......kdk..kdk......',
      '......kkk..kkk......',
      '....................',
      '....................',
    ],
    { k: INK, s: '#6e7382', l: '#aeb5c7', d: '#353845', g: '#d99a3e', r: '#ff5238' }
  );

  // --- FLOOR 10 BOSS: OBSIDIAN ARCHON (22x22) ---
  bake(
    'boss_archon',
    [
      '...gg............gg...',
      '..kmgk...kkkk...kgmk..',
      '..kmmgk.kppppk.kgmmk..',
      '...kppkkpllllpkppkk...',
      '....kppdkkkkkkdppk....',
      '...kpmdkckkkkckdmpk...',
      '...kppdkkkkkkkkdppk...',
      '..kppplgggggggglpppk..',
      '.kmppllgppppppgllppmk.',
      '.kppdlggppccppggldppk.',
      'kppddlgppccccppglddppk',
      'kppddlgppppppppglddppk',
      'kmpddk.kggggggk.kddpmk',
      'kddk...kpplllpk...kddk',
      '.kk...kdpplllpdk...kk.',
      '......kdpplllpdk......',
      '.....kddpp..ppddk.....',
      '.....kddk.kk.kddk.....',
      '......kk..kk..kk......',
      '......................',
      '......................',
      '......................',
    ],
    { k: INK, p: '#3d1c4d', l: '#733891', d: '#1d0d26', m: '#df69ff', c: '#ffed8a', g: '#e0a43b' }
  );

  // --- MERCHANT NPC ---
  bake(
    'npc_merchant',
    [
      '.....kkkkkk.....',
      '....kggggggk....',
      '...kgbllllbgk...',
      '...kbbhhhhbbk...',
      '...kbkdkkdkbk...',
      '...kbbhhhhbbk...',
      '..kggbllllbggk..',
      '..kgbbggggbbgk..',
      '..kbbbggggbbbk..',
      '..kdbbbbbbbbdk..',
      '...kdbbbbbddk...',
      '...kggggggggk...',
      '....kdd..ddk....',
      '....kkk..kkk....',
      '................',
      '................',
    ],
    { k: INK, b: '#40614c', l: '#679175', d: '#24382c', g: '#e0a43b', h: '#e6be9c' }
  );

  // --- PROPS ---
  bake(
    'chest_closed',
    [
      '................',
      '................',
      '..kkkkkkkkkkkk..',
      '.kggbbbbbbbbggk.',
      '.kgbllllllllbgk.',
      '.kggbbbbbbbbggk.',
      '.kgggggkkgggggk.',
      '.kbbbbkyykbbbbk.',
      '.kbbbbkggkbbbbk.',
      '.kddbbkkkkbbddk.',
      '.kddddddddddddk.',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
      '................',
    ],
    { k: INK, b: '#754926', l: '#a66b3a', d: '#472b15', g: '#d99a3e', y: '#ffe073' }
  );
  bake(
    'chest_open',
    [
      '..kkkkkkkkkkkk..',
      '.kddddddddddddk.',
      '.kdggggggggggdk.',
      '..kkkkkkkkkkkk..',
      '.kggyyyyyyyyggk.',
      '.kbyyyyyyyyyybk.',
      '.kggbbbbbbbbggk.',
      '.kbbbbkggkbbbbk.',
      '.kddbbbbbbbbddk.',
      '.kddddddddddddk.',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { k: INK, b: '#754926', d: '#472b15', g: '#d99a3e', y: '#ffe073' }
  );

  // Disguised trap chest (looks almost identical with a faint crimson seam glint)
  bake(
    'chest_trap',
    [
      '................',
      '................',
      '..kkkkkkkkkkkk..',
      '.kggbbbbbbbbggk.',
      '.kgbllllllllbgk.',
      '.kggbbbbbbbbggk.',
      '.kgggggkkgggggk.',
      '.kbbbbkrrkbbbbk.',
      '.kbbbbkggkbbbbk.',
      '.kddbbkkkkbbddk.',
      '.kddddddddddddk.',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
      '................',
    ],
    { k: INK, b: '#754926', l: '#a66b3a', d: '#472b15', g: '#d99a3e', r: '#b83737' }
  );

  // Ravenous Mimic chest enemy (18x18)
  bake(
    'enemy_mimic',
    [
      '..kkkkkkkkkkkkkk..',
      '.kggbbbbbbbbbbggk.',
      '.kgbllllllllllbgk.',
      '.kggbrrkbbkrrbggk.',
      '.kggbeebbbbeebggk.',
      '.kwkwkwkwkwkwkwkw.',
      'kdkkdddddddddkkdk.',
      'kdkdrrmmmmmrrdkdk.',
      'kdkdrrrmmmmrrdkdk.',
      '.kwkwkwkwkwkwkwkw.',
      '.kggbbbbbbbbbbggk.',
      '.kbbbbkggggkbbbbk.',
      '.kddbbkggggkbbddk.',
      '.kddddkkkkkkddddk.',
      '..kdkk......kkdk..',
      '..kkk........kkk..',
      '..................',
      '..................',
    ],
    {
      k: INK,
      b: '#7a4520',
      l: '#b36b32',
      d: '#3b1e0e',
      g: '#d99a3e',
      w: '#f7f2e8',
      r: '#d93848',
      m: '#ff6e7e',
      e: '#ffea70',
    }
  );

  bake(
    'crate',
    [
      '................',
      '..kkkkkkkkkkkk..',
      '.kbllllllllllbk.',
      '.kblbbbbbbbblbk.',
      '.kbbkbbbbbbkbbk.',
      '.kbbbkbbbbkbbbk.',
      '.kbbbbkbbkbbbbk.',
      '.kbbbbkbbkbbbbk.',
      '.kbbbkbbbbkbbbk.',
      '.kbbkbbbbbbkbbk.',
      '.kbdbbbbbbbbdbk.',
      '.kddddddddddddk.',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
    ],
    { k: INK, b: '#785032', l: '#a6754e', d: '#452c1b' }
  );

  // --- FLOOR OBJECTIVE LEVERS (16x16) ---
  bake(
    'lever_off',
    [
      '................',
      '..kkkk..........',
      '.krrryk.........',
      '.krrryk.........',
      '..ksskk.........',
      '...kss..........',
      '....ksk.........',
      '.....ksk........',
      '..kkkkkkkkkkkk..',
      '.kssllllllllssk.',
      '.kssddddddddssk.',
      '.kdggdssssdggdk.',
      '.kddddddddddddk.',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
    ],
    { k: INK, r: '#d9534f', y: '#ffd27a', s: '#7d8594', l: '#bac4d4', d: '#3d424f', g: '#d99a3e' }
  );
  bake(
    'lever_on',
    [
      '................',
      '..........kkkk..',
      '.........kcclyk.',
      '.........kcclyk.',
      '.........kkssk..',
      '..........ssk...',
      '.........ksk....',
      '........ksk.....',
      '..kkkkkkkkkkkk..',
      '.kssllllllllssk.',
      '.kssddddddddssk.',
      '.kdggdccccdggdk.',
      '.kddddddddddddk.',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
    ],
    { k: INK, c: '#5ec97e', l: '#b3ffd0', y: '#fff7ad', s: '#7d8594', d: '#3d424f', g: '#d99a3e' }
  );

  // --- ITEM / LOOT / ABILITY ICONS (12x12) ---
  bake(
    'loot_gold',
    [
      '............',
      '....kkkk....',
      '..kkyyyykk..',
      '.kyyllyyggk.',
      '.kylykyyggk.',
      '.kyyykygggk.',
      '.kgyykyggdk.',
      '.kggggggddk.',
      '..kkddddkk..',
      '....kkkk....',
      '............',
      '............',
    ],
    { k: INK, y: '#f5c242', l: '#fff29c', g: '#c98e1e', d: '#78510d' }
  );

  bake(
    'loot_potion',
    [
      '....kkkk....',
      '....kwwk....',
      '....kggk....',
      '...kgrrgk...',
      '..krrrrrrk..',
      '.krlrrrrrrk.',
      '.krlrrrrdrk.',
      '.krrrrrrdrk.',
      '.krrdddrrdk.',
      '..kddddrdk..',
      '...kkkkkk...',
      '............',
    ],
    { k: INK, w: '#b08968', g: '#c4d2e0', r: '#e04156', l: '#ff96a3', d: '#821c29' }
  );

  bake(
    'loot_mana',
    [
      '....kkkk....',
      '....kwwk....',
      '....kggk....',
      '...kgbbgk...',
      '..kbbbbbbk..',
      '.kblbbbbbbk.',
      '.kblbbbbdbk.',
      '.kbbbbbbdbk.',
      '.kbbdddbbdk.',
      '..kddddbdk..',
      '...kkkkkk...',
      '............',
    ],
    { k: INK, w: '#b08968', g: '#c4d2e0', b: '#3d8bff', l: '#a8d5ff', d: '#1d4587' }
  );

  bake(
    'item_sword',
    [
      '.........kk.',
      '........kslk',
      '.......kslk.',
      '......kslk..',
      '.....kslk...',
      '..k.kslk....',
      '..kgksk.....',
      '...kgk......',
      '..kbkgk.....',
      '.kbk.k......',
      '.kk.........',
      '............',
    ],
    { k: INK, s: '#9ba5b5', l: '#dce5f2', g: '#d99a3e', b: '#784c2a' }
  );

  bake(
    'item_staff',
    [
      '.......kk...',
      '......kcck..',
      '.....kcllck.',
      '......kcck..',
      '.....kggk...',
      '....kwwk....',
      '...kwwk.....',
      '..kwwk......',
      '.kwwk.......',
      '.kwk........',
      '..k.........',
      '............',
    ],
    { k: INK, c: '#54b2ff', l: '#c4edff', g: '#d99a3e', w: '#784c2a' }
  );

  bake(
    'item_dagger',
    [
      '............',
      '........kk..',
      '.......kslk.',
      '......kslk..',
      '.....kslk...',
      '....kslk....',
      '...kgsk.....',
      '..kbkgk.....',
      '.kbk........',
      '.kk.........',
      '............',
      '............',
    ],
    { k: INK, s: '#8fa3a3', l: '#d6f5df', g: '#5ec97e', b: '#3e3847' }
  );

  bake(
    'item_shield',
    [
      '..kkkkkkkk..',
      '.kggggggggk.',
      '.kgsllllsgk.',
      '.kgsllsssgk.',
      '.kgssssdsgk.',
      '.kgsssddsgk.',
      '..kgssddgk..',
      '..kgssddgk..',
      '...kgddgk...',
      '....kggk....',
      '.....kk.....',
      '............',
    ],
    { k: INK, g: '#d99a3e', s: '#7e8699', l: '#c4cde0', d: '#454a59' }
  );

  bake(
    'item_armor',
    [
      '..kkk..kkk..',
      '.kssskksssk.',
      '.kslssssslk.',
      '.kdsggggsdk.',
      '..kssssssk..',
      '..kssggssk..',
      '..kdsddsdk..',
      '..kssggssk..',
      '..kdsddsdk..',
      '...kkkkkk...',
      '............',
      '............',
    ],
    { k: INK, s: '#7e8699', l: '#c4cde0', d: '#454a59', g: '#d99a3e' }
  );

  bake(
    'item_helmet',
    [
      '....kkkk....',
      '..kksssskk..',
      '.kssllllssk.',
      '.ksggggggsk.',
      '.ksdssssdsk.',
      '.ksdkkkkds..',
      '.ksdk..kds..',
      '.kssk..kssk.',
      '..kk....kk..',
      '............',
      '............',
      '............',
    ],
    { k: INK, s: '#7e8699', l: '#c4cde0', d: '#454a59', g: '#d99a3e' }
  );

  bake(
    'item_ring',
    [
      '............',
      '....kcck....',
      '...kcllck...',
      '...kggggk...',
      '..kgk..kgk..',
      '..kgk..kgk..',
      '..kgk..kgk..',
      '...kggggk...',
      '....kkkk....',
      '............',
      '............',
      '............',
    ],
    { k: INK, g: '#e0a43b', c: '#63a4f5', l: '#d4ebff' }
  );

  bake(
    'item_amulet',
    [
      '...k....k...',
      '...kg..gk...',
      '....kggk....',
      '....kggk...',
      '...kgppgk...',
      '..kppmmppk..',
      '..kplmmppk..',
      '..kppddppk..',
      '...kgppgk...',
      '....kkkk....',
      '............',
      '............',
    ],
    { k: INK, g: '#d99a3e', p: '#6f369e', m: '#c27dff', l: '#edd6ff', d: '#3d1b59' }
  );

  // Ability icons (12x12)
  bake('icon_whirlwind', [
    '....kkkk....',
    '..kkllllkk..',
    '.klss..ssl..',
    'kl..kkkk..sk',
    'ks.kssslk.sk',
    'ks.ks..sk.sk',
    'ks.kssssk.sk',
    'ks..kkkk..lk',
    '.kss..ssllk.',
    '..kksssskk..',
    '....kkkk....',
    '............',
  ], { k: INK, s: '#e07a52', l: '#ffd6ba' });

  bake('icon_shield', [
    '..kkkkkkkk..',
    '.kggggggggk.',
    '.kgllllllgk.',
    '.kglsssslgk.',
    '.kgssllssgk.',
    '.kgssssssgk.',
    '..kgssssgk..',
    '..kgsddsgk..',
    '...kgddgk...',
    '....kggk....',
    '.....kk.....',
    '............',
  ], { k: INK, g: '#f2c15a', s: '#7e8699', l: '#fff2cc', d: '#484d5e' });

  bake('icon_warcry', [
    '....k..k....',
    '...krk.rk...',
    '..krrkrrk...',
    '.krrrrrrrk..',
    '.kroyyyork..',
    '.krooooork..',
    '..krroorrk..',
    '..krrkkrrk..',
    '...k....k...',
    '..k.k..k.k..',
    '............',
    '............',
  ], { k: INK, r: '#d9534f', o: '#ff964f', y: '#fff08a' });

  bake('icon_quake', [
    '.....kk.....',
    '....kyyk....',
    '...koyyok...',
    '..krroorrk..',
    '.kddkrkddk..',
    'kddk.k.kddk.',
    'kdk.kdk.kdk.',
    'kddkdkdkddk.',
    '.kkkkkkkkk..',
    '............',
    '............',
    '............',
  ], { k: INK, y: '#fff08a', o: '#ff9e36', r: '#d9534f', d: '#695d6e' });

  bake('icon_fireball', [
    '.....kk.....',
    '....krrk....',
    '...krorrk...',
    '..kroyorrk..',
    '.krooyyorrk.',
    '.kroyyyorrk.',
    '.krooyyorrk.',
    '..krroorrk..',
    '...krrrrk...',
    '....kkkk....',
    '............',
    '............',
  ], { k: INK, r: '#d9482e', o: '#ff8a36', y: '#fff08a' });

  bake('icon_frost', [
    '.....kk.....',
    '..k.kcck.k..',
    '.kckkllkkck.',
    '..kcllllck..',
    '.kkllwwllkk.',
    'kcllwwwwllck',
    '.kkllwwllkk.',
    '..kcllllck..',
    '.kckkllkkck.',
    '..k.kcck.k..',
    '.....kk.....',
    '............',
  ], { k: INK, c: '#3d99d9', l: '#8ce0ff', w: '#e8fbff' });

  bake('icon_blink', [
    '......kk....',
    '.....kmmk...',
    '...kkmmllk..',
    '..kmmllwwk..',
    '.kmmllwwk...',
    '..kmmllk....',
    '...kmmk.k...',
    '....kk.kmk..',
    '..k....k.k..',
    '.kmk........',
    '..k.........',
    '............',
  ], { k: INK, m: '#8a52e0', l: '#c89eff', w: '#f5ebff' });

  bake('icon_meteor', [
    '........kk..',
    '.......krrk.',
    '......kror..',
    '.....kroyk..',
    '...kkoyyyk..',
    '..kroyyyork.',
    '.kroyyyorrk.',
    '.krrroorrrk.',
    '..krrrrrrk..',
    '...kkkkkk...',
    '............',
    '............',
  ], { k: INK, r: '#c94328', o: '#ff8833', y: '#fff199' });

  bake('icon_dash', [
    '............',
    '......kkk...',
    '....kkllmk..',
    '..kkmmllmmk.',
    '.kmmmmllwmk.',
    '..kkmmllmmk.',
    '....kkllmk..',
    '......kkk...',
    '............',
    '............',
    '............',
    '............',
  ], { k: INK, m: '#6e52b8', l: '#b194ff', w: '#f0ebff' });

  bake('icon_venom', [
    '....k..k....',
    '...kgkkgk...',
    '..kggllggk..',
    '.kgllwwllgk.',
    '.kggllgggk..',
    '..kggdgggk..',
    '..kddgddk...',
    '...kdddk....',
    '....kdk.....',
    '.....k......',
    '............',
    '............',
  ], { k: INK, g: '#4bb867', l: '#96f2aa', d: '#236935', w: '#e8ffed' });

  bake('icon_smoke', [
    '............',
    '...kkkkk....',
    '..klllllk...',
    '.klwwllslk..',
    'klssllssllk.',
    'kssslsssssk.',
    '.kssssssssk.',
    '..kddddddk..',
    '...kkkkkk...',
    '............',
    '............',
    '............',
  ], { k: INK, w: '#e2e6ed', l: '#a7b0bf', s: '#6e7585', d: '#414652' });

  bake('icon_execute', [
    '.........kk.',
    '........krrk',
    '.......krrlk',
    '......krslk.',
    '.....krslk..',
    '..k.krslk...',
    '..krrssk....',
    '...krgk.....',
    '..kbk.k.....',
    '.kbk........',
    '.kk.........',
    '............',
  ], { k: INK, r: '#d93850', l: '#ff99a8', s: '#a5adbd', g: '#e0a43b', b: '#40343d' });

  // --- INTERACTIVE FLOOR NPCs (16x16) ---
  bake('npc_scholar', [
    '.....kkkkkk.....',
    '....kbbbbbbk....',
    '...kbbllbbllk...',
    '...kbbhhhhbbk...',
    '...kbhkhhkhbk...',
    '....khhhhhhk....',
    '...kccgggccck...',
    '..kcclggglccck..',
    '..kcclccclccck..',
    '..kbbcccccwbbk..',
    '...kccccccwck...',
    '...kccckccckk...',
    '...kdddkdddk....',
    '...kdddkdddk....',
    '....kkk.kkk.....',
    '................',
  ], { k: INK, b: '#2b4f8c', l: '#6bb3ff', h: '#ecc29f', c: '#233b69', g: '#f2c261', w: '#f5ebd1', d: '#192238' });

  bake('npc_hermit', [
    '.....kkkkkk.....',
    '....kssssssk....',
    '...ksslllsssk...',
    '...ksshhhhssk...',
    '...kshkhhkhsk...',
    '...khhhhhhhhk...',
    '...krrgggrrrk...',
    '..krrsgggsrrrk..',
    '..ksssrrrssssk..',
    '..kssbrrrrbssk..',
    '...kssrrrskk....',
    '...kdddkdddk....',
    '...kdddkdddk....',
    '...kbbk.kbbk....',
    '...kkk...kkk....',
    '................',
  ], { k: INK, s: '#8f98a6', l: '#dce4f0', h: '#e3b58f', r: '#b55233', g: '#e8b34a', b: '#5c3c24', d: '#454c5c' });

  bake('npc_jester', [
    '..kk..kkkk..kk..',
    '.kppkkmmmmkkppk.',
    '.kpkkpmmmmpkkpk.',
    '..kk.khhhhk.kk..',
    '....khkhhkhk....',
    '....khhhhhhk....',
    '...kppgggmmpk...',
    '..kpppmmmmpppk..',
    '..khhpmmmmphhk..',
    '...kpppmmmppk...',
    '...kmmk..kppk...',
    '...kpmk..kmpk...',
    '...kddk..kddk...',
    '...kkk....kkk...',
    '................',
    '................',
  ], { k: INK, p: '#ff5fa2', m: '#7348b0', h: '#f5d2be', g: '#f7d154', d: '#36234a' });

  bake('npc_pilgrim', [
    '.....kkkkkk.....',
    '....kwwwwwwk....',
    '...kwwllllwwk...',
    '...kwlhhhhwwk...',
    '...kwhkhhkhwk...',
    '....khhhhhhk....',
    '...kggllggglk...',
    '..kgllllllggk...',
    '..kggllwllggk...',
    '..khhllwllhhk...',
    '...klllwlllk....',
    '...klllwlllk....',
    '...kdddkdddk....',
    '...kkk...kkk....',
    '................',
    '................',
  ], { k: INK, w: '#e6f5ed', l: '#4a9e74', h: '#ecc4a4', g: '#f2c661', d: '#2d523f' });

  bake('npc_dwarf', [
    '.....kkkkkk.....',
    '....kggssggk....',
    '...kssllssllk...',
    '...kshkhhkhsk...',
    '...khhhhhhhhk...',
    '..kbbboooobbbk..',
    '..kboooooobobk..',
    '..kssbboobbssk..',
    '.kssbssssssbssk.',
    '.kbbksssssskbbk.',
    '..kk.kddddk.kk..',
    '.....kdkkdk.....',
    '.....kdkkdk.....',
    '.....kkk.kkk....',
    '................',
    '................',
  ], { k: INK, s: '#7d8594', l: '#c4cddb', g: '#e0a943', h: '#e3b088', o: '#b85b28', b: '#5c3c24', d: '#3f4552' });

  bake('npc_ghost', [
    '.....kkkkkk.....',
    '....kllwwllk....',
    '...klwwllwwlk...',
    '...klwkwkwlwk...',
    '...klwwwwwwlk...',
    '...kllwwwwllk...',
    '..klcclwwlcclk..',
    '..kcclccccclck..',
    '..kcclccccclck..',
    '...kcccccccck...',
    '...kcckcckcck...',
    '..kcck.kk.kcck..',
    '..kk......kk....',
    '................',
    '................',
    '................',
  ], { k: '#1c1433', w: '#f0e8ff', l: '#c494ff', c: '#7c52b8' });

  // --- ANCIENT BRAZIER (16x16) ---
  bake('brazier_off', [
    '................',
    '................',
    '................',
    '................',
    '...kkkkkkkkkk...',
    '..kddssssssddk..',
    '..ksddccccddsk..',
    '...kddddddddk...',
    '....kssggssk....',
    '.....kddddk.....',
    '.....kddddk.....',
    '....kssddssk....',
    '...kddddddddk...',
    '...kkkkkkkkkk...',
    '................',
    '................',
  ], { k: INK, s: '#7a808f', d: '#3a3d47', c: '#262129', g: '#a67b32' });

  bake('brazier_on', [
    '.......yy.......',
    '......yoo.......',
    '.....oooyy......',
    '....ooorryoo....',
    '...krrryyrrrk...',
    '..kddoorrooddk..',
    '..ksddooooodsk..',
    '...kddddddddk...',
    '....kssggssk....',
    '.....kddddk.....',
    '.....kddddk.....',
    '....kssddssk....',
    '...kddddddddk...',
    '...kkkkkkkkkk...',
    '................',
    '................',
  ], { k: INK, s: '#8f96a8', d: '#3a3d47', g: '#f2c155', r: '#e04f26', o: '#ff9c38', y: '#fff4a8' });

  // --- PATCH 0.03 NEW ENEMY ARCHETYPES (16x16) ---
  bake('enemy_archer', [
    '.....kkkkk......',
    '....kggvggk.....',
    '...kggwwwggk....',
    '...kgwkskwgk..b.',
    '...kgwwwwwgk.bs.',
    '....kgggggk..b.s',
    '..kkddddddd.kb.s',
    '.kdddwdddwwkkb.s',
    '.kddwdddddwk.b.s',
    '..kkdddddddk.bs.',
    '...kddk.kddk..b.',
    '...kdwk.kdwk....',
    '...kwwk.kwwk....',
    '...kkkk.kkkk....',
    '................',
    '................',
  ], { k: INK, g: '#3d4f3d', v: '#6d8a64', w: '#e6e1d4', s: '#c4cddb', d: '#2c332d', b: '#784c29' });

  bake('enemy_bloodmage', [
    '......kkk.......',
    '.....krrrk......',
    '....krrrrrk.....',
    '...krrkskrrk..g.',
    '...krrkskrrk.grg',
    '....krrrrrk..rgr',
    '...kkdddddrr.kk.',
    '..krrdddddrkrk..',
    '..krrddgddrrrk..',
    '..krrdddddrrrk..',
    '...krrdddrrrk...',
    '..krrddddrrrk...',
    '..krrkkkkkrrk...',
    '...kkk...kkk....',
    '................',
    '................',
  ], { k: INK, r: '#9e1c36', d: '#400b18', g: '#f2a64b', s: '#ff7092' });

  bake('enemy_stalker', [
    '......kkkk......',
    '.....kppppk.....',
    '....kppvvppk....',
    '...kppkggkppk...',
    '...kpvvvvvvpk...',
    '..kkppppppppkk.s',
    '.kddvvppppvvdk.s',
    '.kddvppkkppvdks.',
    '..kkppppppppksk.',
    '...kppk..kppk...',
    '...kddk..kddk...',
    '..kddk....kddk..',
    '..kkk......kkk..',
    '................',
    '................',
    '................',
  ], { k: INK, p: '#2f293d', v: '#53456b', d: '#1a1524', g: '#ff4f7a', s: '#b5d6ff' });

  // Patch 0.04: New 16-bit Weapon & Armor Icons (auto-upgraded with Scale2x/EPX bevels!)
  bake('item_halberd', [
    '...........kkk..',
    '..........kwwsk.',
    '.........ksswsk.',
    '........kssswk..',
    '.......kdksskk..',
    '......kdk.kkk...',
    '.....kdk...k....',
    '....kdk.........',
    '...kdk..........',
    '..kdk...........',
    '.kdk............',
    '.kk.............',
    '................',
    '................',
    '................',
    '................',
  ], { k: INK, s: '#b6c4d9', w: '#eef4ff', d: '#6e4729' });

  bake('item_spear', [
    '.............kk.',
    '............kwwk',
    '...........ksssk',
    '..........ksskk.',
    '.........kgkk...',
    '........kdk.....',
    '.......kdk......',
    '......kdk.......',
    '.....kdk........',
    '....kdk.........',
    '...kdk..........',
    '..kdk...........',
    '.kdk............',
    '.kk.............',
    '................',
    '................',
  ], { k: INK, s: '#b8c6db', w: '#f2f7ff', g: '#d9a441', d: '#6b472b' });

  bake('item_sabre', [
    '.............k..',
    '............kwk.',
    '...........kswk.',
    '..........kswk..',
    '.........kssk...',
    '........kssk....',
    '.......kssk.....',
    '......kssk......',
    '....kkggkk......',
    '...kggdgk.......',
    '..kddk.kk.......',
    '.kgdk...........',
    '.kkk............',
    '................',
    '................',
    '................',
  ], { k: INK, s: '#a8bcd6', w: '#f0f6ff', g: '#e0af4c', d: '#593622' });

  bake('item_falchion', [
    '............kkk.',
    '...........kwwwk',
    '..........kssswk',
    '.........kssswk.',
    '........kssssk..',
    '.......kssskk...',
    '......ksskk.....',
    '....kkggkk......',
    '...kggggk.......',
    '..kddk.k........',
    '.kddk...........',
    '.kgk............',
    '..k.............',
    '................',
    '................',
    '................',
  ], { k: INK, s: '#9fb0c9', w: '#ecf2fc', g: '#d99e2b', d: '#5c3824' });

  bake('item_mace', [
    '.........kk.kk..',
    '........kwwkssk.',
    '.......ksswsssk.',
    '........kkssskk.',
    '.......kssssk...',
    '.......kggkssk..',
    '......kdk..kk...',
    '.....kdk........',
    '....kdk.........',
    '...kdk..........',
    '..kdk...........',
    '.kgdk...........',
    '.kkk............',
    '................',
    '................',
    '................',
  ], { k: INK, s: '#919db5', w: '#dce4f2', g: '#d9a441', d: '#5c3a24' });

  bake('item_zweihander', [
    '..............kk',
    '.............kww',
    '............kssw',
    '...........ksswk',
    '..........ksswk.',
    '.........ksswk..',
    '........ksswk...',
    '.......ksswk....',
    '......ksswk.....',
    '...kkksswkk.....',
    '..kggggggk......',
    '...kddk.kk......',
    '..kddk..........',
    '.kddk...........',
    'kggk............',
    'kkk.............',
  ], { k: INK, s: '#9fb0cc', w: '#f0f6ff', g: '#e0af4c', d: '#4f301e' });

  bake('item_round_shield', [
    '.....kkkkkk.....',
    '...kkggggggkk...',
    '..kggwwwwwgggk..',
    '.kgwwbbbbbbwwgk.',
    '.kgwbbssssbbwgk.',
    'kgwbbsswwssbbwgk',
    'kgwbbswggwsbbwgk',
    'kgwbbswggwsbbwgk',
    'kgwbbsswwssbbwgk',
    '.kgwbbssssbbwgk.',
    '.kgwwbbbbbbwwgk.',
    '..kggwwwwwgggk..',
    '...kkggggggkk...',
    '.....kkkkkk.....',
    '................',
    '................',
  ], { k: INK, g: '#c99336', w: '#9c6e44', b: '#6e4729', s: '#c7d2e3' });

  bake('item_square_shield', [
    '..kkkkkkkkkkkk..',
    '.kggggggggggggk.',
    '.kgsswwwwwwssgk.',
    '.kgsbccccccbsgk.',
    '.kgsbcggggcbsgk.',
    '.kgsbcgwwgcbsgk.',
    '.kgsbcgwwgcbsgk.',
    '.kgsbcggggcbsgk.',
    '.kgsbccccccbsgk.',
    '.kgsbccccccbsgk.',
    '.kgsswwwwwwssgk.',
    '.kggggggggggggk.',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
  ], { k: INK, g: '#d9a441', s: '#a4b3cc', w: '#eef4ff', b: '#3d5178', c: '#263654' });

  bake('item_chainmail', [
    '...kkkk..kkkk...',
    '..ksssskkssssk..',
    '.ksswwsssswwssk.',
    '.ksswswsswswssk.',
    '..kkswsssswskk..',
    '...ksswswswsk...',
    '...kswswswswk...',
    '...kggggggggk...',
    '...ksswswswsk...',
    '...kswswswswk...',
    '...ksswswswsk...',
    '...kdsswwssdk...',
    '...kkkk..kkkk...',
    '................',
    '................',
    '................',
  ], { k: INK, s: '#7d8a9e', w: '#c4d0e0', d: '#4d5769', g: '#a67638' });

  bake('item_leather', [
    '...kkkk..kkkk...',
    '..kllllkkllllk..',
    '.kllbbllllbbllk.',
    '.kllblbbbbllbbk.',
    '..kklbbggbblkk..',
    '...kllbbbbllk...',
    '...klbbllbblkk..',
    '...kggggggggk...',
    '...klbbllbblkk..',
    '...kllbbbbllk...',
    '...kddbbbbddk...',
    '...kddk..kddk...',
    '...kkk....kkk...',
    '................',
    '................',
    '................',
  ], { k: INK, l: '#8c5a34', b: '#b87c4a', d: '#52321b', g: '#d9a441' });

  bake('item_lamellar', [
    '...kkkk..kkkk...',
    '..krrrrkkrrrrk..',
    '.krrggssssggrrk.',
    '.krrgssssssgrrk.',
    '..kksdssssdskk..',
    '...kssssssssk...',
    '...kddddddddk...',
    '...kssssssssk...',
    '...kggggggggk...',
    '...kddddddddk...',
    '...kssssssssk...',
    '...krrk..krrk...',
    '...kkk....kkk...',
    '................',
    '................',
    '................',
  ], { k: INK, s: '#9ba8bd', d: '#545f75', r: '#8f2930', g: '#e0af4c' });

  bake('item_gambeson', [
    '...kkkk..kkkk...',
    '..kttttkkttttk..',
    '.kttwwttttwwttk.',
    '.kttwttttttwttk.',
    '..kktwttttwtkk..',
    '...kttttttttk...',
    '...kddtddtddk...',
    '...kggggggggk...',
    '...kttttttttk...',
    '...kddtddtddk...',
    '...kttwttwttk...',
    '...kddk..kddk...',
    '...kkk....kkk...',
    '................',
    '................',
    '................',
  ], { k: INK, t: '#8c7d65', w: '#bfb093', d: '#594f3e', g: '#6e4729' });

  bake('item_plate', [
    '..kkkkk..kkkkk..',
    '.kwwssskkssswwk.',
    'ksswwsssssswwssk',
    'ksswsssssssswssk',
    '.kksdggwwggdskk.',
    '..ksswwwwwwssk..',
    '..kssssssssssk..',
    '..kggggggggggk..',
    '..kddssssssddk..',
    '..ksswwwwwwssk..',
    '..kddksssskddk..',
    '..kkk..kk..kkk..',
    '................',
    '................',
    '................',
    '................',
  ], { k: INK, s: '#8fa0bd', w: '#eef4ff', d: '#4e5b73', g: '#f0be59' });

  bake('item_silk', [
    '...kkkk..kkkk...',
    '..kbbbbkkbbbbk..',
    '.kbbccbbbbccbbk.',
    '.kbbcggggggcbbk.',
    '..kkbcwwwwcbkk..',
    '...kbbccccbbk...',
    '...kbbcggcbbk...',
    '...kggggggggk...',
    '..kbbbccccbbbk..',
    '..kbbccwwccbbk..',
    '..kddbbccbbddk..',
    '..kddbbbbbbddk..',
    '..kkkk....kkkk..',
    '................',
    '................',
    '................',
  ], { k: INK, b: '#2b4f99', c: '#4c7be0', d: '#192f5e', g: '#f2c15a', w: '#99d1ff' });

  bake('item_bow', [
    '......kkkk......',
    '....kkwwwwkk....',
    '...kwbkkkkswk...',
    '..kwbk....kssk..',
    '.kwbk......ksk..',
    '.kwk.......ksk..',
    '.kwk.......ksk..',
    '.kwbk......ksk..',
    '..kwbk....kssk..',
    '...kwbkkkkswk...',
    '....kkwwwwkk....',
    '......kkkk......',
  ], { k: INK, w: '#8a562d', b: '#c28046', s: '#dbe6f2' });

  bake('item_crossbow', [
    '........kkkk....',
    '.......kssssk...',
    '....kkkssllsk...',
    '..kkwwksssskk...',
    '.kwwbwwkkggsk...',
    '.kwwwwwkggksk...',
    '..kkwwksskksk...',
    '....kggk.kssk...',
    '...kwbk...kkk...',
    '..kwbk..........',
    '..kkk...........',
    '................',
  ], { k: INK, w: '#784824', b: '#b5743e', s: '#7d8a9e', l: '#dce6f5', g: '#d99a3e' });

  bake('item_wand', [
    '........kkk.....',
    '.......kllck....',
    '.......kccck....',
    '......kgggk.....',
    '.....kwwgk......',
    '....kwwk........',
    '...kwwk.........',
    '..kwwk..........',
    '.kggk...........',
    '.kkk............',
    '................',
    '................',
  ], { k: INK, c: '#75bfff', l: '#e0f4ff', g: '#e2a93b', w: '#6e4225' });

  bake('item_boots', [
    '..kkkk....kkkk..',
    '.kbbbbk..kbbbbk.',
    '.kblbbk..kblbbk.',
    '.kblbbk..kblbbk.',
    '.kggggk..kggggk.',
    '.kbbbbk..kbbbbk.',
    '.kbllbbkkbbllbk.',
    '.kbbbbbkkkbbllk.',
    '.kddbbbb..kddbk.',
    'kdddblbk..kdddbk',
    'kddddddk..kddddk',
    '.kkkkkk....kkkkk',
  ], { k: INK, b: '#8f5832', l: '#c4834e', d: '#4f2c17', g: '#e0af4c' });

  bake('item_greaves', [
    '..kkkk....kkkk..',
    '.kssssk..kssssk.',
    '.kswwsk..kswwsk.',
    '.kssssk..kssssk.',
    '.kggggk..kggggk.',
    '.kssddk..kssddk.',
    '.kswssk..kswssk.',
    '.kssssk..kssssk.',
    '.kddsssk.kssddk.',
    'kddsssskkssssddk',
    'kdddddk..kdddddk',
    '.kkkkk....kkkkk.',
  ], { k: INK, s: '#7d8ca3', w: '#dae4f5', d: '#424c5e', g: '#e6b84d' });

  // Patch 0.06a: Transcendent Tier Weapon Sprites
  bake('item_zaori_demiurge', [
    '.............ppk',
    '............pbbp',
    '...........pvvbp',
    '..........pbvbp.',
    '.........pbvbp..',
    '........pbvbp...',
    '.......pbvbp....',
    '......pbvbp.....',
    '.....pbvbp......',
    '..pppbvvppp.....',
    '.pvggvvggvp.....',
    '..ppkddkpp......',
    '..kddk..........',
    '.kdvdk..........',
    'pvvp............',
    '.pp.............',
  ], { k: INK, p: '#c25cff', b: '#160d24', v: '#5e1f8c', g: '#f2e0ff', d: '#2a183b' });

  bake('item_khan_warhammer', [
    '.......kkrrrkk..',
    '......kssssssrk.',
    '.....kswwrrrssk.',
    '......ksskksssk.',
    '.......krdkkkk..',
    '......kdk.krrk..',
    '.....kdk...kk...',
    '....kdk.........',
    '...kdk..........',
    '..kdk...........',
    '.kdk............',
    'kgdk............',
    'kkk.............',
    '................',
    '................',
    '................',
  ], { k: INK, s: '#8f99ab', w: '#dce4f2', r: '#d92647', g: '#e6a84c', d: '#522f24' });

  bake('item_club_and_spades', [
    '.........ceke...',
    '.......kekbbke..',
    '......kbsbbbbek.',
    '.....ke bsbssbek'.replace(/ /g, ''),
    '.....kbbbsbbbke.',
    '......kssbbssk..',
    '......kggksek...',
    '.....kdk..ke....',
    '....kdk.........',
    '...kdk..........',
    '..kdk...........',
    '.kgdk...........',
    'kggk............',
    'kkk.............',
    '................',
    '................',
  ], { k: INK, b: '#2b2f3d', s: '#c4d2e8', c: '#fff58a', e: '#5ecbff', g: '#d9a441', d: '#4f311d' });

  bake('item_washing_pole', [
    '...............c',
    '..............wc',
    '.............wsc',
    '............wsb.',
    '...........wsb..',
    '..........wsb...',
    '.........wsb....',
    '........wsb.....',
    '.......wsb......',
    '......wsb.......',
    '.....kggk.......',
    '....kddk........',
    '...kddk.........',
    '..kddk..........',
    '.kgdk...........',
    '.kkk............',
  ], { k: INK, c: '#72f0ff', w: '#f0fdff', s: '#9ed8f5', b: '#2b5f8c', g: '#d9b86c', d: '#23364a' });
}

export function getSprite(key: string): HTMLCanvasElement | undefined {
  if (cache.size === 0) initSprites();
  return cache.get(key);
}

export function getAllSpriteKeys(): string[] {
  if (cache.size === 0) initSprites();
  return Array.from(cache.keys());
}

export function warmSpriteDataUrlBatch(keys: string[], startIndex: number, batchSize: number): number {
  if (cache.size === 0) initSprites();
  const end = Math.min(keys.length, startIndex + batchSize);
  for (let i = startIndex; i < end; i++) {
    const key = keys[i];
    if (!dataUrlCache.has(key)) {
      const cv = cache.get(key);
      if (cv) dataUrlCache.set(key, cv.toDataURL());
    }
  }
  return end;
}

export function getSpriteDataUrl(key: string): string {
  if (cache.size === 0) initSprites();
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const cv = cache.get(key);
  if (!cv) return '';
  const url = cv.toDataURL();
  dataUrlCache.set(key, url);
  return url;
}
