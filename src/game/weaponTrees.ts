import type { AbilityDef, Item, SkillNode, SkillNodeKind, StatAllocKey, StatBlock, WeaponTreeId } from './types';
import type { PoEClusterRing, PoETreeMeta } from './poeTrees';

export const ALL_WEAPON_TREE_IDS: WeaponTreeId[] = [
  'greatsword',
  'sword',
  'polearm',
  'mace',
  'dagger',
  'staff',
  'wand',
  'bow',
  'crossbow',
  'shield',
  'unarmed',
];

export const STAT_ALLOC_KEYS: StatAllocKey[] = [
  'vitality',
  'might',
  'arcana',
  'guard',
  'agility',
  'precision',
  'spirit',
];

export const STAT_ALLOC_META: Record<
  StatAllocKey,
  { label: string; shortLabel: string; desc: string; color: string; stats: StatBlock }
> = {
  vitality: {
    label: 'Vitality',
    shortLabel: 'VIT',
    desc: '+14 Max HP',
    color: '#e66a78',
    stats: { maxHp: 14 },
  },
  might: {
    label: 'Might',
    shortLabel: 'MGT',
    desc: '+2.5 Weapon Damage',
    color: '#f29e52',
    stats: { damage: 2.5 },
  },
  arcana: {
    label: 'Arcana',
    shortLabel: 'ARC',
    desc: '+2.5 Spell Power · +8 Max Energy',
    color: '#8e8aff',
    stats: { spellPower: 2.5, maxMana: 8 },
  },
  guard: {
    label: 'Guard',
    shortLabel: 'GRD',
    desc: '+2 Armor · +4 Max HP',
    color: '#d9c082',
    stats: { armor: 2, maxHp: 4 },
  },
  agility: {
    label: 'Agility',
    shortLabel: 'AGI',
    desc: '+4% Atk Speed · +3 Move Speed',
    color: '#65d999',
    stats: { attackSpeed: 0.04, moveSpeed: 3 },
  },
  precision: {
    label: 'Precision',
    shortLabel: 'PRC',
    desc: '+2% Crit · +2% Dodge',
    color: '#ffd662',
    stats: { critChance: 0.02, dodge: 0.02 },
  },
  spirit: {
    label: 'Spirit',
    shortLabel: 'SPR',
    desc: '+1 Energy/s · +2% CDR',
    color: '#6cc8ff',
    stats: { manaRegen: 1, cdr: 0.02 },
  },
};

export const DEFAULT_ALLOCATED_STATS: Record<StatAllocKey, number> = {
  vitality: 0,
  might: 0,
  arcana: 0,
  guard: 0,
  agility: 0,
  precision: 0,
  spirit: 0,
};

export function weaponMasteryXpToNext(level: number): number {
  return Math.round(64 + (level - 1) * 52 + Math.pow(level - 1, 1.42) * 26);
}

export function getWeaponTreeId(weapon?: Item | null): WeaponTreeId {
  if (!weapon) return 'unarmed';
  switch (weapon.weaponType) {
    case 'zweihander':
      return 'greatsword';
    case 'spear':
    case 'halberd':
      return 'polearm';
    case 'mace':
      return 'mace';
    case 'dagger':
      return 'dagger';
    case 'staff':
      return 'staff';
    case 'wand':
      return 'wand';
    case 'bow':
      return 'bow';
    case 'crossbow':
      return 'crossbow';
    case 'shield':
      return 'shield';
    case 'sword':
    case 'falchion':
    case 'sabre':
    default:
      return 'sword';
  }
}

function ab(
  id: string,
  name: string,
  description: string,
  cooldown: number,
  manaCost: number,
  iconKey: string,
  color: string,
  range: number,
  scalingLabel: string,
  keyIndex = 0,
  unlockFloor = 1
): AbilityDef {
  return { id, name, description, cooldown, manaCost, iconKey, color, keyIndex, range, unlockFloor, scalingLabel };
}

export const ALL_WEAPON_ABILITIES: Record<string, AbilityDef> = {
  // Original abilities (rebalanced so basic attacks, positioning & gear stay central)
  whirlwind: ab('whirlwind', 'Whirlwind', 'Spin sharply, striking all nearby enemies for 115% damage.', 5.5, 26, 'icon_whirlwind', '#e07a52', 54, '115% DMG'),
  shield_bash: ab('shield_bash', 'Shield Bash', 'Charge with your shield, dealing 95% damage and stunning foes for 1.3s.', 6.5, 24, 'icon_shield', '#e3b859', 44, '95% DMG · Stun'),
  war_cry: ab('war_cry', 'War Cry', 'Heal 14% HP and gain +35% Damage & +25% Armor for 5s.', 13, 30, 'icon_warcry', '#f2784b', 0, '14% HP · Buff'),
  earthsplitter: ab('earthsplitter', 'Earthsplitter', 'Shatter the ground at target area for 155% AoE damage.', 11, 42, 'icon_quake', '#c96f32', 120, '155% DMG AoE'),
  iron_bulwark: ab('iron_bulwark', 'Aegis Pulse', 'Release a golden shockwave scaling off Armor + Damage, stunning foes & restoring 10% HP.', 10, 34, 'icon_shield', '#f2c86b', 62, '80% DMG + Armor'),
  titan_cleave: ab('titan_cleave', 'Titan Cleave', 'Scorching wide arc dealing 185% damage and burning foes.', 12, 46, 'icon_quake', '#ff6e42', 72, '185% DMG · Burn'),
  fireball: ab('fireball', 'Fireball', 'Launch an explosive bolt dealing 120% Spell Power AoE damage.', 3.4, 24, 'icon_fireball', '#ff7e3a', 190, '120% Spell AoE'),
  frost_nova: ab('frost_nova', 'Frost Nova', 'Blast icy shards around you, dealing 85% Spell Power & slowing foes for 2.4s.', 8.0, 32, 'icon_frost', '#67d1ff', 78, '85% Spell · Chill'),
  arcane_blink: ab('arcane_blink', 'Arcane Blink', 'Teleport toward cursor and erupt for 60% Spell Power on arrival.', 6.5, 26, 'icon_blink', '#b078ff', 130, '60% Spell · Blink'),
  meteor_shard: ab('meteor_shard', 'Meteor Shard', 'Call down a falling star dealing 185% Spell Power in a wide blast.', 12.5, 50, 'icon_meteor', '#ff9b52', 195, '185% Spell AoE'),
  glacial_lance: ab('glacial_lance', 'Glacial Lance', 'Fire 3 piercing frost spears dealing 70% Spell Power and chilling foes.', 6.0, 32, 'icon_frost', '#8ce6ff', 195, '3×70% Spell'),
  void_nova: ab('void_nova', 'Void Nova', 'Detonate a rift ring dealing 140% Spell Power and briefly stunning enemies.', 13, 52, 'icon_blink', '#cf7aff', 92, '140% Spell · Stun'),
  shadowstep: ab('shadowstep', 'Shadowstep', 'Dash forward through enemies, slicing foes for 115% damage along your path.', 4.6, 24, 'icon_dash', '#8f72e0', 110, '115% DMG · Dash'),
  poison_fan: ab('poison_fan', 'Poison Fan', 'Throw 5 venomous blades that damage and poison enemies.', 5.5, 28, 'icon_venom', '#5ec97e', 155, '5×55% DMG · Poison'),
  smoke_veil: ab('smoke_veil', 'Smoke Veil', 'Vanish into shadow for 3.5s: +45% Dodge, +30% Crit, +25% Speed.', 12.5, 30, 'icon_smoke', '#9ea6b8', 0, '3.5s Evasion Buff'),
  execute: ab('execute', 'Execute', 'Blink to the closest foe for 165% damage (245% crit if below 40% HP).', 10.5, 36, 'icon_execute', '#d93850', 135, '165–245% DMG'),
  venom_spiral: ab('venom_spiral', 'Venom Spiral', 'Hurl a ring of 8 poisoned daggers around you in every direction.', 8.0, 34, 'icon_venom', '#6ee07f', 140, '8×50% DMG · Poison'),
  phantom_flurry: ab('phantom_flurry', 'Phantom Flurry', 'Unleash shadow slashes hitting nearby foes for 155% damage and draining life.', 12.5, 44, 'icon_execute', '#c48aff', 84, '155% DMG · Drain'),

  // --- Weapon-Specific Signature Skills ---
  cleaving_arc: ab('cleaving_arc', 'Cleaving Arc', 'Heavy two-handed sweep hitting a wide front arc for 120% damage with knockback.', 4.8, 24, 'icon_whirlwind', '#ff9452', 62, '120% DMG Arc'),
  execution_swing: ab('execution_swing', 'Guillotine', 'Overhead zweihander chop dealing 165% damage (215% crit below 45% HP).', 10.0, 38, 'icon_execute', '#ff5c5c', 48, '165–215% DMG'),
  blade_rend: ab('blade_rend', 'Blade Rend', 'Fast twin-edge cut dealing 105% damage and inflicting bleed.', 4.2, 22, 'icon_dash', '#f5b867', 36, '105% DMG · Bleed'),
  blade_riposte: ab('blade_riposte', 'Riposte Guard', 'Brief defensive parry restoring 7% HP and slashing surrounding foes.', 8.2, 28, 'icon_shield', '#e6d68a', 50, '105% DMG · 7% HP'),
  tempest_slash: ab('tempest_slash', 'Tempest Slash', 'Release a crisp ring of razor cuts for 135% damage with bonus crit chance.', 10.5, 38, 'icon_whirlwind', '#ffcf70', 66, '135% DMG · Crit'),

  impale_lunge: ab('impale_lunge', 'Impale Lunge', 'Thrust forward with extended polearm reach, piercing enemies for 115% damage.', 4.5, 22, 'icon_dash', '#7cc8ff', 76, '115% DMG Line'),
  halberd_sweep: ab('halberd_sweep', 'Halberd Sweep', 'Broad polearm crescent striking for 130% damage and pushing foes back.', 7.2, 30, 'icon_whirlwind', '#ffd98a', 70, '130% DMG Sweep'),
  vault_thrust: ab('vault_thrust', 'Vault Thrust', 'Pole-vault toward the cursor and crash down dealing 140% AoE damage.', 7.8, 30, 'icon_quake', '#8ae0ff', 110, '140% DMG AoE'),
  phalanx_ring: ab('phalanx_ring', 'Phalanx Ring', 'Spin your lance in a perimeter knocking back & stunning foes for 0.9s.', 11.0, 38, 'icon_shield', '#a8dcff', 72, '115% DMG · Stun'),

  crushing_blow: ab('crushing_blow', 'Crushing Blow', 'Armored hammer strike dealing 120% damage, ignoring part of armor & briefly stunning.', 5.2, 24, 'icon_quake', '#f2a452', 44, '120% DMG + Pierce'),
  concussive_slam: ab('concussive_slam', 'Concussive Slam', 'Heavy shockwave dealing 125% damage and stunning nearby foes for 1.4s.', 8.8, 32, 'icon_quake', '#e3b859', 68, '125% DMG · 1.4s Stun'),

  aether_spark: ab('aether_spark', 'Aether Spark', 'Fire a burst of 3 lightning bolts dealing 65% Spell Power each.', 4.8, 26, 'icon_fireball', '#ffe066', 210, '3×65% Spell'),

  piercing_shot: ab('piercing_shot', 'Piercing Shot', 'Loose a high-velocity arrow dealing 125% damage with heavy range.', 4.4, 22, 'icon_dash', '#f2d38a', 260, '125% DMG Arrow'),
  volley_fan: ab('volley_fan', 'Volley Fan', 'Loose 5 spread arrows dealing 60% damage each.', 5.8, 28, 'icon_venom', '#a4e386', 210, '5×60% DMG'),
  frost_arrow: ab('frost_arrow', 'Frost Arrow', 'Fire a freezing arrow that bursts into a chilling zone for 105% damage.', 7.0, 28, 'icon_frost', '#78e0ff', 240, '105% DMG · Chill'),
  rain_of_arrows: ab('rain_of_arrows', 'Arrow Storm', 'Blanket the target zone in arrows for 160% AoE damage.', 11.5, 42, 'icon_meteor', '#ffd978', 185, '160% DMG AoE'),

  heavy_bolt: ab('heavy_bolt', 'Heavy Bolt', 'Armor-shredding crossbow bolt dealing 140% damage.', 5.0, 24, 'icon_execute', '#f2b866', 270, '140% DMG Bolt'),
  shrapnel_blast: ab('shrapnel_blast', 'Shrapnel Blast', 'Fire a tight cone of 7 iron bolts shredding close targets.', 6.8, 30, 'icon_fireball', '#ff9652', 125, '7×45% DMG Cone'),
  siege_bolt: ab('siege_bolt', 'Siege Bolt', 'Explosive arbalest shell detonating for 175% AoE damage and burn.', 11.8, 44, 'icon_meteor', '#ff7842', 240, '175% DMG AoE'),

  bastion_slam: ab('bastion_slam', 'Bastion Slam', 'Crash your heavy shield down for 115% damage + Armor scaling & 1.3s stun.', 8.2, 32, 'icon_quake', '#f2d479', 58, '115% DMG + Armor'),
  fortress_pulse: ab('fortress_pulse', 'Fortress Pulse', 'Emit an unbreakable shockwave healing 12% HP and striking nearby foes.', 11.5, 40, 'icon_warcry', '#a8c8ff', 78, '90% DMG + 12% HP'),

  iron_palm: ab('iron_palm', 'Iron Palm', 'Focused bare-fist strike dealing 115% damage with knockback.', 3.6, 18, 'icon_quake', '#ffd994', 34, '115% DMG · Knock'),
  rapid_flurry: ab('rapid_flurry', 'Rapid Flurry', 'Deliver a flurry of punches to every foe right around you for 125% damage.', 6.0, 24, 'icon_whirlwind', '#ffbe70', 52, '125% DMG AoE'),
  chi_dash: ab('chi_dash', 'Chi Dash', 'Burst forward with focused momentum, striking enemies for 115% damage.', 5.5, 22, 'icon_dash', '#7ee6d6', 105, '115% DMG · Dash'),
  ground_stomp: ab('ground_stomp', 'Quake Stomp', 'Shatter the stone beneath you dealing 135% damage and stunning nearby foes.', 9.2, 30, 'icon_quake', '#f2a452', 66, '135% DMG · Stun'),
};

export function getAbilityDef(id: string | null | undefined): AbilityDef | undefined {
  if (!id) return undefined;
  return ALL_WEAPON_ABILITIES[id];
}

// --- Parameterized Radial PoE Constellation Generator for Each Weapon Family ---
const SECTOR_ANGLES = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
const BISECTOR_ANGLES = [-Math.PI / 6, Math.PI / 2, (-5 * Math.PI) / 6];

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
  if (stats.manaRegen) { t.add('energy'); t.add('regen'); }
  if (stats.damage) { t.add('damage'); t.add('dmg'); t.add('attack'); t.add('weapon'); }
  if (stats.spellPower) { t.add('spell'); t.add('power'); t.add('magic'); }
  if (stats.armor) { t.add('armor'); t.add('defense'); }
  if (stats.critChance) { t.add('crit'); t.add('critical'); }
  if (stats.attackSpeed) { t.add('speed'); t.add('attack'); }
  if (stats.moveSpeed) { t.add('speed'); t.add('move'); }
  if (stats.lifesteal) { t.add('lifesteal'); t.add('leech'); }
  if (stats.cdr) { t.add('cdr'); t.add('cooldown'); }
  if (stats.dodge) { t.add('dodge'); t.add('evasion'); }
  if (extra) extra.forEach((x) => t.add(x.toLowerCase()));
  return [...t];
}

interface SectorSpec {
  name: string;
  color: string;
  icon: string;
  minorStat: StatBlock;
  minorDesc: string;
  minorNamePrefix: string;
  notableNames: [string, string, string];
  notableStats: [StatBlock, StatBlock, StatBlock];
  notableDescs: [string, string, string];
  abilityId: string;
  abilityName: string;
  abilityDesc: string;
  keystoneName: string;
  keystoneDesc: string;
  keystoneStats: StatBlock;
  keystoneSpecial: string;
}

interface BridgeSpec {
  name: string;
  color: string;
  icon: string;
  minorStat: StatBlock;
  minorDesc: string;
  midName: string;
  midDesc: string;
  midStats: StatBlock;
  abilityId?: string;
}

export interface WeaponTreeDef {
  id: WeaponTreeId;
  name: string;
  shortName: string;
  subtitle: string;
  iconKey: string;
  color: string;
  starterAbilityId: string;
  abilityIds: string[];
  tree: PoETreeMeta;
}

function buildWeaponTree(spec: {
  id: WeaponTreeId;
  name: string;
  shortName: string;
  subtitle: string;
  iconKey: string;
  color: string;
  starterAbilityId: string;
  originName: string;
  originDesc: string;
  sectors: [SectorSpec, SectorSpec, SectorSpec];
  bridges: [BridgeSpec, BridgeSpec, BridgeSpec];
}): WeaponTreeDef {
  const originId = `${spec.id}_origin`;
  const nodes: SkillNode[] = [
    {
      id: originId,
      branch: 'Origin',
      branchIndex: 0,
      tier: 0,
      kind: 'origin',
      name: spec.originName,
      description: spec.originDesc,
      maxRank: 0,
      statsPerRank: {},
      iconKey: spec.iconKey,
      x: 0,
      y: 0,
      links: [],
      tags: ['origin', 'start', spec.id],
    },
  ];
  const byId = new Map<string, SkillNode>([[originId, nodes[0]]]);
  const rawEdges: [string, string, boolean?][] = [];
  const clusters: PoEClusterRing[] = [];
  const abilitySet = new Set<string>([spec.starterAbilityId]);

  const addNode = (
    id: string,
    branch: string,
    branchIndex: number,
    tier: number,
    kind: SkillNodeKind,
    name: string,
    description: string,
    maxRank: number,
    statsPerRank: StatBlock,
    iconKey: string,
    angle: number,
    lx: number,
    ly: number,
    extra?: { unlockAbilityId?: string; specialText?: string; clusterId?: string }
  ) => {
    const pos = polarLocal(angle, lx, ly);
    const node: SkillNode = {
      id,
      branch,
      branchIndex,
      tier,
      kind,
      name,
      description,
      maxRank,
      statsPerRank,
      iconKey,
      unlockAbilityId: extra?.unlockAbilityId,
      specialText: extra?.specialText,
      x: pos.x,
      y: pos.y,
      links: [],
      clusterId: extra?.clusterId,
      tags: makeTags(name, branch, statsPerRank, kind, extra?.unlockAbilityId ? ['skill', 'active'] : undefined),
    };
    nodes.push(node);
    byId.set(id, node);
    if (extra?.unlockAbilityId) abilitySet.add(extra.unlockAbilityId);
  };

  for (let s = 0; s < 3; s++) {
    const sec = spec.sectors[s];
    const ang = SECTOR_ANGLES[s];
    const p = `${spec.id}_s${s}`;
    const wheelId = `${spec.id}_wheel_${s}`;
    const wc = polarLocal(ang, 342, 0);
    clusters.push({ id: wheelId, cx: wc.x, cy: wc.y, r: 122, color: sec.color, label: sec.name, kind: 'wheel' });
    const cc = polarLocal(ang, 594, 0);
    clusters.push({ id: `${spec.id}_crown_${s}`, cx: cc.x, cy: cc.y, r: 58, color: sec.color, kind: 'crown' });

    const abDef = ALL_WEAPON_ABILITIES[sec.abilityId];

    // Inner spoke from Origin to Wheel
    addNode(`${p}_h1`, sec.name, s, 1, 'small', `${sec.minorNamePrefix} Step`, sec.minorDesc, 1, sec.minorStat, sec.icon, ang, 108, 0);
    addNode(`${p}_h2`, sec.name, s, 1, 'small', `${sec.minorNamePrefix} Form`, sec.minorDesc, 1, sec.minorStat, sec.icon, ang, 170, 0);
    addNode(`${p}_n0`, sec.name, s, 2, 'notable', sec.notableNames[0], sec.notableDescs[0], 1, sec.notableStats[0], sec.icon, ang, 224, 0, { clusterId: wheelId });

    // 6-node circular wheel around (342, 0) radius 112 (Tier 3)
    const wheelNodes = [
      { id: `${p}_w_t1`, lx: 342 - 96, ly: -58, kind: 'small' as SkillNodeKind, name: `${sec.minorNamePrefix} Edge`, desc: sec.minorDesc, stats: sec.minorStat },
      { id: `${p}_w_n1`, lx: 342, ly: -112, kind: 'notable' as SkillNodeKind, name: sec.notableNames[1], desc: sec.notableDescs[1], stats: sec.notableStats[1] },
      { id: `${p}_w_t2`, lx: 342 + 96, ly: -58, kind: 'small' as SkillNodeKind, name: `${sec.minorNamePrefix} Arc`, desc: sec.minorDesc, stats: sec.minorStat },
      { id: `${p}_w_b1`, lx: 342 - 96, ly: 58, kind: 'small' as SkillNodeKind, name: `${sec.minorNamePrefix} Grip`, desc: sec.minorDesc, stats: sec.minorStat },
      { id: `${p}_w_n2`, lx: 342, ly: 112, kind: 'notable' as SkillNodeKind, name: sec.notableNames[2], desc: sec.notableDescs[2], stats: sec.notableStats[2] },
      { id: `${p}_w_b2`, lx: 342 + 96, ly: 58, kind: 'small' as SkillNodeKind, name: `${sec.minorNamePrefix} Force`, desc: sec.minorDesc, stats: sec.minorStat },
    ];
    for (const wn of wheelNodes) {
      addNode(wn.id, sec.name, s, 3, wn.kind, wn.name, wn.desc, 1, wn.stats, sec.icon, ang, wn.lx, wn.ly, { clusterId: wheelId });
    }

    // Center Skill Jewel inside the wheel (Tier 4 — grants real branch-matched stats on every branch)
    const jewelStats: StatBlock = {};
    for (const [statKey, rawVal] of Object.entries(sec.minorStat) as [keyof StatBlock, number | undefined][]) {
      if (typeof rawVal === 'number' && rawVal > 0) {
        jewelStats[statKey] = statKey === 'maxHp' || statKey === 'maxMana' || statKey === 'moveSpeed'
          ? Math.round(rawVal * 1.5)
          : Number((rawVal * 1.25).toFixed(3));
      }
    }
    addNode(
      `${p}_ab`,
      sec.name,
      s,
      4,
      'ability',
      abDef?.name ?? sec.abilityName,
      abDef?.description ?? sec.abilityDesc,
      1,
      jewelStats,
      abDef?.iconKey ?? sec.icon,
      ang,
      342,
      0,
      { unlockAbilityId: sec.abilityId, clusterId: wheelId }
    );

    // Outer Highway to Keystone Crown (Tier 5 -> Tier 6)
    addNode(`${p}_o1`, sec.name, s, 5, 'small', `${sec.minorNamePrefix} Ascent`, sec.minorDesc, 1, sec.minorStat, sec.icon, ang, 466, 0);
    addNode(`${p}_o2`, sec.name, s, 5, 'small', `${sec.minorNamePrefix} Crest`, sec.minorDesc, 1, sec.minorStat, sec.icon, ang, 526, 0);
    addNode(
      `${p}_key`,
      sec.name,
      s,
      6,
      'keystone',
      sec.keystoneName,
      sec.keystoneDesc,
      1,
      sec.keystoneStats,
      sec.icon,
      ang,
      594,
      0,
      { specialText: sec.keystoneSpecial, clusterId: `${spec.id}_crown_${s}` }
    );

    // Clean progressive edges: Spoke -> Entry Notable -> Wheel Arms -> Skill Jewel -> Outer Highway -> Keystone
    rawEdges.push([originId, `${p}_h1`]);
    rawEdges.push([`${p}_h1`, `${p}_h2`]);
    rawEdges.push([`${p}_h2`, `${p}_n0`]);
    rawEdges.push([`${p}_n0`, `${p}_w_t1`, true]);
    rawEdges.push([`${p}_n0`, `${p}_w_b1`, true]);
    rawEdges.push([`${p}_w_t1`, `${p}_w_n1`, true]);
    rawEdges.push([`${p}_w_n1`, `${p}_w_t2`, true]);
    rawEdges.push([`${p}_w_b1`, `${p}_w_n2`, true]);
    rawEdges.push([`${p}_w_n2`, `${p}_w_b2`, true]);
    rawEdges.push([`${p}_w_t2`, `${p}_o1`, true]);
    rawEdges.push([`${p}_w_b2`, `${p}_o1`, true]);
    rawEdges.push([`${p}_w_n1`, `${p}_ab`]);
    rawEdges.push([`${p}_w_n2`, `${p}_ab`]);
    rawEdges.push([`${p}_ab`, `${p}_o1`]);
    rawEdges.push([`${p}_o1`, `${p}_o2`]);
    rawEdges.push([`${p}_o2`, `${p}_key`]);
  }

  // 3 Hybrid Bridges connecting neighboring sectors
  for (let b = 0; b < 3; b++) {
    const br = spec.bridges[b];
    const ang = BISECTOR_ANGLES[b];
    const sA = b;
    const sB = (b + 1) % 3;
    const bp = `${spec.id}_b${b}`;
    const bc = polarLocal(ang, 342, 0);
    clusters.push({ id: `${spec.id}_bridge_${b}`, cx: bc.x, cy: bc.y, r: 52, color: br.color, label: br.name, kind: 'bridge' });

    const abDef = br.abilityId ? ALL_WEAPON_ABILITIES[br.abilityId] : undefined;
    addNode(`${bp}_1`, br.name, sA, 2, 'small', `${br.name} Link`, br.minorDesc, 1, br.minorStat, br.icon, ang, 250, -34);
    addNode(
      `${bp}_mid`,
      br.name,
      sA,
      3,
      abDef ? 'ability' : 'notable',
      abDef?.name ?? br.midName,
      abDef?.description ?? br.midDesc,
      1,
      br.midStats,
      abDef?.iconKey ?? br.icon,
      ang,
      342,
      0,
      { unlockAbilityId: abDef?.id, clusterId: `${spec.id}_bridge_${b}` }
    );
    addNode(`${bp}_2`, br.name, sB, 2, 'small', `${br.name} Weave`, br.minorDesc, 1, br.minorStat, br.icon, ang, 250, 34);

    rawEdges.push([`${spec.id}_s${sA}_w_b1`, `${bp}_1`]);
    rawEdges.push([`${spec.id}_s${sA}_w_n2`, `${bp}_1`]);
    rawEdges.push([`${bp}_1`, `${bp}_mid`]);
    rawEdges.push([`${bp}_mid`, `${bp}_2`]);
    rawEdges.push([`${bp}_2`, `${spec.id}_s${sB}_w_t1`]);
    rawEdges.push([`${bp}_2`, `${spec.id}_s${sB}_w_n1`]);
  }

  // Build bidirectional adjacency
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

  return {
    id: spec.id,
    name: spec.name,
    shortName: spec.shortName,
    subtitle: spec.subtitle,
    iconKey: spec.iconKey,
    color: spec.color,
    starterAbilityId: spec.starterAbilityId,
    abilityIds: [...abilitySet],
    tree: { nodes, clusters, edges },
  };
}

export const WEAPON_TREES: Record<WeaponTreeId, WeaponTreeDef> = {
  greatsword: buildWeaponTree({
    id: 'greatsword',
    name: 'Two-Handed Greatsword',
    shortName: 'Greatsword',
    subtitle: 'Massive cleaves, executions & earth-shaking momentum',
    iconKey: 'item_zweihander',
    color: '#ff7e42',
    starterAbilityId: 'cleaving_arc',
    originName: 'Zweihander Heart',
    originDesc: 'Mastery web of colossal blades. Level this weapon through combat to earn Mastery Points.',
    sectors: [
      {
        name: 'Colossus Cleave',
        color: '#ff7e42',
        icon: 'item_zweihander',
        minorNamePrefix: 'Heavy',
        minorStat: { damage: 2.5 },
        minorDesc: '+2.5 Weapon Damage per rank.',
        notableNames: ['Wide Arc', 'Bone Rend', 'Sweeping Momentum'],
        notableStats: [{ damage: 5, critChance: 0.02 }, { damage: 6, lifesteal: 0.02 }, { damage: 5, attackSpeed: 0.05 }],
        notableDescs: ['+5 Damage · +2% Crit.', '+6 Damage · +2% Lifesteal.', '+5 Damage · +5% Atk Spd.'],
        abilityId: 'titan_cleave',
        abilityName: 'Titan Cleave',
        abilityDesc: 'Scorching colossal arc dealing guaranteed crit damage.',
        keystoneName: 'Titan’s Dominion',
        keystoneDesc: 'Ultimate greatsword mastery.',
        keystoneStats: { damage: 12, maxHp: 28, critChance: 0.05 },
        keystoneSpecial: 'Cleave swings devastate entire corridors.',
      },
      {
        name: 'Executioner',
        color: '#eb596e',
        icon: 'icon_execute',
        minorNamePrefix: 'Cruel',
        minorStat: { critChance: 0.02, damage: 1 },
        minorDesc: '+2% Crit · +1 Damage.',
        notableNames: ['Sharp Edge', 'Guillotine Grip', 'Merciless'],
        notableStats: [{ critChance: 0.04, damage: 3 }, { damage: 5, armor: 2 }, { critChance: 0.05, lifesteal: 0.03 }],
        notableDescs: ['+4% Crit · +3 Damage.', '+5 Damage · +2 Armor.', '+5% Crit · +3% Lifesteal.'],
        abilityId: 'execution_swing',
        abilityName: 'Guillotine',
        abilityDesc: 'Overhead execution chop.',
        keystoneName: 'Sovereign Blade',
        keystoneDesc: 'Peak execution power.',
        keystoneStats: { critChance: 0.08, damage: 10, lifesteal: 0.04 },
        keystoneSpecial: 'Massive finishing blows shatter weakened foes.',
      },
      {
        name: 'Tempest Steel',
        color: '#f2bd57',
        icon: 'icon_whirlwind',
        minorNamePrefix: 'Whirling',
        minorStat: { attackSpeed: 0.03, maxHp: 8 },
        minorDesc: '+3% Atk Spd · +8 Max HP.',
        notableNames: ['Iron Grip', 'Gale Spin', 'Stalwart Swing'],
        notableStats: [{ maxHp: 20, armor: 2 }, { attackSpeed: 0.07, cdr: 0.04 }, { maxHp: 18, damage: 4 }],
        notableDescs: ['+20 Max HP · +2 Armor.', '+7% Atk Spd · +4% CDR.', '+18 Max HP · +4 Damage.'],
        abilityId: 'whirlwind',
        abilityName: 'Whirlwind',
        abilityDesc: 'Spin furiously hitting all nearby foes.',
        keystoneName: 'Endless Cyclone',
        keystoneDesc: 'Momentum never slows.',
        keystoneStats: { attackSpeed: 0.12, moveSpeed: 10, cdr: 0.07 },
        keystoneSpecial: 'Blade spins tear through hordes effortlessly.',
      },
    ],
    bridges: [
      { name: 'Quake Edge', color: '#d98a4a', icon: 'icon_quake', minorStat: { damage: 2, maxHp: 6 }, minorDesc: '+2 Damage · +6 HP.', midName: 'Earthsplitter', midDesc: 'Shatter the ground.', midStats: { damage: 4 }, abilityId: 'earthsplitter' },
      { name: 'Blood Steel', color: '#e66c7a', icon: 'item_sword', minorStat: { lifesteal: 0.015, damage: 1 }, minorDesc: '+1.5% Leech · +1 Damage.', midName: 'Crimson Edge', midDesc: '+4% Lifesteal · +6 Damage.', midStats: { lifesteal: 0.04, damage: 6 } },
      { name: 'Vanguard Stride', color: '#f2c86b', icon: 'item_greaves', minorStat: { armor: 1.5, maxHp: 6 }, minorDesc: '+1.5 Armor · +6 HP.', midName: 'Bulwark Stance', midDesc: '+5 Armor · +22 HP.', midStats: { armor: 5, maxHp: 22 } },
    ],
  }),

  sword: buildWeaponTree({
    id: 'sword',
    name: 'One-Handed Blade',
    shortName: 'Sword',
    subtitle: 'Balanced cuts, fluid ripostes & razor critical strikes',
    iconKey: 'item_sword',
    color: '#f2c86b',
    starterAbilityId: 'blade_rend',
    originName: 'Duelist Hilt',
    originDesc: 'Mastery web of swords, sabres & falchions. Fluid offense and disciplined counters.',
    sectors: [
      {
        name: 'Duelist',
        color: '#f2c86b',
        icon: 'item_sword',
        minorNamePrefix: 'Nimble',
        minorStat: { damage: 2, attackSpeed: 0.02 },
        minorDesc: '+2 Damage · +2% Atk Spd.',
        notableNames: ['Precision Cut', 'Swift Wrist', 'Flow State'],
        notableStats: [{ damage: 4, critChance: 0.03 }, { attackSpeed: 0.08 }, { damage: 4, dodge: 0.03 }],
        notableDescs: ['+4 Damage · +3% Crit.', '+8% Atk Spd.', '+4 Damage · +3% Dodge.'],
        abilityId: 'tempest_slash',
        abilityName: 'Tempest Slash',
        abilityDesc: 'Unleash a crisp ring of slashes.',
        keystoneName: 'Blade Sovereign',
        keystoneDesc: 'Supreme swordsmanship.',
        keystoneStats: { damage: 9, attackSpeed: 0.1, critChance: 0.05 },
        keystoneSpecial: 'Every strike chains seamlessly into the next.',
      },
      {
        name: 'Parry & Guard',
        color: '#65c991',
        icon: 'icon_shield',
        minorNamePrefix: 'Steady',
        minorStat: { armor: 1.5, maxHp: 8 },
        minorDesc: '+1.5 Armor · +8 Max HP.',
        notableNames: ['Counter Edge', 'Crossguard', 'Poise'],
        notableStats: [{ armor: 4, damage: 2 }, { maxHp: 22, dodge: 0.03 }, { cdr: 0.05, armor: 3 }],
        notableDescs: ['+4 Armor · +2 Damage.', '+22 Max HP · +3% Dodge.', '+5% CDR · +3 Armor.'],
        abilityId: 'blade_riposte',
        abilityName: 'Riposte Guard',
        abilityDesc: 'Deflect blows and slash back.',
        keystoneName: 'Unbroken Duelist',
        keystoneDesc: 'Master of defense and counter.',
        keystoneStats: { armor: 8, maxHp: 30, dodge: 0.06 },
        keystoneSpecial: 'Stands firm inside dense enemy packs.',
      },
      {
        name: 'Whirl Blade',
        color: '#eb6759',
        icon: 'icon_whirlwind',
        minorNamePrefix: 'Keen',
        minorStat: { critChance: 0.02, lifesteal: 0.01 },
        minorDesc: '+2% Crit · +1% Leech.',
        notableNames: ['Arterial Cut', 'Spiral Flurry', 'Steel Dance'],
        notableStats: [{ lifesteal: 0.03, damage: 3 }, { attackSpeed: 0.06, cdr: 0.04 }, { critChance: 0.05, moveSpeed: 6 }],
        notableDescs: ['+3% Leech · +3 Damage.', '+6% Atk Spd · +4% CDR.', '+5% Crit · +6 Move Spd.'],
        abilityId: 'whirlwind',
        abilityName: 'Whirlwind',
        abilityDesc: 'Spin swiftly with your blade.',
        keystoneName: 'Edge of Dawn',
        keystoneDesc: 'Blinding sword speed.',
        keystoneStats: { critChance: 0.08, lifesteal: 0.04, moveSpeed: 10 },
        keystoneSpecial: 'Cuts heal and accelerate your stride.',
      },
    ],
    bridges: [
      { name: 'Shield Pairing', color: '#8fd9b6', icon: 'icon_shield', minorStat: { armor: 2 }, minorDesc: '+2 Armor.', midName: 'Shield Bash', midDesc: 'Stun foes with shield.', midStats: { armor: 3 }, abilityId: 'shield_bash' },
      { name: 'Keen Footwork', color: '#ffd98a', icon: 'item_boots', minorStat: { moveSpeed: 4, dodge: 0.015 }, minorDesc: '+4 Move · +1.5% Dodge.', midName: 'Ghost Step', midDesc: '+8% Dodge · +8 Move Spd.', midStats: { dodge: 0.08, moveSpeed: 8 } },
      { name: 'Crimson Arc', color: '#eb6759', icon: 'icon_execute', minorStat: { damage: 2 }, minorDesc: '+2 Damage.', midName: 'Deep Cut', midDesc: '+6 Damage · +3% Crit.', midStats: { damage: 6, critChance: 0.03 } },
    ],
  }),

  polearm: buildWeaponTree({
    id: 'polearm',
    name: 'Lance & Polearm',
    shortName: 'Polearm',
    subtitle: 'Long-reach thrusts, sweeping halberds & vaulting strikes',
    iconKey: 'item_spear',
    color: '#7cc8ff',
    starterAbilityId: 'impale_lunge',
    originName: 'Lancer Shaft',
    originDesc: 'Mastery web of spears & halberds. Keep hordes at bay with brutal reach.',
    sectors: [
      {
        name: 'Impaling Lance',
        color: '#7cc8ff',
        icon: 'item_spear',
        minorNamePrefix: 'Piercing',
        minorStat: { damage: 2, critChance: 0.015 },
        minorDesc: '+2 Damage · +1.5% Crit.',
        notableNames: ['Steel Tip', 'Lunging Reach', 'Armor Breaker'],
        notableStats: [{ damage: 5, critChance: 0.02 }, { moveSpeed: 8, damage: 3 }, { damage: 6, armor: 1 }],
        notableDescs: ['+5 Damage · +2% Crit.', '+8 Move Spd · +3 Damage.', '+6 Damage · +1 Armor.'],
        abilityId: 'vault_thrust',
        abilityName: 'Vault Thrust',
        abilityDesc: 'Pole-vault forward and impale the impact area.',
        keystoneName: 'Dragoon’s Spear',
        keystoneDesc: 'Pierce right through armored lines.',
        keystoneStats: { damage: 11, critChance: 0.06, moveSpeed: 10 },
        keystoneSpecial: 'High-impact vaults obliterate clustered foes.',
      },
      {
        name: 'Halberd Sweep',
        color: '#ffd98a',
        icon: 'item_halberd',
        minorNamePrefix: 'Broad',
        minorStat: { damage: 2, maxHp: 8 },
        minorDesc: '+2 Damage · +8 Max HP.',
        notableNames: ['Wide Crescent', 'Reaping Arc', 'Heavy Shaft'],
        notableStats: [{ damage: 5, attackSpeed: 0.04 }, { damage: 4, lifesteal: 0.02 }, { maxHp: 24, armor: 2 }],
        notableDescs: ['+5 Damage · +4% Atk Spd.', '+4 Damage · +2% Leech.', '+24 Max HP · +2 Armor.'],
        abilityId: 'halberd_sweep',
        abilityName: 'Halberd Sweep',
        abilityDesc: 'Sweeping wide arc knocking back foes.',
        keystoneName: 'Reaper’s Reach',
        keystoneDesc: 'Command the entire hallway.',
        keystoneStats: { damage: 10, maxHp: 28, lifesteal: 0.03 },
        keystoneSpecial: 'Broad arcs control swarms with ease.',
      },
      {
        name: 'Phalanx Wall',
        color: '#95b8ff',
        icon: 'icon_shield',
        minorNamePrefix: 'Braced',
        minorStat: { armor: 2, maxHp: 6 },
        minorDesc: '+2 Armor · +6 Max HP.',
        notableNames: ['Stand Fast', 'Pike Brace', 'Iron Line'],
        notableStats: [{ armor: 4, maxHp: 14 }, { cdr: 0.05, manaRegen: 1 }, { armor: 5, dodge: 0.02 }],
        notableDescs: ['+4 Armor · +14 HP.', '+5% CDR · +1 Energy/s.', '+5 Armor · +2% Dodge.'],
        abilityId: 'phalanx_ring',
        abilityName: 'Phalanx Ring',
        abilityDesc: 'Knock back & stun surrounding foes.',
        keystoneName: 'Unbreakable Line',
        keystoneDesc: 'A fortress built on a shaft.',
        keystoneStats: { armor: 10, maxHp: 32, cdr: 0.06 },
        keystoneSpecial: 'Hold narrow corridors against endless waves.',
      },
    ],
    bridges: [
      { name: 'Skewer Tempo', color: '#7cc8ff', icon: 'icon_dash', minorStat: { attackSpeed: 0.025 }, minorDesc: '+2.5% Atk Spd.', midName: 'Quick Thrust', midDesc: '+8% Atk Spd · +4 Damage.', midStats: { attackSpeed: 0.08, damage: 4 } },
      { name: 'Vanguard Grit', color: '#ffd98a', icon: 'item_armor', minorStat: { maxHp: 10 }, minorDesc: '+10 Max HP.', midName: 'War Cry', midDesc: 'Rally your strength.', midStats: { maxHp: 16 }, abilityId: 'war_cry' },
      { name: 'Lancer Focus', color: '#a8bfff', icon: 'icon_execute', minorStat: { critChance: 0.02 }, minorDesc: '+2% Crit.', midName: 'Vitals Strike', midDesc: '+6% Crit · +4 Damage.', midStats: { critChance: 0.06, damage: 4 } },
    ],
  }),

  mace: buildWeaponTree({
    id: 'mace',
    name: 'War Mace & Hammer',
    shortName: 'Mace',
    subtitle: 'Armor-crushing blows, stuns & seismic shockwaves',
    iconKey: 'item_mace',
    color: '#e3a659',
    starterAbilityId: 'crushing_blow',
    originName: 'Hammer Core',
    originDesc: 'Mastery web of blunt weapons. Shatter defenses and stun entire rooms.',
    sectors: [
      {
        name: 'Earthbreaker',
        color: '#c96f32',
        icon: 'icon_quake',
        minorNamePrefix: 'Seismic',
        minorStat: { damage: 2.5, maxHp: 6 },
        minorDesc: '+2.5 Damage · +6 Max HP.',
        notableNames: ['Crater Impact', 'Shockwave', 'Tectonic Force'],
        notableStats: [{ damage: 5, armor: 2 }, { damage: 6, maxHp: 14 }, { cdr: 0.05, damage: 4 }],
        notableDescs: ['+5 Damage · +2 Armor.', '+6 Damage · +14 HP.', '+5% CDR · +4 Damage.'],
        abilityId: 'earthsplitter',
        abilityName: 'Earthsplitter',
        abilityDesc: 'Massive AoE shockwave.',
        keystoneName: 'World Breaker',
        keystoneDesc: 'Ultimate seismic devastation.',
        keystoneStats: { damage: 13, maxHp: 26, cdr: 0.06 },
        keystoneSpecial: 'Every slam shakes the floor tiles.',
      },
      {
        name: 'Concussion',
        color: '#f2bd57',
        icon: 'item_mace',
        minorNamePrefix: 'Staggering',
        minorStat: { armor: 2, damage: 1 },
        minorDesc: '+2 Armor · +1 Damage.',
        notableNames: ['Rattling Blow', 'Bone Bruise', 'Heavy Swing'],
        notableStats: [{ armor: 4, maxHp: 16 }, { damage: 5, critChance: 0.02 }, { maxHp: 24, armor: 3 }],
        notableDescs: ['+4 Armor · +16 HP.', '+5 Damage · +2% Crit.', '+24 HP · +3 Armor.'],
        abilityId: 'concussive_slam',
        abilityName: 'Concussive Slam',
        abilityDesc: 'Long stun around you.',
        keystoneName: 'Iron Juggernaut',
        keystoneDesc: 'Unstoppable momentum.',
        keystoneStats: { armor: 10, maxHp: 38, damage: 7 },
        keystoneSpecial: 'Crush bosses while shrugging off retaliation.',
      },
      {
        name: 'Warden’s Rally',
        color: '#f2784b',
        icon: 'icon_warcry',
        minorNamePrefix: 'Resolute',
        minorStat: { maxHp: 12, manaRegen: 0.5 },
        minorDesc: '+12 Max HP · +0.5 Energy/s.',
        notableNames: ['Battle Hymn', 'Second Wind', 'Bastion Heart'],
        notableStats: [{ maxHp: 24, lifesteal: 0.02 }, { manaRegen: 2, cdr: 0.04 }, { armor: 5, maxHp: 20 }],
        notableDescs: ['+24 HP · +2% Leech.', '+2 Energy/s · +4% CDR.', '+5 Armor · +20 HP.'],
        abilityId: 'war_cry',
        abilityName: 'War Cry',
        abilityDesc: 'Heal and surge power.',
        keystoneName: 'Warlord’s Oath',
        keystoneDesc: 'Endless endurance in battle.',
        keystoneStats: { maxHp: 42, lifesteal: 0.04, cdr: 0.07 },
        keystoneSpecial: 'Outlast massive hordes through raw sustain.',
      },
    ],
    bridges: [
      { name: 'Aegis Strike', color: '#f2c86b', icon: 'icon_shield', minorStat: { armor: 2 }, minorDesc: '+2 Armor.', midName: 'Aegis Pulse', midDesc: 'Armor-scaling shockwave.', midStats: { armor: 4 }, abilityId: 'iron_bulwark' },
      { name: 'Shatter Rhythm', color: '#d99a3e', icon: 'item_mace', minorStat: { attackSpeed: 0.025 }, minorDesc: '+2.5% Atk Spd.', midName: 'Swift Maul', midDesc: '+8% Atk Spd · +3 Damage.', midStats: { attackSpeed: 0.08, damage: 3 } },
      { name: 'Titan Vigor', color: '#e66a78', icon: 'icon_warcry', minorStat: { maxHp: 10 }, minorDesc: '+10 HP.', midName: 'Hardened Skull', midDesc: '+32 HP · +4 Armor.', midStats: { maxHp: 32, armor: 4 } },
    ],
  }),

  dagger: buildWeaponTree({
    id: 'dagger',
    name: 'Dagger & Assassin',
    shortName: 'Dagger',
    subtitle: 'Lethal crits, venomous fans & shadow executions',
    iconKey: 'item_dagger',
    color: '#63d97b',
    starterAbilityId: 'shadowstep',
    originName: 'Shadow Fang',
    originDesc: 'Mastery web of daggers. Strike fast, poison swarms, vanish before retaliation.',
    sectors: [
      {
        name: 'Execution',
        color: '#ff687c',
        icon: 'icon_execute',
        minorNamePrefix: 'Lethal',
        minorStat: { critChance: 0.02, damage: 1 },
        minorDesc: '+2% Crit · +1 Damage.',
        notableNames: ['Backstab', 'Keen Point', 'Crimson Fang'],
        notableStats: [{ critChance: 0.04, damage: 4 }, { damage: 5, attackSpeed: 0.05 }, { lifesteal: 0.03, critChance: 0.04 }],
        notableDescs: ['+4% Crit · +4 Damage.', '+5 Damage · +5% Atk Spd.', '+3% Leech · +4% Crit.'],
        abilityId: 'execute',
        abilityName: 'Execute',
        abilityDesc: 'Blink & execute weakened target.',
        keystoneName: 'Reaper’s Mark',
        keystoneDesc: 'Devastating lethal strikes.',
        keystoneStats: { critChance: 0.1, damage: 10, lifesteal: 0.04 },
        keystoneSpecial: 'Guaranteed bursts finish elites instantly.',
      },
      {
        name: 'Venom Craft',
        color: '#63d97b',
        icon: 'icon_venom',
        minorNamePrefix: 'Toxic',
        minorStat: { spellPower: 1.5, damage: 1.5 },
        minorDesc: '+1.5 Spell · +1.5 Damage.',
        notableNames: ['Viper Oil', 'Plague Edge', 'Neurotoxin'],
        notableStats: [{ spellPower: 4, damage: 2 }, { cdr: 0.05, manaRegen: 1 }, { spellPower: 5, critChance: 0.03 }],
        notableDescs: ['+4 Spell · +2 Damage.', '+5% CDR · +1 Energy/s.', '+5 Spell · +3% Crit.'],
        abilityId: 'poison_fan',
        abilityName: 'Poison Fan',
        abilityDesc: 'Throw 5 venomous blades.',
        keystoneName: 'Plague Sovereign',
        keystoneDesc: 'Poison melts dense packs.',
        keystoneStats: { spellPower: 10, damage: 6, cdr: 0.08 },
        keystoneSpecial: 'Venom arcs carpet rooms with damage over time.',
      },
      {
        name: 'Phantom Veil',
        color: '#a89dff',
        icon: 'icon_smoke',
        minorNamePrefix: 'Fleet',
        minorStat: { dodge: 0.02, moveSpeed: 3 },
        minorDesc: '+2% Dodge · +3 Move Spd.',
        notableNames: ['Ghost Step', 'Nightcloak', 'Quickdraw'],
        notableStats: [{ dodge: 0.05, moveSpeed: 6 }, { attackSpeed: 0.07, cdr: 0.04 }, { maxMana: 16, dodge: 0.04 }],
        notableDescs: ['+5% Dodge · +6 Move Spd.', '+7% Atk Spd · +4% CDR.', '+16 Energy · +4% Dodge.'],
        abilityId: 'smoke_veil',
        abilityName: 'Smoke Veil',
        abilityDesc: 'Vanish for massive dodge & crit.',
        keystoneName: 'Nightblade',
        keystoneDesc: 'Untouchable shadow master.',
        keystoneStats: { dodge: 0.1, moveSpeed: 14, attackSpeed: 0.12 },
        keystoneSpecial: 'Weave through crowds without taking a scratch.',
      },
    ],
    bridges: [
      { name: 'Spiral Venom', color: '#6ee07f', icon: 'icon_venom', minorStat: { spellPower: 1.5 }, minorDesc: '+1.5 Spell.', midName: 'Venom Spiral', midDesc: '360° ring of poisoned blades.', midStats: { spellPower: 3 }, abilityId: 'venom_spiral' },
      { name: 'Shadow Flurry', color: '#c48aff', icon: 'icon_execute', minorStat: { critChance: 0.02 }, minorDesc: '+2% Crit.', midName: 'Phantom Flurry', midDesc: 'Drain life from nearby foes.', midStats: { damage: 4 }, abilityId: 'phantom_flurry' },
      { name: 'Twin Blade', color: '#ffe08a', icon: 'item_dagger', minorStat: { attackSpeed: 0.03 }, minorDesc: '+3% Atk Spd.', midName: 'Dual Finesse', midDesc: '+8% Atk Spd · +5% Crit.', midStats: { attackSpeed: 0.08, critChance: 0.05 } },
    ],
  }),

  staff: buildWeaponTree({
    id: 'staff',
    name: 'Arcane Staff',
    shortName: 'Staff',
    subtitle: 'Elemental meteors, frost novas & deep arcane reserves',
    iconKey: 'item_staff',
    color: '#ff8052',
    starterAbilityId: 'fireball',
    originName: 'Archmage Staff',
    originDesc: 'Mastery web of long staves. Unleash colossal fire, ice, and void storms.',
    sectors: [
      {
        name: 'Pyromancy',
        color: '#ff8052',
        icon: 'icon_fireball',
        minorNamePrefix: 'Ember',
        minorStat: { spellPower: 2.5 },
        minorDesc: '+2.5 Spell Power.',
        notableNames: ['Kindle', 'Scorching Core', 'Cinder Surge'],
        notableStats: [{ spellPower: 5, critChance: 0.02 }, { spellPower: 6, maxMana: 10 }, { cdr: 0.05, spellPower: 4 }],
        notableDescs: ['+5 Spell · +2% Crit.', '+6 Spell · +10 Energy.', '+5% CDR · +4 Spell.'],
        abilityId: 'meteor_shard',
        abilityName: 'Meteor Shard',
        abilityDesc: 'Drop a blazing star from above.',
        keystoneName: 'Solar Archon',
        keystoneDesc: 'Supreme flame devastation.',
        keystoneStats: { spellPower: 14, critChance: 0.06, cdr: 0.06 },
        keystoneSpecial: 'Pyromancy melts entire enemy waves.',
      },
      {
        name: 'Cryomancy',
        color: '#6ec4ff',
        icon: 'icon_frost',
        minorNamePrefix: 'Rime',
        minorStat: { maxMana: 10, manaRegen: 0.8 },
        minorDesc: '+10 Energy · +0.8/s Regen.',
        notableNames: ['Permafrost', 'Glacial Mind', 'Frost Ward'],
        notableStats: [{ spellPower: 4, armor: 2 }, { maxMana: 24, manaRegen: 1.5 }, { maxHp: 18, armor: 3 }],
        notableDescs: ['+4 Spell · +2 Armor.', '+24 Energy · +1.5/s.', '+18 HP · +3 Armor.'],
        abilityId: 'frost_nova',
        abilityName: 'Frost Nova',
        abilityDesc: 'Freeze and slow surrounding foes.',
        keystoneName: 'Winter’s Throne',
        keystoneDesc: 'Total battlefield chill.',
        keystoneStats: { maxMana: 36, manaRegen: 3, armor: 6 },
        keystoneSpecial: 'Endless energy fuels non-stop control.',
      },
      {
        name: 'Voidweave',
        color: '#bd82ff',
        icon: 'icon_blink',
        minorNamePrefix: 'Astral',
        minorStat: { cdr: 0.02, moveSpeed: 2 },
        minorDesc: '+2% CDR · +2 Move Spd.',
        notableNames: ['Phase Step', 'Aether Flow', 'Rift Pulse'],
        notableStats: [{ moveSpeed: 8, dodge: 0.03 }, { cdr: 0.06, manaRegen: 1.5 }, { spellPower: 6, lifesteal: 0.02 }],
        notableDescs: ['+8 Move · +3% Dodge.', '+6% CDR · +1.5/s.', '+6 Spell · +2% Leech.'],
        abilityId: 'arcane_blink',
        abilityName: 'Arcane Blink',
        abilityDesc: 'Teleport & erupt on arrival.',
        keystoneName: 'Abyssal Scholar',
        keystoneDesc: 'Command space and cooldowns.',
        keystoneStats: { cdr: 0.1, dodge: 0.06, spellPower: 10 },
        keystoneSpecial: 'Blink freely across danger zones.',
      },
    ],
    bridges: [
      { name: 'Void Rift', color: '#cf7aff', icon: 'icon_blink', minorStat: { spellPower: 2 }, minorDesc: '+2 Spell Power.', midName: 'Void Nova', midDesc: 'Detonate a stunning rift.', midStats: { spellPower: 4 }, abilityId: 'void_nova' },
      { name: 'Frost Fire', color: '#78d4ff', icon: 'icon_frost', minorStat: { maxMana: 8, spellPower: 1 }, minorDesc: '+8 Energy · +1 Spell.', midName: 'Thermal Shock', midDesc: '+6 Spell · +4% Crit.', midStats: { spellPower: 6, critChance: 0.04 } },
      { name: 'Arcane Focus', color: '#ffd98a', icon: 'item_staff', minorStat: { manaRegen: 1 }, minorDesc: '+1 Energy/s.', midName: 'Ley Conduit', midDesc: '+3 Energy/s · +20 Energy.', midStats: { manaRegen: 3, maxMana: 20 } },
    ],
  }),

  wand: buildWeaponTree({
    id: 'wand',
    name: 'Runic Wand',
    shortName: 'Wand',
    subtitle: 'Rapid bolts, glacial lances & agile spellcasting',
    iconKey: 'item_wand',
    color: '#9ee8ff',
    starterAbilityId: 'glacial_lance',
    originName: 'Runic Core',
    originDesc: 'Mastery web of quick wands. Fast casting, relentless sparks, low cooldowns.',
    sectors: [
      {
        name: 'Spark Barrage',
        color: '#ffe066',
        icon: 'icon_fireball',
        minorNamePrefix: 'Charged',
        minorStat: { spellPower: 2, attackSpeed: 0.02 },
        minorDesc: '+2 Spell · +2% Atk Spd.',
        notableNames: ['Arc Bolt', 'Overload', 'Conduit'],
        notableStats: [{ spellPower: 5, attackSpeed: 0.05 }, { critChance: 0.04, spellPower: 4 }, { cdr: 0.05, manaRegen: 1.5 }],
        notableDescs: ['+5 Spell · +5% Atk Spd.', '+4% Crit · +4 Spell.', '+5% CDR · +1.5/s.'],
        abilityId: 'aether_spark',
        abilityName: 'Aether Spark',
        abilityDesc: 'Fire 3 rapid lightning bolts.',
        keystoneName: 'Storm Weaver',
        keystoneDesc: 'Relentless wand volleys.',
        keystoneStats: { attackSpeed: 0.14, spellPower: 10, critChance: 0.05 },
        keystoneSpecial: 'Machine-gun arcane bolts across the room.',
      },
      {
        name: 'Frost Spires',
        color: '#6ec4ff',
        icon: 'icon_frost',
        minorNamePrefix: 'Crisp',
        minorStat: { maxMana: 10, spellPower: 1.5 },
        minorDesc: '+10 Energy · +1.5 Spell.',
        notableNames: ['Ice Needle', 'Chill Touch', 'Crystal Lens'],
        notableStats: [{ spellPower: 5, maxMana: 12 }, { dodge: 0.04, moveSpeed: 5 }, { critChance: 0.05, spellPower: 3 }],
        notableDescs: ['+5 Spell · +12 Energy.', '+4% Dodge · +5 Move.', '+5% Crit · +3 Spell.'],
        abilityId: 'frost_nova',
        abilityName: 'Frost Nova',
        abilityDesc: 'Blast enemies back with ice.',
        keystoneName: 'Glacial Focus',
        keystoneDesc: 'Razor-sharp frost casting.',
        keystoneStats: { spellPower: 12, maxMana: 28, manaRegen: 2 },
        keystoneSpecial: 'Sustained kiting and chilling power.',
      },
      {
        name: 'Blinkcraft',
        color: '#bd82ff',
        icon: 'icon_blink',
        minorNamePrefix: 'Quick',
        minorStat: { cdr: 0.02, dodge: 0.015 },
        minorDesc: '+2% CDR · +1.5% Dodge.',
        notableNames: ['Slip Step', 'Mana Surge', 'Rift Echo'],
        notableStats: [{ moveSpeed: 8, dodge: 0.04 }, { manaRegen: 2.5, maxMana: 12 }, { cdr: 0.06, spellPower: 4 }],
        notableDescs: ['+8 Move · +4% Dodge.', '+2.5/s · +12 Energy.', '+6% CDR · +4 Spell.'],
        abilityId: 'arcane_blink',
        abilityName: 'Arcane Blink',
        abilityDesc: 'Instant reposition & burst.',
        keystoneName: 'Phase Duelist',
        keystoneDesc: 'Spellcasting on the move.',
        keystoneStats: { cdr: 0.1, moveSpeed: 12, dodge: 0.06 },
        keystoneSpecial: 'Never stand still in combat.',
      },
    ],
    bridges: [
      { name: 'Pyre Bolt', color: '#ff8052', icon: 'icon_fireball', minorStat: { spellPower: 2 }, minorDesc: '+2 Spell.', midName: 'Fireball', midDesc: 'Explosive fire bolt.', midStats: { spellPower: 4 }, abilityId: 'fireball' },
      { name: 'Void Echo', color: '#cf7aff', icon: 'icon_blink', minorStat: { cdr: 0.02 }, minorDesc: '+2% CDR.', midName: 'Void Nova', midDesc: 'AoE stun pulse.', midStats: { spellPower: 4 }, abilityId: 'void_nova' },
      { name: 'Offhand Tome', color: '#9ee8ff', icon: 'item_amulet', minorStat: { maxMana: 10 }, minorDesc: '+10 Energy.', midName: 'Spell Battery', midDesc: '+30 Energy · +2.5/s.', midStats: { maxMana: 30, manaRegen: 2.5 } },
    ],
  }),

  bow: buildWeaponTree({
    id: 'bow',
    name: 'Longbow & Marksman',
    shortName: 'Bow',
    subtitle: 'Volleys, frost arrows, arrow storms & kiting mastery',
    iconKey: 'item_bow',
    color: '#a4e386',
    starterAbilityId: 'piercing_shot',
    originName: 'Yew Heart',
    originDesc: 'Mastery web of longbows. Strike from afar with volleys and precision.',
    sectors: [
      {
        name: 'Volleycraft',
        color: '#a4e386',
        icon: 'item_bow',
        minorNamePrefix: 'Swift',
        minorStat: { damage: 2, attackSpeed: 0.025 },
        minorDesc: '+2 Damage · +2.5% Atk Spd.',
        notableNames: ['Tight Draw', 'Quick Nock', 'Triple String'],
        notableStats: [{ damage: 5, attackSpeed: 0.04 }, { attackSpeed: 0.08, moveSpeed: 4 }, { damage: 4, cdr: 0.04 }],
        notableDescs: ['+5 Damage · +4% Atk Spd.', '+8% Atk Spd · +4 Move.', '+4 Damage · +4% CDR.'],
        abilityId: 'volley_fan',
        abilityName: 'Volley Fan',
        abilityDesc: 'Loose 5 arrows in a fan.',
        keystoneName: 'Windrunner',
        keystoneDesc: 'Endless arrows on the move.',
        keystoneStats: { attackSpeed: 0.14, moveSpeed: 12, damage: 7 },
        keystoneSpecial: 'Rain arrows while dancing out of reach.',
      },
      {
        name: 'Sharpshooter',
        color: '#ffd978',
        icon: 'icon_execute',
        minorNamePrefix: 'Steady',
        minorStat: { critChance: 0.02, damage: 1 },
        minorDesc: '+2% Crit · +1 Damage.',
        notableNames: ['Eagle Eye', 'Broadhead', 'Heartseeker'],
        notableStats: [{ critChance: 0.05, damage: 3 }, { damage: 6 }, { critChance: 0.05, lifesteal: 0.02 }],
        notableDescs: ['+5% Crit · +3 Damage.', '+6 Damage.', '+5% Crit · +2% Leech.'],
        abilityId: 'rain_of_arrows',
        abilityName: 'Arrow Storm',
        abilityDesc: 'Carpet an area in arrows.',
        keystoneName: 'Deadeye Sovereign',
        keystoneDesc: 'Peak bow lethality.',
        keystoneStats: { critChance: 0.1, damage: 11, cdr: 0.05 },
        keystoneSpecial: 'Crits shatter distant threats before they close in.',
      },
      {
        name: 'Frost Quiver',
        color: '#78e0ff',
        icon: 'icon_frost',
        minorNamePrefix: 'Winter',
        minorStat: { dodge: 0.015, moveSpeed: 3 },
        minorDesc: '+1.5% Dodge · +3 Move.',
        notableNames: ['Icicle Fletch', 'Ranger Step', 'Cold Focus'],
        notableStats: [{ damage: 3, spellPower: 3 }, { dodge: 0.06, moveSpeed: 8 }, { maxMana: 18, manaRegen: 1.5 }],
        notableDescs: ['+3 Damage · +3 Spell.', '+6% Dodge · +8 Move.', '+18 Energy · +1.5/s.'],
        abilityId: 'frost_arrow',
        abilityName: 'Frost Arrow',
        abilityDesc: 'Explosive chilling arrow.',
        keystoneName: 'Sylvan Sentinel',
        keystoneDesc: 'Master of range and control.',
        keystoneStats: { dodge: 0.08, moveSpeed: 12, cdr: 0.07 },
        keystoneSpecial: 'Keep entire rooms frozen at range.',
      },
    ],
    bridges: [
      { name: 'Smoke Screen', color: '#9ea6b8', icon: 'icon_smoke', minorStat: { dodge: 0.02 }, minorDesc: '+2% Dodge.', midName: 'Smoke Veil', midDesc: 'Evade & strike critically.', midStats: { dodge: 0.04 }, abilityId: 'smoke_veil' },
      { name: 'Keen Quiver', color: '#ffd978', icon: 'item_bow', minorStat: { damage: 2 }, minorDesc: '+2 Damage.', midName: 'Heavy String', midDesc: '+7 Damage · +3% Crit.', midStats: { damage: 7, critChance: 0.03 } },
      { name: 'Ranger Pace', color: '#65d999', icon: 'item_boots', minorStat: { moveSpeed: 4 }, minorDesc: '+4 Move Spd.', midName: 'Fleet Stride', midDesc: '+10 Move · +5% Atk Spd.', midStats: { moveSpeed: 10, attackSpeed: 0.05 } },
    ],
  }),

  crossbow: buildWeaponTree({
    id: 'crossbow',
    name: 'Heavy Arbalest',
    shortName: 'Crossbow',
    subtitle: 'Armor-piercing bolts, shrapnel blasts & siege ordnance',
    iconKey: 'item_crossbow',
    color: '#f2a452',
    starterAbilityId: 'heavy_bolt',
    originName: 'Steel Trigger',
    originDesc: 'Mastery web of heavy crossbows. Punch through armor with explosive bolts.',
    sectors: [
      {
        name: 'Siege Ordnance',
        color: '#ff7842',
        icon: 'icon_meteor',
        minorNamePrefix: 'Heavy',
        minorStat: { damage: 2.5 },
        minorDesc: '+2.5 Damage.',
        notableNames: ['Iron Prod', 'Explosive Tip', 'Blast Powder'],
        notableStats: [{ damage: 6, critChance: 0.02 }, { damage: 5, spellPower: 3 }, { cdr: 0.06, damage: 4 }],
        notableDescs: ['+6 Damage · +2% Crit.', '+5 Damage · +3 Spell.', '+6% CDR · +4 Damage.'],
        abilityId: 'siege_bolt',
        abilityName: 'Siege Bolt',
        abilityDesc: 'Explosive bolt that stuns foes.',
        keystoneName: 'Siege Engine',
        keystoneDesc: 'Artillery in your hands.',
        keystoneStats: { damage: 13, maxHp: 22, cdr: 0.07 },
        keystoneSpecial: 'Turn corridors into demolition zones.',
      },
      {
        name: 'Shrapnel',
        color: '#f2bd57',
        icon: 'icon_fireball',
        minorNamePrefix: 'Jagged',
        minorStat: { critChance: 0.02, damage: 1 },
        minorDesc: '+2% Crit · +1 Damage.',
        notableNames: ['Scatter Load', 'Flak Burst', 'Quick Crank'],
        notableStats: [{ damage: 4, critChance: 0.03 }, { lifesteal: 0.02, damage: 4 }, { attackSpeed: 0.08, cdr: 0.04 }],
        notableDescs: ['+4 Damage · +3% Crit.', '+2% Leech · +4 Damage.', '+8% Atk Spd · +4% CDR.'],
        abilityId: 'shrapnel_blast',
        abilityName: 'Shrapnel Blast',
        abilityDesc: 'Fire 7 close-range iron bolts.',
        keystoneName: 'Flak Master',
        keystoneDesc: 'Shred swarms up close or far.',
        keystoneStats: { critChance: 0.08, attackSpeed: 0.1, damage: 8 },
        keystoneSpecial: 'Brutal spread bolts decimate packs.',
      },
      {
        name: 'Fortified Aim',
        color: '#a8bfff',
        icon: 'icon_shield',
        minorNamePrefix: 'Braced',
        minorStat: { armor: 1.5, maxHp: 8 },
        minorDesc: '+1.5 Armor · +8 HP.',
        notableNames: ['Pavise Brace', 'Steady Breath', 'Iron Nerves'],
        notableStats: [{ armor: 4, maxHp: 16 }, { manaRegen: 1.5, maxMana: 16 }, { maxHp: 24, critChance: 0.03 }],
        notableDescs: ['+4 Armor · +16 HP.', '+1.5/s · +16 Energy.', '+24 HP · +3% Crit.'],
        abilityId: 'smoke_veil',
        abilityName: 'Smoke Veil',
        abilityDesc: 'Evade & land deadly bolts.',
        keystoneName: 'Iron Marksman',
        keystoneDesc: 'Stand your ground and fire.',
        keystoneStats: { armor: 8, maxHp: 32, critChance: 0.05 },
        keystoneSpecial: 'Shrug off return fire while reloading.',
      },
    ],
    bridges: [
      { name: 'Pinning Shot', color: '#f2c86b', icon: 'item_crossbow', minorStat: { damage: 2 }, minorDesc: '+2 Damage.', midName: 'Steel Bolt', midDesc: '+7 Damage · +2% Crit.', midStats: { damage: 7, critChance: 0.02 } },
      { name: 'Reload Drills', color: '#65d999', icon: 'icon_dash', minorStat: { attackSpeed: 0.025 }, minorDesc: '+2.5% Atk Spd.', midName: 'Fast Winch', midDesc: '+9% Atk Spd · +5% CDR.', midStats: { attackSpeed: 0.09, cdr: 0.05 } },
      { name: 'Volley Rig', color: '#ff9652', icon: 'icon_venom', minorStat: { cdr: 0.02 }, minorDesc: '+2% CDR.', midName: 'Volley Fan', midDesc: 'Fan of piercing shots.', midStats: { damage: 3 }, abilityId: 'volley_fan' },
    ],
  }),

  shield: buildWeaponTree({
    id: 'shield',
    name: 'Tower Shield Vanguard',
    shortName: 'Shield',
    subtitle: 'Crushing shield bashes, armor scaling & unbreakable walls',
    iconKey: 'item_square_shield',
    color: '#a8c8ff',
    starterAbilityId: 'shield_bash',
    originName: 'Aegis Crest',
    originDesc: 'Mastery web of main-hand shields. Turn Armor into raw smashing power.',
    sectors: [
      {
        name: 'Juggernaut Wall',
        color: '#a8c8ff',
        icon: 'item_square_shield',
        minorNamePrefix: 'Iron',
        minorStat: { armor: 2.5, maxHp: 8 },
        minorDesc: '+2.5 Armor · +8 Max HP.',
        notableNames: ['Steel Face', 'Rim Spike', 'Fortified'],
        notableStats: [{ armor: 5, damage: 2 }, { damage: 4, maxHp: 16 }, { armor: 6, maxHp: 22 }],
        notableDescs: ['+5 Armor · +2 Damage.', '+4 Damage · +16 HP.', '+6 Armor · +22 HP.'],
        abilityId: 'bastion_slam',
        abilityName: 'Bastion Slam',
        abilityDesc: 'Crush foes with armor-scaled slam.',
        keystoneName: 'Living Citadel',
        keystoneDesc: 'Unmovable fortress.',
        keystoneStats: { armor: 14, maxHp: 46, damage: 6 },
        keystoneSpecial: 'Armor converts directly into lethal shield bashes.',
      },
      {
        name: 'Aegis Pulse',
        color: '#f2c86b',
        icon: 'icon_shield',
        minorNamePrefix: 'Radiant',
        minorStat: { maxHp: 12, cdr: 0.015 },
        minorDesc: '+12 Max HP · +1.5% CDR.',
        notableNames: ['Sanctuary', 'Echoing Plate', 'Light Ward'],
        notableStats: [{ maxHp: 26, armor: 2 }, { cdr: 0.06, manaRegen: 1.5 }, { armor: 5, lifesteal: 0.02 }],
        notableDescs: ['+26 HP · +2 Armor.', '+6% CDR · +1.5/s.', '+5 Armor · +2% Leech.'],
        abilityId: 'iron_bulwark',
        abilityName: 'Aegis Pulse',
        abilityDesc: 'Golden armor-scaling wave.',
        keystoneName: 'Golden Bastion',
        keystoneDesc: 'Every block fuels retaliation.',
        keystoneStats: { armor: 10, maxHp: 38, cdr: 0.08 },
        keystoneSpecial: 'Constant healing shockwaves punish attackers.',
      },
      {
        name: 'Warlord Charge',
        color: '#f2784b',
        icon: 'icon_warcry',
        minorNamePrefix: 'Battering',
        minorStat: { damage: 2, armor: 1 },
        minorDesc: '+2 Damage · +1 Armor.',
        notableNames: ['Ram Speed', 'Heavy Bash', 'Rally Call'],
        notableStats: [{ moveSpeed: 7, damage: 3 }, { damage: 6, critChance: 0.02 }, { maxHp: 22, lifesteal: 0.03 }],
        notableDescs: ['+7 Move · +3 Damage.', '+6 Damage · +2% Crit.', '+22 HP · +3% Leech.'],
        abilityId: 'war_cry',
        abilityName: 'War Cry',
        abilityDesc: 'Heal & fortify defenses.',
        keystoneName: 'Unstoppable Ram',
        keystoneDesc: 'Break through every horde.',
        keystoneStats: { damage: 10, moveSpeed: 10, lifesteal: 0.04 },
        keystoneSpecial: 'Turn defense into relentless aggression.',
      },
    ],
    bridges: [
      { name: 'Fortress Ring', color: '#a8c8ff', icon: 'icon_warcry', minorStat: { armor: 2 }, minorDesc: '+2 Armor.', midName: 'Fortress Pulse', midDesc: 'Heal & crush nearby foes.', midStats: { maxHp: 18 }, abilityId: 'fortress_pulse' },
      { name: 'Sturdy Stride', color: '#f2c86b', icon: 'item_greaves', minorStat: { maxHp: 10 }, minorDesc: '+10 HP.', midName: 'Iron Boots', midDesc: '+26 HP · +5 Armor.', midStats: { maxHp: 26, armor: 5 } },
      { name: 'Spiked Rim', color: '#eb6759', icon: 'icon_quake', minorStat: { damage: 2 }, minorDesc: '+2 Damage.', midName: 'Thorns Edge', midDesc: '+6 Damage · +4 Armor.', midStats: { damage: 6, armor: 4 } },
    ],
  }),

  unarmed: buildWeaponTree({
    id: 'unarmed',
    name: 'Bare-Fist Brawler',
    shortName: 'Fists',
    subtitle: 'Rapid combos, iron palms, chi dashes & inner resilience',
    iconKey: 'icon_quake',
    color: '#ffd994',
    starterAbilityId: 'iron_palm',
    originName: 'Iron Knuckles',
    originDesc: 'Mastery web of unarmed combat. Fight without steel using speed, grit & chi.',
    sectors: [
      {
        name: 'Iron Fist',
        color: '#ffd994',
        icon: 'icon_quake',
        minorNamePrefix: 'Hard',
        minorStat: { damage: 2.5, armor: 0.5 },
        minorDesc: '+2.5 Damage · +0.5 Armor.',
        notableNames: ['Knuckle Wrap', 'Heavy Hook', 'Bone Strike'],
        notableStats: [{ damage: 5, critChance: 0.02 }, { damage: 6, lifesteal: 0.02 }, { damage: 5, maxHp: 14 }],
        notableDescs: ['+5 Damage · +2% Crit.', '+6 Damage · +2% Leech.', '+5 Damage · +14 HP.'],
        abilityId: 'ground_stomp',
        abilityName: 'Quake Stomp',
        abilityDesc: 'Shatter stone & stun nearby foes.',
        keystoneName: 'Diamond Knuckles',
        keystoneDesc: 'Fists hit harder than forged steel.',
        keystoneStats: { damage: 14, maxHp: 26, critChance: 0.05 },
        keystoneSpecial: 'Bare-handed strikes rival colossal weapons.',
      },
      {
        name: 'Cyclone Palms',
        color: '#65d999',
        icon: 'icon_whirlwind',
        minorNamePrefix: 'Swift',
        minorStat: { attackSpeed: 0.035, moveSpeed: 2 },
        minorDesc: '+3.5% Atk Spd · +2 Move.',
        notableNames: ['Blur Hands', 'Quick Jab', 'Open Flow'],
        notableStats: [{ attackSpeed: 0.08, dodge: 0.02 }, { damage: 4, attackSpeed: 0.06 }, { moveSpeed: 8, cdr: 0.04 }],
        notableDescs: ['+8% Atk Spd · +2% Dodge.', '+4 Damage · +6% Atk Spd.', '+8 Move · +4% CDR.'],
        abilityId: 'rapid_flurry',
        abilityName: 'Rapid Flurry',
        abilityDesc: 'Barrage every nearby foe.',
        keystoneName: 'Thousand Palms',
        keystoneDesc: 'Blinding brawler tempo.',
        keystoneStats: { attackSpeed: 0.16, moveSpeed: 12, cdr: 0.07 },
        keystoneSpecial: 'Unleash unstoppable fist barrages.',
      },
      {
        name: 'Inner Chi',
        color: '#7ee6d6',
        icon: 'icon_dash',
        minorNamePrefix: 'Calm',
        minorStat: { dodge: 0.02, maxHp: 8 },
        minorDesc: '+2% Dodge · +8 HP.',
        notableNames: ['Stone Body', 'Steady Breath', 'Siphon Palm'],
        notableStats: [{ armor: 4, maxHp: 18 }, { manaRegen: 2, cdr: 0.05 }, { lifesteal: 0.04, dodge: 0.03 }],
        notableDescs: ['+4 Armor · +18 HP.', '+2/s · +5% CDR.', '+4% Leech · +3% Dodge.'],
        abilityId: 'chi_dash',
        abilityName: 'Chi Dash',
        abilityDesc: 'Burst through enemies cleanly.',
        keystoneName: 'Ascendant Monk',
        keystoneDesc: 'Unbreakable mind and body.',
        keystoneStats: { maxHp: 38, armor: 7, lifesteal: 0.05 },
        keystoneSpecial: 'Self-sustaining martial artist.',
      },
    ],
    bridges: [
      { name: 'Leech Flurry', color: '#c48aff', icon: 'icon_execute', minorStat: { lifesteal: 0.015 }, minorDesc: '+1.5% Leech.', midName: 'Phantom Flurry', midDesc: 'Shadow strikes that drain HP.', midStats: { damage: 4 }, abilityId: 'phantom_flurry' },
      { name: 'Iron Skin', color: '#f2c86b', icon: 'item_armor', minorStat: { armor: 2 }, minorDesc: '+2 Armor.', midName: 'Tough Hide', midDesc: '+6 Armor · +24 HP.', midStats: { armor: 6, maxHp: 24 } },
      { name: 'Vital Surge', color: '#65d999', icon: 'icon_warcry', minorStat: { maxHp: 10 }, minorDesc: '+10 HP.', midName: 'Inner Fire', midDesc: '+6 Damage · +20 HP.', midStats: { damage: 6, maxHp: 20 } },
    ],
  }),
};
