// Patch 0.04: Crisp Multi-Layered 16-bit Procedural World Models
// Upgrades ALL enemies, bosses, interactable NPCs, and the 3 class companions (Wisp, Squire, Pack Husky)
// to match the sculpted dark-fantasy 16-bit quality of characterRenderer.ts!

import type { Campfire, CompanionKind, Enemy, FloorNpc, FloorPuzzle, FloorTrap, PuzzlePlate } from './types';

const INK = '#0e0a1a';

function drawPoly(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  fill: string,
  outline = INK,
  lw = 1.15
): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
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
  lw = 1.1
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
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function shadow(ctx: CanvasRenderingContext2D, rx: number, ry: number, alpha = 0.42): void {
  ctx.fillStyle = `rgba(6,4,12,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(0, 1.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

const FLASH_SIZE = 256;
let flashCanvas: HTMLCanvasElement | null = null;
let flashCtx: CanvasRenderingContext2D | null = null;

function ensureFlashBuffer(): { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!flashCanvas) {
    flashCanvas = document.createElement('canvas');
    flashCanvas.width = FLASH_SIZE;
    flashCanvas.height = FLASH_SIZE;
    flashCtx = flashCanvas.getContext('2d')!;
  }
  return { cv: flashCanvas, ctx: flashCtx! };
}

export function drawEnemy16Bit(
  ctx: CanvasRenderingContext2D,
  en: Enemy,
  worldTime: number,
  isFrozenMemory = false
): void {
  drawEnemyAmbient(ctx, en, worldTime, isFrozenMemory);
  if (en.hitFlash > 0 && !isFrozenMemory) {
    // Render into an isolated offscreen canvas so source-atop ONLY flashes the enemy silhouette
    // and never paints a white rectangle or white aura circle onto the dungeon floor/walls behind it!
    const { cv, ctx: fctx } = ensureFlashBuffer();
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    fctx.clearRect(0, 0, FLASH_SIZE, FLASH_SIZE);
    const ox = FLASH_SIZE / 2;
    const oy = FLASH_SIZE * 0.72;
    fctx.save();
    fctx.translate(ox - en.x, oy - en.y);
    drawEnemy16BitRaw(fctx, en, worldTime, false);
    fctx.restore();
    fctx.globalCompositeOperation = 'source-atop';
    fctx.fillStyle = 'rgba(255,248,238,0.78)';
    fctx.fillRect(0, 0, FLASH_SIZE, FLASH_SIZE);
    fctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(cv, Math.round(en.x - ox), Math.round(en.y - oy));
    return;
  }
  drawEnemy16BitRaw(ctx, en, worldTime, isFrozenMemory);
}

function drawEnemyAmbient(
  ctx: CanvasRenderingContext2D,
  en: Enemy,
  worldTime: number,
  isFrozenMemory = false
): void {
  ctx.save();
  ctx.translate(en.x, en.y);
  if (en.facing < 0) ctx.scale(-1, 1);
  if (isFrozenMemory) ctx.globalAlpha = 0.55;

  // Ambient archetype aura / ground sigil / boss presence
  if (en.isBoss) {
    const isP3 = en.phase === 3;
    const isP2 = en.phase === 2;
    const auraCol = isP3 ? 'rgba(255,50,145,0.48)' : isP2 ? 'rgba(218,75,255,0.4)' : 'rgba(195,95,255,0.34)';
    const pulse = 1 + Math.sin(worldTime * 4.5) * 0.1;
    const rg = ctx.createRadialGradient(0, -34, 8, 0, -34, en.size * 1.85 * pulse);
    rg.addColorStop(0, auraCol);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -34, en.size * 1.85 * pulse, 0, Math.PI * 2);
    ctx.fill();
    // Double counter-rotating abyssal sovereign sigils at feet
    ctx.save();
    ctx.scale(1, 0.42);
    ctx.rotate(worldTime * (isP3 ? 1.6 : 0.75));
    ctx.strokeStyle = isP3 ? 'rgba(255,80,155,0.75)' : 'rgba(218,120,255,0.6)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, en.size * 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(-en.size * 0.78, -en.size * 0.78, en.size * 1.56, en.size * 1.56);
    ctx.rotate(-worldTime * (isP3 ? 2.4 : 1.3));
    ctx.strokeStyle = isP3 ? 'rgba(255,190,120,0.5)' : 'rgba(165,90,255,0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, en.size * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Orbiting void embers around colossal frame
    const emberCount = isP3 ? 8 : 5;
    for (let i = 0; i < emberCount; i++) {
      const a = worldTime * (isP3 ? 3.2 : 1.9) + (i * Math.PI * 2) / emberCount;
      ctx.fillStyle = isP3 ? '#ff69a8' : '#e08cff';
      ctx.fillRect(Math.cos(a) * (en.size * 0.95) - 2, -44 + Math.sin(a * 1.4) * 28, 4, 4);
    }
  } else if (en.isMiniBoss) {
    const isP2 = en.phase >= 2;
    const pulse = 1 + Math.sin(worldTime * 4.5) * 0.08;
    const rg = ctx.createRadialGradient(0, -28, 6, 0, -28, en.size * 1.75 * pulse);
    rg.addColorStop(0, isP2 ? 'rgba(255,80,35,0.45)' : 'rgba(255,120,50,0.36)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -28, en.size * 1.75 * pulse, 0, Math.PI * 2);
    ctx.fill();
    // Molten iron rune ring at feet
    ctx.save();
    ctx.scale(1, 0.44);
    ctx.rotate(-worldTime * (isP2 ? 1.15 : 0.65));
    ctx.strokeStyle = isP2 ? 'rgba(255,95,40,0.74)' : 'rgba(255,138,56,0.6)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, en.size * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(-en.size * 0.7, -en.size * 0.7, en.size * 1.4, en.size * 1.4);
    ctx.restore();
    // Rising furnace sparks
    const sparkCount = isP2 ? 7 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const p = (worldTime * 0.9 + i / sparkCount) % 1;
      ctx.fillStyle = i % 2 === 0 ? '#ffab40' : '#fff0a6';
      ctx.globalAlpha = (1 - p) * (isFrozenMemory ? 0.45 : 0.88);
      ctx.fillRect(Math.sin(i * 4.1 + worldTime * 2) * (en.size * 0.62), -12 - p * 68, 3, 3);
    }
    ctx.globalAlpha = isFrozenMemory ? 0.55 : 1;
  } else if (en.templateId === 'cultist' || en.templateId === 'blood_mage' || en.templateId === 'frost_lich') {
    const rc =
      en.templateId === 'blood_mage'
        ? 'rgba(255,66,105,0.38)'
        : en.templateId === 'frost_lich'
        ? 'rgba(110,220,255,0.4)'
        : 'rgba(205,110,255,0.36)';
    ctx.save();
    ctx.scale(1, 0.42);
    ctx.rotate(worldTime * 0.9);
    ctx.strokeStyle = rc;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (en.templateId === 'plague_doctor' || en.templateId === 'spore_cap') {
    for (let i = 0; i < 3; i++) {
      const p = (worldTime * 0.55 + i * 0.33) % 1;
      ctx.fillStyle = en.templateId === 'plague_doctor' ? 'rgba(90,255,145,0.28)' : 'rgba(155,255,110,0.32)';
      ctx.beginPath();
      ctx.arc(Math.sin(worldTime * 2 + i * 2.2) * 8, -4 - p * 18, 2.4 + p * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (en.templateId === 'hound') {
    for (let i = 0; i < 2; i++) {
      const p = (worldTime * 1.4 + i * 0.5) % 1;
      ctx.fillStyle = i === 0 ? 'rgba(255,120,40,0.85)' : 'rgba(255,220,110,0.75)';
      ctx.fillRect(-4 + Math.sin(worldTime * 6 + i * 3) * 5, -10 - p * 12, 1.8, 1.8);
    }
  } else if (en.templateId === 'wraith') {
    const rg = ctx.createRadialGradient(0, -10, 2, 0, -10, 14);
    rg.addColorStop(0, 'rgba(115,225,255,0.22)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -10, 14, 0, Math.PI * 2);
    ctx.fill();
  } else if (en.templateId === 'slime') {
    for (let i = 0; i < 2; i++) {
      const p = (worldTime * 0.8 + i * 0.5) % 1;
      ctx.fillStyle = 'rgba(140,255,175,0.55)';
      ctx.beginPath();
      ctx.arc(-4 + i * 8 + Math.sin(worldTime * 3 + i) * 2, -6 - p * 12, 1.4 * (1 - p * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (en.templateId === 'ash_stalker') {
    for (let i = 0; i < 2; i++) {
      const p = (worldTime * 0.9 + i * 0.5) % 1;
      ctx.fillStyle = 'rgba(42,32,58,0.45)';
      ctx.beginPath();
      ctx.arc(Math.sin(worldTime * 3 + i * 3.1) * 7, -3 - p * 14, 2.5 + p * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (en.templateId === 'dark_knight' || en.templateId === 'iron_brute') {
    const rg = ctx.createRadialGradient(0, -12, 2, 0, -12, 13.5);
    rg.addColorStop(0, en.templateId === 'dark_knight' ? 'rgba(220,55,85,0.22)' : 'rgba(255,105,55,0.2)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -12, 13.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (en.templateId === 'golem') {
    const rg = ctx.createRadialGradient(0, -13, 2, 0, -13, 15);
    rg.addColorStop(0, `rgba(255,165,65,${0.16 + Math.abs(Math.sin(worldTime * 2.8)) * 0.14})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -13, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (en.templateId === 'skeleton' || en.templateId === 'bone_archer') {
    const p = (worldTime * 0.5 + (en.x % 10) * 0.1) % 1;
    ctx.fillStyle = `rgba(205,235,255,${(1 - p) * 0.4})`;
    ctx.fillRect(Math.sin(worldTime * 3 + en.x) * 4 - 0.8, -21 - p * 9, 1.6, 1.6);
  } else if (en.templateId === 'gargoyle') {
    const p = (worldTime * 0.7 + en.x * 0.05) % 1;
    ctx.fillStyle = 'rgba(255,130,55,0.5)';
    ctx.fillRect(Math.sin(worldTime * 4 + en.y) * 8, -18 + p * 16, 1.5, 1.5);
  } else if (en.isMimic && en.aggro) {
    const rg = ctx.createRadialGradient(0, -10, 2, 0, -10, 17);
    rg.addColorStop(0, `rgba(255,50,75,${0.2 + Math.abs(Math.sin(worldTime * 8)) * 0.18})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -10, 17, 0, Math.PI * 2);
    ctx.fill();
  } else if (en.templateId === 'cinder_imp') {
    for (let i = 0; i < 3; i++) {
      const p = (worldTime * 1.1 + i * 0.33) % 1;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,120,40,0.85)' : 'rgba(255,220,120,0.8)';
      ctx.fillRect(Math.sin(worldTime * 5 + i * 2) * 7, -8 - p * 14, 1.8, 1.8);
    }
  } else if (en.templateId === 'abyssal_reaper') {
    const rg = ctx.createRadialGradient(0, -14, 2, 0, -14, 17);
    rg.addColorStop(0, 'rgba(182,78,255,0.34)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -14, 17, 0, Math.PI * 2);
    ctx.fill();
  } else if (en.templateId === 'carrion_rat') {
    const p = (worldTime * 1.2 + en.x * 0.1) % 1;
    ctx.fillStyle = `rgba(120,235,115,${(1 - p) * 0.45})`;
    ctx.fillRect(-3 + Math.sin(worldTime * 4) * 3, -5 - p * 8, 1.4, 1.4);
  }
  ctx.restore();
}

function drawEnemy16BitRaw(
  ctx: CanvasRenderingContext2D,
  en: Enemy,
  worldTime: number,
  isFrozenMemory = false
): void {
  const t = en.animTime + worldTime * 0.25;
  const bob = Math.sin(t * 4.2) * (en.isBoss ? 2 : 1.1);
  const swing = en.aggro ? Math.sin(t * 6) * 0.16 : Math.sin(t * 2.2) * 0.05;
  const stride = en.aggro ? Math.sin(t * 9.5) * 1.6 : 0;

  ctx.save();
  ctx.translate(en.x, en.y);
  if (en.facing < 0) ctx.scale(-1, 1);
  if (isFrozenMemory) ctx.globalAlpha = 0.55;

  switch (en.templateId) {
    case 'slime': {
      shadow(ctx, 8.5, 3.2, 0.4);
      const sq = Math.sin(t * 5.2);
      const sx = 1 + sq * 0.12;
      const sy = 1 - sq * 0.1;
      ctx.save();
      ctx.scale(sx, sy);
      drawPoly(
        ctx,
        [[-8, 0], [-9, -6], [-5, -13], [0, -15], [6, -12], [9, -6], [8, 0]],
        '#4f6b64',
        INK
      );
      drawPoly(ctx, [[-6, -2], [-6, -8], [-2, -12], [3, -10], [2, -2]], '#74a193', '');
      ctx.fillStyle = '#c4f2e1';
      ctx.fillRect(-4, -10, 3, 2);
      ctx.fillRect(-1, -11, 2, 1);
      // Floating core ember & angry eyes
      ctx.fillStyle = '#141a18';
      ctx.fillRect(-3, -6, 2, 2);
      ctx.fillRect(2, -6, 2, 2);
      ctx.fillStyle = '#ffdf78';
      ctx.fillRect(-2, -6, 1, 1);
      ctx.fillRect(3, -6, 1, 1);
      ctx.restore();
      break;
    }

    case 'skeleton': {
      shadow(ctx, 7, 2.8);
      // Legs
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-2.5, -5);
      ctx.lineTo(-3 - stride * 0.6, 0.5);
      ctx.moveTo(2.5, -5);
      ctx.lineTo(3 + stride * 0.6, 0.5);
      ctx.stroke();
      ctx.strokeStyle = '#d9d2c5';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Ribcage & tattered cloth
      drawPoly(ctx, [[-5, -14 + bob], [5, -14 + bob], [4, -5 + bob], [-4, -5 + bob]], '#4f3a3a', INK);
      ctx.fillStyle = '#e0d8c8';
      ctx.fillRect(-3, -13 + bob, 6, 1.4);
      ctx.fillRect(-2.5, -10.5 + bob, 5, 1.4);
      ctx.fillRect(-2, -8 + bob, 4, 1.4);
      // Skull
      drawCapsule(ctx, -4.5, -22 + bob, 9, 8, 3, '#e8e0d0', INK);
      ctx.fillStyle = '#fff9ed';
      ctx.fillRect(-3, -21 + bob, 4, 3);
      ctx.fillStyle = '#1a121f';
      ctx.fillRect(-2.5, -18 + bob, 2, 2);
      ctx.fillRect(1, -18 + bob, 2, 2);
      ctx.fillStyle = '#ff6e42';
      ctx.fillRect(-2, -17.5 + bob, 1, 1);
      ctx.fillRect(1.5, -17.5 + bob, 1, 1);
      // Sword hand
      ctx.save();
      ctx.translate(5, -11 + bob);
      ctx.rotate(-0.4 + swing);
      drawPoly(ctx, [[0, 0], [2, -11], [0.5, -13], [-1, -11]], '#a6b0bf', INK, 0.9);
      ctx.fillStyle = '#8c6038';
      ctx.fillRect(-2.5, -1, 5, 1.8);
      ctx.restore();
      // Cracked buckler
      drawCapsule(ctx, -8.5, -13 + bob, 4.5, 6.5, 1.5, '#6b5344', INK);
      ctx.fillStyle = '#9aa6b5';
      ctx.fillRect(-7.5, -11 + bob, 2.5, 2.5);
      break;
    }

    case 'goblin': {
      shadow(ctx, 6.5, 2.5);
      // Feet
      drawCapsule(ctx, -4 - stride * 0.5, -2, 3, 2.5, 1, '#4f6e33', INK);
      drawCapsule(ctx, 1 + stride * 0.5, -2, 3, 2.5, 1, '#4f6e33', INK);
      // Tunic torso
      drawPoly(ctx, [[-5, -12 + bob], [5, -12 + bob], [6, -3 + bob], [-6, -3 + bob]], '#6e472b', INK);
      ctx.fillStyle = '#b57c4a';
      ctx.fillRect(-3, -11 + bob, 4, 5);
      ctx.fillStyle = '#c9a64b';
      ctx.fillRect(-5, -6 + bob, 10, 1.6);
      // Pointy ears & mischievous head
      drawPoly(ctx, [[-4, -17 + bob], [-10, -20 + bob], [-5, -14 + bob]], '#66943d', INK);
      drawPoly(ctx, [[4, -17 + bob], [10, -20 + bob], [5, -14 + bob]], '#527830', INK);
      drawCapsule(ctx, -5, -20 + bob, 10, 8, 3, '#6fa343', INK);
      ctx.fillStyle = '#9ad466';
      ctx.fillRect(-3.5, -19 + bob, 5, 3);
      ctx.fillStyle = '#ffe14d';
      ctx.fillRect(-2, -16 + bob, 2, 2);
      ctx.fillRect(1.5, -16 + bob, 2, 2);
      ctx.fillStyle = INK;
      ctx.fillRect(-1.2, -15.5 + bob, 1, 1);
      ctx.fillRect(2.3, -15.5 + bob, 1, 1);
      // Sling dagger/wand
      ctx.save();
      ctx.translate(6, -9 + bob);
      ctx.rotate(swing * 1.4);
      drawPoly(ctx, [[-1, 0], [1, 0], [1, -9], [0, -11], [-1, -9]], '#b5d676', INK, 0.9);
      ctx.restore();
      break;
    }

    case 'cultist': {
      shadow(ctx, 7.5, 2.8);
      // Robe base
      drawPoly(ctx, [[-7, 0.5], [-5, -14 + bob], [5, -14 + bob], [7, 0.5]], '#3a1d54', INK);
      drawPoly(ctx, [[-3, -14 + bob], [3, -14 + bob], [4, 0.5], [-4, 0.5]], '#5e2e87', '');
      ctx.fillStyle = '#f0be59';
      ctx.fillRect(-1, -13 + bob, 2, 12);
      // Pointed hood
      drawPoly(ctx, [[-6, -13 + bob], [-5, -22 + bob], [0, -27 + bob], [5, -22 + bob], [6, -13 + bob]], '#4b236e', INK);
      ctx.fillStyle = '#140921';
      ctx.fillRect(-3.5, -20 + bob, 7, 5);
      // Glowing violet eyes
      ctx.fillStyle = '#df80ff';
      ctx.fillRect(-2.5, -18 + bob, 2, 1.8);
      ctx.fillRect(1, -18 + bob, 2, 1.8);
      // Ritual staff with floating gem
      ctx.save();
      ctx.translate(7, -1 + bob);
      ctx.rotate(swing * 0.5);
      ctx.fillStyle = '#5c3c28';
      ctx.fillRect(-1, -21, 2, 21);
      drawPoly(ctx, [[0, -26], [3, -22.5], [0, -19], [-3, -22.5]], '#d47cff', INK, 0.9);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.8, -23.5, 1.6, 1.6);
      ctx.restore();
      break;
    }

    case 'hound': {
      shadow(ctx, 9, 3);
      // Quadruped dark-ember body
      const hop = Math.abs(Math.sin(t * 9)) * 1.5;
      ctx.fillStyle = '#29171c';
      ctx.fillRect(-7, -5 - hop + stride * 0.4, 2.5, 6);
      ctx.fillRect(-3, -5 - hop - stride * 0.4, 2.5, 6);
      ctx.fillRect(3, -5 - hop + stride * 0.4, 2.5, 6);
      ctx.fillRect(6, -5 - hop - stride * 0.4, 2.5, 6);
      drawCapsule(ctx, -8, -11 - hop, 15, 7, 3, '#472121', INK);
      drawPoly(ctx, [[-8, -10 - hop], [-12, -13 - hop], [-10, -8 - hop]], '#ff6e2b', INK, 0.8);
      // Head + fiery eyes
      drawPoly(ctx, [[4, -14 - hop], [10, -13 - hop], [11, -9 - hop], [5, -8 - hop]], '#5e2824', INK);
      drawPoly(ctx, [[4, -14 - hop], [5, -18 - hop], [7, -14 - hop]], '#3d1917', INK, 0.9);
      ctx.fillStyle = '#ff9c40';
      ctx.fillRect(7.5, -12 - hop, 2, 1.5);
      // Ember spine mane
      drawPoly(ctx, [[-4, -11 - hop], [0, -15 - hop], [3, -11 - hop]], '#ff7e3a', '');
      break;
    }

    case 'golem': {
      shadow(ctx, 11, 4.2);
      // Massive stone legs
      drawCapsule(ctx, -7, -8, 6, 9, 1.5, '#474f5c', INK);
      drawCapsule(ctx, 1, -8, 6, 9, 1.5, '#3b424d', INK);
      // Broad granite torso
      drawPoly(ctx, [[-11, -20 + bob], [11, -20 + bob], [9, -7 + bob], [-9, -7 + bob]], '#667082', INK, 1.4);
      drawPoly(ctx, [[-8, -18 + bob], [2, -18 + bob], [0, -9 + bob], [-7, -9 + bob]], '#8c97ab', '');
      // Glowing rune chest core
      drawPoly(ctx, [[0, -17 + bob], [3.5, -13.5 + bob], [0, -10 + bob], [-3.5, -13.5 + bob]], '#f5a542', INK, 0.8);
      ctx.fillStyle = '#fff0b3';
      ctx.fillRect(-1, -14.5 + bob, 2, 2);
      // Boulder shoulders & fists
      drawCapsule(ctx, -14, -19 + bob, 6, 12, 2, '#596273', INK);
      drawCapsule(ctx, 8, -19 + bob, 6, 12, 2, '#737e94', INK);
      // Flat monolithic head
      drawCapsule(ctx, -5, -26 + bob, 10, 7, 1.5, '#788296', INK);
      ctx.fillStyle = '#ff9c42';
      ctx.fillRect(-3, -23 + bob, 6, 1.6);
      break;
    }

    case 'wraith': {
      shadow(ctx, 7, 2.5, 0.28);
      const floatY = Math.sin(t * 3.8) * 3 - 4;
      // Floating tattered shroud
      drawPoly(
        ctx,
        [[-8, -2 + floatY], [-5, -17 + floatY], [5, -17 + floatY], [8, -2 + floatY], [4, 2 + floatY], [0, -2 + floatY], [-4, 2 + floatY]],
        '#2c4866',
        INK
      );
      drawPoly(ctx, [[-4, -16 + floatY], [3, -16 + floatY], [4, -3 + floatY], [-3, -3 + floatY]], '#4e83b5', '');
      // Cowl & luminous cyan eyes
      drawPoly(ctx, [[-6, -15 + floatY], [-4, -24 + floatY], [0, -27 + floatY], [4, -24 + floatY], [6, -15 + floatY]], '#3a628a', INK);
      ctx.fillStyle = '#0c1521';
      ctx.fillRect(-3.5, -21 + floatY, 7, 5);
      ctx.fillStyle = '#7ce3ff';
      ctx.fillRect(-2.5, -19.5 + floatY, 2, 2);
      ctx.fillRect(1, -19.5 + floatY, 2, 2);
      // Spectral frost scythe/orb
      ctx.save();
      ctx.translate(8, -14 + floatY);
      ctx.fillStyle = '#9ceaff';
      ctx.beginPath();
      ctx.arc(0, Math.sin(worldTime * 6) * 1.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'dark_knight': {
      shadow(ctx, 9, 3.5);
      // Flowing crimson cape
      drawPoly(ctx, [[-8, -18 + bob], [5, -18 + bob], [10, 0], [-10, 0]], '#591624', INK);
      // Greaves
      drawCapsule(ctx, -5, -7, 4, 8, 1, '#313747', INK);
      drawCapsule(ctx, 1, -7, 4, 8, 1, '#262b38', INK);
      // Blackened heavy cuirass + gold cross
      drawPoly(ctx, [[-7, -19 + bob], [7, -19 + bob], [6, -6 + bob], [-6, -6 + bob]], '#3f4659', INK, 1.3);
      ctx.fillStyle = '#f0be59';
      ctx.fillRect(-1, -17 + bob, 2, 9);
      ctx.fillRect(-4, -14 + bob, 8, 1.8);
      // Greathelm + horned crest
      drawCapsule(ctx, -5.5, -27 + bob, 11, 9, 2, '#4a5369', INK);
      drawPoly(ctx, [[-5, -25 + bob], [-9, -31 + bob], [-3, -27 + bob]], '#c99336', INK, 0.9);
      drawPoly(ctx, [[5, -25 + bob], [9, -31 + bob], [3, -27 + bob]], '#c99336', INK, 0.9);
      ctx.fillStyle = '#120d1a';
      ctx.fillRect(-4, -22.5 + bob, 8, 2);
      ctx.fillStyle = '#ff4f64';
      ctx.fillRect(-2.5, -22 + bob, 1.8, 1.2);
      ctx.fillRect(1, -22 + bob, 1.8, 1.2);
      // Dread Greatsword
      ctx.save();
      ctx.translate(8, -13 + bob);
      ctx.rotate(-0.35 + swing);
      drawPoly(ctx, [[-1.5, 0], [1.5, 0], [2, -16], [0, -19], [-2, -16]], '#9aa6bf', INK, 1);
      ctx.fillStyle = '#f0be59';
      ctx.fillRect(-4, -1, 8, 2);
      ctx.restore();
      // Tower Shield
      drawCapsule(ctx, -11, -17 + bob, 5.5, 11, 1.5, '#2b3040', INK);
      ctx.fillStyle = '#f0be59';
      ctx.fillRect(-9.5, -14 + bob, 2.5, 6);
      break;
    }

    case 'bone_archer': {
      shadow(ctx, 6.8, 2.6);
      drawCapsule(ctx, -3.5, -5, 2.5, 6, 1, '#d9d2c5', INK);
      drawCapsule(ctx, 1, -5, 2.5, 6, 1, '#c4bdb0', INK);
      drawPoly(ctx, [[-5, -14 + bob], [5, -14 + bob], [4, -4 + bob], [-4, -4 + bob]], '#3a4a39', INK);
      drawCapsule(ctx, -4, -22 + bob, 8.5, 8, 3, '#e8e0d0', INK);
      drawPoly(ctx, [[-5, -20 + bob], [-3, -24 + bob], [3, -24 + bob], [5, -20 + bob]], '#4f6e49', INK);
      ctx.fillStyle = '#e8d8a8';
      ctx.fillRect(-2, -18 + bob, 1.8, 1.8);
      ctx.fillRect(1.5, -18 + bob, 1.8, 1.8);
      // Curved bone bow
      ctx.save();
      ctx.translate(6, -12 + bob);
      ctx.strokeStyle = '#d9b15f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-2, 0, 7, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#f0ece1';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(1.5, -6.2);
      ctx.lineTo(1.5, 6.2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'blood_mage': {
      shadow(ctx, 8, 2.8);
      drawPoly(ctx, [[-8, 0.5], [-5, -15 + bob], [5, -15 + bob], [8, 0.5]], '#6e1427', INK);
      drawPoly(ctx, [[-3, -15 + bob], [3, -15 + bob], [4, 0.5], [-4, 0.5]], '#a61f3a', '');
      ctx.fillStyle = '#f2a64b';
      ctx.fillRect(-1.5, -14 + bob, 3, 12);
      drawPoly(ctx, [[-6, -14 + bob], [-5, -23 + bob], [0, -28 + bob], [5, -23 + bob], [6, -14 + bob]], '#85182f', INK);
      ctx.fillStyle = '#1f070e';
      ctx.fillRect(-3.5, -20 + bob, 7, 5);
      ctx.fillStyle = '#ff6b8f';
      ctx.fillRect(-2.5, -18.5 + bob, 2, 1.8);
      ctx.fillRect(1, -18.5 + bob, 2, 1.8);
      // Sanguine halo staff
      ctx.save();
      ctx.translate(7.5, -1 + bob);
      ctx.fillStyle = '#3b1c20';
      ctx.fillRect(-1, -22, 2, 22);
      ctx.fillStyle = '#ff4265';
      ctx.beginPath();
      ctx.arc(0, -23, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd6de';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'ash_stalker': {
      shadow(ctx, 6.5, 2.5);
      drawCapsule(ctx, -4 - stride * 0.6, -5, 3, 6, 1, '#1d1826', INK);
      drawCapsule(ctx, 1 + stride * 0.6, -5, 3, 6, 1, '#1d1826', INK);
      drawPoly(ctx, [[-6, -14 + bob], [6, -14 + bob], [5, -4 + bob], [-5, -4 + bob]], '#312940', INK);
      drawPoly(ctx, [[-4, -14 + bob], [2, -14 + bob], [4, -4 + bob], [-2, -4 + bob]], '#4f3f69', '');
      // Hood + scarf + twin crimson eyes
      drawPoly(ctx, [[-5, -13 + bob], [-4, -22 + bob], [4, -22 + bob], [5, -13 + bob]], '#261f33', INK);
      ctx.fillStyle = '#ff4f7a';
      ctx.fillRect(-2.5, -18 + bob, 2, 1.6);
      ctx.fillRect(1, -18 + bob, 2, 1.6);
      // Twin curved shadow blades
      ctx.save();
      ctx.translate(6.5, -10 + bob);
      ctx.rotate(0.2 + swing * 1.4);
      drawPoly(ctx, [[0, 0], [1.5, -9], [0, -11], [-1, -8]], '#b5d6ff', INK, 0.8);
      ctx.restore();
      break;
    }

    case 'bat_swarm': {
      const flap = Math.sin(t * 16) * 5.2;
      const hover = -9 + Math.sin(t * 7) * 2.2;
      shadow(ctx, 6.5, 2.2, 0.34);
      // Left & right jagged leathery wings
      drawPoly(ctx, [[-3, hover], [-12, hover - 5 + flap], [-14, hover + 1 + flap * 0.6], [-8, hover + 2], [-5, hover + 4]], '#3f2e4f', INK, 0.9);
      drawPoly(ctx, [[3, hover], [12, hover - 5 + flap], [14, hover + 1 + flap * 0.6], [8, hover + 2], [5, hover + 4]], '#3f2e4f', INK, 0.9);
      drawPoly(ctx, [[-4, hover], [-10, hover - 3 + flap], [-7, hover + 1]], '#61477a', '');
      drawPoly(ctx, [[4, hover], [10, hover - 3 + flap], [7, hover + 1]], '#61477a', '');
      // Furry body, pointy ears, glowing eyes & tiny fangs
      drawCapsule(ctx, -3.5, hover - 3, 7, 7, 3, '#2d2238', INK);
      drawPoly(ctx, [[-3, hover - 2], [-4, hover - 7], [-1, hover - 3]], '#2d2238', INK, 0.8);
      drawPoly(ctx, [[3, hover - 2], [4, hover - 7], [1, hover - 3]], '#2d2238', INK, 0.8);
      ctx.fillStyle = '#ff6b96';
      ctx.fillRect(-2, hover - 1, 1.6, 1.6);
      ctx.fillRect(1, hover - 1, 1.6, 1.6);
      ctx.fillStyle = '#f2f0e6';
      ctx.fillRect(-1.4, hover + 1.8, 1, 1.4);
      ctx.fillRect(0.6, hover + 1.8, 1, 1.4);
      break;
    }

    case 'spore_cap': {
      shadow(ctx, 8, 2.8);
      // Root legs
      drawCapsule(ctx, -4 - stride * 0.4, -4, 3, 5, 1.2, '#5c523f', INK);
      drawCapsule(ctx, 1 + stride * 0.4, -4, 3, 5, 1.2, '#5c523f', INK);
      // Thick stalk torso
      drawCapsule(ctx, -4.5, -13 + bob * 0.6, 9, 10, 3, '#968c72', INK);
      drawCapsule(ctx, -2.5, -11 + bob * 0.6, 4, 7, 2, '#bdb498', '');
      // Glowing hollow eyes
      ctx.fillStyle = '#b4ff78';
      ctx.fillRect(-2.5, -9.5 + bob * 0.6, 1.8, 1.8);
      ctx.fillRect(1, -9.5 + bob * 0.6, 1.8, 1.8);
      // Wide domed toxic mushroom cap
      drawPoly(
        ctx,
        [[-10, -12 + bob], [-7, -20 + bob], [0, -22 + bob], [7, -20 + bob], [10, -12 + bob], [5, -10.5 + bob], [-5, -10.5 + bob]],
        '#3c6b47',
        INK,
      );
      // Luminous venom spots & puffing spore dot
      ctx.fillStyle = '#8ef576';
      ctx.fillRect(-6, -16 + bob, 2.5, 2.2);
      ctx.fillRect(0, -19 + bob, 3, 2.2);
      ctx.fillRect(4.2, -15 + bob, 2.4, 2.2);
      ctx.fillStyle = `rgba(145,255,120,${0.4 + Math.abs(Math.sin(t * 4)) * 0.5})`;
      ctx.beginPath();
      ctx.arc(Math.sin(t * 3.1) * 7, -24 + Math.cos(t * 2.4) * 2.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'iron_brute': {
      shadow(ctx, 9.5, 3.6);
      // Heavy iron-shod boots
      drawCapsule(ctx, -5.5 - stride * 0.5, -5.5, 4.5, 6, 1.5, '#2b2421', INK);
      drawCapsule(ctx, 1.5 + stride * 0.5, -5.5, 4.5, 6, 1.5, '#2b2421', INK);
      // Massive hunched torso + butcher apron
      drawCapsule(ctx, -8, -19 + bob, 16, 15, 4, '#59423a', INK);
      drawPoly(ctx, [[-5, -13 + bob], [5, -13 + bob], [6, -3 + bob], [-6, -3 + bob]], '#382a27', INK, 0.9);
      // Iron pauldrons & chest chains
      drawCapsule(ctx, -9.5, -20 + bob, 5.5, 5.5, 2, '#5c606b', INK);
      drawCapsule(ctx, 4, -20 + bob, 5.5, 5.5, 2, '#5c606b', INK);
      ctx.strokeStyle = '#9aa0ad';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, -17 + bob);
      ctx.lineTo(5, -11 + bob);
      ctx.stroke();
      // Executioner iron hood & red eye slit
      drawPoly(ctx, [[-5, -18 + bob], [-4.5, -27 + bob], [4.5, -27 + bob], [5, -18 + bob]], '#262126', INK);
      ctx.fillStyle = '#ff6047';
      ctx.fillRect(-2.5, -22 + bob, 5, 1.6);
      // Giant spiked cleaver
      ctx.save();
      ctx.translate(8.5, -13 + bob);
      ctx.rotate(0.25 + swing * 1.45);
      drawCapsule(ctx, -1, -2, 2.2, 8, 1, '#4f3524', INK, 0.8);
      drawPoly(ctx, [[-1, -2], [5, -4], [5.8, -15], [-0.5, -14]], '#9da4b0', INK, 0.95);
      drawPoly(ctx, [[3.8, -4.5], [5.6, -14.5], [4.6, -14.5], [2.8, -4.5]], '#d6dce6', '');
      ctx.restore();
      break;
    }

    case 'plague_doctor': {
      shadow(ctx, 7.5, 2.8);
      // Dark tattered plague cloak
      drawPoly(ctx, [[-7, -14 + bob], [7, -14 + bob], [8, -2 + bob], [-8, -2 + bob]], '#1f2924', INK);
      drawPoly(ctx, [[-5, -14 + bob], [2, -14 + bob], [4, -2 + bob], [-3, -2 + bob]], '#2f4036', '');
      // Leather shoulder capelet
      drawPoly(ctx, [[-7.5, -15 + bob], [7.5, -15 + bob], [6, -11 + bob], [-6, -11 + bob]], '#382a20', INK, 0.9);
      // Wide-brimmed hat + iconic brass-rimmed curved beak mask
      drawCapsule(ctx, -4.5, -22 + bob, 9, 8, 3, '#cfc6b0', INK);
      drawPoly(ctx, [[2.5, -19.5 + bob], [9.5, -16 + bob], [2.5, -16 + bob]], '#e3d9be', INK, 0.85);
      ctx.fillStyle = '#6bff9f';
      ctx.fillRect(0.2, -19.5 + bob, 2, 1.8);
      drawCapsule(ctx, -7.5, -23.5 + bob, 15, 2.6, 1, '#1a171c', INK, 0.9);
      drawCapsule(ctx, -4.5, -27.5 + bob, 9, 4.5, 1.5, '#262229', INK, 0.9);
      // Glowing emerald flask staff
      ctx.save();
      ctx.translate(7.5, -10 + bob);
      ctx.rotate(swing * 0.6);
      drawCapsule(ctx, -1, -9, 2, 18, 0.8, '#543c2a', INK, 0.8);
      ctx.fillStyle = '#5eff96';
      ctx.beginPath();
      ctx.arc(0, -10.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'gargoyle': {
      const hover = bob * 1.4 - 1.5;
      const wFlap = Math.sin(t * 7.5) * 3.5;
      shadow(ctx, 9, 3.2);
      // Cracked basalt bat-wings
      drawPoly(ctx, [[-4, -14 + hover], [-15, -23 + hover + wFlap], [-12, -10 + hover + wFlap * 0.4], [-6, -9 + hover]], '#3d404a', INK, 1.0);
      drawPoly(ctx, [[4, -14 + hover], [15, -23 + hover + wFlap], [12, -10 + hover + wFlap * 0.4], [6, -9 + hover]], '#3d404a', INK, 1.0);
      // Digitigrade stone legs
      drawCapsule(ctx, -5 - stride * 0.5, -6, 3.8, 7, 1.2, '#4f5461', INK);
      drawCapsule(ctx, 1.5 + stride * 0.5, -6, 3.8, 7, 1.2, '#4f5461', INK);
      // Sculpted armored stone chest
      drawPoly(ctx, [[-6.5, -17 + hover], [6.5, -17 + hover], [4.5, -5 + hover], [-4.5, -5 + hover]], '#5d6370', INK);
      drawPoly(ctx, [[-3, -16 + hover], [3, -16 + hover], [2, -7 + hover], [-2, -7 + hover]], '#788091', '');
      // Horned gargoyle head + blazing ember eyes
      drawCapsule(ctx, -4.5, -24 + hover, 9, 8, 2.5, '#555b66', INK);
      drawPoly(ctx, [[-3.5, -23 + hover], [-6.5, -29 + hover], [-1.5, -24 + hover]], '#2d3038', INK, 0.85);
      drawPoly(ctx, [[3.5, -23 + hover], [6.5, -29 + hover], [1.5, -24 + hover]], '#2d3038', INK, 0.85);
      ctx.fillStyle = '#ff8038';
      ctx.fillRect(-2.5, -20.5 + hover, 2, 1.7);
      ctx.fillRect(0.8, -20.5 + hover, 2, 1.7);
      break;
    }

    case 'frost_lich': {
      const floatY = -2 + Math.sin(t * 4.5) * 2.4;
      shadow(ctx, 8, 2.6, 0.35);
      // Floating glacial shards orbiting waist
      for (let i = 0; i < 3; i++) {
        const ang = t * 2.6 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 10;
        const sy = -10 + Math.sin(ang) * 3.5 + floatY;
        drawPoly(ctx, [[sx, sy - 3], [sx + 1.8, sy], [sx, sy + 3], [sx - 1.8, sy]], '#9ae8ff', '#275978', 0.65);
      }
      // Tattered frosted mantle
      drawPoly(ctx, [[-7, -15 + floatY], [7, -15 + floatY], [9, -2 + floatY], [4, -4 + floatY], [0, -1 + floatY], [-4, -4 + floatY], [-9, -2 + floatY]], '#243a54', INK);
      drawPoly(ctx, [[-3, -15 + floatY], [3, -15 + floatY], [2, -3 + floatY], [-2, -3 + floatY]], '#4876a3', '');
      // Pale skull + ice crown + cyan eye fire
      drawCapsule(ctx, -4.5, -23 + floatY, 9, 8.5, 3, '#d4e9f5', INK);
      drawPoly(ctx, [[-4.5, -22 + floatY], [-3.5, -29 + floatY], [-1, -24 + floatY], [0, -30 + floatY], [1, -24 + floatY], [3.5, -29 + floatY], [4.5, -22 + floatY]], '#8ee8ff', '#1c4461', 0.85);
      ctx.fillStyle = '#5ee8ff';
      ctx.fillRect(-2.6, -19.5 + floatY, 2, 2);
      ctx.fillRect(0.8, -19.5 + floatY, 2, 2);
      // Crystal frost scepter
      ctx.save();
      ctx.translate(8, -12 + floatY);
      ctx.rotate(swing * 0.55);
      drawCapsule(ctx, -1, -9, 2, 20, 0.8, '#3d5873', INK, 0.8);
      drawPoly(ctx, [[0, -15], [3.4, -10.5], [0, -6.5], [-3.4, -10.5]], '#8ff0ff', '#1a4a6e', 0.8);
      ctx.restore();
      break;
    }

    case 'mimic': {
      shadow(ctx, 11.5, 3.8, 0.52);
      const chomp = Math.abs(Math.sin(t * 7.2)) * 5.2;
      const skitter = en.aggro ? Math.sin(t * 16) * 2.1 : 0;

      // Skittering clawed insectoid-wood legs underneath
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const lx = side * (6 + i * 3);
          const ly = -3;
          const kx = side * (10 + i * 3.5);
          const ky = -5 + (i === 0 ? skitter : -skitter) * 0.5;
          const fx = side * (11.5 + i * 2.8);
          const fy = 2 + (i === 0 ? -skitter : skitter) * 0.6;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(kx, ky);
          ctx.lineTo(fx, fy);
          ctx.stroke();
          ctx.strokeStyle = '#5c3322';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3;
        }
      }

      // Heavy ironbound lower oak chest body
      drawCapsule(ctx, -10.5, -10, 21, 10, 2, '#59331e', INK, 1.3);
      drawPoly(ctx, [[-10, -8], [10, -8], [10, -2], [-10, -2]], '#734429', '');
      // Horizontal plank grain lines
      ctx.fillStyle = '#3b1f12';
      ctx.fillRect(-9.5, -5.5, 19, 1);
      // Dark forged iron corner bands + gold rivets
      ctx.fillStyle = '#3a3d4d';
      ctx.fillRect(-10.5, -10, 3, 10);
      ctx.fillRect(7.5, -10, 3, 10);
      ctx.fillStyle = '#e0af4c';
      ctx.fillRect(-9.5, -8.5, 1.3, 1.3);
      ctx.fillRect(-9.5, -3.5, 1.3, 1.3);
      ctx.fillRect(8.2, -8.5, 1.3, 1.3);
      ctx.fillRect(8.2, -3.5, 1.3, 1.3);
      // Gold lower trim & ornate cracked skull lockplate
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(-10.5, -10, 21, 2);
      drawCapsule(ctx, -3, -10.5, 6, 5.5, 1.2, '#e6be63', INK, 0.9);
      ctx.fillStyle = '#241414';
      ctx.fillRect(-1.5, -8.5, 1.2, 1.4);
      ctx.fillRect(0.5, -8.5, 1.2, 1.4);
      ctx.fillRect(-0.5, -6.5, 1, 1.2);

      // Deep abyssal crimson maw & jagged gums
      const mawTop = -14 - chomp * 0.65;
      const mawH = 6 + chomp * 0.7;
      ctx.fillStyle = '#290612';
      ctx.fillRect(-9.5, mawTop, 19, mawH);
      ctx.fillStyle = '#6e142d';
      ctx.fillRect(-8.5, mawTop + 1, 17, Math.max(2, mawH - 2));

      // Glowing molten-amber slit eyes nestled deep inside the maw!
      ctx.fillStyle = '#ff9c2b';
      ctx.fillRect(-5.5, mawTop + 2.2, 3.6, 2.2);
      ctx.fillRect(2, mawTop + 2.2, 3.6, 2.2);
      ctx.fillStyle = '#fff599';
      ctx.fillRect(-4.5, mawTop + 2.5, 2, 1.4);
      ctx.fillRect(3, mawTop + 2.5, 2, 1.4);
      ctx.fillStyle = '#1f080d';
      ctx.fillRect(-3.8, mawTop + 2.2, 0.9, 2.2);
      ctx.fillRect(3.7, mawTop + 2.2, 0.9, 2.2);

      // Coiled glistening pink-crimson tongue lunging outward with saliva glint
      const tongueWiggle = Math.sin(t * 11) * 1.4;
      drawPoly(
        ctx,
        [[-2, -9], [3.5, -7.5 + tongueWiggle * 0.3], [7.5, -4 + tongueWiggle], [9, -1 + tongueWiggle], [5, -2.5 + tongueWiggle * 0.5], [1, -5.5]],
        '#e0436b',
        INK,
        0.8
      );
      drawPoly(
        ctx,
        [[-0.5, -8.2], [4.5, -5.5 + tongueWiggle * 0.5], [7, -3.2 + tongueWiggle]],
        '#ff85a3',
        ''
      );
      ctx.fillStyle = '#e8f7ff';
      ctx.fillRect(7.5, -1.5 + tongueWiggle, 1.3, 1.3);

      // Jagged ivory upper & lower fangs
      for (let i = -8; i <= 6; i += 3.5) {
        const len = Math.abs(i) > 3 ? 3.8 : 2.8;
        // Upper fangs pointing down
        drawPoly(ctx, [[i, mawTop + 0.5], [i + 2.5, mawTop + 0.5], [i + 1.2, mawTop + len + 0.5]], '#fff5e0', INK, 0.65);
        // Lower fangs pointing up
        drawPoly(ctx, [[i + 0.8, -9.5], [i + 3, -9.5], [i + 1.8, -9.5 - len]], '#f5e8cc', INK, 0.65);
      }

      // Heavy arched hinged oak lid thrown open during chomp
      const lidY = -13.5 - chomp;
      drawPoly(
        ctx,
        [[-10.5, lidY], [10.5, lidY], [9, lidY - 8.5], [0, lidY - 10.5], [-9, lidY - 8.5]],
        '#734429',
        INK,
        1.3
      );
      drawPoly(
        ctx,
        [[-8, lidY - 2], [8, lidY - 2], [7, lidY - 7], [0, lidY - 8.5], [-7, lidY - 7]],
        '#945c38',
        ''
      );
      // Iron straps across lid + gold edge rim
      ctx.fillStyle = '#3a3d4d';
      ctx.fillRect(-10, lidY - 7.5, 3, 7.5);
      ctx.fillRect(7, lidY - 7.5, 3, 7.5);
      ctx.fillStyle = '#e0af4c';
      ctx.fillRect(-10.5, lidY - 2, 21, 2);
      // Upper specular glint
      ctx.fillStyle = '#d9a473';
      ctx.fillRect(-5.5, lidY - 7.2, 5, 1.4);
      break;
    }

    case 'iron_warden': { // Gigantic Mini-Boss Floor 5
      ctx.save();
      ctx.scale(2.15, 2.15);
      shadow(ctx, 18, 6.2, 0.54);
      // Heavy bronze greaves & spiked knee plates
      drawCapsule(ctx, -9.5, -12, 7.5, 13, 2, '#3d363e', INK, 1.4);
      drawCapsule(ctx, 2, -12, 7.5, 13, 2, '#2e2930', INK, 1.4);
      ctx.fillStyle = '#a38978';
      ctx.fillRect(-8, -9, 4, 2.5);
      ctx.fillRect(3.5, -9, 4, 2.5);
      // Massive furnace cuirass + shoulder chimney stacks
      drawPoly(ctx, [[-13, -30 + bob], [-16, -37 + bob], [-11, -37 + bob], [-9, -30 + bob]], '#382a2c', INK, 1.1);
      drawPoly(ctx, [[13, -30 + bob], [16, -37 + bob], [11, -37 + bob], [9, -30 + bob]], '#382a2c', INK, 1.1);
      ctx.fillStyle = en.phase >= 2 ? '#ff5926' : '#ff993b';
      ctx.fillRect(-15, -39 + bob, 3, 2.5);
      ctx.fillRect(12, -39 + bob, 3, 2.5);
      drawPoly(ctx, [[-15, -30 + bob], [15, -30 + bob], [12, -9 + bob], [-12, -9 + bob]], '#4f3a38', INK, 1.5);
      drawPoly(ctx, [[-11, -27 + bob], [5, -27 + bob], [4, -12 + bob], [-9, -12 + bob]], '#75534e', '');
      // Glowing iron furnace grate chest
      drawCapsule(ctx, -5.5, -24 + bob, 11, 9.5, 2, '#241315', INK);
      ctx.fillStyle = en.phase >= 2 ? '#ff4d24' : '#ff7e3a';
      ctx.fillRect(-4, -22.5 + bob, 8, 6.5);
      ctx.fillStyle = '#fff0a6';
      ctx.fillRect(-2, -21 + bob, 4, 3);
      ctx.fillStyle = '#241315';
      ctx.fillRect(-1.2, -23 + bob, 1.2, 7.5);
      ctx.fillRect(2, -23 + bob, 1.2, 7.5);
      // Spiked Pauldrons + crowned helm
      drawPoly(ctx, [[-20, -28 + bob], [-11, -34 + bob], [-8, -20 + bob], [-17, -19 + bob]], '#66524e', INK, 1.3);
      drawPoly(ctx, [[20, -28 + bob], [11, -34 + bob], [8, -20 + bob], [17, -19 + bob]], '#52403d', INK, 1.3);
      drawCapsule(ctx, -8.5, -41 + bob, 17, 13, 2.5, '#5e5054', INK, 1.4);
      drawPoly(ctx, [[-9, -38 + bob], [-6, -47 + bob], [-1, -41 + bob], [2, -49 + bob], [6, -41 + bob], [9, -38 + bob]], '#f0a65a', INK, 1);
      ctx.fillStyle = en.phase >= 2 ? '#ff3b24' : '#ff8c2b';
      ctx.fillRect(-5.5, -34.5 + bob, 11, 2.4);
      // Colossal Ironbreaker Halberd
      ctx.save();
      ctx.translate(16, -20 + bob);
      ctx.rotate(-0.3 + swing * 0.9);
      ctx.fillStyle = '#3b2e2a';
      ctx.fillRect(-1.8, -24, 3.6, 39);
      drawPoly(ctx, [[1.8, -24], [13, -19], [10.5, -8.5], [1.8, -13]], '#b8c4d9', INK, 1.2);
      ctx.fillStyle = '#ff7e3a';
      ctx.fillRect(4.5, -19, 2.4, 7);
      ctx.restore();
      ctx.restore();
      break;
    }

    case 'obsidian_archon': { // Gigantic Boss Floor 10: Heilbrynn the Damned
      ctx.save();
      ctx.scale(2.4, 2.4);
      const hover = Math.sin(t * 3.2) * 3 - 5;
      shadow(ctx, 21, 6.5, 0.52);
      // Outer towering obsidian shard wings
      const wingSpread = Math.sin(worldTime * 3.4) * 3.2;
      const wingGlow = en.phase === 3 ? '#ff3b8e' : '#df69ff';
      drawPoly(ctx, [[-12, -28 + hover], [-36 - wingSpread, -46 + hover], [-29, -20 + hover], [-12, -18 + hover]], '#240e33', INK, 1.3);
      drawPoly(ctx, [[12, -28 + hover], [36 + wingSpread, -46 + hover], [29, -20 + hover], [12, -18 + hover]], '#240e33', INK, 1.3);
      drawPoly(ctx, [[-12, -24 + hover], [-28 - wingSpread * 0.7, -34 + hover], [-22, -14 + hover], [-11, -15 + hover]], '#311542', INK, 1.2);
      drawPoly(ctx, [[12, -24 + hover], [28 + wingSpread * 0.7, -34 + hover], [22, -14 + hover], [11, -15 + hover]], '#311542', INK, 1.2);
      drawPoly(ctx, [[-18, -30 + hover], [-31 - wingSpread, -40 + hover], [-22, -21 + hover]], wingGlow, '');
      drawPoly(ctx, [[18, -30 + hover], [31 + wingSpread, -40 + hover], [22, -21 + hover]], wingGlow, '');
      // Sovereign tattered mantle
      drawPoly(ctx, [[-14, -33 + hover], [14, -33 + hover], [19, 1 + hover * 0.4], [9, -4 + hover * 0.4], [0, 3 + hover * 0.4], [-9, -4 + hover * 0.4], [-19, 1 + hover * 0.4]], '#261233', INK, 1.5);
      drawPoly(ctx, [[-6.5, -33 + hover], [6.5, -33 + hover], [8.5, -4 + hover * 0.4], [-8.5, -4 + hover * 0.4]], '#572275', '');
      ctx.fillStyle = '#f2b84b';
      ctx.fillRect(-1.5, -31 + hover, 3, 25);
      // Floating shoulder spire shards
      const shardBob = Math.cos(worldTime * 4.2) * 2;
      drawPoly(ctx, [[-18, -34 + hover + shardBob], [-15, -42 + hover + shardBob], [-12, -34 + hover + shardBob]], wingGlow, INK, 0.9);
      drawPoly(ctx, [[18, -34 + hover - shardBob], [15, -42 + hover - shardBob], [12, -34 + hover - shardBob]], wingGlow, INK, 0.9);
      // Heart of the Sanctum gem
      drawPoly(ctx, [[0, -29 + hover], [5.5, -23 + hover], [0, -17 + hover], [-5.5, -23 + hover]], wingGlow, INK, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -25 + hover, 3, 3);
      // Archon crowned skull helm + radiant sovereign halo
      ctx.save();
      ctx.strokeStyle = en.phase === 3 ? 'rgba(255,66,148,0.62)' : 'rgba(223,105,255,0.48)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -43 + hover, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawCapsule(ctx, -8.5, -45 + hover, 17, 13.5, 3, '#3b1f4d', INK, 1.4);
      drawPoly(ctx, [[-9.5, -41 + hover], [-13, -53 + hover], [-4, -45 + hover], [0, -58 + hover], [4, -45 + hover], [13, -53 + hover], [9.5, -41 + hover]], '#f2b84b', INK, 1.1);
      ctx.fillStyle = '#0d0414';
      ctx.fillRect(-5.5, -39 + hover, 11, 5.2);
      ctx.fillStyle = en.phase === 3 ? '#ff3b8e' : '#e08cff';
      ctx.fillRect(-4.2, -37.5 + hover, 3.2, 2.6);
      ctx.fillRect(1, -37.5 + hover, 3.2, 2.6);
      // Void Scepter
      ctx.save();
      ctx.translate(16, -22 + hover);
      ctx.rotate(swing * 0.4);
      ctx.fillStyle = '#1f1029';
      ctx.fillRect(-1.6, -22, 3.2, 38);
      ctx.fillStyle = wingGlow;
      ctx.beginPath();
      ctx.arc(0, -24, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
      ctx.restore();
      break;
    }

    case 'carrion_rat': {
      shadow(ctx, 6.2, 2.3);
      const scurry = Math.sin(t * 14) * 1.5;
      // Pink curling tail
      ctx.strokeStyle = '#a8606e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, -3 + bob * 0.5);
      ctx.quadraticCurveTo(-11, -5 + Math.sin(t * 9) * 2, -13, -2);
      ctx.stroke();
      // Hunchback fur body
      drawPoly(ctx, [[-6.5, 0], [-7, -5.5 + bob * 0.4], [-2, -8 + bob * 0.4], [5, -6 + bob * 0.4], [7.5, -2.5], [4, 0]], '#594e52', INK);
      drawPoly(ctx, [[-4, -1.5], [-4.5, -5 + bob * 0.4], [2, -6 + bob * 0.4], [4.5, -3]], '#786b70', '');
      // Rounded ears + glowing plague eyes + snout
      drawCapsule(ctx, 1, -8.8 + bob * 0.4, 3, 3, 1.4, '#8a686e', INK, 0.8);
      ctx.fillStyle = '#8ef567';
      ctx.fillRect(4, -5.5 + bob * 0.4, 1.8, 1.5);
      ctx.fillStyle = '#e06b7f';
      ctx.fillRect(7.2, -3.5 + bob * 0.4, 1.6, 1.6);
      // Paws
      ctx.fillStyle = '#a87d82';
      ctx.fillRect(-4 + scurry * 0.4, -1, 2, 1.5);
      ctx.fillRect(2 - scurry * 0.4, -1, 2, 1.5);
      break;
    }

    case 'bone_hound': {
      shadow(ctx, 8, 2.8);
      const run = en.aggro ? Math.sin(t * 12) * 2.2 : 0;
      drawCapsule(ctx, -6.5 - run * 0.4, -5, 2.4, 5.2, 1, '#b8b09c', INK);
      drawCapsule(ctx, 3.2 + run * 0.4, -5, 2.4, 5.2, 1, '#d4ccb8', INK);
      // Ribbed skeletal torso
      drawPoly(ctx, [[-7, -5], [-6, -11 + bob], [5, -11 + bob], [6, -5]], '#4a433d', INK);
      ctx.fillStyle = '#e3dac3';
      for (let i = -4; i <= 3; i += 2.5) ctx.fillRect(i, -10.5 + bob, 1.4, 5);
      // Exposed spine ridge
      ctx.fillStyle = '#f2ead5';
      ctx.fillRect(-5, -12 + bob, 9, 2);
      // Horned canine skull
      drawPoly(ctx, [[3.5, -15 + bob], [10.5, -14 + bob], [12.5, -10 + bob], [9.5, -7.5 + bob], [4, -8.5 + bob]], '#e8dfc8', INK);
      ctx.fillStyle = '#ff5268';
      ctx.fillRect(7.5, -13 + bob, 2, 1.8);
      drawPoly(ctx, [[4, -15 + bob], [2, -19 + bob], [6, -15 + bob]], '#9e9278', INK, 0.8);
      break;
    }

    case 'cinder_imp': {
      shadow(ctx, 6.5, 2.6);
      const hover = Math.sin(t * 6.5) * 2.4 - 4;
      // Leathery bat wings
      drawPoly(ctx, [[-2, -12 + hover], [-11, -18 + hover], [-9, -9 + hover], [-3, -8 + hover]], '#78221e', INK);
      drawPoly(ctx, [[2, -12 + hover], [11, -18 + hover], [9, -9 + hover], [3, -8 + hover]], '#78221e', INK);
      // Crimson imp body
      drawCapsule(ctx, -4.5, -14 + hover, 9, 10, 3, '#c73a2c', INK);
      // Curved horns + grinning glowing eyes
      drawPoly(ctx, [[-4, -19 + hover], [-7, -24 + hover], [-2, -20 + hover]], '#f2c15a', INK, 0.8);
      drawPoly(ctx, [[4, -19 + hover], [7, -24 + hover], [2, -20 + hover]], '#f2c15a', INK, 0.8);
      drawCapsule(ctx, -4.5, -21 + hover, 9, 7.5, 3, '#d94836', INK);
      ctx.fillStyle = '#fff185';
      ctx.fillRect(-2.5, -18 + hover, 2, 1.8);
      ctx.fillRect(1, -18 + hover, 2, 1.8);
      // Orbiting cinder flame in claw
      ctx.fillStyle = '#ff9a36';
      ctx.beginPath();
      ctx.arc(6.5, -12 + hover, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff7bd';
      ctx.fillRect(5.8, -12.7 + hover, 1.4, 1.4);
      break;
    }

    case 'chain_gaoler': {
      shadow(ctx, 9.5, 3.5, 0.5);
      drawCapsule(ctx, -6 - stride * 0.4, -7, 4.5, 7, 1.5, '#3b3e4a', INK);
      drawCapsule(ctx, 1.5 + stride * 0.4, -7, 4.5, 7, 1.5, '#2b2d36', INK);
      // Bulky riveted iron armor
      drawPoly(ctx, [[-8.5, -6], [-9.5, -21 + bob], [9.5, -21 + bob], [8.5, -6]], '#4f5566', INK, 1.3);
      ctx.fillStyle = '#8b95ad';
      ctx.fillRect(-7, -18 + bob, 14, 2);
      ctx.fillStyle = '#d99a3e';
      ctx.fillRect(-2, -19 + bob, 4, 3);
      // Iron cage helm
      drawCapsule(ctx, -5, -29 + bob, 10, 9, 2.5, '#687085', INK);
      ctx.fillStyle = '#120f17';
      ctx.fillRect(-3.5, -26 + bob, 7, 4);
      ctx.fillStyle = '#ff6b42';
      ctx.fillRect(-2.2, -25 + bob, 1.8, 1.8);
      ctx.fillRect(0.6, -25 + bob, 1.8, 1.8);
      // Heavy iron tower shield on left, spiked mace on right
      drawCapsule(ctx, -12, -20 + bob, 5, 13, 1.2, '#717a8f', INK, 1.1);
      ctx.save();
      ctx.translate(10, -14 + bob);
      ctx.rotate(swing * 1.1);
      ctx.fillStyle = '#4f3524';
      ctx.fillRect(-1, -10, 2, 12);
      ctx.fillStyle = '#b4bfd6';
      ctx.beginPath();
      ctx.arc(0, -11, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'dread_arbalester': {
      shadow(ctx, 7.8, 3);
      drawCapsule(ctx, -4.5 - stride * 0.4, -6, 3.5, 6, 1, '#262b38', INK);
      drawCapsule(ctx, 1 + stride * 0.4, -6, 3.5, 6, 1, '#1d212b', INK);
      drawPoly(ctx, [[-6.5, -5], [-7, -18 + bob], [7, -18 + bob], [6.5, -5]], '#3e475e', INK);
      drawPoly(ctx, [[-5, -17 + bob], [5, -17 + bob], [3, -6], [-3, -6]], '#7a2c3b', '');
      // Hooded visor helmet
      drawCapsule(ctx, -4.5, -26 + bob, 9, 8.5, 2.5, '#596480', INK);
      ctx.fillStyle = '#ffcf6e';
      ctx.fillRect(0.5, -22.5 + bob, 3, 1.6);
      // Crossbow held horizontally
      ctx.save();
      ctx.translate(6, -13 + bob);
      drawCapsule(ctx, -2, -1.2, 11, 2.4, 0.8, '#6e4226', INK);
      ctx.strokeStyle = '#c4cde0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(6.5, -5.5);
      ctx.quadraticCurveTo(9, 0, 6.5, 5.5);
      ctx.stroke();
      ctx.fillStyle = '#ffe596';
      ctx.fillRect(2, -0.6, 7, 1.2);
      ctx.restore();
      break;
    }

    case 'abyssal_reaper': {
      shadow(ctx, 8.5, 2.8, 0.5);
      const floatY = Math.sin(t * 4.5) * 2.2 - 3;
      // Shredded floating void shroud
      drawPoly(ctx, [[-8, 0 + floatY], [-6, -19 + floatY], [6, -19 + floatY], [8, 0 + floatY], [4, 2 + floatY], [0, -1 + floatY], [-4, 2 + floatY]], '#231636', INK, 1.2);
      drawPoly(ctx, [[-4, -18 + floatY], [4, -18 + floatY], [5, -4 + floatY], [-5, -4 + floatY]], '#482673', '');
      // Grim horned hood
      drawPoly(ctx, [[-5.5, -18 + floatY], [-4, -27 + floatY], [4, -27 + floatY], [5.5, -18 + floatY]], '#311a4f', INK);
      ctx.fillStyle = '#e069ff';
      ctx.fillRect(-2.5, -22 + floatY, 2, 1.8);
      ctx.fillRect(1, -22 + floatY, 2, 1.8);
      // Giant crescent void scythe
      ctx.save();
      ctx.translate(8, -12 + floatY);
      ctx.rotate(swing * 1.15 - 0.25);
      ctx.fillStyle = '#402759';
      ctx.fillRect(-1, -16, 2, 26);
      drawPoly(ctx, [[0, -16], [10, -14], [12, -8], [4, -12]], '#c978ff', INK, 1.0);
      ctx.restore();
      break;
    }

    default: {
      shadow(ctx, 7, 2.8);
      drawCapsule(ctx, -6, -18 + bob, 12, 16, 3, '#574f69', INK);
      break;
    }
  }

  ctx.restore();
}

export function drawNpc16Bit(
  ctx: CanvasRenderingContext2D,
  npc: FloorNpc | { spriteKey: string; x: number; y: number; accent: string },
  worldTime: number,
  isFrozenMemory = false
): void {
  const bob = Math.sin(worldTime * 2.6 + npc.x * 0.1) * 1.1;
  ctx.save();
  ctx.translate(npc.x, npc.y);
  if (isFrozenMemory) ctx.globalAlpha = 0.55;

  shadow(ctx, 7.5, 3, 0.42);

  switch (npc.spriteKey) {
    case 'npc_merchant': {
      drawPoly(ctx, [[-8, 0.5], [-6, -14 + bob], [6, -14 + bob], [8, 0.5]], '#6e1e30', INK);
      drawPoly(ctx, [[-3, -14 + bob], [3, -14 + bob], [4, 0.5], [-4, 0.5]], '#291a24', '');
      ctx.fillStyle = '#f0be59';
      ctx.fillRect(-2, -13 + bob, 4, 2);
      ctx.fillRect(-6, -14 + bob, 12, 2.6);
      drawCapsule(ctx, -4.5, -22 + bob, 9, 8, 3, '#e0a987', INK);
      drawPoly(ctx, [[-6, -20 + bob], [-5, -26 + bob], [6, -26 + bob], [7, -20 + bob]], '#8c2b3d', INK);
      drawPoly(ctx, [[5, -25 + bob], [10, -29 + bob], [9, -24 + bob]], '#f25757', INK, 0.7);
      ctx.fillStyle = '#6b472b';
      ctx.fillRect(-3.5, -16 + bob, 7, 3);
      ctx.fillStyle = '#f5c756';
      ctx.fillRect(1, -20 + bob, 2.5, 2.2);
      break;
    }

    case 'npc_scholar': {
      drawPoly(ctx, [[-7, 0.5], [-5, -14 + bob], [5, -14 + bob], [7, 0.5]], '#2b4775', INK);
      ctx.fillStyle = '#d9b15f';
      ctx.fillRect(-5, -10 + bob, 10, 1.5);
      // Rolled map scroll in hand
      drawCapsule(ctx, 5, -13 + bob, 3.5, 8, 1.2, '#f0e2c2', INK);
      drawCapsule(ctx, -4.5, -22 + bob, 9, 8, 3, '#e3baa0', INK);
      drawPoly(ctx, [[-5.5, -20 + bob], [-4, -26 + bob], [4, -26 + bob], [5.5, -20 + bob]], '#1f365c', INK);
      ctx.fillStyle = '#6bb3ff';
      ctx.fillRect(-5, -21 + bob, 10, 1.5);
      ctx.fillStyle = '#f2e8c9';
      ctx.fillRect(-3, -19.5 + bob, 6, 1.8);
      break;
    }

    case 'npc_hermit': {
      drawPoly(ctx, [[-7, 0.5], [-6, -14 + bob], [6, -14 + bob], [7, 0.5]], '#6e4c2a', INK);
      drawCapsule(ctx, -8, -14 + bob, 4, 5, 1.5, '#737d8c', INK);
      drawCapsule(ctx, 4, -14 + bob, 4, 5, 1.5, '#575f6b', INK);
      drawCapsule(ctx, -4.5, -22 + bob, 9, 8, 3, '#d49c79', INK);
      ctx.fillStyle = '#8c8077';
      ctx.fillRect(-4, -16.5 + bob, 8, 4.5);
      drawPoly(ctx, [[-8, -19 + bob], [-4, -25 + bob], [4, -25 + bob], [8, -19 + bob]], '#758094', INK);
      // Leaning lance
      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(7.5, -25 + bob, 1.8, 26);
      drawPoly(ctx, [[8.4, -29 + bob], [10.5, -24 + bob], [6.3, -24 + bob]], '#cbd5e1', INK, 0.7);
      break;
    }

    case 'npc_jester': {
      drawPoly(ctx, [[-6.5, 0.5], [-5, -13 + bob], [5, -13 + bob], [6.5, 0.5]], '#a62e66', INK);
      drawPoly(ctx, [[0, -13 + bob], [5, -13 + bob], [6.5, 0.5], [0, 0.5]], '#4b55c7', '');
      ctx.fillStyle = '#f2c15a';
      ctx.fillRect(-5.5, -13.5 + bob, 11, 2);
      drawCapsule(ctx, -4.5, -21 + bob, 9, 8, 3, '#f5dbd0', INK);
      drawPoly(ctx, [[-3, -21 + bob], [-9, -25 + bob], [-6, -19 + bob]], '#cf3e82', INK, 0.9);
      drawPoly(ctx, [[3, -21 + bob], [9, -25 + bob], [6, -19 + bob]], '#4b55c7', INK, 0.9);
      ctx.fillStyle = '#ffe98a';
      ctx.fillRect(-10, -25.5 + bob, 2.5, 2.5);
      ctx.fillRect(7.5, -25.5 + bob, 2.5, 2.5);
      break;
    }

    case 'npc_pilgrim': {
      drawPoly(ctx, [[-7, 0.5], [-5, -14 + bob], [5, -14 + bob], [7, 0.5]], '#2e6152', INK);
      ctx.fillStyle = '#ece8dc';
      ctx.fillRect(-2, -13 + bob, 4, 13);
      drawCapsule(ctx, -4.5, -22 + bob, 9, 8, 3, '#edd0be', INK);
      drawPoly(ctx, [[-6, -14 + bob], [-5, -24 + bob], [5, -24 + bob], [6, -14 + bob], [4, -15 + bob], [3, -20 + bob], [-3, -20 + bob], [-4, -15 + bob]], '#265245', INK);
      // Warm glowing lantern in hand
      ctx.fillStyle = '#f2c15a';
      ctx.fillRect(6, -14 + bob, 4, 5);
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(7, -13 + bob, 2, 3);
      break;
    }

    case 'npc_dwarf': {
      drawPoly(ctx, [[-8, 0.5], [-7, -11 + bob], [7, -11 + bob], [8, 0.5]], '#6e4526', INK);
      drawCapsule(ctx, -5, -18 + bob, 10, 8, 3, '#de9b73', INK);
      drawPoly(ctx, [[-6, -12 + bob], [6, -12 + bob], [5, -3 + bob], [0, -1 + bob], [-5, -3 + bob]], '#b55628', INK);
      drawPoly(ctx, [[-6, -17 + bob], [-4, -23 + bob], [4, -23 + bob], [6, -17 + bob]], '#6d7787', INK);
      ctx.fillStyle = '#fff099';
      ctx.fillRect(-2, -21 + bob, 4, 3);
      break;
    }

    case 'npc_ghost':
    default: {
      const floatY = Math.sin(worldTime * 3.1 + npc.x * 0.2) * 2.5 - 3;
      drawPoly(ctx, [[-7, -1 + floatY], [-5, -14 + floatY], [5, -14 + floatY], [7, -1 + floatY], [3, 2 + floatY], [0, -1 + floatY], [-3, 2 + floatY]], '#593d94', INK);
      drawCapsule(ctx, -4.5, -22 + floatY, 9, 8, 3, '#d4cff7', INK);
      drawPoly(ctx, [[-5.5, -19 + floatY], [-4, -26 + floatY], [4, -26 + floatY], [5.5, -19 + floatY]], '#3f2770', INK);
      ctx.fillStyle = '#e0c2ff';
      ctx.fillRect(-2.5, -18.5 + floatY, 1.8, 1.8);
      ctx.fillRect(1, -18.5 + floatY, 1.8, 1.8);
      break;
    }
  }

  ctx.restore();
}

export function drawCompanion16Bit(
  ctx: CanvasRenderingContext2D,
  kind: CompanionKind,
  x: number,
  y: number,
  facing: number,
  moving: boolean,
  worldTime: number,
  attackFlash = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  if (facing < 0) ctx.scale(-1, 1);

  if (kind === 'wisp') {
    const hover = Math.sin(worldTime * 5.2) * 3.2 - 12;
    // Soft arcane glow halo
    const rg = ctx.createRadialGradient(0, hover, 1, 0, hover, 15);
    rg.addColorStop(0, attackFlash > 0 ? 'rgba(255,255,255,0.75)' : 'rgba(105,215,255,0.52)');
    rg.addColorStop(0.55, 'rgba(140,115,255,0.22)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, hover, 15, 0, Math.PI * 2);
    ctx.fill();

    // Floating flame teardrop body
    drawPoly(
      ctx,
      [[0, hover - 9], [4.5, hover - 2], [4, hover + 4], [0, hover + 6], [-4, hover + 4], [-4.5, hover - 2]],
      '#58c8ff',
      INK,
      1
    );
    drawPoly(
      ctx,
      [[0, hover - 5.5], [2.4, hover - 1], [2, hover + 2.5], [-2, hover + 2.5], [-2.4, hover - 1]],
      '#dff9ff',
      ''
    );
    // Cute luminous eyes
    ctx.fillStyle = '#0e1b33';
    ctx.fillRect(-2, hover - 1, 1.4, 2);
    ctx.fillRect(1, hover - 1, 1.4, 2);
    // Orbiting arcane motes
    for (let i = 0; i < 2; i++) {
      const ang = worldTime * 4.2 + i * Math.PI;
      ctx.fillStyle = i === 0 ? '#a8f0ff' : '#d6a3ff';
      ctx.fillRect(Math.cos(ang) * 7.5 - 1, hover + Math.sin(ang) * 3 - 1, 2.2, 2.2);
    }
  } else if (kind === 'squire') {
    const stride = moving ? Math.sin(worldTime * 12) * 1.8 : 0;
    const bob = moving ? Math.abs(Math.sin(worldTime * 12)) * -1.4 : Math.sin(worldTime * 3) * 0.6;
    shadow(ctx, 6.2, 2.4, 0.42);
    // Little armored boots
    drawCapsule(ctx, -3.5 - stride * 0.5, -3.5, 2.6, 4, 1, '#4b556b', INK);
    drawCapsule(ctx, 1 + stride * 0.5, -3.5, 2.6, 4, 1, '#394154', INK);
    // Blue-trimmed tabard & plate
    drawPoly(ctx, [[-4.5, -11 + bob], [4.5, -11 + bob], [5, -3 + bob], [-5, -3 + bob]], '#385c94', INK);
    ctx.fillStyle = '#f0be59';
    ctx.fillRect(-1, -10.5 + bob, 2, 7);
    // Heater shield
    drawPoly(ctx, [[-8, -11 + bob], [-3.5, -11 + bob], [-3.5, -5.5 + bob], [-5.8, -3 + bob], [-8, -5.5 + bob]], '#8b9ab5', INK, 0.9);
    ctx.fillStyle = '#f0be59';
    ctx.fillRect(-6.6, -9 + bob, 1.6, 4);
    // Mini greathelm with tiny red plume
    drawPoly(ctx, [[-1, -19 + bob], [2, -23 + bob], [4, -19 + bob]], '#d9453e', INK, 0.8);
    drawCapsule(ctx, -4, -19 + bob, 8, 8, 2.5, '#b8c4d9', INK);
    ctx.fillStyle = '#eef4ff';
    ctx.fillRect(-2.5, -18 + bob, 3, 2);
    ctx.fillStyle = '#120d1a';
    ctx.fillRect(-2.5, -15 + bob, 5.5, 1.6);
    // Shortblade
    ctx.save();
    ctx.translate(5, -8.5 + bob);
    ctx.rotate(attackFlash > 0 ? 0.9 : -0.45);
    drawPoly(ctx, [[-1, 0], [1, 0], [1.2, -9], [0, -11], [-1.2, -9]], '#cbd5e1', INK, 0.85);
    ctx.fillStyle = '#e0af4c';
    ctx.fillRect(-2.5, -1, 5, 1.5);
    ctx.restore();
  } else {
    // Husky with saddlebags!
    const bounce = moving ? Math.abs(Math.sin(worldTime * 15)) * -1.8 : Math.sin(worldTime * 3.5) * 0.4;
    const legSwing = moving ? Math.sin(worldTime * 15) * 2.1 : 0;
    shadow(ctx, 8, 2.6, 0.4);
    // Fluffy curled wagging tail
    const wag = Math.sin(worldTime * (moving ? 14 : 7)) * 2.2;
    drawPoly(ctx, [[-7, -7 + bounce], [-11, -11 + bounce + wag * 0.4], [-9, -14 + bounce + wag * 0.5], [-5.5, -10 + bounce]], '#eef3f7', INK, 0.9);
    // Legs
    drawCapsule(ctx, -6 - legSwing * 0.5, -4, 2.4, 4.5, 1, '#eef3f7', INK);
    drawCapsule(ctx, -2.5 + legSwing * 0.5, -4, 2.4, 4.5, 1, '#cbd5e1', INK);
    drawCapsule(ctx, 2.5 - legSwing * 0.5, -4, 2.4, 4.5, 1, '#eef3f7', INK);
    drawCapsule(ctx, 5.5 + legSwing * 0.5, -4, 2.4, 4.5, 1, '#cbd5e1', INK);
    // Husky body (blue-grey back, cream belly)
    drawCapsule(ctx, -7.5, -10.5 + bounce, 14, 7.2, 3, '#58697d', INK);
    drawCapsule(ctx, -6, -6.8 + bounce, 11.5, 3.3, 1.5, '#eef3f7', '');
    // Leather saddlebags overflowing with golden glint!
    drawCapsule(ctx, -4.5, -11.5 + bounce, 7.5, 6.2, 1.5, '#8c542b', INK, 0.95);
    ctx.fillStyle = '#c47f47';
    ctx.fillRect(-3.5, -10.5 + bounce, 5.5, 2);
    ctx.fillStyle = '#f2c84b';
    ctx.fillRect(-1.5, -9 + bounce, 1.8, 1.8);
    // Crimson neckerchief scarf
    drawPoly(ctx, [[4, -10.5 + bounce], [8, -9 + bounce], [6, -5 + bounce], [3, -6.5 + bounce]], '#d9453e', INK, 0.8);
    // Husky head + pointed ears + icy blue eye
    drawPoly(ctx, [[3.5, -16 + bounce], [10.5, -15 + bounce], [12.5, -11 + bounce], [10, -9 + bounce], [4, -9.5 + bounce]], '#58697d', INK);
    drawPoly(ctx, [[5, -13 + bounce], [11.5, -12 + bounce], [10, -9.5 + bounce], [5, -9.5 + bounce]], '#f5f8fc', '');
    drawPoly(ctx, [[3.8, -15.8 + bounce], [4.5, -19.5 + bounce], [6.5, -15.8 + bounce]], '#465466', INK, 0.85);
    drawPoly(ctx, [[7, -15.6 + bounce], [8.2, -19.5 + bounce], [9.5, -15.2 + bounce]], '#eef3f7', INK, 0.85);
    ctx.fillStyle = '#6bd9ff';
    ctx.fillRect(8.2, -14 + bounce, 1.7, 1.7);
    ctx.fillStyle = '#120d1a';
    ctx.fillRect(11.4, -12 + bounce, 1.5, 1.4);
  }

  ctx.restore();
}

export function drawCampfire16Bit(
  ctx: CanvasRenderingContext2D,
  cf: Campfire,
  worldTime: number,
  isFrozenMemory = false
): void {
  ctx.save();
  ctx.translate(cf.x, cf.y);
  if (isFrozenMemory) ctx.globalAlpha = 0.6;

  // Warm hearth ambient glow
  if (cf.lit && !isFrozenMemory) {
    const pulse = 36 + Math.sin(worldTime * 7.5 + cf.x) * 4;
    const rg = ctx.createRadialGradient(0, -4, 3, 0, -4, pulse);
    rg.addColorStop(0, cf.isCheckpoint ? 'rgba(255,212,96,0.48)' : 'rgba(255,155,60,0.42)');
    rg.addColorStop(0.5, cf.isCheckpoint ? 'rgba(255,140,42,0.22)' : 'rgba(255,95,28,0.16)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -4, pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active checkpoint ground sigil ring
  if (cf.isCheckpoint) {
    const ringAlpha = isFrozenMemory ? 0.35 : 0.6 + Math.sin(worldTime * 3.8) * 0.2;
    ctx.strokeStyle = `rgba(255,218,108,${ringAlpha.toFixed(2)})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(0, 1, 14.5, 9.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,174,66,${(ringAlpha * 0.55).toFixed(2)})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 18.5, 12.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Bedroll & traveler pack nearby
  drawCapsule(ctx, -16, -2, 8, 5, 1.4, '#344c6e', INK, 0.9);
  ctx.fillStyle = '#c9a66b';
  ctx.fillRect(-15, -1, 3, 3);

  // Stone fire-ring
  const stones: [number, number][] = [
    [-7, 1], [-4, 4], [1, 4.5], [6, 3], [7.5, -1], [5, -4.5], [-1, -5], [-6, -3],
  ];
  for (const [sx, sy] of stones) {
    drawCapsule(ctx, sx - 2.2, sy - 1.5, 4.4, 3.0, 1.0, '#626878', INK, 0.85);
  }
  // Ash pit
  ctx.fillStyle = '#1c1614';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crossed oak logs
  drawPoly(ctx, [[-5.5, 1.5], [4.5, -3.0], [5.5, -1.5], [-4.5, 3.0]], '#633c1e', INK, 0.85);
  drawPoly(ctx, [[-4.5, -2.8], [5.5, 1.6], [4.5, 3.0], [-5.5, -1.4]], '#7d4d27', INK, 0.85);

  // Crackling animated flames + floating embers
  const flick = Math.sin(worldTime * 13 + cf.x) * 1.4;
  drawPoly(ctx, [[-4.2, 0], [-2.5, -7.5 + flick * 0.4], [0, -11.5 - flick], [2.6, -7 + flick * 0.5], [4.2, 0]], '#ff6c1f', INK, 0.8);
  drawPoly(ctx, [[-2.4, 0], [-1.2, -5.5], [0, -8.5 - flick * 0.6], [1.4, -5], [2.4, 0]], '#ffbe3b', '');
  ctx.fillStyle = '#fff9c7';
  ctx.fillRect(-1, -4.5, 2, 3.2);

  if (!isFrozenMemory) {
    for (let i = 0; i < 3; i++) {
      const p = (worldTime * 0.85 + i * 0.33) % 1;
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.fillStyle = i % 2 === 0 ? '#ffbb47' : '#fff5ad';
      ctx.fillRect(Math.sin(worldTime * 5 + i * 2.1) * 4 - 0.8, -8 - p * 16, 1.6, 1.6);
    }
  }
  ctx.restore();
}

export function drawTrap16Bit(
  ctx: CanvasRenderingContext2D,
  trap: FloorTrap,
  worldTime: number
): void {
  // Hidden floor traps look completely like normal stone tiles until triggered!
  if (trap.hidden && trap.state === 'idle' && (trap.revealedTimer ?? 0) <= 0) {
    return;
  }

  ctx.save();
  ctx.translate(trap.x, trap.y);

  if (trap.hidden) {
    // Recently sprung hidden trap erupting through stone cracks
    if (trap.kind === 'spike') {
      ctx.strokeStyle = '#15121d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, -1);
      ctx.lineTo(0, 2);
      ctx.lineTo(6, -2);
      ctx.stroke();
      for (const gx of [-4, 0, 4]) {
        drawPoly(ctx, [[gx - 1.6, 1], [gx, -8.5], [gx + 1.6, 1]], '#d6dfed', INK, 0.85);
      }
    } else if (trap.kind === 'flame') {
      const flick = Math.sin(worldTime * 30) * 1.4;
      drawPoly(ctx, [[-4.8, 2], [-2, -9 + flick], [0, -13 - flick], [2, -9], [4.8, 2]], '#ff6a1f', '', 0);
      drawPoly(ctx, [[-2.2, 2], [0, -8 - flick * 0.4], [2.2, 2]], '#fff3a6', '', 0);
    } else {
      ctx.strokeStyle = '#ff4fd8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
    }
    ctx.restore();
    return;
  }

  if (trap.kind === 'spike') {
    // Full-tile heavy iron floor grate plate
    drawCapsule(ctx, -7.2, -7.2, 14.4, 14.4, 1.0, '#272936', INK, 1.0);
    ctx.fillStyle = '#15161d';
    for (let gx = -4; gx <= 4; gx += 4) {
      for (let gy = -4; gy <= 4; gy += 4) {
        ctx.fillRect(gx - 1, gy - 1, 2, 2);
      }
    }
    if (trap.state === 'telegraph') {
      ctx.strokeStyle = `rgba(255,95,70,${0.7 + Math.sin(worldTime * 22) * 0.3})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-7.5, -7.5, 15, 15);
      ctx.fillStyle = '#ff9c7a';
      for (let gx = -4; gx <= 4; gx += 4) {
        for (let gy = -4; gy <= 4; gy += 4) {
          ctx.fillRect(gx - 0.8, gy - 2, 1.6, 2.2);
        }
      }
    } else if (trap.state === 'active') {
      for (let gx = -4; gx <= 4; gx += 4) {
        for (let gy = -4; gy <= 4; gy += 4) {
          drawPoly(ctx, [[gx - 1.5, gy], [gx, gy - 7.8], [gx + 1.5, gy]], '#d6dfed', INK, 0.8);
        }
      }
    }
  } else if (trap.kind === 'flame') {
    drawCapsule(ctx, -7.2, -7.2, 14.4, 14.4, 1.5, '#332320', INK, 1.0);
    ctx.fillStyle = trap.state === 'telegraph' ? '#ff8b38' : trap.state === 'active' ? '#fff0a8' : '#57362b';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    if (trap.state === 'telegraph') {
      ctx.strokeStyle = `rgba(255,140,48,${0.7 + Math.sin(worldTime * 20) * 0.3})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (trap.state === 'active') {
      const flick = Math.sin(worldTime * 28) * 1.5;
      drawPoly(ctx, [[-4.8, 1], [-2, -9 + flick], [0, -13 - flick], [2, -9], [4.8, 1]], '#ff6a1f', '', 0);
      drawPoly(ctx, [[-2.4, 1], [0, -8 - flick * 0.5], [2.4, 1]], '#fff3a6', '', 0);
    }
  } else {
    // Visible Void Snare rune gate tile
    drawCapsule(ctx, -7.2, -7.2, 14.4, 14.4, 1.2, '#1f192e', INK, 0.9);
    const pulse = 0.55 + Math.sin(worldTime * 4 + trap.phaseOffset) * 0.25;
    ctx.strokeStyle = trap.state === 'active' ? '#ff4fd8' : trap.state === 'telegraph' ? '#ffb8f4' : `rgba(176,105,255,${pulse})`;
    ctx.lineWidth = trap.state === 'active' ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(-3.6, -3.6, 7.2, 7.2);
  }

  ctx.restore();
}

export function drawPuzzlePlate16Bit(
  ctx: CanvasRenderingContext2D,
  plate: PuzzlePlate,
  puzzle: FloorPuzzle,
  worldTime: number
): void {
  ctx.save();
  ctx.translate(plate.x, plate.y);
  const lit = plate.activated || puzzle.solved;
  const reset = puzzle.resetFlash > 0;
  const col = reset ? '#ff5964' : lit ? '#6bf29c' : puzzle.step === plate.index ? '#f2c86b' : '#736c8a';

  if (lit) {
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
    g.addColorStop(0, 'rgba(107,242,156,0.36)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCapsule(ctx, -6.5, -6.5, 13, 13, 1.5, lit ? '#1c3b2c' : '#231f2e', INK, 1.1);
  ctx.strokeStyle = col;
  ctx.lineWidth = lit || puzzle.step === plate.index ? 1.4 : 0.9;
  ctx.strokeRect(-5, -5, 10, 10);

  // Roman numeral pips (I, II, III)
  ctx.fillStyle = col;
  const pips = plate.index;
  const startX = -((pips - 1) * 2.5) / 2;
  for (let i = 0; i < pips; i++) {
    ctx.fillRect(startX + i * 2.5 - 0.6, -2.5, 1.2, 5);
  }
  if (!lit && puzzle.step === plate.index) {
    ctx.globalAlpha = 0.45 + Math.sin(worldTime * 6) * 0.25;
    ctx.strokeStyle = '#ffe588';
    ctx.beginPath();
    ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

