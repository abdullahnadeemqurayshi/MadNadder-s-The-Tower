import { CLASSES, DIFFICULTY_MODS, ELEMENT_META, RARITY_META, SKILL_TREES } from './constants';
import type {
  ArmorType,
  ClassId,
  CompanionKind,
  ComputedStats,
  DifficultyId,
  ElementType,
  EquipSlot,
  GearClass,
  GearCondition,
  Item,
  Rarity,
  ShopItem,
  SocketKind,
  StatBlock,
  WeaponSocket,
  WeaponType,
} from './types';

let itemSeq = 1;
const uid = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${itemSeq++}`;

export const CONDITION_META: Record<
  GearCondition,
  {
    label: string;
    color: string;
    dmgMult: number;
    armorMult: number;
    hpMult: number;
    critBonus: number;
    spdBonus: number;
    valueMult: number;
    flavor: string;
  }
> = {
  cracked: { label: 'Cracked', color: '#c9716b', dmgMult: 0.94, armorMult: 0.82, hpMult: 0.88, critBonus: 0, spdBonus: 0, valueMult: 0.72, flavor: 'Fractured seams reduce protection.' },
  dull: { label: 'Dull', color: '#a89f96', dmgMult: 0.86, armorMult: 1, hpMult: 1, critBonus: -0.02, spdBonus: 0, valueMult: 0.78, flavor: 'Blunted edge bites less deeply.' },
  worn: { label: 'Worn', color: '#b4afa8', dmgMult: 1, armorMult: 1, hpMult: 1, critBonus: 0, spdBonus: 0, valueMult: 1, flavor: 'Battle-tested and serviceable.' },
  tempered: { label: 'Tempered', color: '#7cc4fa', dmgMult: 1.1, armorMult: 1.05, hpMult: 1.04, critBonus: 0.03, spdBonus: 0.03, valueMult: 1.18, flavor: 'Quenched cleanly for sharper force.' },
  tough: { label: 'Tough', color: '#6fd48e', dmgMult: 1.02, armorMult: 1.22, hpMult: 1.16, critBonus: 0, spdBonus: 0, valueMult: 1.2, flavor: 'Reinforced to endure brutal blows.' },
  masterwork: { label: 'Masterwork', color: '#cfa0ff', dmgMult: 1.16, armorMult: 1.14, hpMult: 1.12, critBonus: 0.04, spdBonus: 0.06, valueMult: 1.38, flavor: 'Balanced to a master’s standard.' },
  pristine: { label: 'Pristine', color: '#f7c95c', dmgMult: 1.24, armorMult: 1.24, hpMult: 1.2, critBonus: 0.06, spdBonus: 0.08, valueMult: 1.55, flavor: 'Unblemished craft of rare poise.' },
};

export const GEAR_CLASS_META: Record<GearClass, { label: string; color: string; desc: string }> = {
  onehanded: { label: 'One-Handed', color: '#b9c6db', desc: 'Pairs with an off-hand shield or twin blade.' },
  twohanded: { label: 'Two-Handed', color: '#f0a65a', desc: 'Occupies both hands for heavy reach or cleave.' },
  light: { label: 'Light', color: '#7be09f', desc: 'Agile frame; light shields can bash in main hand.' },
  medium: { label: 'Medium', color: '#7cc4fa', desc: 'Balanced mobility and reliable plating.' },
  heavy: { label: 'Heavy', color: '#e08972', desc: 'Thick defense at modest weight.' },
};

export const COMPANION_META: Record<CompanionKind, { name: string; role: string; accent: string; desc: string }> = {
  wisp: { name: 'Aether Wisp', role: 'Arcane Spirit', accent: '#69d7ff', desc: 'Hovers beside you, firing homing arcane bolts & restoring Energy.' },
  squire: { name: 'Iron Squire', role: 'Vanguard Aide', accent: '#f0a65a', desc: 'Intercepts nearby foes with blade & shield strikes and guards your flank.' },
  husky: { name: 'Pack Husky', role: 'Trail Hound', accent: '#a8e6ff', desc: 'Races to scoop up gold & potions in saddlebags and snaps foes with quick bites.' },
};

export function getCompanionKindForClass(classId: ClassId): CompanionKind {
  if (classId === 'mage') return 'wisp';
  if (classId === 'rogue') return 'husky';
  return 'squire';
}

const PREFIXES: Record<Rarity, string[]> = {
  common: ['Worn', 'Iron', 'Sturdy', 'Plain', 'Ashen'],
  uncommon: ['Tempered', 'Keen', 'Gilded', 'Hollow', 'Mossforged'],
  rare: ['Runed', 'Frostbound', 'Emberforged', 'Spectral', 'Sovereign'],
  epic: ['Obsidian', 'Abyssal', 'Starlit', 'Bloodoath', 'Dreadborn'],
  legendary: ['Crownbreaker', 'Solstice', 'Archon’s', 'Nightfall', 'Eternal'],
  mythic: ['Astral', 'Seraphic', 'Voidforged', 'Primordial', 'Godslayer'],
  boss: ['Sovereign’s', 'Cataclysm', 'Warden-Forged', 'Sanctum'],
};

interface SlotBaseSpec {
  name: string;
  spriteKey: string;
  affinity?: ClassId;
  weaponType?: WeaponType;
  armorType?: ArmorType;
  gearClass?: GearClass;
  isSword?: boolean;
  isLightShield?: boolean;
  cleave?: boolean;
  attackRangeBonus?: number;
  armorPierce?: number;
  stunChance?: number;
  bleedChance?: number;
  traits?: string[];
}

const SLOT_BASES: Record<EquipSlot, SlotBaseSpec[]> = {
  weapon: [
    // Swords (Dual-Wield eligible!)
    { name: 'Longsword', spriteKey: 'item_sword', affinity: 'warrior', weaponType: 'sword', gearClass: 'onehanded', isSword: true, cleave: true, traits: ['Sword · Dual-Wield', 'Balanced Arc'] },
    { name: 'Warblade', spriteKey: 'item_sword', affinity: 'warrior', weaponType: 'sword', gearClass: 'onehanded', isSword: true, cleave: true, traits: ['Sword · Dual-Wield', 'Heavy Slash'] },
    { name: 'Sabre', spriteKey: 'item_sabre', affinity: 'rogue', weaponType: 'sabre', gearClass: 'light', isSword: true, bleedChance: 0.22, traits: ['Sword · Dual-Wield', 'Bleed 22%', 'Swift Curve'] },
    { name: 'Falchion', spriteKey: 'item_falchion', affinity: 'warrior', weaponType: 'falchion', gearClass: 'onehanded', isSword: true, cleave: true, bleedChance: 0.16, traits: ['Sword · Dual-Wield', 'Wide Cleave', 'Bleed 16%'] },
    // Two-Handed Weapons (auto-unequips offhand!)
    { name: 'Zweihander', spriteKey: 'item_zweihander', affinity: 'warrior', weaponType: 'zweihander', gearClass: 'twohanded', cleave: true, attackRangeBonus: 18, stunChance: 0.12, traits: ['Two-Handed', 'Reach +18', 'Massive Cleave', 'Stun 12%'] },
    { name: 'Halberd', spriteKey: 'item_halberd', affinity: 'warrior', weaponType: 'halberd', gearClass: 'twohanded', cleave: true, attackRangeBonus: 22, armorPierce: 0.28, traits: ['Two-Handed', 'Reach +22', 'Armor Pierce 28%', 'Sweep'] },
    { name: 'War Spear', spriteKey: 'item_spear', affinity: 'warrior', weaponType: 'spear', gearClass: 'twohanded', attackRangeBonus: 24, armorPierce: 0.34, traits: ['Two-Handed', 'Reach +24', 'Armor Pierce 34%'] },
    // Blunt & Agile
    { name: 'Flanged Mace', spriteKey: 'item_mace', affinity: 'warrior', weaponType: 'mace', gearClass: 'heavy', armorPierce: 0.25, stunChance: 0.22, traits: ['Heavy', 'Armor Pierce 25%', 'Stun 22%'] },
    { name: 'Twin Dagger', spriteKey: 'item_dagger', affinity: 'rogue', weaponType: 'dagger', gearClass: 'light', bleedChance: 0.2, traits: ['Light', 'Crit Surge', 'Bleed 20%'] },
    { name: 'Stiletto', spriteKey: 'item_dagger', affinity: 'rogue', weaponType: 'dagger', gearClass: 'light', armorPierce: 0.22, traits: ['Light', 'Armor Pierce 22%', 'Rapid'] },
    // Arcane
    { name: 'Arcane Staff', spriteKey: 'item_staff', affinity: 'mage', weaponType: 'staff', gearClass: 'twohanded', attackRangeBonus: 10, traits: ['Two-Handed', 'Spell Conduit'] },
    { name: 'Ashen Rod', spriteKey: 'item_staff', affinity: 'mage', weaponType: 'staff', gearClass: 'onehanded', traits: ['One-Handed', 'Focus Cast'] },
    // Light Shield usable as a main-hand bashing weapon!
    { name: 'Round Shield', spriteKey: 'item_round_shield', weaponType: 'shield', gearClass: 'light', isLightShield: true, stunChance: 0.26, traits: ['Light Shield', 'Main-Hand Bash', 'Stun 26%'] },
  ],
  offhand: [
    { name: 'Tower Shield', spriteKey: 'item_shield', affinity: 'warrior', weaponType: 'shield', gearClass: 'heavy', traits: ['Heavy Block', '+Armor'] },
    { name: 'Square Shield', spriteKey: 'item_square_shield', affinity: 'warrior', weaponType: 'shield', gearClass: 'medium', traits: ['Wall Guard', 'Brace'] },
    { name: 'Round Shield', spriteKey: 'item_round_shield', weaponType: 'shield', gearClass: 'light', isLightShield: true, stunChance: 0.26, traits: ['Light Shield', 'Main-Hand Bash', 'Stun 26%'] },
    { name: 'Buckler', spriteKey: 'item_round_shield', weaponType: 'shield', gearClass: 'light', isLightShield: true, stunChance: 0.2, traits: ['Light Shield', 'Main-Hand Bash', 'Parry'] },
    { name: 'Offhand Sabre', spriteKey: 'item_sabre', affinity: 'rogue', weaponType: 'sabre', gearClass: 'light', isSword: true, bleedChance: 0.16, traits: ['Sword · Dual-Wield', 'Swift Parry'] },
    { name: 'Guard Blade', spriteKey: 'item_sword', affinity: 'warrior', weaponType: 'sword', gearClass: 'onehanded', isSword: true, traits: ['Sword · Dual-Wield', 'Counter'] },
    { name: 'Grimoire', spriteKey: 'item_staff', affinity: 'mage', weaponType: 'grimoire', gearClass: 'light', traits: ['Light Tome', 'Energy Regen'] },
    { name: 'Parrying Dirk', spriteKey: 'item_dagger', affinity: 'rogue', weaponType: 'dagger', gearClass: 'light', traits: ['Light', 'Dodge +Crit'] },
  ],
  armor: [
    { name: 'Leather Tunic', spriteKey: 'item_leather', affinity: 'rogue', armorType: 'leather', gearClass: 'light', traits: ['Light Armor', 'Agile Dodge'] },
    { name: 'Padded Gambeson', spriteKey: 'item_gambeson', armorType: 'gambeson', gearClass: 'light', traits: ['Light Armor', 'Quick Stride'] },
    { name: 'Silk Vestment', spriteKey: 'item_silk', affinity: 'mage', armorType: 'silk', gearClass: 'light', traits: ['Light Armor', 'Arcane Flow'] },
    { name: 'Chainmail Hauberk', spriteKey: 'item_chainmail', armorType: 'chainmail', gearClass: 'medium', traits: ['Medium Armor', 'Slash Guard'] },
    { name: 'Lamellar Coat', spriteKey: 'item_lamellar', armorType: 'lamellar', gearClass: 'medium', traits: ['Medium Armor', 'Layered Plates'] },
    { name: 'Brigandine', spriteKey: 'item_armor', armorType: 'brigandine', gearClass: 'medium', traits: ['Medium Armor', 'Riveted Guard'] },
    { name: 'Scale Mail', spriteKey: 'item_lamellar', affinity: 'warrior', armorType: 'scale', gearClass: 'heavy', traits: ['Heavy Armor', 'Deflect'] },
    { name: 'Plate Mail', spriteKey: 'item_plate', affinity: 'warrior', armorType: 'plate', gearClass: 'heavy', traits: ['Heavy Armor', 'Fortress Ward'] },
  ],
  helmet: [
    { name: 'Sallet Helm', spriteKey: 'item_helmet', gearClass: 'medium', traits: ['Medium Guard'] },
    { name: 'Iron Visor', spriteKey: 'item_helmet', affinity: 'warrior', gearClass: 'heavy', traits: ['Heavy Guard'] },
    { name: 'Cowl of Ash', spriteKey: 'item_helmet', affinity: 'mage', gearClass: 'light', traits: ['Light Focus'] },
    { name: 'Shadow Hood', spriteKey: 'item_helmet', affinity: 'rogue', gearClass: 'light', traits: ['Light Stealth'] },
  ],
  ring: [
    { name: 'Signet Ring', spriteKey: 'item_ring' },
    { name: 'Band of Embers', spriteKey: 'item_ring' },
    { name: 'Vowkeeper Band', spriteKey: 'item_ring' },
  ],
  amulet: [
    { name: 'Relic Talisman', spriteKey: 'item_amulet' },
    { name: 'Gilded Medallion', spriteKey: 'item_amulet' },
    { name: 'Heartstone Pendant', spriteKey: 'item_amulet' },
  ],
};

const FLAVOR_LINES = [
  'Forged deep beneath the outer spire.',
  'Still faintly warm with old torchlight.',
  'Etched with the names of forgotten climbers.',
  'Hums softly when nearing the fifth seal.',
  'Cold iron steeped in silent crypt air.',
  'Recovered from a fallen warden’s satchel.',
];

const ELEMENTS: ElementType[] = ['fire', 'frost', 'lightning', 'venom', 'void'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function createElementalSocket(element: ElementType, rarity: Rarity): WeaponSocket {
  const meta = ELEMENT_META[element];
  const bonus = rarity === 'boss' ? 10 : rarity === 'mythic' ? 8 : rarity === 'legendary' ? 6 : 3;
  return {
    slotIndex: 0,
    kind: 'elemental',
    filled: true,
    element,
    label: `${meta.label} Imbue`,
    effectDesc: `${meta.proc} · +${bonus} Elem. DMG`,
    color: meta.color,
    statBonus: { damage: bonus, spellPower: Math.round(bonus * 0.6) },
  };
}

export function createPassiveSocket(rarity: Rarity): WeaponSocket {
  const mult = rarity === 'boss' ? 2.4 : rarity === 'mythic' ? 1.9 : rarity === 'legendary' ? 1.5 : rarity === 'epic' ? 1.25 : 1;
  const presets: { label: string; desc: string; color: string; stats: StatBlock }[] = [
    { label: 'Vitality Core', desc: `+${Math.round(24 * mult)} Max HP · +${Math.round(3 * mult)} Armor`, color: '#e05a6d', stats: { maxHp: Math.round(24 * mult), armor: Math.round(3 * mult) } },
    { label: 'Precision Rune', desc: `+${Math.round(4 * mult)}% Crit · +${Math.round(6 * mult)}% Atk Spd`, color: '#f2b84b', stats: { critChance: Number((0.04 * mult).toFixed(2)), attackSpeed: Number((0.06 * mult).toFixed(2)) } },
    { label: 'Aether Vessel', desc: `+${Math.round(20 * mult)} Max Energy · +${Math.round(2 * mult)} Regen/s`, color: '#63a4f5', stats: { maxMana: Math.round(20 * mult), manaRegen: Math.max(1, Math.round(2 * mult)) } },
    { label: 'Leech Sigil', desc: `+${Math.round(3 * mult)}% Lifesteal · +${Math.round(8 * mult)} Move Spd`, color: '#5ec97e', stats: { lifesteal: Number((0.03 * mult).toFixed(2)), moveSpeed: Math.round(8 * mult) } },
  ];
  const p = pick(presets);
  return {
    slotIndex: 1,
    kind: 'passive',
    filled: true,
    label: p.label,
    effectDesc: p.desc,
    color: p.color,
    statBonus: p.stats,
  };
}

export function createAbilitySocket(rarity: Rarity): WeaponSocket {
  const mult = rarity === 'boss' ? 1.8 : rarity === 'mythic' ? 1.5 : rarity === 'legendary' ? 1.25 : 1;
  const presets: { label: string; desc: string; color: string; dmg?: number; cost?: number; cd?: number }[] = [
    { label: 'Echo Prism', desc: `+${Math.round(14 * mult)}% Ability DMG`, color: '#c47dff', dmg: Number((0.14 * mult).toFixed(2)) },
    { label: 'Frugal Glyph', desc: `-${Math.min(35, Math.round(14 * mult))}% Energy Cost`, color: '#69caff', cost: -Math.min(0.35, Number((0.14 * mult).toFixed(2))) },
    { label: 'Chrono Shard', desc: `-${Math.min(30, Math.round(12 * mult))}% Ability Cooldown`, color: '#f5d27a', cd: -Math.min(0.3, Number((0.12 * mult).toFixed(2))) },
    { label: 'Spellburst Gem', desc: `+${Math.round(10 * mult)}% Ability DMG · -${Math.min(20, Math.round(8 * mult))}% Cost`, color: '#ff78b8', dmg: Number((0.1 * mult).toFixed(2)), cost: -Math.min(0.2, Number((0.08 * mult).toFixed(2))) },
  ];
  const p = pick(presets);
  return {
    slotIndex: 2,
    kind: 'ability',
    filled: true,
    label: p.label,
    effectDesc: p.desc,
    color: p.color,
    abilityDmgMult: p.dmg,
    abilityCostMult: p.cost,
    abilityCdMult: p.cd,
  };
}

export function createAscendedSocket(rarity: Rarity): WeaponSocket {
  const isBoss = rarity === 'boss';
  return {
    slotIndex: 3,
    kind: 'ascended',
    filled: true,
    label: isBoss ? 'Boss Resonance' : 'Mythic Crest',
    effectDesc: isBoss
      ? '+18% Ability DMG · +6% Crit · +4% Lifesteal'
      : '+12% Ability DMG · +4% Crit · +20 HP',
    color: isBoss ? '#ff8c2b' : '#ff5fa2',
    abilityDmgMult: isBoss ? 0.18 : 0.12,
    statBonus: isBoss
      ? { critChance: 0.06, lifesteal: 0.04, maxHp: 35 }
      : { critChance: 0.04, maxHp: 20 },
  };
}

export function rollWeaponSockets(rarity: Rarity): { sockets: WeaponSocket[]; maxSockets: number } {
  let maxSockets = 1;
  if (rarity === 'common') maxSockets = 1;
  else if (rarity === 'uncommon') maxSockets = Math.random() < 0.55 ? 2 : 1;
  else if (rarity === 'rare') maxSockets = 2;
  else if (rarity === 'epic') maxSockets = Math.random() < 0.65 ? 3 : 2;
  else if (rarity === 'legendary') maxSockets = 3;
  else if (rarity === 'mythic') maxSockets = Math.random() < 0.7 ? 4 : 3;
  else if (rarity === 'boss') maxSockets = 4;

  const sockets: WeaponSocket[] = [];
  for (let i = 0; i < maxSockets; i++) {
    // 1st=elemental, 2nd=passive, 3rd=ability, 4th=ascended
    const fillChance = rarity === 'common' ? 0.5 : rarity === 'uncommon' ? 0.72 : 1;
    if (Math.random() <= fillChance) {
      if (i === 0) sockets.push(createElementalSocket(pick(ELEMENTS), rarity));
      else if (i === 1) sockets.push(createPassiveSocket(rarity));
      else if (i === 2) sockets.push(createAbilitySocket(rarity));
      else sockets.push(createAscendedSocket(rarity));
    } else {
      const kind: SocketKind = i === 0 ? 'elemental' : i === 1 ? 'passive' : i === 2 ? 'ability' : 'ascended';
      const label =
        kind === 'elemental'
          ? 'Empty Element Socket'
          : kind === 'passive'
          ? 'Empty Hero Socket'
          : kind === 'ability'
          ? 'Empty Ability Socket'
          : 'Empty Ascended Socket';
      sockets.push({
        slotIndex: i,
        kind,
        filled: false,
        label,
        effectDesc: 'Socket a rune in Inventory to activate',
        color: '#575266',
      });
    }
  }
  return { sockets, maxSockets };
}

export function getSocketImbueCost(item: Item, slotIndex: number): number {
  const rarityMult = RARITY_META[item.rarity].mult;
  return Math.round((24 + slotIndex * 18 + item.level * 6) * (0.7 + rarityMult * 0.2));
}

export function imbueWeaponSocket(item: Item, slotIndex: number, chosenElement?: ElementType): Item {
  if (!item.sockets || slotIndex < 0 || slotIndex >= item.sockets.length) return item;
  const nextSockets = [...item.sockets];
  if (slotIndex === 0) nextSockets[0] = createElementalSocket(chosenElement ?? pick(ELEMENTS), item.rarity);
  else if (slotIndex === 1) nextSockets[1] = createPassiveSocket(item.rarity);
  else if (slotIndex === 2) nextSockets[2] = createAbilitySocket(item.rarity);
  else nextSockets[3] = createAscendedSocket(item.rarity);
  return { ...item, sockets: nextSockets };
}

/**
 * Rolls non-boss rarity tiers. `boss` rarity NEVER rolls from normal loot, chests, or shops —
 * it is strictly reserved for boss drops via explicit `rarity: 'boss'`.
 */
export function rollRarity(floor: number, difficulty: DifficultyId, guaranteedMin?: Rarity): Rarity {
  const bonus = DIFFICULTY_MODS[difficulty].lootBonus + floor * 0.06;
  const r = Math.random() / Math.min(1.9, bonus);
  let rarity: Rarity = 'common';
  if (floor >= 5 && r < 0.015) rarity = 'mythic';
  else if (r < 0.055) rarity = 'legendary';
  else if (r < 0.16) rarity = 'epic';
  else if (r < 0.36) rarity = 'rare';
  else if (r < 0.67) rarity = 'uncommon';

  if (guaranteedMin && guaranteedMin !== 'boss') {
    const order: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
    if (order.indexOf(rarity) < order.indexOf(guaranteedMin)) {
      rarity = guaranteedMin;
    }
  }
  return rarity;
}

function rollCondition(rarity: Rarity): GearCondition {
  const r = Math.random();
  if (rarity === 'boss') return r < 0.7 ? 'pristine' : 'masterwork';
  if (rarity === 'mythic') return r < 0.45 ? 'pristine' : r < 0.85 ? 'masterwork' : 'tempered';
  if (rarity === 'legendary') return r < 0.25 ? 'pristine' : r < 0.6 ? 'masterwork' : r < 0.85 ? 'tough' : 'tempered';
  if (rarity === 'epic') return r < 0.35 ? 'masterwork' : r < 0.65 ? 'tempered' : r < 0.9 ? 'tough' : 'worn';
  if (rarity === 'rare') return r < 0.3 ? 'tempered' : r < 0.55 ? 'tough' : r < 0.85 ? 'worn' : 'dull';
  if (rarity === 'uncommon') return r < 0.22 ? 'tempered' : r < 0.42 ? 'tough' : r < 0.72 ? 'worn' : r < 0.86 ? 'dull' : 'cracked';
  return r < 0.14 ? 'tough' : r < 0.46 ? 'worn' : r < 0.72 ? 'dull' : 'cracked';
}

export function generateItem(
  floor: number,
  difficulty: DifficultyId,
  opts?: { slot?: EquipSlot; rarity?: Rarity; classHint?: ClassId; spriteKey?: string; customName?: string; element?: ElementType }
): Item {
  const slots: EquipSlot[] = ['weapon', 'offhand', 'armor', 'helmet', 'ring', 'amulet'];
  const slot = opts?.slot ?? pick(slots);
  const rarity = opts?.rarity ?? rollRarity(floor, difficulty);
  const mult = RARITY_META[rarity].mult;
  const scale = (1 + (floor - 1) * 0.22) * mult;

  const pool = SLOT_BASES[slot];
  let base = pool[0];
  if (opts?.spriteKey) {
    const exact = pool.filter((b) => b.spriteKey === opts.spriteKey);
    base = exact.length > 0 ? pick(exact) : pool[0];
  } else {
    const preferred = opts?.classHint
      ? pool.filter((b) => b.affinity === opts.classHint || !b.affinity)
      : pool;
    base = pick(preferred.length > 0 ? preferred : pool);
  }
  const condition = slot === 'ring' || slot === 'amulet' ? undefined : rollCondition(rarity);
  const cMeta = condition ? CONDITION_META[condition] : null;
  const condPrefix = condition && condition !== 'worn' && !opts?.customName ? `${CONDITION_META[condition].label} ` : '';
  const name = opts?.customName ? opts.customName : `${condPrefix}${pick(PREFIXES[rarity])} ${base.name}`;

  const stats: StatBlock = {};
  if (slot === 'weapon') {
    switch (base.weaponType) {
      case 'staff':
        stats.spellPower = Math.max(2, Math.round((base.gearClass === 'twohanded' ? 8.2 : 6.4) * scale));
        stats.damage = Math.max(1, Math.round(2.5 * scale));
        stats.maxMana = Math.round((base.gearClass === 'twohanded' ? 18 : 11) * scale);
        break;
      case 'dagger':
        stats.damage = Math.max(2, Math.round(5.4 * scale));
        stats.critChance = Number(Math.min(0.35, 0.05 + 0.025 * mult).toFixed(2));
        stats.attackSpeed = Number(Math.min(0.6, 0.1 + 0.06 * mult).toFixed(2));
        break;
      case 'sabre':
        stats.damage = Math.max(3, Math.round(6.1 * scale));
        stats.critChance = Number(Math.min(0.32, 0.04 + 0.02 * mult).toFixed(2));
        stats.attackSpeed = Number(Math.min(0.5, 0.08 + 0.04 * mult).toFixed(2));
        break;
      case 'falchion':
        stats.damage = Math.max(3, Math.round(7.4 * scale));
        stats.maxHp = Math.round(7 * scale);
        break;
      case 'zweihander':
        stats.damage = Math.max(6, Math.round(11.4 * scale));
        stats.maxHp = Math.round(16 * scale);
        stats.attackSpeed = -0.14;
        break;
      case 'halberd':
        stats.damage = Math.max(5, Math.round(9.8 * scale));
        stats.armor = Math.max(1, Math.round(1.6 * scale));
        stats.attackSpeed = -0.1;
        break;
      case 'spear':
        stats.damage = Math.max(4, Math.round(8.6 * scale));
        stats.critChance = Number(Math.min(0.28, 0.03 + 0.02 * mult).toFixed(2));
        stats.attackSpeed = -0.04;
        break;
      case 'mace':
        stats.damage = Math.max(4, Math.round(7.9 * scale));
        stats.maxHp = Math.round(12 * scale);
        stats.attackSpeed = -0.08;
        break;
      case 'shield':
        // Light shield rolled in main hand acts as an offensive bash shield!
        stats.damage = Math.max(3, Math.round(5.6 * scale));
        stats.armor = Math.max(2, Math.round(3.6 * scale));
        stats.maxHp = Math.round(16 * scale);
        break;
      default:
        stats.damage = Math.max(3, Math.round(6.8 * scale));
        stats.maxHp = Math.round(8 * scale);
        break;
    }
  } else if (slot === 'offhand') {
    if (base.weaponType === 'shield') {
      const heavyBonus = base.gearClass === 'heavy' ? 1.4 : base.gearClass === 'medium' ? 1.15 : 0.85;
      stats.armor = Math.max(2, Math.round(4.2 * scale * heavyBonus));
      stats.maxHp = Math.round(18 * scale * heavyBonus);
      if (base.isLightShield) {
        stats.damage = Math.max(1, Math.round(2.4 * scale));
        stats.moveSpeed = Math.round(4 * mult);
      }
    } else if (base.weaponType === 'grimoire') {
      stats.spellPower = Math.max(2, Math.round(5.5 * scale));
      stats.manaRegen = Math.max(1, Math.round(1.6 * mult));
      stats.maxMana = Math.round(12 * scale);
    } else if (base.isSword) {
      stats.damage = Math.max(2, Math.round(4.2 * scale));
      stats.critChance = Number(Math.min(0.24, 0.03 * mult).toFixed(2));
      stats.attackSpeed = Number(Math.min(0.28, 0.05 * mult).toFixed(2));
    } else {
      stats.critChance = Number(Math.min(0.24, 0.03 * mult).toFixed(2));
      stats.dodge = Number(Math.min(0.22, 0.03 * mult).toFixed(2));
    }
  } else if (slot === 'armor') {
    switch (base.armorType) {
      case 'leather':
        stats.maxHp = Math.round(17 * scale);
        stats.armor = Math.max(1, Math.round(2.4 * scale));
        stats.dodge = Number(Math.min(0.18, 0.04 + 0.02 * mult).toFixed(2));
        stats.moveSpeed = Math.round(7 + 2 * mult);
        break;
      case 'gambeson':
        stats.maxHp = Math.round(20 * scale);
        stats.armor = Math.max(1, Math.round(2.6 * scale));
        stats.moveSpeed = Math.round(5 + 2 * mult);
        break;
      case 'silk':
        stats.maxHp = Math.round(15 * scale);
        stats.armor = Math.max(1, Math.round(1.9 * scale));
        stats.maxMana = Math.round(18 * scale);
        stats.spellPower = Math.max(2, Math.round(3.2 * scale));
        break;
      case 'chainmail':
        stats.maxHp = Math.round(24 * scale);
        stats.armor = Math.max(2, Math.round(4.0 * scale));
        break;
      case 'lamellar':
        stats.maxHp = Math.round(26 * scale);
        stats.armor = Math.max(2, Math.round(4.5 * scale));
        stats.critChance = 0.02;
        break;
      case 'scale':
        stats.maxHp = Math.round(30 * scale);
        stats.armor = Math.max(3, Math.round(5.4 * scale));
        break;
      case 'plate':
        stats.maxHp = Math.round(36 * scale);
        stats.armor = Math.max(4, Math.round(6.2 * scale));
        stats.moveSpeed = -4;
        break;
      default:
        stats.maxHp = Math.round(22 * scale);
        stats.armor = Math.max(1, Math.round(3.5 * scale));
        break;
    }
  } else if (slot === 'helmet') {
    stats.maxHp = Math.round(14 * scale);
    stats.armor = Math.max(1, Math.round(2.5 * scale));
    if (rarity !== 'common') stats.maxMana = Math.round(10 * scale);
  } else if (slot === 'ring') {
    stats.critChance = Number(Math.min(0.22, 0.025 * mult).toFixed(2));
    stats.damage = Math.round(2 * scale);
    stats.spellPower = Math.round(2 * scale);
  } else if (slot === 'amulet') {
    stats.maxHp = Math.round(12 * scale);
    stats.maxMana = Math.round(14 * scale);
    stats.cdr = Number(Math.min(0.22, 0.03 * mult).toFixed(2));
  }

  // Apply gear condition modifiers!
  if (cMeta) {
    if (stats.damage) stats.damage = Math.max(1, Math.round(stats.damage * cMeta.dmgMult));
    if (stats.spellPower) stats.spellPower = Math.max(1, Math.round(stats.spellPower * cMeta.dmgMult));
    if (stats.armor) stats.armor = Math.max(1, Math.round(stats.armor * cMeta.armorMult));
    if (stats.maxHp) stats.maxHp = Math.max(4, Math.round(stats.maxHp * cMeta.hpMult));
    if (cMeta.critBonus !== 0) stats.critChance = Number(Math.max(0, (stats.critChance ?? 0) + cMeta.critBonus).toFixed(2));
    if (cMeta.spdBonus !== 0) stats.attackSpeed = Number(((stats.attackSpeed ?? 0) + cMeta.spdBonus).toFixed(2));
  }

  const bonusCount =
    rarity === 'boss' || rarity === 'mythic' ? 3 : rarity === 'legendary' ? 2 : rarity === 'epic' || rarity === 'rare' ? 1 : 0;
  const affixPool: (keyof StatBlock)[] = ['maxHp', 'critChance', 'lifesteal', 'moveSpeed', 'armor', 'spellPower', 'damage', 'dodge'];
  for (let i = 0; i < bonusCount; i++) {
    const key = pick(affixPool);
    if (key === 'critChance') stats.critChance = Number(((stats.critChance ?? 0) + 0.04).toFixed(2));
    else if (key === 'lifesteal') stats.lifesteal = Number(((stats.lifesteal ?? 0) + 0.03).toFixed(2));
    else if (key === 'dodge') stats.dodge = Number(((stats.dodge ?? 0) + 0.04).toFixed(2));
    else if (key === 'moveSpeed') stats.moveSpeed = (stats.moveSpeed ?? 0) + Math.round(5 * mult);
    else if (key === 'maxHp') stats.maxHp = (stats.maxHp ?? 0) + Math.round(12 * scale);
    else if (key === 'armor') stats.armor = (stats.armor ?? 0) + Math.round(2 * mult);
    else if (key === 'spellPower') stats.spellPower = (stats.spellPower ?? 0) + Math.round(3 * scale);
    else if (key === 'damage') stats.damage = (stats.damage ?? 0) + Math.round(3 * scale);
  }

  let sockets: WeaponSocket[] | undefined;
  let maxSockets: number | undefined;
  if (slot === 'weapon') {
    const rolled = rollWeaponSockets(rarity);
    sockets = rolled.sockets;
    maxSockets = rolled.maxSockets;
    if (opts?.element && sockets.length > 0) {
      sockets[0] = createElementalSocket(opts.element, rarity);
    }
  }

  const finalValue = Math.round((18 + floor * 10) * mult * (cMeta ? cMeta.valueMult : 1));

  return {
    id: uid('itm'),
    name,
    slot,
    rarity,
    level: floor,
    upgradeLevel: 0,
    spriteKey: base.spriteKey,
    stats,
    value: finalValue,
    classAffinity: base.affinity,
    flavor:
      rarity === 'boss'
        ? 'Forged from a fallen sovereign’s core. Cannot be bought or crafted.'
        : rarity === 'mythic'
        ? 'Hums with astral resonance beyond legendary craft.'
        : cMeta
        ? `${cMeta.flavor} ${pick(FLAVOR_LINES)}`
        : pick(FLAVOR_LINES),
    sockets,
    maxSockets,
    weaponType: base.weaponType,
    armorType: base.armorType,
    gearClass: base.gearClass,
    condition,
    traits: base.traits ? [...base.traits] : undefined,
    attackRangeBonus: base.attackRangeBonus,
    armorPierce: base.armorPierce,
    stunChance: base.stunChance,
    cleave: base.cleave,
    bleedChance: base.bleedChance,
    isLightShield: base.isLightShield,
    isSword: base.isSword,
  };
}

export function createStarterEquipment(classId: ClassId): Partial<Record<EquipSlot, Item>> {
  if (classId === 'warrior') {
    return {
      weapon: {
        id: uid('start'),
        name: 'Recruit’s Longsword',
        slot: 'weapon',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_sword',
        stats: { damage: 6, maxHp: 12 },
        value: 15,
        classAffinity: 'warrior',
        flavor: 'Standard steel issued at the gate.',
        weaponType: 'sword',
        gearClass: 'onehanded',
        condition: 'worn',
        isSword: true,
        cleave: true,
        traits: ['Sword · Dual-Wield', 'Balanced Arc'],
        maxSockets: 2,
        sockets: [
          createElementalSocket('fire', 'common'),
          { slotIndex: 1, kind: 'passive', filled: false, label: 'Empty Hero Socket', effectDesc: 'Socket a rune in Inventory to activate', color: '#575266' },
        ],
      },
      offhand: {
        id: uid('start'),
        name: 'Battered Round Shield',
        slot: 'offhand',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_round_shield',
        stats: { armor: 3, maxHp: 12, damage: 2 },
        value: 12,
        classAffinity: 'warrior',
        flavor: 'Dented by earlier descents. Light enough to bash.',
        weaponType: 'shield',
        gearClass: 'light',
        condition: 'worn',
        isLightShield: true,
        stunChance: 0.22,
        traits: ['Light Shield', 'Main-Hand Bash', 'Stun 22%'],
      },
      armor: {
        id: uid('start'),
        name: 'Worn Chainmail',
        slot: 'armor',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_chainmail',
        stats: { armor: 4, maxHp: 18 },
        value: 16,
        classAffinity: 'warrior',
        flavor: 'Linked iron rings over padded linen.',
        armorType: 'chainmail',
        gearClass: 'medium',
        condition: 'worn',
        traits: ['Medium Armor', 'Slash Guard'],
      },
    };
  }
  if (classId === 'mage') {
    return {
      weapon: {
        id: uid('start'),
        name: 'Apprentice Staff',
        slot: 'weapon',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_staff',
        stats: { spellPower: 7, maxMana: 20 },
        value: 15,
        classAffinity: 'mage',
        flavor: 'Humid oak crowned with cracked quartz.',
        weaponType: 'staff',
        gearClass: 'twohanded',
        condition: 'worn',
        traits: ['Two-Handed', 'Spell Conduit'],
        maxSockets: 2,
        sockets: [
          createElementalSocket('frost', 'common'),
          { slotIndex: 1, kind: 'passive', filled: false, label: 'Empty Hero Socket', effectDesc: 'Socket a rune in Inventory to activate', color: '#575266' },
        ],
      },
      armor: {
        id: uid('start'),
        name: 'Initiate Silk Vestment',
        slot: 'armor',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_silk',
        stats: { armor: 2, maxHp: 12, maxMana: 16, spellPower: 2 },
        value: 15,
        classAffinity: 'mage',
        flavor: 'Blue cloth woven with faint warding threads.',
        armorType: 'silk',
        gearClass: 'light',
        condition: 'worn',
        traits: ['Light Armor', 'Arcane Flow'],
      },
    };
  }
  return {
    weapon: {
      id: uid('start'),
      name: 'Rustbound Dagger',
      slot: 'weapon',
      rarity: 'common',
      level: 1,
      upgradeLevel: 0,
      spriteKey: 'item_dagger',
      stats: { damage: 5, critChance: 0.05, attackSpeed: 0.1 },
      value: 15,
      classAffinity: 'rogue',
      flavor: 'Quick, silent, and sharp enough.',
      weaponType: 'dagger',
      gearClass: 'light',
      condition: 'worn',
      bleedChance: 0.18,
      traits: ['Light', 'Crit Surge', 'Bleed 18%'],
      maxSockets: 2,
      sockets: [
        createElementalSocket('venom', 'common'),
        { slotIndex: 1, kind: 'passive', filled: false, label: 'Empty Hero Socket', effectDesc: 'Socket a rune in Inventory to activate', color: '#575266' },
      ],
    },
    armor: {
      id: uid('start'),
      name: 'Scout Leather Tunic',
      slot: 'armor',
      rarity: 'common',
      level: 1,
      upgradeLevel: 0,
      spriteKey: 'item_leather',
      stats: { armor: 3, maxHp: 14, dodge: 0.04, moveSpeed: 6 },
      value: 15,
      classAffinity: 'rogue',
      flavor: 'Supple cured hide built for quiet steps.',
      armorType: 'leather',
      gearClass: 'light',
      condition: 'worn',
      traits: ['Light Armor', 'Agile Dodge'],
    },
  };
}

export function getUpgradeCost(item: Item): number {
  const rarityMult = RARITY_META[item.rarity].mult;
  return Math.round((28 + item.level * 12) * (item.upgradeLevel + 1) * (0.75 + rarityMult * 0.25));
}

export function applyItemUpgrade(item: Item): Item {
  const next: StatBlock = { ...item.stats };
  if (next.damage) next.damage = Math.ceil(next.damage * 1.18 + 1);
  if (next.spellPower) next.spellPower = Math.ceil(next.spellPower * 1.18 + 1);
  if (next.armor) next.armor = Math.ceil(next.armor * 1.15 + 1);
  if (next.maxHp) next.maxHp = Math.ceil(next.maxHp * 1.15 + 4);
  if (next.maxMana) next.maxMana = Math.ceil(next.maxMana * 1.12 + 3);
  if (next.critChance) next.critChance = Number(Math.min(0.45, next.critChance + 0.01).toFixed(2));

  return {
    ...item,
    upgradeLevel: item.upgradeLevel + 1,
    stats: next,
    value: Math.round(item.value * 1.25),
  };
}

export function getWeaponSocketModifiers(weapon?: Item): {
  element: ElementType | null;
  abilityDmgMult: number;
  abilityCostMult: number;
  abilityCdMult: number;
} {
  let element: ElementType | null = null;
  let abilityDmgMult = 1;
  let abilityCostMult = 1;
  let abilityCdMult = 1;
  if (!weapon?.sockets) return { element, abilityDmgMult, abilityCostMult, abilityCdMult };
  for (const s of weapon.sockets) {
    if (!s.filled) continue;
    if (s.slotIndex === 0 && s.element) element = s.element;
    if (s.abilityDmgMult) abilityDmgMult += s.abilityDmgMult;
    if (s.abilityCostMult) abilityCostMult += s.abilityCostMult;
    if (s.abilityCdMult) abilityCdMult += s.abilityCdMult;
  }
  return {
    element,
    abilityDmgMult: Number(abilityDmgMult.toFixed(2)),
    abilityCostMult: Math.max(0.5, Number(abilityCostMult.toFixed(2))),
    abilityCdMult: Math.max(0.55, Number(abilityCdMult.toFixed(2))),
  };
}

function addStatBlock(target: ComputedStats, src?: StatBlock, mult = 1): void {
  if (!src) return;
  if (src.maxHp) target.maxHp += src.maxHp * mult;
  if (src.maxMana) target.maxMana += src.maxMana * mult;
  if (src.damage) target.damage += src.damage * mult;
  if (src.spellPower) target.spellPower += src.spellPower * mult;
  if (src.armor) target.armor += src.armor * mult;
  if (src.critChance) target.critChance += src.critChance * mult;
  if (src.attackSpeed) target.attackSpeed += src.attackSpeed * mult;
  if (src.moveSpeed) target.moveSpeed += src.moveSpeed * mult;
  if (src.lifesteal) target.lifesteal += src.lifesteal * mult;
  if (src.manaRegen) target.manaRegen += src.manaRegen * mult;
  if (src.cdr) target.cdr += src.cdr * mult;
  if (src.dodge) target.dodge += src.dodge * mult;
}

export function isDualWielding(equipped: Partial<Record<EquipSlot, Item>>): boolean {
  const main = equipped.weapon;
  const off = equipped.offhand;
  if (!main || !off) return false;
  if (main.gearClass === 'twohanded') return false;
  const mainSword =
    main.isSword ||
    main.weaponType === 'sword' ||
    main.weaponType === 'sabre' ||
    main.weaponType === 'falchion' ||
    main.spriteKey === 'item_sword' ||
    main.spriteKey === 'item_sabre' ||
    main.spriteKey === 'item_falchion';
  const offSword =
    off.isSword ||
    off.weaponType === 'sword' ||
    off.weaponType === 'sabre' ||
    off.weaponType === 'falchion' ||
    off.spriteKey === 'item_sword' ||
    off.spriteKey === 'item_sabre' ||
    off.spriteKey === 'item_falchion';
  return mainSword && offSword;
}

export function isShieldBashActive(equipped: Partial<Record<EquipSlot, Item>>): boolean {
  const main = equipped.weapon;
  if (!main) return false;
  const isLight =
    main.isLightShield ||
    (main.weaponType === 'shield' && main.gearClass === 'light') ||
    main.spriteKey === 'item_round_shield';
  const offIsShield = equipped.offhand?.weaponType === 'shield' || equipped.offhand?.spriteKey?.includes('shield');
  return isLight && !offIsShield;
}

export function getWeaponAffinity(
  classId: ClassId,
  weapon?: Item
): {
  status: 'matched' | 'mismatched' | 'neutral';
  dmgMult: number;
  atkSpdMult: number;
  critDelta: number;
  costMult: number;
  label: string;
  color: string;
} {
  if (!weapon) {
    return { status: 'neutral', dmgMult: 1, atkSpdMult: 1, critDelta: 0, costMult: 1, label: 'Unarmed', color: '#9ca3af' };
  }
  if (weapon.isLightShield || weapon.weaponType === 'shield') {
    return {
      status: 'neutral',
      dmgMult: 1.05,
      atkSpdMult: 1.02,
      critDelta: 0.02,
      costMult: 1,
      label: 'Shield Bash Stance (+5% DMG, Stun Strike)',
      color: '#f2c86b',
    };
  }
  let targetClass: ClassId | undefined = weapon.classAffinity;
  if (!targetClass) {
    if (
      weapon.spriteKey === 'item_sword' ||
      weapon.spriteKey === 'item_halberd' ||
      weapon.spriteKey === 'item_spear' ||
      weapon.spriteKey === 'item_zweihander' ||
      weapon.spriteKey === 'item_mace' ||
      weapon.spriteKey === 'item_falchion'
    ) {
      targetClass = 'warrior';
    } else if (weapon.spriteKey === 'item_staff') targetClass = 'mage';
    else if (weapon.spriteKey === 'item_dagger' || weapon.spriteKey === 'item_sabre') targetClass = 'rogue';
  }
  if (!targetClass) {
    return { status: 'neutral', dmgMult: 1, atkSpdMult: 1, critDelta: 0, costMult: 1, label: 'Neutral Weapon', color: '#c4b89b' };
  }
  if (targetClass === classId) {
    return {
      status: 'matched',
      dmgMult: 1.18,
      atkSpdMult: 1.08,
      critDelta: 0.05,
      costMult: 1,
      label: `${CLASSES[classId].name} Mastery (+18% DMG, +8% Spd, +5% Crit)`,
      color: '#5ec97e',
    };
  }
  return {
    status: 'mismatched',
    dmgMult: 0.78,
    atkSpdMult: 0.85,
    critDelta: -0.08,
    costMult: 1.1,
    label: `Cross-Class Penalty (-22% DMG, -15% Spd, -8% Crit, +10% Energy)`,
    color: '#ff6b6b',
  };
}

export function computePlayerStats(
  classId: ClassId,
  level: number,
  equipped: Partial<Record<EquipSlot, Item>>,
  skillRanks: Record<string, number>,
  buffs?: { warCry: number; smokeVeil: number }
): ComputedStats {
  const cls = CLASSES[classId];
  const stats: ComputedStats = {
    maxHp: cls.baseHp + (level - 1) * 14,
    maxMana: cls.baseMana + (level - 1) * 9,
    damage: cls.baseDamage + (level - 1) * 2,
    spellPower: cls.baseSpellPower + (level - 1) * 2,
    armor: cls.baseArmor + (level - 1) * 1,
    critChance: cls.baseCrit,
    attackSpeed: cls.baseAttackSpeed,
    moveSpeed: cls.baseMoveSpeed,
    lifesteal: 0,
    manaRegen: classId === 'mage' ? 8 : 5,
    cdr: 0,
    dodge: classId === 'rogue' ? 0.08 : 0,
  };

  for (const item of Object.values(equipped)) {
    if (!item) continue;
    addStatBlock(stats, item.stats, 1);
    if (item.sockets) {
      for (const s of item.sockets) {
        if (s.filled && s.statBonus) addStatBlock(stats, s.statBonus, 1);
      }
    }
  }

  for (const node of SKILL_TREES[classId]) {
    const rank = skillRanks[node.id] ?? 0;
    if (rank > 0) addStatBlock(stats, node.statsPerRank, rank);
  }

  const affinity = getWeaponAffinity(classId, equipped.weapon);
  stats.damage *= affinity.dmgMult;
  stats.spellPower *= affinity.dmgMult;
  stats.attackSpeed *= affinity.atkSpdMult;
  stats.critChance += affinity.critDelta;

  if (isDualWielding(equipped)) {
    stats.attackSpeed *= 1.22;
    stats.damage *= 1.18;
    stats.critChance += 0.05;
  }

  if (buffs && buffs.warCry > 0) {
    stats.damage *= 1.35;
    stats.armor *= 1.25;
  }
  if (buffs && buffs.smokeVeil > 0) {
    stats.dodge += 0.45;
    stats.critChance += 0.3;
    stats.moveSpeed *= 1.25;
  }

  stats.maxHp = Math.round(stats.maxHp);
  stats.maxMana = Math.round(stats.maxMana);
  stats.damage = Math.max(1, Math.round(stats.damage));
  stats.spellPower = Math.max(1, Math.round(stats.spellPower));
  stats.armor = Math.round(stats.armor);
  stats.critChance = Math.max(0, Math.min(0.85, Number(stats.critChance.toFixed(2))));
  stats.attackSpeed = Number(Math.max(0.45, stats.attackSpeed).toFixed(2));
  stats.moveSpeed = Math.round(stats.moveSpeed);
  stats.lifesteal = Math.min(0.45, Number(stats.lifesteal.toFixed(2)));
  stats.cdr = Math.min(0.5, Number(stats.cdr.toFixed(2)));
  stats.dodge = Math.min(0.65, Number(stats.dodge.toFixed(2)));

  return stats;
}

export function generateShopStock(floor: number, difficulty: DifficultyId, classId: ClassId): ShopItem[] {
  const stock: ShopItem[] = [
    { id: uid('shop'), kind: 'heal', name: 'Sanctuary Rest', description: 'Fully restore HP and Energy immediately.', cost: Math.round(28 + floor * 6), sold: false, spriteKey: 'loot_potion' },
    { id: uid('shop'), kind: 'potion', name: 'Crimson Flask (x2)', description: 'Adds 2 healing potions to your belt.', cost: Math.round(35 + floor * 6), sold: false, spriteKey: 'loot_potion' },
    { id: uid('shop'), kind: 'weapon_upgrade', name: 'Whetstone Rite', description: 'Sharpen your equipped weapon (+1 Upgrade Tier).', cost: Math.round(55 + floor * 14), sold: false, spriteKey: 'item_sword' },
    { id: uid('shop'), kind: 'skill_tome', name: 'Tome of Echoes', description: 'Grants +1 Skill Point for your skill tree.', cost: Math.round(95 + floor * 16), sold: false, spriteKey: 'item_amulet' },
  ];

  const gearSlots: EquipSlot[] = ['weapon', 'armor', 'ring', 'amulet', 'helmet', 'offhand'];
  for (let i = 0; i < 3; i++) {
    const slot = i === 0 ? 'weapon' : pick(gearSlots);
    const minRarity: Rarity = floor >= 6 ? 'rare' : 'uncommon';
    const item = generateItem(floor + 1, difficulty, {
      slot,
      rarity: rollRarity(floor + 1, difficulty, minRarity),
      classHint: classId,
    });
    stock.push({
      id: uid('shop'),
      kind: 'equipment',
      name: item.name,
      description: `${RARITY_META[item.rarity].label} ${item.slot}`,
      cost: Math.round(item.value * 1.65),
      sold: false,
      item,
      spriteKey: item.spriteKey,
    });
  }

  return stock;
}

export function formatStatEntries(stats: StatBlock): { label: string; key: keyof StatBlock; raw: number; text: string }[] {
  const out: { label: string; key: keyof StatBlock; raw: number; text: string }[] = [];
  if (stats.damage) out.push({ label: 'Damage', key: 'damage', raw: stats.damage, text: `+${stats.damage}` });
  if (stats.spellPower) out.push({ label: 'Spell Power', key: 'spellPower', raw: stats.spellPower, text: `+${stats.spellPower}` });
  if (stats.armor) out.push({ label: 'Armor', key: 'armor', raw: stats.armor, text: `+${stats.armor}` });
  if (stats.maxHp) out.push({ label: 'Max HP', key: 'maxHp', raw: stats.maxHp, text: `+${stats.maxHp}` });
  if (stats.maxMana) out.push({ label: 'Max Energy', key: 'maxMana', raw: stats.maxMana, text: `+${stats.maxMana}` });
  if (stats.critChance) out.push({ label: 'Crit Chance', key: 'critChance', raw: stats.critChance, text: `+${Math.round(stats.critChance * 100)}%` });
  if (stats.attackSpeed) out.push({ label: 'Attack Speed', key: 'attackSpeed', raw: stats.attackSpeed, text: `+${Math.round(stats.attackSpeed * 100)}%` });
  if (stats.moveSpeed) out.push({ label: 'Move Speed', key: 'moveSpeed', raw: stats.moveSpeed, text: `+${stats.moveSpeed}` });
  if (stats.lifesteal) out.push({ label: 'Lifesteal', key: 'lifesteal', raw: stats.lifesteal, text: `+${Math.round(stats.lifesteal * 100)}%` });
  if (stats.manaRegen) out.push({ label: 'Energy Regen', key: 'manaRegen', raw: stats.manaRegen, text: `+${stats.manaRegen}/s` });
  if (stats.cdr) out.push({ label: 'Cooldown Red.', key: 'cdr', raw: stats.cdr, text: `+${Math.round(stats.cdr * 100)}%` });
  if (stats.dodge) out.push({ label: 'Dodge', key: 'dodge', raw: stats.dodge, text: `+${Math.round(stats.dodge * 100)}%` });
  return out;
}
