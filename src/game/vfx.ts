// Context-accurate bespoke attack VFX & lingering ground decals (upgraded in Patch 0.04f).
// Crisp tapered crescent blade smears, shockwaves, elemental halos, casting bursts, and layered projectiles.

export type VfxKind =
  | 'sword_slash'
  | 'dagger_cross'
  | 'whirlwind'
  | 'shield_bash'
  | 'war_cry'
  | 'earthsplitter'
  | 'fire_blast'
  | 'frost_nova'
  | 'blink_tether'
  | 'meteor_drop'
  | 'smoke_cloud'
  | 'execute_x'
  | 'mimic_bite'
  | 'afterimage'
  | 'enemy_slash'
  | 'acid_splash'
  | 'spear_thrust'
  | 'mace_slam'
  | 'impact_star'
  | 'muzzle_flash'
  | 'fist_punch'
  | 'trap_burst'
  | 'demiurge_aura'
  | 'water_wave'
  | 'lightning_arc'
  | 'blood_splatter';

export interface AttackVfx {
  kind: VfxKind;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  angle: number;
  radius: number;
  color: string;
  secondary?: string;
  life: number;
  maxLife: number;
  spriteKey?: string;
  facing?: number;
  style?: 'demiurge' | 'water' | 'lightning' | 'blood';
}

export interface GroundDecal {
  kind: 'scorch' | 'crack' | 'frost' | 'splatter' | 'rune';
  x: number;
  y: number;
  radius: number;
  angle: number;
  color: string;
  life: number;
  maxLife: number;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Draws a tapered crescent weapon smear polygon for punchy, action-RPG slashes. */
function drawTaperedArc(
  x: CanvasRenderingContext2D,
  radius: number,
  startA: number,
  endA: number,
  thickness: number,
  fill: string,
  steps = 12
): void {
  x.beginPath();
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const a = startA + (endA - startA) * f;
    // Taper to razor points at start & end, swell widest near the leading edge (f ~ 0.72)
    const env = Math.sin(Math.pow(f, 0.72) * Math.PI);
    const ro = radius + thickness * 0.58 * env;
    const px = Math.cos(a) * ro;
    const py = Math.sin(a) * ro;
    if (i === 0) x.moveTo(px, py);
    else x.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i--) {
    const f = i / steps;
    const a = startA + (endA - startA) * f;
    const env = Math.sin(Math.pow(f, 0.72) * Math.PI);
    const ri = radius - thickness * 0.65 * env;
    x.lineTo(Math.cos(a) * ri, Math.sin(a) * ri);
  }
  x.closePath();
  x.fillStyle = fill;
  x.fill();
}

export function drawDecal(x: CanvasRenderingContext2D, d: GroundDecal): void {
  const alpha = clamp(d.life / d.maxLife, 0, 1);
  x.save();
  x.translate(d.x, d.y);
  x.rotate(d.angle);

  if (d.kind === 'scorch') {
    const isPurpleScorch = d.color === '#c85cff' || d.color === '#b44cff';
    x.globalAlpha = alpha * 0.58;
    x.fillStyle = isPurpleScorch ? '#08030d' : '#0a0706';
    x.beginPath();
    x.arc(0, 0, d.radius * 0.82, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = isPurpleScorch ? '#4b167d' : '#3b1c0e';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      x.fillRect(Math.cos(a) * d.radius * 0.45, Math.sin(a) * d.radius * 0.45, 3, 2);
    }
    x.globalAlpha = alpha * (isPurpleScorch ? 0.55 : 0.34);
    x.fillStyle = isPurpleScorch ? '#c85cff' : '#ff7e3a';
    x.beginPath();
    x.arc(0, 0, d.radius * 0.28, 0, Math.PI * 2);
    x.fill();
    if (isPurpleScorch) {
      x.strokeStyle = '#c85cff';
      x.lineWidth = 1.1;
      x.beginPath();
      x.arc(0, 0, d.radius * 0.82, 0, Math.PI * 2);
      x.stroke();
    }
  } else if (d.kind === 'crack') {
    x.globalAlpha = alpha * 0.75;
    x.strokeStyle = '#070509';
    x.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(Math.cos(a) * d.radius * 0.42, Math.sin(a) * d.radius * 0.42);
      x.lineTo(Math.cos(a + 0.24) * d.radius * 0.88, Math.sin(a + 0.24) * d.radius * 0.88);
      x.stroke();
    }
    x.strokeStyle = d.color || '#d97a32';
    x.lineWidth = 1.1;
    x.globalAlpha = alpha * 0.4;
    x.beginPath();
    x.arc(0, 0, d.radius * 0.24, 0, Math.PI * 2);
    x.stroke();
  } else if (d.kind === 'frost') {
    x.globalAlpha = alpha * 0.56;
    x.strokeStyle = d.color || '#8ce0ff';
    x.lineWidth = 1.25;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(Math.cos(a) * d.radius * 0.85, Math.sin(a) * d.radius * 0.85);
      x.stroke();
      const bx = Math.cos(a) * d.radius * 0.55;
      const by = Math.sin(a) * d.radius * 0.55;
      x.beginPath();
      x.moveTo(bx, by);
      x.lineTo(bx + Math.cos(a + 0.6) * d.radius * 0.22, by + Math.sin(a + 0.6) * d.radius * 0.22);
      x.moveTo(bx, by);
      x.lineTo(bx + Math.cos(a - 0.6) * d.radius * 0.22, by + Math.sin(a - 0.6) * d.radius * 0.22);
      x.stroke();
    }
  } else if (d.kind === 'splatter') {
    x.globalAlpha = alpha * 0.58;
    x.fillStyle = d.color;
    x.fillRect(-3.5, -2.5, 7, 5);
    x.fillRect(3, 1, 3.5, 2.5);
    x.fillRect(-5.5, 2, 2.5, 2);
    x.fillRect(1, -5.5, 2.5, 3);
    x.fillRect(-2, 4, 2, 2);
  } else if (d.kind === 'rune') {
    x.globalAlpha = alpha * 0.55;
    x.strokeStyle = d.color;
    x.lineWidth = 1.1;
    x.beginPath();
    x.arc(0, 0, d.radius * 0.72, 0, Math.PI * 2);
    x.stroke();
    x.strokeRect(-d.radius * 0.44, -d.radius * 0.44, d.radius * 0.88, d.radius * 0.88);
  }

  x.restore();
}

export function drawAttackVfx(
  x: CanvasRenderingContext2D,
  v: AttackVfx,
  getSpriteFn: (k: string) => HTMLCanvasElement | undefined
): void {
  const t = 1 - clamp(v.life / v.maxLife, 0, 1); // 0 -> 1 over duration
  const ease = 1 - Math.pow(1 - t, 3); // snappy start, graceful trail-off
  const alpha = clamp(1 - t * t, 0, 1);

  const isDem = v.style === 'demiurge';

  x.save();
  if (isDem) {
    x.shadowColor = '#c05cff';
    x.shadowBlur = v.kind === 'afterimage' ? 8 : 11;
  } else if (v.style === 'water') {
    x.shadowColor = '#4de0ff';
    x.shadowBlur = 6;
  } else if (v.style === 'lightning') {
    x.shadowColor = '#fff27a';
    x.shadowBlur = 8;
  }

  switch (v.kind) {
    case 'sword_slash':
    case 'enemy_slash': {
      const isPlayer = v.kind === 'sword_slash';
      x.translate(v.x, v.y);
      x.rotate(v.angle);
      const sweep = isPlayer ? 2.15 : 1.55;
      const startA = -sweep * 0.62 + ease * 0.55;
      const endA = startA + sweep * (1.02 - ease * 0.34);
      const thick = (1 - t * 0.62) * (isPlayer ? 12.5 : 8.5);
      const rad = v.radius * (0.94 + ease * 0.14);

      // Soft wide energy glow smear
      x.globalAlpha = alpha * (isDem ? 0.55 : 0.4);
      drawTaperedArc(x, rad, startA - 0.12, endA + 0.04, thick * 1.48, isDem ? '#7e22ce' : v.color, 14);

      // Secondary trailing metallic smear ribbon
      x.globalAlpha = alpha * 0.65;
      drawTaperedArc(x, rad * 0.8, startA - 0.08, endA - 0.24, thick * 0.52, v.secondary ?? '#ffd9a8', 10);

      // Main vivid crescent blade arc
      x.globalAlpha = alpha * 0.96;
      drawTaperedArc(x, rad, startA, endA, thick, isDem ? '#09040f' : v.color, 14);

      // Razor-bright incandescent leading edge (purple outline in demiurge style!)
      x.globalAlpha = alpha;
      drawTaperedArc(
        x,
        rad + thick * 0.24,
        startA + 0.25,
        endA + 0.05,
        Math.max(1.8, thick * (isDem ? 0.42 : 0.36)),
        isDem ? '#df94ff' : v.style === 'water' ? '#e8fcff' : '#ffffff',
        12
      );

      // Flung steel/elemental spark flecks racing off the blade tip
      const sparkCount = isPlayer ? 5 : 3;
      for (let i = 0; i < sparkCount; i++) {
        const sa = endA - i * 0.28 + t * 0.18;
        const sr = rad + 3 + t * (10 + i * 3);
        const sx = Math.cos(sa) * sr;
        const sy = Math.sin(sa) * sr;
        x.fillStyle = isDem ? (i % 2 === 0 ? '#df94ff' : '#12071d') : (i % 2 === 0 ? '#fffce0' : v.color);
        x.globalAlpha = alpha * (1 - i * 0.14);
        x.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
      break;
    }

    case 'spear_thrust': {
      x.translate(v.x, v.y);
      x.rotate(v.angle);
      const reach = v.radius * (0.45 + ease * 0.72);
      const width = (1 - t) * 7 + 1.5;

      // Trailing wind shock rings along shaft
      for (let i = 0; i < 2; i++) {
        const rx = reach * (0.38 + i * 0.28) - t * 6;
        const ry = (5 + i * 3 + t * 6) * (1 - t * 0.2);
        x.globalAlpha = alpha * (0.65 - i * 0.15);
        x.strokeStyle = isDem ? (i === 0 ? '#df94ff' : '#9e3eff') : (i === 0 ? '#ffffff' : v.color);
        x.lineWidth = Math.max(0.9, (1 - t) * 2);
        x.beginPath();
        x.ellipse(rx, 0, ry * 0.28, ry, 0, 0, Math.PI * 2);
        x.stroke();
      }

      // Piercing tapered lance beam
      x.globalAlpha = alpha * (isDem ? 0.92 : 0.55);
      x.fillStyle = isDem ? '#09040f' : v.color;
      x.beginPath();
      x.moveTo(-6, -width * 1.1);
      x.lineTo(reach + 10, 0);
      x.lineTo(-6, width * 1.1);
      x.closePath();
      x.fill();
      if (isDem) {
        x.strokeStyle = '#c85cff';
        x.lineWidth = 1.6;
        x.stroke();
      }

      // Piercing tip core
      x.globalAlpha = alpha;
      x.fillStyle = isDem ? '#df94ff' : '#ffffff';
      x.beginPath();
      x.moveTo(reach * 0.15, -width * 0.42);
      x.lineTo(reach + 13, 0);
      x.lineTo(reach * 0.15, width * 0.42);
      x.closePath();
      x.fill();

      // Forward speed lines
      x.fillStyle = isDem ? '#c85cff' : v.color;
      for (let i = -1; i <= 1; i += 2) {
        x.fillRect(reach * 0.25 + t * 8, i * (6 + t * 4), 11 * (1 - t), 1.4);
      }
      break;
    }

    case 'mace_slam': {
      x.translate(v.x, v.y);
      const r = v.radius * (0.28 + ease * 0.88);
      if (isDem) {
        x.globalAlpha = alpha * 0.45;
        x.fillStyle = '#09040f';
        x.beginPath();
        x.ellipse(0, 0, r, r * 0.65, 0, 0, Math.PI * 2);
        x.fill();
      }
      // Expanding ground shockwave ring
      x.globalAlpha = alpha * 0.85;
      x.strokeStyle = isDem ? '#c85cff' : v.color;
      x.lineWidth = Math.max(1.2, (1 - t) * 6.5);
      x.beginPath();
      x.ellipse(0, 0, r, r * 0.65, 0, 0, Math.PI * 2);
      x.stroke();

      // Crisp inner impact flash ring
      if (t < 0.55) {
        x.globalAlpha = (1 - t / 0.55) * 0.9;
        x.fillStyle = isDem ? '#12071d' : '#fff8d4';
        x.beginPath();
        x.ellipse(0, 0, r * 0.55, r * 0.36, 0, 0, Math.PI * 2);
        x.fill();
        if (isDem) {
          x.strokeStyle = '#df94ff';
          x.lineWidth = 1.6;
          x.stroke();
        }
      }

      // Flying dust & stone debris bursts
      x.globalAlpha = alpha * 0.9;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const d = ease * v.radius * 0.95;
        const lift = Math.sin(t * Math.PI) * 10;
        x.fillStyle = isDem ? (i % 2 === 0 ? '#df94ff' : '#12071d') : (i % 2 === 0 ? '#ffd88f' : '#9c92a8');
        x.fillRect(Math.cos(a) * d - 2, Math.sin(a) * d * 0.65 - lift - 2, 3.5, 3.5);
      }
      break;
    }

    case 'impact_star': {
      x.translate(v.x, v.y);
      x.rotate(v.angle + t * 0.25);
      const r = v.radius * (0.65 + ease * 0.65);
      const inner = Math.max(1.2, r * 0.22 * (1 - t * 0.6));
      x.globalAlpha = alpha;
      x.fillStyle = isDem ? '#09040f' : v.color;
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rad = i % 2 === 0 ? r : inner;
        if (i === 0) x.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else x.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      x.closePath();
      x.fill();
      if (isDem) {
        x.strokeStyle = '#c85cff';
        x.lineWidth = 1.5;
        x.stroke();
      }
      // Center core
      x.fillStyle = isDem ? '#df94ff' : '#ffffff';
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rad = i % 2 === 0 ? r * 0.52 : inner * 0.52;
        if (i === 0) x.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else x.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      x.closePath();
      x.fill();
      break;
    }

    case 'muzzle_flash': {
      x.translate(v.x, v.y);
      x.rotate(v.angle);
      const r = v.radius * (0.35 + ease * 0.9);
      x.globalAlpha = alpha * 0.78;
      x.strokeStyle = isDem ? '#c85cff' : v.color;
      x.lineWidth = Math.max(1, (1 - t) * 3.5);
      x.beginPath();
      x.ellipse(5, 0, r * 0.35, r, 0, 0, Math.PI * 2);
      x.stroke();
      // Directional arcane burst cone
      x.fillStyle = isDem ? '#09040f' : '#ffffff';
      x.globalAlpha = alpha * 0.88;
      x.beginPath();
      x.moveTo(3, -3.5 * (1 - t * 0.6));
      x.lineTo(10 + r * 0.85, 0);
      x.lineTo(3, 3.5 * (1 - t * 0.6));
      x.closePath();
      x.fill();
      if (isDem) {
        x.strokeStyle = '#df94ff';
        x.lineWidth = 1.2;
        x.stroke();
      }
      break;
    }

    case 'dagger_cross': {
      x.translate(v.x, v.y);
      x.rotate(v.angle);
      x.globalAlpha = alpha;
      const len = v.radius * (0.8 + ease * 0.6);
      const thick = (1 - t * 0.6) * 5.2;
      for (const s of [-1, 1]) {
        x.save();
        x.rotate(s * 0.78);
        // Outer tapered blade diamond
        x.fillStyle = isDem ? '#09040f' : v.color;
        x.beginPath();
        x.moveTo(-len * 0.85, 0);
        x.lineTo(0, -thick);
        x.lineTo(len * 1.1, 0);
        x.lineTo(0, thick);
        x.closePath();
        x.fill();
        if (isDem) {
          x.strokeStyle = '#c85cff';
          x.lineWidth = 1.5;
          x.stroke();
        }
        // Razor inner flash
        x.fillStyle = isDem ? '#df94ff' : '#ffffff';
        x.beginPath();
        x.moveTo(-len * 0.65, 0);
        x.lineTo(0, -thick * 0.34);
        x.lineTo(len * 0.95, 0);
        x.lineTo(0, thick * 0.34);
        x.closePath();
        x.fill();
        x.restore();
      }
      // Corner spark specks
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI * 0.5 + 0.78;
        const d = len * 0.7 + t * 8;
        x.fillStyle = isDem ? '#df94ff' : '#ffffff';
        x.fillRect(Math.cos(a) * d - 1, Math.sin(a) * d - 1, 2.2, 2.2);
      }
      break;
    }

    case 'whirlwind': {
      x.translate(v.x, v.y);
      const spin = t * Math.PI * 4.4;
      x.globalAlpha = alpha * (isDem ? 0.65 : 0.35);
      x.strokeStyle = isDem ? '#c85cff' : v.color;
      x.lineWidth = isDem ? 2.2 : 1.6;
      x.beginPath();
      x.arc(0, 0, v.radius * (0.82 + ease * 0.2), 0, Math.PI * 2);
      x.stroke();
      for (let i = 0; i < 3; i++) {
        const baseA = spin + (i * Math.PI * 2) / 3;
        const r = v.radius * (0.6 + ease * 0.42);
        const thick = (1 - t * 0.5) * 9.5;
        x.globalAlpha = alpha * 0.92;
        drawTaperedArc(
          x,
          r,
          baseA,
          baseA + 1.65,
          thick,
          isDem ? (i === 0 ? '#180929' : '#09040f') : (i === 0 ? '#ffd8a8' : v.color),
          12
        );
        x.globalAlpha = alpha;
        drawTaperedArc(
          x,
          r + thick * 0.22,
          baseA + 0.2,
          baseA + 1.55,
          thick * (isDem ? 0.42 : 0.34),
          isDem ? '#df94ff' : '#ffffff',
          10
        );
      }
      // Orbiting sparks
      for (let i = 0; i < 6; i++) {
        const a = spin * 1.15 + (i / 6) * Math.PI * 2;
        const d = v.radius * (0.72 + t * 0.38);
        x.fillStyle = isDem ? (i % 2 === 0 ? '#df94ff' : '#12071d') : '#fff5cc';
        x.globalAlpha = alpha * 0.9;
        x.fillRect(Math.cos(a) * d - 1.5, Math.sin(a) * d - 1.5, 3, 3);
      }
      break;
    }

    case 'shield_bash': {
      x.translate(v.x, v.y);
      x.rotate(v.angle);
      const dist = ease * 22;
      const w = 15 + ease * 16;
      // Expanding rear shock ring
      x.globalAlpha = alpha * 0.7;
      x.strokeStyle = isDem ? '#c85cff' : v.color;
      x.lineWidth = (1 - t) * 3 + 1;
      x.beginPath();
      x.ellipse(dist * 0.65, 0, 5 + t * 4, w * 0.78, 0, 0, Math.PI * 2);
      x.stroke();

      // Solid chevron blast wave
      x.globalAlpha = alpha * (isDem ? 0.85 : 0.55);
      x.fillStyle = isDem ? '#09040f' : v.color;
      x.beginPath();
      x.moveTo(dist - 8, -w);
      x.lineTo(dist + 12, 0);
      x.lineTo(dist - 8, w);
      x.lineTo(dist - 2, 0);
      x.closePath();
      x.fill();

      // Razor bright chevron leading edge
      x.globalAlpha = alpha;
      x.strokeStyle = isDem ? '#df94ff' : '#fff8cf';
      x.lineWidth = (1 - t) * 4 + 1.2;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(dist - 6, -w * 0.88);
      x.lineTo(dist + 12, 0);
      x.lineTo(dist - 6, w * 0.88);
      x.stroke();
      // Sparks flung forward
      for (let i = -2; i <= 2; i++) {
        x.fillStyle = isDem ? (i % 2 === 0 ? '#df94ff' : '#12071d') : (i % 2 === 0 ? '#ffffff' : v.color);
        x.fillRect(dist + 10 + t * 8, i * (5 + t * 3.5), 2.6, 2.6);
      }
      break;
    }

    case 'war_cry': {
      x.translate(v.x, v.y);
      x.globalAlpha = alpha;
      const r = 10 + ease * v.radius;
      // Outer jagged shockwave ring
      x.beginPath();
      for (let i = 0; i <= 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const jag = i % 2 === 0 ? 1.14 : 0.9;
        const px = Math.cos(a) * r * jag;
        const py = Math.sin(a) * r * jag;
        if (i === 0) x.moveTo(px, py);
        else x.lineTo(px, py);
      }
      x.closePath();
      if (isDem) {
        x.globalAlpha = alpha * 0.36;
        x.fillStyle = '#09040f';
        x.fill();
        x.globalAlpha = alpha;
      }
      x.strokeStyle = isDem ? '#c85cff' : v.color;
      x.lineWidth = 3.5 * (1 - t) + 1;
      x.stroke();
      // Soft inner halo ring
      x.globalAlpha = alpha * 0.55;
      x.strokeStyle = isDem ? '#df94ff' : '#fff3cf';
      x.lineWidth = 1.6;
      x.beginPath();
      x.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      x.stroke();
      // Rising pillar lines
      x.globalAlpha = alpha;
      x.fillStyle = isDem ? '#c85cff' : '#ffd18a';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        const bx = Math.cos(a) * (10 + t * 18);
        const by = Math.sin(a) * 6 - t * 30;
        x.fillRect(bx, by, 2.2, 8 * (1 - t));
      }
      break;
    }

    case 'earthsplitter': {
      x.translate(v.x, v.y);
      if (isDem) {
        x.globalAlpha = alpha * 0.42;
        x.fillStyle = '#09040f';
        x.beginPath();
        x.ellipse(0, 0, v.radius * ease, v.radius * ease * 0.68, 0, 0, Math.PI * 2);
        x.fill();
      }
      x.globalAlpha = alpha;
      // Expanding seismic dust ring
      x.strokeStyle = isDem ? '#c85cff' : '#c49d78';
      x.lineWidth = Math.max(1, (1 - t) * 4);
      x.globalAlpha = alpha * (isDem ? 0.8 : 0.48);
      x.beginPath();
      x.ellipse(0, 0, v.radius * ease, v.radius * ease * 0.68, 0, 0, Math.PI * 2);
      x.stroke();
      x.globalAlpha = alpha;
      // Shattered jagged fissures radiating out
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + (i % 2) * 0.2;
        const reach = v.radius * Math.min(1, t * 1.5);
        x.strokeStyle = isDem ? '#09040f' : '#ff6a26';
        x.lineWidth = (1 - t) * 5.2 + 1.2;
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(Math.cos(a + 0.1) * reach * 0.45, Math.sin(a + 0.1) * reach * 0.45);
        x.lineTo(Math.cos(a - 0.12) * reach, Math.sin(a - 0.12) * reach);
        x.stroke();
        x.strokeStyle = isDem ? '#df94ff' : '#fff0a8';
        x.lineWidth = (1 - t) * (isDem ? 2.2 : 1.8);
        x.stroke();
      }
      // Flying shards
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const d = ease * v.radius * 0.88;
        const lift = Math.sin(t * Math.PI) * 16;
        x.fillStyle = isDem ? (i % 2 === 0 ? '#12071d' : '#c85cff') : '#8b8399';
        x.fillRect(Math.cos(a) * d - 2, Math.sin(a) * d - lift - 2, 4, 4);
      }
      break;
    }

    case 'fire_blast': {
      x.translate(v.x, v.y);
      const r = v.radius * (0.28 + ease * 0.9);
      // Expanding shockwave ring
      x.globalAlpha = alpha * 0.85;
      x.strokeStyle = isDem ? '#c85cff' : '#ffbd5c';
      x.lineWidth = Math.max(1, (1 - t) * 4.5);
      x.beginPath();
      x.arc(0, 0, r * 1.05, 0, Math.PI * 2);
      x.stroke();
      // Outer cloud puffs
      x.globalAlpha = alpha;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + t * 0.9;
        const px = Math.cos(a) * r * 0.56;
        const py = Math.sin(a) * r * 0.56 - t * 8;
        x.fillStyle = isDem
          ? (i % 2 === 0 ? '#09040f' : '#18082b')
          : (i % 3 === 0 ? '#ffb347' : i % 2 === 0 ? '#ff6a26' : '#c92e1a');
        x.beginPath();
        x.arc(px, py, (1 - t * 0.62) * 11, 0, Math.PI * 2);
        x.fill();
        if (isDem) {
          x.strokeStyle = i % 2 === 0 ? '#c85cff' : '#df94ff';
          x.lineWidth = 1.3;
          x.stroke();
        }
      }
      // Core flash
      if (t < 0.58) {
        x.fillStyle = isDem ? '#09040f' : '#fff3b8';
        x.beginPath();
        x.arc(0, 0, (1 - t / 0.58) * v.radius * 0.54, 0, Math.PI * 2);
        x.fill();
        if (isDem) {
          x.strokeStyle = '#df94ff';
          x.lineWidth = 2;
          x.stroke();
        }
      }
      break;
    }

    case 'frost_nova': {
      x.translate(v.x, v.y);
      const r = v.radius * (0.2 + Math.pow(t, 0.52) * 0.88);
      x.globalAlpha = alpha * 0.75;
      x.strokeStyle = isDem ? '#c85cff' : '#a8f0ff';
      x.lineWidth = Math.max(1, (1 - t) * 3.5);
      x.beginPath();
      x.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      x.stroke();
      x.globalAlpha = alpha;
      // 8 faceted spikes radiating outward
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        x.save();
        x.rotate(a);
        x.fillStyle = isDem ? '#09040f' : '#4cb8f0';
        x.beginPath();
        x.moveTo(r * 0.28, -4.5);
        x.lineTo(r + 10, 0);
        x.lineTo(r * 0.28, 4.5);
        x.closePath();
        x.fill();
        if (isDem) {
          x.strokeStyle = '#c85cff';
          x.lineWidth = 1.3;
          x.stroke();
        }
        x.fillStyle = isDem ? '#df94ff' : '#e8fbff';
        x.beginPath();
        x.moveTo(r * 0.45, -1.5);
        x.lineTo(r + 9, 0);
        x.lineTo(r * 0.45, 1.5);
        x.closePath();
        x.fill();
        x.restore();
      }
      // Inner hexagonal rune
      x.strokeStyle = isDem ? '#df94ff' : '#d6f7ff';
      x.lineWidth = 1.6;
      x.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * Math.PI * 2 + t * 0.65;
        const px = Math.cos(a) * r * 0.56;
        const py = Math.sin(a) * r * 0.56;
        if (i === 0) x.moveTo(px, py);
        else x.lineTo(px, py);
      }
      x.stroke();
      // Glittering motes
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.39;
        const d = r * 0.78 + t * 8;
        x.fillStyle = isDem ? '#c85cff' : '#ffffff';
        x.fillRect(Math.cos(a) * d - 1.2, Math.sin(a) * d - 1.2, 2.4, 2.4);
      }
      break;
    }

    case 'blink_tether': {
      const x2 = v.x2 ?? v.x;
      const y2 = v.y2 ?? v.y;
      // Origin & destination arcane burst rings
      x.globalAlpha = alpha * 0.75;
      x.strokeStyle = isDem ? '#c85cff' : v.color;
      x.lineWidth = 2 * (1 - t) + 0.8;
      x.beginPath();
      x.arc(v.x, v.y, 6 + ease * 14, 0, Math.PI * 2);
      x.stroke();
      x.beginPath();
      x.arc(x2, y2, 4 + ease * 16, 0, Math.PI * 2);
      x.stroke();
      // Double-strand crackling lightning streak
      for (let s = 0; s < 2; s++) {
        x.globalAlpha = s === 0 ? alpha : alpha * 0.85;
        x.strokeStyle = isDem ? (s === 0 ? '#09040f' : '#df94ff') : (s === 0 ? v.color : '#f7ecff');
        x.lineWidth = s === 0 ? 4.8 * (1 - t) + 1 : 1.7;
        x.beginPath();
        x.moveTo(v.x, v.y);
        const segs = 7;
        for (let i = 1; i < segs; i++) {
          const f = i / segs;
          const amp = s === 0 ? 7 : 4;
          const jx = Math.sin(i * 17 + t * 32 + s * 4) * amp;
          const jy = Math.cos(i * 23 + t * 32 + s * 4) * amp;
          x.lineTo(v.x + (x2 - v.x) * f + jx, v.y + (y2 - v.y) * f + jy);
        }
        x.lineTo(x2, y2);
        x.stroke();
      }
      break;
    }

    case 'meteor_drop': {
      if (t < 0.62) {
        const p = t / 0.62;
        const mx = v.x - (1 - p) * 95;
        const my = v.y - (1 - p) * 140;
        x.fillStyle = isDem
          ? `rgba(18,7,29,${0.25 + p * 0.35})`
          : `rgba(255,95,45,${0.14 + p * 0.28})`;
        x.beginPath();
        x.arc(v.x, v.y, v.radius * (0.35 + p * 0.65), 0, Math.PI * 2);
        x.fill();
        x.strokeStyle = isDem ? '#c85cff' : '#ffb861';
        x.lineWidth = 1.7;
        x.stroke();
        const grad = x.createLinearGradient(mx, my, mx - 38, my - 56);
        grad.addColorStop(0, isDem ? '#df94ff' : '#fff7bd');
        grad.addColorStop(0.45, isDem ? '#7b2cbf' : '#ff7e3a');
        grad.addColorStop(1, isDem ? 'rgba(90,20,140,0)' : 'rgba(255,60,20,0)');
        x.strokeStyle = grad;
        x.lineWidth = 14;
        x.lineCap = 'round';
        x.beginPath();
        x.moveTo(mx, my);
        x.lineTo(mx - 38, my - 56);
        x.stroke();
        x.fillStyle = isDem ? '#09040f' : '#ff6a26';
        x.beginPath();
        x.arc(mx, my, 9.5, 0, Math.PI * 2);
        x.fill();
        if (isDem) {
          x.strokeStyle = '#c85cff';
          x.lineWidth = 2;
          x.stroke();
        }
        x.fillStyle = isDem ? '#df94ff' : '#fff9d1';
        x.beginPath();
        x.arc(mx + 2, my + 2, 4.5, 0, Math.PI * 2);
        x.fill();
      } else {
        const et = (t - 0.62) / 0.38;
        x.globalAlpha = 1 - et;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const dist = et * v.radius;
          x.fillStyle = isDem ? '#09040f' : (i % 2 === 0 ? '#ff7e3a' : '#ffcf5c');
          x.beginPath();
          x.arc(v.x + Math.cos(a) * dist * 0.72, v.y + Math.sin(a) * dist * 0.72, (1 - et) * 13, 0, Math.PI * 2);
          x.fill();
          if (isDem) {
            x.strokeStyle = i % 2 === 0 ? '#c85cff' : '#df94ff';
            x.lineWidth = 1.4;
            x.stroke();
          }
        }
        x.strokeStyle = isDem ? '#df94ff' : '#fff2a6';
        x.lineWidth = (1 - et) * 6;
        x.beginPath();
        x.arc(v.x, v.y, v.radius * et, 0, Math.PI * 2);
        x.stroke();
      }
      break;
    }

    case 'smoke_cloud': {
      x.translate(v.x, v.y);
      x.globalAlpha = alpha * 0.85;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + t * 0.5;
        const dist = ease * v.radius * 0.62;
        const px = Math.cos(a) * dist;
        const py = Math.sin(a) * dist - t * 11;
        x.fillStyle = isDem
          ? (i % 2 === 0 ? '#09040f' : '#18082b')
          : (i % 3 === 0 ? '#363a47' : i % 2 === 0 ? '#52576b' : '#858ca3');
        x.beginPath();
        x.arc(px, py, 10 * (1 - t * 0.35), 0, Math.PI * 2);
        x.fill();
        if (isDem) {
          x.strokeStyle = '#c85cff';
          x.lineWidth = 1.1;
          x.stroke();
        }
      }
      break;
    }

    case 'execute_x': {
      x.translate(v.x, v.y);
      const len = v.radius * (0.9 + ease * 0.5);
      // Expanding shock ring
      x.globalAlpha = alpha * 0.72;
      x.strokeStyle = isDem ? '#c85cff' : '#ff6b81';
      x.lineWidth = Math.max(1, (1 - t) * 3.5);
      x.beginPath();
      x.arc(0, 0, len * 0.82, 0, Math.PI * 2);
      x.stroke();

      // Double-beveled guillotine cross
      x.globalAlpha = alpha;
      const thick = (1 - t * 0.55) * 7.5;
      for (const s of [-1, 1]) {
        x.save();
        x.rotate(s * 0.72);
        x.fillStyle = isDem ? '#09040f' : '#d92647';
        x.beginPath();
        x.moveTo(-len * 1.15, 0);
        x.lineTo(0, -thick);
        x.lineTo(len * 1.15, 0);
        x.lineTo(0, thick);
        x.closePath();
        x.fill();
        if (isDem) {
          x.strokeStyle = '#c85cff';
          x.lineWidth = 1.6;
          x.stroke();
        }
        x.fillStyle = isDem ? '#df94ff' : '#fff0f3';
        x.beginPath();
        x.moveTo(-len * 0.95, 0);
        x.lineTo(0, -thick * 0.36);
        x.lineTo(len * 0.95, 0);
        x.lineTo(0, thick * 0.36);
        x.closePath();
        x.fill();
        x.restore();
      }
      break;
    }

    case 'mimic_bite': {
      x.translate(v.x, v.y);
      x.rotate(v.angle);
      const jawOpen = Math.sin((1 - t) * Math.PI) * 11;
      // Crimson snap-ring
      x.globalAlpha = alpha * 0.7;
      x.strokeStyle = '#ff3b5c';
      x.lineWidth = (1 - t) * 4 + 1;
      x.beginPath();
      x.arc(5, 0, 15 + t * 5, -1.25, 1.25);
      x.stroke();
      // Upper and lower glossy fangs snapping shut
      x.globalAlpha = alpha;
      for (const side of [-1, 1]) {
        for (let i = -2; i <= 2; i++) {
          const yy = i * 4.2;
          x.fillStyle = '#fff6e3';
          x.beginPath();
          x.moveTo(4 + side * jawOpen, yy - 2.1);
          x.lineTo(13 + side * jawOpen * 0.2, yy);
          x.lineTo(4 + side * jawOpen, yy + 2.1);
          x.closePath();
          x.fill();
        }
      }
      break;
    }

    case 'acid_splash': {
      x.translate(v.x, v.y);
      // Expanding sizzling ring
      x.globalAlpha = alpha * 0.65;
      x.strokeStyle = '#6bff96';
      x.lineWidth = Math.max(1, (1 - t) * 3);
      x.beginPath();
      x.ellipse(0, 0, v.radius * ease, v.radius * ease * 0.65, 0, 0, Math.PI * 2);
      x.stroke();
      x.globalAlpha = alpha;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const d = ease * v.radius * 1.05;
        x.fillStyle = i % 2 === 0 ? '#4ec974' : '#c0ffce';
        x.beginPath();
        x.arc(Math.cos(a) * d, Math.sin(a) * d * 0.68 - Math.sin(t * Math.PI) * 5, (1 - t * 0.4) * 3.2, 0, Math.PI * 2);
        x.fill();
      }
      break;
    }

    case 'fist_punch': {
      x.translate(v.x, v.y);
      x.rotate(v.angle);
      const thrust = ease * (v.radius * 0.72);
      // Snap knuckle shockwave crescent
      x.globalAlpha = alpha * 0.9;
      x.strokeStyle = isDem ? '#c85cff' : (v.color || '#fff0b8');
      x.lineWidth = (1 - t * 0.6) * 3.4;
      x.beginPath();
      x.arc(thrust, 0, 8 + t * 5, -0.95, 0.95);
      x.stroke();
      // Speed punch streaks
      x.strokeStyle = isDem ? '#df94ff' : '#ffffff';
      x.lineWidth = 1.6;
      for (const yy of [-4, 0, 4]) {
        x.beginPath();
        x.moveTo(2, yy);
        x.lineTo(thrust + 6 - Math.abs(yy) * 0.5, yy);
        x.stroke();
      }
      // Core impact flash
      if (t < 0.55) {
        x.fillStyle = isDem ? '#09040f' : '#fff9d6';
        x.beginPath();
        x.arc(thrust + 4, 0, (1 - t / 0.55) * 4.5, 0, Math.PI * 2);
        x.fill();
        if (isDem) {
          x.strokeStyle = '#df94ff';
          x.lineWidth = 1.4;
          x.stroke();
        }
      }
      break;
    }

    case 'trap_burst': {
      x.translate(v.x, v.y);
      x.globalAlpha = alpha * 0.85;
      x.strokeStyle = isDem ? '#c85cff' : v.color;
      x.lineWidth = (1 - t) * 3 + 0.8;
      x.beginPath();
      x.arc(0, 0, v.radius * (0.4 + ease * 0.65), 0, Math.PI * 2);
      x.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + v.angle;
        const d = ease * v.radius;
        x.fillStyle = isDem ? (i % 2 === 0 ? '#09040f' : '#df94ff') : (i % 2 === 0 ? v.color : '#fff0b8');
        x.fillRect(Math.cos(a) * d - 1.5, Math.sin(a) * d - 1.5, 3, 3);
      }
      break;
    }

    case 'demiurge_aura': {
      // Zaori's Demiurge Blade: blackish void pulse with glowing purple outline & rising shadow wisps
      x.translate(v.x, v.y);
      const r = v.radius * (0.35 + ease * 0.85);
      // Dark obsidian void ring fill
      x.globalAlpha = alpha * 0.45;
      x.fillStyle = '#09040f';
      x.beginPath();
      x.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      x.fill();
      // Outer sharp purple outline
      x.globalAlpha = alpha * 0.95;
      x.strokeStyle = '#c45cff';
      x.lineWidth = Math.max(1.4, (1 - t) * 4.5);
      x.beginPath();
      x.arc(0, 0, r, 0, Math.PI * 2);
      x.stroke();
      // Secondary twisting dark-violet sigil ring
      x.strokeStyle = '#6f22b8';
      x.lineWidth = Math.max(1, (1 - t) * 3.0);
      x.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2 + t * 2.2;
        const jag = i % 2 === 0 ? 1.08 : 0.86;
        const px = Math.cos(a) * r * 0.72 * jag;
        const py = Math.sin(a) * r * 0.72 * jag;
        if (i === 0) x.moveTo(px, py);
        else x.lineTo(px, py);
      }
      x.closePath();
      x.stroke();
      // Rising blackish flame wisps outlined in violet
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + t * 1.6;
        const d = r * (0.45 + t * 0.42);
        const wx = Math.cos(a) * d;
        const wy = Math.sin(a) * d * 0.7 - t * 16;
        x.fillStyle = '#0f061c';
        x.strokeStyle = '#df94ff';
        x.lineWidth = 1.1;
        x.beginPath();
        x.arc(wx, wy, Math.max(1.2, (1 - t * 0.5) * 4.2), 0, Math.PI * 2);
        x.fill();
        x.stroke();
      }
      break;
    }

    case 'water_wave': {
      // Washing Pole: sweeping curved ocean wave crescent + white seafoam crest + spray droplets
      x.translate(v.x, v.y);
      x.rotate(v.angle);
      const sweep = 2.45;
      const startA = -sweep * 0.58 + ease * 0.5;
      const endA = startA + sweep * (1.06 - ease * 0.25);
      const rad = v.radius * (0.84 + ease * 0.26);
      const thick = (1 - t * 0.55) * 14.5;

      // Deep ocean undertow band
      x.globalAlpha = alpha * 0.55;
      drawTaperedArc(x, rad * 0.88, startA - 0.14, endA - 0.08, thick * 1.25, '#135e8f', 16);

      // Bright cyan curling wave body
      x.globalAlpha = alpha * 0.88;
      drawTaperedArc(x, rad, startA, endA, thick * 0.92, '#2bc8f2', 16);

      // White frothy seafoam leading edge
      x.globalAlpha = alpha * 0.98;
      drawTaperedArc(x, rad + thick * 0.28, startA + 0.18, endA + 0.08, Math.max(1.8, thick * 0.34), '#e8fcff', 14);

      // Spraying water droplets & ripple crests
      for (let i = 0; i < 8; i++) {
        const f = i / 7;
        const a = startA + (endA - startA) * f + t * 0.22;
        const sr = rad + 4 + t * (12 + (i % 3) * 4);
        x.fillStyle = i % 2 === 0 ? '#e8fcff' : '#58dcff';
        x.globalAlpha = alpha * (0.9 - (i % 3) * 0.15);
        x.beginPath();
        x.arc(Math.cos(a) * sr, Math.sin(a) * sr, Math.max(1, (1 - t * 0.6) * 2.6), 0, Math.PI * 2);
        x.fill();
      }
      break;
    }

    case 'lightning_arc': {
      // Club and Spades: jagged branching golden-cyan storm bolt from origin to target + impact crackle
      const x2 = v.x2 ?? v.x;
      const y2 = v.y2 ?? v.y;
      const segs = 7;
      for (let pass = 0; pass < 2; pass++) {
        x.globalAlpha = pass === 0 ? alpha * 0.72 : alpha;
        x.strokeStyle = pass === 0 ? (v.color || '#5ecbff') : '#fffbd1';
        x.lineWidth = pass === 0 ? Math.max(2, (1 - t) * 6.2) : Math.max(1, (1 - t) * 2.4);
        x.beginPath();
        x.moveTo(v.x, v.y);
        for (let i = 1; i < segs; i++) {
          const f = i / segs;
          const jitter = pass === 0 ? 11 : 7;
          const jx = Math.sin(i * 19.3 + t * 42) * jitter * (1 - t * 0.35);
          const jy = Math.cos(i * 27.1 + t * 42) * jitter * (1 - t * 0.35);
          x.lineTo(v.x + (x2 - v.x) * f + jx, v.y + (y2 - v.y) * f + jy);
        }
        x.lineTo(x2, y2);
        x.stroke();
      }
      // Crackling electric ring at impact point
      x.globalAlpha = alpha * 0.85;
      x.strokeStyle = '#ffe96b';
      x.lineWidth = Math.max(1, (1 - t) * 3.0);
      x.beginPath();
      x.arc(x2, y2, v.radius * (0.25 + ease * 0.75), 0, Math.PI * 2);
      x.stroke();
      break;
    }

    case 'blood_splatter': {
      // Khan's Warhammer: visceral directional crimson blood spray
      x.translate(v.x, v.y);
      x.rotate(v.angle);
      const count = 11;
      for (let i = 0; i < count; i++) {
        const spread = ((i / (count - 1)) - 0.5) * 1.45;
        const speed = 0.55 + (i % 3) * 0.32;
        const d = ease * v.radius * speed;
        const lift = -Math.sin(t * Math.PI) * (3 + (i % 3) * 3);
        const sz = Math.max(1.2, (1 - t * 0.5) * (i % 2 === 0 ? 4.2 : 2.8));
        x.globalAlpha = alpha * (i % 3 === 0 ? 0.96 : 0.8);
        x.fillStyle = i % 3 === 0 ? '#7a0a1f' : i % 2 === 0 ? '#c91435' : '#ff2e52';
        x.beginPath();
        x.ellipse(Math.cos(spread) * d, Math.sin(spread) * d + lift, sz * 1.35, sz * 0.85, spread, 0, Math.PI * 2);
        x.fill();
      }
      // Sharp crimson slash flash core
      if (t < 0.45) {
        x.globalAlpha = (1 - t / 0.45) * 0.75;
        x.fillStyle = '#ff405e';
        x.beginPath();
        x.arc(0, 0, v.radius * 0.28 * (1 - t), 0, Math.PI * 2);
        x.fill();
      }
      break;
    }

    case 'afterimage': {
      if (isDem) {
        x.save();
        x.globalAlpha = alpha * 0.5;
        x.fillStyle = '#09040f';
        x.strokeStyle = '#c85cff';
        x.lineWidth = 1.5;
        x.beginPath();
        x.ellipse(v.x, v.y - 2, 7, 10, 0, 0, Math.PI * 2);
        x.fill();
        x.stroke();
        x.restore();
      }
      if (v.spriteKey) {
        const sp = getSpriteFn(v.spriteKey);
        if (sp) {
          x.globalAlpha = alpha * (isDem ? 0.35 : 0.42);
          x.translate(v.x, v.y);
          x.scale(v.facing ?? 1, 1);
          x.drawImage(sp, -8, -11);
        }
      }
      break;
    }
  }

  x.restore();
}

export function drawProjectile(x: CanvasRenderingContext2D, p: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  kind?: string;
}): void {
  const ang = Math.atan2(p.vy, p.vx);
  x.save();
  x.translate(p.x, p.y);
  x.rotate(ang);

  if (p.kind === 'fireball') {
    // Soft outer heat glow
    const halo = x.createRadialGradient(0, 0, 1, 0, 0, 11);
    halo.addColorStop(0, 'rgba(255,210,120,0.55)');
    halo.addColorStop(1, 'rgba(255,90,20,0)');
    x.fillStyle = halo;
    x.beginPath();
    x.arc(0, 0, 11, 0, Math.PI * 2);
    x.fill();
    // Blazing tapered flame comet tail
    const g = x.createLinearGradient(6, 0, -18, 0);
    g.addColorStop(0, '#fff7bd');
    g.addColorStop(0.32, '#ff7e3a');
    g.addColorStop(1, 'rgba(255,55,15,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(6, 0);
    x.lineTo(-16, -5.8);
    x.lineTo(-12, 0);
    x.lineTo(-16, 5.8);
    x.closePath();
    x.fill();
    x.fillStyle = '#ff8c3a';
    x.beginPath();
    x.arc(0, 0, 5.2, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#fffce0';
    x.beginPath();
    x.arc(1.5, 0, 2.7, 0, Math.PI * 2);
    x.fill();
  } else if (p.kind === 'frost') {
    // Faceted ice lance with cold mist trail
    const g = x.createLinearGradient(6, 0, -16, 0);
    g.addColorStop(0, 'rgba(210,248,255,0.85)');
    g.addColorStop(1, 'rgba(80,190,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(5, 0);
    x.lineTo(-15, -4);
    x.lineTo(-15, 4);
    x.closePath();
    x.fill();
    x.fillStyle = '#52c4ff';
    x.beginPath();
    x.moveTo(8, 0);
    x.lineTo(-3, -3.5);
    x.lineTo(-6, 0);
    x.lineTo(-3, 3.5);
    x.closePath();
    x.fill();
    x.fillStyle = '#f0fcff';
    x.beginPath();
    x.moveTo(7, 0);
    x.lineTo(-2, -1.4);
    x.lineTo(-2, 1.4);
    x.closePath();
    x.fill();
  } else if (p.kind === 'dagger') {
    // Spinning venom dagger with motion gleam
    x.fillStyle = 'rgba(130,255,170,0.32)';
    x.fillRect(-10, -2.5, 12, 5);
    x.fillStyle = '#18241b';
    x.fillRect(-6, -2, 12, 4);
    x.fillStyle = '#5ec97e';
    x.fillRect(-3, -1, 8, 2);
    x.fillStyle = '#e8fff0';
    x.fillRect(1, -1, 5, 1.5);
    x.fillStyle = '#d99a3e';
    x.fillRect(-4, -3.2, 2, 6.4);
  } else if (p.kind === 'arrow') {
    // High-speed feathered arrow with crisp wind streak
    x.fillStyle = 'rgba(240,248,255,0.35)';
    x.fillRect(-14, -1, 10, 2);
    x.fillStyle = '#8a5d36';
    x.fillRect(-7, -1, 13, 2);
    x.fillStyle = '#e2e8f0';
    x.beginPath();
    x.moveTo(9, 0);
    x.lineTo(3, -3.2);
    x.lineTo(3, 3.2);
    x.closePath();
    x.fill();
    x.fillStyle = '#b4e882';
    x.fillRect(-8, -3, 3.2, 2);
    x.fillRect(-8, 1, 3.2, 2);
  } else if (p.kind === 'void') {
    // Zaori / abyssal void shard: blackish core with glowing purple outline & dark-violet aura halo
    const halo = x.createRadialGradient(0, 0, 1, 0, 0, 11);
    halo.addColorStop(0, 'rgba(196,92,255,0.68)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = halo;
    x.beginPath();
    x.arc(0, 0, 11, 0, Math.PI * 2);
    x.fill();
    const tail = x.createLinearGradient(6, 0, -16, 0);
    tail.addColorStop(0, '#c85cff');
    tail.addColorStop(0.5, '#3b0c63');
    tail.addColorStop(1, 'rgba(15,4,25,0)');
    x.fillStyle = tail;
    x.beginPath();
    x.moveTo(4, -2.8);
    x.lineTo(-16, 0);
    x.lineTo(4, 2.8);
    x.closePath();
    x.fill();
    x.fillStyle = '#09040f';
    x.strokeStyle = '#df94ff';
    x.lineWidth = 1.4;
    x.beginPath();
    x.moveTo(8.5, 0);
    x.lineTo(-4.5, -4.6);
    x.lineTo(-1.5, 0);
    x.lineTo(-4.5, 4.6);
    x.closePath();
    x.fill();
    x.stroke();
    x.fillStyle = '#c85cff';
    x.beginPath();
    x.arc(1.5, 0, 1.8, 0, Math.PI * 2);
    x.fill();
  } else {
    // Luminous mage arcane lance with aura halo & tapered energy trail
    const halo = x.createRadialGradient(0, 0, 1, 0, 0, 9.5);
    halo.addColorStop(0, `${p.color}70`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = halo;
    x.beginPath();
    x.arc(0, 0, 9.5, 0, Math.PI * 2);
    x.fill();
    const tail = x.createLinearGradient(5, 0, -16, 0);
    tail.addColorStop(0, p.color);
    tail.addColorStop(1, 'rgba(80,150,255,0)');
    x.fillStyle = tail;
    x.beginPath();
    x.moveTo(4, -2.8);
    x.lineTo(-16, 0);
    x.lineTo(4, 2.8);
    x.closePath();
    x.fill();
    x.fillStyle = p.color;
    x.beginPath();
    x.moveTo(7.5, 0);
    x.lineTo(-3, -3.8);
    x.lineTo(-1, 0);
    x.lineTo(-3, 3.8);
    x.closePath();
    x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.moveTo(5, 0);
    x.lineTo(-1, -1.6);
    x.lineTo(-1, 1.6);
    x.closePath();
    x.fill();
  }

  x.restore();
}
