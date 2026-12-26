import type {
  ClassDef,
  ClassId,
  DifficultyId,
  ElementType,
  EnemyTemplate,
  FloorTheme,
  KeyBindings,
  NpcVoiceId,
  Quest,
  Rarity,
  ResolutionMode,
  Settings,
} from './types';
export { POE_TREE_META, SKILL_TREES } from './poeTrees';
export {
  ALL_WEAPON_ABILITIES,
  ALL_WEAPON_TREE_IDS,
  DEFAULT_ALLOCATED_STATS,
  STAT_ALLOC_KEYS,
  STAT_ALLOC_META,
  WEAPON_TREES,
  getAbilityDef,
  getWeaponTreeId,
  weaponMasteryXpToNext,
} from './weaponTrees';

// Patch 0.06a: Tighter, action-packed labyrinthine floors (3520x2240, 220x140 tiles)
export const WORLD_W = 3520;
export const WORLD_H = 2240;
export const VIEW_W = 480;
export const VIEW_H = 300;
export const RENDER_SCALE = 2; // 960x600 crisp 16-bit backing buffer
export const SPRITE_HD_SCALE = 2; // 2x Scale2x/EPX 16-bit sprites
export const TILE = 16;
export const GRID_W = Math.floor(WORLD_W / TILE); // 220
export const GRID_H = Math.floor(WORLD_H / TILE); // 140
export const MAX_FLOORS = 10;
export const SHOP_FLOORS = [3, 6, 9];
export const MINIBOSS_FLOOR = 5;
export const BOSS_FLOOR = 10;
export const INV_MAX = 16;

export const STORAGE_SETTINGS_KEY = 'the_tower_settings_v1';
export const STORAGE_SAVE_KEY = 'the_tower_save_v1';

export const DEFAULT_BINDINGS: KeyBindings = {
  ability1: 'q',
  ability2: 'w',
  ability3: 'e',
  ability4: 'r',
  potion: 'h',
  inventory: 'i',
  skills: 'k',
  quests: 'j',
  centerCam: ' ',
  followCam: 'f1',
  ps: 520,
  sm: 11,
  ep: 1,
};

export const RESOLUTION_PRESETS: Array<{ id: ResolutionMode; label: string; tag: string }> = [
  { id: 'auto', label: 'Auto (Native)', tag: 'Fit Screen' },
  { id: '1080x1024', label: '1080 × 1024', tag: '5:4 Min' },
  { id: '1280x1024', label: '1280 × 1024', tag: 'SXGA 5:4' },
  { id: '1600x1200', label: '1600 × 1200', tag: 'UXGA 4:3' },
  { id: '1920x1080', label: '1920 × 1080', tag: 'FHD 16:9' },
  { id: '1920x1200', label: '1920 × 1200', tag: 'WUXGA 16:10' },
  { id: '2560x1440', label: '2560 × 1440', tag: 'QHD 16:9' },
  { id: '3440x1440', label: '3440 × 1440', tag: '21:9 Wide' },
  { id: '3840x2160', label: '3840 × 2160', tag: '4K UHD' },
];

export const MIN_RESOLUTION_WIDTH = 1080;
export const MIN_RESOLUTION_HEIGHT = 1024;
export const MAX_RESOLUTION_WIDTH = 7680;
export const MAX_RESOLUTION_HEIGHT = 4320;

export function parseResolution(res: string | undefined): { width: number; height: number } | null {
  if (!res || res === 'auto') return null;
  const match = /^(\d{3,4})x(\d{3,4})$/i.exec(res.trim());
  if (!match) return null;
  const width = Math.max(MIN_RESOLUTION_WIDTH, Math.min(MAX_RESOLUTION_WIDTH, parseInt(match[1], 10)));
  const height = Math.max(MIN_RESOLUTION_HEIGHT, Math.min(MAX_RESOLUTION_HEIGHT, parseInt(match[2], 10)));
  return { width, height };
}

export const DEFAULT_SETTINGS: Settings = {
  masterVol: 0.8,
  musicVol: 0.6,
  sfxVol: 0.85,
  spatialAudio: true,
  muted: false,
  subtitles: true,
  quality: 'high',
  resolution: 'auto',
  brightness: 1.0,
  scanlines: false,
  vignette: 0.7,
  damageNumbers: true,
  screenShake: true,
  particles: 'medium',
  colorBlind: 'off',
  difficulty: 'warden',
  autoPickup: true,
  bindings: { ...DEFAULT_BINDINGS },
};

export const DIFFICULTY_MODS: Record<
  DifficultyId,
  { name: string; desc: string; enemyHp: number; enemyDmg: number; lootBonus: number; xpBonus: number }
> = {
  apprentice: {
    name: 'Apprentice',
    desc: 'Forgiving tutorial pace. Enemies deal 25% less damage.',
    enemyHp: 0.82,
    enemyDmg: 0.75,
    lootBonus: 1.0,
    xpBonus: 1.15,
  },
  warden: {
    name: 'Warden',
    desc: 'Balanced ascent through the first ten floors.',
    enemyHp: 1.0,
    enemyDmg: 1.0,
    lootBonus: 1.15,
    xpBonus: 1.0,
  },
  torment: {
    name: 'Torment',
    desc: 'Relentless foes with richer loot and rare relics.',
    enemyHp: 1.38,
    enemyDmg: 1.35,
    lootBonus: 1.5,
    xpBonus: 1.25,
  },
};

export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'boss', 'transcendent'];

export const RARITY_META: Record<
  Rarity,
  { label: string; symbol: string; color: string; bg: string; border: string; mult: number }
> = {
  common: {
    label: 'Common',
    symbol: '•',
    color: '#b4afa8',
    bg: 'rgba(180,175,168,0.1)',
    border: '#5c5750',
    mult: 1.0,
  },
  uncommon: {
    label: 'Uncommon',
    symbol: '◆',
    color: '#5ec97e',
    bg: 'rgba(94,201,126,0.1)',
    border: '#35784b',
    mult: 1.28,
  },
  rare: {
    label: 'Rare',
    symbol: '★',
    color: '#63a4f5',
    bg: 'rgba(99,164,245,0.11)',
    border: '#356099',
    mult: 1.62,
  },
  epic: {
    label: 'Epic',
    symbol: '✦',
    color: '#be84f7',
    bg: 'rgba(190,132,247,0.12)',
    border: '#6d4599',
    mult: 2.05,
  },
  legendary: {
    label: 'Legendary',
    symbol: '♛',
    color: '#f2b84b',
    bg: 'rgba(242,184,75,0.13)',
    border: '#a0721d',
    mult: 2.6,
  },
  mythic: {
    label: 'Mythic',
    symbol: '❖',
    color: '#ff5fa2',
    bg: 'rgba(255,95,162,0.14)',
    border: '#b02e6a',
    mult: 3.35,
  },
  boss: {
    label: 'Boss Relic',
    symbol: 'Ω',
    color: '#ff8c2b',
    bg: 'rgba(255,140,43,0.16)',
    border: '#d15a11',
    mult: 4.1,
  },
  transcendent: {
    label: 'Transcendent',
    symbol: '✧',
    color: '#ff80ec',
    bg: 'rgba(180,90,255,0.2)',
    border: '#ff80ec',
    mult: 5.2,
  },
};

export function getRainbowColor(timeSec: number, offset = 0): string {
  const hue = (((timeSec * 140 + offset * 60) % 360) + 360) % 360;
  const s = 0.92;
  const l = 0.66;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c; g = x; b = 0;
  } else if (hue < 120) {
    r = x; g = c; b = 0;
  } else if (hue < 180) {
    r = 0; g = c; b = x;
  } else if (hue < 240) {
    r = 0; g = x; b = c;
  } else if (hue < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }
  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export const ELEMENT_META: Record<ElementType, { label: string; color: string; bladeTint: string; proc: string }> = {
  fire: { label: 'Flame', color: '#ff7e3a', bladeTint: '#ff964f', proc: 'Burns foes over time' },
  frost: { label: 'Frost', color: '#67d1ff', bladeTint: '#99e3ff', proc: 'Chills & slows enemies' },
  lightning: { label: 'Storm', color: '#ffe052', bladeTint: '#fff08a', proc: 'Chance to stun briefly' },
  venom: { label: 'Venom', color: '#5ec97e', bladeTint: '#80e89e', proc: 'Poisons enemies over time' },
  void: { label: 'Void', color: '#c47dff', bladeTint: '#daabff', proc: 'Drains HP on strikes' },
};

export const FLOOR_THEMES: FloorTheme[] = [
  { name: 'The Outer Cellar', subtitle: 'Tutorial · Floor 1', wallTop: '#242029', wallFace: '#3d3747', floorA: '#1c1a22', floorB: '#211e28', floorAccent: '#2b2734', torchColor: '#f5a542', fogTint: 'rgba(10,8,14,0.72)' },
  { name: 'Damp Cisterns', subtitle: 'Tutorial · Floor 2', wallTop: '#1d2429', wallFace: '#313f47', floorA: '#181e23', floorB: '#1d242a', floorAccent: '#26343a', torchColor: '#f5b04a', fogTint: 'rgba(8,12,16,0.72)' },
  { name: 'Pilgrim Crypts', subtitle: 'Merchant Sanctuary · Floor 3', wallTop: '#252126', wallFace: '#403842', floorA: '#1e1b20', floorB: '#242027', floorAccent: '#332934', torchColor: '#f29f46', fogTint: 'rgba(12,9,14,0.7)' },
  { name: 'Mossbound Vault', subtitle: 'Tutorial · Floor 4', wallTop: '#1e251f', wallFace: '#344236', floorA: '#19201a', floorB: '#1e261f', floorAccent: '#283829', torchColor: '#e8a246', fogTint: 'rgba(8,13,10,0.72)' },
  { name: 'Hall of the Warden', subtitle: 'Mini-Boss · Floor 5', wallTop: '#2a1f22', wallFace: '#4a3338', floorA: '#20181b', floorB: '#271e21', floorAccent: '#3c2529', torchColor: '#ff7e3a', fogTint: 'rgba(16,8,10,0.76)' },
  { name: 'Gilded Reliquary', subtitle: 'Merchant Sanctuary · Floor 6', wallTop: '#26221b', wallFace: '#473e2f', floorA: '#1f1c16', floorB: '#25211a', floorAccent: '#3a3022', torchColor: '#ffbf47', fogTint: 'rgba(14,11,7,0.68)' },
  { name: 'Sunken Scriptorium', subtitle: 'Tutorial · Floor 7', wallTop: '#1e1f2c', wallFace: '#34364f', floorA: '#181924', floorB: '#1e202e', floorAccent: '#2b2d44', torchColor: '#6bb3ff', fogTint: 'rgba(8,9,18,0.75)' },
  { name: 'Ember Foundry', subtitle: 'Tutorial · Floor 8', wallTop: '#2b1c17', wallFace: '#4f3025', floorA: '#211612', floorB: '#291b16', floorAccent: '#422318', torchColor: '#ff6e2b', fogTint: 'rgba(18,8,6,0.74)' },
  { name: 'Ashen Cloister', subtitle: 'Merchant Sanctuary · Floor 9', wallTop: '#232026', wallFace: '#403a45', floorA: '#1a181d', floorB: '#201d24', floorAccent: '#312b36', torchColor: '#f5b04a', fogTint: 'rgba(11,9,13,0.7)' },
  { name: 'Obsidian Sanctum', subtitle: 'First Boss · Floor 10', wallTop: '#241526', wallFace: '#432547', floorA: '#19101c', floorB: '#201524', floorAccent: '#351c3d', torchColor: '#df69ff', fogTint: 'rgba(14,6,18,0.78)' },
];

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    title: 'Ironbound Vanguard',
    description: 'Armored frontliner who cleaves through packs with heavy steel and unyielding stamina.',
    playstyle: 'Melee cleave · High armor · Crowd control',
    accent: '#e07a52',
    baseHp: 68,
    baseMana: 45,
    baseDamage: 7,
    baseSpellPower: 3,
    baseArmor: 2,
    baseCrit: 0.04,
    baseMoveSpeed: 94,
    baseAttackSpeed: 0.9,
    attackRange: 34,
    isRanged: false,
    projectileColor: '#f5a542',
    abilities: [
      { id: 'whirlwind', name: 'Whirlwind', keyIndex: 0, manaCost: 14, cooldown: 4.5, range: 46, unlockFloor: 1, description: 'Spin in a steel arc, dealing 165% weapon damage to all nearby foes.', color: '#e07a52', iconKey: 'icon_whirlwind', scalingLabel: '165% Weapon DMG' },
      { id: 'shield_bash', name: 'Shield Bash', keyIndex: 1, manaCost: 18, cooldown: 6.2, range: 44, unlockFloor: 1, description: 'Slam the target area to deal 135% DMG and stun enemies for 1.8s.', color: '#d9b15f', iconKey: 'icon_shield', scalingLabel: '135% DMG · 1.8s Stun' },
      { id: 'war_cry', name: 'War Cry', keyIndex: 2, manaCost: 22, cooldown: 11, range: 0, unlockFloor: 1, description: 'Restore 22% HP and empower attacks (+35% DMG, +25% Armor) for 5s.', color: '#f2784b', iconKey: 'icon_warcry', scalingLabel: 'Heal 22% · 5s Buff' },
      { id: 'earthsplitter', name: 'Earthsplitter', keyIndex: 3, manaCost: 30, cooldown: 9.5, range: 120, unlockFloor: 1, description: 'Shatter stone toward the cursor for 240% weapon DMG in a wide blast.', color: '#c96f32', iconKey: 'icon_quake', scalingLabel: '240% AoE DMG' },
      { id: 'iron_bulwark', name: 'Aegis Pulse', keyIndex: 1, manaCost: 24, cooldown: 9.0, range: 58, unlockFloor: 1, description: 'Emit a golden shockwave dealing 115% DMG + armor scaling and restoring 14% HP.', color: '#f2c86b', iconKey: 'icon_shield', scalingLabel: 'Armor AoE · Heal' },
      { id: 'titan_cleave', name: 'Titan Cleave', keyIndex: 3, manaCost: 36, cooldown: 8.0, range: 64, unlockFloor: 1, description: 'Massive two-handed sweep for 290% weapon DMG with guaranteed bleed burn.', color: '#ff6e42', iconKey: 'icon_whirlwind', scalingLabel: '290% Cleave · Burn' },
    ],
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    title: 'Ashveil Arcanist',
    description: 'Master of ruin and frost who controls corridors from afar with volatile spells.',
    playstyle: 'Ranged bolts · Area bursts · Blink mobility',
    accent: '#63a4f5',
    baseHp: 48,
    baseMana: 68,
    baseDamage: 4,
    baseSpellPower: 8,
    baseArmor: 0,
    baseCrit: 0.06,
    baseMoveSpeed: 92,
    baseAttackSpeed: 0.92,
    attackRange: 168,
    isRanged: true,
    projectileColor: '#7dc0ff',
    abilities: [
      { id: 'fireball', name: 'Fireball', keyIndex: 0, manaCost: 14, cooldown: 2.9, range: 185, unlockFloor: 1, description: 'Hurl a blazing orb toward the cursor that explodes for heavy spell DMG and burns foes.', color: '#ff7e3a', iconKey: 'icon_fireball', scalingLabel: '185% Spell · Burn' },
      { id: 'frost_nova', name: 'Frost Nova', keyIndex: 1, manaCost: 20, cooldown: 6.8, range: 74, unlockFloor: 1, description: 'Release a ring of ice around you, dealing 130% spell DMG and slowing enemies by 55%.', color: '#67d1ff', iconKey: 'icon_frost', scalingLabel: '130% Spell · Slow' },
      { id: 'arcane_blink', name: 'Arcane Blink', keyIndex: 2, manaCost: 16, cooldown: 5.5, range: 130, unlockFloor: 1, description: 'Teleport instantaneously toward the cursor and release a small shockwave.', color: '#b078ff', iconKey: 'icon_blink', scalingLabel: 'Blink 130px' },
      { id: 'meteor_shard', name: 'Meteor Shard', keyIndex: 3, manaCost: 38, cooldown: 10.5, range: 195, unlockFloor: 1, description: 'Call down a falling star on the cursor dealing 300% spell DMG in a huge radius.', color: '#ff9b52', iconKey: 'icon_meteor', scalingLabel: '300% AoE Spell' },
      { id: 'glacial_lance', name: 'Glacial Lance', keyIndex: 1, manaCost: 22, cooldown: 4.0, range: 210, unlockFloor: 1, description: 'Fire 3 piercing frost shards in a tight fan that chill all targets.', color: '#8ce6ff', iconKey: 'icon_frost', scalingLabel: '3× Frost Bolts' },
      { id: 'void_nova', name: 'Aether Storm', keyIndex: 3, manaCost: 34, cooldown: 9.0, range: 90, unlockFloor: 1, description: 'Unleash an expanding ring of raw arcane force for 225% spell DMG and stun.', color: '#cf7aff', iconKey: 'icon_blink', scalingLabel: '225% Nova · Stun' },
    ],
  },
  rogue: {
    id: 'rogue',
    name: 'Rogue',
    title: 'Nightstep Cutthroat',
    description: 'Swift shadowblade built for lethal critical strikes, venom fans, and sudden dashes.',
    playstyle: 'Fast strikes · High crit · Poison & stealth',
    accent: '#5ec97e',
    baseHp: 56,
    baseMana: 50,
    baseDamage: 6,
    baseSpellPower: 4,
    baseArmor: 1,
    baseCrit: 0.1,
    baseMoveSpeed: 110,
    baseAttackSpeed: 1.12,
    attackRange: 30,
    isRanged: false,
    projectileColor: '#5ec97e',
    abilities: [
      { id: 'shadowstep', name: 'Shadowstep', keyIndex: 0, manaCost: 12, cooldown: 4.2, range: 125, unlockFloor: 1, description: 'Dash rapidly toward the cursor, slicing every enemy along your path for 170% DMG.', color: '#8f72e0', iconKey: 'icon_dash', scalingLabel: '170% Pierce DMG' },
      { id: 'poison_fan', name: 'Poison Fan', keyIndex: 1, manaCost: 18, cooldown: 4.8, range: 145, unlockFloor: 1, description: 'Throw 5 venomous daggers in a cone, dealing DMG and inflicting deadly poison.', color: '#5ec97e', iconKey: 'icon_venom', scalingLabel: '5 Daggers · Poison' },
      { id: 'smoke_veil', name: 'Smoke Veil', keyIndex: 2, manaCost: 22, cooldown: 9.5, range: 0, unlockFloor: 1, description: 'Shroud yourself in smoke: gain +45% Dodge, +30% Crit, and +25% Speed for 4.5s.', color: '#a3a8b8', iconKey: 'icon_smoke', scalingLabel: '4.5s Evasion Buff' },
      { id: 'execute', name: 'Execute', keyIndex: 3, manaCost: 28, cooldown: 8.0, range: 135, unlockFloor: 1, description: 'Blink to the nearest foe and strike for 260% DMG (400% below 40% HP).', color: '#d95367', iconKey: 'icon_execute', scalingLabel: '260–400% Crit DMG' },
      { id: 'venom_spiral', name: 'Plague Ring', keyIndex: 1, manaCost: 26, cooldown: 7.2, range: 130, unlockFloor: 1, description: 'Release 8 poisoned throwing knives in every direction around you.', color: '#6ee07f', iconKey: 'icon_venom', scalingLabel: '8-Way Knives · Poison' },
      { id: 'phantom_flurry', name: 'Phantom Blitz', keyIndex: 3, manaCost: 34, cooldown: 9.0, range: 85, unlockFloor: 1, description: 'Carve a rapid cross-slash storm around you for 255% DMG with life siphon.', color: '#c48aff', iconKey: 'icon_execute', scalingLabel: '255% Flurry · Drain' },
    ],
  },
};

export const STARTER_ABILITY: Record<ClassId, string> = {
  warrior: 'whirlwind',
  mage: 'fireball',
  rogue: 'shadowstep',
};

// SKILL_TREES & POE_TREE_META are re-exported from ./poeTrees (Path of Exile-style interconnected radial passive web)

// Unique Floor NPCs with repetitive 8-bit single-word speech voices!
export interface NpcProfile {
  name: string;
  title: string;
  spriteKey: string;
  voice: NpcVoiceId;
  word: string;
  accent: string;
  lines: string[];
  giftKind: 'gold' | 'heal' | 'reveal' | 'potion' | 'sp';
  giftValue: number;
}

export const NPC_PROFILES: NpcProfile[] = [
  {
    name: 'Eldric',
    title: 'Lost Cartographer',
    spriteKey: 'npc_scholar',
    voice: 'yap',
    word: 'yap',
    accent: '#6bb3ff',
    lines: [
      'Take a glance at my ink scraps! I sketched where the hidden levers and chests sit on this level.',
      'These corridors fold back on themselves on purpose. Pull every iron lever before hunting the exit portal!',
    ],
    giftKind: 'reveal',
    giftValue: 1,
  },
  {
    name: 'Sir Bram',
    title: 'Weary Lancer',
    spriteKey: 'npc_hermit',
    voice: 'larp',
    word: 'larp',
    accent: '#f0a65a',
    lines: [
      'Hmph. Don’t trust chests that twitch when you aren’t looking—lost a good boot to a Mimic on Floor 2.',
      'Slot a Storm or Frost gem in your weapon’s first socket. Keeps the knights from dogpiling you!',
    ],
    giftKind: 'gold',
    giftValue: 28,
  },
  {
    name: 'Pip',
    title: 'Echo Jester',
    spriteKey: 'npc_jester',
    voice: 'mi',
    word: 'mi',
    accent: '#ff7eb6',
    lines: [
      'Hehehe! Drag your newly unlocked skills right onto your four energy slots before the big hall!',
      'I found a shiny flask behind the masonry. Yours, if you promise to laugh at Heilbrynn’s helm!',
    ],
    giftKind: 'potion',
    giftValue: 1,
  },
  {
    name: 'Sister Vael',
    title: 'Brazier Keeper',
    spriteKey: 'npc_pilgrim',
    voice: 'bop',
    word: 'bop',
    accent: '#9cf2c5',
    lines: [
      'The cold damp eats at the Tower’s seals. Ignite the ancient braziers if you wish the dark to recede.',
      'Rest a breath beneath my lantern—your wounds look fresh from the eastern wing.',
    ],
    giftKind: 'heal',
    giftValue: 50,
  },
  {
    name: 'Gorg',
    title: 'Ash Tunneler',
    spriteKey: 'npc_dwarf',
    voice: 'grum',
    word: 'grum',
    accent: '#d9b15f',
    lines: [
      'Boss Relics? Only the Warden on Floor 5 and Heilbrynn the Damned on Floor 10 carry orange-forged Boss steel.',
      'Four sockets on a Boss weapon! Element, hero buff, skill buff, and pure ascended wrath.',
    ],
    giftKind: 'gold',
    giftValue: 40,
  },
  {
    name: 'Shade Oln',
    title: 'Whispering Chronicler',
    spriteKey: 'npc_ghost',
    voice: 'pip',
    word: 'pip',
    accent: '#c494ff',
    lines: [
      'Mythic blades whisper above Legendary craft... look deep inside gilded chests after Floor 5.',
      'Take this lingering echo of mastery. Spend it wisely in your skill tree branches.',
    ],
    giftKind: 'sp',
    giftValue: 1,
  },
];

export const ENEMY_TEMPLATES: EnemyTemplate[] = [
  { id: 'slime', name: 'Ash Slime', spriteKey: 'enemy_slime', hp: 34, damage: 7, armor: 0, speed: 36, range: 20, attackCd: 1.4, xp: 18, gold: 0, size: 12, minFloor: 1, maxFloor: 4, dropChance: 0, wornLoot: [] },
  {
    id: 'skeleton', name: 'Crypt Skeleton', spriteKey: 'enemy_skeleton', hp: 48, damage: 10, armor: 2, speed: 48, range: 22, attackCd: 1.25, xp: 26, gold: 12, size: 13, minFloor: 1, maxFloor: 7, dropChance: 0.08,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_sword'], names: ['Bone-Chipped Blade', 'Crypt Longsword', 'Rusted Saber'] },
      { slot: 'offhand', spriteKeys: ['item_shield'], names: ['Grave Buckler', 'Cracked Iron Shield'] },
      { slot: 'boots', spriteKeys: ['item_boots', 'item_greaves'], names: ['Gravewalker Boots', 'Cracked Crypt Greaves'] },
    ],
  },
  {
    id: 'goblin', name: 'Goblin Skirmisher', spriteKey: 'enemy_goblin', hp: 40, damage: 9, armor: 1, speed: 58, range: 122, attackCd: 1.85, xp: 28, gold: 14, isRanged: true, projColor: '#b5d676', size: 12, minFloor: 2, maxFloor: 6, dropChance: 0.08,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_dagger'], names: ['Jagged Shiv', 'Scavenger’s Dirk'] },
      { slot: 'ring', spriteKeys: ['item_ring'], names: ['Pilfered Brass Ring', 'Tarnished Band'] },
    ],
  },
  {
    id: 'cultist', name: 'Veil Cultist', spriteKey: 'enemy_cultist', hp: 60, damage: 13, armor: 2, speed: 44, range: 144, attackCd: 1.8, xp: 40, gold: 19, isRanged: true, projColor: '#d47cff', size: 13, minFloor: 3, maxFloor: 9, dropChance: 0.09,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_staff'], names: ['Ritual Rod', 'Duskwood Staff'] },
      { slot: 'armor', spriteKeys: ['item_armor'], names: ['Initiate Vestment', 'Plum Choir Robe'] },
      { slot: 'amulet', spriteKeys: ['item_amulet'], names: ['Sigil Pendant', 'Veil Charm'] },
    ],
  },
  { id: 'hound', name: 'Ember Hound', spriteKey: 'enemy_hound', hp: 66, damage: 15, armor: 3, speed: 70, range: 24, attackCd: 1.0, xp: 44, gold: 0, size: 13, minFloor: 4, maxFloor: 9, dropChance: 0, wornLoot: [] },
  {
    id: 'golem', name: 'Stone Sentinel', spriteKey: 'enemy_golem', hp: 135, damage: 23, armor: 10, speed: 34, range: 28, attackCd: 1.62, xp: 70, gold: 36, size: 16, minFloor: 5, maxFloor: 10, dropChance: 0.1,
    wornLoot: [
      { slot: 'offhand', spriteKeys: ['item_shield'], names: ['Runed Bulwark', 'Carved Slab Shield'] },
      { slot: 'armor', spriteKeys: ['item_armor'], names: ['Monolith Plate', 'Granite Cuirass'] },
      { slot: 'helmet', spriteKeys: ['item_helmet'], names: ['Sentinel Greathelm'] },
    ],
  },
  {
    id: 'wraith', name: 'Hollow Wraith', spriteKey: 'enemy_wraith', hp: 92, damage: 20, armor: 4, speed: 56, range: 152, attackCd: 1.55, xp: 66, gold: 0, isRanged: true, projColor: '#69caff', size: 14, minFloor: 6, maxFloor: 10, dropChance: 0.1,
    wornLoot: [
      { slot: 'helmet', spriteKeys: ['item_helmet'], names: ['Shroud of Frost', 'Wraith Cowl'] },
      { slot: 'ring', spriteKeys: ['item_ring'], names: ['Pale Signet', 'Rime Band'] },
      { slot: 'amulet', spriteKeys: ['item_amulet'], names: ['Hollow Lantern Charm'] },
    ],
  },
  {
    id: 'dark_knight', name: 'Oathbreaker Knight', spriteKey: 'enemy_knight', hp: 158, damage: 27, armor: 12, speed: 49, range: 28, attackCd: 1.24, xp: 90, gold: 46, size: 15, minFloor: 6, maxFloor: 10, dropChance: 0.12,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_sword'], names: ['Oathbreaker Greatsword', 'Dreadsteel Edge'] },
      { slot: 'armor', spriteKeys: ['item_armor'], names: ['Blackened Plate', 'Broken Vow Mail'] },
      { slot: 'helmet', spriteKeys: ['item_helmet'], names: ['Gilded Visor Helm'] },
      { slot: 'boots', spriteKeys: ['item_greaves'], names: ['Oathbreaker Sabatons', 'Dreadsteel Greaves'] },
      { slot: 'offhand', spriteKeys: ['item_shield'], names: ['Vanguard Tower Shield'] },
    ],
  },
  {
    id: 'bone_archer', name: 'Bone Marksman', spriteKey: 'enemy_archer', hp: 62, damage: 17, armor: 3, speed: 52, range: 185, attackCd: 1.52, xp: 52, gold: 24, isRanged: true, projColor: '#e8d8a8', size: 13, minFloor: 4, maxFloor: 10, dropChance: 0.09,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_dagger'], names: ['Fletcher’s Dirk', 'Spine-Tip Shiv'] },
      { slot: 'ring', spriteKeys: ['item_ring'], names: ['Archer’s Thumb Ring', 'Bone Signet'] },
    ],
  },
  {
    id: 'blood_mage', name: 'Crimson Arcanist', spriteKey: 'enemy_bloodmage', hp: 104, damage: 24, armor: 5, speed: 48, range: 192, attackCd: 1.5, xp: 78, gold: 38, isRanged: true, projColor: '#ff4265', size: 14, minFloor: 6, maxFloor: 10, dropChance: 0.11,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_staff'], names: ['Bloodthorn Staff', 'Sanguine Conduit'] },
      { slot: 'armor', spriteKeys: ['item_armor'], names: ['Crimson Choir Robe'] },
      { slot: 'amulet', spriteKeys: ['item_amulet'], names: ['Ruby Vein Pendant'] },
    ],
  },
  {
    id: 'ash_stalker', name: 'Ash Stalker', spriteKey: 'enemy_stalker', hp: 88, damage: 22, armor: 4, speed: 84, range: 26, attackCd: 0.88, xp: 68, gold: 30, size: 13, minFloor: 5, maxFloor: 10, dropChance: 0.1,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_dagger'], names: ['Ashfang Stiletto', 'Nightshade Fang'] },
      { slot: 'armor', spriteKeys: ['item_armor'], names: ['Cinderstalker Leathers'] },
      { slot: 'boots', spriteKeys: ['item_boots'], names: ['Ashwalker Striders', 'Quietstep Boots'] },
    ],
  },
  { id: 'bat_swarm', name: 'Cave Shrieker', spriteKey: 'enemy_bat', hp: 28, damage: 6, armor: 0, speed: 82, range: 20, attackCd: 0.92, xp: 16, gold: 0, size: 11, minFloor: 1, maxFloor: 5, dropChance: 0, wornLoot: [] },
  { id: 'spore_cap', name: 'Blight Myconid', spriteKey: 'enemy_myconid', hp: 46, damage: 9, armor: 1, speed: 35, range: 130, attackCd: 1.95, xp: 30, gold: 0, isRanged: true, projColor: '#7be36f', size: 13, minFloor: 2, maxFloor: 6, dropChance: 0.04, wornLoot: [] },
  {
    id: 'iron_brute', name: 'Chain Executioner', spriteKey: 'enemy_brute', hp: 112, damage: 20, armor: 7, speed: 42, range: 30, attackCd: 1.48, xp: 58, gold: 28, size: 15, minFloor: 3, maxFloor: 8, dropChance: 0.1,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_sword'], names: ['Executioner’s Cleaver', 'Shackled Greataxe'] },
      { slot: 'helmet', spriteKeys: ['item_helmet'], names: ['Gallows Hood', 'Iron Cage Helm'] },
    ],
  },
  {
    id: 'plague_doctor', name: 'Ash Apothecary', spriteKey: 'enemy_plague', hp: 74, damage: 16, armor: 3, speed: 48, range: 158, attackCd: 1.68, xp: 54, gold: 25, isRanged: true, projColor: '#66f29c', size: 13, minFloor: 4, maxFloor: 9, dropChance: 0.09,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_staff'], names: ['Plague Lantern Rod', 'Vile Cenotaph Staff'] },
      { slot: 'amulet', spriteKeys: ['item_amulet'], names: ['Beakmask Charm', 'Miasma Phial'] },
    ],
  },
  {
    id: 'gargoyle', name: 'Spire Gargoyle', spriteKey: 'enemy_gargoyle', hp: 126, damage: 23, armor: 9, speed: 62, range: 26, attackCd: 1.18, xp: 76, gold: 0, size: 15, minFloor: 5, maxFloor: 10, dropChance: 0.07,
    wornLoot: [
      { slot: 'ring', spriteKeys: ['item_ring'], names: ['Obsidian Claw Ring', 'Belfry Signet'] },
      { slot: 'armor', spriteKeys: ['item_armor'], names: ['Basalt Hide Guard'] },
    ],
  },
  {
    id: 'frost_lich', name: 'Rime Necromancer', spriteKey: 'enemy_lich', hp: 118, damage: 26, armor: 6, speed: 46, range: 196, attackCd: 1.46, xp: 88, gold: 44, isRanged: true, projColor: '#8ae8ff', size: 14, minFloor: 6, maxFloor: 10, dropChance: 0.12,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_staff'], names: ['Glacial Spire Scepter', 'Hoarfrost Staff'] },
      { slot: 'helmet', spriteKeys: ['item_helmet'], names: ['Crown of Rime', 'Frostlich Diadem'] },
      { slot: 'amulet', spriteKeys: ['item_amulet'], names: ['Frozen Phylactery'] },
    ],
  },
  // Patch 0.05: New Enemy Roster
  {
    id: 'carrion_rat', name: 'Plague Rat', spriteKey: 'enemy_rat', hp: 24, damage: 6, armor: 0, speed: 86, range: 18, attackCd: 0.85, xp: 14, gold: 4, size: 11, minFloor: 1, maxFloor: 5, dropChance: 0.03,
    wornLoot: [
      { slot: 'ring', spriteKeys: ['item_ring'], names: ['Gnawed Copper Ring', 'Sewer Band'] },
    ],
  },
  {
    id: 'bone_hound', name: 'Skullhound', spriteKey: 'enemy_bonehound', hp: 54, damage: 13, armor: 2, speed: 78, range: 23, attackCd: 0.96, xp: 34, gold: 10, size: 13, minFloor: 2, maxFloor: 7, dropChance: 0.06,
    wornLoot: [
      { slot: 'amulet', spriteKeys: ['item_amulet'], names: ['Spiked Collar Charm', 'Bone Talisman'] },
    ],
  },
  {
    id: 'cinder_imp', name: 'Cinder Imp', spriteKey: 'enemy_imp', hp: 46, damage: 12, armor: 1, speed: 62, range: 148, attackCd: 1.55, xp: 36, gold: 16, isRanged: true, projColor: '#ff7b29', size: 12, minFloor: 3, maxFloor: 8, dropChance: 0.08,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_wand'], names: ['Ember Wand', 'Soot-Charred Rod'] },
      { slot: 'ring', spriteKeys: ['item_ring'], names: ['Brimstone Loop'] },
    ],
  },
  {
    id: 'chain_gaoler', name: 'Iron Gaoler', spriteKey: 'enemy_gaoler', hp: 134, damage: 22, armor: 9, speed: 40, range: 32, attackCd: 1.44, xp: 72, gold: 34, size: 15, minFloor: 4, maxFloor: 9, dropChance: 0.11,
    wornLoot: [
      { slot: 'offhand', spriteKeys: ['item_shield'], names: ['Bastion Greatshield', 'Dungeon Tower Shield'] },
      { slot: 'weapon', spriteKeys: ['item_mace'], names: ['Spiked Gaoler Flail', 'Cellblock Mace'] },
      { slot: 'armor', spriteKeys: ['item_plate'], names: ['Rivet-Bound Iron Plate'] },
    ],
  },
  {
    id: 'dread_arbalester', name: 'Dread Arbalester', spriteKey: 'enemy_arbalester', hp: 82, damage: 21, armor: 5, speed: 50, range: 198, attackCd: 1.42, xp: 64, gold: 32, isRanged: true, projColor: '#ffcf6e', size: 14, minFloor: 5, maxFloor: 10, dropChance: 0.11,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_crossbow'], names: ['Siege Arbalest', 'Dreadsteel Crossbow'] },
      { slot: 'armor', spriteKeys: ['item_lamellar'], names: ['Arbalester Brigandine'] },
      { slot: 'boots', spriteKeys: ['item_boots', 'item_greaves'], names: ['Marching Brigandine Boots'] },
    ],
  },
  {
    id: 'abyssal_reaper', name: 'Abyssal Reaper', spriteKey: 'enemy_reaper', hp: 142, damage: 29, armor: 7, speed: 74, range: 30, attackCd: 1.02, xp: 98, gold: 48, size: 15, minFloor: 7, maxFloor: 10, dropChance: 0.13,
    wornLoot: [
      { slot: 'weapon', spriteKeys: ['item_halberd', 'item_zweihander'], names: ['Reaper’s Crescent Scythe', 'Voidcarver Edge'] },
      { slot: 'amulet', spriteKeys: ['item_amulet'], names: ['Soulharvest Locket'] },
    ],
  },
];

export const RANGED_WEAPON_TYPES = ['staff', 'wand', 'bow', 'crossbow'] as const;

export const MIMIC_TEMPLATE: EnemyTemplate = {
  id: 'mimic', name: 'Ravenous Mimic', spriteKey: 'enemy_mimic', hp: 96, damage: 19, armor: 4, speed: 64, range: 24, attackCd: 1.05, xp: 0, gold: 0, size: 14, isMimic: true, minFloor: 1, maxFloor: 10, dropChance: 1.0,
  wornLoot: [
    { slot: 'ring', spriteKeys: ['item_ring'], names: ['Gilded Maw Ring', 'Mimic’s Signet'] },
    { slot: 'amulet', spriteKeys: ['item_amulet'], names: ['Hoardkeeper Pendant', 'Jeweled Lock'] },
    { slot: 'weapon', spriteKeys: ['item_dagger', 'item_sword', 'item_staff'] },
  ],
};

export const MINIBOSS_TEMPLATE: EnemyTemplate = {
  id: 'iron_warden', name: 'The Iron Warden', spriteKey: 'boss_warden', hp: 4400, damage: 54, armor: 22, speed: 65, range: 56, attackCd: 1.0, xp: 680, gold: 440, size: 46, isMiniBoss: true, minFloor: 5, maxFloor: 5, dropChance: 1.0,
  wornLoot: [
    { slot: 'weapon', spriteKeys: ['item_sword'], names: ['Warden’s Ironbreaker'] },
    { slot: 'armor', spriteKeys: ['item_armor'], names: ['Warden’s Bulwark Plate'] },
    { slot: 'offhand', spriteKeys: ['item_shield'], names: ['Iron Gate Shield'] },
  ],
};

export const BOSS_TEMPLATE: EnemyTemplate = {
  id: 'obsidian_archon', name: 'Heilbrynn the Damned', spriteKey: 'boss_archon', hp: 12000, damage: 74, armor: 26, speed: 74, range: 255, attackCd: 0.94, xp: 1850, gold: 1250, isRanged: true, projColor: '#df69ff', size: 56, isBoss: true, minFloor: 10, maxFloor: 10, dropChance: 1.0,
  wornLoot: [
    { slot: 'weapon', spriteKeys: ['item_staff'], names: ['Scepter of the Damned'] },
    { slot: 'amulet', spriteKeys: ['item_amulet'], names: ['Obsidian Heartstone'] },
    { slot: 'armor', spriteKeys: ['item_armor'], names: ['Mantle of the Sanctum'] },
  ],
};

export function createInitialQuests(): Quest[] {
  return [
    { id: 'q_main_tutorial', title: 'Ascend the Tutorial Spire', description: 'Clear chambers and climb through all 10 floors of The Tower.', type: 'main', target: 10, progress: 1, completed: false, claimed: false, tracked: true, rewardGold: 250, rewardXp: 300, rewardSkillPoint: 1, kind: 'reach_floor' },
    { id: 'q_main_miniboss', title: 'Break the Fifth Seal', description: 'Defeat The Iron Warden on Floor 5 for a Boss Relic.', type: 'main', target: 1, progress: 0, completed: false, claimed: false, tracked: true, rewardGold: 140, rewardXp: 160, rewardSkillPoint: 1, kind: 'kill_miniboss' },
    { id: 'q_main_boss', title: 'Slay Heilbrynn the Damned', description: 'Slay the sovereign boss awaiting on Floor 10.', type: 'main', target: 1, progress: 0, completed: false, claimed: false, tracked: true, rewardGold: 400, rewardXp: 500, rewardSkillPoint: 2, kind: 'kill_boss' },
    { id: 'q_side_slayer', title: 'Purge the Halls', description: 'Defeat 12 monsters inside the lower floors.', type: 'side', target: 12, progress: 0, completed: false, claimed: false, tracked: true, rewardGold: 75, rewardXp: 90, kind: 'kill_enemies' },
    { id: 'q_side_npcs', title: 'Voices in the Stone', description: 'Speak with 3 wanderers lost inside The Tower.', type: 'side', target: 3, progress: 0, completed: false, claimed: false, tracked: false, rewardGold: 95, rewardXp: 110, rewardSkillPoint: 1, kind: 'talk_npcs' },
    { id: 'q_side_braziers', title: 'Keeper of Embers', description: 'Ignite 3 ancient braziers across dark wings.', type: 'side', target: 3, progress: 0, completed: false, claimed: false, tracked: false, rewardGold: 90, rewardXp: 100, rewardSkillPoint: 1, kind: 'light_braziers' },
    { id: 'q_side_chests', title: 'Relic Seeker', description: 'Open 3 treasure chests hidden across the spire.', type: 'side', target: 3, progress: 0, completed: false, claimed: false, tracked: false, rewardGold: 85, rewardXp: 80, rewardSkillPoint: 1, kind: 'open_chests' },
    { id: 'q_side_spells', title: 'Rite of Mastery', description: 'Cast slotted abilities 10 times during combat.', type: 'side', target: 10, progress: 0, completed: false, claimed: false, tracked: false, rewardGold: 60, rewardXp: 70, kind: 'cast_abilities' },
    { id: 'q_side_gold', title: 'Hoarder of Ash', description: 'Gather 200 gold from fallen enemies and chests.', type: 'side', target: 200, progress: 0, completed: false, claimed: false, tracked: false, rewardGold: 100, rewardXp: 85, kind: 'earn_gold' },
    { id: 'q_side_untouched', title: 'Iron Discipline', description: 'Clear a floor without using a healing potion.', type: 'side', target: 1, progress: 0, completed: false, claimed: false, tracked: false, rewardGold: 95, rewardXp: 110, rewardSkillPoint: 1, kind: 'no_potion_floor' },
  ];
}
