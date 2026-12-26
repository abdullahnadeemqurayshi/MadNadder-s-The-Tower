import { BOSS_FLOOR, GRID_H, GRID_W, MINIBOSS_FLOOR, NPC_PROFILES, SHOP_FLOORS, TILE } from './constants';
import type {
  Brazier,
  Campfire,
  Chest,
  FloorNpc,
  FloorPuzzle,
  FloorTrap,
  Lever,
  Prop,
  Rarity,
  TrapKind,
} from './types';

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
  isHorde?: boolean;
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
  campfires: Campfire[];
  traps: FloorTrap[];
  puzzles: FloorPuzzle[];
  /** Blueprint entities awaiting generation when their region enters view/lookahead. */
  pendingChests: Chest[];
  pendingLevers: Lever[];
  pendingBraziers: Brazier[];
  pendingNpcs: FloorNpc[];
  pendingProps: Prop[];
  pendingCampfires: Campfire[];
  pendingTraps: FloorTrap[];
  pendingPuzzles: FloorPuzzle[];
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

let activeRng: () => number = Math.random;

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randFloat(): number {
  return activeRng();
}

function randInt(min: number, max: number): number {
  return Math.floor(activeRng() * (max - min + 1)) + min;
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

function carveCorridor(grid: Uint8Array, x1: number, y1: number, x2: number, y2: number, width = 2): void {
  let x = x1;
  let y = y1;
  const horizontalFirst = randFloat() < 0.5;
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

export function generateDungeon(floor: number, seed?: number): DungeonFloor {
  const prevRng = activeRng;
  activeRng = seed !== undefined ? createSeededRng(seed) : Math.random;
  try {
  return generateDungeonInternal(floor);
  } finally {
    activeRng = prevRng;
  }
}

function generateDungeonInternal(floor: number): DungeonFloor {
  const blueprint = new Uint8Array(GRID_W * GRID_H);
  const grid = new Uint8Array(GRID_W * GRID_H);
  const generated = new Uint8Array(GRID_W * GRID_H);
  const explored = new Uint8Array(GRID_W * GRID_H);
  const active = new Uint8Array(GRID_W * GRID_H);
  const tileDecor = new Uint8Array(GRID_W * GRID_H);
  const decorSeed = Math.floor(randFloat() * 0x7fffffff);
  const rooms: Room[] = [];
  const props: Prop[] = [];
  const chests: Chest[] = [];
  const levers: Lever[] = [];
  const braziers: Brazier[] = [];
  const npcs: FloorNpc[] = [];
  const campfires: Campfire[] = [];
  const traps: FloorTrap[] = [];
  const puzzles: FloorPuzzle[] = [];
  const enemySpawns: EnemySpawnPoint[] = [];

  const isMiniBoss = floor === MINIBOSS_FLOOR;
  const isBoss = floor === BOSS_FLOOR;
  const hasMerchant = SHOP_FLOORS.includes(floor);

  if (isBoss || isMiniBoss) {
    // Compact Multi-Wing Boss Cathedral scaled for 220x140 map
    const entry: Room = { x: 12, y: 60, w: 16, h: 20, cx: 20, cy: 70 };
    const cloister: Room = { x: 38, y: 50, w: 28, h: 40, cx: 52, cy: 70 };
    const hall: Room = { x: 76, y: 44, w: 34, h: 52, cx: 93, cy: 70 };
    const northWing: Room = { x: 80, y: 10, w: 26, h: 24, cx: 93, cy: 22 };
    const southWing: Room = { x: 80, y: 106, w: 26, h: 24, cx: 93, cy: 118 };
    const northSanctum: Room = { x: 122, y: 10, w: 26, h: 22, cx: 135, cy: 21 };
    const southSanctum: Room = { x: 122, y: 108, w: 26, h: 22, cx: 135, cy: 119 };
    const arena: Room = { x: 124, y: 36, w: 78, h: 68, cx: 163, cy: 70 };
    rooms.push(entry, cloister, hall, northWing, southWing, northSanctum, southSanctum, arena);

    for (const r of rooms) carveRect(blueprint, r.x, r.y, r.w, r.h, 1);
    // Central gilded processional aisle leading all the way into the throne sanctum
    carveRect(blueprint, 20, 68, 168, 4, 2);
    carveRect(blueprint, arena.cx - 14, arena.cy - 14, 29, 29, 2);
    carveCorridor(blueprint, entry.cx, entry.cy, cloister.cx, cloister.cy, 3);
    carveCorridor(blueprint, cloister.cx, cloister.cy, hall.cx, hall.cy, 3);
    carveCorridor(blueprint, hall.cx, hall.cy, northWing.cx, northWing.cy, 3);
    carveCorridor(blueprint, hall.cx, hall.cy, southWing.cx, southWing.cy, 3);
    carveCorridor(blueprint, northWing.cx, northWing.cy, northSanctum.cx, northSanctum.cy, 2);
    carveCorridor(blueprint, southWing.cx, southWing.cy, southSanctum.cx, southSanctum.cy, 2);
    carveCorridor(blueprint, northSanctum.cx, northSanctum.cy, arena.cx - 18, arena.y + 10, 2);
    carveCorridor(blueprint, southSanctum.cx, southSanctum.cy, arena.cx - 18, arena.y + arena.h - 10, 2);
    carveCorridor(blueprint, hall.cx, hall.cy, arena.x + 10, arena.cy, 3);

    // Sanctum seal levers deep in flanking wings
    levers.push({ id: `lever_${floor}_n`, x: northWing.cx * TILE + 8, y: (northWing.y + 4) * TILE + 8, pulled: false });
    levers.push({ id: `lever_${floor}_s`, x: southWing.cx * TILE + 8, y: (southWing.y + southWing.h - 5) * TILE + 8, pulled: false });

    // Grand braziers illuminating the approach cloister & nave
    braziers.push({ id: `braz_${floor}_0`, x: (cloister.x + 4) * TILE + 8, y: (cloister.y + 4) * TILE + 8, lit: false });
    braziers.push({ id: `braz_${floor}_1`, x: (hall.x + 4) * TILE + 8, y: (hall.y + 4) * TILE + 8, lit: false });
    braziers.push({ id: `braz_${floor}_2`, x: (hall.x + hall.w - 5) * TILE + 8, y: (hall.y + hall.h - 5) * TILE + 8, lit: false });

    // Friendly guide NPC in entry hall & scout in cloister
    const entryNpc = spawnFloorNpc(floor, floor === BOSS_FLOOR ? 5 : 1, (entry.cx + 4) * TILE + 8, (entry.y + 4) * TILE + 8, 0);
    const cloisterNpc = spawnFloorNpc(floor, floor === BOSS_FLOOR ? 2 : 4, (cloister.cx - 4) * TILE + 8, (cloister.cy - 6) * TILE + 8, 1);
    npcs.push(entryNpc, cloisterNpc);
    for (const { npc, room, tag } of [
      { npc: entryNpc, room: entry, tag: 'entry' },
      { npc: cloisterNpc, room: cloister, tag: 'cloister' },
    ]) {
      if (npc.name === 'Sir Bram' && randFloat() < 0.68) {
        chests.push({
          id: `trap_${floor}_bram_${tag}`,
          x: (room.x + 3) * TILE + 8,
          y: (room.y + room.h - 3) * TILE + 8,
          opened: false,
          rarity: 'rare',
          isTrap: true,
          twitchTimer: 1.5 + randFloat() * 2.5,
        });
      }
    }

    // Colonnades & torches inside arena and approach rooms
    const colOffsets: [number, number][] = [
      [arena.x + 12, arena.y + 12],
      [arena.x + 12, arena.y + arena.h - 13],
      [arena.cx - 16, arena.y + 12],
      [arena.cx - 16, arena.y + arena.h - 13],
      [arena.cx + 12, arena.y + 12],
      [arena.cx + 12, arena.y + arena.h - 13],
      [arena.x + arena.w - 13, arena.y + 12],
      [arena.x + arena.w - 13, arena.y + arena.h - 13],
    ];
    for (const [px, py] of colOffsets) {
      props.push({ x: px * TILE + 8, y: py * TILE + 8, kind: 'pillar' });
      props.push({ x: (px - 2) * TILE + 8, y: py * TILE + 8, kind: 'torch' });
    }
    for (let tx = 42; tx <= 62; tx += 10) {
      props.push({ x: tx * TILE + 8, y: 52 * TILE + 8, kind: 'torch' });
      props.push({ x: tx * TILE + 8, y: 88 * TILE + 8, kind: 'torch' });
    }
    for (let tx = 78; tx <= 108; tx += 10) {
      props.push({ x: tx * TILE + 8, y: 46 * TILE + 8, kind: 'torch' });
      props.push({ x: tx * TILE + 8, y: 94 * TILE + 8, kind: 'torch' });
    }

    // Safe Campfire sanctuary in the entry vestibule before the cathedral gauntlet
    campfires.push({
      id: `camp_${floor}_0`,
      x: (entry.cx - 4) * TILE + 8,
      y: (entry.cy - 4) * TILE + 8,
      lit: true,
      usedHeal: false,
    });

    // Cathedral flank puzzle in South Sanctum guarding an extra sealed vault chest
    const bossPuzzleId = `puzzle_${floor}_sanctum`;
    const bossRewardChestId = `chest_${floor}_puzzle_vault`;
    chests.push({
      id: bossRewardChestId,
      x: (southSanctum.cx + 5) * TILE + 8,
      y: southSanctum.cy * TILE + 8,
      opened: false,
      rarity: isBoss ? 'mythic' : 'legendary',
      lockedByPuzzleId: bossPuzzleId,
    });
    puzzles.push({
      id: bossPuzzleId,
      x: (southSanctum.cx - 2) * TILE + 8,
      y: southSanctum.cy * TILE + 8,
      solved: false,
      step: 1,
      resetFlash: 0,
      rewardChestId: bossRewardChestId,
      plates: [
        { id: `${bossPuzzleId}_1`, index: 1, x: (southSanctum.cx - 5) * TILE + 8, y: (southSanctum.cy - 3) * TILE + 8, activated: false, flashTimer: 0 },
        { id: `${bossPuzzleId}_2`, index: 2, x: (southSanctum.cx - 2) * TILE + 8, y: (southSanctum.cy + 3) * TILE + 8, activated: false, flashTimer: 0 },
        { id: `${bossPuzzleId}_3`, index: 3, x: (southSanctum.cx + 1) * TILE + 8, y: (southSanctum.cy - 3) * TILE + 8, activated: false, flashTimer: 0 },
      ],
    });

    // Boss cathedral timed path-covering nave gates (spanning full gilded aisle y 68..71) + hidden wing traps
    const trapKinds: TrapKind[] = ['spike', 'flame', 'void_snare'];
    const naveGateXs = [48, 68, 86, 106];
    let bossTrapIdx = 0;
    naveGateXs.forEach((gx, gIdx) => {
      const kind = trapKinds[(floor + gIdx) % trapKinds.length];
      const phase = (gIdx * 1.15) % 4.4;
      for (let gy = 68; gy <= 71; gy++) {
        traps.push({
          id: `trap_floor_${floor}_${bossTrapIdx++}`,
          x: gx * TILE + 8,
          y: gy * TILE + 8,
          kind,
          phaseOffset: phase,
          state: 'idle',
          timer: 0,
          armed: true,
          hidden: false,
        });
      }
    });
    for (let i = 0; i < 10; i++) {
      const trRoom = i % 2 === 0 ? hall : cloister;
      const offsetY = i < 5 ? -10 : 10;
      traps.push({
        id: `trap_floor_${floor}_${bossTrapIdx++}`,
        x: (trRoom.cx - 8 + (i % 5) * 4) * TILE + 8,
        y: (trRoom.cy + offsetY) * TILE + 8,
        kind: trapKinds[(floor + i) % trapKinds.length],
        phaseOffset: 0,
        state: 'idle',
        timer: 0,
        armed: true,
        hidden: true,
      });
    }

    // Boss spawn
    enemySpawns.push({ x: (arena.cx + 12) * TILE + 8, y: arena.cy * TILE + 8, isBossRoom: true });

    // Evenly spread cathedral garrison guards, nave ambushes & cloister patrols
    const guardCount = isBoss ? 30 : 22;
    for (let i = 0; i < guardCount; i++) {
      const ang = (i / guardCount) * Math.PI * 2;
      const rad = i % 2 === 0 ? (isBoss ? 22 : 18) : (isBoss ? 14 : 11);
      enemySpawns.push({
        x: (arena.cx + 4 + Math.cos(ang) * rad) * TILE + 8,
        y: (arena.cy + Math.sin(ang) * rad * 0.85) * TILE + 8,
        isBossRoom: false,
        isHorde: i % 2 === 0,
      });
    }
    const patrolRooms = [cloister, hall, northWing, southWing, northSanctum, southSanctum];
    for (const pr of patrolRooms) {
      const cnt = isBoss ? 12 : 9;
      for (let i = 0; i < cnt; i++) {
        const ang = (i / cnt) * Math.PI * 2;
        const rx = Math.max(2, Math.floor(pr.w * 0.34));
        const ry = Math.max(2, Math.floor(pr.h * 0.34));
        const sx = Math.max(pr.x + 2, Math.min(pr.x + pr.w - 3, Math.round(pr.cx + Math.cos(ang) * rx)));
        const sy = Math.max(pr.y + 2, Math.min(pr.y + pr.h - 3, Math.round(pr.cy + Math.sin(ang) * ry)));
        enemySpawns.push({
          x: sx * TILE + 8,
          y: sy * TILE + 8,
          isBossRoom: false,
          isHorde: pr === hall || pr === cloister || i % 3 === 0,
        });
      }
    }
    for (let nx = 54; nx <= 118; nx += 10) {
      if (naveGateXs.some((gx) => Math.abs(gx - nx) <= 2)) continue;
      enemySpawns.push({ x: nx * TILE + 8, y: 68 * TILE + 8, isBossRoom: false, isHorde: true });
      enemySpawns.push({ x: (nx + 2) * TILE + 8, y: 71 * TILE + 8, isBossRoom: false, isHorde: false });
    }

    chests.push({ id: `chest_${floor}_real`, x: (arena.x + arena.w - 6) * TILE + 8, y: (arena.y + 6) * TILE + 8, opened: false, rarity: isBoss ? 'mythic' : 'legendary' });
    chests.push({ id: `chest_${floor}_real2`, x: (arena.x + 6) * TILE + 8, y: (arena.y + 6) * TILE + 8, opened: false, rarity: 'epic' });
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
      stairsX: (arena.x + arena.w - 7) * TILE + 8,
      stairsY: arena.cy * TILE + 8,
      merchantX: null,
      merchantY: null,
      chests: [],
      levers: [],
      braziers: [],
      npcs: [],
      props: [],
      campfires: [],
      traps: [],
      puzzles: [],
      pendingChests: chests,
      pendingLevers: levers,
      pendingBraziers: braziers,
      pendingNpcs: npcs,
      pendingProps: props,
      pendingCampfires: campfires,
      pendingTraps: traps,
      pendingPuzzles: puzzles,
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

  // Compact, punchy labyrinth (26–44 rooms across 220×140 tiles = 30,800 tiles)
  const targetRooms = Math.min(44, 24 + floor * 2);
  let attempts = 0;
  while (rooms.length < targetRooms && attempts < 2400) {
    attempts++;
    const w = randInt(10, 20);
    const h = randInt(8, 14);
    const x = randInt(4, GRID_W - w - 5);
    const y = randInt(4, GRID_H - h - 5);
    const overlaps = rooms.some(
      (r) => x < r.x + r.w + 3 && x + w + 3 > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y
    );
    if (overlaps) continue;
    const room: Room = { x, y, w, h, cx: Math.floor(x + w / 2), cy: Math.floor(y + h / 2) };
    rooms.push(room);
    carveRect(blueprint, x, y, w, h, 1);
    if (w >= 12 && h >= 10 && randFloat() < 0.58) {
      carveRect(blueprint, x + 2, y + 2, w - 4, h - 4, 2);
    }
  }

  if (rooms.length < 6) {
    const fallback: Room[] = [
      { x: 10, y: 56, w: 14, h: 12, cx: 17, cy: 62 },
      { x: 42, y: 20, w: 16, h: 12, cx: 50, cy: 26 },
      { x: 46, y: 92, w: 16, h: 12, cx: 54, cy: 98 },
      { x: 88, y: 58, w: 18, h: 14, cx: 97, cy: 65 },
      { x: 132, y: 24, w: 16, h: 14, cx: 140, cy: 31 },
      { x: 166, y: 84, w: 18, h: 14, cx: 175, cy: 91 },
    ];
    for (const r of fallback) {
      rooms.push(r);
      carveRect(blueprint, r.x, r.y, r.w, r.h, 1);
    }
  }

  // Spanning tree + maze-like shortcut loops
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
    carveCorridor(blueprint, rooms[bestA].cx, rooms[bestA].cy, rooms[bestB].cx, rooms[bestB].cy, 3);
    connected.add(bestB);
  }
  for (let i = 0; i < Math.min(14, Math.floor(rooms.length / 3)); i++) {
    const a = rooms[randInt(0, rooms.length - 1)];
    const b = rooms[randInt(0, rooms.length - 1)];
    if (a !== b) carveCorridor(blueprint, a.cx, a.cy, b.cx, b.cy, 2);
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
    if (idx > 0 && randFloat() < 0.85) {
      props.push({ x: (r.x + 2) * TILE + 8, y: (r.y + r.h - 2) * TILE + 8, kind: 'crate', hp: 1 });
      if (randFloat() < 0.55) {
        props.push({ x: (r.x + 3) * TILE + 8, y: (r.y + r.h - 2) * TILE + 8, kind: 'crate', hp: 1 });
      }
    }
    if (randFloat() < 0.72) {
      props.push({
        x: randInt(r.x + 2, r.x + r.w - 3) * TILE + 8,
        y: randInt(r.y + 2, r.y + r.h - 3) * TILE + 8,
        kind: 'bones',
      });
    }
  });

  const otherRooms = rooms.filter((r) => r !== startRoom);

  // Real treasure chests (6–8) across the labyrinth
  const realChestCount = Math.min(otherRooms.length, floor >= 5 ? 8 : 6);
  for (let i = 0; i < realChestCount; i++) {
    const r = otherRooms[Math.floor((i * otherRooms.length) / realChestCount)];
    const roll = randFloat();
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

  // Objective levers (2–3 spread across wings)
  const leverCandidates = otherRooms.filter((r) => r !== farRoom);
  const leverCount = Math.min(leverCandidates.length, floor === 1 ? 2 : 3);
  for (let i = 0; i < leverCount; i++) {
    const r = leverCandidates[Math.floor((i * leverCandidates.length) / Math.max(1, leverCount))];
    levers.push({ id: `lever_${floor}_${i}`, x: r.cx * TILE + 8, y: (r.y + 2) * TILE + 8, pulled: false });
  }

  // Ancient Braziers to ignite (up to 4 per floor)
  const brazierTarget = Math.min(4, leverCandidates.length);
  for (let i = 0; i < brazierTarget; i++) {
    const r = leverCandidates[Math.floor((i * leverCandidates.length) / brazierTarget + 2) % leverCandidates.length];
    braziers.push({ id: `braz_${floor}_${i}`, x: (r.x + r.w - 3) * TILE + 8, y: (r.y + r.h - 3) * TILE + 8, lit: false });
  }

  // Interactable floor NPCs (1 near start room + 1–3 across wings)
  const placedNpcs: { npc: FloorNpc; room: Room }[] = [];
  const startNpc = spawnFloorNpc(floor, (floor - 1) * 2, (startRoom.x + startRoom.w - 3) * TILE + 8, (startRoom.y + 3) * TILE + 8, 0);
  npcs.push(startNpc);
  placedNpcs.push({ npc: startNpc, room: startRoom });
  const npcCount = Math.min(4, 2 + (floor >= 4 ? 1 : 0) + (floor >= 7 ? 1 : 0));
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
    if (npc.name === 'Sir Bram' && randFloat() < 0.68) {
      chests.push({
        id: `trap_${floor}_bram_${idx}`,
        x: (room.x + 2) * TILE + 8,
        y: (room.y + 2) * TILE + 8,
        opened: false,
        rarity: 'rare',
        isTrap: true,
        twitchTimer: 1.5 + randFloat() * 2.5,
      });
    }
  });

  // ── Safe Camp Sanctuary Room (1 peaceful room per floor with Campfire save point) ──
  const campCandidates = rooms
    .filter((r) => r !== startRoom && r !== farRoom)
    .sort(
      (a, b) =>
        Math.hypot(a.cx - startRoom.cx, a.cy - startRoom.cy) -
        Math.hypot(b.cx - startRoom.cx, b.cy - startRoom.cy)
    );
  // Pick a nearby sanctuary on Floor 1 (index 0 or 1), mid-distance on deeper floors
  const campRoom =
    campCandidates.length > 0
      ? campCandidates[Math.min(campCandidates.length - 1, floor === 1 ? 0 : Math.min(2, Math.floor(campCandidates.length / 4)))]
      : startRoom;

  if (campRoom !== startRoom) {
    // Strip center pillars/crates/bones from the camp room so it feels open & restful
    for (let i = props.length - 1; i >= 0; i--) {
      const p = props[i];
      if (p.kind !== 'torch' && Math.hypot(p.x - (campRoom.cx * TILE + 8), p.y - (campRoom.cy * TILE + 8)) < 60) {
        props.splice(i, 1);
      }
    }
  }
  const campX = (campRoom === startRoom ? startRoom.cx - 3 : campRoom.cx) * TILE + 8;
  const campY = (campRoom === startRoom ? startRoom.cy - 2 : campRoom.cy) * TILE + 8;
  campfires.push({
    id: `camp_${floor}_0`,
    x: campX,
    y: campY,
    lit: true,
    usedHeal: false,
  });

  // ── Rune Seal Puzzles (1–2 per floor, guarding locked bonus vaults) ──
  const puzzleCandidates = otherRooms.filter((r) => r !== farRoom && r !== campRoom && r.w >= 12 && r.h >= 10);
  const puzzleCount = Math.min(puzzleCandidates.length, floor >= 4 ? 2 : 1);
  const puzzleRooms = new Set<Room>();
  for (let i = 0; i < puzzleCount; i++) {
    const pr = puzzleCandidates[Math.floor(((i + 1) * puzzleCandidates.length) / (puzzleCount + 1))];
    if (!pr || puzzleRooms.has(pr)) continue;
    puzzleRooms.add(pr);
    const pid = `puzzle_${floor}_${i}`;
    const rewardChestId = `chest_${floor}_puzzle_${i}`;
    const chestX = (pr.cx + 3) * TILE + 8;
    const chestY = pr.cy * TILE + 8;
    chests.push({
      id: rewardChestId,
      x: chestX,
      y: chestY,
      opened: false,
      rarity: floor >= 6 ? 'legendary' : floor >= 3 ? 'epic' : 'rare',
      lockedByPuzzleId: pid,
    });
    const p1x = (pr.cx - 3) * TILE + 8;
    const p1y = (pr.cy - 2) * TILE + 8;
    const p2x = (pr.cx - 1) * TILE + 8;
    const p2y = (pr.cy + 2) * TILE + 8;
    const p3x = (pr.cx + 1) * TILE + 8;
    const p3y = (pr.cy - 2) * TILE + 8;
    puzzles.push({
      id: pid,
      x: pr.cx * TILE + 8,
      y: pr.cy * TILE + 8,
      solved: false,
      step: 1,
      resetFlash: 0,
      rewardChestId,
      plates: [
        { id: `${pid}_1`, index: 1, x: p1x, y: p1y, activated: false, flashTimer: 0 },
        { id: `${pid}_2`, index: 2, x: p2x, y: p2y, activated: false, flashTimer: 0 },
        { id: `${pid}_3`, index: 3, x: p3x, y: p3y, activated: false, flashTimer: 0 },
      ],
    });
  }

  // ── Traps: 1) Visible Synchronized Timed Path Traps spanning entire corridors ──
  // ──        2) Hidden Floor Traps disguised as normal floor tiles inside rooms ──
  const trapKinds: TrapKind[] = ['spike', 'flame', 'void_snare'];
  let trapsPlaced = 0;
  const inAnyRoom = (tx: number, ty: number, pad = 2) =>
    rooms.some((r) => tx >= r.x - pad && tx < r.x + r.w + pad && ty >= r.y - pad && ty < r.y + r.h + pad);

  const barrierCenters: { tx: number; ty: number }[] = [];
  const maxBarriers = Math.min(10, 4 + floor);

  for (let ty = 6; ty < GRID_H - 8 && barrierCenters.length < maxBarriers; ty += 1) {
    for (let tx = 6; tx < GRID_W - 8 && barrierCenters.length < maxBarriers; tx += 1) {
      if (blueprint[ty * GRID_W + tx] === 0 || inAnyRoom(tx, ty, 3)) continue;

      // Case A: Horizontal corridor (walls cleanly frame top & bottom)
      if (blueprint[(ty - 1) * GRID_W + tx] === 0) {
        let yEnd = ty;
        while (yEnd < GRID_H - 2 && blueprint[yEnd * GRID_W + tx] > 0 && yEnd - ty <= 4) yEnd++;
        const span = yEnd - ty;
        if (span >= 2 && span <= 4 && blueprint[yEnd * GRID_W + tx] === 0) {
          const midY = Math.floor((ty + yEnd) / 2);
          const openHoriz =
            blueprint[midY * GRID_W + (tx - 1)] > 0 &&
            blueprint[midY * GRID_W + (tx + 1)] > 0 &&
            blueprint[midY * GRID_W + (tx - 2)] > 0 &&
            blueprint[midY * GRID_W + (tx + 2)] > 0;
          const allOut = !inAnyRoom(tx, ty, 2) && !inAnyRoom(tx, yEnd - 1, 2);
          const spaced = barrierCenters.every((b) => Math.hypot(tx - b.tx, midY - b.ty) >= 14);
          if (openHoriz && allOut && spaced) {
            barrierCenters.push({ tx, ty: midY });
            const kind = trapKinds[(barrierCenters.length + floor) % trapKinds.length];
            const phase = (barrierCenters.length * 1.13) % 4.4;
            for (let y = ty; y < yEnd; y++) {
              traps.push({
                id: `trap_path_${floor}_${trapsPlaced++}`,
                x: tx * TILE + 8,
                y: y * TILE + 8,
                kind,
                phaseOffset: phase,
                state: 'idle',
                timer: 0,
                armed: true,
                hidden: false,
              });
            }
            continue;
          }
        }
      }

      // Case B: Vertical corridor (walls cleanly frame left & right)
      if (blueprint[ty * GRID_W + (tx - 1)] === 0) {
        let xEnd = tx;
        while (xEnd < GRID_W - 2 && blueprint[ty * GRID_W + xEnd] > 0 && xEnd - tx <= 4) xEnd++;
        const span = xEnd - tx;
        if (span >= 2 && span <= 4 && blueprint[ty * GRID_W + xEnd] === 0) {
          const midX = Math.floor((tx + xEnd) / 2);
          const openVert =
            blueprint[(ty - 1) * GRID_W + midX] > 0 &&
            blueprint[(ty + 1) * GRID_W + midX] > 0 &&
            blueprint[(ty - 2) * GRID_W + midX] > 0 &&
            blueprint[(ty + 2) * GRID_W + midX] > 0;
          const allOut = !inAnyRoom(tx, ty, 2) && !inAnyRoom(xEnd - 1, ty, 2);
          const spaced = barrierCenters.every((b) => Math.hypot(midX - b.tx, ty - b.ty) >= 14);
          if (openVert && allOut && spaced) {
            barrierCenters.push({ tx: midX, ty });
            const kind = trapKinds[(barrierCenters.length + floor) % trapKinds.length];
            const phase = (barrierCenters.length * 1.13) % 4.4;
            for (let x = tx; x < xEnd; x++) {
              traps.push({
                id: `trap_path_${floor}_${trapsPlaced++}`,
                x: x * TILE + 8,
                y: ty * TILE + 8,
                kind,
                phaseOffset: phase,
                state: 'idle',
                timer: 0,
                armed: true,
                hidden: false,
              });
            }
          }
        }
      }
    }
  }

  // Hidden traps inside rooms (completely invisible normal-looking tiles until stepped on)
  const trapCandidates = otherRooms.filter((r) => r !== campRoom && !puzzleRooms.has(r));
  const targetHiddenTraps = Math.min(22, 10 + floor);
  let hiddenPlaced = 0;
  let trapTries = 0;
  while (hiddenPlaced < targetHiddenTraps && trapCandidates.length > 0 && trapTries < 220) {
    trapTries++;
    const trRoom = trapCandidates[(trapTries * 5 + floor) % trapCandidates.length];
    if (trRoom.w < 8 || trRoom.h < 8) continue;
    const tx = randInt(trRoom.x + 3, trRoom.x + trRoom.w - 4) * TILE + 8;
    const ty = randInt(trRoom.y + 3, trRoom.y + trRoom.h - 4) * TILE + 8;
    if (trRoom === farRoom && Math.hypot(tx - farRoom.cx * TILE, ty - farRoom.cy * TILE) < 42) continue;
    const tooClose =
      chests.some((c) => Math.hypot(c.x - tx, c.y - ty) < 32) ||
      levers.some((l) => Math.hypot(l.x - tx, l.y - ty) < 28) ||
      braziers.some((b) => Math.hypot(b.x - tx, b.y - ty) < 28) ||
      npcs.some((n) => Math.hypot(n.x - tx, n.y - ty) < 32) ||
      props.some((p) => Math.hypot(p.x - tx, p.y - ty) < 24) ||
      traps.some((tr) => Math.hypot(tr.x - tx, tr.y - ty) < 38);
    if (tooClose) continue;
    traps.push({
      id: `trap_hidden_${floor}_${trapsPlaced++}`,
      x: tx,
      y: ty,
      kind: trapKinds[(hiddenPlaced + floor) % trapKinds.length],
      phaseOffset: 0,
      state: 'idle',
      timer: 0,
      armed: true,
      hidden: true,
    });
    hiddenPlaced++;
  }

  // ── Evenly Distributed Room Patrols + Corridor Ambushes + Horde Rooms ──
  // 1) Guarantee every non-safe room has active enemies spread across quadrants so zero rooms feel empty
  const combatRooms = rooms.filter((r) => r !== startRoom && r !== campRoom);
  for (const r of combatRooms) {
    const baseCount = Math.min(5, Math.max(3, Math.floor((r.w * r.h) / 48) + (floor >= 4 ? 1 : 0)));
    for (let i = 0; i < baseCount; i++) {
      const ang = (i / baseCount) * Math.PI * 2 + (r.cx + r.cy) * 0.17;
      const rx = Math.max(1.5, r.w * 0.28);
      const ry = Math.max(1.5, r.h * 0.28);
      const tx = Math.max(r.x + 2, Math.min(r.x + r.w - 3, Math.round(r.cx + Math.cos(ang) * rx)));
      const ty = Math.max(r.y + 2, Math.min(r.y + r.h - 3, Math.round(r.cy + Math.sin(ang) * ry)));
      const sx = tx * TILE + 8;
      const sy = ty * TILE + 8;
      if (r === farRoom && Math.hypot(sx - farRoom.cx * TILE, sy - farRoom.cy * TILE) < 26) continue;
      enemySpawns.push({ x: sx, y: sy, isBossRoom: false, isHorde: false });
    }
  }

  // 2) Corridor ambush/patrol squads so hallways between rooms stay lively
  const corridorSquads: { tx: number; ty: number }[] = [];
  const maxCorridorSquads = Math.min(28, 12 + floor * 2);
  for (let ty = 6; ty < GRID_H - 6 && corridorSquads.length < maxCorridorSquads; ty += 2) {
    for (let tx = 6; tx < GRID_W - 6 && corridorSquads.length < maxCorridorSquads; tx += 2) {
      if (blueprint[ty * GRID_W + tx] === 0) continue;
      if (inAnyRoom(tx, ty, 1)) continue;
      const cx = tx * TILE + 8;
      const cy = ty * TILE + 8;
      // Keep hallways near spawn/camp safe & avoid spawning directly on visible trap tiles
      if (Math.hypot(tx - startRoom.cx, ty - startRoom.cy) < 12) continue;
      if (Math.hypot(tx - campRoom.cx, ty - campRoom.cy) < 10) continue;
      if (traps.some((tr) => !tr.hidden && Math.hypot(tr.x - cx, tr.y - cy) < 28)) continue;
      if (!corridorSquads.every((s) => Math.hypot(s.tx - tx, s.ty - ty) >= 11)) continue;
      corridorSquads.push({ tx, ty });
      enemySpawns.push({ x: cx, y: cy, isBossRoom: false, isHorde: false });
      if (randFloat() < 0.45 + floor * 0.04) {
        const ox = blueprint[ty * GRID_W + (tx + 1)] > 0 ? tx + 1 : tx;
        const oy = ox === tx && blueprint[(ty + 1) * GRID_W + tx] > 0 ? ty + 1 : ty;
        enemySpawns.push({ x: ox * TILE + 8, y: oy * TILE + 8, isBossRoom: false, isHorde: false });
      }
    }
  }

  // 3) Themed Horde Rooms spread evenly across the map
  const hordeCandidates = combatRooms.filter((r) => r.w >= 11 && r.h >= 9);
  const hordeRoomCount = Math.min(hordeCandidates.length, 3 + Math.floor(floor * 0.7));
  const hordePacks = ['carrion_rat', 'bone_hound', 'skeleton', 'goblin', 'cinder_imp'];
  for (let h = 0; h < hordeRoomCount; h++) {
    const hr = hordeCandidates[Math.floor(((h + 1) * hordeCandidates.length) / (hordeRoomCount + 1))];
    if (!hr) continue;
    const packSize = Math.min(12, 7 + Math.floor(floor * 0.5));
    const dominantKind = hordePacks[(floor + h) % hordePacks.length];
    for (let k = 0; k < packSize; k++) {
      const ang = (k / packSize) * Math.PI * 2;
      const rad = 14 + (k % 3) * 12;
      const hx = Math.max((hr.x + 2) * TILE + 8, Math.min((hr.x + hr.w - 3) * TILE + 8, hr.cx * TILE + 8 + Math.cos(ang) * rad));
      const hy = Math.max((hr.y + 2) * TILE + 8, Math.min((hr.y + hr.h - 3) * TILE + 8, hr.cy * TILE + 8 + Math.sin(ang) * rad));
      enemySpawns.push({
        x: hx,
        y: hy,
        isBossRoom: false,
        isHorde: true,
        templateId: k % 4 === 0 ? undefined : dominantKind,
      });
    }
  }

  // 4) Evenly top up across all non-safe rooms for steady action density
  const totalEnemies = Math.min(340, 150 + floor * 20);
  let placed = enemySpawns.length;
  for (let pass = 0; pass < 14 && placed < totalEnemies; pass++) {
    for (const r of combatRooms) {
      if (placed >= totalEnemies) break;
      const sx = randInt(r.x + 2, r.x + r.w - 3) * TILE + 8;
      const sy = randInt(r.y + 2, r.y + r.h - 3) * TILE + 8;
      if (Math.hypot(sx - farRoom.cx * TILE, sy - farRoom.cy * TILE) < 24 && r === farRoom && pass === 0) continue;
      enemySpawns.push({ x: sx, y: sy, isBossRoom: false, isHorde: false });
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
    campfires: [],
    traps: [],
    puzzles: [],
    pendingChests: chests,
    pendingLevers: levers,
    pendingBraziers: braziers,
    pendingNpcs: npcs,
    pendingProps: props,
    pendingCampfires: campfires,
    pendingTraps: traps,
    pendingPuzzles: puzzles,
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
  moveReady(d.pendingCampfires, d.campfires);
  moveReady(d.pendingTraps, d.traps);
  moveReady(d.pendingPuzzles, d.puzzles);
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
