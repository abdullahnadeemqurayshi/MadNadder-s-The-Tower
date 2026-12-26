import { ELEMENT_META, RARITY_META } from './constants';
import { getWeaponSocketModifiers, isRangedWeapon } from './loot';
import type { ClassId, ElementType, EquipSlot, Item, Rarity } from './types';

export interface HeroRenderState {
  classId: ClassId;
  x: number;
  y: number;
  facing: number; // -1 or 1
  moving: boolean;
  speedRatio: number; // 0..1
  stridePhase: number; // continuous radians when moving
  worldTime: number;
  attackProgress: number; // 0 = idle, 0..1 = active swing/cast
  lungeAngle: number;
  hitFlash: number;
  healFlash: number;
  levelUpFlash: number;
  smokeVeil: boolean;
  equipped: Partial<Record<EquipSlot, Item>>;
  scale?: number; // default 1.0 (world); 2.8+ for preview doll
}

const INK = '#0e0a1a';

interface Ramp {
  deep: string;
  lo: string;
  mid: string;
  hi: string;
  spec: string;
  trim: string;
}

function rarityRamp(rarity?: Rarity, fallback?: Ramp): Ramp {
  switch (rarity) {
    case 'transcendent':
      return { deep: '#12071f', lo: '#4b167a', mid: '#a84cff', hi: '#e0a6ff', spec: '#fff0ff', trim: '#ffd8ff' };
    case 'boss':
      return { deep: '#3b1504', lo: '#913808', mid: '#e87924', hi: '#ffb961', spec: '#fff0c7', trim: '#ffe49e' };
    case 'mythic':
      return { deep: '#38091f', lo: '#8c1d52', mid: '#e34d93', hi: '#ff96c7', spec: '#ffe0f0', trim: '#ffd6ec' };
    case 'legendary':
      return { deep: '#3d2506', lo: '#8c5c12', mid: '#d99e2b', hi: '#f7d16f', spec: '#fff5d1', trim: '#ffefc2' };
    case 'epic':
      return { deep: '#24103b', lo: '#572a8a', mid: '#975cd9', hi: '#cba1ff', spec: '#f0e0ff', trim: '#e2c4ff' };
    case 'rare':
      return { deep: '#0e2140', lo: '#224c8c', mid: '#4b8de0', hi: '#8cc4ff', spec: '#d9edff', trim: '#c7e2ff' };
    case 'uncommon':
      return { deep: '#0f2b1b', lo: '#1f5e39', mid: '#3da867', hi: '#7be09f', spec: '#d4f7df', trim: '#d9f0c2' };
    default:
      return (
        fallback ?? {
          deep: '#242938',
          lo: '#485269',
          mid: '#8591ab',
          hi: '#c4cee0',
          spec: '#eef3fc',
          trim: '#d9ab55',
        }
      );
  }
}

function classPalette(classId: ClassId, armorRarity?: Rarity) {
  const defaultArmor: Ramp =
    classId === 'warrior'
      ? { deep: '#252a38', lo: '#48526b', mid: '#7d8ba6', hi: '#bdc9de', spec: '#ecf2fc', trim: '#e0af4c' }
      : classId === 'mage'
      ? { deep: '#162040', lo: '#25396e', mid: '#3b5ba8', hi: '#6a8fd9', spec: '#b5d0ff', trim: '#f0be59' }
      : { deep: '#13211e', lo: '#223d37', mid: '#366156', hi: '#5a9181', spec: '#a6d6c7', trim: '#c99b4f' };

  const armor = armorRarity && armorRarity !== 'common' ? rarityRamp(armorRarity, defaultArmor) : defaultArmor;
  const cloakMain =
    classId === 'warrior' ? '#a62626' : classId === 'mage' ? '#223a75' : '#26303d';
  const cloakLo =
    classId === 'warrior' ? '#5e1316' : classId === 'mage' ? '#132145' : '#151b24';
  const cloakHi =
    classId === 'warrior' ? '#d9453e' : classId === 'mage' ? '#3d63b8' : '#404f63';
  const cloth =
    classId === 'warrior' ? '#7a1f24' : classId === 'mage' ? '#1d2d57' : '#1f262e';
  const hair =
    classId === 'warrior' ? '#4a2f22' : classId === 'mage' ? '#dce2f0' : '#26202e';
  const eyeColor =
    classId === 'warrior' ? '#261c1a' : classId === 'mage' ? '#7ce3ff' : '#96f2b5';

  return { armor, cloakMain, cloakLo, cloakHi, cloth, hair, eyeColor };
}

function drawOutlinedPoly(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  fill: string,
  outline = INK,
  lineWidth = 1.25
): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = outline;
    ctx.stroke();
  }
}

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  outline = INK,
  lineWidth = 1.15
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = outline;
    ctx.stroke();
  }
}

function drawBoot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  greaveColor: string,
  hiColor: string,
  leather: string,
  toe: string,
  bootTilt: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bootTilt);

  // Tapered armored greave
  drawOutlinedPoly(
    ctx,
    [
      [-1.9, -4.4],
      [1.8, -4.4],
      [1.5, 0.2],
      [-1.6, 0.2],
    ],
    greaveColor,
    INK,
    1.1
  );
  // Greave highlight strip
  ctx.fillStyle = hiColor;
  ctx.beginPath();
  ctx.moveTo(-1.1, -3.9);
  ctx.lineTo(-0.2, -3.9);
  ctx.lineTo(-0.3, -0.3);
  ctx.lineTo(-1.1, -0.3);
  ctx.closePath();
  ctx.fill();

  // Sculpted curved boot with heel & toe cap
  drawOutlinedPoly(
    ctx,
    [
      [-1.9, -0.3],
      [1.3, -0.3],
      [3.1, 0.9],
      [3.2, 2.3],
      [-2.1, 2.3],
    ],
    leather,
    INK,
    1.1
  );
  ctx.fillStyle = toe;
  ctx.beginPath();
  ctx.moveTo(0.9, 0.3);
  ctx.lineTo(2.6, 1.1);
  ctx.lineTo(2.6, 1.9);
  ctx.lineTo(0.8, 1.9);
  ctx.closePath();
  ctx.fill();

  // Sole line
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(-1.8, 1.6, 4.7, 0.7);
  ctx.restore();
}

function drawBareFoot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  skinMid: string,
  skinDeep: string,
  skinHi: string,
  tilt: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // Breeches cuff above bare calf
  drawOutlinedPoly(
    ctx,
    [
      [-1.8, -4.4],
      [1.7, -4.4],
      [1.4, -2.1],
      [-1.5, -2.1],
    ],
    '#4a3c32',
    INK,
    1.0
  );

  // Bare calf & ankle
  drawOutlinedPoly(
    ctx,
    [
      [-1.4, -2.1],
      [1.3, -2.1],
      [1.2, 0.4],
      [-1.4, 0.4],
    ],
    skinMid,
    INK,
    1.0
  );

  // Bare foot contour
  drawOutlinedPoly(
    ctx,
    [
      [-1.6, 0.2],
      [1.2, 0.2],
      [2.8, 1.1],
      [2.8, 2.2],
      [-1.8, 2.2],
    ],
    skinMid,
    INK,
    1.0
  );
  ctx.fillStyle = skinHi;
  ctx.fillRect(-0.8, 0.5, 1.8, 0.7);
  ctx.fillStyle = skinDeep;
  ctx.fillRect(-1.5, 1.5, 3.8, 0.5);
  ctx.restore();
}

function drawWeapon(
  ctx: CanvasRenderingContext2D,
  weapon: Item | undefined,
  _classId: ClassId,
  element: ElementType | null,
  t: number
): void {
  // Unarmed: no phantom weapon drawn (character fights with bare clenched fists!)
  if (!weapon) return;

  const spriteKey = weapon.spriteKey;
  const ramp = rarityRamp(weapon.rarity);
  const elemMeta = element ? ELEMENT_META[element] : null;
  const edgeGlow =
    elemMeta?.bladeTint ??
    (weapon.rarity === 'boss' || weapon.rarity === 'mythic' || weapon.rarity === 'transcendent' ? ramp.spec : null);

  // Bespoke Transcendent Weapon silhouettes & living auras (Patch 0.06a)
  if (weapon.transcendentId === 'zaori_demiurge_blade') {
    // Obsidian-black greatsword with glowing violet edge outline and rising dark-purple void wisps
    drawCapsule(ctx, -1.2, 0, 2.4, 5.2, 0.7, '#1b0d2c', '#c85cff', 0.9);
    drawOutlinedPoly(
      ctx,
      [
        [-3.2, -1.2],
        [3.2, -1.2],
        [2.5, -18.2],
        [0, -23.0],
        [-2.5, -18.2],
      ],
      '#12091d',
      '#d170ff',
      1.3
    );
    ctx.fillStyle = '#5e1a99';
    ctx.fillRect(-0.6, -19.5, 1.2, 16.5);
    drawOutlinedPoly(
      ctx,
      [
        [-5.6, -2.8],
        [-3.6, -0.4],
        [0, 0.5],
        [3.6, -0.4],
        [5.6, -2.8],
        [3.2, -2.2],
        [0, -1.5],
        [-3.2, -2.2],
      ],
      '#240e3d',
      '#df94ff',
      1.0
    );
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const ph = (t * 2.2 + i * 0.25) % 1;
      const py = -3 - ph * 19;
      const px = Math.sin(t * 7 + i * 2.1) * 3.4;
      ctx.globalAlpha = (1 - ph) * 0.95;
      ctx.fillStyle = '#12061e';
      ctx.strokeStyle = '#d47aff';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(px, py, 1.7 - ph * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (weapon.transcendentId === 'khan_warhammer') {
    // Massive crimson-stained iron polearm warhammer
    drawCapsule(ctx, -1.1, -17.0, 2.2, 23.0, 0.7, '#4a2b20', INK, 1.0);
    ctx.fillStyle = '#d99a3e';
    ctx.fillRect(-1.2, -9.0, 2.4, 1.5);
    ctx.fillRect(-1.2, 0.5, 2.4, 1.5);
    drawOutlinedPoly(
      ctx,
      [
        [-5.8, -19.2],
        [5.8, -19.2],
        [6.4, -15.5],
        [5.8, -12.6],
        [-5.8, -12.6],
        [-6.4, -15.5],
      ],
      '#5c6373',
      INK,
      1.15
    );
    // Crimson blood-soaked hammer faces & top spike
    ctx.fillStyle = '#c91435';
    ctx.fillRect(-5.6, -18.5, 2.0, 5.2);
    ctx.fillRect(3.6, -18.5, 2.0, 5.2);
    drawOutlinedPoly(ctx, [[-1.6, -19.0], [0, -23.2], [1.6, -19.0]], '#a31531', INK, 0.9);
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const ph = (t * 1.8 + i * 0.5) % 1;
      ctx.globalAlpha = 1 - ph;
      ctx.fillStyle = '#ff264c';
      ctx.beginPath();
      ctx.arc((i === 0 ? -4.5 : 4.5), -12.2 + ph * 8, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (weapon.transcendentId === 'club_and_spades') {
    // Giant spiked obsidian-iron war club crackling with lightning arcs
    drawCapsule(ctx, -1.2, -4.0, 2.4, 9.6, 0.7, '#4f311d', INK, 1.0);
    drawOutlinedPoly(
      ctx,
      [
        [-2.2, -4.0],
        [2.2, -4.0],
        [4.8, -15.8],
        [3.6, -21.2],
        [-3.6, -21.2],
        [-4.8, -15.8],
      ],
      '#282d3b',
      INK,
      1.2
    );
    // Heavy metallic spikes
    const spikes: [number, number, number][] = [
      [-4.6, -14.0, -7.2],
      [4.6, -14.0, 7.2],
      [-4.4, -18.2, -7.4],
      [4.4, -18.2, 7.4],
    ];
    for (const [bx, by, tx] of spikes) {
      drawOutlinedPoly(ctx, [[bx, by - 1.3], [tx, by], [bx, by + 1.3]], '#cad6eb', INK, 0.75);
    }
    // Crackling animated lightning sparks dancing across the spikes
    ctx.save();
    ctx.strokeStyle = Math.sin(t * 26) > 0 ? '#fff58a' : '#6be0ff';
    ctx.lineWidth = 1.05;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-6.2, -14 + Math.sin(t * 32) * 1.2);
    ctx.lineTo(-1.0, -16.8 + Math.cos(t * 29) * 1.6);
    ctx.lineTo(2.4, -15.2 + Math.sin(t * 35) * 1.4);
    ctx.lineTo(6.4, -18.0 + Math.cos(t * 31) * 1.2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (weapon.transcendentId === 'washing_pole') {
    // Impossibly long river-steel odachi blade with shimmering water/wave gleam
    drawCapsule(ctx, -0.9, 0.2, 1.8, 5.2, 0.6, '#23364a', INK, 0.9);
    drawOutlinedPoly(
      ctx,
      [
        [-3.0, -0.6],
        [3.0, -0.6],
        [2.6, -1.6],
        [-2.6, -1.6],
      ],
      '#d9b86c',
      INK,
      0.85
    );
    drawOutlinedPoly(
      ctx,
      [
        [-1.3, -1.4],
        [1.1, -1.4],
        [1.5, -19.0],
        [0.4, -27.5],
        [-0.9, -20.5],
      ],
      '#d8f4ff',
      '#1e6291',
      1.0
    );
    ctx.fillStyle = '#52d6ff';
    ctx.fillRect(-0.2, -23.0, 0.85, 20.5);
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ph = (t * 2.5 + i * 0.33) % 1;
      ctx.globalAlpha = (1 - ph) * 0.85;
      ctx.fillStyle = i % 2 === 0 ? '#7ceeff' : '#ffffff';
      ctx.beginPath();
      ctx.arc(Math.sin(t * 9 + i * 2) * 2.1, -3 - ph * 22, 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (spriteKey === 'item_staff' || spriteKey === 'item_wand') {
    const isWand = spriteKey === 'item_wand' || weapon.weaponType === 'wand';
    const topY = isWand ? -10.5 : -13.5;
    const len = isWand ? 15 : 20.5;
    // Ornate filigree Arcane Staff / Wand
    drawCapsule(ctx, -1.0, topY, 2.0, len, 0.8, '#5a3820', INK, 1.0);
    ctx.fillStyle = '#8d5b34';
    ctx.fillRect(-0.5, topY + 1, 0.7, len - 2);
    if (!isWand) {
      drawCapsule(ctx, -1.45, -7, 2.9, 1.6, 0.5, ramp.trim, INK, 0.8);
      drawCapsule(ctx, -1.45, 2, 2.9, 1.6, 0.5, ramp.trim, INK, 0.8);
    }
    drawOutlinedPoly(
      ctx,
      [
        [-0.8, topY + 1],
        [-3.4, topY - 2.2],
        [-2.4, topY - 5.6],
        [-1.1, topY - 4.5],
        [-1.8, topY - 2.5],
        [0, topY - 1.0],
        [1.8, topY - 2.5],
        [1.1, topY - 4.5],
        [2.4, topY - 5.6],
        [3.4, topY - 2.2],
        [0.8, topY + 1],
      ],
      ramp.mid,
      INK,
      0.95
    );
    const bob = Math.sin(t * 5.2) * 0.7;
    const orbCol =
      elemMeta?.color ??
      (weapon.rarity === 'boss'
        ? '#ff8c2b'
        : weapon.rarity === 'mythic'
        ? '#ff5fa2'
        : '#6bcaff');
    ctx.save();
    ctx.globalAlpha = 0.35 + Math.sin(t * 7) * 0.14;
    const g = ctx.createRadialGradient(0, topY - 3.3 + bob, 0.5, 0, topY - 3.3 + bob, 5.2);
    g.addColorStop(0, orbCol);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, topY - 3.3 + bob, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawOutlinedPoly(
      ctx,
      [
        [0, topY - 5.6 + bob],
        [2.0, topY - 3.3 + bob],
        [0, topY - 1.0 + bob],
        [-2.0, topY - 3.3 + bob],
      ],
      orbCol,
      INK,
      0.85
    );
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-0.5, topY - 3.8 + bob, 0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (weapon.weaponType === 'bow' || spriteKey === 'item_bow') {
    // Curved yew/obsidian warbow with taut string & nocked arrow
    ctx.save();
    ctx.translate(1.2, -3.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(-2.5, 0, 8.5, -1.25, 1.25);
    ctx.stroke();
    ctx.strokeStyle = ramp.trim;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-2.5, 0, 8.5, -1.25, 1.25);
    ctx.stroke();
    // Bowstring
    ctx.strokeStyle = '#e8eff7';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(0.2, -8.0);
    ctx.lineTo(-1.8, 0);
    ctx.lineTo(0.2, 8.0);
    ctx.stroke();
    // Nocked arrow
    ctx.strokeStyle = '#c9a66b';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-1.6, 0);
    ctx.lineTo(8.5, 0);
    ctx.stroke();
    ctx.fillStyle = edgeGlow ?? '#eef4ff';
    ctx.beginPath();
    ctx.moveTo(10.5, 0);
    ctx.lineTo(7.2, -1.7);
    ctx.lineTo(7.2, 1.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (weapon.weaponType === 'crossbow' || spriteKey === 'item_crossbow') {
    // Heavy Siege Crossbow pointed forward
    ctx.save();
    ctx.translate(2.5, -2.5);
    drawCapsule(ctx, -3.5, -1.1, 10.5, 2.2, 0.7, '#6b4022', INK, 0.95);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(4.2, -6.2);
    ctx.quadraticCurveTo(7.2, 0, 4.2, 6.2);
    ctx.stroke();
    ctx.strokeStyle = ramp.mid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4.2, -6.2);
    ctx.quadraticCurveTo(7.2, 0, 4.2, 6.2);
    ctx.stroke();
    // Loaded iron bolt
    ctx.fillStyle = edgeGlow ?? '#eef4ff';
    ctx.fillRect(-1.5, -0.5, 9.2, 1.0);
    ctx.restore();
  } else if (weapon.weaponType === 'shield' || spriteKey === 'item_shield' || spriteKey === 'item_round_shield' || spriteKey === 'item_square_shield') {
    // Shield wielded in MAIN HAND for Shield Bash!
    const isHeavy = weapon.gearClass === 'heavy';
    const wHalf = isHeavy ? 5.2 : 4.2;
    const hTop = isHeavy ? -6.4 : -4.8;
    const hBot = isHeavy ? 7.4 : 5.4;
    ctx.save();
    ctx.translate(1.8, -3.5);
    drawOutlinedPoly(
      ctx,
      [
        [-wHalf, hTop],
        [wHalf, hTop],
        [wHalf - 0.3, 1.0],
        [0, hBot],
        [-wHalf + 0.3, 1.0],
      ],
      ramp.mid,
      INK,
      1.2
    );
    ctx.fillStyle = ramp.lo;
    ctx.fillRect(-wHalf + 1.4, hTop + 1.4, wHalf * 2 - 2.8, isHeavy ? 7.5 : 5.5);
    ctx.fillStyle = ramp.trim;
    ctx.fillRect(-0.85, hTop + 1.2, 1.7, hBot - hTop - 2.4);
    ctx.fillRect(-wHalf + 1.5, -0.8, wHalf * 2 - 3.0, 1.6);
    ctx.restore();
  } else if (spriteKey === 'item_dagger') {
    // Sleek curved assassin leaf-dagger
    drawCapsule(ctx, -1.0, 0.0, 2.0, 4.0, 0.6, '#4f331e', INK, 0.9);
    ctx.beginPath();
    ctx.arc(0, 4.2, 1.1, 0, Math.PI * 2);
    ctx.fillStyle = ramp.trim;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    drawOutlinedPoly(
      ctx,
      [
        [-3.0, -1.2],
        [-1.0, 0.4],
        [1.0, 0.4],
        [3.0, -1.2],
        [2.4, -2.0],
        [0.8, -0.8],
        [-0.8, -0.8],
        [-2.4, -2.0],
      ],
      ramp.trim,
      INK,
      0.85
    );
    drawOutlinedPoly(
      ctx,
      [
        [-1.2, -0.9],
        [1.3, -0.9],
        [1.9, -5.2],
        [0.3, -11.4],
        [-1.5, -6.2],
      ],
      ramp.mid,
      INK,
      1.0
    );
    ctx.fillStyle = edgeGlow ?? ramp.spec;
    ctx.beginPath();
    ctx.moveTo(-0.7, -1.4);
    ctx.lineTo(0.2, -1.4);
    ctx.lineTo(0.2, -10.1);
    ctx.lineTo(-0.9, -5.8);
    ctx.closePath();
    ctx.fill();
  } else {
    // Ornate Knight Longsword / Mace / Halberd / Spear / Zweihander
    const isHeavy =
      weapon.rarity === 'boss' ||
      weapon.rarity === 'mythic' ||
      weapon.rarity === 'legendary' ||
      weapon.gearClass === 'twohanded';
    const bw = isHeavy ? 2.4 : 1.85;
    const bl = weapon.weaponType === 'spear' || weapon.weaponType === 'halberd' ? 19.5 : isHeavy ? 17.5 : 14.5;

    drawCapsule(ctx, -1.0, 0, 2.0, 4.4, 0.6, '#4f311d', INK, 0.95);
    ctx.fillStyle = ramp.trim;
    ctx.fillRect(-0.9, 1.3, 1.8, 0.55);
    ctx.fillRect(-0.9, 2.8, 1.8, 0.55);
    drawOutlinedPoly(
      ctx,
      [
        [0, 3.8],
        [1.6, 5.0],
        [0, 6.2],
        [-1.6, 5.0],
      ],
      ramp.trim,
      INK,
      0.85
    );

    drawOutlinedPoly(
      ctx,
      [
        [-bw, -1.2],
        [bw, -1.2],
        [bw * 0.78, -bl + 2.8],
        [0, -bl - 2.0],
        [-bw * 0.78, -bl + 2.8],
      ],
      ramp.mid,
      INK,
      1.05
    );
    ctx.fillStyle = ramp.lo;
    ctx.beginPath();
    ctx.moveTo(0, -1.5);
    ctx.lineTo(bw * 0.85, -1.5);
    ctx.lineTo(bw * 0.65, -bl + 2.8);
    ctx.lineTo(0, -bl - 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = edgeGlow ?? ramp.spec;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.82, -1.5);
    ctx.lineTo(-0.15, -1.5);
    ctx.lineTo(-0.15, -bl - 1.0);
    ctx.lineTo(-bw * 0.62, -bl + 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ramp.deep;
    ctx.fillRect(-0.35, -bl + 4.5, 0.7, bl - 7);

    drawOutlinedPoly(
      ctx,
      [
        [-4.5, -2.5],
        [-3.4, -0.5],
        [0, 0.3],
        [3.4, -0.5],
        [4.5, -2.5],
        [3.0, -2.0],
        [0, -1.4],
        [-3.0, -2.0],
      ],
      ramp.trim,
      INK,
      0.95
    );
    ctx.fillStyle = elemMeta?.color ?? ramp.spec;
    ctx.beginPath();
    ctx.arc(0, -0.9, 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Animated elemental aura motes along imbued weapons
  if (elemMeta) {
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const phase = (t * 2.1 + i * 0.5) % 1;
      const py = -3 - phase * 13;
      const px = Math.sin(t * 7 + i * 3.1) * 2.6;
      ctx.globalAlpha = (1 - phase) * 0.9;
      ctx.fillStyle = i === 0 ? elemMeta.color : elemMeta.bladeTint;
      ctx.beginPath();
      ctx.arc(px, py, 1.15 - phase * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawOffhand(
  ctx: CanvasRenderingContext2D,
  offhand: Item | undefined,
  _classId: ClassId,
  t: number
): void {
  // Never draw a phantom offhand item if nothing is equipped!
  if (!offhand) return;
  const key = offhand.spriteKey;
  const ramp = rarityRamp(offhand.rarity);

  if (key === 'item_shield' || key === 'item_round_shield' || key === 'item_square_shield' || offhand.weaponType === 'shield') {
    const isHeavy = offhand.gearClass === 'heavy';
    const wHalf = isHeavy ? 5.1 : 4.4;
    const hTop = isHeavy ? -6.2 : -5.2;
    const hBot = isHeavy ? 7.2 : 6.2;
    // Curved medieval heater / tower shield with beveled rim & crest
    ctx.beginPath();
    ctx.moveTo(-wHalf, hTop);
    ctx.lineTo(wHalf, hTop);
    ctx.lineTo(wHalf - 0.2, 0.2);
    ctx.quadraticCurveTo(wHalf - 0.9, hBot - 1.6, 0, hBot);
    ctx.quadraticCurveTo(-wHalf + 0.9, hBot - 1.6, -wHalf + 0.2, 0.2);
    ctx.closePath();
    ctx.fillStyle = ramp.mid;
    ctx.fill();
    ctx.lineWidth = isHeavy ? 1.45 : 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Inner painted field
    ctx.beginPath();
    ctx.moveTo(-wHalf + 1.2, hTop + 1.2);
    ctx.lineTo(wHalf - 1.2, hTop + 1.2);
    ctx.lineTo(wHalf - 1.4, 0.0);
    ctx.quadraticCurveTo(wHalf - 2.0, hBot - 2.6, 0, hBot - 1.4);
    ctx.quadraticCurveTo(-wHalf + 2.0, hBot - 2.6, -wHalf + 1.4, 0.0);
    ctx.closePath();
    ctx.fillStyle = ramp.lo;
    ctx.fill();

    // Left sunlit facet
    ctx.fillStyle = ramp.hi;
    ctx.beginPath();
    ctx.moveTo(-wHalf + 1.3, hTop + 1.3);
    ctx.lineTo(0, hTop + 1.3);
    ctx.lineTo(0, hBot - 1.6);
    ctx.quadraticCurveTo(-wHalf + 2.1, hBot - 2.8, -wHalf + 1.5, 0.0);
    ctx.closePath();
    ctx.fill();

    // Gilded cross emblem
    ctx.fillStyle = ramp.trim;
    ctx.fillRect(-0.75, hTop + 1.4, 1.5, hBot - hTop - 2.8);
    ctx.fillRect(-wHalf + 1.7, -0.75, wHalf * 2 - 3.4, 1.5);
    ctx.fillStyle = ramp.spec;
    ctx.fillRect(-0.4, hTop + 1.7, 0.5, hBot - hTop - 3.4);
  } else if (key === 'item_staff') {
    // Floating ornate arcane grimoire
    const bob = Math.sin(t * 4.4) * 1.3;
    ctx.save();
    ctx.translate(0, bob);
    drawOutlinedPoly(
      ctx,
      [
        [-4.2, -3.4],
        [4.2, -2.6],
        [4.2, 3.0],
        [-4.2, 2.6],
      ],
      ramp.lo,
      INK,
      1.0
    );
    // Bright parchment pages
    ctx.fillStyle = '#fff5dc';
    ctx.fillRect(-2.9, -2.1, 5.8, 3.6);
    ctx.fillStyle = ramp.trim;
    ctx.fillRect(-0.45, -2.5, 0.9, 4.5);
    // Glowing rune glyph
    ctx.fillStyle = '#6bcaff';
    ctx.fillRect(-2.1, -1.0, 1.1, 1.1);
    ctx.fillRect(1.0, -0.6, 1.1, 1.1);
    ctx.restore();
  } else {
    // Sleek offhand parrying dirk
    ctx.save();
    ctx.rotate(-0.55);
    drawOutlinedPoly(
      ctx,
      [
        [-1.0, 0],
        [1.0, 0],
        [0, -8.5],
      ],
      ramp.mid,
      INK,
      0.95
    );
    ctx.fillStyle = ramp.spec;
    ctx.beginPath();
    ctx.moveTo(-0.6, -0.4);
    ctx.lineTo(0, -0.4);
    ctx.lineTo(0, -7.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ramp.trim;
    ctx.fillRect(-2.0, -0.5, 4.0, 1.1);
    ctx.restore();
  }
}

export function drawArticulatedHero(ctx: CanvasRenderingContext2D, st: HeroRenderState): void {
  const scale = st.scale ?? 1;
  const { element } = getWeaponSocketModifiers(st.equipped.weapon);
  const pal = classPalette(st.classId, st.equipped.armor?.rarity);
  const helmRamp = rarityRamp(st.equipped.helmet?.rarity, pal.armor);

  const skinDeep = '#9c623d';
  const skinMid = '#e6b187';
  const skinHi = '#faddc3';

  const walk = st.moving ? st.speedRatio : 0;
  const p = st.stridePhase;

  // Grounded stride math: opposite feet plant & push off smoothly
  const backSwing = Math.sin(p) * 3.8 * walk;
  const frontSwing = Math.sin(p + Math.PI) * 3.8 * walk;
  const backLift = Math.max(0, Math.cos(p)) * 1.9 * walk;
  const frontLift = Math.max(0, Math.cos(p + Math.PI)) * 1.9 * walk;

  // Natural weight-transfer bob & forward running lean
  const bob =
    walk > 0.05 ? -Math.abs(Math.sin(p)) * 1.4 * walk : Math.sin(st.worldTime * 3.0) * 0.4;
  const bodyLean =
    walk * 0.095 +
    (st.attackProgress > 0 ? Math.sin(st.attackProgress * Math.PI) * 0.2 : 0);

  // Smooth windup -> snap slash / punch / ranged aim driven dynamically by equipped weapon!
  const weaponEquipped = st.equipped.weapon;
  const unarmed = !weaponEquipped;
  const rangedMode = isRangedWeapon(weaponEquipped);
  const punchReach = unarmed && st.attackProgress > 0 ? Math.sin(st.attackProgress * Math.PI) * 5.2 : 0;

  let swingAngle =
    (unarmed ? 0.55 : rangedMode ? 0.14 : st.classId === 'rogue' ? 0.52 : 0.34) +
    Math.sin(st.worldTime * 2.5) * 0.045 +
    Math.cos(p) * 0.14 * walk;

  if (st.attackProgress > 0) {
    const ap = st.attackProgress;
    if (unarmed) {
      // Crisp straight boxer jab forward!
      swingAngle = 0.55 - Math.sin(ap * Math.PI) * 1.45;
    } else if (rangedMode) {
      swingAngle = -0.35 + Math.sin(ap * Math.PI) * 0.92;
    } else if (ap < 0.24) {
      swingAngle = -1.05 * (ap / 0.24);
    } else {
      const t = (ap - 0.24) / 0.76;
      swingAngle = -1.05 + Math.sin(t * Math.PI * 0.55) * 2.65;
    }
  }

  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.scale(scale, scale);

  // Anchored elliptical drop shadow with soft gradient
  const shScale = 1 + Math.abs(Math.sin(p)) * 0.12 * walk;
  const shGrad = ctx.createRadialGradient(0, 5.4, 1, 0, 5.4, 9.2 * shScale);
  shGrad.addColorStop(0, 'rgba(6,4,12,0.62)');
  shGrad.addColorStop(0.65, 'rgba(6,4,12,0.34)');
  shGrad.addColorStop(1, 'rgba(6,4,12,0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(0, 5.4, 9.2 * shScale, 3.3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (st.smokeVeil) ctx.globalAlpha = 0.48;
  ctx.scale(st.facing, 1);

  const hasArmor = !!st.equipped.armor;
  const hasHelm = !!st.equipped.helmet;
  const hasBoots = !!st.equipped.boots;
  const bootDefault: Ramp =
    st.equipped.boots?.spriteKey === 'item_greaves'
      ? { deep: '#242938', lo: '#485269', mid: '#8591ab', hi: '#c4cee0', spec: '#eef3fc', trim: '#d9ab55' }
      : { deep: '#291a11', lo: '#573724', mid: '#855336', hi: '#b8784e', spec: '#e3ac82', trim: '#d9ab55' };
  const bootRamp = rarityRamp(st.equipped.boots?.rarity, bootDefault);

  // 1) Sculpted billowing cloak behind torso (only when armor is equipped)
  const wind =
    walk * 4.4 + Math.sin(st.worldTime * (st.moving ? 8.5 : 2.8)) * (st.moving ? 1.9 : 0.75);
  if (hasArmor) {
    ctx.beginPath();
    ctx.moveTo(-3.4, -9.8 + bob);
    ctx.quadraticCurveTo(-8.2 - wind * 0.55, -3.5 + bob * 0.5, -9.5 - wind * 0.78, 3.4 + bob * 0.25);
    ctx.quadraticCurveTo(-5.2 - wind * 0.3, 4.9 + bob * 0.2, -1.8, 3.6 + bob * 0.2);
    ctx.lineTo(1.8, -6.5 + bob);
    ctx.closePath();
    ctx.fillStyle = pal.cloakMain;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Cloak shadow fold & rim highlight
    ctx.fillStyle = pal.cloakLo;
    ctx.beginPath();
    ctx.moveTo(-2.2, -6 + bob);
    ctx.quadraticCurveTo(-5.4 - wind * 0.35, -1, -5.8 - wind * 0.45, 3.6);
    ctx.lineTo(-2.2, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.cloakHi;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-3.2, -8.8 + bob);
    ctx.quadraticCurveTo(-7.2 - wind * 0.48, -3.2 + bob * 0.5, -8.4 - wind * 0.65, 2.2);
    ctx.stroke();
  }

  // 2) Back Leg + Grounded Boot (or Bare Foot!)
  if (hasBoots) {
    drawBoot(
      ctx,
      -2.2 + backSwing,
      2.6 - backLift,
      bootRamp.lo,
      bootRamp.mid,
      bootRamp.deep,
      bootRamp.hi,
      -Math.sin(p) * 0.14 * walk
    );
  } else {
    drawBareFoot(ctx, -2.2 + backSwing, 2.6 - backLift, skinMid, skinDeep, skinHi, -Math.sin(p) * 0.14 * walk);
  }

  // 3) Back Arm + Offhand Gear (Shield / Grimoire / Dirk)
  const backArmSwing = -Math.sin(p) * 2.0 * walk;
  ctx.save();
  ctx.translate(-5.1 + backArmSwing * 0.45, -5.2 + bob);
  ctx.rotate(-0.18 + backArmSwing * 0.08);
  drawCapsule(ctx, -1.6, -2.0, 3.2, 5.4, 1.3, hasArmor ? pal.armor.lo : skinDeep, INK, 1.05);
  drawOffhand(ctx, st.equipped.offhand, st.classId, st.worldTime);
  ctx.restore();

  // 4) Front Leg + Grounded Boot (or Bare Foot!)
  if (hasBoots) {
    drawBoot(
      ctx,
      1.8 + frontSwing,
      2.8 - frontLift,
      bootRamp.mid,
      bootRamp.hi,
      bootRamp.lo,
      bootRamp.spec,
      Math.sin(p) * 0.14 * walk
    );
  } else {
    drawBareFoot(ctx, 1.8 + frontSwing, 2.8 - frontLift, skinMid, skinDeep, skinHi, Math.sin(p) * 0.14 * walk);
  }

  // 5) Upper Body rig (torso, surcoat/robe, pauldrons, head, headgear)
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(bodyLean);

  if (!hasArmor) {
    // Bare Upper Torso + Simple Cloth Breeches
    drawOutlinedPoly(
      ctx,
      [
        [-4.6, -9.4],
        [4.6, -9.4],
        [3.5, -2.0],
        [-3.5, -2.0],
      ],
      skinMid,
      INK,
      1.15
    );
    // Warm sunlit chest contour & pectoral/rib definition
    ctx.fillStyle = skinHi;
    ctx.beginPath();
    ctx.ellipse(-1.4, -7.2, 1.9, 1.4, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skinDeep;
    ctx.fillRect(0.2, -8.4, 0.8, 3.2);
    ctx.fillRect(-3.0, -5.8, 6.0, 0.7);
    ctx.fillStyle = 'rgba(130,72,42,0.34)';
    ctx.fillRect(1.5, -9.0, 2.1, 6.5);

    // Simple linen/cloth waist wrap & leather belt
    drawOutlinedPoly(
      ctx,
      [
        [-3.7, -2.0],
        [3.7, -2.0],
        [4.1, 1.3],
        [-4.1, 1.3],
      ],
      '#4a3c32',
      INK,
      1.0
    );
    drawCapsule(ctx, -3.9, -2.6, 7.8, 1.5, 0.4, '#5e4229', INK, 0.85);
  } else if (st.classId === 'mage') {
    // Tapered royal robe skirt & layered upper tunic
    drawOutlinedPoly(
      ctx,
      [
        [-4.2, -9.2],
        [4.2, -9.2],
        [5.6, 1.6],
        [1.8, 2.4],
        [-1.8, 2.4],
        [-5.6, 1.6],
      ],
      pal.armor.mid,
      INK,
      1.2
    );
    // Shaded right skirt fold
    ctx.fillStyle = pal.armor.lo;
    ctx.beginPath();
    ctx.moveTo(1.1, -8.8);
    ctx.lineTo(3.8, -8.8);
    ctx.lineTo(5.0, 1.2);
    ctx.lineTo(1.4, 1.9);
    ctx.closePath();
    ctx.fill();
    // Sunlit left fold
    ctx.fillStyle = pal.armor.hi;
    ctx.beginPath();
    ctx.moveTo(-3.8, -8.8);
    ctx.lineTo(-1.4, -8.8);
    ctx.lineTo(-2.1, 1.8);
    ctx.lineTo(-4.8, 1.2);
    ctx.closePath();
    ctx.fill();
    // Gilded central stole & diamond rune
    ctx.fillStyle = pal.armor.trim;
    ctx.fillRect(-1.1, -8.8, 2.2, 10.6);
    ctx.fillStyle = '#fff5d6';
    ctx.fillRect(-0.55, -2.5, 1.1, 1.1);
  } else {
    // Tapered heroic breastplate / leather cuirass
    drawOutlinedPoly(
      ctx,
      [
        [-4.9, -9.4],
        [4.9, -9.4],
        [3.8, -1.8],
        [-3.8, -1.8],
      ],
      pal.armor.mid,
      INK,
      1.2
    );
    // Specular chest plate sheen
    ctx.fillStyle = pal.armor.hi;
    ctx.beginPath();
    ctx.moveTo(-4.2, -8.9);
    ctx.lineTo(0.2, -8.9);
    ctx.lineTo(-0.3, -2.5);
    ctx.lineTo(-3.2, -2.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.armor.lo;
    ctx.beginPath();
    ctx.moveTo(1.2, -8.9);
    ctx.lineTo(4.2, -8.9);
    ctx.lineTo(3.2, -2.5);
    ctx.lineTo(0.8, -2.5);
    ctx.closePath();
    ctx.fill();

    // Tassets / waist surcoat flap
    drawOutlinedPoly(
      ctx,
      [
        [-3.9, -1.8],
        [3.9, -1.8],
        [4.4, 1.4],
        [-4.4, 1.4],
      ],
      pal.cloth,
      INK,
      1.0
    );
    // Sculpted belt & brass buckle
    drawCapsule(ctx, -4.3, -2.8, 8.6, 2.0, 0.5, '#3d2416', INK, 0.9);
    drawCapsule(ctx, -1.4, -3.1, 2.8, 2.6, 0.5, pal.armor.trim, INK, 0.8);
    ctx.fillStyle = pal.armor.spec;
    ctx.fillRect(-0.8, -2.6, 0.9, 0.9);

    // Gilded chest chevron trim
    if (st.classId === 'warrior') {
      ctx.strokeStyle = pal.armor.trim;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-3.6, -8.4);
      ctx.lineTo(0, -5.2);
      ctx.lineTo(3.6, -8.4);
      ctx.stroke();
    } else {
      // Rogue crossed leather strap
      ctx.strokeStyle = '#6b472b';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-3.6, -8.6);
      ctx.lineTo(3.1, -2.5);
      ctx.stroke();
    }
  }

  // Equipped Amulet gemstone gleam on chest
  if (st.equipped.amulet) {
    const aCol = RARITY_META[st.equipped.amulet.rarity].color;
    drawOutlinedPoly(
      ctx,
      [
        [0, -8.2],
        [1.7, -6.5],
        [0, -4.8],
        [-1.7, -6.5],
      ],
      aCol,
      '#140e1f',
      0.85
    );
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-0.55, -7.0, 0.75, 0.75);
  }

  // Layered curved shoulder pauldrons (only when armor is equipped)
  if (hasArmor) {
    drawOutlinedPoly(
      ctx,
      [
        [-6.5, -8.4],
        [-5.6, -10.5],
        [-2.8, -9.8],
        [-3.1, -6.6],
        [-6.2, -6.4],
      ],
      pal.armor.mid,
      INK,
      1.1
    );
    ctx.fillStyle = pal.armor.hi;
    ctx.beginPath();
    ctx.arc(-4.7, -8.8, 1.3, Math.PI, Math.PI * 1.9);
    ctx.fill();
    drawOutlinedPoly(
      ctx,
      [
        [6.3, -8.4],
        [5.5, -10.3],
        [2.8, -9.8],
        [3.1, -6.8],
        [6.0, -6.6],
      ],
      pal.armor.lo,
      INK,
      1.05
    );
  }

  // Neck shadow
  ctx.fillStyle = skinDeep;
  ctx.fillRect(-1.8, -10.6, 3.6, 1.8);

  // Sculpted head silhouette (tapered chin instead of square block!)
  ctx.beginPath();
  ctx.moveTo(-3.9, -15.4);
  ctx.quadraticCurveTo(-4.0, -18.0, 0, -18.0);
  ctx.quadraticCurveTo(4.0, -18.0, 3.9, -15.0);
  ctx.quadraticCurveTo(3.9, -10.2, 0.6, -9.8);
  ctx.quadraticCurveTo(-3.4, -10.0, -3.9, -13.0);
  ctx.closePath();
  ctx.fillStyle = skinMid;
  ctx.fill();
  ctx.lineWidth = 1.15;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Warm cheek/forehead highlight + subtle jaw shadow
  ctx.fillStyle = skinHi;
  ctx.beginPath();
  ctx.ellipse(-1.4, -13.8, 1.8, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(130,72,42,0.28)';
  ctx.beginPath();
  ctx.ellipse(2.6, -12.2, 1.1, 2.0, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes
  ctx.fillStyle = pal.eyeColor;
  ctx.fillRect(0.2, -13.4, 1.35, 1.8);
  ctx.fillRect(2.5, -13.4, 1.15, 1.8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0.4, -13.3, 0.6, 0.65);

  // Equipped Helmet vs Bare Head with sculpted natural hair
  if (!hasHelm) {
    // Bare head with class-distinct sculpted hair silhouette
    ctx.beginPath();
    ctx.moveTo(-4.3, -13.6);
    ctx.quadraticCurveTo(-4.6, -18.7, 0, -18.7);
    ctx.quadraticCurveTo(4.6, -18.6, 4.2, -14.8);
    ctx.lineTo(2.4, -15.4);
    ctx.quadraticCurveTo(0.2, -15.6, -1.9, -14.6);
    ctx.lineTo(-2.8, -12.6);
    ctx.closePath();
    ctx.fillStyle = pal.hair;
    ctx.fill();
    ctx.lineWidth = 1.05;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Hair tufts / locks
    if (st.classId === 'warrior') {
      drawOutlinedPoly(ctx, [[-3.8, -16.6], [-2.2, -19.2], [0.4, -18.4], [2.4, -19.0], [3.6, -16.2]], pal.hair, INK, 0.9);
    } else if (st.classId === 'mage') {
      drawOutlinedPoly(ctx, [[-4.4, -15.0], [-4.8, -11.4], [-3.2, -11.6], [-3.2, -14.8]], pal.hair, INK, 0.85);
    } else {
      drawOutlinedPoly(ctx, [[0.5, -16.4], [4.4, -15.4], [2.5, -14.4]], pal.hair, INK, 0.85);
    }
  } else if (st.classId === 'warrior' || st.equipped.helmet?.gearClass === 'heavy' || st.equipped.helmet?.gearClass === 'medium') {
    // Sweeping horsehair plume on Warrior
    if (st.classId === 'warrior') {
      const plumeSway = walk * 2.2 + Math.sin(st.worldTime * 5.2) * 0.7;
      drawOutlinedPoly(
        ctx,
        [
          [-1.0, -18.0],
          [-2.8, -21.8],
          [-6.4 - plumeSway * 0.5, -20.8],
          [-7.6 - plumeSway, -17.2],
          [-4.8 - plumeSway * 0.4, -16.8],
          [-2.0, -18.2],
        ],
        '#c7322a',
        INK,
        1.0
      );
      ctx.strokeStyle = '#ff8a73';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-1.8, -19.2);
      ctx.quadraticCurveTo(-4.8 - plumeSway * 0.35, -20.6, -6.5 - plumeSway * 0.7, -18.2);
      ctx.stroke();
    }

    // Domed sculpted barbute / sallet helm
    ctx.beginPath();
    ctx.moveTo(-4.9, -13.8);
    ctx.quadraticCurveTo(-5.0, -19.2, 0, -19.2);
    ctx.quadraticCurveTo(4.9, -19.2, 4.7, -13.8);
    ctx.lineTo(3.4, -13.8);
    ctx.quadraticCurveTo(0, -14.8, -2.5, -13.8);
    ctx.lineTo(-2.5, -10.8);
    ctx.lineTo(-4.5, -11.4);
    ctx.closePath();
    ctx.fillStyle = helmRamp.mid;
    ctx.fill();
    ctx.lineWidth = 1.15;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Specular steel dome gleam
    ctx.fillStyle = helmRamp.hi;
    ctx.beginPath();
    ctx.ellipse(-1.6, -16.9, 2.2, 1.4, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = helmRamp.spec;
    ctx.fillRect(-2.4, -17.7, 1.5, 0.7);
    // Gold brow band
    ctx.strokeStyle = helmRamp.trim;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-4.6, -14.4);
    ctx.quadraticCurveTo(0, -15.6, 4.5, -14.4);
    ctx.stroke();
  } else if (st.classId === 'mage') {
    // Broad-brimmed curved wizard hat with glowing gold starband
    ctx.beginPath();
    ctx.ellipse(0, -15.2, 7.6, 2.1, -0.06, 0, Math.PI * 2);
    ctx.fillStyle = helmRamp.lo;
    ctx.fill();
    ctx.lineWidth = 1.15;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Tilted sculpted crown
    ctx.beginPath();
    ctx.moveTo(-4.4, -15.3);
    ctx.quadraticCurveTo(-2.5, -20.5, -6.2, -23.4);
    ctx.quadraticCurveTo(1.2, -21.2, 4.2, -15.4);
    ctx.closePath();
    ctx.fillStyle = helmRamp.mid;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // Crown highlight
    ctx.fillStyle = helmRamp.hi;
    ctx.beginPath();
    ctx.moveTo(-2.8, -16.0);
    ctx.quadraticCurveTo(-2.2, -19.8, -4.6, -22.2);
    ctx.lineTo(-0.4, -16.0);
    ctx.closePath();
    ctx.fill();

    // Gilded hat band + starlight clasp
    ctx.strokeStyle = helmRamp.trim;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4.2, -15.5);
    ctx.quadraticCurveTo(0, -14.5, 4.0, -15.6);
    ctx.stroke();
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(0.2, -16.0, 1.4, 1.4);
  } else {
    // Sleek assassin hood & draped lower face scarf
    ctx.beginPath();
    ctx.moveTo(-5.0, -13.0);
    ctx.quadraticCurveTo(-5.2, -19.0, -0.5, -19.2);
    ctx.quadraticCurveTo(4.2, -19.2, 4.4, -14.2);
    ctx.lineTo(1.4, -14.4);
    ctx.quadraticCurveTo(-2.4, -14.4, -3.2, -12.2);
    ctx.closePath();
    ctx.fillStyle = helmRamp.lo;
    ctx.fill();
    ctx.lineWidth = 1.15;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Hood peak & specular fold
    ctx.fillStyle = helmRamp.hi;
    ctx.beginPath();
    ctx.ellipse(-1.4, -16.9, 2.3, 1.1, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Fitted ninja mask scarf over lower face
    drawOutlinedPoly(
      ctx,
      [
        [-3.8, -11.9],
        [4.1, -11.8],
        [3.4, -9.4],
        [-3.6, -9.4],
      ],
      '#202836',
      INK,
      1.0
    );
    ctx.fillStyle = '#334054';
    ctx.fillRect(-3.1, -11.5, 5.5, 0.7);
  }

  // 6) Front Weapon Arm + Ornate Equipped Weapon (or Clenched Bare Fist!)
  ctx.save();
  ctx.translate(4.5 + punchReach, -6.8);
  ctx.rotate(swingAngle);
  drawCapsule(ctx, -1.6, -1.2, 3.2, 5.6, 1.35, hasArmor ? pal.armor.mid : skinMid, INK, 1.05);
  ctx.fillStyle = hasArmor ? pal.armor.hi : skinHi;
  ctx.fillRect(-1.0, -0.5, 0.9, 4.0);
  // Gauntlet / clenched fist + gleaming ring
  drawCapsule(ctx, -1.5, 3.4, unarmed ? 3.5 : 3.0, unarmed ? 3.1 : 2.6, 1.1, skinMid, INK, 0.95);
  if (unarmed) {
    ctx.fillStyle = skinHi;
    ctx.fillRect(-0.8, 4.0, 2.0, 0.9);
  }
  if (st.equipped.ring) {
    ctx.fillStyle = RARITY_META[st.equipped.ring.rarity].color;
    ctx.beginPath();
    ctx.arc(0.8, 4.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.translate(0.4, 4.5);
  ctx.rotate(st.equipped.weapon?.weaponType === 'dagger' ? 0.35 : -0.14);
  drawWeapon(ctx, st.equipped.weapon, st.classId, element, st.worldTime);
  ctx.restore();

  ctx.restore(); // end upper torso

  // Bleed-free status aura flash (never paints onto background tiles)
  if (st.hitFlash > 0 || st.healFlash > 0 || st.levelUpFlash > 0) {
    const col =
      st.hitFlash > 0
        ? `rgba(255,95,110,${Math.min(0.65, st.hitFlash * 2.4)})`
        : st.healFlash > 0
        ? `rgba(94,215,135,${Math.min(0.55, st.healFlash * 1.1)})`
        : `rgba(255,220,105,${Math.min(0.65, st.levelUpFlash * 1.15)})`;
    const g = ctx.createRadialGradient(0, -9, 1, 0, -9, 15);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -9, 15, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
