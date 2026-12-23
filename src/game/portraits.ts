// Patch 0.04: Crisp 16-bit JRPG Character & NPC Bust Portraits (64×64 offscreen canvases)
// Drawn procedurally with layered shading, warm/cool rim lighting, expressive eyes, specular glints,
// and optional blinking / speaking mouth frames for DialogueBox & Character Select.

const portraitCache = new Map<string, HTMLCanvasElement>();

function makeCv(w = 64, h = 64): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [cv, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function poly(ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string, stroke?: string): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  topCol: string,
  midCol: string,
  botCol: string,
  glowCol: string,
  glowX = 32,
  glowY = 26,
  sparkles?: string
): void {
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, topCol);
  g.addColorStop(0.55, midCol);
  g.addColorStop(1, botCol);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  const rg = ctx.createRadialGradient(glowX, glowY, 2, glowX, glowY, 30);
  rg.addColorStop(0, glowCol);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle 16-bit checkerboard dither band near bottom
  ctx.fillStyle = 'rgba(8,6,14,0.22)';
  for (let y = 48; y < 64; y += 2) {
    for (let x = (y % 4 === 0 ? 0 : 1); x < 64; x += 2) {
      ctx.fillRect(x, y, 1, 1);
    }
  }

  if (sparkles) {
    ctx.fillStyle = sparkles;
    px(ctx, 10, 12, 2, 2, sparkles);
    px(ctx, 51, 16, 2, 2, sparkles);
    px(ctx, 14, 34, 1, 1, sparkles);
    px(ctx, 53, 29, 1, 1, sparkles);
  }
}

function drawFrameBorder(ctx: CanvasRenderingContext2D, accent: string): void {
  ctx.strokeStyle = 'rgba(10,8,16,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 62, 62);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1;
  ctx.strokeRect(2.5, 2.5, 59, 59);
  ctx.globalAlpha = 1;
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  lx: number,
  rx: number,
  y: number,
  iris: string,
  highlight = '#ffffff',
  blink = false,
  glow = false
): void {
  if (blink) {
    px(ctx, lx, y + 2, 5, 1, '#120d1c');
    px(ctx, rx, y + 2, 5, 1, '#120d1c');
    return;
  }
  if (glow) {
    ctx.save();
    ctx.fillStyle = iris;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(lx - 1, y - 1, 7, 6);
    ctx.fillRect(rx - 1, y - 1, 7, 6);
    ctx.restore();
  }
  // Upper lash / lid
  px(ctx, lx - 1, y - 1, 7, 1, '#100c1a');
  px(ctx, rx - 1, y - 1, 7, 1, '#100c1a');
  // Sclera
  px(ctx, lx, y, 5, 4, glow ? iris : '#eef0f7');
  px(ctx, rx, y, 5, 4, glow ? iris : '#eef0f7');
  // Iris + pupil
  px(ctx, lx + 1, y, 3, 4, iris);
  px(ctx, rx + 1, y, 3, 4, iris);
  px(ctx, lx + 2, y + 1, 2, 2, glow ? '#ffffff' : '#120d1c');
  px(ctx, rx + 2, y + 1, 2, 2, glow ? '#ffffff' : '#120d1c');
  // Specular glint
  px(ctx, lx + 1, y, 1, 1, highlight);
  px(ctx, rx + 1, y, 1, 1, highlight);
}

function drawFaceBase(
  ctx: CanvasRenderingContext2D,
  skinLo: string,
  skinMid: string,
  skinHi: string,
  mouthCol: string,
  talking: boolean,
  scar = false
): void {
  // Neck
  px(ctx, 25, 39, 14, 9, skinLo);
  px(ctx, 27, 39, 10, 8, skinMid);
  // Chin shadow
  px(ctx, 25, 38, 14, 3, skinLo);
  // Ears
  px(ctx, 18, 25, 3, 7, skinLo);
  px(ctx, 19, 26, 2, 5, skinMid);
  px(ctx, 43, 25, 3, 7, skinLo);
  px(ctx, 43, 26, 2, 5, skinMid);
  // Face oval
  poly(
    ctx,
    [
      [21, 17],
      [43, 17],
      [45, 29],
      [40, 38],
      [32, 41],
      [24, 38],
      [19, 29],
    ],
    skinMid,
    '#120d1c'
  );
  // Forehead & cheek light (top-left warm light)
  px(ctx, 22, 19, 15, 7, skinHi);
  px(ctx, 22, 27, 7, 5, skinHi);
  // Right cheek shade
  px(ctx, 37, 25, 6, 10, skinLo);
  // Nose bridge & tip
  px(ctx, 31, 25, 2, 6, skinHi);
  px(ctx, 32, 29, 2, 2, skinLo);
  px(ctx, 30, 31, 4, 1, skinLo);
  // Cheek blush / subtle warmth
  px(ctx, 22, 31, 3, 2, 'rgba(214,98,98,0.22)');
  px(ctx, 39, 31, 3, 2, 'rgba(214,98,98,0.18)');
  if (scar) {
    px(ctx, 36, 21, 1, 9, '#9e5954');
    px(ctx, 37, 25, 1, 6, '#9e5954');
    px(ctx, 35, 25, 1, 1, '#f0baa2');
  }
  // Mouth (animated when speaking)
  if (talking) {
    px(ctx, 28, 34, 8, 4, '#240f17');
    px(ctx, 29, 34, 6, 1, '#f0e8e4');
    px(ctx, 29, 37, 6, 1, '#c95a66');
  } else {
    px(ctx, 28, 35, 8, 1, mouthCol);
    px(ctx, 30, 36, 4, 1, skinLo);
  }
}

function renderPortrait(key: string, talking: boolean): HTMLCanvasElement {
  const [cv, ctx] = makeCv(64, 64);

  switch (key) {
    case 'warrior': {
      drawBackdrop(ctx, '#1e1116', '#3d1d20', '#160d12', 'rgba(240,126,65,0.42)', 26, 24, '#ffd08a');
      // Crimson billowing cloak
      poly(ctx, [[4, 64], [10, 42], [24, 38], [40, 38], [54, 42], [60, 64]], '#7d1b20', '#0e0a14');
      poly(ctx, [[10, 64], [15, 44], [25, 40], [27, 64]], '#b82e2e');
      // Heavy steel pauldrons + gold trim
      poly(ctx, [[6, 62], [8, 44], [24, 40], [26, 64]], '#5a6680', '#0e0a14');
      poly(ctx, [[9, 46], [23, 42], [23, 48], [9, 52]], '#b8c4d9');
      poly(ctx, [[9, 45], [22, 41], [22, 43], [9, 47]], '#f0be59');
      poly(ctx, [[58, 62], [56, 44], [40, 40], [38, 64]], '#3f495e', '#0e0a14');
      poly(ctx, [[41, 42], [55, 46], [55, 52], [41, 48]], '#7d8ba6');
      poly(ctx, [[42, 41], [55, 45], [55, 47], [42, 43]], '#c99336');
      // Chest cuirass & gold lion clasp
      poly(ctx, [[22, 44], [42, 44], [44, 64], [20, 64]], '#667491', '#0e0a14');
      px(ctx, 25, 47, 7, 15, '#99a8c4');
      px(ctx, 28, 44, 8, 6, '#e0af4c');
      px(ctx, 30, 46, 4, 3, '#fff0c7');
      px(ctx, 22, 44, 20, 2, '#f0be59');
      // Face & determined expression
      drawFaceBase(ctx, '#b87c5d', '#e0a784', '#f5ccb0', '#6e3d35', talking, true);
      // Hair peeking below helm
      px(ctx, 19, 21, 3, 9, '#4a2b1d');
      px(ctx, 42, 21, 3, 9, '#331c12');
      // Eyes & fierce brows
      px(ctx, 24, 22, 6, 2, '#3b2116');
      px(ctx, 34, 22, 6, 2, '#3b2116');
      px(ctx, 28, 23, 2, 1, '#26140c');
      px(ctx, 34, 23, 2, 1, '#26140c');
      drawEyes(ctx, 24, 35, 25, '#593b2a', '#fff6e0', false, false);
      // Sculpted steel open-visor crest helm + crimson plume
      poly(ctx, [[29, 2], [35, 2], [41, 10], [38, 16], [26, 16]], '#b82529', '#0e0a14');
      poly(ctx, [[31, 4], [35, 4], [37, 11], [31, 12]], '#f05248');
      poly(ctx, [[17, 25], [17, 13], [24, 7], [40, 7], [47, 13], [47, 25], [43, 21], [21, 21]], '#6a7794', '#0e0a14');
      poly(ctx, [[20, 14], [26, 9], [36, 9], [34, 18], [20, 18]], '#bcc8de');
      px(ctx, 23, 11, 8, 3, '#eef3fc');
      // Cheekguards & nasal rim
      poly(ctx, [[17, 22], [22, 22], [23, 35], [19, 32]], '#5a6680', '#0e0a14');
      poly(ctx, [[42, 22], [47, 22], [45, 32], [41, 35]], '#3f495e', '#0e0a14');
      px(ctx, 18, 19, 28, 2, '#e0af4c');
      px(ctx, 31, 14, 2, 10, '#f0be59');
      drawFrameBorder(ctx, '#e07a52');
      break;
    }

    case 'mage': {
      drawBackdrop(ctx, '#0d142b', '#1b2b5c', '#0e1024', 'rgba(95,180,255,0.48)', 32, 22, '#a3e4ff');
      // Floating arcane runes behind shoulders
      px(ctx, 11, 24, 3, 3, '#69d7ff');
      px(ctx, 12, 23, 1, 5, '#d6f5ff');
      px(ctx, 51, 20, 3, 3, '#b88aff');
      px(ctx, 52, 19, 1, 5, '#f0e0ff');
      // Starlit mantle & high collar
      poly(ctx, [[3, 64], [10, 42], [24, 38], [40, 38], [54, 42], [61, 64]], '#1b3168', '#0e0a14');
      poly(ctx, [[10, 64], [15, 44], [25, 40], [28, 64]], '#2d52a8');
      poly(ctx, [[18, 40], [25, 34], [39, 34], [46, 40], [44, 48], [20, 48]], '#16254f', '#0e0a14');
      px(ctx, 20, 40, 24, 2, '#f0be59');
      px(ctx, 25, 42, 14, 22, '#223e82');
      px(ctx, 28, 46, 8, 2, '#f0be59');
      px(ctx, 30, 48, 4, 8, '#f0be59');
      // Luminous chest crystal brooch
      poly(ctx, [[32, 43], [36, 47], [32, 52], [28, 47]], '#67d1ff', '#0e0a14');
      px(ctx, 31, 45, 2, 2, '#ffffff');
      // Face framed by deep starry hood
      drawFaceBase(ctx, '#b39590', '#e3cbc1', '#f7e6df', '#8f5963', talking);
      // Silver-white hair wisps
      px(ctx, 20, 19, 4, 15, '#c7d2e8');
      px(ctx, 21, 20, 2, 12, '#eef3fc');
      px(ctx, 40, 19, 4, 15, '#9eaac4');
      // Calm arched brows & glowing sapphire eyes
      px(ctx, 24, 23, 6, 1, '#9ca8c2');
      px(ctx, 34, 23, 6, 1, '#9ca8c2');
      drawEyes(ctx, 24, 35, 25, '#59bfff', '#ffffff', false, true);
      // Deep pointed Archmage Hood with gold starlight trim
      poly(ctx, [[11, 44], [14, 22], [23, 7], [38, 4], [49, 14], [53, 44], [44, 37], [43, 22], [32, 14], [21, 22], [20, 37]], '#213a78', '#0e0a14');
      poly(ctx, [[14, 41], [17, 23], [24, 10], [34, 8], [32, 14], [22, 20], [19, 36]], '#3860bf');
      poly(ctx, [[19, 38], [19, 21], [32, 13], [45, 21], [45, 38], [42, 36], [42, 23], [32, 16], [22, 23], [22, 36]], '#f0be59');
      px(ctx, 30, 11, 4, 4, '#69d7ff');
      px(ctx, 31, 12, 2, 2, '#ffffff');
      drawFrameBorder(ctx, '#63a4f5');
      break;
    }

    case 'rogue': {
      drawBackdrop(ctx, '#0c1a16', '#163029', '#091210', 'rgba(94,201,126,0.40)', 34, 24, '#9cf2b6');
      // Layered dark cloak & crossed leather bandolier
      poly(ctx, [[4, 64], [10, 42], [24, 38], [40, 38], [54, 42], [60, 64]], '#1c262b', '#0e0a14');
      poly(ctx, [[10, 64], [14, 44], [25, 40], [27, 64]], '#2d3f45');
      // Emerald leather pauldrons
      poly(ctx, [[8, 60], [10, 44], [23, 41], [24, 54]], '#284d40', '#0e0a14');
      poly(ctx, [[40, 41], [54, 44], [56, 60], [40, 54]], '#1b362d', '#0e0a14');
      // Bandolier strap & silver dagger clasp
      poly(ctx, [[19, 41], [26, 40], [44, 64], [36, 64]], '#6b4228', '#0e0a14');
      px(ctx, 30, 49, 4, 4, '#c7d2e3');
      px(ctx, 31, 50, 2, 2, '#eef5ff');
      // Face + shadowed brow
      drawFaceBase(ctx, '#996d54', '#c99779', '#e3b597', '#593328', talking);
      // Shadow under cowl
      px(ctx, 21, 18, 22, 6, 'rgba(10,14,18,0.65)');
      // Sharp emerald-amber eyes
      px(ctx, 23, 23, 7, 1, '#120d1c');
      px(ctx, 34, 23, 7, 1, '#120d1c');
      drawEyes(ctx, 24, 35, 25, '#5ec97e', '#eaffea', false, true);
      // Scarf / mask covering lower jaw when idle (slips down slightly when talking!)
      if (!talking) {
        poly(ctx, [[18, 32], [46, 32], [47, 46], [32, 49], [17, 46]], '#26383e', '#0e0a14');
        poly(ctx, [[20, 34], [38, 34], [34, 42], [19, 41]], '#3a575e');
        px(ctx, 22, 36, 20, 1, '#5ec97e');
      } else {
        poly(ctx, [[18, 38], [46, 38], [47, 46], [32, 49], [17, 46]], '#26383e', '#0e0a14');
      }
      // Deep slate-emerald hood
      poly(ctx, [[12, 44], [14, 22], [22, 8], [39, 6], [50, 16], [52, 44], [44, 35], [43, 22], [32, 16], [21, 22], [20, 35]], '#223338', '#0e0a14');
      poly(ctx, [[15, 39], [17, 23], [24, 11], [34, 9], [31, 16], [22, 21], [20, 34]], '#365459');
      px(ctx, 21, 17, 22, 2, '#5ec97e');
      drawFrameBorder(ctx, '#5ec97e');
      break;
    }

    case 'npc_merchant': {
      drawBackdrop(ctx, '#261c0f', '#4a3519', '#1c1309', 'rgba(245,190,75,0.44)', 32, 26, '#ffe59c');
      // Rich burgundy & gold velvet coat
      poly(ctx, [[4, 64], [12, 42], [52, 42], [60, 64]], '#5e1e2c', '#0e0a14');
      poly(ctx, [[12, 43], [28, 43], [24, 64], [8, 64]], '#8c2b3d');
      px(ctx, 26, 43, 12, 21, '#261a24');
      // Golden merchant chain & medallion
      px(ctx, 24, 43, 2, 12, '#f0be59');
      px(ctx, 38, 43, 2, 12, '#f0be59');
      px(ctx, 26, 53, 12, 2, '#f0be59');
      px(ctx, 30, 52, 4, 4, '#fff0b3');
      // Fur-trimmed collar
      poly(ctx, [[16, 40], [48, 40], [46, 47], [18, 47]], '#d9ccb2', '#0e0a14');
      px(ctx, 19, 41, 18, 3, '#f2e8d5');
      // Warm jovial face + monocle
      drawFaceBase(ctx, '#ba8262', '#e0a987', '#f7cbb0', '#703e34', talking);
      px(ctx, 24, 23, 6, 2, '#6e523a');
      px(ctx, 34, 23, 6, 2, '#6e523a');
      drawEyes(ctx, 24, 35, 25, '#47301e');
      // Golden monocle over right eye
      ctx.strokeStyle = '#f5c756';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(34, 24, 7, 6);
      px(ctx, 41, 27, 2, 8, '#f5c756');
      // Trimmed beard & mustache
      poly(ctx, [[22, 33], [42, 33], [40, 41], [32, 44], [24, 41]], '#6b472b', '#0e0a14');
      px(ctx, 24, 34, 16, 2, '#8c603c');
      if (talking) px(ctx, 29, 36, 6, 3, '#260e15');
      // Velvet beret with feather
      poly(ctx, [[43, 14], [55, 6], [56, 12], [45, 19]], '#f25757', '#0e0a14');
      poly(ctx, [[14, 21], [16, 11], [28, 7], [46, 10], [49, 19], [44, 22], [20, 22]], '#6b1e30', '#0e0a14');
      poly(ctx, [[17, 17], [22, 10], [38, 10], [36, 18]], '#a33349');
      px(ctx, 19, 19, 26, 2, '#f0be59');
      drawFrameBorder(ctx, '#f2b84b');
      break;
    }

    case 'npc_scholar': { // Eldric — Lost Cartographer
      drawBackdrop(ctx, '#0f1b2e', '#1c3357', '#0d1524', 'rgba(107,179,255,0.42)', 30, 26, '#bfe0ff');
      poly(ctx, [[5, 64], [12, 42], [52, 42], [59, 64]], '#263f69', '#0e0a14');
      poly(ctx, [[14, 43], [28, 43], [26, 64], [10, 64]], '#385c94');
      // Scroll satchel strap
      poly(ctx, [[19, 41], [25, 41], [42, 64], [35, 64]], '#7d5230', '#0e0a14');
      px(ctx, 29, 46, 6, 8, '#f0e2c2');
      drawFaceBase(ctx, '#bd9075', '#e3baa0', '#f7d8c3', '#7d4d42', talking);
      // Spectacles!
      ctx.strokeStyle = '#d9b15f';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(23, 24, 7, 5);
      ctx.strokeRect(34, 24, 7, 5);
      px(ctx, 30, 26, 4, 1, '#d9b15f');
      drawEyes(ctx, 24, 35, 25, '#3b6ea5');
      // Fluffy silver side hair & mustache
      px(ctx, 18, 19, 4, 15, '#c4cce0');
      px(ctx, 42, 19, 4, 15, '#99a3ba');
      px(ctx, 27, 32, 10, 2, '#d8e0f0');
      // Tall scholar cap
      poly(ctx, [[16, 20], [18, 10], [32, 6], [46, 10], [48, 20]], '#1f365c', '#0e0a14');
      px(ctx, 19, 12, 16, 5, '#355c99');
      px(ctx, 17, 19, 30, 2, '#6bb3ff');
      drawFrameBorder(ctx, '#6bb3ff');
      break;
    }

    case 'npc_hermit': { // Sir Bram — Weary Lancer
      drawBackdrop(ctx, '#241a14', '#402c1f', '#17100c', 'rgba(240,166,90,0.40)', 30, 26, '#ffd6a3');
      poly(ctx, [[5, 64], [11, 43], [53, 43], [59, 64]], '#574e47', '#0e0a14');
      poly(ctx, [[9, 45], [22, 42], [23, 56], [8, 60]], '#737d8c', '#0e0a14');
      poly(ctx, [[41, 42], [55, 45], [56, 60], [40, 56]], '#4f5763', '#0e0a14');
      // Torn amber tabard
      px(ctx, 24, 44, 16, 20, '#9c632d');
      px(ctx, 27, 45, 5, 19, '#cc8843');
      drawFaceBase(ctx, '#ad7858', '#d49c79', '#ebb999', '#6b3e30', talking, true);
      px(ctx, 24, 22, 6, 2, '#8c8077');
      px(ctx, 34, 22, 6, 2, '#8c8077');
      drawEyes(ctx, 24, 35, 25, '#665038');
      // Full grizzled beard
      poly(ctx, [[21, 32], [43, 32], [41, 43], [32, 46], [23, 43]], '#786e67', '#0e0a14');
      px(ctx, 24, 33, 14, 3, '#a69b93');
      if (talking) px(ctx, 29, 36, 6, 3, '#261015');
      // Dented kettle helm
      poly(ctx, [[12, 22], [18, 12], [32, 8], [46, 12], [52, 22]], '#6d7787', '#0e0a14');
      poly(ctx, [[19, 13], [32, 10], [34, 18], [18, 19]], '#a6b2c7');
      px(ctx, 13, 21, 38, 2, '#484f5c');
      drawFrameBorder(ctx, '#f0a65a');
      break;
    }

    case 'npc_jester': { // Pip — Echo Jester
      drawBackdrop(ctx, '#241021', '#451d3b', '#170a14', 'rgba(255,126,182,0.45)', 32, 24, '#ffc2de');
      poly(ctx, [[5, 64], [12, 42], [52, 42], [59, 64]], '#75244d', '#0e0a14');
      // Diamond harlequin collar with gold bells
      poly(ctx, [[14, 42], [22, 50], [28, 42], [36, 50], [44, 42], [50, 48], [42, 40], [22, 40]], '#f2c15a', '#0e0a14');
      px(ctx, 21, 49, 3, 3, '#ffe98a');
      px(ctx, 35, 49, 3, 3, '#ffe98a');
      px(ctx, 48, 47, 3, 3, '#ffe98a');
      drawFaceBase(ctx, '#d4b3a5', '#f5dbd0', '#fff0eb', '#b03e66', talking);
      // Diamond eye paint
      px(ctx, 25, 22, 3, 9, '#d94585');
      px(ctx, 36, 22, 3, 9, '#5c66e0');
      drawEyes(ctx, 24, 35, 25, '#ff4d94', '#ffffff');
      // Grinning smile when idle
      if (!talking) {
        px(ctx, 27, 34, 10, 2, '#992252');
        px(ctx, 28, 35, 8, 1, '#f7e6e6');
      }
      // Twin-horn jester hood with golden bells!
      poly(ctx, [[26, 17], [14, 8], [7, 17], [13, 18], [20, 22]], '#cf3e82', '#0e0a14');
      poly(ctx, [[38, 17], [50, 8], [57, 17], [51, 18], [44, 22]], '#4b55c7', '#0e0a14');
      poly(ctx, [[18, 22], [22, 12], [42, 12], [46, 22]], '#cf3e82', '#0e0a14');
      px(ctx, 32, 12, 14, 10, '#4b55c7');
      px(ctx, 6, 16, 4, 4, '#ffd966');
      px(ctx, 54, 16, 4, 4, '#ffd966');
      drawFrameBorder(ctx, '#ff7eb6');
      break;
    }

    case 'npc_pilgrim': { // Sister Vael — Brazier Keeper
      drawBackdrop(ctx, '#0f241f', '#1d4035', '#0a1714', 'rgba(156,242,197,0.42)', 32, 24, '#d1ffe6');
      poly(ctx, [[4, 64], [12, 40], [52, 40], [60, 64]], '#264f44', '#0e0a14');
      // Crisp cream stole with emerald flame emblem
      poly(ctx, [[22, 40], [42, 40], [40, 64], [24, 64]], '#e3dfd3', '#0e0a14');
      px(ctx, 29, 46, 6, 10, '#6ed99e');
      px(ctx, 31, 48, 2, 6, '#eafff2');
      drawFaceBase(ctx, '#c9a38c', '#edd0be', '#fce7da', '#a65c5c', talking);
      px(ctx, 24, 23, 6, 1, '#5e493d');
      px(ctx, 34, 23, 6, 1, '#5e493d');
      drawEyes(ctx, 24, 35, 25, '#3b8c6b');
      // Flowing white wimple & sage veil
      poly(ctx, [[13, 46], [16, 18], [24, 9], [40, 9], [48, 18], [51, 46], [43, 39], [43, 21], [32, 16], [21, 21], [21, 39]], '#2e6152', '#0e0a14');
      poly(ctx, [[19, 39], [19, 20], [32, 15], [45, 20], [45, 39], [42, 37], [42, 22], [32, 17], [22, 22], [22, 37]], '#ece8dc');
      px(ctx, 30, 11, 4, 4, '#f2c15a');
      drawFrameBorder(ctx, '#9cf2c5');
      break;
    }

    case 'npc_dwarf': { // Gorg — Ash Tunneler
      drawBackdrop(ctx, '#241a0d', '#453219', '#171008', 'rgba(217,177,95,0.42)', 32, 26, '#ffe19e');
      poly(ctx, [[2, 64], [8, 40], [56, 40], [62, 64]], '#5e3c24', '#0e0a14');
      // Riveted iron miner shoulders
      poly(ctx, [[4, 58], [7, 42], [22, 40], [22, 56]], '#5d6778', '#0e0a14');
      poly(ctx, [[42, 40], [57, 42], [60, 58], [42, 56]], '#434b59', '#0e0a14');
      drawFaceBase(ctx, '#b87654', '#de9b73', '#f2ba96', '#6e3a28', talking);
      px(ctx, 23, 22, 7, 3, '#7a4024');
      px(ctx, 34, 22, 7, 3, '#7a4024');
      drawEyes(ctx, 24, 35, 25, '#4f3520');
      // Massive braided copper beard!
      poly(ctx, [[18, 32], [46, 32], [48, 52], [38, 60], [26, 60], [16, 52]], '#9e4c23', '#0e0a14');
      poly(ctx, [[21, 34], [36, 34], [34, 56], [22, 52]], '#cc6b35');
      px(ctx, 26, 48, 4, 3, '#f0be59');
      px(ctx, 34, 48, 4, 3, '#f0be59');
      if (talking) px(ctx, 29, 35, 6, 3, '#2b1214');
      // Brass mining helm with glowing headlamp!
      poly(ctx, [[15, 22], [18, 12], [32, 9], [46, 12], [49, 22]], '#6b7585', '#0e0a14');
      px(ctx, 16, 20, 32, 2, '#d9b15f');
      px(ctx, 28, 11, 8, 7, '#d9b15f');
      px(ctx, 29, 12, 6, 5, '#fff099');
      px(ctx, 30, 13, 4, 3, '#ffffff');
      drawFrameBorder(ctx, '#d9b15f');
      break;
    }

    case 'npc_ghost':
    default: { // Shade Oln — Whispering Chronicler
      drawBackdrop(ctx, '#140c26', '#2a184d', '#0c0717', 'rgba(196,148,255,0.48)', 32, 24, '#e5ccff');
      // Spectral translucent cloak
      poly(ctx, [[6, 64], [12, 39], [52, 39], [58, 64]], '#3f2c6b', '#140c26');
      poly(ctx, [[16, 44], [32, 39], [48, 44], [46, 64], [18, 64]], '#60459c');
      // Glowing spirit face
      poly(ctx, [[21, 18], [43, 18], [44, 30], [38, 39], [32, 42], [26, 39], [20, 30]], '#c9c4f2', '#261845');
      px(ctx, 23, 20, 13, 8, '#ebe8ff');
      px(ctx, 36, 24, 7, 10, '#9d93cf');
      drawEyes(ctx, 24, 35, 25, '#8c52ff', '#ffffff', false, true);
      if (talking) {
        px(ctx, 29, 34, 6, 4, '#241442');
      } else {
        px(ctx, 29, 35, 6, 1, '#584287');
      }
      // Ethereal hood & orbiting memory motes
      poly(ctx, [[11, 44], [14, 21], [23, 8], [41, 8], [50, 21], [53, 44], [43, 36], [43, 22], [32, 14], [21, 22], [21, 36]], '#3a2466', '#140c26');
      px(ctx, 20, 16, 24, 2, '#c494ff');
      px(ctx, 10, 22, 3, 3, '#e0c2ff');
      px(ctx, 51, 28, 3, 3, '#c494ff');
      drawFrameBorder(ctx, '#c494ff');
      break;
    }
  }

  return cv;
}

export function getPortraitCanvas(key: string, talking = false): HTMLCanvasElement {
  const cacheKey = `${key}_${talking ? 't' : 'i'}`;
  const existing = portraitCache.get(cacheKey);
  if (existing) return existing;
  const cv = renderPortrait(key, talking);
  portraitCache.set(cacheKey, cv);
  return cv;
}
