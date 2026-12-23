import type { ClassId, SkillNode, SkillNodeKind, StatBlock } from './types';

export interface PoEClusterRing {
  id: string;
  cx: number;
  cy: number;
  r: number;
  color: string;
  label?: string;
  kind: 'wheel' | 'bridge' | 'crown';
}

export interface PoETreeMeta {
  nodes: SkillNode[];
  clusters: PoEClusterRing[];
  edges: { a: string; b: string; isRing?: boolean }[];
}

const SECTOR_ANGLES = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]; // Top, Bottom-Right, Bottom-Left
const BISECTOR_ANGLES = [-Math.PI / 6, Math.PI / 2, (-5 * Math.PI) / 6]; // Top-Right, Bottom, Top-Left

const CLASS_BRANCH_COLORS: Record<ClassId, [string, string, string]> = {
  warrior: ['#65c991', '#eb6759', '#f2bd57'],
  mage: ['#ff8052', '#6ec4ff', '#bd82ff'],
  rogue: ['#ff687c', '#63d97b', '#a89dff'],
};

function polarLocal(angle: number, lx: number, ly: number): { x: number; y: number } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: Math.round(lx * c - ly * s),
    y: Math.round(lx * s + ly * c),
  };
}

function makeTags(name: string, branch: string, stats: StatBlock, kind: SkillNodeKind, extra?: string[]): string[] {
  const t = new Set<string>();
  name.toLowerCase().split(/\s+/).forEach((w) => t.add(w));
  t.add(branch.toLowerCase());
  t.add(kind);
  if (stats.maxHp) { t.add('hp'); t.add('life'); t.add('health'); }
  if (stats.maxMana) { t.add('energy'); t.add('mana'); }
  if (stats.manaRegen) { t.add('energy'); t.add('regen'); t.add('mana'); }
  if (stats.damage) { t.add('damage'); t.add('dmg'); t.add('attack'); t.add('weapon'); }
  if (stats.spellPower) { t.add('spell'); t.add('power'); t.add('magic'); }
  if (stats.armor) { t.add('armor'); t.add('defence'); t.add('defense'); }
  if (stats.critChance) { t.add('crit'); t.add('critical'); }
  if (stats.attackSpeed) { t.add('speed'); t.add('attack'); }
  if (stats.moveSpeed) { t.add('speed'); t.add('move'); t.add('movement'); }
  if (stats.lifesteal) { t.add('lifesteal'); t.add('leech'); t.add('drain'); }
  if (stats.cdr) { t.add('cdr'); t.add('cooldown'); }
  if (stats.dodge) { t.add('dodge'); t.add('evasion'); }
  if (extra) extra.forEach((x) => t.add(x.toLowerCase()));
  return [...t];
}

interface NodeDraft {
  id: string;
  branch: string;
  branchIndex: number;
  tier: number;
  kind: SkillNodeKind;
  name: string;
  description: string;
  maxRank: number;
  statsPerRank: StatBlock;
  iconKey: string;
  unlockAbilityId?: string;
  specialText?: string;
  localX: number;
  localY: number;
  angle: number;
  clusterId?: string;
  extraTags?: string[];
}

function finalizeTree(
  classId: ClassId,
  originName: string,
  originIcon: string,
  sectorNames: [string, string, string],
  bridgeNames: [string, string, string],
  drafts: NodeDraft[],
  rawEdges: [string, string, boolean?][],
): PoETreeMeta {
  const bCols = CLASS_BRANCH_COLORS[classId];
  const origin: SkillNode = {
    id: `${classId[0]}_origin`,
    branch: 'Origin',
    branchIndex: 0,
    tier: 0,
    kind: 'origin',
    name: originName,
    description: 'Class starting heart of the passive constellation. All three starting highways branch from here.',
    maxRank: 0,
    statsPerRank: {},
    iconKey: originIcon,
    x: 0,
    y: 0,
    links: [],
    tags: ['origin', 'start', classId],
  };

  const nodes: SkillNode[] = [origin];
  const byId = new Map<string, SkillNode>();
  byId.set(origin.id, origin);

  for (const d of drafts) {
    const pos = polarLocal(d.angle, d.localX, d.localY);
    const node: SkillNode = {
      id: d.id,
      branch: d.branch,
      branchIndex: d.branchIndex,
      tier: d.tier,
      kind: d.kind,
      name: d.name,
      description: d.description,
      maxRank: d.maxRank,
      statsPerRank: d.statsPerRank,
      iconKey: d.iconKey,
      unlockAbilityId: d.unlockAbilityId,
      specialText: d.specialText,
      x: pos.x,
      y: pos.y,
      links: [],
      clusterId: d.clusterId,
      tags: makeTags(d.name, d.branch, d.statsPerRank, d.kind, d.unlockAbilityId ? ['skill', 'active', ...(d.extraTags ?? [])] : d.extraTags),
    };
    nodes.push(node);
    byId.set(node.id, node);
  }

  // Deduplicate & build strictly bidirectional adjacency lists
  const edgeSeen = new Set<string>();
  const edges: { a: string; b: string; isRing?: boolean }[] = [];
  for (const [a, b, isRing] of rawEdges) {
    if (!byId.has(a) || !byId.has(b) || a === b) continue;
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (edgeSeen.has(key)) continue;
    edgeSeen.add(key);
    byId.get(a)!.links!.push(b);
    byId.get(b)!.links!.push(a);
    edges.push({ a, b, isRing });
  }

  // Compute antique brass wheel / bridge / crown ring metadata
  const clusters: PoEClusterRing[] = [];
  for (let s = 0; s < 3; s++) {
    const ang = SECTOR_ANGLES[s];
    const wheelCenter = polarLocal(ang, 342, 0);
    clusters.push({
      id: `${classId}_wheel_${s}`,
      cx: wheelCenter.x,
      cy: wheelCenter.y,
      r: 122,
      color: bCols[s],
      label: sectorNames[s],
      kind: 'wheel',
    });
    const crownCenter = polarLocal(ang, 596, 0);
    clusters.push({
      id: `${classId}_crown_${s}`,
      cx: crownCenter.x,
      cy: crownCenter.y,
      r: 82,
      color: bCols[s],
      kind: 'crown',
    });
  }
  for (let b = 0; b < 3; b++) {
    const ang = BISECTOR_ANGLES[b];
    const bridgeCenter = polarLocal(ang, 368, 0);
    clusters.push({
      id: `${classId}_bridge_${b}`,
      cx: bridgeCenter.x,
      cy: bridgeCenter.y,
      r: 88,
      color: '#c9a66b',
      label: bridgeNames[b],
      kind: 'bridge',
    });
  }

  return { nodes, clusters, edges };
}

// Helper to stamp a full 14-node PoE sector (highway + circular wheel + outer keystone crown)
interface SectorSpec {
  prefix: string;
  branch: string;
  branchIndex: number;
  angle: number;
  icons: { main: string; alt: string; skill: string; keystone: string };
  h1: [string, string, StatBlock, string?]; // [id, name, stats, desc?]
  h2: [string, string, StatBlock, string?];
  wl1: [string, string, StatBlock];
  wl2: [string, string, StatBlock];
  wln: [string, string, StatBlock];
  wr1: [string, string, StatBlock];
  wr2: [string, string, StatBlock];
  wrn: [string, string, StatBlock];
  hub: [string, string, StatBlock, string?, string?, number?]; // id, name, stats, unlockAbilityId?, specialText?, maxRank?
  tip: [string, string, StatBlock, string?, string?, number?];
  ostem: [string, string, StatBlock];
  ol: [string, string, StatBlock, string?, string?, number?];
  or: [string, string, StatBlock, string?, string?, number?];
  keystone: [string, string, StatBlock, string, string?, string?]; // id, name, stats, desc, unlockAbilityId?, specialText?
}

function statDesc(stats: StatBlock): string {
  const parts: string[] = [];
  if (stats.maxHp) parts.push(`+${stats.maxHp} Max HP`);
  if (stats.maxMana) parts.push(`+${stats.maxMana} Max Energy`);
  if (stats.damage) parts.push(`+${stats.damage} DMG`);
  if (stats.spellPower) parts.push(`+${stats.spellPower} Spell Power`);
  if (stats.armor) parts.push(`+${stats.armor} Armor`);
  if (stats.critChance) parts.push(`+${Math.round(stats.critChance * 100)}% Crit`);
  if (stats.attackSpeed) parts.push(`+${Math.round(stats.attackSpeed * 100)}% Atk Speed`);
  if (stats.moveSpeed) parts.push(`+${stats.moveSpeed} Move Speed`);
  if (stats.lifesteal) parts.push(`+${Math.round(stats.lifesteal * 100)}% Lifesteal`);
  if (stats.manaRegen) parts.push(`+${stats.manaRegen} Energy Regen`);
  if (stats.cdr) parts.push(`+${Math.round(stats.cdr * 100)}% CDR`);
  if (stats.dodge) parts.push(`+${Math.round(stats.dodge * 100)}% Dodge`);
  return parts.join(', ') + '.';
}

function buildSector(classPrefix: string, s: SectorSpec): { drafts: NodeDraft[]; edges: [string, string, boolean?][]; anchors: { h2: string; wl1: string; wr1: string; wln: string; wrn: string; key: string } } {
  const cidW = `${classPrefix}_wheel_${s.branchIndex}`;
  const cidC = `${classPrefix}_crown_${s.branchIndex}`;
  const mk = (
    id: string,
    kind: SkillNodeKind,
    tier: number,
    name: string,
    stats: StatBlock,
    lx: number,
    ly: number,
    iconKey: string,
    clusterId?: string,
    opts?: { desc?: string; maxRank?: number; unlockAbilityId?: string; specialText?: string; extraTags?: string[] },
  ): NodeDraft => ({
    id,
    branch: s.branch,
    branchIndex: s.branchIndex,
    tier,
    kind,
    name,
    description: opts?.desc ?? statDesc(stats),
    maxRank: opts?.maxRank ?? 1,
    statsPerRank: stats,
    iconKey,
    unlockAbilityId: opts?.unlockAbilityId,
    specialText: opts?.specialText,
    localX: lx,
    localY: ly,
    angle: s.angle,
    clusterId,
    extraTags: opts?.extraTags,
  });

  const drafts: NodeDraft[] = [
    mk(s.h1[0], 'small', 0, s.h1[1], s.h1[2], 112, 0, s.icons.main, undefined, { desc: s.h1[3] }),
    mk(s.h2[0], 'small', 0, s.h2[1], s.h2[2], 204, 0, s.icons.alt, undefined, { desc: s.h2[3] }),
    // Circular passive wheel
    mk(s.wl1[0], 'small', 1, s.wl1[1], s.wl1[2], 266, -98, s.icons.main, cidW),
    mk(s.wl2[0], 'small', 2, s.wl2[1], s.wl2[2], 368, -106, s.icons.alt, cidW),
    mk(s.wln[0], 'notable', 2, s.wln[1], s.wln[2], 454, -76, s.icons.main, cidW),
    mk(s.wr1[0], 'small', 1, s.wr1[1], s.wr1[2], 266, 98, s.icons.alt, cidW),
    mk(s.wr2[0], 'small', 2, s.wr2[1], s.wr2[2], 368, 106, s.icons.main, cidW),
    mk(s.wrn[0], 'notable', 2, s.wrn[1], s.wrn[2], 454, 76, s.icons.alt, cidW),
    mk(s.hub[0], s.hub[3] ? 'ability' : 'notable', 1, s.hub[1], s.hub[2], 324, 0, s.hub[3] ? s.icons.skill : s.icons.main, cidW, {
      unlockAbilityId: s.hub[3],
      specialText: s.hub[4],
      maxRank: s.hub[5] ?? 1,
      desc: s.hub[3] ? `Unlocks ${s.hub[1]} active skill (drag to hotbar) and grants ${statDesc(s.hub[2])}` : undefined,
    }),
    mk(s.tip[0], s.tip[3] ? 'ability' : 'notable', 2, s.tip[1], s.tip[2], 438, 0, s.tip[3] ? s.icons.skill : s.icons.alt, cidW, {
      unlockAbilityId: s.tip[3],
      specialText: s.tip[4],
      maxRank: s.tip[5] ?? 1,
      desc: s.tip[3] ? `Unlocks ${s.tip[1]} active skill (drag to hotbar) and grants ${statDesc(s.tip[2])}` : undefined,
    }),
    // Outer Keystone Crown
    mk(s.ostem[0], 'small', 3, s.ostem[1], s.ostem[2], 534, 0, s.icons.main, cidC),
    mk(s.ol[0], s.ol[3] ? 'ability' : 'notable', 3, s.ol[1], s.ol[2], 582, -80, s.ol[3] ? s.icons.skill : s.icons.alt, cidC, {
      unlockAbilityId: s.ol[3],
      specialText: s.ol[4],
      maxRank: s.ol[5] ?? 1,
      desc: s.ol[3] ? `Unlocks ${s.ol[1]} active skill (drag to hotbar) and grants ${statDesc(s.ol[2])}` : undefined,
    }),
    mk(s.or[0], s.or[3] ? 'ability' : 'notable', 3, s.or[1], s.or[2], 582, 80, s.or[3] ? s.icons.skill : s.icons.main, cidC, {
      unlockAbilityId: s.or[3],
      specialText: s.or[4],
      maxRank: s.or[5] ?? 1,
      desc: s.or[3] ? `Unlocks ${s.or[1]} active skill (drag to hotbar) and grants ${statDesc(s.or[2])}` : undefined,
    }),
    mk(s.keystone[0], 'keystone', 4, s.keystone[1], s.keystone[2], 666, 0, s.keystone[4] ? s.icons.skill : s.icons.keystone, cidC, {
      desc: s.keystone[3],
      unlockAbilityId: s.keystone[4],
      specialText: s.keystone[5],
      extraTags: ['keystone', 'capstone'],
    }),
  ];

  const edges: [string, string, boolean?][] = [
    [`${classPrefix}_origin`, s.h1[0]],
    [s.h1[0], s.h2[0]],
    [s.h2[0], s.wl1[0]],
    [s.h2[0], s.wr1[0]],
    [s.h2[0], s.hub[0]],
    [s.wl1[0], s.wl2[0]],
    [s.wl2[0], s.hub[0]],
    [s.wl2[0], s.wln[0]],
    [s.wln[0], s.tip[0]],
    [s.wr1[0], s.wr2[0]],
    [s.wr2[0], s.hub[0]],
    [s.wr2[0], s.wrn[0]],
    [s.wrn[0], s.tip[0]],
    [s.hub[0], s.tip[0]],
    [s.tip[0], s.ostem[0]],
    [s.ostem[0], s.ol[0]],
    [s.ostem[0], s.or[0]],
    [s.ol[0], s.keystone[0]],
    [s.or[0], s.keystone[0]],
  ];

  return {
    drafts,
    edges,
    anchors: { h2: s.h2[0], wl1: s.wl1[0], wr1: s.wr1[0], wln: s.wln[0], wrn: s.wrn[0], key: s.keystone[0] },
  };
}

interface BridgeSpec {
  idPrefix: string;
  branch: string;
  angle: number;
  icon: string;
  inNode: [string, StatBlock];
  leftNode: [string, StatBlock];
  rightNode: [string, StatBlock];
  midNode: [string, StatBlock];
  outNode: [string, StatBlock];
}

function buildBridge(
  classPrefix: string,
  bIdx: number,
  spec: BridgeSpec,
  leftAnchor: { h2: string; wr1: string; wrn: string },
  rightAnchor: { h2: string; wl1: string; wln: string },
): { drafts: NodeDraft[]; edges: [string, string, boolean?][]; outId: string } {
  const cid = `${classPrefix}_bridge_${bIdx}`;
  const mk = (suf: string, kind: SkillNodeKind, name: string, stats: StatBlock, lx: number, ly: number): NodeDraft => ({
    id: `${spec.idPrefix}_${suf}`,
    branch: spec.branch,
    branchIndex: 3,
    tier: kind === 'notable' ? 2 : 1,
    kind,
    name,
    description: statDesc(stats),
    maxRank: 1,
    statsPerRank: stats,
    iconKey: spec.icon,
    localX: lx,
    localY: ly,
    angle: spec.angle,
    clusterId: cid,
    extraTags: ['bridge', 'hybrid'],
  });

  const drafts: NodeDraft[] = [
    mk('in', 'small', spec.inNode[0], spec.inNode[1], 212, 0),
    mk('l', 'small', spec.leftNode[0], spec.leftNode[1], 332, -80),
    mk('r', 'small', spec.rightNode[0], spec.rightNode[1], 332, 80),
    mk('mid', 'notable', spec.midNode[0], spec.midNode[1], 368, 0),
    mk('out', 'notable', spec.outNode[0], spec.outNode[1], 492, 0),
  ];

  const p = spec.idPrefix;
  const edges: [string, string, boolean?][] = [
    // Inner hexagonal ring highways connecting both adjacent sector forks
    [leftAnchor.h2, `${p}_in`, true],
    [`${p}_in`, rightAnchor.h2, true],
    // Bridge diamond cluster
    [`${p}_in`, `${p}_l`],
    [`${p}_in`, `${p}_r`],
    [`${p}_l`, `${p}_mid`],
    [`${p}_r`, `${p}_mid`],
    [`${p}_l`, `${p}_out`],
    [`${p}_r`, `${p}_out`],
    [`${p}_mid`, `${p}_out`],
    // Connect laterally into BOTH neighboring passive wheels!
    [leftAnchor.wr1, `${p}_l`, true],
    [`${p}_r`, rightAnchor.wl1, true],
    [leftAnchor.wrn, `${p}_out`, true],
    [`${p}_out`, rightAnchor.wln, true],
  ];

  return { drafts, edges, outId: `${p}_out` };
}

// ---------- WARRIOR: The Citadel Web ----------
function buildWarriorTree(): PoETreeMeta {
  const s0 = buildSector('w', {
    prefix: 'w_b',
    branch: 'Bulwark',
    branchIndex: 0,
    angle: SECTOR_ANGLES[0],
    icons: { main: 'icon_shield', alt: 'icon_warcry', skill: 'icon_shield', keystone: 'icon_shield' },
    h1: ['w_b1', 'Iron Skin', { maxHp: 24, armor: 3 }],
    h2: ['w_b_s1', 'Tempered Frame', { maxHp: 18, armor: 2 }],
    wl1: ['w_b_s2', 'Guard Stance', { armor: 3 }],
    wl2: ['w_b_s3', 'Stone Sinew', { maxHp: 26 }],
    wln: ['w_b3', 'Stoic Guard', { armor: 6, dodge: 0.06 }],
    wr1: ['w_b_s4', 'Riveted Mail', { maxHp: 22 }],
    wr2: ['w_b_s5', 'Brace', { armor: 3, dodge: 0.03 }],
    wrn: ['w_b_n1', 'Bulwark Discipline', { maxHp: 45, armor: 5 }],
    hub: ['w_b2', 'Shield Bash', { armor: 3 }, 'shield_bash', 'Unlocks Active Skill · 18 Energy', 1],
    tip: ['w_b4', 'Aegis Pulse', { maxHp: 38, armor: 3 }, 'iron_bulwark', 'Unlocks Active Skill · 24 Energy', 1],
    ostem: ['w_b_s6', 'Citadel Vow', { maxHp: 32, armor: 4 }],
    ol: ['w_b_n2', 'Unbreakable', { maxHp: 55, armor: 6 }],
    or: ['w_b_n3', 'Vampiric Plate', { armor: 4, lifesteal: 0.06 }],
    keystone: ['w_b5', 'Bastion Soul', { maxHp: 120, armor: 14, lifesteal: 0.07 }, 'KEYSTONE: Become an immovable wall. Grants +120 Max HP, +14 Armor, and +7% Lifesteal.'],
  });

  const s1 = buildSector('w', {
    prefix: 'w_r',
    branch: 'Berserker',
    branchIndex: 1,
    angle: SECTOR_ANGLES[1],
    icons: { main: 'icon_whirlwind', alt: 'icon_quake', skill: 'icon_quake', keystone: 'icon_whirlwind' },
    h1: ['w_r1', 'Heavy Edge', { damage: 6, critChance: 0.03 }],
    h2: ['w_r_s1', 'Brutal Grip', { damage: 5 }],
    wl1: ['w_r_s2', 'Serrated Steel', { critChance: 0.04 }],
    wl2: ['w_r_s3', 'Frenzied Swing', { attackSpeed: 0.1 }],
    wln: ['w_r2', 'Blood Rush', { attackSpeed: 0.14, lifesteal: 0.05 }],
    wr1: ['w_r_s4', 'Cleaver Weight', { damage: 6 }],
    wr2: ['w_r_s5', 'Crimson Vein', { lifesteal: 0.03 }],
    wrn: ['w_r4', 'Ruin Cleaver', { damage: 12, critChance: 0.07 }],
    hub: ['w_r3', 'Earthsplitter', { damage: 6 }, 'earthsplitter', 'Unlocks Active Skill · 30 Energy', 1],
    tip: ['w_r_n1', 'Savage Momentum', { damage: 9, attackSpeed: 0.12 }],
    ostem: ['w_r_s6', 'Executioner’s Arc', { damage: 7, critChance: 0.04 }],
    ol: ['w_r_n2', 'Butcher’s Grace', { damage: 10, lifesteal: 0.05 }],
    or: ['w_r_n3', 'Sunder Strike', { damage: 11, critChance: 0.06 }],
    keystone: ['w_r5', 'Titan Cleave', { damage: 22, critChance: 0.12, attackSpeed: 0.1 }, 'KEYSTONE: Unlocks Titan Cleave capstone skill and grants +22 DMG, +12% Crit, +10% Attack Speed.', 'titan_cleave', 'Unlocks Capstone Skill · 36 Energy'],
  });

  const s2 = buildSector('w', {
    prefix: 'w_l',
    branch: 'Warlord',
    branchIndex: 2,
    angle: SECTOR_ANGLES[2],
    icons: { main: 'icon_warcry', alt: 'icon_quake', skill: 'icon_warcry', keystone: 'icon_shield' },
    h1: ['w_l1', 'Vanguard Pace', { moveSpeed: 10, maxMana: 18 }],
    h2: ['w_l_s1', 'Iron Lungs', { manaRegen: 2, maxMana: 14 }],
    wl1: ['w_l_s2', 'Field Drill', { attackSpeed: 0.08 }],
    wl2: ['w_l_s3', 'Swift March', { moveSpeed: 12 }],
    wln: ['w_l3', 'Battle Cadence', { cdr: 0.1, manaRegen: 4 }],
    wr1: ['w_l_s4', 'Commanding Voice', { maxMana: 20 }],
    wr2: ['w_l_s5', 'Disciplined Breath', { cdr: 0.06 }],
    wrn: ['w_l4', 'Tactical Surge', { damage: 8, maxMana: 34, attackSpeed: 0.08 }],
    hub: ['w_l2', 'War Cry', { manaRegen: 3 }, 'war_cry', 'Unlocks Active Skill · 22 Energy', 1],
    tip: ['w_l_n1', 'Marshal’s Banner', { damage: 8, armor: 4, moveSpeed: 10 }],
    ostem: ['w_l_s6', 'Relentless Tempo', { cdr: 0.06, manaRegen: 3 }],
    ol: ['w_l_n2', 'Gilded Reserve', { maxMana: 42, cdr: 0.07 }],
    or: ['w_l_n3', 'Veteran’s Poise', { maxHp: 48, moveSpeed: 12 }],
    keystone: ['w_l5', 'Crownbreaker', { damage: 18, maxHp: 75, cdr: 0.12 }, 'KEYSTONE: Master of battle rhythm. Grants +18 DMG, +75 Max HP, and +12% Cooldown Reduction.'],
  });

  const b0 = buildBridge('w', 0, {
    idPrefix: 'w_br0',
    branch: 'Juggernaut',
    angle: BISECTOR_ANGLES[0],
    icon: 'icon_shield',
    inNode: ['Crusher’s Brace', { maxHp: 18, damage: 4 }],
    leftNode: ['Spiked Pauldrons', { armor: 4, damage: 3 }],
    rightNode: ['Redline Guard', { maxHp: 22, lifesteal: 0.02 }],
    midNode: ['Siegebreaker', { damage: 9, armor: 6, maxHp: 35 }],
    outNode: ['Iron Wrath', { damage: 12, maxHp: 45, lifesteal: 0.04 }],
  }, s0.anchors, s1.anchors);

  const b1 = buildBridge('w', 1, {
    idPrefix: 'w_br1',
    branch: 'Champion',
    angle: BISECTOR_ANGLES[1],
    icon: 'icon_whirlwind',
    inNode: ['Skirmisher’s Step', { moveSpeed: 8, attackSpeed: 0.06 }],
    leftNode: ['Momentum Strike', { damage: 5, manaRegen: 2 }],
    rightNode: ['Blade Rhythm', { critChance: 0.04, cdr: 0.04 }],
    midNode: ['Storm Vanguard', { damage: 8, attackSpeed: 0.12, cdr: 0.07 }],
    outNode: ['Apex Striker', { damage: 13, critChance: 0.07, manaRegen: 4 }],
  }, s1.anchors, s2.anchors);

  const b2 = buildBridge('w', 2, {
    idPrefix: 'w_br2',
    branch: 'Sentinel',
    angle: BISECTOR_ANGLES[2],
    icon: 'icon_warcry',
    inNode: ['Steadfast Oath', { maxHp: 20, maxMana: 15 }],
    leftNode: ['Aegis Tempo', { armor: 3, cdr: 0.04 }],
    rightNode: ['Warden’s Stride', { dodge: 0.04, moveSpeed: 10 }],
    midNode: ['Oathkeeper', { maxHp: 42, armor: 6, cdr: 0.06 }],
    outNode: ['Tower Sovereign', { maxHp: 60, maxMana: 36, armor: 7 }],
  }, s2.anchors, s0.anchors);

  const outerRing: [string, string, boolean][] = [
    [s0.anchors.key, s1.anchors.key, true],
    [s1.anchors.key, s2.anchors.key, true],
    [s2.anchors.key, s0.anchors.key, true],
  ];

  return finalizeTree(
    'warrior',
    'Citadel Heart',
    'icon_shield',
    ['Bulwark', 'Berserker', 'Warlord'],
    ['Juggernaut', 'Champion', 'Sentinel'],
    [...s0.drafts, ...s1.drafts, ...s2.drafts, ...b0.drafts, ...b1.drafts, ...b2.drafts],
    [...s0.edges, ...s1.edges, ...s2.edges, ...b0.edges, ...b1.edges, ...b2.edges, ...outerRing],
  );
}

// ---------- MAGE: The Astrolabe Web ----------
function buildMageTree(): PoETreeMeta {
  const s0 = buildSector('m', {
    prefix: 'm_p',
    branch: 'Pyromancy',
    branchIndex: 0,
    angle: SECTOR_ANGLES[0],
    icons: { main: 'icon_fireball', alt: 'icon_meteor', skill: 'icon_meteor', keystone: 'icon_fireball' },
    h1: ['m_p1', 'Kindled Focus', { spellPower: 7 }],
    h2: ['m_p_s1', 'Ember Spark', { spellPower: 5, critChance: 0.03 }],
    wl1: ['m_p_s2', 'Seared Rune', { spellPower: 6 }],
    wl2: ['m_p_s3', 'Combustion', { critChance: 0.05 }],
    wln: ['m_p2', 'Cinder Heart', { critChance: 0.07, spellPower: 9 }],
    wr1: ['m_p_s4', 'Brimstone Wick', { maxMana: 20 }],
    wr2: ['m_p_s5', 'Heat Haze', { spellPower: 6, cdr: 0.04 }],
    wrn: ['m_p4', 'Solar Surge', { spellPower: 14, critChance: 0.08 }],
    hub: ['m_p3', 'Meteor Shard', { spellPower: 8 }, 'meteor_shard', 'Unlocks Active Skill · 38 Energy', 1],
    tip: ['m_p_n1', 'Pyre Conduit', { spellPower: 12, manaRegen: 3 }],
    ostem: ['m_p_s6', 'Ignite Core', { spellPower: 8, critChance: 0.04 }],
    ol: ['m_p_n2', 'Sunflare', { spellPower: 15, cdr: 0.06 }],
    or: ['m_p_n3', 'Ashborn Crit', { critChance: 0.09, spellPower: 9 }],
    keystone: ['m_p5', 'Solar Sovereign', { spellPower: 28, critChance: 0.1, cdr: 0.1 }, 'KEYSTONE: Channel blinding solar fire. Grants +28 Spell Power, +10% Crit, and +10% CDR.'],
  });

  const s1 = buildSector('m', {
    prefix: 'm_c',
    branch: 'Cryomancy',
    branchIndex: 1,
    angle: SECTOR_ANGLES[1],
    icons: { main: 'icon_frost', alt: 'icon_frost', skill: 'icon_frost', keystone: 'icon_frost' },
    h1: ['m_c1', 'Rime Ward', { maxHp: 22, armor: 3 }],
    h2: ['m_c_s1', 'Permafrost', { maxHp: 18, armor: 2 }],
    wl1: ['m_c_s2', 'Frost Shell', { armor: 3 }],
    wl2: ['m_c_s3', 'Ice Step', { dodge: 0.04 }],
    wln: ['m_c3', 'Glacial Veins', { cdr: 0.09, dodge: 0.06 }],
    wr1: ['m_c_s4', 'Hoarfrost Edge', { spellPower: 5 }],
    wr2: ['m_c_s5', 'Chill Guard', { maxHp: 24 }],
    wrn: ['m_c_n1', 'Cryo Mastery', { spellPower: 10, maxHp: 38, armor: 4 }],
    hub: ['m_c2', 'Frost Nova', { armor: 3 }, 'frost_nova', 'Unlocks Active Skill · 20 Energy', 1],
    tip: ['m_c4', 'Glacial Lance', { spellPower: 9 }, 'glacial_lance', 'Unlocks Active Skill · 22 Energy', 1],
    ostem: ['m_c_s6', 'Sleet Veil', { maxHp: 28, dodge: 0.04 }],
    ol: ['m_c_n2', 'Frozen Bastion', { maxHp: 52, armor: 6 }],
    or: ['m_c_n3', 'Shatter Siphon', { spellPower: 10, lifesteal: 0.06 }],
    keystone: ['m_c5', 'Winter Shroud', { maxHp: 95, armor: 10, lifesteal: 0.08 }, 'KEYSTONE: Entomb yourself in crystalline frost. +95 Max HP, +10 Armor, and +8% Lifesteal.'],
  });

  const s2 = buildSector('m', {
    prefix: 'm_a',
    branch: 'Aether',
    branchIndex: 2,
    angle: SECTOR_ANGLES[2],
    icons: { main: 'icon_blink', alt: 'icon_fireball', skill: 'icon_blink', keystone: 'icon_blink' },
    h1: ['m_a1', 'Deep Well', { maxMana: 30, manaRegen: 3 }],
    h2: ['m_a_s1', 'Ley Siphon', { manaRegen: 3 }],
    wl1: ['m_a_s2', 'Arcane Pulse', { attackSpeed: 0.1 }],
    wl2: ['m_a_s3', 'Phase Stride', { moveSpeed: 12 }],
    wln: ['m_a3', 'Quickening', { attackSpeed: 0.15, moveSpeed: 14 }],
    wr1: ['m_a_s4', 'Mana Reservoir', { maxMana: 28 }],
    wr2: ['m_a_s5', 'Echoing Cast', { cdr: 0.06 }],
    wrn: ['m_a_n1', 'Void Harmonic', { maxMana: 45, spellPower: 10, manaRegen: 4 }],
    hub: ['m_a2', 'Arcane Blink', { moveSpeed: 10 }, 'arcane_blink', 'Unlocks Active Skill · 16 Energy', 1],
    tip: ['m_a4', 'Aether Storm', { manaRegen: 5, spellPower: 8 }, 'void_nova', 'Unlocks Capstone Skill · 34 Energy', 1],
    ostem: ['m_a_s6', 'Starlight Flow', { manaRegen: 4, cdr: 0.05 }],
    ol: ['m_a_n2', 'Spellweave', { attackSpeed: 0.12, spellPower: 11 }],
    or: ['m_a_n3', 'Astral Font', { maxMana: 60, manaRegen: 5 }],
    keystone: ['m_a5', 'Archmage Conduit', { spellPower: 20, maxMana: 80, cdr: 0.12 }, 'KEYSTONE: Boundless arcane velocity. Grants +20 Spell Power, +80 Max Energy, and +12% CDR.'],
  });

  const b0 = buildBridge('m', 0, {
    idPrefix: 'm_br0',
    branch: 'Thermal',
    angle: BISECTOR_ANGLES[0],
    icon: 'icon_fireball',
    inNode: ['Frostfire Core', { spellPower: 5, maxHp: 14 }],
    leftNode: ['Vapor Shield', { armor: 3, critChance: 0.03 }],
    rightNode: ['Thermal Shock', { spellPower: 6, cdr: 0.04 }],
    midNode: ['Rimelord Flame', { spellPower: 11, maxHp: 32, critChance: 0.05 }],
    outNode: ['Eclipse Ward', { spellPower: 14, armor: 5, lifesteal: 0.04 }],
  }, s0.anchors, s1.anchors);

  const b1 = buildBridge('m', 1, {
    idPrefix: 'm_br1',
    branch: 'Stasis',
    angle: BISECTOR_ANGLES[1],
    icon: 'icon_frost',
    inNode: ['Chill Current', { maxMana: 20, dodge: 0.03 }],
    leftNode: ['Glacial Step', { moveSpeed: 10, armor: 2 }],
    rightNode: ['Mana Frost', { maxMana: 24, manaRegen: 2 }],
    midNode: ['Timefreeze', { cdr: 0.09, dodge: 0.06, manaRegen: 3 }],
    outNode: ['Zero Horizon', { maxHp: 45, maxMana: 42, cdr: 0.08 }],
  }, s1.anchors, s2.anchors);

  const b2 = buildBridge('m', 2, {
    idPrefix: 'm_br2',
    branch: 'Empyrean',
    angle: BISECTOR_ANGLES[2],
    icon: 'icon_blink',
    inNode: ['Arcane Spark', { spellPower: 5, manaRegen: 2 }],
    leftNode: ['Warp Flare', { critChance: 0.04, moveSpeed: 8 }],
    rightNode: ['Comet Echo', { attackSpeed: 0.08, spellPower: 5 }],
    midNode: ['Starfire', { spellPower: 12, attackSpeed: 0.12, critChance: 0.05 }],
    outNode: ['Supernova', { spellPower: 18, maxMana: 40, cdr: 0.06 }],
  }, s2.anchors, s0.anchors);

  const outerRing: [string, string, boolean][] = [
    [s0.anchors.key, s1.anchors.key, true],
    [s1.anchors.key, s2.anchors.key, true],
    [s2.anchors.key, s0.anchors.key, true],
  ];

  return finalizeTree(
    'mage',
    'Astrolabe Core',
    'icon_fireball',
    ['Pyromancy', 'Cryomancy', 'Aether'],
    ['Thermal', 'Stasis', 'Empyrean'],
    [...s0.drafts, ...s1.drafts, ...s2.drafts, ...b0.drafts, ...b1.drafts, ...b2.drafts],
    [...s0.edges, ...s1.edges, ...s2.edges, ...b0.edges, ...b1.edges, ...b2.edges, ...outerRing],
  );
}

// ---------- ROGUE: The Whisper Web ----------
function buildRogueTree(): PoETreeMeta {
  const s0 = buildSector('r', {
    prefix: 'r_a',
    branch: 'Assassination',
    branchIndex: 0,
    angle: SECTOR_ANGLES[0],
    icons: { main: 'icon_execute', alt: 'icon_dash', skill: 'icon_execute', keystone: 'icon_execute' },
    h1: ['r_a1', 'Keen Edge', { critChance: 0.05, damage: 4 }],
    h2: ['r_a_s1', 'Honed Point', { damage: 5 }],
    wl1: ['r_a_s2', 'Razor Rhythm', { attackSpeed: 0.1 }],
    wl2: ['r_a_s3', 'Vital Spot', { critChance: 0.05 }],
    wln: ['r_a2', 'Twin Tempo', { attackSpeed: 0.18, damage: 6 }],
    wr1: ['r_a_s4', 'Quick Draw', { moveSpeed: 10 }],
    wr2: ['r_a_s5', 'Predator Eye', { critChance: 0.05, damage: 3 }],
    wrn: ['r_a4', 'Silent Verdict', { damage: 13, critChance: 0.09 }],
    hub: ['r_a3', 'Execute', { critChance: 0.06 }, 'execute', 'Unlocks Active Skill · 28 Energy', 1],
    tip: ['r_a_n1', 'Deadly Precision', { damage: 10, attackSpeed: 0.12 }],
    ostem: ['r_a_s6', 'Backstab', { damage: 7, critChance: 0.05 }],
    ol: ['r_a_n2', 'Crimson Fang', { damage: 12, lifesteal: 0.05 }],
    or: ['r_a_n3', 'Lethal Tempo', { attackSpeed: 0.16, critChance: 0.06 }],
    keystone: ['r_a5', 'Phantom Blitz', { damage: 22, critChance: 0.1, lifesteal: 0.07 }, 'KEYSTONE: Unlocks Phantom Blitz capstone skill and grants +22 DMG, +10% Crit, +7% Lifesteal.', 'phantom_flurry', 'Unlocks Capstone Skill · 34 Energy'],
  });

  const s1 = buildSector('r', {
    prefix: 'r_v',
    branch: 'Venom',
    branchIndex: 1,
    angle: SECTOR_ANGLES[1],
    icons: { main: 'icon_venom', alt: 'icon_smoke', skill: 'icon_venom', keystone: 'icon_venom' },
    h1: ['r_v1', 'Toxic Coating', { spellPower: 6, damage: 3 }],
    h2: ['r_v_s1', 'Viper Oil', { spellPower: 5 }],
    wl1: ['r_v_s2', 'Leech Gland', { lifesteal: 0.03 }],
    wl2: ['r_v_s3', 'Seeping Mist', { maxMana: 20 }],
    wln: ['r_v3', 'Siphoning Fang', { lifesteal: 0.07, maxMana: 28 }],
    wr1: ['r_v_s4', 'Blight Needle', { spellPower: 6 }],
    wr2: ['r_v_s5', 'Rot Tempo', { cdr: 0.05 }],
    wrn: ['r_v_n1', 'Toxicology', { spellPower: 12, cdr: 0.06 }],
    hub: ['r_v2', 'Poison Fan', { spellPower: 5 }, 'poison_fan', 'Unlocks Active Skill · 18 Energy', 1],
    tip: ['r_v4', 'Plague Ring', { spellPower: 8 }, 'venom_spiral', 'Unlocks Active Skill · 26 Energy', 1],
    ostem: ['r_v_s6', 'Corrosive Coil', { spellPower: 7, lifesteal: 0.03 }],
    ol: ['r_v_n2', 'Miasma Well', { maxMana: 42, manaRegen: 4 }],
    or: ['r_v_n3', 'Necrotic Bite', { spellPower: 12, lifesteal: 0.05 }],
    keystone: ['r_v5', 'Plague Artisan', { spellPower: 22, lifesteal: 0.1, cdr: 0.1 }, 'KEYSTONE: Distill sovereign toxins. Grants +22 Spell Power, +10% Lifesteal, and +10% CDR.'],
  });

  const s2 = buildSector('r', {
    prefix: 'r_s',
    branch: 'Shadow',
    branchIndex: 2,
    angle: SECTOR_ANGLES[2],
    icons: { main: 'icon_dash', alt: 'icon_smoke', skill: 'icon_smoke', keystone: 'icon_dash' },
    h1: ['r_s1', 'Light Footing', { moveSpeed: 12, dodge: 0.05 }],
    h2: ['r_s_s1', 'Silent Step', { dodge: 0.04 }],
    wl1: ['r_s_s2', 'Mist Cloak', { maxHp: 20 }],
    wl2: ['r_s_s3', 'Blurred Silhouette', { cdr: 0.05 }],
    wln: ['r_s3', 'Veiled Reflex', { cdr: 0.1, maxHp: 34 }],
    wr1: ['r_s_s4', 'Night Sprint', { moveSpeed: 14 }],
    wr2: ['r_s_s5', 'Shadow Breath', { maxMana: 24 }],
    wrn: ['r_s4', 'Night Energy', { maxMana: 42, manaRegen: 6 }],
    hub: ['r_s2', 'Smoke Veil', { maxHp: 26 }, 'smoke_veil', 'Unlocks Active Skill · 22 Energy', 1],
    tip: ['r_s_n1', 'Umbral Grace', { dodge: 0.08, maxHp: 32, moveSpeed: 10 }],
    ostem: ['r_s_s6', 'Fade Away', { dodge: 0.05, manaRegen: 3 }],
    ol: ['r_s_n2', 'Shroud Barrier', { maxHp: 50, armor: 5 }],
    or: ['r_s_n3', 'Blink Mastery', { cdr: 0.08, moveSpeed: 14 }],
    keystone: ['r_s5', 'Phantom Step', { dodge: 0.14, moveSpeed: 20, maxHp: 64 }, 'KEYSTONE: Slip between blades like smoke. Grants +14% Dodge, +20 Move Speed, and +64 Max HP.'],
  });

  const b0 = buildBridge('r', 0, {
    idPrefix: 'r_br0',
    branch: 'Hemlock',
    angle: BISECTOR_ANGLES[0],
    icon: 'icon_venom',
    inNode: ['Coated Dirk', { damage: 4, spellPower: 4 }],
    leftNode: ['Venom Edge', { critChance: 0.04, spellPower: 4 }],
    rightNode: ['Siphon Cut', { damage: 4, lifesteal: 0.03 }],
    midNode: ['Nightshade', { damage: 9, spellPower: 9, lifesteal: 0.04 }],
    outNode: ['Cobra Strike', { damage: 12, critChance: 0.07, spellPower: 8 }],
  }, s0.anchors, s1.anchors);

  const b1 = buildBridge('r', 1, {
    idPrefix: 'r_br1',
    branch: 'Viper',
    angle: BISECTOR_ANGLES[1],
    icon: 'icon_smoke',
    inNode: ['Spore Veil', { dodge: 0.04, maxMana: 16 }],
    leftNode: ['Cloud Walk', { moveSpeed: 10, lifesteal: 0.02 }],
    rightNode: ['Toxic Fog', { spellPower: 5, cdr: 0.04 }],
    midNode: ['Fogstalker', { dodge: 0.07, spellPower: 10, manaRegen: 3 }],
    outNode: ['Ghost Plague', { maxHp: 42, dodge: 0.08, cdr: 0.07 }],
  }, s1.anchors, s2.anchors);

  const b2 = buildBridge('r', 2, {
    idPrefix: 'r_br2',
    branch: 'Reaper',
    angle: BISECTOR_ANGLES[2],
    icon: 'icon_dash',
    inNode: ['Shadow Lunge', { damage: 4, moveSpeed: 9 }],
    leftNode: ['Flash Step', { attackSpeed: 0.09, dodge: 0.03 }],
    rightNode: ['Quiet Kill', { critChance: 0.05, cdr: 0.03 }],
    midNode: ['Mirage Blade', { damage: 10, attackSpeed: 0.12, dodge: 0.05 }],
    outNode: ['Dusk Assassin', { damage: 14, critChance: 0.08, moveSpeed: 14 }],
  }, s2.anchors, s0.anchors);

  const outerRing: [string, string, boolean][] = [
    [s0.anchors.key, s1.anchors.key, true],
    [s1.anchors.key, s2.anchors.key, true],
    [s2.anchors.key, s0.anchors.key, true],
  ];

  return finalizeTree(
    'rogue',
    'Whisper Heart',
    'icon_execute',
    ['Assassination', 'Venom', 'Shadow'],
    ['Hemlock', 'Viper', 'Reaper'],
    [...s0.drafts, ...s1.drafts, ...s2.drafts, ...b0.drafts, ...b1.drafts, ...b2.drafts],
    [...s0.edges, ...s1.edges, ...s2.edges, ...b0.edges, ...b1.edges, ...b2.edges, ...outerRing],
  );
}

export const POE_TREE_META: Record<ClassId, PoETreeMeta> = {
  warrior: buildWarriorTree(),
  mage: buildMageTree(),
  rogue: buildRogueTree(),
};

export const SKILL_TREES: Record<ClassId, SkillNode[]> = {
  warrior: POE_TREE_META.warrior.nodes,
  mage: POE_TREE_META.mage.nodes,
  rogue: POE_TREE_META.rogue.nodes,
};

export function isSkillNodeAllocated(node: SkillNode, skillRanks: Record<string, number>): boolean {
  return node.kind === 'origin' || (skillRanks[node.id] ?? 0) > 0;
}

export function isSkillNodeAdjacentAllocated(
  node: SkillNode,
  byId: Map<string, SkillNode>,
  skillRanks: Record<string, number>,
): boolean {
  if (node.kind === 'origin') return true;
  if (node.links && node.links.length > 0) {
    return node.links.some((lid) => {
      const nb = byId.get(lid);
      return !!nb && isSkillNodeAllocated(nb, skillRanks);
    });
  }
  const reqMet = !node.requires || (skillRanks[node.requires] ?? 0) > 0;
  const altMet = !!(node.requiresAlt && (skillRanks[node.requiresAlt] ?? 0) > 0);
  return reqMet || altMet;
}

// Shortest unallocated path from any allocated node (or Origin) to targetId — pure PoE path preview & click-to-path!
export function computeShortestSkillPath(
  nodes: SkillNode[],
  skillRanks: Record<string, number>,
  targetId: string,
): string[] {
  const byId = new Map<string, SkillNode>();
  nodes.forEach((n) => byId.set(n.id, n));
  const target = byId.get(targetId);
  if (!target || target.kind === 'origin') return [];
  if ((skillRanks[target.id] ?? 0) > 0) return [];

  const queue: string[] = [];
  const parent = new Map<string, string | null>();
  const visited = new Set<string>();

  for (const n of nodes) {
    if (isSkillNodeAllocated(n, skillRanks)) {
      queue.push(n.id);
      visited.add(n.id);
      parent.set(n.id, null);
    }
  }

  let found = false;
  let head = 0;
  while (head < queue.length) {
    const curId = queue[head++];
    if (curId === targetId) {
      found = true;
      break;
    }
    const cur = byId.get(curId);
    if (!cur?.links) continue;
    for (const lid of cur.links) {
      if (visited.has(lid)) continue;
      visited.add(lid);
      parent.set(lid, curId);
      queue.push(lid);
    }
  }

  if (!found) return [];
  const path: string[] = [];
  let trace: string | null = targetId;
  while (trace !== null) {
    const n = byId.get(trace);
    if (!n || isSkillNodeAllocated(n, skillRanks)) break;
    path.push(trace);
    trace = parent.get(trace) ?? null;
  }
  path.reverse();
  return path;
}

// Check if refunding a single allocated node leaves every remaining allocated node connected to Origin
export function canRefundSkillNode(
  nodes: SkillNode[],
  skillRanks: Record<string, number>,
  removeId: string,
): boolean {
  const target = nodes.find((n) => n.id === removeId);
  if (!target || target.kind === 'origin') return false;
  if ((skillRanks[removeId] ?? 0) <= 0) return false;
  const remaining = new Set<string>();
  let originId = '';
  for (const n of nodes) {
    if (n.kind === 'origin') originId = n.id;
    else if (n.id !== removeId && (skillRanks[n.id] ?? 0) > 0) remaining.add(n.id);
  }
  if (remaining.size === 0) return true;
  const byId = new Map<string, SkillNode>();
  nodes.forEach((n) => byId.set(n.id, n));

  const seen = new Set<string>([originId]);
  const q: string[] = [originId];
  while (q.length > 0) {
    const cur = byId.get(q.shift()!);
    if (!cur?.links) continue;
    for (const lid of cur.links) {
      if (seen.has(lid)) continue;
      if (remaining.has(lid)) {
        seen.add(lid);
        q.push(lid);
      }
    }
  }
  for (const id of remaining) {
    if (!seen.has(id)) return false;
  }
  return true;
}
