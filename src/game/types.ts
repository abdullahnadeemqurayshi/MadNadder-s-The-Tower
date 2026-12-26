export type ClassId = 'warrior' | 'mage' | 'rogue';
export type WeaponTreeId =
  | 'greatsword'
  | 'sword'
  | 'polearm'
  | 'mace'
  | 'dagger'
  | 'staff'
  | 'wand'
  | 'bow'
  | 'crossbow'
  | 'shield'
  | 'unarmed';
export type StatAllocKey =
  | 'vitality'
  | 'might'
  | 'arcana'
  | 'guard'
  | 'agility'
  | 'precision'
  | 'spirit';
export interface WeaponMasteryState {
  level: number;
  xp: number;
  points: number;
  ranks: Record<string, number>;
  unlockedAbilities: string[];
  equippedAbilities: (string | null)[];
}
export type DifficultyId = 'apprentice' | 'warden' | 'torment';
export type GameMode = 'menu' | 'loading' | 'play' | 'floorClear' | 'paused' | 'victory' | 'gameOver';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'boss' | 'transcendent';
export type TranscendentWeaponId =
  | 'zaori_demiurge_blade'
  | 'khan_warhammer'
  | 'club_and_spades'
  | 'washing_pole';
export type EquipSlot = 'weapon' | 'offhand' | 'armor' | 'helmet' | 'boots' | 'ring' | 'amulet';

export type ElementType = 'fire' | 'frost' | 'lightning' | 'venom' | 'void';
export type SocketKind = 'elemental' | 'passive' | 'ability' | 'ascended';

export interface WeaponSocket {
  slotIndex: number; // 0..3
  kind: SocketKind;
  filled: boolean;
  label: string;
  effectDesc: string;
  color: string;
  element?: ElementType;
  statBonus?: StatBlock;
  abilityDmgMult?: number;  // e.g. 0.16 => +16% ability DMG
  abilityCostMult?: number; // e.g. -0.14 => -14% energy cost
  abilityCdMult?: number;   // e.g. -0.12 => -12% cooldown
}

export interface StatBlock {
  maxHp?: number;
  maxMana?: number;
  damage?: number;
  spellPower?: number;
  armor?: number;
  critChance?: number; // 0..1
  attackSpeed?: number; // attacks per sec bonus
  moveSpeed?: number; // px/sec bonus
  lifesteal?: number; // 0..1
  manaRegen?: number;
  cdr?: number; // 0..0.5
  dodge?: number; // 0..0.6
}

export type WeaponType =
  | 'sword'
  | 'dagger'
  | 'sabre'
  | 'falchion'
  | 'mace'
  | 'spear'
  | 'halberd'
  | 'zweihander'
  | 'staff'
  | 'wand'
  | 'bow'
  | 'crossbow'
  | 'shield'
  | 'grimoire';

export type ArmorType =
  | 'leather'
  | 'gambeson'
  | 'chainmail'
  | 'lamellar'
  | 'brigandine'
  | 'scale'
  | 'plate'
  | 'silk';

export type GearClass = 'onehanded' | 'twohanded' | 'light' | 'medium' | 'heavy';

export type GearCondition =
  | 'cracked'
  | 'dull'
  | 'worn'
  | 'tempered'
  | 'tough'
  | 'masterwork'
  | 'pristine';

export type CompanionKind = 'wisp' | 'squire' | 'husky';
export type CompanionMode = 'assist' | 'guard' | 'fetch';

export interface CompanionHudState {
  unlocked: boolean;
  kind: CompanionKind;
  name: string;
  role: string;
  mode: CompanionMode;
}

export interface Item {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  level: number;
  upgradeLevel: number;
  spriteKey: string;
  stats: StatBlock;
  value: number;
  classAffinity?: ClassId;
  flavor: string;
  sockets?: WeaponSocket[];
  maxSockets?: number; // 1..4 on weapons
  weaponType?: WeaponType;
  armorType?: ArmorType;
  gearClass?: GearClass;
  condition?: GearCondition;
  traits?: string[];
  attackRangeBonus?: number;
  armorPierce?: number; // 0..0.6
  stunChance?: number; // 0..0.4
  cleave?: boolean;
  bleedChance?: number; // 0..0.5
  isLightShield?: boolean;
  isSword?: boolean;
  transcendentId?: TranscendentWeaponId;
  skillDamageBonus?: number; // e.g. 0.55 => +55% damage to all skills
  executeCritThreshold?: number; // e.g. 0.25 => guaranteed crit below 25% HP
  knockbackBonus?: number; // extra knockback px on hit
}

export interface AbilityDef {
  id: string;
  name: string;
  keyIndex: number; // default slot hint 0..3
  manaCost: number; // energy cost
  cooldown: number; // seconds
  range: number;
  unlockFloor: number;
  description: string;
  color: string;
  iconKey: string;
  scalingLabel: string;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  description: string;
  playstyle: string;
  accent: string;
  baseHp: number;
  baseMana: number;
  baseDamage: number;
  baseSpellPower: number;
  baseArmor: number;
  baseCrit: number;
  baseMoveSpeed: number;
  baseAttackSpeed: number;
  attackRange: number;
  isRanged: boolean;
  projectileColor: string;
  abilities: AbilityDef[];
}

export type SkillNodeKind = 'origin' | 'small' | 'notable' | 'keystone' | 'ability';

export interface SkillNode {
  id: string;
  branch: string;
  branchIndex: number; // 0..2 (or 3 for hybrid bridges)
  tier: number; // 0..4
  name: string;
  description: string;
  maxRank: number;
  requires?: string;
  requiresAlt?: string; // optional OR prerequisite
  statsPerRank: StatBlock;
  unlockAbilityId?: string; // if set, ranking this node unlocks the active ability for drag & drop!
  specialText?: string;
  iconKey: string;
  kind?: SkillNodeKind;
  x?: number; // world coord relative to center (0, 0)
  y?: number;
  links?: string[]; // bidirectional adjacency graph edges
  clusterId?: string;
  tags?: string[];
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  type: 'main' | 'side';
  target: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  tracked: boolean;
  rewardGold: number;
  rewardXp: number;
  rewardSkillPoint?: number;
  kind:
    | 'reach_floor'
    | 'kill_enemies'
    | 'kill_miniboss'
    | 'kill_boss'
    | 'collect_loot'
    | 'open_chests'
    | 'earn_gold'
    | 'cast_abilities'
    | 'no_potion_floor'
    | 'talk_npcs'
    | 'light_braziers';
}

export interface ShopItem {
  id: string;
  kind: 'equipment' | 'potion' | 'heal' | 'weapon_upgrade' | 'skill_tome' | 'max_hp_elixir';
  name: string;
  description: string;
  cost: number;
  sold: boolean;
  item?: Item;
  spriteKey: string;
}

export interface KeyBindings {
  ability1: string;
  ability2: string;
  ability3: string;
  ability4: string;
  potion: string;
  inventory: string;
  skills: string;
  quests: string;
  centerCam: string;
  followCam: string;
  ps: number;
  sm: number;
  ep: number;
}

export type GraphicsQuality = 'potato' | 'low' | 'medium' | 'high' | 'ultra';
export type ColorBlindMode = 'off' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'high_contrast';
export type ResolutionMode =
  | 'auto'
  | '1080x1024'
  | '1280x1024'
  | '1600x1200'
  | '1920x1080'
  | '1920x1200'
  | '2560x1440'
  | '3440x1440'
  | '3840x2160'
  | `${number}x${number}`;

export interface FloorObjective {
  id: string;
  kind:
    | 'pull_levers'
    | 'kill_any'
    | 'loot_chests'
    | 'kill_type'
    | 'kill_boss'
    | 'talk_npc'
    | 'light_braziers'
    | 'break_crates';
  label: string;
  target: number;
  progress: number;
  completed: boolean;
  enemyTemplateId?: string;
}

export interface SubtitleCue {
  id: number;
  text: string;
  color?: string;
}

export type NpcVoiceId = 'yap' | 'larp' | 'mi' | 'bop' | 'grum' | 'pip';

export interface FloorNpc {
  id: string;
  name: string;
  title: string;
  spriteKey: string;
  x: number;
  y: number;
  voice: NpcVoiceId;
  word: string; // e.g. "yap", "larp", "mi", "bop", "grum", "pip"
  lines: string[];
  accent: string;
  talked: boolean;
  giftKind?: 'gold' | 'heal' | 'reveal' | 'potion' | 'sp';
  giftValue?: number;
}

export interface ActiveDialogue {
  npcId: string;
  name: string;
  title: string;
  spriteKey: string;
  voice: NpcVoiceId;
  word: string;
  accent: string;
  text: string;
  giftNote?: string;
}

export interface Settings {
  masterVol: number;
  musicVol: number;
  sfxVol: number;
  spatialAudio: boolean;
  muted: boolean;
  subtitles: boolean;
  quality: GraphicsQuality;
  resolution: ResolutionMode;
  brightness: number;
  scanlines: boolean;
  vignette: number;
  damageNumbers: boolean;
  screenShake: boolean;
  particles: 'low' | 'medium' | 'high';
  colorBlind: ColorBlindMode;
  difficulty: DifficultyId;
  autoPickup: boolean;
  bindings: KeyBindings;
}

export interface ComputedStats {
  maxHp: number;
  maxMana: number;
  damage: number;
  spellPower: number;
  armor: number;
  critChance: number;
  attackSpeed: number;
  moveSpeed: number;
  lifesteal: number;
  manaRegen: number;
  cdr: number;
  dodge: number;
}

export interface EnemyWornSpec {
  slot: EquipSlot;
  spriteKeys?: string[];
  names?: string[];
}

export interface EnemyTemplate {
  id: string;
  name: string;
  spriteKey: string;
  hp: number;
  damage: number;
  armor: number;
  speed: number;
  range: number;
  attackCd: number;
  xp: number;
  gold: number;
  isRanged?: boolean;
  projColor?: string;
  size: number;
  isMiniBoss?: boolean;
  isBoss?: boolean;
  isMimic?: boolean;
  minFloor: number;
  maxFloor: number;
  dropChance: number;
  wornLoot: EnemyWornSpec[];
}

export interface Enemy {
  id: string;
  templateId: string;
  name: string;
  spriteKey: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  damage: number;
  armor: number;
  speed: number;
  range: number;
  attackCd: number;
  attackTimer: number;
  xp: number;
  gold: number;
  isRanged: boolean;
  projColor: string;
  size: number;
  isMiniBoss: boolean;
  isBoss: boolean;
  isMimic: boolean;
  isHorde?: boolean;
  hitFlash: number;
  facing: number;
  animTime: number;
  burnTimer: number;
  poisonTimer: number;
  slowTimer: number;
  stunTimer: number;
  aggro: boolean;
  seenByPlayer?: boolean;
  patrolTimer?: number;
  hasVision: boolean;
  lastSeenX: number | null;
  lastSeenY: number | null;
  lostSightTimer: number;
  alertTimer: number;
  path: { x: number; y: number }[];
  repathTimer: number;
  flankAngle: number;
  homeX: number;
  homeY: number;
  specialTimer: number;
  bossSkillIndex?: number;
  bossCastName?: string;
  telegraph?: {
    type: 'slam' | 'volley' | 'charge' | 'nova' | 'cleave' | 'beam' | 'doom_ring' | 'blink';
    x: number;
    y: number;
    radius: number;
    timer: number;
    duration: number;
    angle?: number;
    tx?: number;
    ty?: number;
  };
  extraTelegraphs?: Array<{
    kind: 'meteor' | 'slam' | 'doom_ring';
    x: number;
    y: number;
    radius: number;
    timer: number;
    duration: number;
    color: string;
    damageMult?: number;
  }>;
  bossAction?: {
    kind: 'whirlwind' | 'charge' | 'beam';
    timer: number;
    duration: number;
    angle: number;
    tx: number;
    ty: number;
    tickTimer: number;
  };
  aimGlint?: {
    tx: number;
    ty: number;
    timer: number;
    duration: number;
    color: string;
  };
  summonDone?: number;
  phase: number;
}

export interface WorldLoot {
  id: string;
  x: number;
  y: number;
  kind: 'gold' | 'potion' | 'mana_potion' | 'item';
  amount?: number;
  item?: Item;
  bobPhase: number;
  droppedByPlayer?: boolean;
}

export interface Chest {
  id: string;
  x: number;
  y: number;
  opened: boolean;
  rarity: Rarity;
  isTrap?: boolean;
  twitchTimer?: number;
  lockedByPuzzleId?: string;
}

export interface Lever {
  id: string;
  x: number;
  y: number;
  pulled: boolean;
}

export interface Brazier {
  id: string;
  x: number;
  y: number;
  lit: boolean;
}

export interface Campfire {
  id: string;
  x: number;
  y: number;
  usedHeal?: boolean;
  lit: boolean;
  isCheckpoint?: boolean;
}

export type TrapKind = 'spike' | 'flame' | 'void_snare';

export interface FloorTrap {
  id: string;
  x: number;
  y: number;
  kind: TrapKind;
  phaseOffset: number;
  state: 'idle' | 'telegraph' | 'active' | 'cooldown';
  timer: number;
  armed: boolean;
  hidden?: boolean;
  revealedTimer?: number;
}

export interface PuzzlePlate {
  id: string;
  index: number; // 1, 2, 3
  x: number;
  y: number;
  activated: boolean;
  flashTimer: number;
}

export interface FloorPuzzle {
  id: string;
  x: number;
  y: number;
  solved: boolean;
  step: number; // next expected plate index (1..3)
  resetFlash: number;
  plates: PuzzlePlate[];
  rewardChestId: string;
}

export type CombatStyle = 'melee' | 'ranged' | 'unarmed' | 'shield_bash';

export interface Prop {
  x: number;
  y: number;
  kind: 'torch' | 'pillar' | 'crate' | 'bones' | 'merchant';
  hp?: number;
  broken?: boolean;
}

export interface Projectile {
  id: string;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  maxLife: number;
  aoe?: number;
  status?: 'burn' | 'poison' | 'slow' | 'stun';
  pierce?: number;
  hitIds?: Set<string>;
  kind?: 'bolt' | 'fireball' | 'dagger' | 'arrow' | 'void' | 'frost';
  rot?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

export interface GroundRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloorTheme {
  name: string;
  subtitle: string;
  wallTop: string;
  wallFace: string;
  floorA: string;
  floorB: string;
  floorAccent: string;
  torchColor: string;
  fogTint: string;
}

export interface HudSnapshot {
  mode: GameMode;
  classId: ClassId;
  floor: number;
  maxFloors: number;
  floorName: string;
  floorCleared: boolean;
  floorObjectives: FloorObjective[];
  enemiesRemaining: number;
  totalEnemies: number;
  hasMerchant: boolean;
  merchantNearby: boolean;
  stairsNearby: boolean;
  campfireNearby: boolean;
  hasCheckpoint: boolean;
  checkpointFloor: number | null;
  campfirePrompt: {
    campfireId: string;
    floor: number;
    floorName: string;
    hasExistingSave: boolean;
    checkpointAlreadySet: boolean;
  } | null;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  xp: number;
  xpToNext: number;
  level: number;
  gold: number;
  potions: number;
  skillPoints: number;
  statPoints: number;
  allocatedStats: Record<StatAllocKey, number>;
  activeWeaponTreeId: WeaponTreeId;
  activeWeaponMastery: {
    level: number;
    xp: number;
    xpToNext: number;
    points: number;
  };
  weaponMastery: Record<WeaponTreeId, WeaponMasteryState>;
  stats: ComputedStats;
  equipped: Partial<Record<EquipSlot, Item>>;
  inventory: Item[];
  skillRanks: Record<string, number>;
  unlockedAbilities: string[];
  equippedAbilities: (string | null)[]; // 4 customizable drag-and-drop hotbar slots!
  abilityCooldowns: number[];
  abilityMaxCooldowns: number[];
  weaponAbilityMult: number;
  weaponCostMult: number;
  weaponCdMult: number;
  weaponElement: ElementType | null;
  weaponAffinityStatus: 'matched' | 'mismatched' | 'neutral';
  weaponAffinityLabel: string;
  combatStyle: CombatStyle;
  offhandLockedByHeavyShield: boolean;
  dualWielding: boolean;
  shieldBashActive: boolean;
  companion: CompanionHudState;
  godMode?: boolean;
  quests: Quest[];
  shopItems: ShopItem[];
  shopRerollCost: number;
  activeBoss: { name: string; hp: number; maxHp: number; isMiniBoss: boolean; phase: number; activeSkill?: string } | null;
  activeDialogue: ActiveDialogue | null;
  cameraFollow: boolean;
  zoom: number;
  totalKills: number;
  runTimeSec: number;
  lootFoundCount: number;
  toast: { text: string; color: string; id: number; kind?: 'info' | 'warn' } | null;
  subtitle: SubtitleCue | null;
  hoveredWorldItem: { item: Item; screenX: number; screenY: number } | null;
  tutorialHint: string | null;
  gamepadConnected: boolean;
  gamepadLabel?: string;
  gamepadKind?: 'xbox' | 'playstation' | 'xinput' | 'generic';
  activeInputDevice: 'kbm' | 'gamepad';
  floorSummary: {
    floor: number;
    kills: number;
    goldEarned: number;
    lootFound: number;
    skillPointAwarded: number;
    hasShop: boolean;
    wasBoss: boolean;
  } | null;
  loadingState: {
    progress: number; // 0..100
    phase: string;
    floor: number;
    floorName: string;
    tip: string;
  } | null;
  settings: Settings;
  activeResolution: { width: number; height: number };
}

export interface SaveState {
  version: number;
  classId: ClassId;
  floor: number;
  level: number;
  xp: number;
  gold: number;
  potions: number;
  skillPoints: number;
  hpRatio: number;
  manaRatio: number;
  equipped: Partial<Record<EquipSlot, Item>>;
  inventory: Item[];
  skillRanks: Record<string, number>;
  unlockedAbilities?: string[];
  equippedAbilities?: (string | null)[];
  quests: Quest[];
  totalKills: number;
  runTimeSec: number;
  lootFoundCount: number;
  difficulty: DifficultyId;
  companionMode?: CompanionMode;
  companionUnlocked?: boolean;
  savedAtCamp?: boolean;
  checkpointCampfireId?: string;
  runSeed?: number;
  statPoints?: number;
  allocatedStats?: Partial<Record<StatAllocKey, number>>;
  weaponMastery?: Partial<Record<WeaponTreeId, WeaponMasteryState>>;
}
