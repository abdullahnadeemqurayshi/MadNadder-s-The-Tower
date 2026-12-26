import {
  CLASSES,
  DIFFICULTY_MODS,
  ELEMENT_META,
  RARITY_META,
  STAT_ALLOC_KEYS,
  STAT_ALLOC_META,
  WEAPON_TREES,
  getWeaponTreeId,
} from './constants';
import type { StatAllocKey, WeaponTreeId } from './types';
import type {
  ArmorType,
  ClassId,
  CombatStyle,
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
  TranscendentWeaponId,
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
  heavy: { label: 'Heavy', color: '#e08972', desc: 'Thick defense; heavy shields equip in either hand (locks off-hand if main hand).' },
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
  transcendent: ['Transcendent'],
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
    // Ranged (Spells & Bows/Crossbows — turns ANY class into ranged!)
    { name: 'Arcane Staff', spriteKey: 'item_staff', affinity: 'mage', weaponType: 'staff', gearClass: 'twohanded', attackRangeBonus: 12, traits: ['Two-Handed', 'Ranged Spell Conduit'] },
    { name: 'Ashen Rod', spriteKey: 'item_staff', affinity: 'mage', weaponType: 'staff', gearClass: 'onehanded', traits: ['One-Handed', 'Ranged Focus Cast'] },
    { name: 'Runed Wand', spriteKey: 'item_wand', affinity: 'mage', weaponType: 'wand', gearClass: 'light', traits: ['Ranged Wand', 'Quick Bolts'] },
    { name: 'Ashwood Shortbow', spriteKey: 'item_bow', weaponType: 'bow', gearClass: 'light', attackRangeBonus: 16, traits: ['Ranged Bow', 'Fast Volley'] },
    { name: 'Recurve Longbow', spriteKey: 'item_bow', weaponType: 'bow', gearClass: 'twohanded', attackRangeBonus: 28, armorPierce: 0.18, traits: ['Two-Handed', 'Ranged Longbow', 'Armor Pierce 18%'] },
    { name: 'War Crossbow', spriteKey: 'item_crossbow', weaponType: 'crossbow', gearClass: 'twohanded', attackRangeBonus: 24, armorPierce: 0.3, traits: ['Two-Handed', 'Ranged Crossbow', 'Heavy Bolt'] },
    // Light Shield usable as a main-hand bashing weapon!
    { name: 'Round Shield', spriteKey: 'item_round_shield', weaponType: 'shield', gearClass: 'light', isLightShield: true, stunChance: 0.26, traits: ['Light Shield', 'Main-Hand Bash', 'Stun 26%'] },
  ],
  offhand: [
    { name: 'Tower Shield', spriteKey: 'item_shield', weaponType: 'shield', gearClass: 'heavy', stunChance: 0.28, cleave: true, traits: ['Heavy Shield', 'Equip Both Hands', 'Main-Hand locks Off-Hand', 'Bash Stun 28%'] },
    { name: 'Bastion Greatshield', spriteKey: 'item_shield', weaponType: 'shield', gearClass: 'heavy', stunChance: 0.32, cleave: true, traits: ['Heavy Shield', 'Equip Both Hands', 'Main-Hand locks Off-Hand', 'Crushing Bash'] },
    { name: 'Obsidian Bulwark', spriteKey: 'item_shield', weaponType: 'shield', gearClass: 'heavy', stunChance: 0.3, cleave: true, traits: ['Heavy Shield', 'Equip Both Hands', 'Main-Hand locks Off-Hand'] },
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
  boots: [
    { name: 'Leather Striders', spriteKey: 'item_boots', affinity: 'rogue', gearClass: 'light', traits: ['Light Footwear', 'Swift Step'] },
    { name: 'Traveller Boots', spriteKey: 'item_boots', gearClass: 'light', traits: ['Light Footwear', 'Nimble Stride'] },
    { name: 'Arcane Slippers', spriteKey: 'item_boots', affinity: 'mage', gearClass: 'light', traits: ['Light Footwear', 'Energy Flow'] },
    { name: 'Iron Greaves', spriteKey: 'item_greaves', affinity: 'warrior', gearClass: 'medium', traits: ['Medium Greaves', 'Sturdy Guard'] },
    { name: 'War Sabatons', spriteKey: 'item_greaves', affinity: 'warrior', gearClass: 'heavy', traits: ['Heavy Sabatons', 'Iron Footing'] },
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
  const bonus =
    rarity === 'transcendent'
      ? 14
      : rarity === 'boss'
      ? 10
      : rarity === 'mythic'
      ? 8
      : rarity === 'legendary'
      ? 6
      : 3;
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
  const mult =
    rarity === 'transcendent'
      ? 2.8
      : rarity === 'boss'
      ? 2.4
      : rarity === 'mythic'
      ? 1.9
      : rarity === 'legendary'
      ? 1.5
      : rarity === 'epic'
      ? 1.25
      : 1;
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
  const mult =
    rarity === 'transcendent'
      ? 2.1
      : rarity === 'boss'
      ? 1.8
      : rarity === 'mythic'
      ? 1.5
      : rarity === 'legendary'
      ? 1.25
      : 1;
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
  const isTrans = rarity === 'transcendent';
  const isBoss = rarity === 'boss';
  return {
    slotIndex: 3,
    kind: 'ascended',
    filled: true,
    label: isTrans ? 'Transcendent Core' : isBoss ? 'Boss Resonance' : 'Mythic Crest',
    effectDesc: isTrans
      ? '+25% Ability DMG · +8% Crit · +6% Lifesteal · +50 HP'
      : isBoss
      ? '+18% Ability DMG · +6% Crit · +4% Lifesteal'
      : '+12% Ability DMG · +4% Crit · +20 HP',
    color: isTrans ? '#d89bff' : isBoss ? '#ff8c2b' : '#ff5fa2',
    abilityDmgMult: isTrans ? 0.25 : isBoss ? 0.18 : 0.12,
    statBonus: isTrans
      ? { critChance: 0.08, lifesteal: 0.06, maxHp: 50 }
      : isBoss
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
  else if (rarity === 'boss' || rarity === 'transcendent') maxSockets = 4;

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

  if (guaranteedMin && guaranteedMin !== 'boss' && guaranteedMin !== 'transcendent') {
    const order: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
    if (order.indexOf(rarity) < order.indexOf(guaranteedMin)) {
      rarity = guaranteedMin;
    }
  }
  return rarity;
}

function rollCondition(rarity: Rarity): GearCondition {
  const r = Math.random();
  if (rarity === 'transcendent') return 'pristine';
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
  const slots: EquipSlot[] = ['weapon', 'offhand', 'armor', 'helmet', 'boots', 'ring', 'amulet'];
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
        stats.damage = Math.max(2, Math.round(3.6 * scale));
        stats.maxMana = Math.round((base.gearClass === 'twohanded' ? 18 : 11) * scale);
        break;
      case 'wand':
        stats.spellPower = Math.max(2, Math.round(5.8 * scale));
        stats.damage = Math.max(2, Math.round(3.2 * scale));
        stats.attackSpeed = Number(Math.min(0.45, 0.1 + 0.04 * mult).toFixed(2));
        stats.maxMana = Math.round(12 * scale);
        break;
      case 'bow':
        stats.damage = Math.max(3, Math.round((base.gearClass === 'twohanded' ? 8.4 : 6.5) * scale));
        stats.critChance = Number(Math.min(0.32, 0.04 + 0.022 * mult).toFixed(2));
        stats.attackSpeed = base.gearClass === 'twohanded' ? 0.02 : Number(Math.min(0.4, 0.08 + 0.04 * mult).toFixed(2));
        break;
      case 'crossbow':
        stats.damage = Math.max(5, Math.round(9.8 * scale));
        stats.critChance = Number(Math.min(0.3, 0.05 + 0.02 * mult).toFixed(2));
        stats.attackSpeed = -0.06;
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
        // Shield rolled in main hand acts as an offensive bash weapon!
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
      const heavyBonus = base.gearClass === 'heavy' ? 1.45 : base.gearClass === 'medium' ? 1.15 : 0.85;
      stats.armor = Math.max(2, Math.round(4.2 * scale * heavyBonus));
      stats.maxHp = Math.round(18 * scale * heavyBonus);
      if (base.gearClass === 'heavy') {
        stats.damage = Math.max(3, Math.round(5.4 * scale));
        stats.attackSpeed = -0.06;
      } else if (base.isLightShield) {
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
  } else if (slot === 'boots') {
    if (base.spriteKey === 'item_greaves') {
      stats.armor = Math.max(2, Math.round(3.1 * scale));
      stats.maxHp = Math.round(15 * scale);
      stats.moveSpeed = Math.round(4 + 1.5 * mult);
    } else {
      stats.moveSpeed = Math.round(7 + 3 * mult);
      stats.armor = Math.max(1, Math.round(1.6 * scale));
      stats.dodge = Number(Math.min(0.14, 0.02 + 0.015 * mult).toFixed(2));
      stats.maxHp = Math.round(8 * scale);
      if (base.affinity === 'mage') stats.maxMana = Math.round(9 * scale);
    }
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
        name: 'Chipped Recruit Sword',
        slot: 'weapon',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_sword',
        stats: { damage: 3, maxHp: 4 },
        value: 8,
        classAffinity: 'warrior',
        flavor: 'Notched iron issued to expendable recruits.',
        weaponType: 'sword',
        gearClass: 'onehanded',
        condition: 'cracked',
        isSword: true,
        cleave: true,
        traits: ['Sword · Dual-Wield', 'Balanced Arc'],
        maxSockets: 1,
        sockets: [
          { slotIndex: 0, kind: 'elemental', filled: false, label: 'Empty Element Socket', effectDesc: 'Socket a rune in Inventory to activate', color: '#575266' },
        ],
      },
      offhand: {
        id: uid('start'),
        name: 'Splintered Buckler',
        slot: 'offhand',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_round_shield',
        stats: { armor: 1, maxHp: 4, damage: 1 },
        value: 7,
        classAffinity: 'warrior',
        flavor: 'Cracked oak planks held together by a single iron rim.',
        weaponType: 'shield',
        gearClass: 'light',
        condition: 'cracked',
        isLightShield: true,
        stunChance: 0.16,
        traits: ['Light Shield', 'Main-Hand Bash'],
      },
      armor: {
        id: uid('start'),
        name: 'Dented Chain Shirt',
        slot: 'armor',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_chainmail',
        stats: { armor: 1, maxHp: 6 },
        value: 9,
        classAffinity: 'warrior',
        flavor: 'Rusted links missing half their rivets.',
        armorType: 'chainmail',
        gearClass: 'medium',
        condition: 'cracked',
        traits: ['Medium Armor'],
      },
      helmet: {
        id: uid('start'),
        name: 'Battered Iron Cap',
        slot: 'helmet',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_helmet',
        stats: { armor: 1, maxHp: 3 },
        value: 7,
        classAffinity: 'warrior',
        flavor: 'Dented steel skullcap.',
        gearClass: 'medium',
        condition: 'cracked',
        traits: ['Medium Guard'],
      },
      boots: {
        id: uid('start'),
        name: 'Worn Soldier Greaves',
        slot: 'boots',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_greaves',
        stats: { armor: 1, moveSpeed: 3 },
        value: 7,
        classAffinity: 'warrior',
        flavor: 'Scuffed straps with thin iron plates.',
        gearClass: 'medium',
        condition: 'worn',
        traits: ['Medium Greaves'],
      },
    };
  }
  if (classId === 'mage') {
    return {
      weapon: {
        id: uid('start'),
        name: 'Cracked Ash Twig',
        slot: 'weapon',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_staff',
        stats: { spellPower: 3, maxMana: 8 },
        value: 8,
        classAffinity: 'mage',
        flavor: 'Barely holds a single spark.',
        weaponType: 'staff',
        gearClass: 'twohanded',
        condition: 'cracked',
        traits: ['Two-Handed', 'Spell Conduit'],
        maxSockets: 1,
        sockets: [
          { slotIndex: 0, kind: 'elemental', filled: false, label: 'Empty Element Socket', effectDesc: 'Socket a rune in Inventory to activate', color: '#575266' },
        ],
      },
      armor: {
        id: uid('start'),
        name: 'Tattered Apprentice Robe',
        slot: 'armor',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_silk',
        stats: { armor: 1, maxHp: 4, maxMana: 6, spellPower: 1 },
        value: 8,
        classAffinity: 'mage',
        flavor: 'Threadbare linen stained with soot.',
        armorType: 'silk',
        gearClass: 'light',
        condition: 'cracked',
        traits: ['Light Armor'],
      },
      helmet: {
        id: uid('start'),
        name: 'Frayed Pointed Hat',
        slot: 'helmet',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_helmet',
        stats: { armor: 1, maxMana: 5 },
        value: 6,
        classAffinity: 'mage',
        flavor: 'A moth-eaten brim.',
        gearClass: 'light',
        condition: 'worn',
        traits: ['Light Focus'],
      },
      boots: {
        id: uid('start'),
        name: 'Thin Cloth Slippers',
        slot: 'boots',
        rarity: 'common',
        level: 1,
        upgradeLevel: 0,
        spriteKey: 'item_boots',
        stats: { moveSpeed: 4, maxMana: 4 },
        value: 6,
        classAffinity: 'mage',
        flavor: 'Soft soles offering scant protection.',
        gearClass: 'light',
        condition: 'worn',
        traits: ['Light Footwear'],
      },
    };
  }
  return {
    weapon: {
      id: uid('start'),
      name: 'Notched Iron Shiv',
      slot: 'weapon',
      rarity: 'common',
      level: 1,
      upgradeLevel: 0,
      spriteKey: 'item_dagger',
      stats: { damage: 2, critChance: 0.03, attackSpeed: 0.04 },
      value: 8,
      classAffinity: 'rogue',
      flavor: 'Dull iron chipped from too many locks.',
      weaponType: 'dagger',
      gearClass: 'light',
      condition: 'cracked',
      bleedChance: 0.14,
      traits: ['Light', 'Bleed 14%'],
      maxSockets: 1,
      sockets: [
        { slotIndex: 0, kind: 'elemental', filled: false, label: 'Empty Element Socket', effectDesc: 'Socket a rune in Inventory to activate', color: '#575266' },
      ],
    },
    armor: {
      id: uid('start'),
      name: 'Patched Hide Jerkin',
      slot: 'armor',
      rarity: 'common',
      level: 1,
      upgradeLevel: 0,
      spriteKey: 'item_leather',
      stats: { armor: 1, maxHp: 5, dodge: 0.02, moveSpeed: 3 },
      value: 8,
      classAffinity: 'rogue',
      flavor: 'Stiff scraped hide stitched in haste.',
      armorType: 'leather',
      gearClass: 'light',
      condition: 'cracked',
      traits: ['Light Armor'],
    },
    helmet: {
      id: uid('start'),
      name: 'Torn Shadow Cowl',
      slot: 'helmet',
      rarity: 'common',
      level: 1,
      upgradeLevel: 0,
      spriteKey: 'item_helmet',
      stats: { armor: 1, dodge: 0.02 },
      value: 6,
      classAffinity: 'rogue',
      flavor: 'Frayed cloth hood.',
      gearClass: 'light',
      condition: 'worn',
      traits: ['Light Stealth'],
    },
    boots: {
      id: uid('start'),
      name: 'Scuffed Softboots',
      slot: 'boots',
      rarity: 'common',
      level: 1,
      upgradeLevel: 0,
      spriteKey: 'item_boots',
      stats: { moveSpeed: 5, dodge: 0.02 },
      value: 7,
      classAffinity: 'rogue',
      flavor: 'Worn-thin leather soles.',
      gearClass: 'light',
      condition: 'worn',
      traits: ['Light Footwear'],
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
  let abilityDmgMult = 1 + (weapon?.skillDamageBonus ?? 0);
  let abilityCostMult = 1;
  let abilityCdMult = 1;
  if (!weapon?.sockets) {
    return {
      element,
      abilityDmgMult: Number(abilityDmgMult.toFixed(2)),
      abilityCostMult,
      abilityCdMult,
    };
  }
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

export interface TranscendentWeaponSpec {
  id: TranscendentWeaponId;
  name: string;
  weaponType: WeaponType;
  weaponClassLabel: string;
  spriteKey: string;
  element: ElementType;
  stats: StatBlock;
  flavor: string;
  traits: string[];
  attackRangeBonus: number;
  armorPierce?: number;
  stunChance?: number;
  bleedChance?: number;
  cleave: boolean;
  skillDamageBonus?: number;
  executeCritThreshold?: number;
  knockbackBonus?: number;
  value: number;
}

export const TRANSCENDENT_WEAPONS: TranscendentWeaponSpec[] = [
  {
    id: 'zaori_demiurge_blade',
    name: "Zaori's Demiurge Blade",
    weaponType: 'zweihander',
    weaponClassLabel: 'Greatsword',
    spriteKey: 'item_zaori_demiurge',
    element: 'void',
    stats: {
      damage: 58,
      spellPower: 38,
      maxHp: 110,
      maxMana: 65,
      critChance: 0.14,
      cdr: 0.12,
    },
    flavor: 'Forged beyond the Spire’s eclipse. Every art cast through its blackened edge erupts in violet sovereign aura.',
    traits: [
      'Transcendent · Greatsword',
      'Two-Handed · Reach +22',
      'Demiurge Aura: All skills +55% DMG',
      'Void-Wreathed: Black & Violet Skill VFX',
    ],
    attackRangeBonus: 22,
    armorPierce: 0.25,
    cleave: true,
    skillDamageBonus: 0.55,
    value: 950,
  },
  {
    id: 'khan_warhammer',
    name: "Khan's Warhammer",
    weaponType: 'halberd',
    weaponClassLabel: 'Polearm',
    spriteKey: 'item_khan_warhammer',
    element: 'fire',
    stats: {
      damage: 66,
      maxHp: 140,
      armor: 14,
      critChance: 0.16,
      attackSpeed: -0.06,
    },
    flavor: 'A warlord’s pole-hafted dreadhammer. Wounded foes below a quarter of life never survive the next swing.',
    traits: [
      'Transcendent · Polearm',
      'Two-Handed · Reach +26',
      'Merciless: Guaranteed Crit vs <25% HP',
      'Bloodreaper: Visceral Blood Splatter VFX',
    ],
    attackRangeBonus: 26,
    armorPierce: 0.35,
    stunChance: 0.22,
    cleave: true,
    executeCritThreshold: 0.25,
    value: 950,
  },
  {
    id: 'club_and_spades',
    name: 'Club and Spades',
    weaponType: 'mace',
    weaponClassLabel: 'Mace',
    spriteKey: 'item_club_and_spades',
    element: 'lightning',
    stats: {
      damage: 62,
      maxHp: 130,
      armor: 12,
      critChance: 0.12,
      attackSpeed: -0.04,
    },
    flavor: 'A colossal spiked greatclub humming with storm arcs. Every third blow caves in guard and sends foes flying.',
    traits: [
      'Transcendent · Mace',
      'Heavy Spiked Club · Heavy Knockback',
      'Tempest Spikes: Lightning Strike VFX',
      '3rd Strike Bash: 2.0× DMG + Stun Shockwave',
    ],
    attackRangeBonus: 18,
    armorPierce: 0.3,
    stunChance: 0.28,
    cleave: true,
    knockbackBonus: 34,
    value: 950,
  },
  {
    id: 'washing_pole',
    name: 'Washing Pole',
    weaponType: 'zweihander',
    weaponClassLabel: 'Greatsword',
    spriteKey: 'item_washing_pole',
    element: 'frost',
    stats: {
      damage: 46,
      attackSpeed: 0.6,
      dodge: 0.12,
      critChance: 0.18,
      moveSpeed: 18,
      maxHp: 75,
    },
    flavor: 'An impossibly long river-tempered odachi that sweeps like a breaking tide and flows past incoming steel.',
    traits: [
      'Transcendent · Greatsword',
      'Two-Handed · Reach +30',
      'Tidal Edge: Water & Wave Slash VFX',
      'Rapid Current: +60% Atk Spd · +12% Dodge',
    ],
    attackRangeBonus: 30,
    bleedChance: 0.24,
    cleave: true,
    value: 950,
  },
];

export function createTranscendentWeapon(id: TranscendentWeaponId, level = 10): Item {
  const spec = TRANSCENDENT_WEAPONS.find((w) => w.id === id) ?? TRANSCENDENT_WEAPONS[0];
  const sockets: WeaponSocket[] = [
    createElementalSocket(spec.element, 'transcendent'),
    {
      slotIndex: 1,
      kind: 'passive',
      filled: true,
      label: spec.id === 'washing_pole' ? 'Tideflow Grace' : spec.id === 'khan_warhammer' ? 'Warlord Vitality' : spec.id === 'club_and_spades' ? 'Stormheart Core' : 'Demiurge Conduit',
      effectDesc:
        spec.id === 'washing_pole'
          ? '+6% Dodge · +10% Atk Spd · +12 Move Spd'
          : spec.id === 'khan_warhammer'
          ? '+65 Max HP · +8 Armor · +5% Crit'
          : spec.id === 'club_and_spades'
          ? '+60 Max HP · +6 Armor · +10% Stun'
          : '+45 Max Energy · +5 Regen/s · +6% Crit',
      color: spec.id === 'washing_pole' ? '#5ae2ff' : spec.id === 'khan_warhammer' ? '#ff4265' : spec.id === 'club_and_spades' ? '#ffe052' : '#c45cff',
      statBonus:
        spec.id === 'washing_pole'
          ? { dodge: 0.06, attackSpeed: 0.1, moveSpeed: 12 }
          : spec.id === 'khan_warhammer'
          ? { maxHp: 65, armor: 8, critChance: 0.05 }
          : spec.id === 'club_and_spades'
          ? { maxHp: 60, armor: 6 }
          : { maxMana: 45, manaRegen: 5, critChance: 0.06 },
    },
    {
      slotIndex: 2,
      kind: 'ability',
      filled: true,
      label: spec.id === 'zaori_demiurge_blade' ? 'Sovereign Prism' : 'Echo Prism',
      effectDesc: spec.id === 'zaori_demiurge_blade' ? '+28% Ability DMG · -18% Cost' : '+22% Ability DMG · -14% CD',
      color: spec.id === 'zaori_demiurge_blade' ? '#d89bff' : '#c47dff',
      abilityDmgMult: spec.id === 'zaori_demiurge_blade' ? 0.28 : 0.22,
      abilityCostMult: spec.id === 'zaori_demiurge_blade' ? -0.18 : undefined,
      abilityCdMult: spec.id === 'zaori_demiurge_blade' ? undefined : -0.14,
    },
    createAscendedSocket('transcendent'),
  ];

  return {
    id: uid('tr'),
    name: spec.name,
    slot: 'weapon',
    rarity: 'transcendent',
    level,
    upgradeLevel: 0,
    spriteKey: spec.spriteKey,
    stats: { ...spec.stats },
    value: spec.value,
    classAffinity: 'warrior',
    flavor: spec.flavor,
    sockets,
    maxSockets: 4,
    weaponType: spec.weaponType,
    gearClass: 'twohanded',
    condition: 'pristine',
    traits: [...spec.traits],
    attackRangeBonus: spec.attackRangeBonus,
    armorPierce: spec.armorPierce,
    stunChance: spec.stunChance,
    bleedChance: spec.bleedChance,
    cleave: spec.cleave,
    transcendentId: spec.id,
    skillDamageBonus: spec.skillDamageBonus,
    executeCritThreshold: spec.executeCritThreshold,
    knockbackBonus: spec.knockbackBonus,
  };
}

export interface WeaponEncyclopediaEntry {
  id: string;
  name: string;
  spriteKey: string;
  weaponType: WeaponType | 'shield' | 'grimoire';
  treeId: WeaponTreeId;
  treeLabel: string;
  slot: 'weapon' | 'offhand';
  isTranscendent: boolean;
  transcendentId?: TranscendentWeaponId;
  gearClass?: GearClass;
  traits: string[];
  previewItem: Item;
}

export function getWeaponEncyclopediaEntries(floor = 1): WeaponEncyclopediaEntry[] {
  const entries: WeaponEncyclopediaEntry[] = [];

  for (const tw of TRANSCENDENT_WEAPONS) {
    const preview = createTranscendentWeapon(tw.id, Math.max(10, floor));
    entries.push({
      id: `trans:${tw.id}`,
      name: tw.name,
      spriteKey: tw.spriteKey,
      weaponType: tw.weaponType,
      treeId: getWeaponTreeId(preview),
      treeLabel: WEAPON_TREES[getWeaponTreeId(preview)]?.shortName ?? tw.weaponClassLabel,
      slot: 'weapon',
      isTranscendent: true,
      transcendentId: tw.id,
      gearClass: 'twohanded',
      traits: [...tw.traits],
      previewItem: preview,
    });
  }

  SLOT_BASES.weapon.forEach((base, idx) => {
    const treeId = getWeaponTreeId({
      weaponType: base.weaponType,
      spriteKey: base.spriteKey,
    } as Item);
    const preview = createStandardEncyclopediaWeapon(base, 'rare', floor);
    entries.push({
      id: `base:weapon:${idx}`,
      name: base.name,
      spriteKey: base.spriteKey,
      weaponType: base.weaponType ?? 'sword',
      treeId,
      treeLabel: WEAPON_TREES[treeId]?.shortName ?? 'Weapon',
      slot: 'weapon',
      isTranscendent: false,
      gearClass: base.gearClass,
      traits: base.traits ? [...base.traits] : [],
      previewItem: preview,
    });
  });

  SLOT_BASES.offhand.forEach((base, idx) => {
    const treeId = getWeaponTreeId({
      weaponType: base.weaponType,
      spriteKey: base.spriteKey,
    } as Item);
    const preview = createStandardEncyclopediaWeapon(base, 'rare', floor, 'offhand');
    entries.push({
      id: `base:offhand:${idx}`,
      name: base.name,
      spriteKey: base.spriteKey,
      weaponType: base.weaponType ?? 'shield',
      treeId,
      treeLabel: WEAPON_TREES[treeId]?.shortName ?? 'Off-Hand',
      slot: 'offhand',
      isTranscendent: false,
      gearClass: base.gearClass,
      traits: base.traits ? [...base.traits] : [],
      previewItem: preview,
    });
  });

  return entries;
}

function createStandardEncyclopediaWeapon(
  base: SlotBaseSpec,
  rarity: Rarity,
  floor: number,
  slot: EquipSlot = 'weapon'
): Item {
  const safeRarity: Rarity = rarity === 'transcendent' ? 'boss' : rarity;
  const mult = RARITY_META[safeRarity].mult;
  const scale = (1 + (Math.max(1, floor) - 1) * 0.22) * mult;
  const stats: StatBlock = {};

  if (slot === 'weapon') {
    switch (base.weaponType) {
      case 'staff':
        stats.spellPower = Math.max(2, Math.round((base.gearClass === 'twohanded' ? 8.2 : 6.4) * scale));
        stats.damage = Math.max(2, Math.round(3.6 * scale));
        stats.maxMana = Math.round((base.gearClass === 'twohanded' ? 18 : 11) * scale);
        break;
      case 'wand':
        stats.spellPower = Math.max(2, Math.round(5.8 * scale));
        stats.damage = Math.max(2, Math.round(3.2 * scale));
        stats.attackSpeed = Number(Math.min(0.45, 0.1 + 0.04 * mult).toFixed(2));
        stats.maxMana = Math.round(12 * scale);
        break;
      case 'bow':
        stats.damage = Math.max(3, Math.round((base.gearClass === 'twohanded' ? 8.4 : 6.5) * scale));
        stats.critChance = Number(Math.min(0.32, 0.04 + 0.022 * mult).toFixed(2));
        stats.attackSpeed = base.gearClass === 'twohanded' ? 0.02 : Number(Math.min(0.4, 0.08 + 0.04 * mult).toFixed(2));
        break;
      case 'crossbow':
        stats.damage = Math.max(5, Math.round(9.8 * scale));
        stats.critChance = Number(Math.min(0.3, 0.05 + 0.02 * mult).toFixed(2));
        stats.attackSpeed = -0.06;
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
        stats.damage = Math.max(3, Math.round(5.6 * scale));
        stats.armor = Math.max(2, Math.round(3.6 * scale));
        stats.maxHp = Math.round(16 * scale);
        break;
      default:
        stats.damage = Math.max(3, Math.round(6.8 * scale));
        stats.maxHp = Math.round(8 * scale);
        break;
    }
  } else if (base.weaponType === 'shield') {
    const heavyBonus = base.gearClass === 'heavy' ? 1.45 : base.gearClass === 'medium' ? 1.15 : 0.85;
    stats.armor = Math.max(2, Math.round(4.2 * scale * heavyBonus));
    stats.maxHp = Math.round(18 * scale * heavyBonus);
    if (base.gearClass === 'heavy') {
      stats.damage = Math.max(3, Math.round(5.4 * scale));
      stats.attackSpeed = -0.06;
    } else if (base.isLightShield) {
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

  const rolled = slot === 'weapon' ? rollWeaponSockets(safeRarity) : { sockets: undefined, maxSockets: undefined };
  return {
    id: uid('enc'),
    name: `${RARITY_META[safeRarity].label} ${base.name}`,
    slot,
    rarity: safeRarity,
    level: Math.max(1, floor),
    upgradeLevel: 0,
    spriteKey: base.spriteKey,
    stats,
    value: Math.round((18 + floor * 10) * mult),
    classAffinity: base.affinity,
    flavor: 'Summoned from the Spire’s Item Encyclopedia.',
    sockets: rolled.sockets,
    maxSockets: rolled.maxSockets,
    weaponType: base.weaponType,
    gearClass: base.gearClass,
    condition: rollCondition(safeRarity),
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

export function createEncyclopediaWeapon(entryId: string, rarity: Rarity, floor: number): Item | null {
  if (entryId.startsWith('trans:')) {
    const id = entryId.slice(6) as TranscendentWeaponId;
    return createTranscendentWeapon(id, Math.max(10, floor));
  }
  const parts = entryId.split(':');
  if (parts[0] === 'base') {
    const slot = parts[1] as 'weapon' | 'offhand';
    const idx = parseInt(parts[2], 10);
    const base = SLOT_BASES[slot]?.[idx];
    if (base) return createStandardEncyclopediaWeapon(base, rarity, floor, slot);
  }
  return null;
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

export function isHeavyShield(item?: Item | null): boolean {
  if (!item) return false;
  return item.weaponType === 'shield' && item.gearClass === 'heavy';
}

export function isRangedWeapon(item?: Item | null): boolean {
  if (!item) return false;
  return (
    item.weaponType === 'staff' ||
    item.weaponType === 'wand' ||
    item.weaponType === 'bow' ||
    item.weaponType === 'crossbow'
  );
}

export function getEffectiveCombatMode(
  _classId: ClassId,
  equipped: Partial<Record<EquipSlot, Item>>
): CombatStyle {
  const main = equipped.weapon;
  if (!main) return 'unarmed';
  if (main.weaponType === 'shield') return 'shield_bash';
  if (isRangedWeapon(main)) return 'ranged';
  return 'melee';
}

export function canEquipInSlot(item: Item, targetSlot: EquipSlot): boolean {
  if (item.slot === targetSlot) return true;
  if (
    item.slot === 'weapon' &&
    targetSlot === 'offhand' &&
    item.gearClass !== 'twohanded' &&
    (item.isSword || item.weaponType === 'sword' || item.weaponType === 'sabre' || item.weaponType === 'falchion')
  ) {
    return true;
  }
  if (
    targetSlot === 'weapon' &&
    (item.isLightShield || item.weaponType === 'shield')
  ) {
    // Both light shields and heavy shields can be wielded in the main hand!
    return true;
  }
  if (
    targetSlot === 'weapon' &&
    item.slot === 'offhand' &&
    (item.isSword || item.weaponType === 'sword' || item.weaponType === 'sabre' || item.weaponType === 'falchion')
  ) {
    return true;
  }
  return false;
}

export function isShieldBashActive(equipped: Partial<Record<EquipSlot, Item>>): boolean {
  const main = equipped.weapon;
  if (!main) return false;
  return main.weaponType === 'shield' || !!main.isLightShield;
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
    return {
      status: 'neutral',
      dmgMult: 1,
      atkSpdMult: 1.18,
      critDelta: 0.04,
      costMult: 1,
      label: 'Unarmed Fists (Fast Melee Punch)',
      color: '#f2c86b',
    };
  }
  if (isHeavyShield(weapon)) {
    return {
      status: 'matched',
      dmgMult: 1.1,
      atkSpdMult: 0.96,
      critDelta: 0.02,
      costMult: 1,
      label: 'Heavy Shield Main-Hand Bash (Off-hand locked)',
      color: '#e08972',
    };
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
  if (weapon.weaponType === 'bow' || weapon.weaponType === 'crossbow') {
    return {
      status: 'matched',
      dmgMult: 1.1,
      atkSpdMult: 1.05,
      critDelta: 0.04,
      costMult: 1,
      label: 'Ranged Marksman Weapon (+10% DMG, +4% Crit)',
      color: '#7be09f',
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
    } else if (weapon.spriteKey === 'item_staff' || weapon.spriteKey === 'item_wand') targetClass = 'mage';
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
  const switchedTo = isRangedWeapon(weapon) ? 'Ranged Attack Mode' : 'Melee Attack Mode';
  return {
    status: 'neutral',
    dmgMult: 0.96,
    atkSpdMult: 1.0,
    critDelta: 0,
    costMult: 1,
    label: `Cross-Class Style · ${switchedTo}`,
    color: '#72d4ff',
  };
}

export function computePlayerStats(
  classId: ClassId,
  level: number,
  equipped: Partial<Record<EquipSlot, Item>>,
  skillRanks: Record<string, number>,
  buffs?: { warCry: number; smokeVeil: number },
  allocatedStats?: Partial<Record<StatAllocKey, number>>,
  activeWeaponTreeId?: WeaponTreeId
): ComputedStats {
  const cls = CLASSES[classId];
  const stats: ComputedStats = {
    maxHp: cls.baseHp + (level - 1) * 6,
    maxMana: cls.baseMana + (level - 1) * 4,
    damage: cls.baseDamage + (level - 1) * 0.8,
    spellPower: cls.baseSpellPower + (level - 1) * 0.8,
    armor: cls.baseArmor + Math.floor((level - 1) * 0.4),
    critChance: cls.baseCrit,
    attackSpeed: cls.baseAttackSpeed,
    moveSpeed: cls.baseMoveSpeed,
    lifesteal: 0,
    manaRegen: classId === 'mage' ? 6 : 4,
    cdr: 0,
    dodge: classId === 'rogue' ? 0.05 : 0,
  };

  // Level-up core attribute allocations (Patch 0.06)
  if (allocatedStats) {
    for (const k of STAT_ALLOC_KEYS) {
      const pts = allocatedStats[k] ?? 0;
      if (pts > 0) addStatBlock(stats, STAT_ALLOC_META[k].stats, pts);
    }
  }

  for (const item of Object.values(equipped)) {
    if (!item) continue;
    addStatBlock(stats, item.stats, 1);
    if (item.sockets) {
      for (const s of item.sockets) {
        if (s.filled && s.statBonus) addStatBlock(stats, s.statBonus, 1);
      }
    }
  }

  // Active weapon skill web passives (Patch 0.06)
  const treeId = activeWeaponTreeId ?? getWeaponTreeId(equipped.weapon);
  const treeNodes = WEAPON_TREES[treeId]?.tree.nodes ?? [];
  for (const node of treeNodes) {
    const rank = skillRanks[node.id] ?? 0;
    if (rank > 0) addStatBlock(stats, node.statsPerRank, rank);
  }

  const affinity = getWeaponAffinity(classId, equipped.weapon);
  stats.damage *= affinity.dmgMult;
  stats.spellPower *= affinity.dmgMult;
  stats.attackSpeed *= affinity.atkSpdMult;
  stats.critChance += affinity.critDelta;

  if (!equipped.weapon) {
    // Unarmed fists: scrappy melee strikes scaling modestly with level
    stats.damage = Math.max(4, stats.damage * 0.65 + level * 0.9);
    stats.moveSpeed += 5;
  } else if (isHeavyShield(equipped.weapon)) {
    // Heavy shield wielded in main hand converts part of armor into crushing bash damage!
    stats.damage += Math.round(stats.armor * 0.45);
  }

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
    { id: uid('shop'), kind: 'skill_tome', name: 'Mastery Codex', description: 'Grants +1 Weapon Mastery Point for your equipped weapon.', cost: Math.round(95 + floor * 16), sold: false, spriteKey: 'item_amulet' },
  ];

  const gearSlots: EquipSlot[] = ['weapon', 'armor', 'ring', 'amulet', 'helmet', 'boots', 'offhand'];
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
