import { BOSS_FLOOR, GRID_H, GRID_W, MINIBOSS_FLOOR, NPC_PROFILES, SHOP_FLOORS, TILE } from './constants';
import type { Brazier, Chest, FloorNpc, Lever, Prop, Rarity } from './types';

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export interface EnemySpawnPoint {
  x: number;
  y: number;
  isBossRoom: boolean;
  spawned?: boolean;
  templateId?: string;
}

export interface DungeonFloor {
  floor: number;
  /** Structural layout blueprint (never rendered or collided directly). */
  blueprint: Uint8Array;
  /** Materialized tile grid (0 until procedurally generated near player/view). */
  grid: Uint8Array;
  /** 1 once tile has been procedurally generated & materialized. */
  generated: Uint8Array;
  /** 1 once player has discovered this tile (persists as frozen memory). */
  explored: Uint8Array;
  /** 1 while tile is in the live active zone around the player (freezes when left). */
  active: Uint8Array;
  /** Deterministic tile surface detail seed computed lazily on generation. */
  tileDecor: Uint8Array;
  decorSeed: number;
  rooms: Room[];
  spawnX: number;
  spawnY: number;
  stairsX: number;
  stairsY: number;
  merchantX: number | null;
  merchantY: number | null;
  /** Materialized live entities in generated regions. */
  chests: Chest[];
  levers: Lever[];
  braziers: Brazier[];
  npcs: FloorNpc[];
  props: Prop[];
  /** Blueprint entities awaiting generation when their region enters view/lookahead. */
  pendingChests: Chest[];
  pendingLevers: Lever[];
  pendingBraziers: Brazier[];
  pendingNpcs: FloorNpc[];
  pendingProps: Prop[];
  totalLeverCount: number;
  totalRealChestCount: number;
  totalBrazierCount: number;
  totalNpcCount: number;
  totalCrateCount: number;
  enemySpawns: EnemySpawnPoint[];
  /** Previous frame's active tile bounds for O(1) dirty clearing on huge maps. */
  lastActX0: number;
  lastActY0: number;
  lastActX1: number;
  lastActY1: number;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function tileAt(d: DungeonFloor, tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= GRID_W || ty >= GRID_H) return 0;
  return d.grid[ty * GRID_W + tx];
}

export function isWalkable(d: DungeonFloor, tx: number, ty: number): boolean {
  if (tx < 1 || ty < 1 || tx >= GRID_W - 1 || ty >= GRID_H - 1) return false;
  if (d.grid[ty * GRID_W + tx] === 0) return false;
  const px = tx * TILE + TILE / 2;
  const py = ty * TILE + TILE / 2;
  for (const p of d.props) {
    if (p.kind === 'pillar' && Math.hypot(p.x - px, p.y - py) < 11) return false;
  }
  return true;
}

export function isWorldWalkable(d: DungeonFloor, x: number, y: number): boolean {
  return isWalkable(d, Math.floor(x / TILE), Math.floor(y / TILE));
}

export function hasLineOfSight(d: DungeonFloor, x1: number, y1: number, x2: number, y2: number): boolean {
  let tx0 = Math.floor(x1 / TILE);
  let ty0 = Math.floor(y1 / TILE);
  const tx1 = Math.floor(x2 / TILE);
  const ty1 = Math.floor(y2 / TILE);

  const dx = Math.abs(tx1 - tx0);
  const dy = Math.abs(ty1 - ty0);
  const sx = tx0 < tx1 ? 1 : -1;
  const sy = ty0 < ty1 ? 1 : -1;
  let err = dx - dy;

  let steps = 0;
  while (steps++ < 180) {
    if (tx0 === tx1 && ty0 === ty1) return true;
    if (tileAt(d, tx0, ty0) === 0) return false;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      tx0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      ty0 += sy;
    }
  }
  return false;
}

function carveRect(grid: Uint8Array, x: number, y: number, w: number, h: number, val = 1): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (xx >= 1 && yy >= 1 && xx < GRID_W - 1 && yy < GRID_H - 1) {
        grid[yy * GRID_W + xx] = val;
      }
    }
  }
}

function carveCorridor(grid: Uint8Array, x1: number, y1: number, x2: number, y2: number, width = 3): void {
  let x = x1;
  let y = y1;
  const horizontalFirst = Math.random() < 0.5;
  const stepX = () => {
    while (x !== x2) {
      carveRect(grid, x, y, width, width, 1);
      x += x < x2 ? 1 : -1;
    }
  };
  const stepY = () => {
    while (y !== y2) {
      carveRect(grid, x, y, width, width, 1);
      y += y < y2 ? 1 : -1;
    }
  };
  if (horizontalFirst) {
    stepX();
    stepY();
  } else {
    stepY();
    stepX();
  }
  carveRect(grid, x2, y2, width, width, 1);
}

function spawnFloorNpc(floor: number, profileIdx: number, x: number, y: number, idx: number): FloorNpc {
  const p = NPC_PROFILES[profileIdx % NPC_PROFILES.length];
  return {
    id: `npc_${floor}_${idx}`,
    name: p.name,
    title: p.title,
    spriteKey: p.spriteKey,
    x,
    y,
    voice: p.voice,
    word: p.word,
    lines: p.lines,
    accent: p.accent,
    talked: false,
    giftKind: p.giftKind,
    giftValue: p.giftValue,
  };
}

export function generateDungeon(floor: number): DungeonFloor {
  const blueprint = new Uint8Array(GRID_W * GRID_H);
  const grid = new Uint8Array(GRID_W * GRID_H);
  const generated = new Uint8Array(GRID_W * GRID_H);
  const explored = new Uint8Array(GRID_W * GRID_H);
  const active = new Uint8Array(GRID_W * GRID_H);
  const tileDecor = new Uint8Array(GRID_W * GRID_H);
  const decorSeed = Math.floor(Math.random() * 0x7fffffff);
  const rooms: Room[] = [];
  const props: Prop[] = [];
  const chests: Chest[] = [];
  const levers: Lever[] = [];
  const braziers: Brazier[] = [];
  const npcs: FloorNpc[] = [];
  const enemySpawns: EnemySpawnPoint[] = [];

  const isMiniBoss = floor === MINIBOSS_FLOOR;
  const isBoss = floor === BOSS_FLOOR;
  const hasMerchant = SHOP_FLOORS.includes(floor);

  if (isBoss || isMiniBoss) {
    // Gargantuan Multi-Wing Boss Cathedral across 480x320 map!
    const entry: Room = { x: 24, y: 146, w: 22, h: 24, cx: 35, cy: 158 };
    const cloister: Room = { x: 64, y: 130, w: 46, h: 56, cx: 87, cy: 158 };
    const hall: Room = { x: 132, y: 120, w: 58, h: 76, cx: 161, cy: 158 };
    const northWing: Room = { x: 138, y: 40, w: 46, h: 42, cx: 161, cy: 61 };
    const southWing: Room = { x: 138, y: 234, w: 46, h: 42, cx: 161, cy: 255 };
    const northSanctum: Room = { x: 228, y: 34, w: 44, h: 38, cx: 250, cy: 53 };
    const southSanctum: Room = { x: 228, y: 244, w: 44, h: 38, cx: 250, cy: 263 };
    const arena: Room = { x: 242, y: 92, w: 176, h: 132, cx: 330, cy: 158 };
    rooms.push(entry, cloister, hall, northWing, southWing, northSanctum, southSanctum, arena);

    for (const r of rooms) carveRect(blueprint, r.x, r.y, r.w, r.h, 1);
    // Grand gilded central processional aisle leading all the way into the throne sanctum
    carveRect(blueprint, 34, 154, 370, 8, 2);
    carveRect(blueprint, arena.cx - 26, arena.cy - 26, 53, 53, 2);
    carveCorridor(blueprint, entry.cx, entry.cy, cloister.cx, cloister.cy, 5);
    carveCorridor(blueprint, cloister.cx, cloister.cy, hall.cx, hall.cy, 5);
    carveCorridor(blueprint, hall.cx, hall.cy, northWing.cx, northWing.cy, 5);
    carveCorridor(blueprint, hall.cx, hall.cy, southWing.cx, southWing.cy, 5);
    carveCorridor(blueprint, northWing.cx, northWing.cy, northSanctum.cx, northSanctum.cy, 4);
    carveCorridor(blueprint, southWing.cx, southWing.cy, southSanctum.cx, southSanctum.cy, 4);
    carveCorridor(blueprint, northSanctum.cx, northSanctum.cy, arena.cx - 40, arena.y + 18, 4);
    carveCorridor(blueprint, southSanctum.cx, southSanctum.cy, arena.cx - 40, arena.y + arena.h - 18, 4);
    carveCorridor(blueprint, hall.cx, hall.cy, arena.x + 16, arena.cy, 6);

    // Sanctum seal levers deep in flanking wings
    levers.push({ id: `lever_${floor}_n`, x: northWing.cx * TILE + 8, y: (northWing.y + 6) * TILE + 8, pulled: false });
    levers.push({ id: `lever_${floor}_s`, x: southWing.cx * TILE + 8, y: (southWing.y + southWing.h - 6) * TILE + 8, pulled: false });

    // Grand braziers illuminating the approach cloister & nave
    braziers.push({ id: `braz_${floor}_0`, x: (cloister.x + 8) * TILE + 8, y: (cloister.y + 8) * TILE + 8, lit: false });
    braziers.push({ id: `braz_${floor}_1`, x: (hall.x + 8) * TILE + 8, y: (hall.y + 8) * TILE + 8, lit: false });
    braziers.push({ id: `braz_${floor}_2`, x: (hall.x + hall.w - 8) * TILE + 8, y: (hall.y + hall.h - 8) * TILE + 8, lit: false });

    // Friendly guide NPC in entry hall & scout in cloister
    const entryNpc = spawnFloorNpc(floor, floor === BOSS_FLOOR ? 5 : 1, (entry.cx + 4) * TILE + 8, (entry.y + 4) * TILE + 8, 0);
    const cloisterNpc = spawnFloorNpc(floor, floor === BOSS_FLOOR ? 2 : 4, (cloister.cx - 4) * TILE + 8, (cloister.cy - 8) * TILE + 8, 1);
    npcs.push(entryNpc, cloisterNpc);
    for (const { npc, room, tag } of [
      { npc: entryNpc, room: entry, tag: 'entry' },
      { npc: cloisterNpc, room: cloister, tag: 'cloister' },
    ]) {
      if (npc.name === 'Sir Bram' && Math.random() < 0.68) {
        chests.push({
          id: `trap_${floor}_bram_${tag}`,
          x: (room.x + 4) * TILE + 8,
          y: (room.y + room.h - 4) * TILE + 8,
          opened: false,
          rarity: 'rare',
          isTrap: true,
          twitchTimer: 1.5 + Math.random() * 2.5,
        });
      }
    }

    // Colossal colonnades & torches
    const colOffsets: [number, number][] = [
      [arena.x + 22, arena.y + 22],
      [arena.x + 22, arena.y + arena.h - 24],
      [arena.cx - 32, arena.y + 22],
      [arena.cx - 32, arena.y + arena.h - 24],
      [arena.cx + 22, arena.y + 22],
      [arena.cx + 22, arena.y + arena.h - 24],
      [arena.x + arena.w - 26, arena.y + 22],
      [arena.x + arena.w - 26, arena.y + arena.h - 24],
    ];
    for (const [px, py] of colOffsets) {
      props.push({ x: px * TILE + 8, y: py * TILE + 8, kind: 'pillar' });
      props.push({ x: (px - 2) * TILE + 8, y: py * TILE + 8, kind: 'torch' });
    }
    for (let tx = 70; tx <= 185; tx += 18) {
      props.push({ x: tx * TILE + 8, y: 124 * TILE + 8, kind: 'torch' });
      props.push({ x: tx * TILE + 8, y: 192 * TILE + 8, kind: 'torch' });
    }

    // Boss spawn
    enemySpawns.push({ x: (arena.cx + 18) * TILE + 8, y: arena.cy * TILE + 8, isBossRoom: true });

    // Cathedral garrison guards & outer cloister patrols
    const guardCount = isBoss ? 22 : 16;
    for (let i = 0; i < guardCount; i++) {
      const ang = (i / guardCount) * Math.PI * 2;
      enemySpawns.push({
        x: (arena.cx + 8 + Math.cos(ang) * (isBoss ? 26 : 22)) * TILE + 8,
        y: (arena.cy + Math.sin(ang) * (isBoss ? 22 : 18)) * TILE + 8,
        isBossRoom: false,
      });
    }
    const patrolRooms = [cloister, hall, northWing, southWing, northSanctum, southSanctum];
    for (const pr of patrolRooms) {
      const cnt = isBoss ? 7 : 5;
      for (let i = 0; i < cnt; i++) {
        enemySpawns.push({
          x: randInt(pr.x + 3, pr.x + pr.w - 4) * TILE + 8,
          y: randInt(pr.y + 3, pr.y + pr.h - 4) * TILE + 8,
          isBossRoom: false,
        });
      }
    }

    chests.push({ id: `chest_${floor}_real`, x: (arena.x + arena.w - 10) * TILE + 8, y: (arena.y + 10) * TILE + 8, opened: false, rarity: isBoss ? 'mythic' : 'legendary' });
    chests.push({ id: `chest_${floor}_real2`, x: (arena.x + 10) * TILE + 8, y: (arena.y + 10) * TILE + 8, opened: false, rarity: 'epic' });
    chests.push({ id: `chest_${floor}_real3`, x: northSanctum.cx * TILE + 8, y: northSanctum.cy * TILE + 8, opened: false, rarity: 'legendary' });
    chests.push({ id: `chest_${floor}_real4`, x: southSanctum.cx * TILE + 8, y: southSanctum.cy * TILE + 8, opened: false, rarity: 'epic' });

    return {
      floor,
      blueprint,
      grid,
      generated,
      explored,
      active,
      tileDecor,
      decorSeed,
      rooms,
      spawnX: entry.cx * TILE + 8,
      spawnY: entry.cy * TILE + 8,
      stairsX: (arena.x + arena.w - 12) * TILE + 8,
      stairsY: arena.cy * TILE + 8,
      merchantX: null,
      merchantY: null,
      chests: [],
      levers: [],
      braziers: [],
      npcs: [],
      props: [],
      pendingChests: chests,
      pendingLevers: levers,
      pendingBraziers: braziers,
      pendingNpcs: npcs,
      pendingProps: props,
      totalLeverCount: levers.length,
      totalRealChestCount: chests.filter((c) => !c.isTrap).length,
      totalBrazierCount: braziers.length,
      totalNpcCount: npcs.length,
      totalCrateCount: props.filter((p) => p.kind === 'crate').length,
      enemySpawns,
      lastActX0: 0,
      lastActY0: 0,
      lastActX1: -1,
      lastActY1: -1,
    };
  }

  // Ungodly huge sprawling labyrinth (83–128 rooms across 480×320 tiles = 153,600 tiles!)
  const targetRooms = Math.min(128, 78 + floor * 5);
  let attempts = 0;
  while (rooms.length < targetRooms && attempts < 3600) {
    attempts++;
    const w = randInt(12, 28);
    const h = randInt(10, 20);
    const x = randInt(4, GRID_W - w - 5);
    const y = randInt(4, GRID_H - h - 5);
    const overlaps = rooms.some(
      (r) => x < r.x + r.w + 4 && x + w + 4 > r.x && y < r.y + r.h + 4 && y + h + 4 > r.y
    );
    if (overlaps) continue;
    const room: Room = { x, y, w, h, cx: Math.floor(x + w / 2), cy: Math.floor(y + h / 2) };
    rooms.push(room);
    carveRect(blueprint, x, y, w, h, 1);
    if (w >= 13 && h >= 11 && Math.random() < 0.58) {
      carveRect(blueprint, x + 2, y + 2, w - 4, h - 4, 2);
    }
  }

  if (rooms.length < 6) {
    const fallback: Room[] = [
      { x: 6, y: 24, w: 14, h: 12, cx: 13, cy: 30 },
      { x: 32, y: 8, w: 16, h: 12, cx: 40, cy: 14 },
      { x: 34, y: 48, w: 16, h: 12, cx: 42, cy: 54 },
      { x: 66, y: 28, w: 18, h: 14, cx: 75, cy: 35 },
      { x: 96, y: 12, w: 16, h: 14, cx: 104, cy: 19 },
      { x: 118, y: 58, w: 18, h: 15, cx: 127, cy: 65 },
    ];
    for (const r of fallback) {
      rooms.push(r);
      carveRect(blueprint, r.x, r.y, r.w, r.h, 1);
    }
  }

  // Spanning tree + generous maze-like shortcut loops
  const connected = new Set<number>([0]);
  while (connected.size < rooms.length) {
    let bestA = 0;
    let bestB = 1;
    let bestD = Infinity;
    for (const aIdx of connected) {
      for (let bIdx = 0; bIdx < rooms.length; bIdx++) {
        if (connected.has(bIdx)) continue;
        const d = Math.hypot(rooms[aIdx].cx - rooms[bIdx].cx, rooms[aIdx].cy - rooms[bIdx].cy);
        if (d < bestD) {
          bestD = d;
          bestA = aIdx;
          bestB = bIdx;
        }
      }
    }
    carveCorridor(blueprint, rooms[bestA].cx, rooms[bestA].cy, rooms[bestB].cx, rooms[bestB].cy, 5);
    connected.add(bestB);
  }
  for (let i = 0; i < Math.min(26, Math.floor(rooms.length / 4)); i++) {
    const a = rooms[randInt(0, rooms.length - 1)];
    const b = rooms[randInt(0, rooms.length - 1)];
    if (a !== b) carveCorridor(blueprint, a.cx, a.cy, b.cx, b.cy, 4);
  }

  const startRoom = rooms[0];
  let farRoom = rooms[1];
  let farDist = -1;
  for (let i = 1; i < rooms.length; i++) {
    const d = Math.hypot(rooms[i].cx - startRoom.cx, rooms[i].cy - startRoom.cy);
    if (d > farDist) {
      farDist = d;
      farRoom = rooms[i];
    }
  }

  let merchantX: number | null = null;
  let merchantY: number | null = null;
  if (hasMerchant) {
    merchantX = (startRoom.x + 2) * TILE + 8;
    merchantY = (startRoom.y + 2) * TILE + 8;
    props.push({ x: merchantX, y: merchantY, kind: 'merchant' });
  }

  // Room dressing
  rooms.forEach((r, idx) => {
    props.push({ x: (r.x + 1) * TILE + 8, y: (r.y + 1) * TILE + 8, kind: 'torch' });
    props.push({ x: (r.x + r.w - 2) * TILE + 8, y: (r.y + 1) * TILE + 8, kind: 'torch' });
    if (r.w >= 13) {
      props.push({ x: (r.x + 1) * TILE + 8, y: (r.y + r.h - 2) * TILE + 8, kind: 'torch' });
      props.push({ x: (r.x + r.w - 2) * TILE + 8, y: (r.y + r.h - 2) * TILE + 8, kind: 'torch' });
    }
    if (idx > 0 && r !== farRoom && r.w >= 13 && r.h >= 11) {
      props.push({ x: (r.x + 3) * TILE + 8, y: (r.y + 3) * TILE + 8, kind: 'pillar' });
      props.push({ x: (r.x + r.w - 4) * TILE + 8, y: (r.y + 3) * TILE + 8, kind: 'pillar' });
      props.push({ x: (r.x + 3) * TILE + 8, y: (r.y + r.h - 4) * TILE + 8, kind: 'pillar' });
      props.push({ x: (r.x + r.w - 4) * TILE + 8, y: (r.y + r.h - 4) * TILE + 8, kind: 'pillar' });
    }
    if (idx > 0 && Math.random() < 0.85) {
      props.push({ x: (r.x + 2) * TILE + 8, y: (r.y + r.h - 2) * TILE + 8, kind: 'crate', hp: 1 });
      if (Math.random() < 0.55) {
        props.push({ x: (r.x + 3) * TILE + 8, y: (r.y + r.h - 2) * TILE + 8, kind: 'crate', hp: 1 });
      }
    }
    if (Math.random() < 0.72) {
      props.push({
        x: randInt(r.x + 2, r.x + r.w - 3) * TILE + 8,
        y: randInt(r.y + 2, r.y + r.h - 3) * TILE + 8,
        kind: 'bones',
      });
    }
  });

  const otherRooms = rooms.filter((r) => r !== startRoom);

  // Real treasure chests (8–12) + trap Mimics (4–6) across the massive labyrinth
  const realChestCount = Math.min(otherRooms.length, floor >= 5 ? 12 : 8);
  for (let i = 0; i < realChestCount; i++) {
    const r = otherRooms[Math.floor((i * otherRooms.length) / realChestCount)];
    const roll = Math.random();
    const rarity: Rarity =
      floor >= 5 && roll > 0.94
        ? 'mythic'
        : roll > 0.86
        ? 'legendary'
        : roll > 0.66
        ? 'epic'
        : roll > 0.36
        ? 'rare'
        : 'uncommon';
    chests.push({
      id: `chest_${floor}_${i}`,
      x: (r.x + r.w - 2) * TILE + 8,
      y: (r.y + 2) * TILE + 8,
      opened: false,
      rarity,
      isTrap: false,
    });
  }

  // Objective levers (3–4 spread across distant wings)
  const leverCandidates = otherRooms.filter((r) => r !== farRoom);
  const leverCount = Math.min(leverCandidates.length, floor === 1 ? 3 : 4);
  for (let i = 0; i < leverCount; i++) {
    const r = leverCandidates[Math.floor((i * leverCandidates.length) / Math.max(1, leverCount))];
    levers.push({ id: `lever_${floor}_${i}`, x: r.cx * TILE + 8, y: (r.y + 2) * TILE + 8, pulled: false });
  }

  // Ancient Braziers to ignite (5–6 per colossal floor!)
  const brazierTarget = Math.min(6, leverCandidates.length);
  for (let i = 0; i < brazierTarget; i++) {
    const r = leverCandidates[Math.floor((i * leverCandidates.length) / brazierTarget + 2) % leverCandidates.length];
    braziers.push({ id: `braz_${floor}_${i}`, x: (r.x + r.w - 3) * TILE + 8, y: (r.y + r.h - 3) * TILE + 8, lit: false });
  }

  // Interactable floor NPCs (1 near start room + 4-5 hidden across the colossal wings!)
  const placedNpcs: { npc: FloorNpc; room: Room }[] = [];
  const startNpc = spawnFloorNpc(floor, (floor - 1) * 2, (startRoom.x + startRoom.w - 3) * TILE + 8, (startRoom.y + 3) * TILE + 8, 0);
  npcs.push(startNpc);
  placedNpcs.push({ npc: startNpc, room: startRoom });
  const npcCount = Math.min(6, 4 + (floor >= 4 ? 1 : 0) + (floor >= 7 ? 1 : 0));
  for (let i = 1; i < npcCount; i++) {
    const r = leverCandidates[Math.floor((i * leverCandidates.length) / npcCount)];
    if (r) {
      const wingNpc = spawnFloorNpc(floor, (floor - 1) * 2 + i, (r.cx - 2) * TILE + 8, (r.cy + 1) * TILE + 8, i);
      npcs.push(wingNpc);
      placedNpcs.push({ npc: wingNpc, room: r });
    }
  }
  // Mimic chests spawn at a 68% chance strictly in Sir Bram's room (and nowhere else)
  placedNpcs.forEach(({ npc, room }, idx) => {
    if (npc.name === 'Sir Bram' && Math.random() < 0.68) {
      chests.push({
        id: `trap_${floor}_bram_${idx}`,
        x: (room.x + 2) * TILE + 8,
        y: (room.y + 2) * TILE + 8,
        opened: false,
        rarity: 'rare',
        isTrap: true,
        twitchTimer: 1.5 + Math.random() * 2.5,
      });
    }
  });

  // Populate ungodly huge wings with dense lazy-spawned enemy packs (180–360 blueprints!)
  const totalEnemies = Math.min(360, 180 + floor * 18);
  let placed = 0;
  for (let pass = 0; pass < 10 && placed < totalEnemies; pass++) {
    for (const r of rooms) {
      if (r === startRoom || placed >= totalEnemies) continue;
      const sx = randInt(r.x + 2, r.x + r.w - 3) * TILE + 8;
      const sy = randInt(r.y + 2, r.y + r.h - 3) * TILE + 8;
      if (Math.hypot(sx - farRoom.cx * TILE, sy - farRoom.cy * TILE) < 24 && r === farRoom && pass === 0) continue;
      enemySpawns.push({ x: sx, y: sy, isBossRoom: false });
      placed++;
    }
  }

  return {
    floor,
    blueprint,
    grid,
    generated,
    explored,
    active,
    tileDecor,
    decorSeed,
    rooms,
    spawnX: startRoom.cx * TILE + 8,
    spawnY: startRoom.cy * TILE + 8,
    stairsX: farRoom.cx * TILE + 8,
    stairsY: farRoom.cy * TILE + 8,
    merchantX,
    merchantY,
    chests: [],
    levers: [],
    braziers: [],
    npcs: [],
    props: [],
    pendingChests: chests,
    pendingLevers: levers,
    pendingBraziers: braziers,
    pendingNpcs: npcs,
    pendingProps: props,
    totalLeverCount: levers.length,
    totalRealChestCount: chests.filter((c) => !c.isTrap).length,
    totalBrazierCount: braziers.length,
    totalNpcCount: npcs.length,
    totalCrateCount: props.filter((p) => p.kind === 'crate').length,
    enemySpawns,
    lastActX0: 0,
    lastActY0: 0,
    lastActX1: -1,
    lastActY1: -1,
  };
}

function flushPendingEntities(d: DungeonFloor): void {
  const moveReady = <T extends { x: number; y: number }>(pending: T[], live: T[]) => {
    for (let i = pending.length - 1; i >= 0; i--) {
      const it = pending[i];
      const tx = Math.floor(it.x / TILE);
      const ty = Math.floor(it.y / TILE);
      if (tx >= 0 && ty >= 0 && tx < GRID_W && ty < GRID_H && d.generated[ty * GRID_W + tx] === 1) {
        live.push(it);
        pending[i] = pending[pending.length - 1];
        pending.pop();
      }
    }
  };
  moveReady(d.pendingProps, d.props);
  moveReady(d.pendingChests, d.chests);
  moveReady(d.pendingLevers, d.levers);
  moveReady(d.pendingBraziers, d.braziers);
  moveReady(d.pendingNpcs, d.npcs);
}

/**
 * Lazily materializes ungenerated blueprint tiles inside [x0..x1, y0..y1] into the live grid,
 * computes deterministic surface decor, moves pending props/objects into live arrays, and calls
 * `onTileGenerated(tx, ty)` so the engine spawns enemies only when their chunk generates.
 */
export function materializeTilesInRect(
  d: DungeonFloor,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  onTileGenerated?: (tx: number, ty: number) => void
): number {
  const minX = Math.max(0, Math.floor(x0));
  const minY = Math.max(0, Math.floor(y0));
  const maxX = Math.min(GRID_W - 1, Math.ceil(x1));
  const maxY = Math.min(GRID_H - 1, Math.ceil(y1));

  let newlyGenerated = 0;
  for (let ty = minY; ty <= maxY; ty++) {
    const row = ty * GRID_W;
    for (let tx = minX; tx <= maxX; tx++) {
      const idx = row + tx;
      if (d.generated[idx] === 1) continue;
      d.grid[idx] = d.blueprint[idx];
      d.tileDecor[idx] = ((tx * 73856093) ^ (ty * 19349663) ^ d.decorSeed) & 255;
      d.generated[idx] = 1;
      newlyGenerated++;
      if (onTileGenerated) onTileGenerated(tx, ty);
    }
  }

  if (newlyGenerated > 0) {
    flushPendingEntities(d);
  }
  return newlyGenerated;
}

/** Materializes a circular pocket (e.g. brazier ignition or cartographer map reveal). */
export function materializeCircle(
  d: DungeonFloor,
  wx: number,
  wy: number,
  radiusTiles: number,
  markExplored: boolean,
  onTileGenerated?: (tx: number, ty: number) => void
): number {
  const cx = Math.floor(wx / TILE);
  const cy = Math.floor(wy / TILE);
  const r2 = radiusTiles * radiusTiles;
  const minY = Math.max(0, cy - radiusTiles);
  const maxY = Math.min(GRID_H - 1, cy + radiusTiles);
  const minX = Math.max(0, cx - radiusTiles);
  const maxX = Math.min(GRID_W - 1, cx + radiusTiles);

  let newlyGenerated = 0;
  for (let ty = minY; ty <= maxY; ty++) {
    const dy = ty - cy;
    const row = ty * GRID_W;
    for (let tx = minX; tx <= maxX; tx++) {
      const dx = tx - cx;
      if (dx * dx + dy * dy > r2) continue;
      const idx = row + tx;
      if (d.generated[idx] === 0) {
        d.grid[idx] = d.blueprint[idx];
        d.tileDecor[idx] = ((tx * 73856093) ^ (ty * 19349663) ^ d.decorSeed) & 255;
        d.generated[idx] = 1;
        newlyGenerated++;
        if (onTileGenerated) onTileGenerated(tx, ty);
      }
      if (markExplored) {
        d.explored[idx] = 1;
      }
    }
  }
  if (newlyGenerated > 0) {
    flushPendingEntities(d);
  }
  return newlyGenerated;
}

/**
 * Updates the live `active` simulation zone strictly around the player (leaving previously explored
 * areas frozen in fog-of-war memory until the player returns) and discovers newly reached tiles.
 */
export function updateActiveAndExplore(
  d: DungeonFloor,
  plX: number,
  plY: number,
  activeRadiusTiles: number,
  exploreRadiusTiles: number
): void {
  // Dirty-rect clear previous active box instead of zeroing 153,600 tiles per frame
  if (d.lastActX1 >= d.lastActX0 && d.lastActY1 >= d.lastActY0) {
    for (let ty = d.lastActY0; ty <= d.lastActY1; ty++) {
      const row = ty * GRID_W;
      for (let tx = d.lastActX0; tx <= d.lastActX1; tx++) {
        d.active[row + tx] = 0;
      }
    }
  }

  const cx = Math.floor(plX / TILE);
  const cy = Math.floor(plY / TILE);
  const maxR = Math.max(activeRadiusTiles, exploreRadiusTiles);
  const ar2 = activeRadiusTiles * activeRadiusTiles;
  const er2 = exploreRadiusTiles * exploreRadiusTiles;

  const minY = Math.max(0, cy - maxR);
  const maxY = Math.min(GRID_H - 1, cy + maxR);
  const minX = Math.max(0, cx - maxR);
  const maxX = Math.min(GRID_W - 1, cx + maxR);

  for (let ty = minY; ty <= maxY; ty++) {
    const dy = ty - cy;
    const row = ty * GRID_W;
    for (let tx = minX; tx <= maxX; tx++) {
      const dx = tx - cx;
      const dist2 = dx * dx + dy * dy;
      const idx = row + tx;
      if (d.generated[idx] === 0) continue;
      if (dist2 <= ar2) d.active[idx] = 1;
      if (dist2 <= er2) d.explored[idx] = 1;
    }
  }

  d.lastActX0 = minX;
  d.lastActY0 = minY;
  d.lastActX1 = maxX;
  d.lastActY1 = maxY;
}

export function revealFog(d: DungeonFloor, wx: number, wy: number, radiusTiles = 9): void {
  const cx = Math.floor(wx / TILE);
  const cy = Math.floor(wy / TILE);
  const r2 = radiusTiles * radiusTiles;
  for (let y = Math.max(0, cy - radiusTiles); y <= Math.min(GRID_H - 1, cy + radiusTiles); y++) {
    for (let x = Math.max(0, cx - radiusTiles); x <= Math.min(GRID_W - 1, cx + radiusTiles); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        const idx = y * GRID_W + x;
        if (d.generated[idx] === 1) {
          d.explored[idx] = 1;
        }
      }
    }
  }
}

export function findPath(
  d: DungeonFloor,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  maxIter = 2600
): { x: number; y: number }[] {
  const sx = Math.max(0, Math.min(GRID_W - 1, Math.floor(startX / TILE)));
  const sy = Math.max(0, Math.min(GRID_H - 1, Math.floor(startY / TILE)));
  let gx = Math.max(0, Math.min(GRID_W - 1, Math.floor(goalX / TILE)));
  let gy = Math.max(0, Math.min(GRID_H - 1, Math.floor(goalY / TILE)));

  if (!isWalkable(d, gx, gy)) {
    let bestD = Infinity;
    let bx = gx;
    let by = gy;
    for (let r = 1; r <= 3; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (isWalkable(d, gx + dx, gy + dy)) {
            const dist = dx * dx + dy * dy;
            if (dist < bestD) {
              bestD = dist;
              bx = gx + dx;
              by = gy + dy;
            }
          }
        }
      }
      if (bestD < Infinity) break;
    }
    if (bestD === Infinity) return [];
    gx = bx;
    gy = by;
  }

  if (sx === gx && sy === gy) return [{ x: goalX, y: goalY }];

  const total = GRID_W * GRID_H;
  const gScore = new Float32Array(total).fill(1e9);
  const fScore = new Float32Array(total).fill(1e9);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);

  const startIdx = sy * GRID_W + sx;
  const goalIdx = gy * GRID_W + gx;
  const open: number[] = [startIdx];
  inOpen[startIdx] = 1;
  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(gx - sx, gy - sy);

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [-1, 1, 1.414],
    [1, -1, 1.414],
    [-1, -1, 1.414],
  ];

  let iter = 0;
  while (open.length > 0 && iter < maxIter) {
    iter++;
    let bestPos = 0;
    let current = open[0];
    let bestF = fScore[current];
    for (let i = 1; i < open.length; i++) {
      const idx = open[i];
      if (fScore[idx] < bestF) {
        bestF = fScore[idx];
        current = idx;
        bestPos = i;
      }
    }

    if (current === goalIdx) {
      const path: { x: number; y: number }[] = [];
      let c = current;
      while (c !== -1 && c !== startIdx) {
        const tx = c % GRID_W;
        const ty = Math.floor(c / GRID_W);
        path.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
        c = cameFrom[c];
      }
      path.reverse();
      return path;
    }

    open.splice(bestPos, 1);
    inOpen[current] = 0;
    closed[current] = 1;

    const cx = current % GRID_W;
    const cy = Math.floor(current / GRID_W);

    for (const [dx, dy, cost] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!isWalkable(d, nx, ny)) continue;
      if (dx !== 0 && dy !== 0) {
        if (!isWalkable(d, cx + dx, cy) || !isWalkable(d, cx, cy + dy)) continue;
      }
      const nIdx = ny * GRID_W + nx;
      if (closed[nIdx]) continue;
      const tentativeG = gScore[current] + cost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(gx - nx, gy - ny);
        if (!inOpen[nIdx]) {
          open.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }
  return [];
}
