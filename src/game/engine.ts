import { AudioEngine } from './audio';
import { drawArticulatedHero } from './characterRenderer';
import {
  ALL_WEAPON_TREE_IDS,
  BOSS_FLOOR,
  BOSS_TEMPLATE,
  CLASSES,
  createInitialQuests,
  DEFAULT_ALLOCATED_STATS,
  DEFAULT_SETTINGS,
  DIFFICULTY_MODS,
  ELEMENT_META,
  ENEMY_TEMPLATES,
  FLOOR_THEMES,
  getAbilityDef,
  getRainbowColor,
  getWeaponTreeId,
  GRID_H,
  GRID_W,
  INV_MAX,
  MAX_FLOORS,
  MIMIC_TEMPLATE,
  MINIBOSS_FLOOR,
  MINIBOSS_TEMPLATE,
  parseResolution,
  RARITY_META,
  SHOP_FLOORS,
  SPRITE_HD_SCALE,
  STAT_ALLOC_KEYS,
  STAT_ALLOC_META,
  STORAGE_SAVE_KEY,
  STORAGE_SETTINGS_KEY,
  TILE,
  VIEW_H,
  VIEW_W,
  WEAPON_TREES,
  weaponMasteryXpToNext,
  WORLD_H,
  WORLD_W,
} from './constants';
import { canRefundSkillNode, isSkillNodeAdjacentAllocated } from './poeTrees';
import { emitGamepadSample, GamepadManager, hasGamepadActivity, type InputDevice } from './gamepad';
import {
  DungeonFloor,
  EnemySpawnPoint,
  findPath,
  generateDungeon,
  hasLineOfSight,
  isWorldWalkable,
  materializeCircle,
  materializeTilesInRect,
  revealFog,
  tileAt,
  updateActiveAndExplore,
} from './dungeon';
import {
  drawCampfire16Bit,
  drawCompanion16Bit,
  drawEnemy16Bit,
  drawNpc16Bit,
  drawPuzzlePlate16Bit,
  drawTrap16Bit,
} from './entityRenderer';
import {
  applyItemUpgrade,
  COMPANION_META,
  computePlayerStats,
  createStarterEquipment,
  generateItem,
  generateShopStock,
  getCompanionKindForClass,
  getEffectiveCombatMode,
  getSocketImbueCost,
  getUpgradeCost,
  getWeaponAffinity,
  getWeaponSocketModifiers,
  imbueWeaponSocket as applySocketImbue,
  isDualWielding,
  isHeavyShield,
  isRangedWeapon,
  isShieldBashActive,
  rollRarity,
} from './loot';
import { getAllSpriteKeys, getSprite, initSprites, warmSpriteDataUrlBatch } from './sprites';
import type {
  ActiveDialogue,
  Brazier,
  Campfire,
  Chest,
  ClassId,
  CompanionMode,
  ComputedStats,
  DifficultyId,
  ElementType,
  Enemy,
  EnemyTemplate,
  EquipSlot,
  FloatingText,
  FloorNpc,
  FloorObjective,
  FloorPuzzle,
  FloorTrap,
  GameMode,
  GraphicsQuality,
  GroundRing,
  HudSnapshot,
  Item,
  Lever,
  NpcVoiceId,
  Particle,
  Projectile,
  Quest,
  SaveState,
  Settings,
  ShopItem,
  SkillNode,
  StatAllocKey,
  SubtitleCue,
  WeaponMasteryState,
  WeaponTreeId,
  WorldLoot,
} from './types';
import { AttackVfx, drawAttackVfx, drawDecal, drawProjectile, GroundDecal } from './vfx';

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

let entitySeq = 1;
const eid = (p: string) => `${p}_${entitySeq++}`;

export class TowerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private miniCanvas: HTMLCanvasElement | null = null;
  private miniCtx: CanvasRenderingContext2D | null = null;
  private vignetteCanvas: HTMLCanvasElement;
  private scratchCanvas: HTMLCanvasElement;
  private scratchCtx: CanvasRenderingContext2D;
  private audio = new AudioEngine();
  private rafId: number | null = null;
  private lastTs = 0;
  private emitTimer = 0;
  private onSnapshot: (snap: HudSnapshot) => void;

  // Game mode & settings
  private mode: GameMode = 'menu';
  private settings: Settings;
  private classId: ClassId = 'warrior';
  private canvasW = VIEW_W * 2;
  private canvasH = VIEW_H * 2;
  private viewW = VIEW_W;
  private viewH = VIEW_H;
  private renderScale = 2;

  // Camera state — seamless smooth follow + proportional soft edge pan
  private Z = 1.0; // zoom (0.6x to 2x)
  private CAM = { x: 0, y: 0 };
  private CT = { x: 0, y: 0 };
  private MS = { x: VIEW_W / 2, y: VIEW_H / 2 }; // mouse in screen px
  private M = { x: 0, y: 0 }; // mouse in world space
  private cf = 1; // default follow ON for seamless exploration of large floors
  private cdrag: { x: number; y: number; cx: number; cy: number } | null = null;
  private inCv = 0;

  // Run state
  private floor = 1;
  private dungeon!: DungeonFloor;
  private floorCleared = false;
  private floorObjectives: FloorObjective[] = [];
  private totalEnemiesOnFloor = 0;
  private floorKills = 0;
  private floorGoldEarned = 0;
  private floorLootFound = 0;
  private usedPotionThisFloor = false;
  private totalKills = 0;
  private lootFoundCount = 0;
  private runTimeSec = 0;
  private floorSummary: HudSnapshot['floorSummary'] = null;

  // Player state
  private pl = {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    hp: 120,
    maxHp: 120,
    mana: 60,
    maxMana: 60,
    xp: 0,
    level: 1,
    gold: 0,
    potions: 3,
    skillPoints: 2,
    facing: 1,
    animTime: 0,
    stridePhase: 0,
    speedRatio: 0,
    stepTimer: 0,
    hitFlash: 0,
    healFlash: 0,
    levelUpFlash: 0,
    attackLunge: 0,
    lungeAngle: 0,
    attackTimer: 0,
    attackAnimTimer: 0,
    attackAnimDur: 0.28,
    path: [] as { x: number; y: number }[],
    targetEnemyId: null as string | null,
    targetChestId: null as string | null,
    targetLeverId: null as string | null,
    targetBrazierId: null as string | null,
    targetNpcId: null as string | null,
    targetCampfireId: null as string | null,
    targetLootId: null as string | null,
    trapHitCooldown: 0,
    moveMarker: null as { x: number; y: number; timer: number; color: string } | null,
    warCryTimer: 0,
    smokeVeilTimer: 0,
    dashTimer: 0,
    dashVx: 0,
    dashVy: 0,
    dashHitIds: new Set<string>(),
    dashDmg: 0,
    afterimageTimer: 0,
    lastX: WORLD_W / 2,
    lastY: WORLD_H / 2,
    vx: 0,
    vy: 0,
  };

  private equipped: Partial<Record<EquipSlot, Item>> = {};
  private inventory: Item[] = [];
  private statPoints = 0;
  private allocatedStats: Record<StatAllocKey, number> = { ...DEFAULT_ALLOCATED_STATS };
  private activeWeaponTreeId: WeaponTreeId = 'sword';
  private weaponMastery: Record<WeaponTreeId, WeaponMasteryState> = this.createEmptyWeaponMastery();
  private skillRanks: Record<string, number> = {};
  private unlockedAbilities: string[] = [WEAPON_TREES.sword.starterAbilityId];
  private equippedAbilities: (string | null)[] = [WEAPON_TREES.sword.starterAbilityId, null, null, null];
  private abilityCooldowns = [0, 0, 0, 0];

  private createEmptyWeaponMastery(): Record<WeaponTreeId, WeaponMasteryState> {
    const out = {} as Record<WeaponTreeId, WeaponMasteryState>;
    for (const id of ALL_WEAPON_TREE_IDS) {
      const starter = WEAPON_TREES[id].starterAbilityId;
      out[id] = {
        level: 1,
        xp: 0,
        points: 0,
        ranks: {},
        unlockedAbilities: [starter],
        equippedAbilities: [starter, null, null, null],
      };
    }
    return out;
  }

  private getWeaponMastery(treeId: WeaponTreeId): WeaponMasteryState {
    if (!this.weaponMastery[treeId]) {
      const starter = WEAPON_TREES[treeId].starterAbilityId;
      this.weaponMastery[treeId] = {
        level: 1,
        xp: 0,
        points: 0,
        ranks: {},
        unlockedAbilities: [starter],
        equippedAbilities: [starter, null, null, null],
      };
    }
    return this.weaponMastery[treeId];
  }

  private syncActiveWeaponTree(resetCooldowns = false): void {
    const nextTree = getWeaponTreeId(this.equipped.weapon);
    this.activeWeaponTreeId = nextTree;
    const m = this.getWeaponMastery(nextTree);
    const starter = WEAPON_TREES[nextTree].starterAbilityId;
    if (!m.unlockedAbilities.includes(starter)) m.unlockedAbilities.unshift(starter);
    if (!m.equippedAbilities.some((id) => id !== null)) m.equippedAbilities[0] = starter;
    this.skillRanks = m.ranks;
    this.unlockedAbilities = m.unlockedAbilities;
    this.equippedAbilities = m.equippedAbilities;
    this.pl.skillPoints = m.points;
    if (resetCooldowns) {
      this.abilityCooldowns = this.abilityCooldowns.map((cd) => Math.min(cd, 0.8));
    }
  }
  private activeDialogue: ActiveDialogue | null = null;
  private runSeed = TowerEngine.loadOrCreateRunSeed();
  private checkpoint: { floor: number; x: number; y: number; campfireId: string } | null = null;
  private savedAtCampFloor: number | null = null;
  private savedCheckpointCampfireId: string | null = null;
  private campfirePrompt: HudSnapshot['campfirePrompt'] = null;
  private quests: Quest[] = [];
  private shopItems: ShopItem[] = [];
  private shopRerollCost = 25;

  // Patch 0.04: Companion unlocked after Floor 5 (Wisp for Mage, Squire for Warrior, Pack Husky for Rogue)
  private companionUnlocked = false;
  private companionMode: CompanionMode = 'assist';
  private companionX = WORLD_W / 2 - 22;
  private companionY = WORLD_H / 2 + 8;
  private companionFacing = 1;
  private companionMoving = false;
  private companionAttackTimer = 0;
  private companionAttackFlash = 0;
  private companionManaTimer = 0;
  private godMode = false;

  // World entities
  private enemies: Enemy[] = [];
  private loot: WorldLoot[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private rings: GroundRing[] = [];
  private vfx: AttackVfx[] = [];
  private decals: GroundDecal[] = [];
  private dustMotes: { x: number; y: number; vx: number; vy: number; a: number; s: number }[] = [];
  private shakeTimer = 0;
  private shakeMag = 0;
  private worldTime = 0;
  private enemySpawnByTile = new Map<number, EnemySpawnPoint[]>();
  private unspawnedEnemyCount = 0;

  // Menu backdrop embers
  private menuEmbers: { x: number; y: number; vy: number; vx: number; s: number; a: number }[] = [];

  // UI feedback
  private toast: { text: string; color: string; id: number; kind?: 'info' | 'warn' } | null = null;
  private toastTimer = 0;
  private toastSeq = 1;
  private fullBagWarnCooldown = 0;
  private subtitle: SubtitleCue | null = null;
  private subtitleTimer = 0;
  private subtitleSeq = 1;
  private hurtVignette = 0;
  private bossEnragePulse = 0;
  private hoveredWorldItem: HudSnapshot['hoveredWorldItem'] = null;
  private terrainCanvas: HTMLCanvasElement | null = null;
  private terrainCtx: CanvasRenderingContext2D | null = null;
  private terrainBakedQuality: GraphicsQuality | null = null;
  private terrainFullyPreloaded = false;
  private lastStreamTx = -999;
  private lastStreamTy = -999;
  private miniImgCanvas: HTMLCanvasElement | null = null;
  private miniImgCtx: CanvasRenderingContext2D | null = null;
  private miniImgData: ImageData | null = null;
  private miniMapTimer = 0;
  private loadingState: HudSnapshot['loadingState'] = null;
  private loadingJob: {
    floor: number;
    stage: 'sprites' | 'blueprint' | 'materialize' | 'terrain' | 'enemies' | 'finalize';
    spriteKeys: string[];
    spriteIdx: number;
    matRow: number;
    bakeRow: number;
    spawnKeys: number[];
    spawnIdx: number;
    savedAtCamp: boolean;
    toastText: string;
    toastColor: string;
    saveAfter: boolean;
    tip: string;
  } | null = null;
  private spritesPrewarmed = false;
  private gamepad = new GamepadManager();
  private gamepadConnected = false;
  private activeInputDevice: InputDevice = 'kbm';
  private hitstopTimer = 0;
  private pathRepathTimer = 0;
  private lastFogTx = -999;
  private lastFogTy = -999;
  private castingSkillVfx = false;
  private clubComboCount = 0;
  private gpAimX: number | null = null;
  private gpAimY: number | null = null;
  private gpAimDecay = 0;
  private resizeRafId: number | null = null;
  private autoSaveTimer = 0;

  private maybeRevealFog(radius = 8): void {
    const tx = Math.floor(this.pl.x / TILE);
    const ty = Math.floor(this.pl.y / TILE);
    if (tx === this.lastFogTx && ty === this.lastFogTy) return;
    this.lastFogTx = tx;
    this.lastFogTy = ty;
    revealFog(this.dungeon, this.pl.x, this.pl.y, radius);
  }

  // Bound event listeners for cleanup
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: () => void;
  private boundMouseEnter: () => void;
  private boundMouseLeave: () => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundGpConnect: (e: Event) => void;
  private boundGpDisconnect: () => void;
  private boundAudioUnlock: () => void;
  private boundResize: () => void;
  private boundFsChange: () => void;
  private resizeObserver: ResizeObserver | null = null;

  public onOpenShop?: () => void;
  public onGamepadAction?: (
    action: 'pause' | 'settings' | 'inventory' | 'skills' | 'quests' | 'command' | 'map' | 'close'
  ) => void;

  public rumbleUi(preset: 'interact' | 'connect' = 'interact'): void {
    this.gamepad.rumble(preset);
  }

  public isGamepadConnected(): boolean {
    return this.gamepadConnected;
  }

  public getInputDevice(): InputDevice {
    return this.activeInputDevice;
  }

  public setInputDevice(dev: InputDevice): void {
    if (this.activeInputDevice === dev) return;
    this.activeInputDevice = dev;
    if (dev === 'kbm') {
      this.gpAimX = null;
      this.gpAimY = null;
      this.gpAimDecay = 0;
    }
    this.emit();
  }

  constructor(canvas: HTMLCanvasElement, onSnapshot: (snap: HudSnapshot) => void) {
    initSprites();
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onSnapshot = onSnapshot;

    this.settings = this.loadSettings();
    this.audio.updateSettings(this.settings);
    this.audio.onSubtitle = (text, color) => this.showSubtitle(text, color);
    this.vignetteCanvas = this.createVignette();
    this.applyResolution(false);
    this.MS = { x: this.viewW / 2, y: this.viewH / 2 };
    this.scratchCanvas = document.createElement('canvas');
    this.scratchCanvas.width = 96;
    this.scratchCanvas.height = 96;
    this.scratchCtx = this.scratchCanvas.getContext('2d')!;
    this.scratchCtx.imageSmoothingEnabled = false;

    // Seed animated title backdrop embers & ambient dungeon dust
    for (let i = 0; i < 46; i++) {
      this.menuEmbers.push({
        x: Math.random() * this.viewW,
        y: Math.random() * this.viewH,
        vy: -8 - Math.random() * 18,
        vx: (Math.random() - 0.5) * 10,
        s: Math.random() < 0.65 ? 1 : 2,
        a: 0.25 + Math.random() * 0.65,
      });
    }
    for (let i = 0; i < 30; i++) {
      this.dustMotes.push({
        x: Math.random() * this.viewW,
        y: Math.random() * this.viewH,
        vx: (Math.random() - 0.5) * 7,
        vy: -3 - Math.random() * 5,
        a: 0.14 + Math.random() * 0.25,
        s: Math.random() < 0.7 ? 1 : 1.5,
      });
    }

    // Bind mouse/camera listeners + global capture-phase context menu blocker
    this.boundMouseMove = (e) => this.handleMouseMove(e);
    this.boundMouseDown = (e) => this.handleMouseDown(e);
    this.boundMouseUp = () => {
      this.cdrag = null;
    };
    this.boundMouseEnter = () => {
      this.inCv = 1;
    };
    this.boundMouseLeave = () => {
      this.inCv = 0;
      if (this.hoveredWorldItem) {
        this.hoveredWorldItem = null;
        this.emit();
      }
    };
    this.boundWheel = (e) => this.handleWheel(e);
    // Kill right-click context menu EVERYWHERE on the game window
    this.boundContextMenu = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    this.boundGpConnect = (e: Event) => {
      this.gamepadConnected = true;
      const gpEvt = e as GamepadEvent;
      if (gpEvt.gamepad) this.gamepad.findActive();
      const label = this.gamepad.connectedLabel;
      this.showToast(`${label} connected · Vibration ON`, '#5ec97e');
      this.gamepad.rumble('connect');
      this.emit();
    };
    this.boundGpDisconnect = () => {
      this.gamepadConnected = false;
      this.gpAimX = null;
      this.gpAimY = null;
      this.emit();
    };

    this.boundAudioUnlock = () => {
      this.audio.unlock();
    };
    this.boundResize = () => {
      if (this.settings.resolution === 'auto') {
        this.applyResolution(true);
      }
    };
    this.boundFsChange = () => {
      if (this.settings.resolution === 'auto') {
        this.applyResolution(true);
      }
    };

    window.addEventListener('contextmenu', this.boundContextMenu, { capture: true });
    document.addEventListener('contextmenu', this.boundContextMenu, { capture: true });
    this.canvas.addEventListener('contextmenu', this.boundContextMenu, { capture: true });
    this.canvas.addEventListener('mousemove', this.boundMouseMove);
    this.canvas.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    this.canvas.addEventListener('mouseenter', this.boundMouseEnter);
    this.canvas.addEventListener('mouseleave', this.boundMouseLeave);
    this.canvas.addEventListener('wheel', this.boundWheel, { passive: false });
    window.addEventListener('gamepadconnected', this.boundGpConnect);
    window.addEventListener('gamepaddisconnected', this.boundGpDisconnect);
    window.addEventListener('pointerdown', this.boundAudioUnlock, { capture: true, passive: true });
    window.addEventListener('keydown', this.boundAudioUnlock, { capture: true, passive: true });
    window.addEventListener('touchstart', this.boundAudioUnlock, { capture: true, passive: true });
    window.addEventListener('click', this.boundAudioUnlock, { capture: true, passive: true });
    window.addEventListener('resize', this.boundResize);
    document.addEventListener('fullscreenchange', this.boundFsChange);
    document.addEventListener('webkitfullscreenchange', this.boundFsChange);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.settings.resolution !== 'auto') return;
        if (this.resizeRafId !== null) cancelAnimationFrame(this.resizeRafId);
        this.resizeRafId = requestAnimationFrame(() => {
          this.resizeRafId = null;
          if (this.settings.resolution === 'auto') {
            this.applyResolution(false, true);
          }
        });
      });
      this.resizeObserver.observe(this.canvas);
    }

    try {
      const gps = navigator.getGamepads?.() ?? [];
      this.gamepadConnected = gps.some(Boolean);
    } catch {
      // ignore
    }

    this.audio.setMood('menu');
    this.audio.unlock();
    this.startLoop();
    this.emit();
  }

  public setMiniMapCanvas(cv: HTMLCanvasElement | null): void {
    this.miniCanvas = cv;
    this.miniCtx = cv ? cv.getContext('2d') : null;
    if (this.miniCtx) this.miniCtx.imageSmoothingEnabled = false;
  }

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.resizeRafId !== null) cancelAnimationFrame(this.resizeRafId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('contextmenu', this.boundContextMenu, { capture: true });
    document.removeEventListener('contextmenu', this.boundContextMenu, { capture: true });
    this.canvas.removeEventListener('contextmenu', this.boundContextMenu, { capture: true });
    this.canvas.removeEventListener('mousemove', this.boundMouseMove);
    this.canvas.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    this.canvas.removeEventListener('mouseenter', this.boundMouseEnter);
    this.canvas.removeEventListener('mouseleave', this.boundMouseLeave);
    this.canvas.removeEventListener('wheel', this.boundWheel);
    window.removeEventListener('gamepadconnected', this.boundGpConnect);
    window.removeEventListener('gamepaddisconnected', this.boundGpDisconnect);
    window.removeEventListener('pointerdown', this.boundAudioUnlock, { capture: true });
    window.removeEventListener('keydown', this.boundAudioUnlock, { capture: true });
    window.removeEventListener('touchstart', this.boundAudioUnlock, { capture: true });
    window.removeEventListener('click', this.boundAudioUnlock, { capture: true });
    window.removeEventListener('resize', this.boundResize);
    document.removeEventListener('fullscreenchange', this.boundFsChange);
    document.removeEventListener('webkitfullscreenchange', this.boundFsChange);
    this.loadingJob = null;
    this.terrainCanvas = null;
    this.terrainCtx = null;
    this.miniImgCanvas = null;
    this.miniImgCtx = null;
    this.miniImgData = null;
    this.audio.dispose();
  }

  private resolveTargetResolution(): { width: number; height: number } {
    const parsed = parseResolution(this.settings?.resolution);
    if (parsed) return parsed;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cssW = this.canvas.clientWidth > 32 ? this.canvas.clientWidth : window.innerWidth;
    const cssH = this.canvas.clientHeight > 32 ? this.canvas.clientHeight : window.innerHeight;
    const w = Math.round(Math.max(480, cssW || 1280) * dpr);
    const h = Math.round(Math.max(300, cssH || 720) * dpr);
    return { width: w, height: h };
  }

  private applyResolution(emitNow = true, ignoreSmallDelta = false): void {
    const { width, height } = this.resolveTargetResolution();
    if (
      ignoreSmallDelta &&
      Math.abs(width - this.canvasW) <= 4 &&
      Math.abs(height - this.canvasH) <= 4
    ) {
      return;
    }
    const changed = width !== this.canvasW || height !== this.canvasH;
    this.canvasW = width;
    this.canvasH = height;
    this.viewH = VIEW_H;
    this.viewW = VIEW_H * (width / Math.max(1, height));
    this.renderScale = height / VIEW_H;
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    this.ctx.imageSmoothingEnabled = false;
    if (!this.vignetteCanvas || changed) {
      this.vignetteCanvas = this.createVignette();
    }
    if (changed) {
      for (const e of this.menuEmbers) {
        e.x = Math.random() * this.viewW;
        e.y = Math.random() * this.viewH;
      }
      for (const d of this.dustMotes) {
        d.x = Math.random() * this.viewW;
        d.y = Math.random() * this.viewH;
      }
      if (this.mode !== 'loading' && (this.mode === 'menu' || this.dungeon)) {
        try {
          this.draw();
        } catch {
          // ignore initial pre-dungeon draw
        }
      }
    }
    if (this.dungeon) {
      if (this.cf) {
        this.CT.x = this.pl.x - this.vw() / 2;
        this.CT.y = this.pl.y - this.vh() / 2;
        this.camClamp();
        this.CAM.x = this.CT.x;
        this.CAM.y = this.CT.y;
      } else {
        this.camClamp();
      }
    }
    if (emitNow) this.emit();
  }

  private createVignette(): HTMLCanvasElement {
    const vw2 = Math.ceil(this.viewW) * 2;
    const vh2 = Math.ceil(this.viewH) * 2;
    const cv = document.createElement('canvas');
    cv.width = vw2;
    cv.height = vh2;
    const ctx = cv.getContext('2d')!;
    const cx = vw2 / 2;
    const cy = vh2 / 2;
    const inner = Math.min(this.viewW, this.viewH) * 0.16;
    const outer = Math.hypot(this.viewW, this.viewH) * 0.58;
    const g = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(6,5,10,0.18)');
    g.addColorStop(0.82, 'rgba(6,5,10,0.68)');
    g.addColorStop(1, 'rgba(4,3,7,0.94)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw2, vh2);
    return cv;
  }

  // --- SETTINGS & PERSISTENCE ---
  private loadSettings(): Settings {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const normVol = (v: unknown, fb: number) =>
          typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 1) : fb;
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          masterVol: normVol(parsed.masterVol, DEFAULT_SETTINGS.masterVol),
          musicVol: normVol(parsed.musicVol, DEFAULT_SETTINGS.musicVol),
          sfxVol: normVol(parsed.sfxVol, DEFAULT_SETTINGS.sfxVol),
          bindings: { ...DEFAULT_SETTINGS.bindings, ...(parsed.bindings ?? {}) },
        };
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_SETTINGS, bindings: { ...DEFAULT_SETTINGS.bindings } };
  }

  public saveSettings(next: Settings): void {
    // Enforce mid-run difficulty lock so difficulty cannot be changed once a run is active
    const difficulty = this.mode !== 'menu' ? this.settings.difficulty : next.difficulty;
    this.settings = {
      ...next,
      masterVol: clamp(next.masterVol, 0, 1),
      musicVol: clamp(next.musicVol, 0, 1),
      sfxVol: clamp(next.sfxVol, 0, 1),
      difficulty,
      bindings: { ...next.bindings },
    };
    this.audio.updateSettings(this.settings);
    if (!this.settings.muted) this.audio.unlock();
    this.applyResolution(false);
    if (this.dungeon && this.terrainFullyPreloaded && this.settings.quality !== this.terrainBakedQuality) {
      this.bakeTerrainFull();
    }
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
    this.emit();
  }

  public playMenuMove(): void {
    this.audio.unlock();
    this.audio.sfxMenuMove();
  }

  public playMenuClick(): void {
    this.audio.unlock();
    this.audio.sfxClick();
  }

  public getSettings(): Settings {
    return this.settings;
  }

  public hasSavedRun(): boolean {
    try {
      return !!localStorage.getItem(STORAGE_SAVE_KEY);
    } catch {
      return false;
    }
  }

  public saveRun(savedAtCamp = false): void {
    if (this.mode === 'menu' || this.mode === 'gameOver' || this.mode === 'victory') return;
    if (savedAtCamp) {
      this.savedAtCampFloor = this.floor;
      this.savedCheckpointCampfireId =
        this.checkpoint && this.checkpoint.floor === this.floor ? this.checkpoint.campfireId : null;
    }
    const keepCampFlag =
      savedAtCamp || (this.savedAtCampFloor === this.floor && this.checkpoint?.floor === this.floor);
    const stats = this.getStats();
    const state: SaveState = {
      version: 1,
      classId: this.classId,
      floor: this.floor,
      level: this.pl.level,
      xp: this.pl.xp,
      gold: this.pl.gold,
      potions: this.pl.potions,
      skillPoints: this.pl.skillPoints,
      hpRatio: Math.max(0.25, this.pl.hp / Math.max(1, stats.maxHp)),
      manaRatio: Math.max(0.5, this.pl.mana / Math.max(1, stats.maxMana)),
      equipped: this.equipped,
      inventory: this.inventory,
      skillRanks: this.skillRanks,
      unlockedAbilities: this.unlockedAbilities,
      equippedAbilities: this.equippedAbilities,
      quests: this.quests,
      totalKills: this.totalKills,
      runTimeSec: this.runTimeSec,
      lootFoundCount: this.lootFoundCount,
      difficulty: this.settings.difficulty,
      companionMode: this.companionMode,
      companionUnlocked: this.companionUnlocked,
      savedAtCamp: keepCampFlag || undefined,
      checkpointCampfireId:
        keepCampFlag && this.checkpoint?.floor === this.floor
          ? this.checkpoint.campfireId
          : this.savedCheckpointCampfireId ?? undefined,
      runSeed: this.runSeed,
      statPoints: this.statPoints,
      allocatedStats: { ...this.allocatedStats },
      weaponMastery: this.weaponMastery,
    };
    try {
      localStorage.setItem(STORAGE_SAVE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }

  public clearSave(): void {
    try {
      localStorage.removeItem(STORAGE_SAVE_KEY);
    } catch {
      // ignore
    }
  }

  private static makeRunSeed(): number {
    return ((Math.random() * 0xffffffff) >>> 0) || 0x9e3779b9;
  }

  private static loadOrCreateRunSeed(): number {
    try {
      const raw = localStorage.getItem('tower_active_run_seed');
      if (raw) {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) return n >>> 0;
      }
    } catch {
      // ignore
    }
    const seed = TowerEngine.makeRunSeed();
    try {
      localStorage.setItem('tower_active_run_seed', String(seed));
    } catch {
      // ignore
    }
    return seed;
  }

  private persistRunSeed(seed: number): void {
    this.runSeed = seed >>> 0;
    try {
      localStorage.setItem('tower_active_run_seed', String(this.runSeed));
    } catch {
      // ignore
    }
  }

  private rotateRunSeed(): void {
    this.persistRunSeed(TowerEngine.makeRunSeed());
  }

  private floorSeedFor(floor: number): number {
    let h = this.runSeed ^ Math.imul(floor + 1, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  private completeRunVictory(): void {
    this.mode = 'victory';
    this.checkpoint = null;
    this.savedAtCampFloor = null;
    this.savedCheckpointCampfireId = null;
    this.campfirePrompt = null;
    this.clearSave();
    this.rotateRunSeed();
    this.audio.setMood('sanctuary');
  }

  // --- CAMERA SYSTEM (Patch 0.01: seamless follow + smooth quadratic edge pan + look-ahead) ---
  private vw = () => this.viewW / this.Z;
  private vh = () => this.viewH / this.Z;

  private camClamp(): void {
    const maxX = Math.max(0, WORLD_W - this.vw());
    const maxY = Math.max(0, WORLD_H - this.vh());
    this.CT.x = clamp(this.CT.x, 0, maxX);
    this.CT.y = clamp(this.CT.y, 0, maxY);
  }

  public camCenter(follow: boolean | number, snap: boolean | number = false): void {
    if (follow) this.cf = 1;
    this.CT.x = this.pl.x - this.vw() / 2;
    this.CT.y = this.pl.y - this.vh() / 2;
    this.camClamp();
    if (snap) {
      this.CAM.x = this.CT.x;
      this.CAM.y = this.CT.y;
    }
    this.emit();
  }

  public toggleFollowCamera(): void {
    this.cf = this.cf ? 0 : 1;
    if (this.cf) this.camCenter(1, false);
    this.emit();
  }

  public adjustZoom(delta: number, emitNow = true): void {
    const cx = this.CT.x + this.vw() / 2;
    const cy = this.CT.y + this.vh() / 2;
    this.Z = clamp(this.Z + delta, 0.6, 2);
    this.CT.x = cx - this.vw() / 2;
    this.CT.y = cy - this.vh() / 2;
    this.camClamp();
    if (emitNow) this.emit();
  }

  private camUpdate(dt: number): void {
    const B = this.settings.bindings;
    const pan = !!this.cdrag;

    if (pan) {
      this.cf = 0; // manual middle-drag releases lock
    } else if (this.cf) {
      // Seamless follow mode with gentle cursor look-ahead so you naturally peek down corridors!
      const lookX = this.inCv ? ((this.MS.x - this.viewW / 2) / (this.viewW / 2)) * (52 / this.Z) : 0;
      const lookY = this.inCv ? ((this.MS.y - this.viewH / 2) / (this.viewH / 2)) * (36 / this.Z) : 0;
      this.CT.x = this.pl.x - this.vw() / 2 + lookX;
      this.CT.y = this.pl.y - this.vh() / 2 + lookY;
    } else {
      // Free camera mode: wide proportional soft edge-pan zone (starts ~17% from edges, quadratic curve!)
      if (B.ep && this.inCv && this.mode === 'play') {
        const marginX = this.viewW * 0.17;
        const marginY = this.viewH * 0.17;
        let fx = 0;
        let fy = 0;
        if (this.MS.x < marginX) fx = -Math.pow((marginX - this.MS.x) / marginX, 1.6);
        else if (this.MS.x > this.viewW - marginX) fx = Math.pow((this.MS.x - (this.viewW - marginX)) / marginX, 1.6);
        if (this.MS.y < marginY) fy = -Math.pow((marginY - this.MS.y) / marginY, 1.6);
        else if (this.MS.y > this.viewH - marginY) fy = Math.pow((this.MS.y - (this.viewH - marginY)) / marginY, 1.6);

        if (fx !== 0 || fy !== 0) {
          const speed = (B.ps / this.Z) * dt;
          this.CT.x += fx * speed;
          this.CT.y += fy * speed;
        }
      }
      // Keep moving player softly inside frame
      if (this.pl.path.length || this.pl.targetEnemyId) {
        const m = 60 / this.Z;
        if (this.pl.x < this.CT.x + m) this.CT.x = this.pl.x - m;
        if (this.pl.x > this.CT.x + this.vw() - m) this.CT.x = this.pl.x - this.vw() + m;
        if (this.pl.y < this.CT.y + m) this.CT.y = this.pl.y - m;
        if (this.pl.y > this.CT.y + this.vh() - m) this.CT.y = this.pl.y - this.vh() + m;
      }
    }

    this.camClamp();
    // Frame-rate independent buttery exponential damping
    const k = 1 - Math.exp(-Math.max(2.5, B.sm * 0.72) * dt);
    this.CAM.x += (this.CT.x - this.CAM.x) * k;
    this.CAM.y += (this.CT.y - this.CAM.y) * k;
  }

  // --- RUN LIFECYCLE ---
  public startNewRun(classId: ClassId, difficulty: DifficultyId): void {
    this.audio.unlock();
    this.audio.sfxClick();
    this.classId = classId;
    this.settings = { ...this.settings, difficulty };
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
    this.audio.updateSettings(this.settings);
    this.floor = 1;
    this.totalKills = 0;
    this.lootFoundCount = 0;
    this.runTimeSec = 0;
    this.equipped = createStarterEquipment(classId);
    this.inventory = [];
    this.statPoints = 0;
    this.allocatedStats = { ...DEFAULT_ALLOCATED_STATS };
    this.weaponMastery = this.createEmptyWeaponMastery();
    const startTreeId = getWeaponTreeId(this.equipped.weapon);
    this.weaponMastery[startTreeId].points = 1; // Starting Mastery Point to explore your weapon web
    this.syncActiveWeaponTree();
    this.abilityCooldowns = [0, 0, 0, 0];
    this.activeDialogue = null;
    this.checkpoint = null;
    this.savedAtCampFloor = null;
    this.savedCheckpointCampfireId = null;
    this.campfirePrompt = null;
    this.pl.level = 1;
    this.pl.xp = 0;
    this.pl.gold = 15;
    this.pl.potions = 1;
    this.pl.skillPoints = 1;
    this.pl.warCryTimer = 0;
    this.pl.smokeVeilTimer = 0;
    this.pl.stridePhase = 0;
    this.pl.speedRatio = 0;
    this.pl.attackAnimTimer = 0;
    this.quests = createInitialQuests();
    this.shopItems = [];
    this.floorSummary = null;
    this.companionUnlocked = false;
    this.companionMode = classId === 'rogue' ? 'fetch' : 'assist';

    const stats = this.getStats();
    this.pl.hp = stats.maxHp;
    this.pl.mana = stats.maxMana;

    this.beginFloorLoad(1, {
      savedAtCamp: false,
      saveAfter: true,
      toastText: `Floor 1 · ${FLOOR_THEMES[0].name}`,
      toastColor: '#d99a3e',
    });
  }

  public continueRun(): void {
    this.audio.unlock();
    try {
      const raw = localStorage.getItem(STORAGE_SAVE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw) as SaveState;
      this.classId = s.classId;
      this.floor = Math.max(1, Math.min(MAX_FLOORS, s.floor));
      this.pl.level = s.level;
      this.pl.xp = s.xp;
      this.pl.gold = s.gold;
      this.pl.potions = s.potions;
      this.pl.skillPoints = s.skillPoints;
      this.equipped = s.equipped ?? createStarterEquipment(this.classId);
      this.inventory = s.inventory ?? [];
      this.statPoints = s.statPoints ?? Math.max(0, (s.level - 1) * 3);
      this.allocatedStats = { ...DEFAULT_ALLOCATED_STATS, ...(s.allocatedStats ?? {}) };
      this.weaponMastery = this.createEmptyWeaponMastery();
      if (s.weaponMastery) {
        for (const id of ALL_WEAPON_TREE_IDS) {
          const savedM = s.weaponMastery[id];
          if (savedM) {
            const starter = WEAPON_TREES[id].starterAbilityId;
            const unlocked = new Set<string>(savedM.unlockedAbilities?.length ? savedM.unlockedAbilities : [starter]);
            unlocked.add(starter);
            for (const node of WEAPON_TREES[id].tree.nodes) {
              if (node.unlockAbilityId && (savedM.ranks?.[node.id] ?? 0) > 0) {
                unlocked.add(node.unlockAbilityId);
              }
            }
            const slots =
              savedM.equippedAbilities && savedM.equippedAbilities.length === 4
                ? savedM.equippedAbilities.map((abId) => (abId && unlocked.has(abId) ? abId : null))
                : [starter, null, null, null];
            if (!slots.some((abId) => abId !== null)) slots[0] = starter;
            this.weaponMastery[id] = {
              level: Math.max(1, savedM.level ?? 1),
              xp: Math.max(0, savedM.xp ?? 0),
              points: Math.max(0, savedM.points ?? 0),
              ranks: { ...(savedM.ranks ?? {}) },
              unlockedAbilities: [...unlocked],
              equippedAbilities: slots,
            };
          }
        }
      } else {
        // Migrate pre-0.06 save: grant any legacy unspent skillPoints as Mastery Points on equipped weapon
        const startTreeId = getWeaponTreeId(this.equipped.weapon);
        this.weaponMastery[startTreeId].points = Math.max(1, s.skillPoints ?? 1);
      }
      this.syncActiveWeaponTree();
      this.abilityCooldowns = [0, 0, 0, 0];
      this.activeDialogue = null;
      this.campfirePrompt = null;
      if (typeof s.runSeed === 'number' && Number.isFinite(s.runSeed) && s.runSeed > 0) {
        this.persistRunSeed(s.runSeed);
      }
      this.savedAtCampFloor = s.savedAtCamp ? this.floor : null;
      this.savedCheckpointCampfireId = s.checkpointCampfireId ?? null;
      this.checkpoint = null;
      this.quests = s.quests?.length ? s.quests : createInitialQuests();
      this.totalKills = s.totalKills ?? 0;
      this.runTimeSec = s.runTimeSec ?? 0;
      this.lootFoundCount = s.lootFoundCount ?? 0;
      this.settings.difficulty = s.difficulty ?? this.settings.difficulty;
      this.companionUnlocked = Boolean(s.companionUnlocked || this.floor >= 6);
      this.companionMode = s.companionMode ?? (this.classId === 'rogue' ? 'fetch' : 'assist');
      const stats = this.getStats();
      this.pl.hp = Math.round(stats.maxHp * (s.hpRatio ?? 1));
      this.pl.mana = Math.round(stats.maxMana * (s.manaRatio ?? 1));
      this.beginFloorLoad(this.floor, {
        savedAtCamp: Boolean(s.savedAtCamp),
        saveAfter: false,
        toastText: s.savedAtCamp ? 'Resumed at Sanctuary Campfire!' : `Floor ${this.floor} · ${FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, this.floor - 1)].name}`,
        toastColor: s.savedAtCamp ? '#ffbd59' : '#d99a3e',
      });
    } catch {
      this.startNewRun(this.classId, this.settings.difficulty);
    }
  }

  private createEnemyFromTemplate(
    tpl: EnemyTemplate,
    x: number,
    y: number,
    isBossRoom = false,
    isHorde = false
  ): Enemy {
    const diff = DIFFICULTY_MODS[this.settings.difficulty];
    // Post-Floor-5 difficulty spike: Upper Spire demands tactical positioning, no snowballing!
    const post5 = Math.max(0, this.floor - 5);
    const floorScale = 1 + (this.floor - 1) * 0.24 + (post5 > 0 ? 0.55 + post5 * 0.38 : 0);
    const mult = isBossRoom
      ? 1 + (tpl.isBoss ? 0.18 : 0)
      : tpl.isMimic
      ? 1 + (this.floor - 1) * 0.22 + (post5 > 0 ? 0.35 + post5 * 0.25 : 0)
      : floorScale;
    const hordeHpMult = isHorde ? 0.78 : 1;
    const dmgScale = isBossRoom
      ? 1
      : 1 + (this.floor - 1) * 0.14 + (post5 > 0 ? 0.35 + post5 * 0.22 : 0);
    const maxHp = Math.max(10, Math.round(tpl.hp * mult * diff.enemyHp * hordeHpMult));
    return {
      id: eid('en'),
      templateId: tpl.id,
      name: tpl.name,
      spriteKey: tpl.spriteKey,
      x,
      y,
      hp: maxHp,
      maxHp,
      damage: Math.round(tpl.damage * dmgScale * diff.enemyDmg * (isHorde ? 0.88 : 1)),
      armor: tpl.armor + Math.floor((this.floor - 1) / 3) + (isBossRoom ? 0 : post5 * 2),
      speed: tpl.speed + (isBossRoom ? 0 : post5 * 3) + (isHorde ? 4 : 0),
      range: tpl.range,
      attackCd: tpl.attackCd * (post5 > 0 && !isBossRoom ? Math.max(0.76, 1 - post5 * 0.04) : 1),
      attackTimer: 0.4 + Math.random() * 0.5,
      xp: tpl.isMimic ? 0 : Math.round(tpl.xp * (1 + (this.floor - 1) * 0.12) * diff.xpBonus * (isHorde ? 0.72 : 1)),
      gold: tpl.isMimic ? 0 : Math.round(tpl.gold * (1 + (this.floor - 1) * 0.14) * (isHorde ? 0.65 : 1)),
      isRanged: !!tpl.isRanged,
      projColor: tpl.projColor ?? '#d47cff',
      size: tpl.size,
      isMiniBoss: !!tpl.isMiniBoss,
      isBoss: !!tpl.isBoss,
      isMimic: !!tpl.isMimic,
      isHorde,
      hitFlash: 0,
      facing: -1,
      animTime: Math.random() * 10,
      burnTimer: 0,
      poisonTimer: 0,
      slowTimer: 0,
      stunTimer: 0,
      aggro: false,
      hasVision: false,
      lastSeenX: null,
      lastSeenY: null,
      lostSightTimer: 0,
      alertTimer: 0,
      path: [],
      repathTimer: 0,
      flankAngle: Math.random() * Math.PI * 2,
      homeX: x,
      homeY: y,
      specialTimer: tpl.isBoss ? 1.5 : tpl.isMiniBoss ? 1.85 : 3.2,
      summonDone: 0,
      phase: 1,
      bossSkillIndex: 0,
    };
  }

  private startFloor(floor: number): void {
    this.floor = floor;
    this.dungeon = generateDungeon(floor, this.floorSeedFor(floor));
    this.floorCleared = false;
    this.floorKills = 0;
    this.floorGoldEarned = 0;
    this.floorLootFound = 0;
    this.usedPotionThisFloor = false;
    this.projectiles = [];
    this.particles = [];
    this.texts = [];
    this.rings = [];
    this.vfx = [];
    this.decals = [];
    this.loot = [];
    this.enemies = [];

    this.pl.x = this.dungeon.spawnX;
    this.pl.y = this.dungeon.spawnY;
    this.pl.lastX = this.pl.x;
    this.pl.lastY = this.pl.y;
    this.pl.vx = 0;
    this.pl.vy = 0;
    this.pl.path = [];
    this.pathRepathTimer = 0;
    this.lastFogTx = -999;
    this.lastFogTy = -999;
    this.pl.targetEnemyId = null;
    this.pl.targetChestId = null;
    this.pl.targetLeverId = null;
    this.pl.targetBrazierId = null;
    this.pl.targetNpcId = null;
    this.pl.targetCampfireId = null;
    this.pl.targetLootId = null;
    this.pl.trapHitCooldown = 0;
    this.pl.moveMarker = null;
    this.pl.dashTimer = 0;
    this.activeDialogue = null;
    this.campfirePrompt = null;
    if (this.checkpoint && this.checkpoint.floor !== floor) {
      this.checkpoint = null;
    }
    this.hoveredWorldItem = null;
    this.terrainFullyPreloaded = false;
    this.terrainBakedQuality = null;
    this.lastStreamTx = -999;
    this.lastStreamTy = -999;
    this.miniMapTimer = 0;
    this.bossEnragePulse = 0;

    // Companion placement & Floor 6 unlock celebration!
    this.companionX = this.pl.x - 20;
    this.companionY = this.pl.y + 8;
    this.companionAttackTimer = 0;
    this.companionAttackFlash = 0;
    if (floor >= 6 && !this.companionUnlocked) {
      this.companionUnlocked = true;
      const kind = getCompanionKindForClass(this.classId);
      const meta = COMPANION_META[kind];
      this.showToast(`Companion joined: ${meta.name}! (Press C for mode)`, meta.accent);
    }

    // Seamless follow ON & snapped immediately onto hero
    this.cf = 1;
    this.camCenter(1, true);

    // Index enemy spawn blueprints by tile without materializing entities upfront
    this.enemySpawnByTile.clear();
    const pool = ENEMY_TEMPLATES.filter((e) => floor >= e.minFloor && floor <= e.maxFloor);
    for (const sp of this.dungeon.enemySpawns) {
      let tpl = sp.templateId
        ? this.getTemplateById(sp.templateId)
        : pool[Math.floor(Math.random() * pool.length)] ?? ENEMY_TEMPLATES[0];
      if (sp.templateId && (floor < tpl.minFloor || floor > tpl.maxFloor)) {
        tpl = pool[Math.floor(Math.random() * pool.length)] ?? ENEMY_TEMPLATES[0];
      }
      if (sp.isBossRoom) {
        tpl = floor === BOSS_FLOOR ? BOSS_TEMPLATE : MINIBOSS_TEMPLATE;
      }
      sp.templateId = tpl.id;
      sp.spawned = false;
      const tx = Math.floor(sp.x / TILE);
      const ty = Math.floor(sp.y / TILE);
      const key = ty * GRID_W + tx;
      let list = this.enemySpawnByTile.get(key);
      if (!list) {
        list = [];
        this.enemySpawnByTile.set(key, list);
      }
      list.push(sp);
    }
    this.unspawnedEnemyCount = this.dungeon.enemySpawns.length;
    this.totalEnemiesOnFloor = this.dungeon.enemySpawns.length;

    // Build 2-3 floor objectives using blueprint counts so objectives work before distant rooms generate
    this.floorObjectives = this.buildFloorObjectives(floor);

    // Shop stock on shop floors (3, 6, 9)
    if (SHOP_FLOORS.includes(floor)) {
      this.shopItems = generateShopStock(floor, this.settings.difficulty, this.classId);
      this.shopRerollCost = 20 + floor * 6;
    } else {
      this.shopItems = [];
    }

    // Lazily materialize ONLY the initial view + 10-block ahead buffer + player radius
    this.streamAroundViewAndPlayer(this.getStats());
    this.updateQuestProgress('reach_floor', floor, true);

    this.audio.setFloorMood(floor, SHOP_FLOORS.includes(floor));
    if (floor === BOSS_FLOOR || floor === MINIBOSS_FLOOR) {
      this.audio.sfxBossWarn();
      this.showToast(
        floor === BOSS_FLOOR ? 'Floor 10 · Heilbrynn the Damned (3 Phases)' : 'Floor 5 · The Iron Warden Awaits',
        '#f28b5a'
      );
    } else if (floor === 6) {
      this.audio.sfxBossWarn();
      this.showToast('Upper Spire (F6+): Difficulty spikes! Ranged foes lead their shots!', '#ff6b6b');
    } else if (SHOP_FLOORS.includes(floor)) {
      this.showToast(`Floor ${floor} · Merchant Sanctuary`, '#f2b84b');
    } else {
      this.showToast(`Complete ${this.floorObjectives.length} objectives to unlock the stairs!`, '#72d4ff');
    }
  }

  private isTileExplored(wx: number, wy: number): boolean {
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (tx < 0 || ty < 0 || tx >= GRID_W || ty >= GRID_H) return false;
    return this.dungeon.explored[ty * GRID_W + tx] === 1 && this.dungeon.generated[ty * GRID_W + tx] === 1;
  }

  private isTileActive(wx: number, wy: number): boolean {
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (tx < 0 || ty < 0 || tx >= GRID_W || ty >= GRID_H) return false;
    return this.dungeon.active[ty * GRID_W + tx] === 1;
  }

  private spawnPendingEnemiesAtTile(tx: number, ty: number): void {
    const key = ty * GRID_W + tx;
    const list = this.enemySpawnByTile.get(key);
    if (!list) return;
    this.enemySpawnByTile.delete(key);
    for (const sp of list) {
      if (sp.spawned) continue;
      sp.spawned = true;
      this.unspawnedEnemyCount = Math.max(0, this.unspawnedEnemyCount - 1);
      const tpl = sp.isBossRoom
        ? this.floor === BOSS_FLOOR
          ? BOSS_TEMPLATE
          : MINIBOSS_TEMPLATE
        : this.getTemplateById(sp.templateId ?? 'skeleton');
      this.enemies.push(this.createEnemyFromTemplate(tpl, sp.x, sp.y, sp.isBossRoom, !!sp.isHorde));
    }
  }

  /**
   * Streams procedural terrain and entities strictly around the player's position —
   * panning the free camera over unexplored fog NEVER generates or explores new areas.
   * Always generates at least 10 blocks beyond the player's normal sight viewport and scales
   * the directional lookahead dynamically with the character's movement speed and velocity.
   * Explored tiles outside the live player radius freeze until the player returns.
   */
  private streamAroundViewAndPlayer(stats: ComputedStats): void {
    if (!this.dungeon) return;
    const plTx = Math.floor(this.pl.x / TILE);
    const plTy = Math.floor(this.pl.y / TILE);

    // If the entire floor is preloaded and the player hasn't crossed a tile, skip redundant grid scans
    if (this.terrainFullyPreloaded && plTx === this.lastStreamTx && plTy === this.lastStreamTy) {
      return;
    }
    this.lastStreamTx = plTx;
    this.lastStreamTy = plTy;

    if (!this.terrainFullyPreloaded) {
      const halfViewW = Math.ceil(this.vw() / 2 / TILE);
      const halfViewH = Math.ceil(this.vh() / 2 / TILE);
      const speedBonus = Math.max(0, Math.ceil((stats.moveSpeed - 90) / 28));
      const padX = halfViewW + 10 + speedBonus;
      const padY = halfViewH + 10 + speedBonus;
      const vx = this.pl.vx;
      const vy = this.pl.vy;
      const leadRight = vx > 4 ? Math.ceil((vx * 0.35) / TILE) : 0;
      const leadLeft = vx < -4 ? Math.ceil((-vx * 0.35) / TILE) : 0;
      const leadDown = vy > 4 ? Math.ceil((vy * 0.35) / TILE) : 0;
      const leadUp = vy < -4 ? Math.ceil((-vy * 0.35) / TILE) : 0;

      materializeTilesInRect(
        this.dungeon,
        plTx - padX - leadLeft,
        plTy - padY - leadUp,
        plTx + padX + leadRight,
        plTy + padY + leadDown,
        (tx, ty) => this.spawnPendingEnemiesAtTile(tx, ty)
      );
    }

    // Only tiles near the player stay active & become explored; camera panning never explores
    updateActiveAndExplore(this.dungeon, this.pl.x, this.pl.y, 11, 9);
  }

  private beginFloorLoad(
    floor: number,
    opts: { savedAtCamp: boolean; saveAfter: boolean; toastText: string; toastColor: string }
  ): void {
    const tips = [
      'Rest and save your progress at flickering Campfire sanctuaries on every floor.',
      'Heavy Shields can be equipped in your main hand to bash enemies, or off-hand with a weapon.',
      'Step on Rune Plates in order (I → II → III) to unseal locked vault chests.',
      'Hidden floor traps blend into stone tiles — watch carefully as you explore.',
      'Fight with any weapon to earn its Mastery XP and unlock its unique skill web.',
      'Every character level grants +3 Stat Points — tap the HUD badge to spend them anytime.',
    ];
    const targetFloor = Math.max(1, Math.min(MAX_FLOORS, floor));
    const floorName = FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, targetFloor - 1)].name;
    this.hoveredWorldItem = null;
    this.activeDialogue = null;
    this.mode = 'loading';
    this.loadingJob = {
      floor: targetFloor,
      stage: this.spritesPrewarmed ? 'blueprint' : 'sprites',
      spriteKeys: this.spritesPrewarmed ? [] : getAllSpriteKeys(),
      spriteIdx: 0,
      matRow: 0,
      bakeRow: 0,
      spawnKeys: [],
      spawnIdx: 0,
      savedAtCamp: opts.savedAtCamp,
      saveAfter: opts.saveAfter,
      toastText: opts.toastText,
      toastColor: opts.toastColor,
      tip: tips[(targetFloor - 1) % tips.length],
    };
    this.loadingState = {
      progress: 4,
      phase: this.spritesPrewarmed ? 'Preparing floor blueprint' : 'Preloading 16-bit sprite assets',
      floor: targetFloor,
      floorName,
      tip: this.loadingJob.tip,
    };
    this.emit();
  }

  private ensureTerrainCanvas(): void {
    if (!this.terrainCanvas || this.terrainCanvas.width !== WORLD_W || this.terrainCanvas.height !== WORLD_H) {
      const cv = document.createElement('canvas');
      cv.width = WORLD_W;
      cv.height = WORLD_H;
      this.terrainCanvas = cv;
      this.terrainCtx = cv.getContext('2d');
    }
    if (this.terrainCtx) this.terrainCtx.imageSmoothingEnabled = false;
  }

  private bakeTerrainRows(yStart: number, yEnd: number): void {
    if (!this.dungeon) return;
    this.ensureTerrainCanvas();
    const x = this.terrainCtx;
    if (!x) return;
    const theme = FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, this.floor - 1)];
    const q = this.settings.quality;
    const isLowish = q === 'potato' || q === 'low';
    const minY = Math.max(0, yStart);
    const maxY = Math.min(GRID_H, yEnd);

    for (let ty = minY; ty < maxY; ty++) {
      const row = ty * GRID_W;
      const py = ty * TILE;
      for (let tx = 0; tx < GRID_W; tx++) {
        const idx = row + tx;
        const px = tx * TILE;
        const val = this.dungeon.grid[idx];
        const hash = this.dungeon.tileDecor[idx];

        if (val === 0) {
          const southFloor = tileAt(this.dungeon, tx, ty + 1) > 0;
          const northFloor = tileAt(this.dungeon, tx, ty - 1) > 0;
          const westFloor = tileAt(this.dungeon, tx - 1, ty) > 0;
          const eastFloor = tileAt(this.dungeon, tx + 1, ty) > 0;
          x.fillStyle = theme.wallTop;
          x.fillRect(px, py, TILE, TILE);

          if (!isLowish && !southFloor && hash > 190) {
            x.fillStyle = 'rgba(0,0,0,0.24)';
            x.fillRect(px + (hash % 7) + 1, py + 3, 6, 1);
            x.fillRect(px + 2, py + 11, 5, 1);
          }
          if (northFloor) {
            x.fillStyle = 'rgba(255,255,255,0.08)';
            x.fillRect(px, py, TILE, 2);
            x.fillStyle = 'rgba(0,0,0,0.3)';
            x.fillRect(px, py + 2, TILE, 1);
          }
          if (westFloor) {
            x.fillStyle = 'rgba(255,255,255,0.07)';
            x.fillRect(px, py, 2, TILE);
          }
          if (eastFloor) {
            x.fillStyle = 'rgba(0,0,0,0.35)';
            x.fillRect(px + TILE - 2, py, 2, TILE);
          }
          if (southFloor) {
            x.fillStyle = 'rgba(255,255,255,0.12)';
            x.fillRect(px, py + 3, TILE, 1);
            x.fillStyle = 'rgba(0,0,0,0.45)';
            x.fillRect(px, py + 4, TILE, 1);
            x.fillStyle = theme.wallFace;
            x.fillRect(px, py + 5, TILE, 11);
            x.fillStyle = 'rgba(255,255,255,0.06)';
            x.fillRect(px, py + 5, TILE, 3);
            x.fillStyle = 'rgba(0,0,0,0.22)';
            x.fillRect(px, py + 13, TILE, 3);
            x.fillStyle = 'rgba(0,0,0,0.48)';
            x.fillRect(px, py + 8, TILE, 1);
            x.fillRect(px, py + 12, TILE, 1);
            const off = (tx + ty) % 2 === 0 ? 0 : 4;
            x.fillRect(px + ((5 + off) % 14), py + 5, 1, 3);
            x.fillRect(px + ((12 + off) % 14), py + 9, 1, 3);
            x.fillRect(px + ((3 + off) % 14), py + 13, 1, 2);
            if (!isLowish && hash > 120) {
              x.fillStyle = 'rgba(255,255,255,0.09)';
              x.fillRect(px + ((6 + off) % 12), py + 6, 3, 1);
              x.fillRect(px + ((1 + off) % 11), py + 10, 4, 1);
            }
            x.fillStyle = '#09070e';
            x.fillRect(px, py + 15, TILE, 1);
            if (!isLowish) {
              if (hash > 238 && this.floor >= 5) {
                x.fillStyle = this.floor === 10 ? '#5c2670' : '#6e232c';
                x.fillRect(px + 5, py + 5, 6, 8);
                x.fillStyle = this.floor === 10 ? '#8c3da8' : '#9c3441';
                x.fillRect(px + 6, py + 5, 4, 6);
                x.fillStyle = '#d9b15f';
                x.fillRect(px + 5, py + 5, 6, 1);
                x.fillRect(px + 7, py + 8, 2, 2);
                x.fillStyle = '#33121a';
                x.fillRect(px + 5, py + 13, 2, 1);
                x.fillRect(px + 9, py + 13, 2, 1);
              } else if (hash > 224) {
                x.fillStyle = '#474354';
                for (let cy = 5; cy <= 12; cy += 2) {
                  x.fillRect(px + 10, py + cy, 1, 1);
                  x.fillRect(px + 11, py + cy + 1, 1, 1);
                }
              } else if (hash < 28 && (this.floor === 2 || this.floor === 4)) {
                x.fillStyle = '#315e3b';
                x.fillRect(px + 2, py + 5, 3, 4);
                x.fillRect(px + 4, py + 5, 2, 6);
                x.fillStyle = '#4e8a58';
                x.fillRect(px + 3, py + 5, 1, 3);
              }
            }
          }
        } else {
          const checker = (tx + ty) % 2 === 0;
          x.fillStyle = val === 2 ? theme.floorAccent : checker ? theme.floorA : theme.floorB;
          x.fillRect(px, py, TILE, TILE);
          x.fillStyle = 'rgba(255,255,255,0.035)';
          x.fillRect(px + 1, py + 1, TILE - 2, 1);
          x.fillRect(px + 1, py + 1, 1, TILE - 2);
          x.fillStyle = 'rgba(0,0,0,0.28)';
          x.fillRect(px, py + 15, TILE, 1);
          x.fillRect(px + 15, py, 1, TILE);
          if (!isLowish && val !== 2) {
            x.fillStyle = 'rgba(0,0,0,0.16)';
            if (hash % 3 === 0) x.fillRect(px, py + 8, TILE, 1);
            else if (hash % 3 === 1) x.fillRect(px + 8, py, 1, TILE);
          }
          if (!isLowish) {
            if (tileAt(this.dungeon, tx, ty - 1) === 0) {
              x.fillStyle = 'rgba(0,0,0,0.48)';
              x.fillRect(px, py, TILE, 5);
              x.fillStyle = 'rgba(0,0,0,0.18)';
              x.fillRect(px, py + 5, TILE, 3);
            }
            if (tileAt(this.dungeon, tx - 1, ty) === 0) {
              x.fillStyle = 'rgba(0,0,0,0.28)';
              x.fillRect(px, py, 3, TILE);
            }
            if (tileAt(this.dungeon, tx + 1, ty) === 0) {
              x.fillStyle = 'rgba(0,0,0,0.18)';
              x.fillRect(px + TILE - 2, py, 2, TILE);
            }
          }
          if (val === 2) {
            x.fillStyle = this.floor === 10 ? 'rgba(223,105,255,0.22)' : 'rgba(217,154,62,0.2)';
            x.fillRect(px + 1, py + 1, TILE - 2, 1);
            x.fillRect(px + 1, py + 14, TILE - 2, 1);
            if (!isLowish) {
              x.fillStyle = this.floor === 10 ? 'rgba(223,105,255,0.09)' : 'rgba(217,154,62,0.09)';
              x.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
              if (checker) {
                x.fillStyle = this.floor === 10 ? 'rgba(255,210,255,0.09)' : 'rgba(255,230,170,0.08)';
                x.fillRect(px + 7, py + 7, 2, 2);
              }
            }
          } else if (q !== 'potato' && hash < 24) {
            x.fillStyle = 'rgba(0,0,0,0.38)';
            x.fillRect(px + 3, py + 5, 4, 1);
            x.fillRect(px + 6, py + 6, 3, 1);
            x.fillRect(px + 8, py + 7, 1, 2);
          } else if (!isLowish && hash > 236 && (this.floor === 2 || this.floor === 4)) {
            if (this.floor === 2) {
              x.fillStyle = 'rgba(42,92,118,0.45)';
              x.fillRect(px + 3, py + 5, 8, 5);
              x.fillStyle = 'rgba(130,205,235,0.28)';
              x.fillRect(px + 5, py + 6, 3, 1);
            } else {
              x.fillStyle = 'rgba(65,126,76,0.45)';
              x.fillRect(px + 2, py + 10, 4, 2);
              x.fillRect(px + 4, py + 9, 2, 1);
            }
          } else if (!isLowish && hash > 214) {
            x.fillStyle = 'rgba(255,255,255,0.055)';
            x.fillRect(px + ((tx * 3) % 10) + 3, py + ((ty * 5) % 10) + 3, 2, 1);
          }
        }
      }
    }
  }

  private bakeTerrainFull(): void {
    this.bakeTerrainRows(0, GRID_H);
    this.terrainBakedQuality = this.settings.quality;
  }

  private stepLoadingJob(): void {
    const job = this.loadingJob;
    if (!job) return;
    const floorName = FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, job.floor - 1)].name;

    if (job.stage === 'sprites') {
      job.spriteIdx = warmSpriteDataUrlBatch(job.spriteKeys, job.spriteIdx, 14);
      const frac = job.spriteKeys.length > 0 ? job.spriteIdx / job.spriteKeys.length : 1;
      this.loadingState = {
        progress: 4 + frac * 18,
        phase: 'Preloading 16-bit sprites & icons',
        floor: job.floor,
        floorName,
        tip: job.tip,
      };
      if (job.spriteIdx >= job.spriteKeys.length) {
        this.spritesPrewarmed = true;
        job.stage = 'blueprint';
      }
      this.emit();
      return;
    }

    if (job.stage === 'blueprint') {
      this.startFloor(job.floor);
      job.matRow = 0;
      job.stage = 'materialize';
      this.loadingState = {
        progress: 26,
        phase: 'Carving chambers & corridors',
        floor: job.floor,
        floorName,
        tip: job.tip,
      };
      this.emit();
      return;
    }

    if (job.stage === 'materialize') {
      const nextRow = Math.min(GRID_H, job.matRow + 20);
      materializeTilesInRect(this.dungeon, 0, job.matRow, GRID_W - 1, nextRow - 1);
      job.matRow = nextRow;
      const frac = job.matRow / GRID_H;
      this.loadingState = {
        progress: 26 + frac * 22,
        phase: 'Materializing dungeon rooms & props',
        floor: job.floor,
        floorName,
        tip: job.tip,
      };
      if (job.matRow >= GRID_H) {
        job.bakeRow = 0;
        job.stage = 'terrain';
        this.ensureTerrainCanvas();
      }
      this.emit();
      return;
    }

    if (job.stage === 'terrain') {
      const nextRow = Math.min(GRID_H, job.bakeRow + 12);
      this.bakeTerrainRows(job.bakeRow, nextRow);
      job.bakeRow = nextRow;
      const frac = job.bakeRow / GRID_H;
      this.loadingState = {
        progress: 48 + frac * 34,
        phase: 'Baking high-FPS terrain cache',
        floor: job.floor,
        floorName,
        tip: job.tip,
      };
      if (job.bakeRow >= GRID_H) {
        this.terrainBakedQuality = this.settings.quality;
        job.spawnKeys = Array.from(this.enemySpawnByTile.keys());
        job.spawnIdx = 0;
        job.stage = 'enemies';
      }
      this.emit();
      return;
    }

    if (job.stage === 'enemies') {
      const end = Math.min(job.spawnKeys.length, job.spawnIdx + 28);
      for (let i = job.spawnIdx; i < end; i++) {
        const key = job.spawnKeys[i];
        const tx = key % GRID_W;
        const ty = Math.floor(key / GRID_W);
        this.spawnPendingEnemiesAtTile(tx, ty);
      }
      job.spawnIdx = end;
      const frac = job.spawnKeys.length > 0 ? job.spawnIdx / job.spawnKeys.length : 1;
      this.loadingState = {
        progress: 82 + frac * 14,
        phase: 'Deploying patrols & guardian hordes',
        floor: job.floor,
        floorName,
        tip: job.tip,
      };
      if (job.spawnIdx >= job.spawnKeys.length) {
        job.stage = 'finalize';
      }
      this.emit();
      return;
    }

    // finalize
    this.terrainFullyPreloaded = true;
    if (job.savedAtCamp) {
      const targetId = this.savedCheckpointCampfireId;
      const cf =
        (targetId ? this.dungeon.campfires.find((c) => c.id === targetId) : undefined) ??
        this.dungeon.campfires[0] ??
        this.dungeon.pendingCampfires[0];
      if (cf) {
        for (const other of this.dungeon.campfires) other.isCheckpoint = false;
        cf.isCheckpoint = true;
        this.checkpoint = { floor: job.floor, x: cf.x, y: cf.y, campfireId: cf.id };
        this.pl.x = cf.x;
        this.pl.y = cf.y + 18;
        this.pl.lastX = this.pl.x;
        this.pl.lastY = this.pl.y;
        this.companionX = this.pl.x - 18;
        this.companionY = this.pl.y + 6;
      }
    }
    this.camCenter(1, true);
    this.lastStreamTx = -999;
    this.lastStreamTy = -999;
    updateActiveAndExplore(this.dungeon, this.pl.x, this.pl.y, 11, 9);
    this.miniMapTimer = 0;
    const { toastText, toastColor, saveAfter } = job;
    this.loadingJob = null;
    this.loadingState = null;
    this.floorSummary = null;
    this.mode = 'play';
    this.showToast(toastText, toastColor);
    if (saveAfter) this.saveRun();
    this.emit();
  }

  private buildFloorObjectives(floor: number): FloorObjective[] {
    const objs: FloorObjective[] = [];
    const leverCount = this.dungeon.totalLeverCount;
    const isBossFloor = floor === BOSS_FLOOR || floor === MINIBOSS_FLOOR;

    if (isBossFloor) {
      if (leverCount > 0) {
        objs.push({
          id: `obj_${floor}_levers`,
          kind: 'pull_levers',
          label: 'Pull the Sanctum Seal Lever',
          target: leverCount,
          progress: 0,
          completed: false,
        });
      }
      const bossName = floor === BOSS_FLOOR ? 'Heilbrynn the Damned' : 'The Iron Warden';
      objs.push({
        id: `obj_${floor}_boss`,
        kind: 'kill_boss',
        label: `Defeat ${bossName}`,
        target: 1,
        progress: 0,
        completed: false,
      });
      return objs;
    }

    // Objective 1: Pull levers on this floor
    if (leverCount > 0) {
      objs.push({
        id: `obj_${floor}_levers`,
        kind: 'pull_levers',
        label: leverCount === 1 ? 'Pull the Dungeon Lever' : `Pull ${leverCount} Dungeon Levers`,
        target: leverCount,
        progress: 0,
        completed: false,
      });
    }

    // Count blueprint enemy templates so type-kill objectives remain accurate before distant rooms generate
    const typeCounts = new Map<string, number>();
    for (const sp of this.dungeon.enemySpawns) {
      if (sp.templateId) {
        typeCounts.set(sp.templateId, (typeCounts.get(sp.templateId) ?? 0) + 1);
      }
    }
    const eligibleTypes = [...typeCounts.entries()]
      .filter(([, count]) => count >= 3)
      .sort((a, b) => b[1] - a[1]);

    const realChests = this.dungeon.totalRealChestCount;
    const brazierCount = this.dungeon.totalBrazierCount;
    const npcCount = this.dungeon.totalNpcCount;
    const crateCount = this.dungeon.totalCrateCount;
    const roll = floor % 4;

    if (roll === 1 && brazierCount >= 2) {
      const bTarget = Math.min(brazierCount, 2);
      objs.push({
        id: `obj_${floor}_braziers`,
        kind: 'light_braziers',
        label: `Ignite ${bTarget} Ancient Braziers`,
        target: bTarget,
        progress: 0,
        completed: false,
      });
      const killTarget = Math.min(Math.max(6, this.totalEnemiesOnFloor - 6), 8 + Math.min(6, floor));
      objs.push({
        id: `obj_${floor}_kill_any`,
        kind: 'kill_any',
        label: `Slay ${killTarget} enemies`,
        target: killTarget,
        progress: 0,
        completed: false,
      });
    } else if (roll === 2 && eligibleTypes.length >= 2) {
      const [idA, cntA] = eligibleTypes[0];
      const [idB, cntB] = eligibleTypes[1];
      const tplA = this.getTemplateById(idA);
      const tplB = this.getTemplateById(idB);
      const tA = Math.min(cntA, 3);
      const tB = Math.min(cntB, 2);
      objs.push({
        id: `obj_${floor}_typeA`,
        kind: 'kill_type',
        enemyTemplateId: idA,
        label: `Slay ${tA} ${tplA.name}s`,
        target: tA,
        progress: 0,
        completed: false,
      });
      objs.push({
        id: `obj_${floor}_typeB`,
        kind: 'kill_type',
        enemyTemplateId: idB,
        label: `Slay ${tB} ${tplB.name}s`,
        target: tB,
        progress: 0,
        completed: false,
      });
    } else if (roll === 3 && npcCount >= 1) {
      objs.push({
        id: `obj_${floor}_npc`,
        kind: 'talk_npc',
        label: 'Speak with a lost wanderer',
        target: 1,
        progress: 0,
        completed: false,
      });
      if (realChests >= 2) {
        objs.push({
          id: `obj_${floor}_chests`,
          kind: 'loot_chests',
          label: 'Loot 2 treasure chests',
          target: 2,
          progress: 0,
          completed: false,
        });
      }
    } else {
      const killTarget = Math.min(Math.max(7, this.totalEnemiesOnFloor - 6), 10 + Math.min(6, floor));
      objs.push({
        id: `obj_${floor}_kill_any`,
        kind: 'kill_any',
        label: `Slay ${killTarget} enemies`,
        target: killTarget,
        progress: 0,
        completed: false,
      });
      if (crateCount >= 4) {
        objs.push({
          id: `obj_${floor}_crates`,
          kind: 'break_crates',
          label: 'Smash 4 supply crates',
          target: 4,
          progress: 0,
          completed: false,
        });
      } else if (realChests >= 2) {
        objs.push({
          id: `obj_${floor}_chests`,
          kind: 'loot_chests',
          label: 'Loot 2 treasure chests',
          target: 2,
          progress: 0,
          completed: false,
        });
      }
    }

    return objs;
  }

  private updateFloorObjectives(
    kind: FloorObjective['kind'],
    delta = 1,
    enemyTemplateId?: string
  ): void {
    let newlyDone = false;
    for (const o of this.floorObjectives) {
      if (o.completed || o.kind !== kind) continue;
      if (kind === 'kill_type' && o.enemyTemplateId !== enemyTemplateId) continue;
      o.progress = Math.min(o.target, o.progress + delta);
      if (o.progress >= o.target) {
        o.completed = true;
        newlyDone = true;
        this.showToast(`Objective Complete: ${o.label}`, '#5ec97e');
      }
    }

    if (
      !this.floorCleared &&
      this.floorObjectives.length > 0 &&
      this.floorObjectives.every((o) => o.completed)
    ) {
      this.floorCleared = true;
      this.pl.levelUpFlash = 0.5;
      this.audio.sfxFloorClear();
      if (!this.usedPotionThisFloor) this.updateQuestProgress('no_potion_floor', 1);
      this.spawnRing(this.dungeon.stairsX, this.dungeon.stairsY, 56, '#72d4ff', 0.9);
      this.spawnVfx({
        kind: 'war_cry',
        x: this.pl.x,
        y: this.pl.y,
        angle: 0,
        radius: 44,
        color: '#72d4ff',
        life: 0.5,
        maxLife: 0.5,
      });
      if (this.floor === BOSS_FLOOR) {
        this.openFloorClearSummary();
      } else {
        this.showToast('All Objectives Complete! Stairs Portal Unlocked!', '#72d4ff');
      }
    } else if (newlyDone) {
      this.audio.sfxLoot(true);
    }
  }

  public ascendNextFloor(): void {
    this.audio.sfxClick();
    if (this.floor >= MAX_FLOORS) {
      this.completeRunVictory();
      this.emit();
      return;
    }
    const stats = this.getStats();
    this.pl.hp = Math.min(stats.maxHp, this.pl.hp + Math.round(stats.maxHp * 0.25));
    this.pl.mana = stats.maxMana;
    const nextFloor = this.floor + 1;
    this.beginFloorLoad(nextFloor, {
      savedAtCamp: false,
      saveAfter: true,
      toastText: `Floor ${nextFloor} · ${FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, nextFloor - 1)].name}`,
      toastColor: '#d99a3e',
    });
  }

  public setMode(mode: GameMode): void {
    if (mode !== 'play') this.hoveredWorldItem = null;
    if (mode === 'menu') {
      this.loadingJob = null;
      this.loadingState = null;
    }
    this.mode = mode;
    if (mode === 'menu') this.audio.setMood('menu');
    else if (mode === 'floorClear') this.audio.setMood('sanctuary');
    else if (mode === 'play') {
      this.audio.setFloorMood(this.floor, SHOP_FLOORS.includes(this.floor));
    }
    this.emit();
  }

  public getStats(): ComputedStats {
    return computePlayerStats(
      this.classId,
      this.pl.level,
      this.equipped,
      this.getWeaponMastery(this.activeWeaponTreeId).ranks,
      {
        warCry: this.pl.warCryTimer,
        smokeVeil: this.pl.smokeVeilTimer,
      },
      this.allocatedStats,
      this.activeWeaponTreeId
    );
  }

  private xpToNext(level: number): number {
    // Patch 0.06: Significantly harder character leveling curve (~2.5x steeper)
    return Math.round(290 + (level - 1) * 230 + Math.pow(level - 1, 1.85) * 95);
  }

  private addXp(amount: number): void {
    this.pl.xp += amount;
    while (this.pl.xp >= this.xpToNext(this.pl.level)) {
      this.pl.xp -= this.xpToNext(this.pl.level);
      this.pl.level++;
      this.statPoints += 3;
      const stats = this.getStats();
      this.pl.hp = stats.maxHp;
      this.pl.mana = stats.maxMana;
      this.pl.levelUpFlash = 0.55;
      this.audio.sfxLevelUp();
      this.gamepad.rumble('levelUp');
      this.spawnText(this.pl.x, this.pl.y - 20, `LEVEL ${this.pl.level}! +3 STAT PTS`, '#f2b84b', true);
      this.spawnVfx({ kind: 'war_cry', x: this.pl.x, y: this.pl.y, angle: 0, radius: 52, color: '#f2b84b', life: 0.55, maxLife: 0.55 });
      this.showToast(`Reached Level ${this.pl.level} · +3 Stat Points (Spend in Stats / K)`, '#f2b84b');
    }
  }

  private addWeaponMasteryXp(amount: number, treeId: WeaponTreeId = this.activeWeaponTreeId): void {
    if (amount <= 0) return;
    const m = this.getWeaponMastery(treeId);
    m.xp += amount;
    let leveled = false;
    while (m.xp >= weaponMasteryXpToNext(m.level)) {
      m.xp -= weaponMasteryXpToNext(m.level);
      m.level++;
      m.points++;
      leveled = true;
    }
    if (treeId === this.activeWeaponTreeId) {
      this.pl.skillPoints = m.points;
    }
    if (leveled) {
      const def = WEAPON_TREES[treeId];
      this.audio.sfxLevelUp();
      this.spawnText(this.pl.x, this.pl.y - 30, `${def.shortName.toUpperCase()} LV ${m.level}! +1 MP`, def.color, true);
      this.spawnRing(this.pl.x, this.pl.y, 44, def.color, 0.45);
      this.showToast(`${def.shortName} Mastery Lv ${m.level} · +1 Mastery Point`, def.color);
    }
  }

  // --- DEV COMMANDS (unlocked via ` -> dev:nads) ---
  public devSkipFloor(): void {
    this.audio.unlock();
    this.audio.sfxLevelUp();
    if (this.floor >= MAX_FLOORS) {
      this.completeRunVictory();
      this.showToast('DEV: Floor 10 skipped · Victory!', '#5ec97e');
      this.emit();
      return;
    }
    const nextFloor = this.floor + 1;
    const stats = this.getStats();
    this.pl.hp = stats.maxHp;
    this.pl.mana = stats.maxMana;
    this.beginFloorLoad(nextFloor, {
      savedAtCamp: false,
      saveAfter: true,
      toastText: `DEV: Skipped to Floor ${nextFloor}`,
      toastColor: '#72d4ff',
    });
  }

  public devToggleGodMode(): void {
    this.godMode = !this.godMode;
    if (this.godMode) {
      const stats = this.getStats();
      this.pl.hp = stats.maxHp;
      this.pl.mana = stats.maxMana;
    }
    this.audio.sfxClick();
    this.showToast(`DEV: God Mode ${this.godMode ? 'ON' : 'OFF'}`, this.godMode ? '#5ec97e' : '#f0a65a');
    this.emit();
  }

  public devLevelUp(): void {
    this.audio.unlock();
    this.pl.level++;
    this.statPoints += 3;
    const m = this.getWeaponMastery(this.activeWeaponTreeId);
    m.level++;
    m.points++;
    this.pl.skillPoints = m.points;
    this.pl.xp = 0;
    const stats = this.getStats();
    this.pl.hp = stats.maxHp;
    this.pl.mana = stats.maxMana;
    this.pl.levelUpFlash = 0.55;
    this.audio.sfxLevelUp();
    this.spawnText(this.pl.x, this.pl.y - 20, `LEVEL ${this.pl.level}!`, '#f2b84b', true);
    this.spawnVfx({ kind: 'war_cry', x: this.pl.x, y: this.pl.y, angle: 0, radius: 52, color: '#f2b84b', life: 0.55, maxLife: 0.55 });
    this.showToast(`DEV: Lv ${this.pl.level} (+3 Stat Pts, +1 ${WEAPON_TREES[this.activeWeaponTreeId].shortName} MP)`, '#f2b84b');
    this.saveRun();
    this.emit();
  }

  public giveEncyclopediaItem(item: Item): boolean {
    this.audio.unlock();
    if (this.inventory.length >= INV_MAX) {
      this.warnAction('Inventory is full! Drop or sell an item first.');
      return false;
    }
    this.inventory.push(item);
    this.lootFoundCount++;
    this.audio.sfxLoot(item.rarity === 'transcendent' || item.rarity === 'boss' || item.rarity === 'mythic');
    this.gamepad.rumble('interact');
    this.showToast(`Added ${item.name} to inventory!`, RARITY_META[item.rarity].color);
    this.saveRun();
    this.emit();
    return true;
  }

  // --- INPUT HANDLERS (Right-click Move & Attack!) ---
  private handleMouseMove(e: MouseEvent): void {
    const r = this.canvas.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      this.MS.x = ((e.clientX - r.left) * this.viewW) / r.width;
      this.MS.y = ((e.clientY - r.top) * this.viewH) / r.height;
    }
    if (this.cdrag) {
      this.CT.x = this.cdrag.cx - (this.MS.x - this.cdrag.x) / this.Z;
      this.CT.y = this.cdrag.cy - (this.MS.y - this.cdrag.y) / this.Z;
      this.camClamp();
    }
    this.M.x = this.CAM.x + this.MS.x / this.Z;
    this.M.y = this.CAM.y + this.MS.y / this.Z;

    if (this.mode === 'play') {
      let found: HudSnapshot['hoveredWorldItem'] = null;
      for (const l of this.loot) {
        if (l.kind === 'item' && l.item && Math.hypot(l.x - this.M.x, l.y - this.M.y) < 14) {
          found = { item: l.item, screenX: e.clientX, screenY: e.clientY };
          break;
        }
      }
      this.hoveredWorldItem = found;
    } else {
      this.hoveredWorldItem = null;
    }
  }

  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    const cx = this.CT.x + this.vw() / 2;
    const cy = this.CT.y + this.vh() / 2;
    this.Z = clamp(this.Z + (e.deltaY < 0 ? 0.1 : -0.1), 0.6, 2);
    this.CT.x = cx - this.vw() / 2;
    this.CT.y = cy - this.vh() / 2;
    this.camClamp();
    if (this.hoveredWorldItem) {
      this.hoveredWorldItem = null;
      this.emit();
    }
  }

  private handleMouseDown(e: MouseEvent): void {
    if (e.button >= 3) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (document.activeElement instanceof HTMLButtonElement) {
      document.activeElement.blur();
    }
    this.audio.unlock();
    this.handleMouseMove(e);
    if (e.button === 1) {
      e.preventDefault();
      this.cdrag = { x: this.MS.x, y: this.MS.y, cx: this.CT.x, cy: this.CT.y };
      this.cf = 0;
      return;
    }
    if (this.mode !== 'play') return;

    if (e.button === 2) {
      e.preventDefault();
      this.handleRightClickWorld(this.M.x, this.M.y);
      return;
    }

    if (e.button === 0) {
      if (this.tryInteractAt(this.M.x, this.M.y)) return;
    }
  }

  private tryInteractAt(wx: number, wy: number): boolean {
    if (this.dungeon.merchantX !== null && this.dungeon.merchantY !== null) {
      if (Math.hypot(wx - this.dungeon.merchantX, wy - this.dungeon.merchantY) < 20) {
        if (Math.hypot(this.pl.x - this.dungeon.merchantX, this.pl.y - this.dungeon.merchantY) < 62) {
          this.onOpenShop?.();
          return true;
        }
        this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, this.dungeon.merchantX, this.dungeon.merchantY);
        this.pl.moveMarker = { x: this.dungeon.merchantX, y: this.dungeon.merchantY, timer: 0.45, color: '#f2b84b' };
        return true;
      }
    }
    if (Math.hypot(wx - this.dungeon.stairsX, wy - this.dungeon.stairsY) < 22) {
      if (!this.floorCleared) {
        this.warnAction('Stairs locked — complete floor objectives first!');
        return true;
      }
      if (Math.hypot(this.pl.x - this.dungeon.stairsX, this.pl.y - this.dungeon.stairsY) < 36) {
        this.openFloorClearSummary();
      } else {
        this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, this.dungeon.stairsX, this.dungeon.stairsY);
        this.pl.moveMarker = { x: this.dungeon.stairsX, y: this.dungeon.stairsY, timer: 0.5, color: '#72d4ff' };
      }
      return true;
    }
    for (const cf of this.dungeon.campfires) {
      if (Math.hypot(wx - cf.x, wy - cf.y) < 18) {
        if (Math.hypot(this.pl.x - cf.x, this.pl.y - cf.y) < 42) {
          this.restAtCampfire(cf);
          return true;
        }
        this.pl.targetCampfireId = cf.id;
        this.pl.targetNpcId = null;
        this.pl.targetBrazierId = null;
        this.pl.targetLeverId = null;
        this.pl.targetChestId = null;
        this.pl.targetEnemyId = null;
        this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, cf.x, cf.y);
        this.pl.moveMarker = { x: cf.x, y: cf.y, timer: 0.45, color: '#ffbd59' };
        return true;
      }
    }
    for (const npc of this.dungeon.npcs) {
      if (Math.hypot(wx - npc.x, wy - npc.y) < 18) {
        if (Math.hypot(this.pl.x - npc.x, this.pl.y - npc.y) < 42) {
          this.talkToNpc(npc);
          return true;
        }
        this.pl.targetNpcId = npc.id;
        this.pl.targetCampfireId = null;
        this.pl.targetBrazierId = null;
        this.pl.targetLeverId = null;
        this.pl.targetChestId = null;
        this.pl.targetEnemyId = null;
        this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, npc.x, npc.y);
        this.pl.moveMarker = { x: npc.x, y: npc.y, timer: 0.45, color: npc.accent };
        return true;
      }
    }
    for (const br of this.dungeon.braziers) {
      if (!br.lit && Math.hypot(wx - br.x, wy - br.y) < 18) {
        if (Math.hypot(this.pl.x - br.x, this.pl.y - br.y) < 34) {
          this.lightBrazier(br);
          return true;
        }
        this.pl.targetBrazierId = br.id;
        this.pl.targetCampfireId = null;
        this.pl.targetNpcId = null;
        this.pl.targetLeverId = null;
        this.pl.targetChestId = null;
        this.pl.targetEnemyId = null;
        this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, br.x, br.y);
        this.pl.moveMarker = { x: br.x, y: br.y, timer: 0.45, color: '#ff9b42' };
        return true;
      }
    }
    for (const lv of this.dungeon.levers) {
      if (!lv.pulled && Math.hypot(wx - lv.x, wy - lv.y) < 18) {
        this.pl.targetLeverId = lv.id;
        this.pl.targetCampfireId = null;
        this.pl.targetBrazierId = null;
        this.pl.targetNpcId = null;
        this.pl.targetChestId = null;
        this.pl.targetEnemyId = null;
        this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, lv.x, lv.y);
        this.pl.moveMarker = { x: lv.x, y: lv.y, timer: 0.45, color: '#f2c977' };
        return true;
      }
    }
    for (const c of this.dungeon.chests) {
      if (!c.opened && Math.hypot(wx - c.x, wy - c.y) < 16) {
        this.pl.targetChestId = c.id;
        this.pl.targetCampfireId = null;
        this.pl.targetBrazierId = null;
        this.pl.targetNpcId = null;
        this.pl.targetLeverId = null;
        this.pl.targetEnemyId = null;
        this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, c.x, c.y);
        this.pl.moveMarker = { x: c.x, y: c.y, timer: 0.45, color: '#f2b84b' };
        return true;
      }
    }
    for (const l of this.loot) {
      if (Math.hypot(wx - l.x, wy - l.y) < 14) {
        this.pl.targetLootId = l.id;
        this.pl.targetCampfireId = null;
        this.pl.targetEnemyId = null;
        this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, l.x, l.y);
        this.pl.moveMarker = { x: l.x, y: l.y, timer: 0.4, color: '#5ec97e' };
        return true;
      }
    }
    return false;
  }

  private handleRightClickWorld(wx: number, wy: number): void {
    let clickedEnemy: Enemy | null = null;
    let bestD = Infinity;
    for (const en of this.enemies) {
      const hitRadius = en.isBoss || en.isMiniBoss ? en.size * 1.05 + 14 : en.size + 11;
      const dFeet = Math.hypot(wx - en.x, wy - en.y);
      const dTorso = en.isBoss || en.isMiniBoss ? Math.hypot(wx - en.x, wy - (en.y - en.size * 0.72)) : dFeet;
      const d = Math.min(dFeet, dTorso);
      if (d <= hitRadius && d < bestD) {
        bestD = d;
        clickedEnemy = en;
      }
    }
    if (clickedEnemy) {
      this.pl.targetEnemyId = clickedEnemy.id;
      this.pl.targetChestId = null;
      this.pl.targetLeverId = null;
      this.pl.targetBrazierId = null;
      this.pl.targetNpcId = null;
      this.pl.targetCampfireId = null;
      this.pl.targetLootId = null;
      this.pl.path = [];
      this.pl.moveMarker = { x: clickedEnemy.x, y: clickedEnemy.y, timer: 0.45, color: '#e04f4f' };
      this.audio.sfxClick();
      return;
    }

    if (this.tryInteractAt(wx, wy)) {
      this.audio.sfxClick();
      return;
    }

    for (const p of this.dungeon.props) {
      if (p.kind === 'crate' && !p.broken && Math.hypot(wx - p.x, wy - p.y) < 14) {
        p.broken = true;
        this.updateFloorObjectives('break_crates', 1);
        this.spawnBurst(p.x, p.y, '#8a5d36', 9);
        this.audio.sfxHit(false, p.x - this.pl.x, Math.hypot(p.x - this.pl.x, p.y - this.pl.y));
        if (Math.random() < 0.6) {
          this.loot.push({ id: eid('lt'), x: p.x, y: p.y, kind: 'gold', amount: 8 + this.floor * 3, bobPhase: Math.random() * 6 });
        } else if (Math.random() < 0.45) {
          this.loot.push({ id: eid('lt'), x: p.x, y: p.y, kind: 'potion', bobPhase: Math.random() * 6 });
        }
        return;
      }
    }

    const path = findPath(this.dungeon, this.pl.x, this.pl.y, wx, wy);
    if (path.length > 0) {
      this.pl.path = path;
      this.pl.targetEnemyId = null;
      this.pl.targetChestId = null;
      this.pl.targetLeverId = null;
      this.pl.targetBrazierId = null;
      this.pl.targetNpcId = null;
      this.pl.targetCampfireId = null;
      this.pl.targetLootId = null;
      const last = path[path.length - 1];
      this.pl.moveMarker = { x: last.x, y: last.y, timer: 0.48, color: '#d99a3e' };
      this.audio.playTone(300, 380, 0.04, 'sine', 0.035);
    }
  }

  public handleKeyDown(key: string): void {
    const k = key.toLowerCase();
    const B = this.settings.bindings;
    if (this.mode !== 'play') return;

    if (k === 'e') {
      if (this.tryGamepadInteract()) {
        this.audio.sfxClick();
        return;
      }
    }

    if (k === B.centerCam || k === ' ') {
      this.camCenter(0);
    } else if (k === B.followCam || k === 'f1') {
      this.toggleFollowCamera();
    } else if (k === B.ability1 || k === '1') {
      this.castAbility(0);
    } else if (k === B.ability2 || k === '2') {
      this.castAbility(1);
    } else if (k === B.ability3 || k === '3') {
      this.castAbility(2);
    } else if (k === B.ability4 || k === '4') {
      this.castAbility(3);
    } else if (k === B.potion) {
      this.usePotion();
    }
  }

  // --- COMBAT & BESPOKE ABILITY VFX ---
  public usePotion(): void {
    if (this.mode !== 'play') return;
    if (this.pl.potions <= 0) {
      this.warnAction('No healing potions left!');
      return;
    }
    const stats = this.getStats();
    if (this.pl.hp >= stats.maxHp) {
      this.warnAction('Already at full health.', '#e8c47a');
      return;
    }
    this.pl.potions--;
    this.usedPotionThisFloor = true;
    const healPct = this.floor > 5 ? 0.38 : 0.45;
    const heal = Math.round(stats.maxHp * healPct);
    this.pl.hp = Math.min(stats.maxHp, this.pl.hp + heal);
    this.pl.healFlash = 0.42;
    this.audio.sfxPotion();
    this.gamepad.rumble('interact');
    this.spawnText(this.pl.x, this.pl.y - 16, `+${heal} HP`, '#5ec97e', true);
    this.spawnVfx({ kind: 'war_cry', x: this.pl.x, y: this.pl.y, angle: 0, radius: 28, color: '#5ec97e', life: 0.36, maxLife: 0.36 });
    this.emit();
  }

  public castAbility(index: number): void {
    if (this.mode !== 'play') return;
    const abId = this.equippedAbilities[index];
    if (!abId) {
      this.warnAction('Empty slot — unlock & drag a skill in Skill Tree (K).', '#e8c47a');
      return;
    }
    const ab = getAbilityDef(abId);
    if (!ab) return;
    if (!this.unlockedAbilities.includes(ab.id)) {
      this.warnAction(`${ab.name} is locked — unlock it in Weapon Mastery (K).`);
      return;
    }
    if (this.abilityCooldowns[index] > 0) {
      this.warnAction(`${ab.name} recharging (${this.abilityCooldowns[index].toFixed(1)}s).`, '#f2b84b');
      return;
    }

    const sock = getWeaponSocketModifiers(this.equipped.weapon);
    const affinity = getWeaponAffinity(this.classId, this.equipped.weapon);
    const effCost = Math.max(4, Math.round(ab.manaCost * sock.abilityCostMult * affinity.costMult));
    if (this.pl.mana < effCost) {
      this.warnAction(`Not enough Energy (${effCost} needed, have ${Math.floor(this.pl.mana)}).`, '#72c2ff');
      return;
    }

    const stats = this.getStats();
    const dmgMult = sock.abilityDmgMult;
    this.pl.mana -= effCost;
    this.abilityCooldowns[index] = ab.cooldown * (1 - stats.cdr) * sock.abilityCdMult;
    this.updateQuestProgress('cast_abilities', 1);

    const aimX =
      this.gpAimX !== null
        ? this.gpAimX
        : this.M.x || this.pl.x + this.pl.facing * 50;
    const aimY = this.gpAimY !== null ? this.gpAimY : this.M.y || this.pl.y;
    const ang = Math.atan2(aimY - this.pl.y, aimX - this.pl.x);
    this.pl.facing = Math.cos(ang) >= 0 ? 1 : -1;
    this.pl.attackAnimTimer = 0.28;
    this.pl.attackAnimDur = 0.28;
    this.pl.attackLunge = 0.14;
    this.pl.lungeAngle = ang;

    this.audio.sfxCast();
    this.gamepad.rumble('castAbility');

    const trId = this.equipped.weapon?.transcendentId;
    if (trId === 'zaori_demiurge_blade') {
      this.spawnVfx({
        kind: 'demiurge_aura',
        x: this.pl.x,
        y: this.pl.y,
        angle: ang,
        radius: 62,
        color: '#12071d',
        secondary: '#c85cff',
        life: 0.48,
        maxLife: 0.48,
        style: 'demiurge',
      });
      this.spawnBurst(this.pl.x, this.pl.y, '#c85cff', 12);
    } else if (trId === 'washing_pole') {
      this.spawnVfx({
        kind: 'water_wave',
        x: this.pl.x,
        y: this.pl.y,
        angle: ang,
        radius: 56,
        color: '#2bc8f2',
        secondary: '#e8fcff',
        life: 0.36,
        maxLife: 0.36,
        style: 'water',
      });
    } else if (trId === 'club_and_spades') {
      this.spawnVfx({
        kind: 'lightning_arc',
        x: this.pl.x,
        y: this.pl.y,
        x2: this.pl.x + Math.cos(ang) * 58,
        y2: this.pl.y + Math.sin(ang) * 58,
        angle: ang,
        radius: 22,
        color: '#5ecbff',
        life: 0.24,
        maxLife: 0.24,
        style: 'lightning',
      });
    }

    const prevProjLen = this.projectiles.length;
    this.castingSkillVfx = true;
    try {
    // --- WARRIOR ---
    if (ab.id === 'whirlwind') {
      this.spawnVfx({ kind: 'whirlwind', x: this.pl.x, y: this.pl.y, angle: ang, radius: 48, color: '#e07a52', life: 0.42, maxLife: 0.42 });
      this.spawnBurst(this.pl.x, this.pl.y, '#f5a542', 14);
      this.shake(0.14, 2.5);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 54 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.15 * dmgMult);
        }
      }
    } else if (ab.id === 'shield_bash') {
      const tx = this.pl.x + Math.cos(ang) * 26;
      const ty = this.pl.y + Math.sin(ang) * 26;
      this.spawnVfx({ kind: 'shield_bash', x: this.pl.x, y: this.pl.y, angle: ang, radius: 34, color: '#e3b859', life: 0.34, maxLife: 0.34 });
      this.spawnDecal({ kind: 'crack', x: tx, y: ty, radius: 22, angle: ang, color: '#d99a3e', life: 7, maxLife: 7 });
      this.shake(0.16, 3);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - tx, en.y - ty) <= 44 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 0.95 * dmgMult);
          en.stunTimer = Math.max(en.stunTimer, 1.3);
          this.spawnText(en.x, en.y - 16, 'STUN', '#f2d479');
        }
      }
    } else if (ab.id === 'war_cry') {
      this.pl.warCryTimer = 5;
      const heal = Math.round(stats.maxHp * 0.14);
      this.pl.hp = Math.min(stats.maxHp, this.pl.hp + heal);
      this.pl.healFlash = 0.35;
      this.spawnVfx({ kind: 'war_cry', x: this.pl.x, y: this.pl.y, angle: 0, radius: 56, color: '#f2784b', life: 0.52, maxLife: 0.52 });
      this.spawnText(this.pl.x, this.pl.y - 18, `WAR CRY +${heal}`, '#f2784b', true);
    } else if (ab.id === 'earthsplitter') {
      const dist = Math.min(120, Math.hypot(aimX - this.pl.x, aimY - this.pl.y));
      const tx = clamp(this.pl.x + Math.cos(ang) * dist, 16, WORLD_W - 16);
      const ty = clamp(this.pl.y + Math.sin(ang) * dist, 16, WORLD_H - 16);
      this.spawnVfx({ kind: 'earthsplitter', x: tx, y: ty, angle: ang, radius: 64, color: '#c96f32', life: 0.55, maxLife: 0.55 });
      this.spawnDecal({ kind: 'crack', x: tx, y: ty, radius: 52, angle: ang, color: '#d97a32', life: 12, maxLife: 12 });
      this.spawnBurst(tx, ty, '#968da3', 18);
      this.audio.sfxExplosion(tx - this.pl.x, dist);
      this.shake(0.28, 4.5);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - tx, en.y - ty) <= 64 + en.size * 0.4) {
          this.damageEnemy(en, stats.damage * 1.55 * dmgMult);
          en.stunTimer = Math.max(en.stunTimer, 0.9);
        }
      }
    } else if (ab.id === 'iron_bulwark') {
      const heal = Math.round(stats.maxHp * 0.1);
      this.pl.hp = Math.min(stats.maxHp, this.pl.hp + heal);
      this.pl.healFlash = 0.35;
      this.spawnVfx({ kind: 'war_cry', x: this.pl.x, y: this.pl.y, angle: 0, radius: 58, color: '#f2c86b', life: 0.46, maxLife: 0.46 });
      this.spawnRing(this.pl.x, this.pl.y, 60, '#f2c86b', 0.45);
      this.shake(0.16, 2.8);
      const baseDmg = (stats.damage * 0.8 + stats.armor * 1.0) * dmgMult;
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 62 + en.size * 0.4) {
          this.damageEnemy(en, baseDmg);
          en.stunTimer = Math.max(en.stunTimer, 0.7);
        }
      }
      this.spawnText(this.pl.x, this.pl.y - 18, `AEGIS +${heal}`, '#f2c86b', true);
    } else if (ab.id === 'titan_cleave') {
      this.spawnVfx({ kind: 'sword_slash', x: this.pl.x, y: this.pl.y, angle: ang, radius: 64, color: '#ff6e42', life: 0.36, maxLife: 0.36 });
      this.spawnDecal({ kind: 'scorch', x: this.pl.x + Math.cos(ang) * 28, y: this.pl.y + Math.sin(ang) * 28, radius: 34, angle: ang, color: '#ff6e42', life: 9, maxLife: 9 });
      this.spawnBurst(this.pl.x + Math.cos(ang) * 24, this.pl.y + Math.sin(ang) * 24, '#ff6e42', 20);
      this.audio.sfxExplosion(0, 0);
      this.shake(0.28, 4.8);
      for (const en of [...this.enemies]) {
        const d = Math.hypot(en.x - this.pl.x, en.y - this.pl.y);
        if (d <= 72 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.85 * dmgMult);
          en.burnTimer = Math.max(en.burnTimer, 3.2);
        }
      }
    }
    // --- MAGE ---
    else if (ab.id === 'fireball') {
      this.projectiles.push({
        id: eid('pr'),
        fromPlayer: true,
        x: this.pl.x,
        y: this.pl.y,
        vx: Math.cos(ang) * 245,
        vy: Math.sin(ang) * 245,
        radius: 5.5,
        damage: stats.spellPower * 1.2 * dmgMult,
        color: '#ff7e3a',
        life: 0.95,
        maxLife: 0.95,
        aoe: 42,
        status: 'burn',
        kind: 'fireball',
      });
    } else if (ab.id === 'frost_nova') {
      this.spawnVfx({ kind: 'frost_nova', x: this.pl.x, y: this.pl.y, angle: 0, radius: 74, color: '#67d1ff', life: 0.52, maxLife: 0.52 });
      this.spawnDecal({ kind: 'frost', x: this.pl.x, y: this.pl.y, radius: 56, angle: Math.random() * 6, color: '#8ce0ff', life: 9, maxLife: 9 });
      this.spawnBurst(this.pl.x, this.pl.y, '#c4f2ff', 18);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 78 + en.size * 0.5) {
          this.damageEnemy(en, stats.spellPower * 0.85 * dmgMult);
          en.slowTimer = Math.max(en.slowTimer, 2.4);
          this.spawnText(en.x, en.y - 16, 'CHILL', '#67d1ff');
        }
      }
    } else if (ab.id === 'arcane_blink') {
      const startX = this.pl.x;
      const startY = this.pl.y;
      this.spawnDecal({ kind: 'rune', x: startX, y: startY, radius: 18, angle: ang, color: '#b078ff', life: 4, maxLife: 4 });
      const dist = Math.min(130, Math.max(48, Math.hypot(aimX - this.pl.x, aimY - this.pl.y)));
      for (let d = dist; d >= 16; d -= 8) {
        const nx = this.pl.x + Math.cos(ang) * d;
        const ny = this.pl.y + Math.sin(ang) * d;
        if (isWorldWalkable(this.dungeon, nx, ny)) {
          this.pl.x = nx;
          this.pl.y = ny;
          break;
        }
      }
      this.pl.path = [];
      this.maybeRevealFog(8);
      this.spawnVfx({ kind: 'blink_tether', x: startX, y: startY, x2: this.pl.x, y2: this.pl.y, angle: ang, radius: 16, color: '#b078ff', life: 0.34, maxLife: 0.34 });
      this.spawnDecal({ kind: 'rune', x: this.pl.x, y: this.pl.y, radius: 22, angle: ang, color: '#d6b3ff', life: 4, maxLife: 4 });
      this.spawnBurst(this.pl.x, this.pl.y, '#d6b3ff', 14);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 46) {
          this.damageEnemy(en, stats.spellPower * 0.6 * dmgMult);
        }
      }
    } else if (ab.id === 'meteor_shard') {
      const dist = Math.min(195, Math.hypot(aimX - this.pl.x, aimY - this.pl.y));
      const tx = clamp(this.pl.x + Math.cos(ang) * dist, 16, WORLD_W - 16);
      const ty = clamp(this.pl.y + Math.sin(ang) * dist, 16, WORLD_H - 16);
      const isZaoriCast = trId === 'zaori_demiurge_blade';
      this.spawnVfx({ kind: 'meteor_drop', x: tx, y: ty, angle: 0, radius: 74, color: '#ff9b52', life: 0.72, maxLife: 0.72 });
      window.setTimeout(() => {
        if (this.mode !== 'play') return;
        this.spawnDecal({ kind: 'scorch', x: tx, y: ty, radius: 52, angle: Math.random() * 6, color: isZaoriCast ? '#c85cff' : '#ff6a26', life: 14, maxLife: 14 });
        if (isZaoriCast) {
          this.spawnVfx({ kind: 'demiurge_aura', x: tx, y: ty, angle: 0, radius: 74, color: '#12071d', secondary: '#c85cff', life: 0.45, maxLife: 0.45, style: 'demiurge' });
          this.spawnBurst(tx, ty, '#12071d', 14);
          this.spawnBurst(tx, ty, '#c85cff', 14);
        } else {
          this.spawnBurst(tx, ty, '#ff8833', 26);
        }
        this.audio.sfxExplosion(tx - this.pl.x, dist);
        this.shake(0.32, 5.2);
        for (const en of [...this.enemies]) {
          if (Math.hypot(en.x - tx, en.y - ty) <= 80 + en.size * 0.5) {
            this.damageEnemy(en, stats.spellPower * 1.85 * dmgMult);
            en.burnTimer = Math.max(en.burnTimer, 3.0);
          }
        }
      }, 420);
    } else if (ab.id === 'glacial_lance') {
      for (let i = -1; i <= 1; i++) {
        const a = ang + i * 0.14;
        this.projectiles.push({
          id: eid('pr'),
          fromPlayer: true,
          x: this.pl.x,
          y: this.pl.y,
          vx: Math.cos(a) * 290,
          vy: Math.sin(a) * 290,
          radius: 4.5,
          damage: stats.spellPower * 0.7 * dmgMult,
          color: '#8ce6ff',
          life: 0.85,
          maxLife: 0.85,
          status: 'slow',
          kind: 'frost',
        });
      }
      this.spawnBurst(this.pl.x + Math.cos(ang) * 10, this.pl.y + Math.sin(ang) * 10, '#8ce6ff', 8);
    } else if (ab.id === 'void_nova') {
      this.spawnVfx({ kind: 'war_cry', x: this.pl.x, y: this.pl.y, angle: 0, radius: 90, color: '#cf7aff', life: 0.56, maxLife: 0.56 });
      this.spawnRing(this.pl.x, this.pl.y, 92, '#cf7aff', 0.55);
      this.spawnDecal({ kind: 'rune', x: this.pl.x, y: this.pl.y, radius: 48, angle: Math.random() * 6, color: '#cf7aff', life: 10, maxLife: 10 });
      this.audio.sfxExplosion(0, 0);
      this.shake(0.24, 4.2);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 92 + en.size * 0.5) {
          this.damageEnemy(en, stats.spellPower * 1.4 * dmgMult);
          en.stunTimer = Math.max(en.stunTimer, 0.9);
        }
      }
    }
    // --- ROGUE ---
    else if (ab.id === 'shadowstep') {
      this.pl.dashTimer = 0.22;
      this.pl.dashVx = Math.cos(ang) * 530;
      this.pl.dashVy = Math.sin(ang) * 530;
      this.pl.dashHitIds.clear();
      this.pl.dashDmg = stats.damage * 1.15 * dmgMult;
      this.pl.afterimageTimer = 0;
      this.pl.path = [];
      this.spawnBurst(this.pl.x, this.pl.y, '#8f72e0', 10);
    } else if (ab.id === 'poison_fan') {
      for (let i = -2; i <= 2; i++) {
        const a = ang + i * 0.17;
        this.projectiles.push({
          id: eid('pr'),
          fromPlayer: true,
          x: this.pl.x,
          y: this.pl.y,
          vx: Math.cos(a) * 265,
          vy: Math.sin(a) * 265,
          radius: 4,
          damage: (stats.damage * 0.55 + stats.spellPower * 0.25) * dmgMult,
          color: '#5ec97e',
          life: 0.62,
          maxLife: 0.62,
          status: 'poison',
          kind: 'dagger',
        });
      }
    } else if (ab.id === 'smoke_veil') {
      this.pl.smokeVeilTimer = 3.5;
      this.spawnVfx({ kind: 'smoke_cloud', x: this.pl.x, y: this.pl.y, angle: 0, radius: 52, color: '#9ea6b8', life: 0.72, maxLife: 0.72 });
      this.spawnText(this.pl.x, this.pl.y - 18, 'SMOKE VEIL', '#d0d5e0');
    } else if (ab.id === 'execute') {
      let target: Enemy | null = null;
      let best = 135;
      for (const en of this.enemies) {
        const d = Math.hypot(en.x - this.pl.x, en.y - this.pl.y);
        if (d < best) {
          best = d;
          target = en;
        }
      }
      if (!target) {
        this.showToast('No enemy within Execute range', '#b4afa8');
        this.pl.mana += effCost;
        this.abilityCooldowns[index] = 0;
        return;
      }
      const startX = this.pl.x;
      const startY = this.pl.y;
      const bx = target.x - Math.sign(target.x - this.pl.x || 1) * 14;
      if (isWorldWalkable(this.dungeon, bx, target.y)) {
        this.pl.x = bx;
        this.pl.y = target.y;
      }
      this.maybeRevealFog(8);
      this.spawnVfx({ kind: 'blink_tether', x: startX, y: startY, x2: target.x, y2: target.y, angle: 0, radius: 14, color: '#d93850', life: 0.28, maxLife: 0.28 });
      this.spawnVfx({ kind: 'execute_x', x: target.x, y: target.y, angle: 0, radius: 24, color: '#d93850', life: 0.36, maxLife: 0.36 });
      const lowHp = target.hp / target.maxHp <= 0.4;
      const dmg = stats.damage * (lowHp ? 2.45 : 1.65) * dmgMult;
      this.shake(0.18, 3.5);
      this.damageEnemy(target, dmg, lowHp);
    } else if (ab.id === 'venom_spiral') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + ang;
        this.projectiles.push({
          id: eid('pr'),
          fromPlayer: true,
          x: this.pl.x,
          y: this.pl.y,
          vx: Math.cos(a) * 235,
          vy: Math.sin(a) * 235,
          radius: 4,
          damage: (stats.damage * 0.5 + stats.spellPower * 0.3) * dmgMult,
          color: '#6ee07f',
          life: 0.6,
          maxLife: 0.6,
          status: 'poison',
          kind: 'dagger',
        });
      }
      this.spawnRing(this.pl.x, this.pl.y, 44, '#6ee07f', 0.38);
    } else if (ab.id === 'phantom_flurry') {
      this.spawnVfx({ kind: 'whirlwind', x: this.pl.x, y: this.pl.y, angle: ang, radius: 74, color: '#c48aff', life: 0.44, maxLife: 0.44 });
      this.spawnBurst(this.pl.x, this.pl.y, '#c48aff', 22);
      this.shake(0.24, 4.0);
      let drained = 0;
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 84 + en.size * 0.5) {
          this.spawnVfx({ kind: 'execute_x', x: en.x, y: en.y, angle: ang, radius: 20, color: '#c48aff', life: 0.28, maxLife: 0.28 });
          this.damageEnemy(en, stats.damage * 1.55 * dmgMult);
          drained += Math.round(stats.damage * 0.25);
        }
      }
      if (drained > 0) {
        this.pl.hp = Math.min(stats.maxHp, this.pl.hp + drained);
        this.pl.healFlash = 0.28;
        this.spawnText(this.pl.x, this.pl.y - 18, `+${drained} HP`, '#c48aff');
      }
    }
    // --- NEW WEAPON-SPECIFIC SIGNATURE SKILLS (Patch 0.06) ---
    else if (ab.id === 'cleaving_arc') {
      this.spawnVfx({ kind: 'sword_slash', x: this.pl.x, y: this.pl.y, angle: ang, radius: 56, color: '#ff9452', life: 0.3, maxLife: 0.3 });
      this.shake(0.16, 2.8);
      for (const en of [...this.enemies]) {
        const dx = en.x - this.pl.x;
        const dy = en.y - this.pl.y;
        const d = Math.hypot(dx, dy);
        if (d <= 62 + en.size * 0.5) {
          const dot = (dx * Math.cos(ang) + dy * Math.sin(ang)) / Math.max(1, d);
          if (dot > -0.25 || d < 22) {
            this.damageEnemy(en, stats.damage * 1.2 * dmgMult);
            if (!en.isBoss && this.dungeon) {
              const kx = en.x + Math.cos(ang) * 14;
              const ky = en.y + Math.sin(ang) * 14;
              if (isWorldWalkable(this.dungeon, kx, ky)) { en.x = kx; en.y = ky; }
            }
          }
        }
      }
    } else if (ab.id === 'execution_swing') {
      const tx = this.pl.x + Math.cos(ang) * 28;
      const ty = this.pl.y + Math.sin(ang) * 28;
      this.spawnVfx({ kind: 'execute_x', x: tx, y: ty, angle: ang, radius: 42, color: '#ff5c5c', life: 0.36, maxLife: 0.36 });
      this.shake(0.24, 4.2);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - tx, en.y - ty) <= 48 + en.size * 0.5) {
          const low = en.hp / en.maxHp <= 0.45;
          this.damageEnemy(en, stats.damage * (low ? 2.15 : 1.65) * dmgMult, low);
        }
      }
    } else if (ab.id === 'blade_rend') {
      this.spawnVfx({ kind: 'dagger_cross', x: this.pl.x + Math.cos(ang) * 22, y: this.pl.y + Math.sin(ang) * 22, angle: ang, radius: 32, color: '#f5b867', life: 0.24, maxLife: 0.24 });
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - (this.pl.x + Math.cos(ang) * 22), en.y - (this.pl.y + Math.sin(ang) * 22)) <= 36 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.05 * dmgMult);
          en.burnTimer = Math.max(en.burnTimer, 2.8);
          this.spawnText(en.x, en.y - 16, 'BLEED', '#ff6e7a');
        }
      }
    } else if (ab.id === 'blade_riposte') {
      const heal = Math.round(stats.maxHp * 0.07);
      this.pl.hp = Math.min(stats.maxHp, this.pl.hp + heal);
      this.pl.healFlash = 0.28;
      this.spawnVfx({ kind: 'shield_bash', x: this.pl.x, y: this.pl.y, angle: ang, radius: 42, color: '#e6d68a', life: 0.3, maxLife: 0.3 });
      this.spawnRing(this.pl.x, this.pl.y, 44, '#e6d68a', 0.3);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 50 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.05 * dmgMult);
        }
      }
      this.spawnText(this.pl.x, this.pl.y - 18, `RIPOSTE +${heal}`, '#e6d68a');
    } else if (ab.id === 'tempest_slash') {
      this.spawnVfx({ kind: 'whirlwind', x: this.pl.x, y: this.pl.y, angle: ang, radius: 60, color: '#ffcf70', life: 0.38, maxLife: 0.38 });
      this.shake(0.18, 3.0);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 66 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.35 * dmgMult, Math.random() < 0.3);
        }
      }
    } else if (ab.id === 'impale_lunge') {
      this.spawnVfx({ kind: 'spear_thrust', x: this.pl.x, y: this.pl.y, angle: ang, radius: 62, color: '#7cc8ff', life: 0.28, maxLife: 0.28 });
      for (const en of [...this.enemies]) {
        const dx = en.x - this.pl.x;
        const dy = en.y - this.pl.y;
        const proj = dx * Math.cos(ang) + dy * Math.sin(ang);
        const perp = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
        if (proj >= -4 && proj <= 76 + en.size * 0.5 && perp <= 18 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.15 * dmgMult);
        }
      }
    } else if (ab.id === 'halberd_sweep') {
      this.spawnVfx({ kind: 'whirlwind', x: this.pl.x, y: this.pl.y, angle: ang, radius: 64, color: '#ffd98a', life: 0.34, maxLife: 0.34 });
      this.shake(0.18, 3.2);
      for (const en of [...this.enemies]) {
        const d = Math.hypot(en.x - this.pl.x, en.y - this.pl.y);
        if (d <= 70 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.3 * dmgMult);
          if (!en.isBoss && this.dungeon) {
            const ka = Math.atan2(en.y - this.pl.y, en.x - this.pl.x);
            const kx = en.x + Math.cos(ka) * 18;
            const ky = en.y + Math.sin(ka) * 18;
            if (isWorldWalkable(this.dungeon, kx, ky)) { en.x = kx; en.y = ky; }
          }
        }
      }
    } else if (ab.id === 'vault_thrust') {
      const dist = Math.min(110, Math.max(40, Math.hypot(aimX - this.pl.x, aimY - this.pl.y)));
      for (let d = dist; d >= 16; d -= 8) {
        const nx = this.pl.x + Math.cos(ang) * d;
        const ny = this.pl.y + Math.sin(ang) * d;
        if (this.dungeon && isWorldWalkable(this.dungeon, nx, ny)) {
          this.pl.x = nx;
          this.pl.y = ny;
          break;
        }
      }
      this.pl.path = [];
      this.maybeRevealFog(8);
      this.spawnVfx({ kind: 'earthsplitter', x: this.pl.x, y: this.pl.y, angle: ang, radius: 54, color: '#8ae0ff', life: 0.42, maxLife: 0.42 });
      this.shake(0.2, 3.4);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 58 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.4 * dmgMult);
        }
      }
    } else if (ab.id === 'phalanx_ring') {
      this.spawnRing(this.pl.x, this.pl.y, 70, '#a8dcff', 0.44);
      this.spawnVfx({ kind: 'whirlwind', x: this.pl.x, y: this.pl.y, angle: ang, radius: 66, color: '#a8dcff', life: 0.42, maxLife: 0.42 });
      this.shake(0.22, 3.6);
      for (const en of [...this.enemies]) {
        const d = Math.hypot(en.x - this.pl.x, en.y - this.pl.y);
        if (d <= 72 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.15 * dmgMult);
          en.stunTimer = Math.max(en.stunTimer, 0.9);
          if (!en.isBoss && this.dungeon) {
            const ka = Math.atan2(en.y - this.pl.y, en.x - this.pl.x);
            const kx = en.x + Math.cos(ka) * 26;
            const ky = en.y + Math.sin(ka) * 26;
            if (isWorldWalkable(this.dungeon, kx, ky)) { en.x = kx; en.y = ky; }
          }
        }
      }
    } else if (ab.id === 'crushing_blow') {
      const tx = this.pl.x + Math.cos(ang) * 24;
      const ty = this.pl.y + Math.sin(ang) * 24;
      this.spawnVfx({ kind: 'mace_slam', x: tx, y: ty, angle: ang, radius: 42, color: '#f2a452', life: 0.32, maxLife: 0.32 });
      this.shake(0.18, 3.2);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - tx, en.y - ty) <= 44 + en.size * 0.5) {
          this.damageEnemy(en, (stats.damage * 1.2 + en.armor * 0.35) * dmgMult);
          if (!en.isBoss) en.stunTimer = Math.max(en.stunTimer, 0.9);
        }
      }
    } else if (ab.id === 'concussive_slam') {
      this.spawnVfx({ kind: 'earthsplitter', x: this.pl.x, y: this.pl.y, angle: 0, radius: 64, color: '#e3b859', life: 0.48, maxLife: 0.48 });
      this.shake(0.26, 4.2);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 68 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.25 * dmgMult);
          en.stunTimer = Math.max(en.stunTimer, 1.4);
          this.spawnText(en.x, en.y - 16, 'STUN', '#f2d479');
        }
      }
    } else if (ab.id === 'aether_spark') {
      for (let i = -1; i <= 1; i++) {
        const a = ang + i * 0.16;
        this.projectiles.push({
          id: eid('pr'),
          fromPlayer: true,
          x: this.pl.x,
          y: this.pl.y,
          vx: Math.cos(a) * 310,
          vy: Math.sin(a) * 310,
          radius: 4.5,
          damage: stats.spellPower * 0.65 * dmgMult,
          color: '#ffe066',
          life: 0.78,
          maxLife: 0.78,
          kind: 'bolt',
        });
      }
    } else if (ab.id === 'piercing_shot') {
      this.audio.sfxBowShot();
      this.projectiles.push({
        id: eid('pr'),
        fromPlayer: true,
        x: this.pl.x,
        y: this.pl.y,
        vx: Math.cos(ang) * 340,
        vy: Math.sin(ang) * 340,
        radius: 5,
        damage: stats.damage * 1.25 * dmgMult,
        color: '#f2d38a',
        life: 0.95,
        maxLife: 0.95,
        aoe: 20,
        kind: 'arrow',
      });
    } else if (ab.id === 'volley_fan') {
      this.audio.sfxBowShot();
      for (let i = -2; i <= 2; i++) {
        const a = ang + i * 0.13;
        this.projectiles.push({
          id: eid('pr'),
          fromPlayer: true,
          x: this.pl.x,
          y: this.pl.y,
          vx: Math.cos(a) * 285,
          vy: Math.sin(a) * 285,
          radius: 4,
          damage: stats.damage * 0.6 * dmgMult,
          color: '#a4e386',
          life: 0.76,
          maxLife: 0.76,
          kind: 'arrow',
        });
      }
    } else if (ab.id === 'frost_arrow') {
      this.audio.sfxBowShot();
      this.projectiles.push({
        id: eid('pr'),
        fromPlayer: true,
        x: this.pl.x,
        y: this.pl.y,
        vx: Math.cos(ang) * 300,
        vy: Math.sin(ang) * 300,
        radius: 5,
        damage: stats.damage * 1.05 * dmgMult,
        color: '#78e0ff',
        life: 0.9,
        maxLife: 0.9,
        aoe: 48,
        status: 'slow',
        kind: 'frost',
      });
    } else if (ab.id === 'rain_of_arrows') {
      const dist = Math.min(185, Math.hypot(aimX - this.pl.x, aimY - this.pl.y));
      const tx = clamp(this.pl.x + Math.cos(ang) * dist, 16, WORLD_W - 16);
      const ty = clamp(this.pl.y + Math.sin(ang) * dist, 16, WORLD_H - 16);
      const isZaoriCast = trId === 'zaori_demiurge_blade';
      this.spawnRing(tx, ty, 72, '#ffd978', 0.65);
      this.audio.sfxBowShot();
      window.setTimeout(() => {
        if (this.mode !== 'play') return;
        if (isZaoriCast) {
          this.spawnVfx({ kind: 'demiurge_aura', x: tx, y: ty, angle: 0, radius: 72, color: '#12071d', secondary: '#c85cff', life: 0.42, maxLife: 0.42, style: 'demiurge' });
          this.spawnBurst(tx, ty, '#12071d', 12);
          this.spawnBurst(tx, ty, '#c85cff', 12);
        } else {
          this.spawnBurst(tx, ty, '#ffd978', 22);
        }
        this.shake(0.22, 3.6);
        for (const en of [...this.enemies]) {
          if (Math.hypot(en.x - tx, en.y - ty) <= 76 + en.size * 0.5) {
            this.damageEnemy(en, stats.damage * 1.6 * dmgMult);
          }
        }
      }, 320);
    } else if (ab.id === 'heavy_bolt') {
      this.audio.sfxBowShot();
      this.projectiles.push({
        id: eid('pr'),
        fromPlayer: true,
        x: this.pl.x,
        y: this.pl.y,
        vx: Math.cos(ang) * 355,
        vy: Math.sin(ang) * 355,
        radius: 5.5,
        damage: stats.damage * 1.4 * dmgMult,
        color: '#f2b866',
        life: 0.95,
        maxLife: 0.95,
        kind: 'arrow',
      });
    } else if (ab.id === 'shrapnel_blast') {
      this.audio.sfxBowShot();
      for (let i = -3; i <= 3; i++) {
        const a = ang + i * 0.095;
        this.projectiles.push({
          id: eid('pr'),
          fromPlayer: true,
          x: this.pl.x,
          y: this.pl.y,
          vx: Math.cos(a) * 290,
          vy: Math.sin(a) * 290,
          radius: 3.5,
          damage: stats.damage * 0.45 * dmgMult,
          color: '#ff9652',
          life: 0.42,
          maxLife: 0.42,
          kind: 'arrow',
        });
      }
    } else if (ab.id === 'siege_bolt') {
      this.audio.sfxBowShot();
      this.projectiles.push({
        id: eid('pr'),
        fromPlayer: true,
        x: this.pl.x,
        y: this.pl.y,
        vx: Math.cos(ang) * 290,
        vy: Math.sin(ang) * 290,
        radius: 6,
        damage: stats.damage * 1.75 * dmgMult,
        color: '#ff7842',
        life: 0.95,
        maxLife: 0.95,
        aoe: 56,
        status: 'burn',
        kind: 'fireball',
      });
    } else if (ab.id === 'bastion_slam') {
      const tx = this.pl.x + Math.cos(ang) * 24;
      const ty = this.pl.y + Math.sin(ang) * 24;
      this.spawnVfx({ kind: 'shield_bash', x: this.pl.x, y: this.pl.y, angle: ang, radius: 52, color: '#f2d479', life: 0.38, maxLife: 0.38 });
      this.shake(0.24, 4.0);
      const baseDmg = (stats.damage * 1.15 + stats.armor * 1.25) * dmgMult;
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - tx, en.y - ty) <= 58 + en.size * 0.5) {
          this.damageEnemy(en, baseDmg);
          en.stunTimer = Math.max(en.stunTimer, 1.3);
        }
      }
    } else if (ab.id === 'fortress_pulse') {
      const heal = Math.round(stats.maxHp * 0.12);
      this.pl.hp = Math.min(stats.maxHp, this.pl.hp + heal);
      this.pl.healFlash = 0.35;
      this.spawnRing(this.pl.x, this.pl.y, 76, '#a8c8ff', 0.48);
      this.shake(0.2, 3.2);
      const baseDmg = (stats.damage * 0.9 + stats.armor * 1.15) * dmgMult;
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 78 + en.size * 0.5) {
          this.damageEnemy(en, baseDmg);
          en.stunTimer = Math.max(en.stunTimer, 1.0);
        }
      }
      this.spawnText(this.pl.x, this.pl.y - 18, `FORTRESS +${heal}`, '#a8c8ff', true);
    } else if (ab.id === 'iron_palm') {
      const tx = this.pl.x + Math.cos(ang) * 20;
      const ty = this.pl.y + Math.sin(ang) * 20;
      this.audio.sfxPunch(0, 0);
      this.spawnVfx({ kind: 'fist_punch', x: tx, y: ty, angle: ang, radius: 28, color: '#ffd994', life: 0.24, maxLife: 0.24 });
      this.spawnVfx({ kind: 'impact_star', x: tx, y: ty, angle: ang, radius: 18, color: '#ffe5a8', life: 0.2, maxLife: 0.2 });
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - tx, en.y - ty) <= 34 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.15 * dmgMult);
          if (!en.isBoss && this.dungeon) {
            const kx = en.x + Math.cos(ang) * 20;
            const ky = en.y + Math.sin(ang) * 20;
            if (isWorldWalkable(this.dungeon, kx, ky)) { en.x = kx; en.y = ky; }
          }
        }
      }
    } else if (ab.id === 'rapid_flurry') {
      this.audio.sfxPunch(0, 0);
      this.spawnVfx({ kind: 'whirlwind', x: this.pl.x, y: this.pl.y, angle: ang, radius: 46, color: '#ffbe70', life: 0.34, maxLife: 0.34 });
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 52 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.25 * dmgMult);
        }
      }
    } else if (ab.id === 'chi_dash') {
      this.pl.dashTimer = 0.2;
      this.pl.dashVx = Math.cos(ang) * 510;
      this.pl.dashVy = Math.sin(ang) * 510;
      this.pl.dashHitIds.clear();
      this.pl.dashDmg = stats.damage * 1.15 * dmgMult;
      this.pl.afterimageTimer = 0;
      this.pl.path = [];
      this.spawnBurst(this.pl.x, this.pl.y, '#7ee6d6', 12);
    } else if (ab.id === 'ground_stomp') {
      this.spawnVfx({ kind: 'earthsplitter', x: this.pl.x, y: this.pl.y, angle: 0, radius: 62, color: '#f2a452', life: 0.45, maxLife: 0.45 });
      this.shake(0.24, 4.0);
      for (const en of [...this.enemies]) {
        if (Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= 66 + en.size * 0.5) {
          this.damageEnemy(en, stats.damage * 1.35 * dmgMult);
          en.stunTimer = Math.max(en.stunTimer, 1.0);
        }
      }
    }
    } finally {
      this.castingSkillVfx = false;
    }

    // Zaori's Demiurge Blade: turn all skill projectiles blackish with purple outline aura
    if (trId === 'zaori_demiurge_blade' && this.projectiles.length > prevProjLen) {
      for (let i = prevProjLen; i < this.projectiles.length; i++) {
        this.projectiles[i].color = '#c45cff';
        this.projectiles[i].kind = 'void';
      }
    }

    this.emit();
  }

  private getEffectiveAttackRange(): { range: number; isRanged: boolean } {
    const mode = getEffectiveCombatMode(this.classId, this.equipped);
    const weapon = this.equipped.weapon;
    const bonus = weapon?.attackRangeBonus ?? 0;
    if (mode === 'ranged') {
      const base = weapon?.weaponType === 'bow' || weapon?.weaponType === 'crossbow' ? 172 : 158;
      return { range: base + bonus, isRanged: true };
    }
    if (mode === 'unarmed') {
      return { range: 22, isRanged: false };
    }
    if (mode === 'shield_bash') {
      return { range: 28 + bonus, isRanged: false };
    }
    return { range: 28 + bonus, isRanged: false };
  }

  private performBasicAttack(en: Enemy): void {
    const cls = CLASSES[this.classId];
    const stats = this.getStats();
    const weapon = this.equipped.weapon;
    const mode = getEffectiveCombatMode(this.classId, this.equipped);
    const sock = getWeaponSocketModifiers(weapon);
    const elemCol = sock.element ? ELEMENT_META[sock.element].color : null;
    const dual = isDualWielding(this.equipped);
    this.pl.attackTimer = 1 / stats.attackSpeed;
    this.pl.facing = en.x >= this.pl.x ? 1 : -1;

    const ang = Math.atan2(en.y - this.pl.y, en.x - this.pl.x);
    this.pl.attackLunge = mode === 'ranged' ? 0.08 : 0.14;
    this.pl.lungeAngle = ang;
    this.pl.attackAnimTimer = mode === 'unarmed' ? 0.18 : 0.26;
    this.pl.attackAnimDur = mode === 'unarmed' ? 0.18 : 0.26;

    if (mode === 'ranged' && weapon) {
      const isBow = weapon.weaponType === 'bow' || weapon.weaponType === 'crossbow';
      if (isBow) {
        this.audio.sfxBowShot();
        const projCol = elemCol ?? '#f2d38a';
        const spd = weapon.weaponType === 'crossbow' ? 295 : 270;
        const dmg = stats.damage * (weapon.weaponType === 'crossbow' ? 1.12 : 0.98);
        this.spawnVfx({
          kind: 'muzzle_flash',
          x: this.pl.x + Math.cos(ang) * 8,
          y: this.pl.y + Math.sin(ang) * 8,
          angle: ang,
          radius: 8,
          color: projCol,
          life: 0.12,
          maxLife: 0.12,
        });
        this.projectiles.push({
          id: eid('pr'),
          fromPlayer: true,
          x: this.pl.x,
          y: this.pl.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 4,
          damage: dmg,
          color: projCol,
          life: 0.78,
          maxLife: 0.78,
          kind: 'arrow',
        });
      } else {
        this.audio.sfxCast();
        const projCol = elemCol ?? cls.projectileColor;
        const dmg = Math.max(stats.spellPower * 0.92 + stats.damage * 0.35, stats.damage * 0.92);
        this.spawnVfx({
          kind: 'muzzle_flash',
          x: this.pl.x + Math.cos(ang) * 8,
          y: this.pl.y + Math.sin(ang) * 8,
          angle: ang,
          radius: 10,
          color: projCol,
          life: 0.16,
          maxLife: 0.16,
        });
        this.projectiles.push({
          id: eid('pr'),
          fromPlayer: true,
          x: this.pl.x,
          y: this.pl.y,
          vx: Math.cos(ang) * 265,
          vy: Math.sin(ang) * 265,
          radius: 4,
          damage: dmg,
          color: projCol,
          life: 0.74,
          maxLife: 0.74,
          kind: sock.element === 'fire' ? 'fireball' : sock.element === 'frost' ? 'frost' : 'bolt',
        });
      }
    } else if (mode === 'unarmed') {
      // Bare-knuckle Fists Brawl!
      this.pl.attackTimer = 1 / (stats.attackSpeed * 1.12);
      this.audio.sfxPunch(0, 0);
      this.spawnVfx({
        kind: 'fist_punch',
        x: this.pl.x + Math.cos(ang) * 8,
        y: this.pl.y + Math.sin(ang) * 8,
        angle: ang,
        radius: 18,
        color: '#ffd994',
        life: 0.18,
        maxLife: 0.18,
      });
      this.damageEnemy(en, stats.damage);
      const kbX = en.x + Math.cos(ang) * 6;
      const kbY = en.y + Math.sin(ang) * 6;
      if (this.dungeon && isWorldWalkable(this.dungeon, kbX, kbY) && !en.isBoss) {
        en.x = kbX;
        en.y = kbY;
      }
    } else if (mode === 'shield_bash') {
      // Light or Heavy Shield equipped in main hand => Shield Bash offensive strike!
      const isHeavy = isHeavyShield(weapon);
      this.audio.sfxAttack(0, 0, 'sword');
      this.spawnVfx({
        kind: 'shield_bash',
        x: this.pl.x + Math.cos(ang) * 6,
        y: this.pl.y + Math.sin(ang) * 6,
        angle: ang,
        radius: isHeavy ? 30 : 24,
        color: elemCol ?? (isHeavy ? '#ffd480' : '#f2c86b'),
        life: isHeavy ? 0.28 : 0.24,
        maxLife: isHeavy ? 0.28 : 0.24,
      });
      this.spawnVfx({
        kind: 'impact_star',
        x: en.x,
        y: en.y - 4,
        angle: ang,
        radius: isHeavy ? 14 : 11,
        color: elemCol ?? '#ffe28f',
        life: 0.16,
        maxLife: 0.16,
      });
      this.damageEnemy(en, stats.damage * (isHeavy ? 1.15 : 1.05));
      if (isHeavy) {
        for (const other of [...this.enemies]) {
          if (other.id !== en.id && Math.hypot(other.x - en.x, other.y - en.y) < 34) {
            this.damageEnemy(other, stats.damage * 0.55);
          }
        }
      }
      const pushDist = isHeavy ? 18 : 14;
      const kbX = en.x + Math.cos(ang) * pushDist;
      const kbY = en.y + Math.sin(ang) * pushDist;
      if (this.dungeon && isWorldWalkable(this.dungeon, kbX, kbY) && !en.isBoss) {
        en.x = kbX;
        en.y = kbY;
      }
      if (Math.random() < (weapon?.stunChance ?? (isHeavy ? 0.32 : 0.26)) && !en.isBoss) {
        en.stunTimer = Math.max(en.stunTimer, isHeavy ? 1.05 : 0.9);
        this.spawnText(en.x, en.y - 22, isHeavy ? 'HEAVY BASH STUN!' : 'BASH STUN!', '#f2c86b');
      }
    } else if (weapon?.weaponType === 'dagger' || weapon?.weaponType === 'sabre' || (this.classId === 'rogue' && !isRangedWeapon(weapon) && weapon?.weaponType !== 'mace' && weapon?.weaponType !== 'spear' && weapon?.weaponType !== 'halberd' && weapon?.weaponType !== 'zweihander')) {
      this.audio.sfxAttack(0, 0, 'dagger');
      this.spawnVfx({
        kind: 'dagger_cross',
        x: en.x,
        y: en.y,
        angle: ang,
        radius: dual ? 21 : 16,
        color: elemCol ?? (dual ? '#ffd87a' : '#5ec97e'),
        life: 0.22,
        maxLife: 0.22,
      });
      this.damageEnemy(en, stats.damage);
      if (dual) {
        this.spawnVfx({
          kind: 'dagger_cross',
          x: en.x,
          y: en.y,
          angle: ang + Math.PI * 0.5,
          radius: 19,
          color: '#d9ecff',
          life: 0.18,
          maxLife: 0.18,
        });
        this.damageEnemy(en, stats.damage * 0.34);
      }
    } else if (weapon?.weaponType === 'spear' || weapon?.weaponType === 'halberd') {
      this.audio.sfxAttack(0, 0, 'sword');
      const isKhan = weapon.transcendentId === 'khan_warhammer';
      const reachRadius = 28 + (weapon?.attackRangeBonus ?? 0) * 0.75;
      this.spawnVfx({
        kind: 'spear_thrust',
        x: this.pl.x,
        y: this.pl.y,
        angle: ang,
        radius: reachRadius,
        color: isKhan ? '#d92647' : elemCol ?? (weapon.weaponType === 'halberd' ? '#ffd98a' : '#a8dcff'),
        life: 0.22,
        maxLife: 0.22,
      });
      if (weapon.weaponType === 'halberd') {
        this.spawnVfx({
          kind: isKhan ? 'mace_slam' : 'sword_slash',
          x: isKhan ? en.x : this.pl.x,
          y: isKhan ? en.y + 2 : this.pl.y,
          angle: ang,
          radius: isKhan ? 34 : reachRadius * 0.85,
          color: isKhan ? '#c91435' : elemCol ?? '#ffe29e',
          secondary: isKhan ? '#ff5270' : '#d9e6ff',
          life: 0.26,
          maxLife: 0.26,
        });
      }
      this.damageEnemy(en, stats.damage);
      if (weapon?.cleave !== false) {
        const cleaveRad = weapon.weaponType === 'halberd' ? 42 : 28;
        for (const other of [...this.enemies]) {
          if (other.id !== en.id && Math.hypot(other.x - en.x, other.y - en.y) < cleaveRad) {
            this.damageEnemy(other, stats.damage * 0.55);
          }
        }
      }
    } else if (weapon?.weaponType === 'mace') {
      this.audio.sfxAttack(0, 0, 'sword');
      const isClub = weapon.transcendentId === 'club_and_spades';
      let isThirdBash = false;
      if (isClub) {
        this.clubComboCount = (this.clubComboCount % 3) + 1;
        isThirdBash = this.clubComboCount === 3;
        this.spawnVfx({
          kind: 'lightning_arc',
          x: this.pl.x,
          y: this.pl.y - 4,
          x2: en.x,
          y2: en.y - 4,
          angle: ang,
          radius: isThirdBash ? 36 : 20,
          color: isThirdBash ? '#ffe96b' : '#5ecbff',
          life: isThirdBash ? 0.34 : 0.22,
          maxLife: isThirdBash ? 0.34 : 0.22,
          style: 'lightning',
        });
        this.spawnBurst(en.x, en.y, isThirdBash ? '#fff58a' : '#5ecbff', isThirdBash ? 18 : 8);
      }
      this.spawnVfx({
        kind: 'mace_slam',
        x: en.x,
        y: en.y + 2,
        angle: ang,
        radius: isThirdBash ? 46 : isClub ? 36 : 30,
        color: isClub ? (isThirdBash ? '#fff27a' : '#5ecbff') : elemCol ?? '#ffbc6b',
        life: isThirdBash ? 0.36 : 0.28,
        maxLife: isThirdBash ? 0.36 : 0.28,
        style: isClub ? 'lightning' : undefined,
      });
      this.spawnDecal({
        kind: 'crack',
        x: en.x,
        y: en.y + 3,
        radius: isThirdBash ? 24 : 14,
        angle: ang,
        color: isClub ? '#7de0ff' : elemCol ?? '#d99a3e',
        life: 6,
        maxLife: 6,
      });
      const hitMult = isThirdBash ? 2.0 : 1.0;
      if (isThirdBash) {
        this.shake(0.24, 4.2);
        this.spawnRing(en.x, en.y, 52, '#ffe96b', 0.36);
        this.spawnText(en.x, en.y - 24, 'BASH!', '#fff27a', true);
        if (!en.isBoss) en.stunTimer = Math.max(en.stunTimer, 1.15);
      }
      this.damageEnemy(en, stats.damage * hitMult);
      if (weapon?.cleave !== false) {
        const rad = isThirdBash ? 48 : isClub ? 38 : 30;
        for (const other of [...this.enemies]) {
          if (other.id !== en.id && Math.hypot(other.x - en.x, other.y - en.y) < rad) {
            this.damageEnemy(other, stats.damage * (isThirdBash ? 0.95 : 0.5));
            if (isThirdBash && !other.isBoss) other.stunTimer = Math.max(other.stunTimer, 0.85);
          }
        }
      }
    } else {
      this.audio.sfxAttack(0, 0, 'sword');
      const isZwei = weapon?.weaponType === 'zweihander';
      const isZaori = weapon?.transcendentId === 'zaori_demiurge_blade';
      const isWash = weapon?.transcendentId === 'washing_pole';
      const reachRadius = (isWash ? 34 : isZwei ? 31 : 26) + (weapon?.attackRangeBonus ?? 0) * 0.6;
      if (isWash) {
        this.spawnVfx({
          kind: 'water_wave',
          x: this.pl.x,
          y: this.pl.y,
          angle: ang,
          radius: reachRadius,
          color: '#2bc8f2',
          secondary: '#e8fcff',
          life: 0.28,
          maxLife: 0.28,
          style: 'water',
        });
        this.spawnBurst(en.x, en.y, '#72eaff', 9);
      } else if (isZaori) {
        this.spawnVfx({
          kind: 'sword_slash',
          x: this.pl.x,
          y: this.pl.y,
          angle: ang,
          radius: reachRadius + 6,
          color: '#12071d',
          secondary: '#b84dff',
          life: 0.3,
          maxLife: 0.3,
          style: 'demiurge',
        });
        this.spawnVfx({
          kind: 'demiurge_aura',
          x: en.x,
          y: en.y,
          angle: ang,
          radius: 26,
          color: '#12071d',
          secondary: '#df94ff',
          life: 0.26,
          maxLife: 0.26,
          style: 'demiurge',
        });
      } else {
        this.spawnVfx({
          kind: 'sword_slash',
          x: this.pl.x,
          y: this.pl.y,
          angle: ang,
          radius: reachRadius,
          color: elemCol ?? (isZwei ? '#ffcf6b' : '#f2b866'),
          secondary: isZwei ? '#ff7e42' : '#d6e4ff',
          life: isZwei ? 0.28 : 0.23,
          maxLife: isZwei ? 0.28 : 0.23,
        });
      }
      this.damageEnemy(en, stats.damage);
      if (dual) {
        this.spawnVfx({
          kind: 'dagger_cross',
          x: en.x,
          y: en.y,
          angle: ang,
          radius: 19,
          color: '#eef6ff',
          life: 0.19,
          maxLife: 0.19,
        });
        this.damageEnemy(en, stats.damage * 0.34);
      }
      if (weapon?.cleave !== false) {
        const cleaveRad = isWash ? 54 : isZwei ? 44 : 30;
        const cleaveMult = isZwei ? 0.75 : 0.55;
        for (const other of [...this.enemies]) {
          if (other.id !== en.id && Math.hypot(other.x - en.x, other.y - en.y) < cleaveRad) {
            this.damageEnemy(other, stats.damage * cleaveMult);
          }
        }
      }
    }
  }

  private damageEnemy(en: Enemy, rawDmg: number, forceCrit = false): void {
    if (en.hp <= 0) return;
    const stats = this.getStats();
    const weapon = this.equipped.weapon;
    const sock = getWeaponSocketModifiers(weapon);
    const executeCrit =
      !!weapon?.executeCritThreshold && en.maxHp > 0 && en.hp / en.maxHp < weapon.executeCritThreshold;
    const isCrit = forceCrit || executeCrit || Math.random() < stats.critChance;
    const pierce = weapon?.armorPierce ?? 0;
    const effArmor = en.armor * (1 - pierce);
    const reduced = Math.max(2, rawDmg - effArmor * 0.55);
    const dmg = Math.round(reduced * (isCrit ? 1.85 : 1) * (0.9 + Math.random() * 0.2));

    en.hp -= dmg;
    en.hitFlash = 0.14;
    if (!en.aggro) en.alertTimer = 0.7;
    en.aggro = true;
    en.seenByPlayer = true;
    en.lastSeenX = this.pl.x;
    en.lastSeenY = this.pl.y;

    // Khan's Warhammer: visceral blood splatter VFX & lingering crimson pool decal
    if (weapon?.transcendentId === 'khan_warhammer') {
      const hitAng = Math.atan2(en.y - this.pl.y, en.x - this.pl.x);
      this.spawnVfx({
        kind: 'blood_splatter',
        x: en.x,
        y: en.y - 2,
        angle: hitAng,
        radius: isCrit ? 34 : 24,
        color: '#c91435',
        life: 0.34,
        maxLife: 0.34,
        style: 'blood',
      });
      this.spawnDecal({
        kind: 'splatter',
        x: en.x + Math.cos(hitAng) * 5,
        y: en.y + Math.sin(hitAng) * 5,
        radius: isCrit ? 14 : 9,
        angle: hitAng,
        color: isCrit ? '#a80c29' : '#8a1026',
        life: 10,
        maxLife: 10,
      });
      this.spawnBurst(en.x, en.y, '#d9163a', isCrit ? 14 : 7);
    }

    // Club and Spades / heavy knockback bonus (wall-safe, respects bosses)
    if (weapon?.knockbackBonus && !en.isBoss && this.dungeon) {
      const kbAng = Math.atan2(en.y - this.pl.y, en.x - this.pl.x);
      const totalDist = weapon.knockbackBonus;
      const steps = 4;
      for (let s = 1; s <= steps; s++) {
        const nx = en.x + Math.cos(kbAng) * (totalDist / steps);
        const ny = en.y + Math.sin(kbAng) * (totalDist / steps);
        if (isWorldWalkable(this.dungeon, nx, ny)) {
          en.x = nx;
          en.y = ny;
        } else {
          break;
        }
      }
    }

    // Weapon Mastery XP from landing strikes with your equipped weapon (Patch 0.06)
    this.addWeaponMasteryXp(isCrit ? 3 : 2);

    // Weapon trait procs: stun (mace / zweihander / light shield) & bleed (sabre / falchion / dagger)
    if (weapon?.stunChance && Math.random() < weapon.stunChance && !en.isBoss && en.stunTimer <= 0) {
      en.stunTimer = Math.max(en.stunTimer, 0.72);
      this.spawnText(en.x, en.y - 20, 'STUN', '#f5c762');
    }
    if (weapon?.bleedChance && Math.random() < weapon.bleedChance) {
      en.burnTimer = Math.max(en.burnTimer, 1.9);
      if (Math.random() < 0.35) this.spawnText(en.x, en.y - 18, 'BLEED', '#ff6e7a');
    }

    // Socket 1 elemental imbuement proc!
    if (sock.element) {
      if (sock.element === 'fire') en.burnTimer = Math.max(en.burnTimer, 2.2);
      else if (sock.element === 'frost') en.slowTimer = Math.max(en.slowTimer, 2.2);
      else if (sock.element === 'venom') en.poisonTimer = Math.max(en.poisonTimer, 2.6);
      else if (sock.element === 'lightning' && Math.random() < 0.24) {
        en.stunTimer = Math.max(en.stunTimer, 0.75);
        this.spawnText(en.x, en.y - 20, 'ZAP', '#ffe052');
      } else if (sock.element === 'void') {
        const drain = Math.max(1, Math.round(dmg * 0.08));
        this.pl.hp = Math.min(stats.maxHp, this.pl.hp + drain);
      }
    }

    const relX = en.x - this.pl.x;
    const dist = Math.hypot(relX, en.y - this.pl.y);
    this.audio.sfxHit(isCrit, relX, dist);

    if (stats.lifesteal > 0) {
      // Upper Spire (F6+) dampens runaway lifesteal snowballing
      const post5 = Math.max(0, this.floor - 5);
      const effLs = stats.lifesteal * Math.max(0.35, 1 - post5 * 0.14);
      const steal = Math.max(1, Math.round(dmg * effLs));
      this.pl.hp = Math.min(stats.maxHp, this.pl.hp + steal);
    }

    if (this.settings.damageNumbers) {
      this.spawnText(en.x + (Math.random() - 0.5) * 10, en.y - 12, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? '#f2b84b' : '#e7e4ec', isCrit);
    }
    this.spawnBurst(en.x, en.y, sock.element ? ELEMENT_META[sock.element].color : isCrit ? '#f2b84b' : '#d9534f', isCrit ? 11 : 5);
    if (isCrit) {
      this.spawnVfx({
        kind: 'impact_star',
        x: en.x,
        y: en.y - 6,
        angle: Math.random() * Math.PI,
        radius: 15,
        color: sock.element ? ELEMENT_META[sock.element].color : '#ffd96b',
        life: 0.18,
        maxLife: 0.18,
      });
      this.shake(0.09, 2.2);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.024);
      this.gamepad.rumble('critHit');
    } else {
      this.gamepad.rumble('lightHit');
    }

    if (en.hp <= 0) {
      this.handleEnemyDeath(en);
    }
  }

  private getTemplateById(id: string): EnemyTemplate {
    if (id === 'mimic') return MIMIC_TEMPLATE;
    if (id === 'iron_warden') return MINIBOSS_TEMPLATE;
    if (id === 'obsidian_archon') return BOSS_TEMPLATE;
    return ENEMY_TEMPLATES.find((t) => t.id === id) ?? ENEMY_TEMPLATES[0];
  }

  private handleEnemyDeath(en: Enemy): void {
    const idx = this.enemies.findIndex((e) => e.id === en.id);
    if (idx !== -1) this.enemies.splice(idx, 1);
    if (this.pl.targetEnemyId === en.id) this.pl.targetEnemyId = null;

    this.floorKills++;
    this.totalKills++;
    if (!en.isMimic && en.xp > 0) {
      this.addXp(en.xp);
      const mBonus = en.isBoss ? 65 : en.isMiniBoss ? 42 : 10 + this.floor * 2;
      this.addWeaponMasteryXp(mBonus);
    }
    this.updateQuestProgress('kill_enemies', 1);
    if (en.isMiniBoss) this.updateQuestProgress('kill_miniboss', 1);
    if (en.isBoss) this.updateQuestProgress('kill_boss', 1);

    // Progress Patch 0.02 floor objectives (no need to kill all NPCs on the floor!)
    this.updateFloorObjectives('kill_any', 1);
    this.updateFloorObjectives('kill_type', 1, en.templateId);
    if (en.isBoss || en.isMiniBoss) this.updateFloorObjectives('kill_boss', 1);
    // Defeating Heilbrynn the Damned immediately completes the demo run
    if (en.isBoss && this.floor === BOSS_FLOOR && this.mode !== 'victory') {
      this.openFloorClearSummary();
    }

    const relX = en.x - this.pl.x;
    const dist = Math.hypot(relX, en.y - this.pl.y);
    this.audio.sfxEnemyDie(relX, dist);
    if (en.isBoss || en.isMiniBoss) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
      this.shake(0.32, 4.4);
      this.gamepad.rumble('bossKill');
    } else {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.014);
      this.gamepad.rumble('kill');
    }
    const deathCol = en.isBoss
      ? '#df69ff'
      : en.isMiniBoss
      ? '#ff7e3a'
      : en.templateId === 'slime' || en.templateId === 'plague_doctor' || en.templateId === 'spore_cap'
      ? '#5ec97e'
      : en.templateId === 'frost_lich' || en.templateId === 'wraith'
      ? '#67d1ff'
      : '#d9485f';
    this.spawnBurst(en.x, en.y, deathCol, en.isBoss ? 36 : 14);
    this.spawnVfx({
      kind: en.templateId === 'frost_lich' ? 'frost_nova' : en.isBoss || en.isMiniBoss ? 'war_cry' : 'mace_slam',
      x: en.x,
      y: en.y,
      angle: 0,
      radius: en.isBoss ? 68 : en.isMiniBoss ? 52 : 20,
      color: deathCol,
      life: en.isBoss ? 0.55 : 0.28,
      maxLife: en.isBoss ? 0.55 : 0.28,
    });
    this.spawnDecal({
      kind: 'splatter',
      x: en.x,
      y: en.y + 3,
      radius: 10,
      angle: Math.random() * 6,
      color: en.templateId === 'slime' ? '#3b824d' : en.isBoss ? '#6d2f87' : '#5e1d27',
      life: 14,
      maxLife: 14,
    });

    // Drop gold (mimics, slimes, hounds, and wraiths carry no gold; other regular foes only drop gold sometimes)
    if (!en.isMimic && en.gold > 0) {
      const goldChance =
        en.isBoss || en.isMiniBoss
          ? 1
          : en.templateId === 'goblin'
          ? 0.72
          : en.templateId === 'dark_knight' || en.templateId === 'golem'
          ? 0.65
          : 0.48;
      if (Math.random() < goldChance) {
        this.loot.push({
          id: eid('lt'),
          x: en.x + (Math.random() - 0.5) * 10,
          y: en.y + (Math.random() - 0.5) * 10,
          kind: 'gold',
          amount: en.gold,
          bobPhase: Math.random() * 6,
        });
      }
    }

    // Occasional healing potion
    if (Math.random() < (en.isBoss ? 1 : en.isMimic ? 0.55 : 0.14)) {
      this.loot.push({
        id: eid('lt'),
        x: en.x + 8,
        y: en.y - 4,
        kind: 'potion',
        bobPhase: Math.random() * 6,
      });
    }

    // Rare, equipment-accurate NPC drops ONLY from items the NPC actually wears!
    // Boss & Mini-Boss ALWAYS drop a unique orange-forged Boss Relic (4 guaranteed sockets on weapons!)
    const tpl = this.getTemplateById(en.templateId);
    if ((en.isBoss || en.isMiniBoss) && tpl.wornLoot.length > 0) {
      const spec = tpl.wornLoot[0];
      const bossItem = generateItem(this.floor, this.settings.difficulty, {
        slot: spec.slot,
        rarity: 'boss',
        spriteKey: spec.spriteKeys?.[0],
        customName: spec.names?.[0],
      });
      this.loot.push({
        id: eid('lt'),
        x: en.x - 8,
        y: en.y + 4,
        kind: 'item',
        item: bossItem,
        bobPhase: 0,
      });
      this.showToast(`BOSS RELIC DROPPED: ${bossItem.name}!`, RARITY_META.boss.color);
      this.spawnRing(en.x, en.y, 48, RARITY_META.boss.color, 0.85);
      if (en.isBoss && tpl.wornLoot.length > 1) {
        const extra = tpl.wornLoot[1 + Math.floor(Math.random() * (tpl.wornLoot.length - 1))];
        const extraItem = generateItem(this.floor, this.settings.difficulty, {
          slot: extra.slot,
          rarity: 'mythic',
          spriteKey: extra.spriteKeys?.[0],
          customName: extra.names?.[0],
        });
        this.loot.push({
          id: eid('lt'),
          x: en.x + 12,
          y: en.y + 6,
          kind: 'item',
          item: extraItem,
          bobPhase: 1.5,
        });
      }
    } else if (tpl.wornLoot.length > 0 && Math.random() < tpl.dropChance) {
      const spec = tpl.wornLoot[Math.floor(Math.random() * tpl.wornLoot.length)];
      const minR = en.isMimic ? 'rare' : undefined;
      const chosenSprite = spec.spriteKeys
        ? spec.spriteKeys[Math.floor(Math.random() * spec.spriteKeys.length)]
        : undefined;
      const chosenName = spec.names
        ? spec.names[Math.floor(Math.random() * spec.names.length)]
        : undefined;

      const item = generateItem(this.floor, this.settings.difficulty, {
        slot: spec.slot,
        rarity: rollRarity(this.floor, this.settings.difficulty, minR),
        spriteKey: chosenSprite,
        customName: chosenName,
      });
      this.loot.push({
        id: eid('lt'),
        x: en.x,
        y: en.y + 4,
        kind: 'item',
        item,
        bobPhase: Math.random() * 6,
      });
    }

    this.emit();
  }

  public openFloorClearSummary(): void {
    const sp = this.floor === MINIBOSS_FLOOR || this.floor === BOSS_FLOOR ? 2 : 1;
    const m = this.getWeaponMastery(this.activeWeaponTreeId);
    m.points += sp;
    this.pl.skillPoints = m.points;
    this.floorSummary = {
      floor: this.floor,
      kills: this.floorKills,
      goldEarned: this.floorGoldEarned,
      lootFound: this.floorLootFound,
      skillPointAwarded: sp,
      hasShop: SHOP_FLOORS.includes(this.floor),
      wasBoss: this.floor === BOSS_FLOOR || this.floor === MINIBOSS_FLOOR,
    };
    if (this.floor === BOSS_FLOOR) {
      this.completeRunVictory();
    } else {
      this.mode = 'floorClear';
      this.audio.setMood('sanctuary');
      this.saveRun();
    }
    this.emit();
  }

  // --- INVENTORY, SOCKETS, SKILLS, SHOP, DIALOGUE, COMPANION ACTIONS ---
  public setCompanionMode(mode: CompanionMode): void {
    if (!this.companionUnlocked) return;
    this.companionMode = mode;
    const meta = COMPANION_META[getCompanionKindForClass(this.classId)];
    this.audio.sfxClick();
    this.showToast(`${meta.name}: ${mode.toUpperCase()} mode`, meta.accent);
    this.saveRun();
    this.emit();
  }

  public cycleCompanionMode(): void {
    if (!this.companionUnlocked) return;
    const order: CompanionMode[] = ['assist', 'guard', 'fetch'];
    const next = order[(order.indexOf(this.companionMode) + 1) % order.length];
    this.setCompanionMode(next);
  }

  public equipItem(itemId: string, preferredSlot?: EquipSlot): void {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];

    // Heavy Shields & Light Shields can go into EITHER main 'weapon' slot (offensive bash!) or 'offhand'.
    // Swords can also go in either hand for Dual Wielding.
    let targetSlot: EquipSlot = item.slot;
    if ((isHeavyShield(item) || item.isLightShield) && (preferredSlot === 'weapon' || preferredSlot === 'offhand')) {
      targetSlot = preferredSlot;
    } else if (item.isSword && (preferredSlot === 'weapon' || preferredSlot === 'offhand')) {
      targetSlot = preferredSlot;
    }

    // Rule: While holding a Heavy Shield in Main Hand ('weapon'), Off-Hand CANNOT be equipped!
    if (targetSlot === 'offhand' && isHeavyShield(this.equipped.weapon)) {
      this.warnAction('Off-hand cannot be equipped while wielding a Heavy Shield in main hand!');
      return;
    }

    // Heavy Shield equipped in Main Hand auto-unequips any current Off-Hand back to backpack
    if (targetSlot === 'weapon' && isHeavyShield(item) && this.equipped.offhand) {
      if (this.inventory.length >= INV_MAX && !this.equipped.weapon) {
        this.warnAction('Backpack full — cannot unequip off-hand!');
        return;
      }
      const prevOff = this.equipped.offhand;
      delete this.equipped.offhand;
      this.inventory.push(prevOff);
      this.showToast(`Heavy Shield in Main Hand — unequipped ${prevOff.name}`, '#f0a65a');
    }

    // Two-handed weapons automatically unequip offhand back to inventory
    if (targetSlot === 'weapon' && item.gearClass === 'twohanded' && this.equipped.offhand) {
      if (this.inventory.length >= INV_MAX && !this.equipped.weapon) {
        this.warnAction('Backpack full — cannot unequip off-hand!');
        return;
      }
      const prevOff = this.equipped.offhand;
      delete this.equipped.offhand;
      this.inventory.push(prevOff);
      this.showToast(`Unequipped ${prevOff.name} for two-handed grip`, '#f0a65a');
    }

    // Equipping an offhand automatically unequips a two-handed main weapon
    if (targetSlot === 'offhand' && this.equipped.weapon?.gearClass === 'twohanded') {
      if (this.inventory.length >= INV_MAX && !this.equipped.offhand) {
        this.warnAction('Backpack full — cannot unequip two-handed weapon!');
        return;
      }
      const prevMain = this.equipped.weapon;
      delete this.equipped.weapon;
      this.inventory.push(prevMain);
      this.showToast(`Unequipped ${prevMain.name} to wield off-hand`, '#f0a65a');
    }

    const current = this.equipped[targetSlot];
    if (current) {
      this.inventory[idx] = current;
    } else {
      this.inventory.splice(idx, 1);
    }
    this.equipped[targetSlot] = item;
    if (targetSlot === 'weapon') {
      this.syncActiveWeaponTree(true);
    }

    if (isDualWielding(this.equipped)) {
      this.showToast('Dual Wield active! (+22% Spd, Twin Slash)', '#ffd87a');
    } else if (isHeavyShield(this.equipped.weapon)) {
      this.showToast('Heavy Shield Bash stance! (Off-hand locked)', '#f2c86b');
    } else if (isShieldBashActive(this.equipped)) {
      this.showToast('Shield Bash stance active!', '#f2c86b');
    } else if (targetSlot === 'weapon') {
      const def = WEAPON_TREES[this.activeWeaponTreeId];
      const mode = getEffectiveCombatMode(this.classId, this.equipped);
      if (mode === 'ranged' && !CLASSES[this.classId].isRanged) {
        this.showToast(`${def.shortName} Mastery Active · Ranged Attacks`, '#72d4ff');
      } else if (mode === 'melee' && CLASSES[this.classId].isRanged) {
        this.showToast(`${def.shortName} Mastery Active · Melee Attacks`, '#f2b84b');
      } else {
        this.showToast(`Switched to ${def.shortName} Skill Web`, def.color);
      }
    }

    this.audio.sfxClick();
    this.clampVitals();
    this.saveRun();
    this.emit();
  }

  public moveInventoryItem(fromIdx: number, toIdx: number): void {
    if (fromIdx === toIdx || fromIdx < 0 || fromIdx >= this.inventory.length) return;
    if (toIdx < 0) return;
    if (toIdx >= this.inventory.length) {
      // Move to end
      const [moved] = this.inventory.splice(fromIdx, 1);
      this.inventory.push(moved);
    } else {
      const tmp = this.inventory[fromIdx];
      this.inventory[fromIdx] = this.inventory[toIdx];
      this.inventory[toIdx] = tmp;
    }
    this.audio.sfxClick();
    this.saveRun();
    this.emit();
  }

  public unequipSlot(slot: EquipSlot): void {
    const item = this.equipped[slot];
    if (!item) return;
    if (this.inventory.length >= INV_MAX) {
      this.warnAction('Backpack is full — sell or drop an item first!');
      return;
    }
    delete this.equipped[slot];
    this.inventory.push(item);
    if (slot === 'weapon') {
      this.syncActiveWeaponTree(true);
      this.showToast('Unarmed — Bare-Fist Skill Web active!', '#ffd994');
    } else if (slot === 'armor') {
      this.showToast('Armor removed — fighting bare-chested!', '#ffd994');
    } else if (slot === 'helmet') {
      this.showToast('Helmet removed — bare head!', '#ffd994');
    } else if (slot === 'boots') {
      this.showToast('Boots removed — running barefoot!', '#ffd994');
    }
    this.audio.sfxClick();
    this.clampVitals();
    this.saveRun();
    this.emit();
  }

  public upgradeItem(itemId: string, isEquipped: boolean): void {
    const eqKey = isEquipped
      ? (Object.keys(this.equipped) as EquipSlot[]).find((k) => this.equipped[k]?.id === itemId)
      : undefined;
    const item = isEquipped
      ? (eqKey ? this.equipped[eqKey] : undefined)
      : this.inventory.find((i) => i.id === itemId);
    if (!item) return;
    const cost = getUpgradeCost(item);
    if (this.pl.gold < cost) {
      this.warnAction(`Insufficient gold — need ${cost}g to upgrade (have ${this.pl.gold}g).`);
      return;
    }
    this.pl.gold -= cost;
    const upgraded = applyItemUpgrade(item);
    if (isEquipped && eqKey) {
      this.equipped[eqKey] = upgraded;
    } else {
      const idx = this.inventory.findIndex((i) => i.id === itemId);
      if (idx !== -1) this.inventory[idx] = upgraded;
    }
    this.audio.sfxBuy();
    this.showToast(`Upgraded ${upgraded.name} (+${upgraded.upgradeLevel})`, '#f2b84b');
    this.clampVitals();
    this.saveRun();
    this.emit();
  }

  public imbueWeaponSocket(
    itemId: string,
    isEquipped: boolean,
    slotIndex: number,
    element?: ElementType
  ): void {
    const eqKey = isEquipped
      ? (Object.keys(this.equipped) as EquipSlot[]).find((k) => this.equipped[k]?.id === itemId)
      : undefined;
    const item = isEquipped
      ? (eqKey ? this.equipped[eqKey] : undefined)
      : this.inventory.find((i) => i.id === itemId);
    if (!item || !item.sockets || slotIndex < 0 || slotIndex >= item.sockets.length) return;
    const cost = getSocketImbueCost(item, slotIndex);
    if (this.pl.gold < cost) {
      this.warnAction(`Insufficient gold — need ${cost}g to imbue socket (have ${this.pl.gold}g).`);
      return;
    }
    this.pl.gold -= cost;
    const updated = applySocketImbue(item, slotIndex, element);
    if (isEquipped && eqKey) {
      this.equipped[eqKey] = updated;
    } else {
      const idx = this.inventory.findIndex((i) => i.id === itemId);
      if (idx !== -1) this.inventory[idx] = updated;
    }
    const s = updated.sockets?.[slotIndex];
    this.audio.sfxBuy();
    this.showToast(`Socketed ${s?.label ?? 'Rune'}!`, s?.color ?? '#f2b84b');
    this.clampVitals();
    this.saveRun();
    this.emit();
  }

  public salvageItem(itemId: string): void {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];
    this.inventory.splice(idx, 1);
    const goldGain = Math.max(5, Math.round(item.value * 0.65));
    this.pl.gold += goldGain;
    this.audio.sfxLoot(false);
    this.showToast(`Sold ${item.name} for ${goldGain}g`, '#d99a3e');
    this.saveRun();
    this.emit();
  }

  public dropItem(itemId: string): void {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];
    this.inventory.splice(idx, 1);

    let dropX = this.pl.x;
    let dropY = this.pl.y;
    if (this.dungeon) {
      const baseAng = Math.random() * Math.PI * 2;
      let placed = false;
      for (let i = 0; i < 8 && !placed; i++) {
        const a = baseAng + (i * Math.PI) / 4;
        const cx = this.pl.x + Math.cos(a) * 18;
        const cy = this.pl.y + Math.sin(a) * 18;
        if (isWorldWalkable(this.dungeon, cx, cy)) {
          dropX = cx;
          dropY = cy;
          placed = true;
        }
      }
    }

    this.loot.push({
      id: eid('lt'),
      x: dropX,
      y: dropY,
      kind: 'item',
      item,
      bobPhase: Math.random() * Math.PI * 2,
      droppedByPlayer: true,
    });
    this.audio.sfxClick();
    this.showToast(`Dropped ${item.name}`, RARITY_META[item.rarity].color);
    this.saveRun();
    this.emit();
  }

  public allocateStat(key: StatAllocKey): void {
    if (this.statPoints <= 0) {
      this.warnAction('No Stat Points left! Level up to earn more.');
      return;
    }
    this.statPoints--;
    this.allocatedStats[key] = (this.allocatedStats[key] ?? 0) + 1;
    const meta = STAT_ALLOC_META[key];
    if (key === 'vitality') this.pl.hp += meta.stats.maxHp ?? 0;
    if (key === 'arcana') this.pl.mana += meta.stats.maxMana ?? 0;
    this.audio.sfxClick();
    this.clampVitals();
    this.saveRun();
    this.emit();
  }

  public respecStats(): void {
    const spent = STAT_ALLOC_KEYS.reduce((sum, k) => sum + (this.allocatedStats[k] ?? 0), 0);
    if (spent === 0) {
      this.warnAction('No stat points allocated to reset.', '#e8c47a');
      return;
    }
    this.allocatedStats = { ...DEFAULT_ALLOCATED_STATS };
    this.statPoints += spent;
    this.audio.sfxClick();
    this.clampVitals();
    this.showToast(`Refunded ${spent} Stat Points`, '#63a4f5');
    this.saveRun();
    this.emit();
  }

  public equipAbilityToSlot(abilityId: string, slotIndex: number, treeId: WeaponTreeId = this.activeWeaponTreeId): void {
    if (slotIndex < 0 || slotIndex >= 4) return;
    const m = this.getWeaponMastery(treeId);
    if (!m.unlockedAbilities.includes(abilityId)) return;
    const existingIdx = m.equippedAbilities.indexOf(abilityId);
    if (existingIdx === slotIndex) return;
    if (existingIdx !== -1) {
      m.equippedAbilities[existingIdx] = m.equippedAbilities[slotIndex];
    }
    m.equippedAbilities[slotIndex] = abilityId;
    if (treeId === this.activeWeaponTreeId) this.equippedAbilities = m.equippedAbilities;
    this.audio.sfxClick();
    this.saveRun();
    this.emit();
  }

  public swapAbilitySlots(fromSlot: number, toSlot: number, treeId: WeaponTreeId = this.activeWeaponTreeId): void {
    if (fromSlot < 0 || fromSlot >= 4 || toSlot < 0 || toSlot >= 4 || fromSlot === toSlot) return;
    const m = this.getWeaponMastery(treeId);
    const tmp = m.equippedAbilities[fromSlot];
    m.equippedAbilities[fromSlot] = m.equippedAbilities[toSlot];
    m.equippedAbilities[toSlot] = tmp;
    if (treeId === this.activeWeaponTreeId) this.equippedAbilities = m.equippedAbilities;
    this.audio.sfxClick();
    this.saveRun();
    this.emit();
  }

  public allocateSkill(nodeId: string, treeId: WeaponTreeId = this.activeWeaponTreeId): void {
    const def = WEAPON_TREES[treeId];
    const m = this.getWeaponMastery(treeId);
    const nodes = def.tree.nodes;
    const node = nodes.find((n) => n.id === nodeId);
    if (!node || node.kind === 'origin') return;
    const current = m.ranks[nodeId] ?? 0;
    if (current >= node.maxRank) {
      this.warnAction(`${node.name} is already at max rank.`, '#e8c47a');
      return;
    }
    if (m.points <= 0) {
      this.warnAction(`Need ${def.shortName} Mastery Points! Fight with a ${def.shortName} to earn more.`);
      return;
    }
    const byId = new Map(nodes.map((n) => [n.id, n]));
    if (!isSkillNodeAdjacentAllocated(node, byId, m.ranks)) {
      this.warnAction('Cannot allocate — connect an adjacent skill node first.');
      return;
    }

    this.applySkillRankUp(node, treeId);
    if (treeId === this.activeWeaponTreeId) this.syncActiveWeaponTree();
    this.audio.sfxLevelUp();
    this.clampVitals();
    this.saveRun();
    this.emit();
  }

  public allocateSkillPath(nodeIds: string[], treeId: WeaponTreeId = this.activeWeaponTreeId): void {
    if (nodeIds.length === 0) return;
    const def = WEAPON_TREES[treeId];
    const m = this.getWeaponMastery(treeId);
    if (m.points <= 0) {
      this.warnAction(`Need ${def.shortName} Mastery Points! Fight with a ${def.shortName} to earn more.`);
      return;
    }
    const nodes = def.tree.nodes;
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const needed = nodeIds.length;
    const hadPoints = m.points;
    let allocatedCount = 0;
    for (const id of nodeIds) {
      if (m.points <= 0) break;
      const node = byId.get(id);
      if (!node || node.kind === 'origin') continue;
      if ((m.ranks[id] ?? 0) >= node.maxRank) continue;
      if (!isSkillNodeAdjacentAllocated(node, byId, m.ranks)) break;
      this.applySkillRankUp(node, treeId);
      allocatedCount++;
    }
    if (allocatedCount === 0) {
      this.warnAction(`Cannot reach that node — need ${needed} connected Mastery Point${needed === 1 ? '' : 's'}.`);
      return;
    }
    if (allocatedCount < needed) {
      this.warnAction(`Allocated ${allocatedCount}/${needed} nodes — need ${needed - hadPoints} more Mastery Point${needed - hadPoints === 1 ? '' : 's'} for full path.`, '#f2b84b');
    } else {
      this.audio.sfxLevelUp();
    }
    if (treeId === this.activeWeaponTreeId) this.syncActiveWeaponTree();
    this.clampVitals();
    this.saveRun();
    this.emit();
  }

  public refundSkill(nodeId: string, treeId: WeaponTreeId = this.activeWeaponTreeId): void {
    const def = WEAPON_TREES[treeId];
    const m = this.getWeaponMastery(treeId);
    const nodes = def.tree.nodes;
    const node = nodes.find((n) => n.id === nodeId);
    if (!node || node.kind === 'origin') return;
    const current = m.ranks[nodeId] ?? 0;
    if (current <= 0) {
      this.warnAction('That skill node is not allocated.', '#e8c47a');
      return;
    }
    if (current === 1 && !canRefundSkillNode(nodes, m.ranks, nodeId)) {
      this.warnAction('Cannot refund bridge node — refund outer nodes first.', '#f2935c');
      return;
    }
    if (current <= 1) {
      delete m.ranks[nodeId];
      if (node.unlockAbilityId) {
        const starter = def.starterAbilityId;
        if (node.unlockAbilityId !== starter) {
          m.unlockedAbilities = m.unlockedAbilities.filter((a) => a !== node.unlockAbilityId);
          m.equippedAbilities = m.equippedAbilities.map((a) => (a === node.unlockAbilityId ? null : a));
          if (!m.equippedAbilities.some((a) => a !== null)) m.equippedAbilities[0] = starter;
        }
      }
    } else {
      m.ranks[nodeId] = current - 1;
    }
    m.points++;
    if (treeId === this.activeWeaponTreeId) this.syncActiveWeaponTree();
    this.audio.sfxClick();
    this.clampVitals();
    this.saveRun();
    this.emit();
  }

  private applySkillRankUp(node: SkillNode, treeId: WeaponTreeId): void {
    const def = WEAPON_TREES[treeId];
    const m = this.getWeaponMastery(treeId);
    const current = m.ranks[node.id] ?? 0;
    m.ranks[node.id] = current + 1;
    m.points--;

    if (node.unlockAbilityId && !m.unlockedAbilities.includes(node.unlockAbilityId)) {
      m.unlockedAbilities.push(node.unlockAbilityId);
      const ab = getAbilityDef(node.unlockAbilityId);
      const emptyIdx = m.equippedAbilities.indexOf(null);
      if (emptyIdx !== -1) {
        m.equippedAbilities[emptyIdx] = node.unlockAbilityId;
        this.showToast(`Unlocked ${ab?.name ?? 'Skill'} (${def.shortName} Slot ${emptyIdx + 1})!`, def.color);
      } else {
        this.showToast(`Unlocked ${ab?.name ?? 'Skill'}! Drag it onto your hotbar.`, def.color);
      }
    }
  }

  public respecSkills(treeId: WeaponTreeId = this.activeWeaponTreeId): void {
    const def = WEAPON_TREES[treeId];
    const m = this.getWeaponMastery(treeId);
    const spent = Object.values(m.ranks).reduce((a, b) => a + b, 0);
    if (spent === 0) {
      this.warnAction(`No ${def.shortName} Mastery Points allocated to reset.`, '#e8c47a');
      return;
    }
    m.ranks = {};
    const starter = def.starterAbilityId;
    m.unlockedAbilities = [starter];
    m.equippedAbilities = m.equippedAbilities.map((id) => (id === starter ? starter : null));
    if (!m.equippedAbilities.some((id) => id !== null)) m.equippedAbilities[0] = starter;
    m.points += spent;
    if (treeId === this.activeWeaponTreeId) this.syncActiveWeaponTree();
    this.audio.sfxClick();
    this.clampVitals();
    this.showToast(`Refunded ${spent} ${def.shortName} Mastery Points`, '#63a4f5');
    this.saveRun();
    this.emit();
  }

  public closeDialogue(): void {
    if (!this.activeDialogue) return;
    this.activeDialogue = null;
    this.emit();
  }

  public interactCampfireNearby(): void {
    if (!this.dungeon || this.mode !== 'play') return;
    const cf = this.dungeon.campfires.find((c) => Math.hypot(this.pl.x - c.x, this.pl.y - c.y) < 46);
    if (cf) this.restAtCampfire(cf);
  }

  private restAtCampfire(cf: Campfire): void {
    const stats = this.getStats();
    const alreadySet =
      this.checkpoint?.floor === this.floor && this.checkpoint?.campfireId === cf.id;

    // Immediately set this campfire as the active respawn checkpoint and restore HP/Energy
    for (const other of this.dungeon.campfires) {
      other.isCheckpoint = other.id === cf.id;
    }
    this.checkpoint = { floor: this.floor, x: cf.x, y: cf.y, campfireId: cf.id };
    this.pl.hp = stats.maxHp;
    this.pl.mana = stats.maxMana;
    this.pl.healFlash = 0.55;
    this.pl.path = [];
    this.pl.targetCampfireId = null;
    cf.usedHeal = true;

    this.audio.unlock();
    this.audio.sfxCampfireSave();
    this.gamepad.rumble('interact');
    this.spawnBurst(cf.x, cf.y - 6, '#ffcf66', 16);
    this.spawnRing(cf.x, cf.y, 40, '#ffcf66', 0.55);
    this.spawnText(
      cf.x,
      cf.y - 18,
      alreadySet ? 'RESTED' : 'CHECKPOINT SET',
      '#ffe28a',
      true
    );
    this.miniMapTimer = 0;

    // Ask the player to confirm before overwriting/saving to disk
    const floorName = FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, this.floor - 1)].name;
    this.campfirePrompt = {
      campfireId: cf.id,
      floor: this.floor,
      floorName,
      hasExistingSave: this.hasSavedRun(),
      checkpointAlreadySet: alreadySet,
    };
    this.hoveredWorldItem = null;
    this.mode = 'paused';
    this.emit();
  }

  public confirmCampfireSave(): void {
    if (!this.campfirePrompt) return;
    const cf = this.dungeon?.campfires.find((c) => c.id === this.campfirePrompt?.campfireId);
    const floor = this.campfirePrompt.floor;
    this.campfirePrompt = null;
    this.mode = 'play';
    this.saveRun(true);
    this.audio.unlock();
    this.audio.sfxCampfireSave();
    this.gamepad.rumble('interact');
    if (cf) {
      this.spawnBurst(cf.x, cf.y - 6, '#ffbd59', 20);
      this.spawnRing(cf.x, cf.y, 46, '#ffbd59', 0.65);
      this.spawnText(cf.x, cf.y - 26, 'GAME SAVED!', '#ffbd59', true);
    }
    this.showToast(`Checkpoint set & game saved on Floor ${floor}!`, '#ffbd59');
    this.emit();
  }

  public cancelCampfireSave(): void {
    if (!this.campfirePrompt) return;
    this.campfirePrompt = null;
    this.mode = 'play';
    this.audio.sfxClick();
    this.showToast('Checkpoint active · Save skipped', '#ffe28a');
    this.emit();
  }

  public respawnAtCheckpoint(): void {
    this.audio.unlock();
    if (this.checkpoint && this.checkpoint.floor === this.floor && this.dungeon) {
      const cp = this.checkpoint;
      const stats = this.getStats();
      this.pl.x = cp.x;
      this.pl.y = cp.y + 18;
      this.pl.lastX = this.pl.x;
      this.pl.lastY = this.pl.y;
      this.pl.vx = 0;
      this.pl.vy = 0;
      this.pl.path = [];
      this.pl.targetEnemyId = null;
      this.pl.targetChestId = null;
      this.pl.targetLeverId = null;
      this.pl.targetBrazierId = null;
      this.pl.targetNpcId = null;
      this.pl.targetCampfireId = null;
      this.pl.targetLootId = null;
      this.pl.moveMarker = null;
      this.pl.dashTimer = 0;
      this.pl.hitFlash = 0;
      this.pl.healFlash = 0.65;
      this.pl.trapHitCooldown = 0.8;
      this.hurtVignette = 0;
      this.pl.hp = stats.maxHp;
      this.pl.mana = stats.maxMana;
      this.projectiles = [];
      this.companionX = this.pl.x - 18;
      this.companionY = this.pl.y + 6;
      // Gently clear immediate aggro around the safe campfire
      for (const en of this.enemies) {
        const d = Math.hypot(en.x - cp.x, en.y - cp.y);
        if (d < 150) {
          en.aggro = false;
          en.alertTimer = 0;
          if (d < 85 && d > 0.01) {
            const nx = cp.x + ((en.x - cp.x) / d) * 115;
            const ny = cp.y + ((en.y - cp.y) / d) * 115;
            if (isWorldWalkable(this.dungeon, nx, ny)) {
              en.x = nx;
              en.y = ny;
            }
          }
        }
      }
      this.campfirePrompt = null;
      this.hoveredWorldItem = null;
      this.mode = 'play';
      this.camCenter(1, true);
      this.spawnBurst(cp.x, cp.y - 6, '#ffe28a', 20);
      this.spawnRing(cp.x, cp.y, 48, '#ffe28a', 0.65);
      this.spawnText(cp.x, cp.y - 20, 'RESPAWNED', '#ffe28a', true);
      this.audio.sfxCampfireSave();
      this.showToast('Respawned at Sanctuary Campfire!', '#ffe28a');
      this.miniMapTimer = 0;
      this.emit();
      return;
    }
    if (this.hasSavedRun()) {
      this.continueRun();
    }
  }

  public playNpcSpeak(voice: NpcVoiceId): void {
    this.audio.unlock();
    this.audio.sfxNpcSpeak(voice);
  }

  public buyShopItem(shopItemId: string): void {
    const s = this.shopItems.find((i) => i.id === shopItemId);
    if (!s || s.sold) return;
    if (this.pl.gold < s.cost) {
      this.warnAction(`Insufficient gold — need ${s.cost}g (have ${this.pl.gold}g).`);
      return;
    }
    if (s.kind === 'equipment' && this.inventory.length >= INV_MAX) {
      this.warnAction('Inventory is full — sell an item first!');
      return;
    }
    const stats = this.getStats();
    this.pl.gold -= s.cost;
    s.sold = true;
    this.audio.sfxBuy();

    if (s.kind === 'heal') {
      this.pl.hp = stats.maxHp;
      this.pl.mana = stats.maxMana;
      this.showToast('Fully restored HP & Mana', '#5ec97e');
    } else if (s.kind === 'potion') {
      this.pl.potions += 2;
      this.showToast('+2 Healing Potions', '#e05a5a');
    } else if (s.kind === 'skill_tome') {
      const m = this.getWeaponMastery(this.activeWeaponTreeId);
      m.points += 1;
      this.pl.skillPoints = m.points;
      this.showToast(`+1 ${WEAPON_TREES[this.activeWeaponTreeId].shortName} Mastery Point`, '#be84f7');
    } else if (s.kind === 'weapon_upgrade') {
      const w = this.equipped.weapon;
      if (w) {
        this.equipped.weapon = applyItemUpgrade(w);
        this.showToast(`Weapon honed to +${this.equipped.weapon.upgradeLevel}`, '#f2b84b');
      } else {
        this.pl.gold += s.cost;
        s.sold = false;
        this.warnAction('Equip a weapon first before honing!', '#f2b84b');
      }
    } else if (s.kind === 'equipment' && s.item) {
      this.inventory.push(s.item);
      this.showToast(`Purchased ${s.item.name}`, RARITY_META[s.item.rarity].color);
    }
    this.saveRun();
    this.emit();
  }

  public rerollShop(): void {
    if (this.pl.gold < this.shopRerollCost) {
      this.warnAction(`Insufficient gold — need ${this.shopRerollCost}g to restock (have ${this.pl.gold}g).`);
      return;
    }
    this.pl.gold -= this.shopRerollCost;
    this.shopRerollCost += 15;
    this.shopItems = generateShopStock(this.floor, this.settings.difficulty, this.classId);
    this.audio.sfxBuy();
    this.emit();
  }

  public toggleTrackQuest(questId: string): void {
    const q = this.quests.find((q) => q.id === questId);
    if (!q) return;
    q.tracked = !q.tracked;
    this.audio.sfxClick();
    this.emit();
  }

  public claimQuestReward(questId: string): void {
    const q = this.quests.find((q) => q.id === questId);
    if (!q) return;
    if (q.claimed) {
      this.warnAction('Reward already claimed.', '#e8c47a');
      return;
    }
    if (!q.completed) {
      this.warnAction('Complete this quest before claiming its reward.');
      return;
    }
    q.claimed = true;
    this.pl.gold += q.rewardGold;
    this.addXp(q.rewardXp);
    if (q.rewardSkillPoint) {
      const m = this.getWeaponMastery(this.activeWeaponTreeId);
      m.points += q.rewardSkillPoint;
      this.pl.skillPoints = m.points;
      this.statPoints += q.rewardSkillPoint;
    }
    this.audio.sfxLevelUp();
    this.showToast(
      `Quest Complete: +${q.rewardGold}g${q.rewardSkillPoint ? ` · +${q.rewardSkillPoint} MP & Stat Pt` : ''}`,
      '#f2b84b'
    );
    this.saveRun();
    this.emit();
  }

  private updateQuestProgress(kind: Quest['kind'], delta: number, absolute = false): void {
    for (const q of this.quests) {
      if (q.kind !== kind || q.completed) continue;
      q.progress = absolute ? Math.max(q.progress, delta) : q.progress + delta;
      if (q.progress >= q.target) {
        q.progress = q.target;
        q.completed = true;
        this.showToast(`Objective Complete: ${q.title}`, '#5ec97e');
      }
    }
  }

  private clampVitals(): void {
    const stats = this.getStats();
    this.pl.hp = Math.min(this.pl.hp, stats.maxHp);
    this.pl.mana = Math.min(this.pl.mana, stats.maxMana);
  }

  // --- QUALITY PRESET HELPERS ---
  private qualityParticleMult(): number {
    const base =
      this.settings.particles === 'low' ? 0.45 : this.settings.particles === 'high' ? 1.4 : 1;
    switch (this.settings.quality) {
      case 'potato':
        return 0.2;
      case 'low':
        return 0.45 * base;
      case 'medium':
        return 0.9 * base;
      case 'high':
        return 1.25 * base;
      case 'ultra':
        return 1.75 * base;
    }
  }

  // --- EFFECTS ---
  private spawnBurst(x: number, y: number, color: string, count: number): void {
    const n = Math.max(1, Math.round(count * this.qualityParticleMult()));
    const isZaoriCast = this.castingSkillVfx && this.equipped.weapon?.transcendentId === 'zaori_demiurge_blade';
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 88;
      const pCol = isZaoriCast ? (i % 3 === 0 ? '#12071d' : i % 2 === 0 ? '#c85cff' : '#df94ff') : color;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: Math.random() < 0.6 ? 2 : 3,
        color: pCol,
        life: 0.25 + Math.random() * 0.28,
        maxLife: 0.5,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, big = false): void {
    this.texts.push({ x, y, vy: -26, text, color, life: big ? 0.95 : 0.68, maxLife: big ? 0.95 : 0.68, big });
  }

  private spawnRing(x: number, y: number, maxRadius: number, color: string, maxLife: number): void {
    let col = color;
    if (this.castingSkillVfx && this.equipped.weapon?.transcendentId === 'zaori_demiurge_blade') {
      col = '#c45cff';
    } else if (this.castingSkillVfx && this.equipped.weapon?.transcendentId === 'washing_pole') {
      col = '#4de0ff';
    }
    this.rings.push({ x, y, radius: 4, maxRadius, color: col, life: maxLife, maxLife });
  }

  private spawnVfx(v: AttackVfx): void {
    if (this.castingSkillVfx && this.equipped.weapon?.transcendentId === 'zaori_demiurge_blade') {
      this.vfx.push({
        ...v,
        color: '#12071d',
        secondary: '#c85cff',
        style: 'demiurge',
      });
      return;
    }
    if (this.castingSkillVfx && this.equipped.weapon?.transcendentId === 'washing_pole' && !v.style) {
      this.vfx.push({
        ...v,
        color: '#2bc8f2',
        secondary: '#e8fcff',
        style: 'water',
      });
      return;
    }
    this.vfx.push(v);
  }

  private spawnDecal(d: GroundDecal): void {
    if (this.settings.quality === 'potato') return;
    if (this.castingSkillVfx && this.equipped.weapon?.transcendentId === 'zaori_demiurge_blade') {
      this.decals.push({ ...d, color: '#c85cff' });
    } else {
      this.decals.push(d);
    }
    const cap = this.settings.quality === 'ultra' ? 76 : this.settings.quality === 'high' ? 52 : 28;
    if (this.decals.length > cap) this.decals.shift();
  }

  private shake(dur: number, mag: number): void {
    if (!this.settings.screenShake || this.settings.quality === 'potato') return;
    const mult = this.settings.quality === 'ultra' ? 1.25 : 1;
    this.shakeTimer = Math.max(this.shakeTimer, dur);
    this.shakeMag = Math.max(this.shakeMag, mag * mult);
  }

  public showToast(text: string, color: string, kind: 'info' | 'warn' = 'info'): void {
    this.toast = { text, color, id: this.toastSeq++, kind };
    this.toastTimer = kind === 'warn' ? 3.0 : 2.8;
  }

  private warnAction(text: string, color = '#ff8070'): void {
    this.audio.unlock();
    this.audio.sfxDeny();
    this.showToast(text, color, 'warn');
    this.emit();
  }

  private showSubtitle(text: string, color = '#e7e4ec'): void {
    if (!this.settings.subtitles) return;
    this.subtitle = { id: this.subtitleSeq++, text, color };
    this.subtitleTimer = 2.6;
  }

  // --- MAIN LOOP ---
  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      try {
        const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
        this.lastTs = ts;
        this.worldTime += dt;

        this.M.x = this.CAM.x + this.MS.x / this.Z;
        this.M.y = this.CAM.y + this.MS.y / this.Z;

        if (this.toastTimer > 0) {
          this.toastTimer -= dt;
          if (this.toastTimer <= 0) this.toast = null;
        }
        if (this.fullBagWarnCooldown > 0) {
          this.fullBagWarnCooldown = Math.max(0, this.fullBagWarnCooldown - dt);
        }
        if (this.subtitleTimer > 0) {
          this.subtitleTimer -= dt;
          if (this.subtitleTimer <= 0) this.subtitle = null;
        }
        if (this.hurtVignette > 0) this.hurtVignette = Math.max(0, this.hurtVignette - dt * 2.2);

        // Single-source-of-truth gamepad polling across every screen & menu
        const gp = this.gamepad.poll(dt);
        if (gp.connected !== this.gamepadConnected) {
          this.gamepadConnected = gp.connected;
          if (!gp.connected && this.activeInputDevice === 'gamepad') {
            this.activeInputDevice = 'kbm';
          }
          this.emit();
        }
        if (gp.connected) {
          if (hasGamepadActivity(gp)) {
            this.audio.unlock();
            this.setInputDevice('gamepad');
          }
          emitGamepadSample(gp, dt);
        }

        if (this.mode === 'loading') {
          this.stepLoadingJob();
        } else if (this.mode === 'play') {
          this.runTimeSec += dt;
          this.autoSaveTimer += dt;
          if (this.autoSaveTimer >= 18) {
            this.autoSaveTimer = 0;
            this.saveRun();
          }
          if (gp.connected) {
            this.handlePlayGamepad(gp, dt);
          }
          if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
          } else {
            this.update(dt);
          }
          this.camUpdate(dt);
        } else if (this.mode === 'menu') {
          this.updateMenuBackdrop(dt);
        }

        if (this.mode !== 'loading') {
          this.draw();
        }
        if (this.mode === 'play' || this.mode === 'floorClear') {
          this.miniMapTimer -= dt;
          if (this.miniMapTimer <= 0) {
            this.miniMapTimer = 0.08;
            this.drawMiniMap();
          }
        }

        if (this.mode !== 'loading') {
          this.emitTimer += dt;
          if (this.emitTimer >= 0.15) {
            this.emitTimer = 0;
            this.emit();
          }
        }
      } catch (err) {
        console.error('Frame tick error:', err);
      } finally {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private tryGamepadInteract(): boolean {
    // 1. Grab nearby ground items immediately (A button)
    let closestLootIdx = -1;
    let closestLootDist = Infinity;
    for (let i = 0; i < this.loot.length; i++) {
      const l = this.loot[i];
      const d = Math.hypot(this.pl.x - l.x, this.pl.y - l.y);
      if (d < 56 && d < closestLootDist) {
        closestLootDist = d;
        closestLootIdx = i;
      }
    }
    if (closestLootIdx !== -1) {
      const l = this.loot[closestLootIdx];
      if (this.pickupLoot(l)) {
        if (this.hoveredWorldItem?.item.id === l.item?.id && l.item) {
          this.hoveredWorldItem = null;
        }
        this.loot.splice(closestLootIdx, 1);
        this.gamepad.rumble('interact');
      }
      return true;
    }

    // 2. Merchant, stairs, NPCs, braziers, levers, chests
    if (this.dungeon.merchantX !== null && this.dungeon.merchantY !== null) {
      if (Math.hypot(this.pl.x - this.dungeon.merchantX, this.pl.y - this.dungeon.merchantY) < 62) {
        this.gamepad.rumble('interact');
        this.onOpenShop?.();
        return true;
      }
    }
    if (Math.hypot(this.pl.x - this.dungeon.stairsX, this.pl.y - this.dungeon.stairsY) < 42) {
      if (!this.floorCleared) {
        this.warnAction('Stairs locked — complete floor objectives first!');
        return true;
      }
      this.gamepad.rumble('interact');
      this.openFloorClearSummary();
      return true;
    }
    for (const cf of this.dungeon.campfires) {
      if (Math.hypot(this.pl.x - cf.x, this.pl.y - cf.y) < 46) {
        this.restAtCampfire(cf);
        return true;
      }
    }
    for (const npc of this.dungeon.npcs) {
      if (Math.hypot(this.pl.x - npc.x, this.pl.y - npc.y) < 44) {
        this.gamepad.rumble('interact');
        this.talkToNpc(npc);
        return true;
      }
    }
    for (const br of this.dungeon.braziers) {
      if (!br.lit && Math.hypot(this.pl.x - br.x, this.pl.y - br.y) < 38) {
        this.gamepad.rumble('interact');
        this.lightBrazier(br);
        return true;
      }
    }
    for (const lv of this.dungeon.levers) {
      if (!lv.pulled && Math.hypot(this.pl.x - lv.x, this.pl.y - lv.y) < 36) {
        this.gamepad.rumble('interact');
        this.pullLever(lv);
        return true;
      }
    }
    for (const ch of this.dungeon.chests) {
      if (!ch.opened && Math.hypot(this.pl.x - ch.x, this.pl.y - ch.y) < 36) {
        this.gamepad.rumble('interact');
        this.openChest(ch);
        return true;
      }
    }

    // 3. Walk to slightly further ground loot if nearby so grabbing feels effortless
    let walkLoot: WorldLoot | null = null;
    let walkDist = Infinity;
    for (const l of this.loot) {
      const d = Math.hypot(this.pl.x - l.x, this.pl.y - l.y);
      if (d < 110 && d < walkDist) {
        walkDist = d;
        walkLoot = l;
      }
    }
    if (walkLoot) {
      this.pl.targetLootId = walkLoot.id;
      this.pl.targetEnemyId = null;
      this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, walkLoot.x, walkLoot.y);
      this.pl.moveMarker = { x: walkLoot.x, y: walkLoot.y, timer: 0.4, color: '#5ec97e' };
      this.gamepad.rumble('interact');
      return true;
    }

    return false;
  }

  private findBestControllerTarget(maxRange: number): Enemy | null {
    let best: Enemy | null = null;
    let bestScore = Infinity;
    for (const en of this.enemies) {
      const d = Math.hypot(en.x - this.pl.x, en.y - this.pl.y);
      if (d > maxRange) continue;
      if (!hasLineOfSight(this.dungeon, this.pl.x, this.pl.y, en.x, en.y)) continue;
      if (d < bestScore) {
        bestScore = d;
        best = en;
      }
    }
    return best;
  }

  private handlePlayGamepad(gp: import('./gamepad').GamepadSample, dt: number): void {
    // Active NPC dialogue: A or B closes immediately without attacking/casting
    if (this.activeDialogue) {
      if (gp.aPressed || gp.bPressed) {
        this.audio.sfxClick();
        this.gamepad.rumble('interact');
        this.closeDialogue();
      }
      return;
    }

    // LT modifier combos: Up = Secret Command Menu, Down = Camera Lock toggle
    if (gp.ltHeld && gp.dpadUpPressed) {
      this.gamepad.rumble('interact');
      this.onGamepadAction?.('command');
      return;
    }
    if (gp.ltHeld && gp.dpadDownPressed) {
      this.gamepad.rumble('interact');
      this.toggleFollowCamera();
      this.showToast(this.cf ? 'Camera Lock: ON' : 'Camera Lock: OFF', this.cf ? '#72d4ff' : '#d99a3e');
      return;
    }
    // Start -> Pause/Settings | Select -> Full Map
    if (gp.startPressed) {
      this.gamepad.rumble('interact');
      this.onGamepadAction?.('pause');
      return;
    }
    if (gp.selectPressed) {
      this.gamepad.rumble('interact');
      this.onGamepadAction?.('map');
      return;
    }

    // D-Pad menu shortcuts (when LT is not held): Down = Inventory, Up = Settings, Right = Skills, Left = Quests
    if (!gp.ltHeld && gp.dpadDownPressed) {
      this.gamepad.rumble('interact');
      this.onGamepadAction?.('inventory');
      return;
    }
    if (!gp.ltHeld && gp.dpadUpPressed) {
      this.gamepad.rumble('interact');
      this.onGamepadAction?.('settings');
      return;
    }
    if (gp.dpadRightPressed) {
      this.gamepad.rumble('interact');
      this.onGamepadAction?.('skills');
      return;
    }
    if (gp.dpadLeftPressed) {
      this.gamepad.rumble('interact');
      this.onGamepadAction?.('quests');
      return;
    }

    const stats = this.getStats();
    const cls = CLASSES[this.classId];

    // Smooth curved analog Left Stick movement with wall sliding
    if (gp.lMag > 0) {
      this.pl.path = [];
      this.pl.moveMarker = null;
      const moveX = gp.lx * stats.moveSpeed * dt;
      const moveY = gp.ly * stats.moveSpeed * dt;
      const nx = this.pl.x + moveX;
      const ny = this.pl.y + moveY;
      if (isWorldWalkable(this.dungeon, nx, this.pl.y)) this.pl.x = nx;
      if (isWorldWalkable(this.dungeon, this.pl.x, ny)) this.pl.y = ny;
      if (Math.abs(gp.lx) > 0.06) this.pl.facing = gp.lx > 0 ? 1 : -1;
      this.pl.animTime += dt * (4 + gp.lMag * 4);
      this.pl.stridePhase += dt * (stats.moveSpeed * 0.105 * gp.lMag);
      this.pl.speedRatio += (gp.lMag - this.pl.speedRatio) * (1 - Math.exp(-14 * dt));
      this.maybeRevealFog(8);
    }

    // Right Stick: Smooth free camera movement + aim direction
    if (gp.rMag > 0.08) {
      this.cf = 0; // release lock so right stick freely moves camera
      const panSpeed = Math.max(210, this.settings.bindings.ps * 0.95) / this.Z;
      this.CT.x += gp.rx * panSpeed * dt;
      this.CT.y += gp.ry * panSpeed * dt;
      this.camClamp();
      this.gpAimX = this.pl.x + gp.rx * 120;
      this.gpAimY = this.pl.y + gp.ry * 120;
      this.gpAimDecay = 0.35;
      if (Math.abs(gp.rx) > 0.12) this.pl.facing = gp.rx > 0 ? 1 : -1;
    } else if (this.gpAimDecay > 0) {
      this.gpAimDecay = Math.max(0, this.gpAimDecay - dt);
      if (this.gpAimDecay <= 0) {
        this.gpAimX = null;
        this.gpAimY = null;
      }
    }

    // LT + RSB to zoom IN | LT + LSB to zoom OUT
    if (gp.ltHeld && gp.r3Held !== gp.l3Held) {
      const zoomSpeed = (gp.r3Held ? 1.15 : -1.15) * Math.max(0.4, gp.lt) * dt;
      this.adjustZoom(zoomSpeed, false);
    }

    // A -> Grab items / interact
    if (gp.aPressed) {
      this.tryGamepadInteract();
    }

    // RT (Right Trigger) -> Attack
    if (gp.attackHeld && this.pl.attackTimer <= 0) {
      const eff = this.getEffectiveAttackRange();
      const target = this.findBestControllerTarget(eff.isRanged ? eff.range + 60 : eff.range + 6);
      if (target) {
        this.pl.targetEnemyId = target.id;
        this.gpAimX = target.x;
        this.gpAimY = target.y;
        this.gpAimDecay = 0.25;
        this.performBasicAttack(target);
      } else {
        const chase = this.findBestControllerTarget(210);
        if (chase) this.pl.targetEnemyId = chase.id;
      }
    }

    // Helper: soft-aim abilities at right-stick direction or nearest visible enemy
    const aimForCast = () => {
      if (gp.rMag > 0.15) return;
      const t = this.findBestControllerTarget(230);
      if (t) {
        this.gpAimX = t.x;
        this.gpAimY = t.y;
        this.gpAimDecay = 0.28;
      } else if (gp.lMag > 0.15) {
        this.gpAimX = this.pl.x + gp.lx * 90;
        this.gpAimY = this.pl.y + gp.ly * 90;
        this.gpAimDecay = 0.28;
      }
    };

    // X → Ability 1 | Y → Ability 2 | B → Ability 3 | RB → Ability 4 | LB → Heal Potion
    if (gp.xPressed) { aimForCast(); this.castAbility(0); }
    if (gp.yPressed) { aimForCast(); this.castAbility(1); }
    if (gp.bPressed) { aimForCast(); this.castAbility(2); }
    if (gp.rbPressed) { aimForCast(); this.castAbility(3); }
    if (gp.lbPressed) this.usePotion();
  }

  private updateMenuBackdrop(dt: number): void {
    for (const e of this.menuEmbers) {
      e.y += e.vy * dt;
      e.x += e.vx * dt + Math.sin(this.worldTime * 1.4 + e.y * 0.05) * 4 * dt;
      if (e.y < -4) {
        e.y = this.viewH + 4;
        e.x = Math.random() * this.viewW;
      }
    }
  }

  private update(dt: number): void {
    const stats = this.getStats();
    const cls = CLASSES[this.classId];

    // Ambient floating dungeon dust
    for (const d of this.dustMotes) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y < 0) d.y = this.viewH;
      if (d.x < 0) d.x = this.viewW;
      if (d.x > this.viewW) d.x = 0;
    }

    this.pl.mana = Math.min(stats.maxMana, this.pl.mana + stats.manaRegen * dt);
    this.pl.attackTimer = Math.max(0, this.pl.attackTimer - dt);
    this.pl.attackAnimTimer = Math.max(0, this.pl.attackAnimTimer - dt);
    this.pl.hitFlash = Math.max(0, this.pl.hitFlash - dt);
    this.pl.healFlash = Math.max(0, this.pl.healFlash - dt);
    this.pl.levelUpFlash = Math.max(0, this.pl.levelUpFlash - dt);
    this.pl.attackLunge = Math.max(0, this.pl.attackLunge - dt);
    this.pl.warCryTimer = Math.max(0, this.pl.warCryTimer - dt);
    this.pl.smokeVeilTimer = Math.max(0, this.pl.smokeVeilTimer - dt);
    this.pl.trapHitCooldown = Math.max(0, this.pl.trapHitCooldown - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.pl.moveMarker) {
      this.pl.moveMarker.timer -= dt;
      if (this.pl.moveMarker.timer <= 0) this.pl.moveMarker = null;
    }
    for (let i = 0; i < 4; i++) {
      this.abilityCooldowns[i] = Math.max(0, this.abilityCooldowns[i] - dt);
    }

    // Rogue Shadowstep / Monk Chi Dash with translucent afterimages!
    if (this.pl.dashTimer > 0) {
      const isZaoriDash = this.equipped.weapon?.transcendentId === 'zaori_demiurge_blade';
      this.pl.dashTimer -= dt;
      this.pl.afterimageTimer -= dt;
      if (this.pl.afterimageTimer <= 0) {
        this.pl.afterimageTimer = 0.04;
        this.spawnVfx({
          kind: 'afterimage',
          x: this.pl.x,
          y: this.pl.y,
          angle: 0,
          radius: 10,
          color: isZaoriDash ? '#12071d' : '#8f72e0',
          secondary: isZaoriDash ? '#c85cff' : undefined,
          life: 0.24,
          maxLife: 0.24,
          spriteKey: 'hero_rogue_0',
          facing: this.pl.facing,
          style: isZaoriDash ? 'demiurge' : undefined,
        });
      }
      const nx = this.pl.x + this.pl.dashVx * dt;
      const ny = this.pl.y + this.pl.dashVy * dt;
      if (isWorldWalkable(this.dungeon, nx, ny)) {
        this.pl.x = nx;
        this.pl.y = ny;
      } else {
        this.pl.dashTimer = 0;
      }
      for (const en of [...this.enemies]) {
        if (!this.pl.dashHitIds.has(en.id) && Math.hypot(en.x - this.pl.x, en.y - this.pl.y) <= en.size + 12) {
          this.pl.dashHitIds.add(en.id);
          this.spawnVfx({
            kind: 'dagger_cross',
            x: en.x,
            y: en.y,
            angle: 0.4,
            radius: 14,
            color: isZaoriDash ? '#12071d' : '#b194ff',
            secondary: isZaoriDash ? '#c85cff' : undefined,
            life: 0.2,
            maxLife: 0.2,
            style: isZaoriDash ? 'demiurge' : undefined,
          });
          this.damageEnemy(en, this.pl.dashDmg);
        }
      }
      this.maybeRevealFog(8);
    }

    // Target enemy chase & auto-attack (check LOS for ranged weapons!)
    if (this.pl.targetEnemyId) {
      const target = this.enemies.find((e) => e.id === this.pl.targetEnemyId);
      if (!target) {
        this.pl.targetEnemyId = null;
      } else {
        const d = Math.hypot(target.x - this.pl.x, target.y - this.pl.y);
        const eff = this.getEffectiveAttackRange();
        const canSee = hasLineOfSight(this.dungeon, this.pl.x, this.pl.y, target.x, target.y);
        if (d <= eff.range + target.size * 0.5 && canSee) {
          this.pl.path = [];
          this.pathRepathTimer = 0;
          if (this.pl.attackTimer <= 0) this.performBasicAttack(target);
        } else {
          this.pathRepathTimer -= dt;
          if (this.pl.path.length === 0 || this.pathRepathTimer <= 0) {
            this.pathRepathTimer = 0.22;
            this.pl.path = findPath(this.dungeon, this.pl.x, this.pl.y, target.x, target.y);
          }
        }
      }
    }

    // Follow A* path with smooth grounded 16-bit stride cycle & axis-separated wall sliding
    let movingThisFrame = false;
    if (this.pl.path.length > 0 && this.pl.dashTimer <= 0) {
      const next = this.pl.path[0];
      const dx = next.x - this.pl.x;
      const dy = next.y - this.pl.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) {
        this.pl.path.shift();
      } else {
        movingThisFrame = true;
        const step = Math.min(dist, stats.moveSpeed * dt);
        const nx = this.pl.x + (dx / dist) * step;
        const ny = this.pl.y + (dy / dist) * step;
        if (isWorldWalkable(this.dungeon, nx, ny)) {
          this.pl.x = nx;
          this.pl.y = ny;
        } else {
          let moved = false;
          if (Math.abs(nx - this.pl.x) > 0.01 && isWorldWalkable(this.dungeon, nx, this.pl.y)) {
            this.pl.x = nx;
            moved = true;
          }
          if (Math.abs(ny - this.pl.y) > 0.01 && isWorldWalkable(this.dungeon, this.pl.x, ny)) {
            this.pl.y = ny;
            moved = true;
          }
          if (!moved) {
            this.pl.path = [];
            movingThisFrame = false;
          }
        }
        if (movingThisFrame) {
          if (Math.abs(dx) > 0.5) this.pl.facing = dx > 0 ? 1 : -1;
          this.pl.animTime += dt * 7;
          this.pl.stridePhase += dt * (stats.moveSpeed * 0.105);
          this.pl.stepTimer -= dt;
          if (this.pl.stepTimer <= 0) {
            this.pl.stepTimer = 0.28;
            this.audio.sfxStep();
          }
          this.maybeRevealFog(8);
        }
      }
    }
    const targetSpeedRatio = movingThisFrame ? 1 : 0;
    this.pl.speedRatio += (targetSpeedRatio - this.pl.speedRatio) * (1 - Math.exp(-12 * dt));

    // Trap chest subtle periodic twitch tell (only ticks in live active region!)
    for (const c of this.dungeon.chests) {
      if (c.isTrap && !c.opened && this.isTileActive(c.x, c.y)) {
        c.twitchTimer = (c.twitchTimer ?? 2) - dt;
        if (c.twitchTimer <= -0.18) {
          c.twitchTimer = 2.2 + Math.random() * 2.4;
        }
      }
    }

    // Campfire rest & save!
    if (this.pl.targetCampfireId) {
      const cf = this.dungeon.campfires.find((c) => c.id === this.pl.targetCampfireId);
      if (cf && Math.hypot(cf.x - this.pl.x, cf.y - this.pl.y) < 34) {
        this.restAtCampfire(cf);
        this.pl.targetCampfireId = null;
        this.pl.path = [];
      }
    }

    // NPC interaction!
    if (this.pl.targetNpcId) {
      const npc = this.dungeon.npcs.find((n) => n.id === this.pl.targetNpcId);
      if (npc && Math.hypot(npc.x - this.pl.x, npc.y - this.pl.y) < 34) {
        this.talkToNpc(npc);
        this.pl.targetNpcId = null;
        this.pl.path = [];
      }
    }

    // Brazier ignition!
    if (this.pl.targetBrazierId) {
      const br = this.dungeon.braziers.find((b) => b.id === this.pl.targetBrazierId);
      if (br && !br.lit && Math.hypot(br.x - this.pl.x, br.y - this.pl.y) < 30) {
        this.lightBrazier(br);
        this.pl.targetBrazierId = null;
        this.pl.path = [];
      }
    }

    // Lever interaction!
    if (this.pl.targetLeverId) {
      const lv = this.dungeon.levers.find((l) => l.id === this.pl.targetLeverId);
      if (lv && !lv.pulled && Math.hypot(lv.x - this.pl.x, lv.y - this.pl.y) < 28) {
        this.pullLever(lv);
        this.pl.targetLeverId = null;
      }
    }

    // Chest open / trap ambush!
    if (this.pl.targetChestId) {
      const chest = this.dungeon.chests.find((c) => c.id === this.pl.targetChestId);
      if (chest && !chest.opened && Math.hypot(chest.x - this.pl.x, chest.y - this.pl.y) < 26) {
        this.openChest(chest);
        this.pl.targetChestId = null;
      }
    }

    // Ground loot pickup
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];
      l.bobPhase += dt * 4;
      const d = Math.hypot(l.x - this.pl.x, l.y - this.pl.y);
      const shouldAuto =
        this.settings.autoPickup && (l.kind === 'gold' || l.kind === 'potion' || l.kind === 'mana_potion') && d < 28;
      if (shouldAuto || (this.pl.targetLootId === l.id && d < 20)) {
        if (this.pickupLoot(l)) {
          if (this.hoveredWorldItem?.item.id === l.item?.id && l.item) {
            this.hoveredWorldItem = null;
          }
          this.loot.splice(i, 1);
          if (this.pl.targetLootId === l.id) this.pl.targetLootId = null;
        }
      }
    }

    if (this.floorCleared && Math.hypot(this.pl.x - this.dungeon.stairsX, this.pl.y - this.dungeon.stairsY) < 16) {
      this.openFloorClearSummary();
      return;
    }

    // Smooth real-time player velocity tracking for quadratic trajectory intercept AI (F6+)
    const rawVx = (this.pl.x - this.pl.lastX) / Math.max(0.001, dt);
    const rawVy = (this.pl.y - this.pl.lastY) / Math.max(0.001, dt);
    const velLerp = 1 - Math.exp(-11 * dt);
    this.pl.vx += (rawVx - this.pl.vx) * velLerp;
    this.pl.vy += (rawVy - this.pl.vy) * velLerp;
    this.pl.lastX = this.pl.x;
    this.pl.lastY = this.pl.y;
    if (this.bossEnragePulse > 0) {
      this.bossEnragePulse = Math.max(0, this.bossEnragePulse - dt * 0.35);
    }

    // Lazily generate visible region + 10+ blocks ahead scaled by speed & velocity; freeze explored rooms behind you
    this.streamAroundViewAndPlayer(stats);

    this.updateTraps(dt);
    this.updatePuzzles(dt);
    this.updateEnemies(dt, stats);
    this.updateCompanion(dt, stats);
    this.updateProjectiles(dt);

    // Update particles, rings, vfx, decals, texts
    const pDamp = Math.exp(-5.0 * dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= pDamp;
      p.vy *= pDamp;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      r.radius = r.maxRadius * (1 - r.life / r.maxLife);
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      this.vfx[i].life -= dt;
      if (this.vfx[i].life <= 0) this.vfx.splice(i, 1);
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }
    const tDamp = Math.exp(-3.7 * dt);
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= tDamp;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  private pullLever(lv: Lever): void {
    lv.pulled = true;
    const relX = lv.x - this.pl.x;
    const dist = Math.hypot(relX, lv.y - this.pl.y);
    this.audio.sfxLever(relX, dist);
    this.shake(0.18, 2.6);
    this.spawnBurst(lv.x, lv.y, '#5ec97e', 16);
    this.spawnRing(lv.x, lv.y, 34, '#5ec97e', 0.45);
    this.spawnText(lv.x, lv.y - 16, 'LEVER PULLED', '#5ec97e', true);
    this.updateFloorObjectives('pull_levers', 1);
    this.emit();
  }

  private lightBrazier(br: Brazier): void {
    br.lit = true;
    const relX = br.x - this.pl.x;
    const dist = Math.hypot(relX, br.y - this.pl.y);
    this.audio.sfxBrazier(relX, dist);
    this.shake(0.14, 2.2);
    materializeCircle(this.dungeon, br.x, br.y, 12, true, (tx, ty) => this.spawnPendingEnemiesAtTile(tx, ty));
    this.spawnBurst(br.x, br.y - 4, '#ff9b42', 18);
    this.spawnRing(br.x, br.y, 44, '#ff9b42', 0.6);
    this.spawnText(br.x, br.y - 18, 'BRAZIER LIT', '#ffbd59', true);
    this.updateFloorObjectives('light_braziers', 1);
    this.updateQuestProgress('light_braziers', 1);
    this.emit();
  }

  private talkToNpc(npc: FloorNpc): void {
    const firstTime = !npc.talked;
    npc.talked = true;
    const line = npc.lines[firstTime ? 0 : Math.floor(Math.random() * npc.lines.length)];
    let giftNote: string | undefined;

    if (firstTime) {
      const stats = this.getStats();
      this.updateFloorObjectives('talk_npc', 1);
      this.updateQuestProgress('talk_npcs', 1);
      if (npc.giftKind === 'reveal') {
        const onGen = (tx: number, ty: number) => this.spawnPendingEnemiesAtTile(tx, ty);
        for (const lv of [...this.dungeon.pendingLevers, ...this.dungeon.levers]) {
          materializeCircle(this.dungeon, lv.x, lv.y, 6, true, onGen);
        }
        for (const c of [...this.dungeon.pendingChests, ...this.dungeon.chests]) {
          if (!c.opened && !c.isTrap) materializeCircle(this.dungeon, c.x, c.y, 5, true, onGen);
        }
        giftNote = 'Revealed levers & treasure chests on your map!';
      } else if (npc.giftKind === 'gold') {
        const g = npc.giftValue ?? 30;
        this.pl.gold += g;
        this.floorGoldEarned += g;
        this.updateQuestProgress('earn_gold', g);
        giftNote = `Received +${g} Gold`;
      } else if (npc.giftKind === 'heal') {
        const h = Math.round(stats.maxHp * ((npc.giftValue ?? 50) / 100));
        this.pl.hp = Math.min(stats.maxHp, this.pl.hp + h);
        this.pl.mana = stats.maxMana;
        this.pl.healFlash = 0.5;
        giftNote = `Restored +${h} HP & Full Energy`;
      } else if (npc.giftKind === 'potion') {
        this.pl.potions += npc.giftValue ?? 1;
        giftNote = `Received +${npc.giftValue ?? 1} Healing Flask`;
      } else if (npc.giftKind === 'sp') {
        const amt = npc.giftValue ?? 1;
        const m = this.getWeaponMastery(this.activeWeaponTreeId);
        m.points += amt;
        this.pl.skillPoints = m.points;
        giftNote = `Received +${amt} ${WEAPON_TREES[this.activeWeaponTreeId].shortName} Mastery Point!`;
      }
    }

    this.activeDialogue = {
      npcId: npc.id,
      name: npc.name,
      title: npc.title,
      spriteKey: npc.spriteKey,
      voice: npc.voice,
      word: npc.word,
      accent: npc.accent,
      text: line,
      giftNote,
    };
    this.audio.sfxNpcSpeak(npc.voice);
    this.emit();
  }

  private openChest(c: Chest): void {
    if (c.lockedByPuzzleId) {
      const pz = this.dungeon?.puzzles.find((p) => p.id === c.lockedByPuzzleId);
      if (!pz || !pz.solved) {
        this.spawnText(c.x, c.y - 16, 'SEALED', '#c77dff');
        this.warnAction('Locked by Rune Seal — step on Rune Plates I -> II -> III nearby!', '#c77dff');
        return;
      }
    }

    c.opened = true;

    // TRAP CHEST transforms into a fierce Ravenous Mimic!
    if (c.isTrap) {
      this.audio.sfxMimicAmbush();
      this.shake(0.32, 4.8);
      this.spawnBurst(c.x, c.y, '#e04156', 20);
      this.spawnVfx({
        kind: 'mimic_bite',
        x: c.x,
        y: c.y,
        angle: Math.atan2(this.pl.y - c.y, this.pl.x - c.x),
        radius: 18,
        color: '#e04156',
        life: 0.35,
        maxLife: 0.35,
      });
      const mimic = this.createEnemyFromTemplate(MIMIC_TEMPLATE, c.x, c.y, false);
      mimic.aggro = true;
      mimic.hasVision = true;
      mimic.lastSeenX = this.pl.x;
      mimic.lastSeenY = this.pl.y;
      mimic.alertTimer = 1.0;
      this.enemies.push(mimic);
      this.totalEnemiesOnFloor++;
      this.spawnText(c.x, c.y - 18, 'AMBUSH! MIMIC!', '#ff6b6b', true);
      this.showToast('Trap Chest! A Ravenous Mimic ambushed you!', '#e05a5a');
      this.emit();
      return;
    }

    this.audio.sfxChest(c.x - this.pl.x, Math.hypot(c.x - this.pl.x, c.y - this.pl.y));
    this.updateQuestProgress('open_chests', 1);
    this.updateFloorObjectives('loot_chests', 1);
    this.spawnBurst(c.x, c.y, RARITY_META[c.rarity].color, 18);
    this.spawnVfx({ kind: 'war_cry', x: c.x, y: c.y, angle: 0, radius: 28, color: RARITY_META[c.rarity].color, life: 0.4, maxLife: 0.4 });

    const gold = Math.round(28 + this.floor * 16);
    this.loot.push({ id: eid('lt'), x: c.x - 10, y: c.y + 8, kind: 'gold', amount: gold, bobPhase: 0 });
    const item = generateItem(this.floor, this.settings.difficulty, { rarity: c.rarity, classHint: this.classId });
    this.loot.push({ id: eid('lt'), x: c.x + 10, y: c.y + 10, kind: 'item', item, bobPhase: 1 });
    this.showToast(`Opened ${RARITY_META[c.rarity].label} Chest`, RARITY_META[c.rarity].color);
  }

  private pickupLoot(l: WorldLoot): boolean {
    if (l.kind === 'gold') {
      const amt = l.amount ?? 10;
      this.pl.gold += amt;
      this.floorGoldEarned += amt;
      this.updateQuestProgress('earn_gold', amt);
      this.audio.sfxLoot(false);
      this.spawnText(l.x, l.y - 6, `+${amt}g`, '#f2b84b');
      return true;
    }
    if (l.kind === 'potion') {
      this.pl.potions++;
      this.audio.sfxLoot(false);
      this.spawnText(l.x, l.y - 6, '+1 Flask', '#e05a5a');
      return true;
    }
    if (l.kind === 'item' && l.item) {
      if (this.inventory.length >= INV_MAX) {
        if (this.fullBagWarnCooldown <= 0) {
          this.fullBagWarnCooldown = 2.2;
          this.warnAction('Inventory full! Sell items at a Merchant.');
        }
        return false;
      }
      this.inventory.push(l.item);
      this.floorLootFound++;
      this.lootFoundCount++;
      this.audio.sfxLoot(l.item.rarity !== 'common');
      this.showToast(`Looted ${l.item.name}`, RARITY_META[l.item.rarity].color);
      this.emit();
      return true;
    }
    return false;
  }

  /**
   * Exact quadratic intercept solver for predictive ranged shots:
   * Solves ||(P - E) + V*t||^2 = (s*t)^2 for smallest positive t.
   */
  private computeLeadAim(
    ex: number,
    ey: number,
    projSpeed: number,
    leadStrength = 1.0
  ): { tx: number; ty: number; angle: number; predicted: boolean } {
    const rx = this.pl.x - ex;
    const ry = this.pl.y - ey;
    const vx = this.pl.vx * leadStrength;
    const vy = this.pl.vy * leadStrength;
    const directAngle = Math.atan2(ry, rx);
    const pSpeed2 = vx * vx + vy * vy;
    if (pSpeed2 < 36) {
      return { tx: this.pl.x, ty: this.pl.y, angle: directAngle, predicted: false };
    }

    const a = pSpeed2 - projSpeed * projSpeed;
    const b = 2 * (rx * vx + ry * vy);
    const c = rx * rx + ry * ry;

    let t = -1;
    if (Math.abs(a) < 1e-4) {
      if (Math.abs(b) > 1e-4) t = -c / b;
    } else {
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const sqrtD = Math.sqrt(disc);
        const t1 = (-b - sqrtD) / (2 * a);
        const t2 = (-b + sqrtD) / (2 * a);
        if (t1 > 0 && t2 > 0) t = Math.min(t1, t2);
        else if (t1 > 0) t = t1;
        else if (t2 > 0) t = t2;
      }
    }

    if (t <= 0) {
      return { tx: this.pl.x, ty: this.pl.y, angle: directAngle, predicted: false };
    }
    t = Math.min(1.35, t);
    const tx = clamp(this.pl.x + vx * t, 16, WORLD_W - 16);
    const ty = clamp(this.pl.y + vy * t, 16, WORLD_H - 16);
    return { tx, ty, angle: Math.atan2(ty - ey, tx - ex), predicted: true };
  }

  private summonBossAdds(boss: Enemy, templateId: string, count: number): void {
    const activeAdds = this.enemies.filter((e) => !e.isBoss && !e.isMiniBoss).length;
    const allowed = Math.max(0, Math.min(count, 8 - activeAdds));
    const tpl = this.getTemplateById(templateId);
    for (let i = 0; i < allowed; i++) {
      const ang = (i / Math.max(1, allowed)) * Math.PI * 2 + this.worldTime;
      const sx = clamp(boss.x + Math.cos(ang) * 44, 24, WORLD_W - 24);
      const sy = clamp(boss.y + Math.sin(ang) * 44, 24, WORLD_H - 24);
      if (!isWorldWalkable(this.dungeon, sx, sy)) continue;
      const add = this.createEnemyFromTemplate(tpl, sx, sy, false);
      add.aggro = true;
      add.hasVision = true;
      add.lastSeenX = this.pl.x;
      add.lastSeenY = this.pl.y;
      add.alertTimer = 0.8;
      this.enemies.push(add);
      this.totalEnemiesOnFloor++;
      this.spawnBurst(sx, sy, boss.isBoss ? '#df69ff' : '#ff7e3a', 12);
    }
  }

  private updateTraps(dt: number): void {
    if (!this.dungeon) return;
    for (const tr of this.dungeon.traps) {
      if (!this.isTileActive(tr.x, tr.y)) continue;

      if (tr.hidden) {
        if (tr.revealedTimer && tr.revealedTimer > 0) {
          tr.revealedTimer = Math.max(0, tr.revealedTimer - dt);
        }
        const dist = Math.hypot(this.pl.x - tr.x, this.pl.y - tr.y);
        if (tr.state === 'idle') {
          if (dist < 11) {
            tr.state = 'active';
            tr.timer = 0.72;
            tr.revealedTimer = 1.15;
            this.audio.sfxTrapSnap(tr.x - this.pl.x, dist);
            const burstCol = tr.kind === 'flame' ? '#ff7e2b' : tr.kind === 'void_snare' ? '#c86bff' : '#d6dfed';
            this.spawnVfx({
              kind: 'trap_burst',
              x: tr.x,
              y: tr.y,
              angle: 0,
              radius: 13,
              color: burstCol,
              life: 0.28,
              maxLife: 0.28,
            });
            if (this.pl.trapHitCooldown <= 0) {
              this.pl.trapHitCooldown = 0.85;
              this.damagePlayer(9 + this.floor * 3);
              this.shake(0.16, 2.6);
              if (tr.kind === 'flame') {
                this.spawnText(this.pl.x, this.pl.y - 18, 'HIDDEN FLAME!', '#ff8533');
              } else if (tr.kind === 'void_snare') {
                this.pl.path = [];
                this.spawnText(this.pl.x, this.pl.y - 18, 'HIDDEN SNARE!', '#d178ff');
              } else {
                this.spawnText(this.pl.x, this.pl.y - 18, 'HIDDEN SPIKES!', '#ff7070');
              }
            }
          }
        } else if (tr.state === 'active') {
          tr.timer -= dt;
          if (tr.timer <= 0) {
            tr.state = 'cooldown';
            tr.timer = 2.0;
          }
        } else {
          tr.timer -= dt;
          if (tr.timer <= 0) {
            tr.state = 'idle';
          }
        }
        continue;
      }

      // Visible timed path-covering traps cycle together across the entire corridor width
      const cycle = (this.worldTime + tr.phaseOffset) % 4.5;
      const prevState = tr.state;
      if (cycle < 2.1) {
        tr.state = 'idle';
      } else if (cycle < 2.95) {
        tr.state = 'telegraph';
      } else if (cycle < 3.75) {
        tr.state = 'active';
      } else {
        tr.state = 'cooldown';
      }

      if (tr.state === 'active' && prevState !== 'active') {
        const relX = tr.x - this.pl.x;
        const dist = Math.hypot(relX, tr.y - this.pl.y);
        if (dist < 190) {
          this.audio.sfxTrapSnap(relX, dist);
        }
        const burstCol = tr.kind === 'flame' ? '#ff7e2b' : tr.kind === 'void_snare' ? '#c86bff' : '#d6dfed';
        this.spawnVfx({
          kind: 'trap_burst',
          x: tr.x,
          y: tr.y,
          angle: 0,
          radius: 13,
          color: burstCol,
          life: 0.28,
          maxLife: 0.28,
        });
      }

      if (tr.state === 'active' && this.pl.trapHitCooldown <= 0) {
        if (Math.hypot(this.pl.x - tr.x, this.pl.y - tr.y) < 12) {
          this.pl.trapHitCooldown = 0.85;
          const rawDmg = 9 + this.floor * 3;
          this.damagePlayer(rawDmg);
          this.shake(0.14, 2.4);
          if (tr.kind === 'flame') {
            this.spawnText(this.pl.x, this.pl.y - 18, 'SCORCHED!', '#ff8533');
          } else if (tr.kind === 'void_snare') {
            this.pl.path = [];
            this.spawnText(this.pl.x, this.pl.y - 18, 'SNARED!', '#d178ff');
          } else {
            this.spawnText(this.pl.x, this.pl.y - 18, 'SPIKED!', '#ff7070');
          }
        }
      }
    }
  }

  private updatePuzzles(dt: number): void {
    if (!this.dungeon) return;
    for (const pz of this.dungeon.puzzles) {
      if (pz.resetFlash > 0) pz.resetFlash = Math.max(0, pz.resetFlash - dt);
      for (const pl of pz.plates) {
        if (pl.flashTimer > 0) pl.flashTimer = Math.max(0, pl.flashTimer - dt);
      }
      if (pz.solved) continue;

      for (const plate of pz.plates) {
        if (Math.hypot(this.pl.x - plate.x, this.pl.y - plate.y) < 13) {
          if (plate.activated) continue;
          if (plate.index === pz.step) {
            plate.activated = true;
            plate.flashTimer = 0.35;
            pz.step++;
            this.audio.sfxPuzzlePlate(plate.index, false);
            this.spawnBurst(plate.x, plate.y, '#6bf29c', 9);
            this.spawnText(plate.x, plate.y - 12, `RUNE ${plate.index === 1 ? 'I' : plate.index === 2 ? 'II' : 'III'}`, '#6bf29c');
            if (pz.step > 3) {
              pz.solved = true;
              this.audio.sfxPuzzleSolve();
              const chest = this.dungeon.chests.find((c) => c.id === pz.rewardChestId);
              if (chest) {
                this.spawnRing(chest.x, chest.y, 32, '#6bf29c', 0.55);
                this.spawnBurst(chest.x, chest.y, '#6bf29c', 18);
                this.spawnText(chest.x, chest.y - 18, 'SEAL BROKEN!', '#6bf29c', true);
              }
              this.showToast('Rune Seal Broken! Vault Chest Unlocked!', '#6bf29c');
            }
          } else if (plate.flashTimer <= 0) {
            for (const all of pz.plates) {
              all.activated = false;
              all.flashTimer = 0.5;
            }
            pz.step = 1;
            pz.resetFlash = 0.45;
            this.audio.sfxPuzzlePlate(1, true);
            this.spawnText(plate.x, plate.y - 12, 'RESET', '#ff6e7a');
          }
        }
      }
    }
  }

  // --- CLEVER LOS & PREDICTIVE TRAJECTORY ENEMY AI ---
  private updateCompanion(dt: number, stats: ComputedStats): void {
    if (!this.companionUnlocked || !this.dungeon) return;
    const kind = getCompanionKindForClass(this.classId);
    this.companionAttackTimer = Math.max(0, this.companionAttackTimer - dt);
    this.companionAttackFlash = Math.max(0, this.companionAttackFlash - dt);

    // Wisp gently restores hero Energy over time
    if (kind === 'wisp') {
      this.companionManaTimer += dt;
      if (this.companionManaTimer >= 1.5) {
        this.companionManaTimer = 0;
        this.pl.mana = Math.min(stats.maxMana, this.pl.mana + (this.companionMode === 'guard' ? 5 : 3));
      }
    }

    // Default follow offset beside hero
    let goalX = this.pl.x - this.pl.facing * 22;
    let goalY = this.pl.y + 8;
    let targetEnemy: Enemy | null = null;
    let targetLootIdx = -1;

    // Fetch mode (Pack Husky prioritizes looting even in assist mode!)
    if (this.companionMode === 'fetch' || kind === 'husky') {
      let bestDist = this.companionMode === 'fetch' ? 165 : 120;
      for (let i = 0; i < this.loot.length; i++) {
        const l = this.loot[i];
        if (l.droppedByPlayer) continue;
        if (l.kind === 'item' && this.inventory.length >= INV_MAX) continue;
        if (!this.isTileExplored(l.x, l.y)) continue;
        const d = Math.hypot(l.x - this.pl.x, l.y - this.pl.y);
        if (d < bestDist) {
          bestDist = d;
          targetLootIdx = i;
        }
      }
    }

    if (targetLootIdx !== -1 && (this.companionMode === 'fetch' || kind === 'husky')) {
      const l = this.loot[targetLootIdx];
      goalX = l.x;
      goalY = l.y;
      if (Math.hypot(l.x - this.companionX, l.y - this.companionY) < 14) {
        if (this.pickupLoot(l)) {
          this.loot.splice(targetLootIdx, 1);
          this.spawnBurst(this.companionX, this.companionY - 6, '#f2c84b', 5);
        }
      }
    } else if (this.companionMode !== 'fetch') {
      // Find closest visible enemy
      const engageRange = this.companionMode === 'guard' ? 88 : kind === 'wisp' ? 155 : 130;
      let bestD = engageRange;
      for (const en of this.enemies) {
        const d = Math.hypot(en.x - this.pl.x, en.y - this.pl.y);
        if (d < bestD && hasLineOfSight(this.dungeon, this.companionX, this.companionY, en.x, en.y)) {
          bestD = d;
          targetEnemy = en;
        }
      }
      if (targetEnemy && kind !== 'wisp' && this.companionMode === 'assist') {
        goalX = targetEnemy.x + (this.companionX >= targetEnemy.x ? 12 : -12);
        goalY = targetEnemy.y + 4;
      }
    }

    // Move smoothly toward goal (leash teleport if too far away in huge maps)
    const dx = goalX - this.companionX;
    const dy = goalY - this.companionY;
    const dist = Math.hypot(dx, dy);
    if (Math.hypot(this.pl.x - this.companionX, this.pl.y - this.companionY) > 220) {
      this.companionX = this.pl.x - this.pl.facing * 20;
      this.companionY = this.pl.y + 8;
      this.companionMoving = false;
    } else if (dist > 6) {
      const spd = Math.min(dist, (kind === 'husky' ? 132 : kind === 'wisp' ? 122 : 108) * dt);
      const nx = this.companionX + (dx / dist) * spd;
      const ny = this.companionY + (dy / dist) * spd;
      if (kind === 'wisp' || isWorldWalkable(this.dungeon, nx, ny)) {
        this.companionX = nx;
        this.companionY = ny;
      } else {
        this.companionX += (dx / dist) * spd * 0.5;
        this.companionY += (dy / dist) * spd * 0.5;
      }
      this.companionFacing = dx >= -1 ? 1 : -1;
      this.companionMoving = true;
    } else {
      this.companionMoving = false;
      this.companionFacing = this.pl.facing;
    }

    // Companion attacks
    if (targetEnemy && this.companionAttackTimer <= 0) {
      const cd = kind === 'husky' ? 0.95 : kind === 'squire' ? 1.15 : 1.35;
      const ed = Math.hypot(targetEnemy.x - this.companionX, targetEnemy.y - this.companionY);
      if (kind === 'wisp' && ed < 165) {
        this.companionAttackTimer = cd;
        this.companionAttackFlash = 0.25;
        const ang = Math.atan2(targetEnemy.y - this.companionY, targetEnemy.x - this.companionX);
        this.projectiles.push({
          id: eid('pr'),
          fromPlayer: true,
          x: this.companionX,
          y: this.companionY - 10,
          vx: Math.cos(ang) * 230,
          vy: Math.sin(ang) * 230,
          radius: 3.5,
          damage: Math.max(6, Math.round(stats.spellPower * 0.52)),
          color: '#69d7ff',
          life: 0.78,
          maxLife: 0.78,
          kind: 'bolt',
        });
      } else if (kind !== 'wisp' && ed < 28) {
        this.companionAttackTimer = cd;
        this.companionAttackFlash = 0.22;
        const dmg = kind === 'squire' ? Math.max(7, stats.damage * 0.48) : Math.max(6, stats.damage * 0.42);
        this.damageEnemy(targetEnemy, dmg);
        if (kind === 'husky' && Math.random() < 0.3) {
          targetEnemy.burnTimer = Math.max(targetEnemy.burnTimer, 1.8);
        }
        this.spawnBurst(targetEnemy.x, targetEnemy.y - 4, kind === 'squire' ? '#f0a65a' : '#a8e6ff', 4);
      }
    }
  }

  private updateEnemies(dt: number, stats: ComputedStats): void {
    for (const en of [...this.enemies]) {
      const inLiveArea = this.isTileActive(en.x, en.y);
      if (inLiveArea) en.seenByPlayer = true;
      // Only enemies that have never entered the player's view stay dormant in unvisited regions.
      // Once seen, enemies stay live even out of focus and can roam or hunt across fog of war!
      if (!inLiveArea && !en.seenByPlayer && !(en.isBoss && en.aggro)) continue;
      en.hitFlash = Math.max(0, en.hitFlash - dt);
      en.alertTimer = Math.max(0, en.alertTimer - dt);
      en.repathTimer = Math.max(0, en.repathTimer - dt);
      en.animTime += dt * 4;
      en.attackTimer = Math.max(0, en.attackTimer - dt);
      if (en.aimGlint) {
        en.aimGlint.timer -= dt;
        if (en.aimGlint.timer <= 0) en.aimGlint = undefined;
      }

      // DoTs
      if (en.burnTimer > 0) {
        en.burnTimer -= dt;
        if (Math.random() < dt * 2.5) {
          en.hp -= Math.max(2, Math.round(stats.spellPower * 0.25));
          this.spawnBurst(en.x, en.y - 4, '#ff7e3a', 1);
        }
      }
      if (en.poisonTimer > 0) {
        en.poisonTimer -= dt;
        if (Math.random() < dt * 2.5) {
          en.hp -= Math.max(2, Math.round(stats.damage * 0.22));
          this.spawnBurst(en.x, en.y - 4, '#5ec97e', 1);
        }
      }
      if (en.hp <= 0) {
        this.handleEnemyDeath(en);
        continue;
      }

      if (en.slowTimer > 0) en.slowTimer -= dt;
      if (en.stunTimer > 0) {
        en.stunTimer -= dt;
        continue;
      }

      const dx = this.pl.x - en.x;
      const dy = this.pl.y - en.y;
      const dist = Math.hypot(dx, dy);
      const sightRange = en.isBoss || en.isMiniBoss ? 330 : 195;

      // TRUE Line-of-Sight check! Enemies NEVER spot or shoot through walls!
      const seesPlayer =
        dist <= sightRange && hasLineOfSight(this.dungeon, en.x, en.y, this.pl.x, this.pl.y);

      if (seesPlayer) {
        if (!en.aggro) en.alertTimer = 0.75;
        en.aggro = true;
        en.seenByPlayer = true;
        en.hasVision = true;
        en.lastSeenX = this.pl.x;
        en.lastSeenY = this.pl.y;
        en.lostSightTimer = 0;
        en.path = [];
        if (en.isHorde) {
          for (const other of this.enemies) {
            if (other.id !== en.id && other.isHorde && !other.aggro && Math.hypot(other.x - en.x, other.y - en.y) < 95) {
              other.aggro = true;
              other.seenByPlayer = true;
              other.lastSeenX = this.pl.x;
              other.lastSeenY = this.pl.y;
              other.alertTimer = 0.55;
            }
          }
        }
      } else {
        en.hasVision = false;
        if (en.aggro) {
          en.lostSightTimer += dt;
          if (en.lostSightTimer > 7.5) {
            en.aggro = false;
            en.lastSeenX = null;
            en.lastSeenY = null;
            en.path = findPath(this.dungeon, en.x, en.y, en.homeX, en.homeY, 700);
          }
        }
      }

      if (!en.aggro) {
        if (en.path.length > 0) {
          this.followEnemyPath(en, dt, en.speed * 0.72);
        } else if (en.seenByPlayer && !en.isBoss && !en.isMiniBoss) {
          en.patrolTimer = (en.patrolTimer ?? 1.8) - dt;
          if (en.patrolTimer <= 0) {
            en.patrolTimer = 2.6 + Math.random() * 3.8;
            const ang = Math.random() * Math.PI * 2;
            const rad = 28 + Math.random() * 64;
            const tx = en.x + Math.cos(ang) * rad;
            const ty = en.y + Math.sin(ang) * rad;
            if (isWorldWalkable(this.dungeon, tx, ty)) {
              en.path = findPath(this.dungeon, en.x, en.y, tx, ty, 320);
            }
          }
        }
        continue;
      }

      if (!en.hasVision && en.lastSeenX !== null && en.lastSeenY !== null) {
        if (en.repathTimer <= 0 || en.path.length === 0) {
          en.repathTimer = 0.72;
          en.path = findPath(this.dungeon, en.x, en.y, en.lastSeenX, en.lastSeenY, 900);
        }
        this.followEnemyPath(en, dt, en.speed * (en.slowTimer > 0 ? 0.45 : 1));
        continue;
      }

      const hpRatio = en.hp / en.maxHp;

      // Terrifying multi-phase Boss transitions!
      if (en.isMiniBoss && en.phase === 1 && hpRatio < 0.58) {
        en.phase = 2;
        this.spawnVfx({ kind: 'war_cry', x: en.x, y: en.y, angle: 0, radius: 112, color: '#ff6e2b', life: 0.72, maxLife: 0.72 });
        this.audio.sfxBossWarn();
        this.shake(0.36, 5.2);
        this.showToast(`${en.name} ENRAGES — Phase II!`, '#ff6e2b');
        if (!en.summonDone) {
          en.summonDone = 1;
          this.summonBossAdds(en, 'iron_gaoler', 2);
        }
      }
      if (en.isBoss && en.phase === 1 && hpRatio < 0.65) {
        en.phase = 2;
        this.spawnVfx({ kind: 'war_cry', x: en.x, y: en.y, angle: 0, radius: 126, color: '#df69ff', life: 0.75, maxLife: 0.75 });
        this.audio.sfxBossWarn();
        this.shake(0.4, 5.5);
        this.showToast(`${en.name} ascends to Phase II!`, '#df69ff');
        if (!en.summonDone) {
          en.summonDone = 1;
          this.summonBossAdds(en, 'wraith', 3);
        }
      }
      if (en.isBoss && en.phase === 2 && hpRatio < 0.32) {
        en.phase = 3;
        this.bossEnragePulse = 1.0;
        this.spawnVfx({ kind: 'war_cry', x: en.x, y: en.y, angle: 0, radius: 148, color: '#ff3b8e', life: 0.9, maxLife: 0.9 });
        this.audio.sfxBossWarn();
        this.shake(0.55, 7);
        this.showToast('CATACLYSM — Heilbrynn the Damned enters Phase III!', '#ff3b8e');
        if ((en.summonDone ?? 0) < 2) {
          en.summonDone = 2;
          this.summonBossAdds(en, 'blood_mage', 2);
          this.summonBossAdds(en, 'abyssal_reaper', 1);
        }
      }
      if (en.isBoss && en.phase === 3) {
        this.bossEnragePulse = Math.max(this.bossEnragePulse, 0.45 + Math.sin(this.worldTime * 5) * 0.18);
      }

      // Tick independent staggered boss hazard telegraphs (Anvil Meteor Barrage / Sanctum Meteor Rain)
      if (en.extraTelegraphs && en.extraTelegraphs.length > 0) {
        for (let ti = en.extraTelegraphs.length - 1; ti >= 0; ti--) {
          const et = en.extraTelegraphs[ti];
          et.timer -= dt;
          if (et.timer <= 0) {
            en.extraTelegraphs.splice(ti, 1);
            this.audio.sfxExplosion(et.x - this.pl.x, Math.hypot(et.x - this.pl.x, et.y - this.pl.y));
            this.spawnVfx({
              kind: en.isBoss ? 'fire_blast' : 'earthsplitter',
              x: et.x,
              y: et.y,
              angle: 0,
              radius: et.radius,
              color: et.color,
              life: 0.42,
              maxLife: 0.42,
            });
            this.spawnDecal({
              kind: 'scorch',
              x: et.x,
              y: et.y,
              radius: et.radius * 0.72,
              angle: Math.random() * 6,
              color: et.color,
              life: 8,
              maxLife: 8,
            });
            this.shake(0.22, 3.8);
            if (Math.hypot(this.pl.x - et.x, this.pl.y - et.y) <= et.radius) {
              this.damagePlayer(en.damage * (et.damageMult ?? 1.28));
            }
          }
        }
      }

      // Active sustained boss maneuvers (Colossus Charge, Furnace Whirlwind, Oblivion Soul Beam)
      if (en.bossAction) {
        const ba = en.bossAction;
        ba.timer -= dt;
        ba.tickTimer -= dt;
        if (ba.kind === 'whirlwind') {
          const chaseSpd = en.speed * (en.phase === 2 ? 1.55 : 1.38);
          const ang = Math.atan2(dy, dx);
          en.facing = dx >= 0 ? 1 : -1;
          const nx = en.x + Math.cos(ang) * chaseSpd * dt;
          const ny = en.y + Math.sin(ang) * chaseSpd * dt;
          if (isWorldWalkable(this.dungeon, nx, en.y)) en.x = nx;
          if (isWorldWalkable(this.dungeon, en.x, ny)) en.y = ny;
          if (ba.tickTimer <= 0) {
            ba.tickTimer = 0.25;
            this.spawnVfx({
              kind: 'whirlwind',
              x: en.x,
              y: en.y - 6,
              angle: this.worldTime * 9,
              radius: 76,
              color: '#ff7e3a',
              life: 0.24,
              maxLife: 0.24,
            });
            this.shake(0.1, 2.4);
            if (Math.hypot(this.pl.x - en.x, this.pl.y - en.y) <= 78) {
              this.damagePlayer(en.damage * 0.62);
            }
            const sparkCount = en.phase === 2 ? 4 : 2;
            for (let si = 0; si < sparkCount; si++) {
              const sa = this.worldTime * 5 + (si * Math.PI * 2) / sparkCount;
              this.projectiles.push({
                id: eid('epr'),
                fromPlayer: false,
                x: en.x,
                y: en.y,
                vx: Math.cos(sa) * 142,
                vy: Math.sin(sa) * 142,
                radius: 4.5,
                damage: en.damage * 0.64,
                color: '#ff8a42',
                life: 1.4,
                maxLife: 1.4,
                kind: 'fireball',
              });
            }
          }
        } else if (ba.kind === 'charge') {
          const rushSpd = 330;
          const nx = en.x + Math.cos(ba.angle) * rushSpd * dt;
          const ny = en.y + Math.sin(ba.angle) * rushSpd * dt;
          let hitWall = false;
          if (isWorldWalkable(this.dungeon, nx, ny)) {
            en.x = nx;
            en.y = ny;
          } else {
            hitWall = true;
          }
          if (ba.tickTimer <= 0) {
            ba.tickTimer = 0.08;
            this.spawnDecal({ kind: 'scorch', x: en.x, y: en.y, radius: 18, angle: ba.angle, color: '#ff6e2b', life: 6, maxLife: 6 });
            this.spawnBurst(en.x, en.y, '#ff8e3a', 6);
            if (Math.hypot(this.pl.x - en.x, this.pl.y - en.y) <= en.size * 0.95) {
              this.damagePlayer(en.damage * 1.48);
              ba.timer = 0;
              this.spawnVfx({ kind: 'mace_slam', x: this.pl.x, y: this.pl.y, angle: ba.angle, radius: 46, color: '#ff6e2b', life: 0.34, maxLife: 0.34 });
              this.shake(0.28, 4.8);
            }
          }
          if (hitWall) {
            ba.timer = 0;
            this.audio.sfxExplosion(en.x - this.pl.x, dist);
            this.spawnVfx({ kind: 'earthsplitter', x: en.x, y: en.y, angle: 0, radius: 64, color: '#ff7e3a', life: 0.42, maxLife: 0.42 });
            this.shake(0.26, 4.5);
          }
        } else if (ba.kind === 'beam') {
          if (ba.tickTimer <= 0) {
            ba.tickTimer = 0.16;
            const bx2 = en.x + Math.cos(ba.angle) * 340;
            const by2 = en.y + Math.sin(ba.angle) * 340;
            const segDx = bx2 - en.x;
            const segDy = by2 - en.y;
            const len2 = segDx * segDx + segDy * segDy;
            const proj = len2 > 0 ? clamp(((this.pl.x - en.x) * segDx + (this.pl.y - en.y) * segDy) / len2, 0, 1) : 0;
            const px = en.x + proj * segDx;
            const py = en.y + proj * segDy;
            if (Math.hypot(this.pl.x - px, this.pl.y - py) <= 20) {
              this.damagePlayer(en.damage * 0.56);
            }
            this.spawnBurst(en.x + Math.cos(ba.angle) * 28, en.y + Math.sin(ba.angle) * 28, '#ff48b0', 4);
          }
        }

        if (ba.timer <= 0) {
          en.bossAction = undefined;
          en.bossCastName = undefined;
        }
        continue;
      }

      if (en.telegraph) {
        en.telegraph.timer -= dt;
        if (en.telegraph.timer <= 0) {
          const tg = en.telegraph;
          en.telegraph = undefined;
          if (tg.type === 'charge') {
            en.bossAction = {
              kind: 'charge',
              timer: 0.58,
              duration: 0.58,
              angle: tg.angle ?? Math.atan2(tg.y - en.y, tg.x - en.x),
              tx: tg.tx ?? tg.x,
              ty: tg.ty ?? tg.y,
              tickTimer: 0,
            };
            this.audio.sfxBossWarn();
          } else if (tg.type === 'beam') {
            en.bossAction = {
              kind: 'beam',
              timer: en.phase === 3 ? 0.95 : 0.78,
              duration: en.phase === 3 ? 0.95 : 0.78,
              angle: tg.angle ?? Math.atan2(tg.y - en.y, tg.x - en.x),
              tx: tg.tx ?? tg.x,
              ty: tg.ty ?? tg.y,
              tickTimer: 0,
            };
            this.audio.sfxExplosion(en.x - this.pl.x, dist);
            this.shake(0.32, 4.6);
          } else if (tg.type === 'cleave') {
            en.bossCastName = undefined;
            const cAng = tg.angle ?? Math.atan2(dy, dx);
            this.audio.sfxExplosion(en.x - this.pl.x, dist);
            this.spawnVfx({
              kind: 'sword_slash',
              x: en.x,
              y: en.y,
              angle: cAng,
              radius: tg.radius,
              color: '#ff6e2b',
              secondary: '#ffd27d',
              life: 0.36,
              maxLife: 0.36,
            });
            this.shake(0.28, 4.8);
            const pDist = Math.hypot(this.pl.x - en.x, this.pl.y - en.y);
            const pAng = Math.atan2(this.pl.y - en.y, this.pl.x - en.x);
            let diff = pAng - cAng;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (pDist <= tg.radius && Math.abs(diff) <= 1.15) {
              this.damagePlayer(en.damage * 1.62);
            }
            for (const off of [-0.45, -0.22, 0, 0.22, 0.45]) {
              const fa = cAng + off;
              this.projectiles.push({
                id: eid('epr'),
                fromPlayer: false,
                x: en.x,
                y: en.y,
                vx: Math.cos(fa) * 165,
                vy: Math.sin(fa) * 165,
                radius: 5,
                damage: en.damage * 0.8,
                color: '#ff8a3a',
                life: 1.5,
                maxLife: 1.5,
                kind: 'fireball',
              });
            }
          } else if (tg.type === 'blink') {
            en.bossCastName = undefined;
            const oldX = en.x;
            const oldY = en.y;
            const destX = tg.tx ?? tg.x;
            const destY = tg.ty ?? tg.y;
            if (isWorldWalkable(this.dungeon, destX, destY)) {
              en.x = destX;
              en.y = destY;
            }
            this.spawnVfx({
              kind: 'blink_tether',
              x: oldX,
              y: oldY,
              x2: en.x,
              y2: en.y,
              angle: 0,
              radius: 26,
              color: en.phase === 3 ? '#ff3b8e' : '#df69ff',
              life: 0.4,
              maxLife: 0.4,
            });
            this.spawnVfx({
              kind: 'war_cry',
              x: en.x,
              y: en.y,
              angle: 0,
              radius: tg.radius,
              color: '#df69ff',
              life: 0.5,
              maxLife: 0.5,
            });
            this.audio.sfxExplosion(en.x - this.pl.x, Math.hypot(en.x - this.pl.x, en.y - this.pl.y));
            this.shake(0.3, 4.6);
            if (Math.hypot(this.pl.x - en.x, this.pl.y - en.y) <= tg.radius) {
              this.damagePlayer(en.damage * 1.42);
            }
          } else if (tg.type === 'doom_ring') {
            en.bossCastName = undefined;
            this.audio.sfxExplosion(tg.x - this.pl.x, Math.hypot(tg.x - this.pl.x, tg.y - this.pl.y));
            this.spawnVfx({
              kind: 'frost_nova',
              x: tg.x,
              y: tg.y,
              angle: 0,
              radius: tg.radius,
              color: en.phase === 3 ? '#ff3b8e' : '#c94dff',
              life: 0.55,
              maxLife: 0.55,
            });
            this.shake(0.32, 5);
            if (Math.hypot(this.pl.x - tg.x, this.pl.y - tg.y) <= tg.radius) {
              this.damagePlayer(en.damage * 1.55);
            }
            const ringCount = en.phase === 3 ? 16 : 12;
            for (let ri = 0; ri < ringCount; ri++) {
              const a = (ri / ringCount) * Math.PI * 2;
              this.projectiles.push({
                id: eid('epr'),
                fromPlayer: false,
                x: tg.x,
                y: tg.y,
                vx: Math.cos(a) * 150,
                vy: Math.sin(a) * 150,
                radius: 5,
                damage: en.damage * 0.85,
                color: '#d966ff',
                life: 2.1,
                maxLife: 2.1,
                kind: 'void',
              });
            }
          } else {
            en.bossCastName = undefined;
            this.audio.sfxExplosion(tg.x - this.pl.x, Math.hypot(tg.x - this.pl.x, tg.y - this.pl.y));
            this.spawnVfx({
              kind: 'earthsplitter',
              x: tg.x,
              y: tg.y,
              angle: 0,
              radius: tg.radius,
              color: en.isBoss ? (en.phase === 3 ? '#ff3b8e' : '#df69ff') : '#ff6e2b',
              life: 0.52,
              maxLife: 0.52,
            });
            this.spawnDecal({ kind: 'crack', x: tg.x, y: tg.y, radius: tg.radius * 0.84, angle: Math.random() * 6, color: en.isBoss ? '#c94dff' : '#d97a32', life: 10, maxLife: 10 });
            this.shake(0.28, 4.8);
            if (Math.hypot(this.pl.x - tg.x, this.pl.y - tg.y) <= tg.radius) {
              this.damagePlayer(en.damage * (en.phase === 3 ? 1.62 : 1.44));
            }
            // Phase 2 Iron Warden & Phase 2+ Heilbrynn shockwave ring on slam impact!
            if ((en.isMiniBoss && en.phase === 2) || (en.isBoss && en.phase >= 2)) {
              const count = en.isBoss ? (en.phase === 3 ? 14 : 10) : 12;
              for (let i = 0; i < count; i++) {
                const a = (i / count) * Math.PI * 2 + this.worldTime * 0.5;
                this.projectiles.push({
                  id: eid('epr'),
                  fromPlayer: false,
                  x: tg.x,
                  y: tg.y,
                  vx: Math.cos(a) * 155,
                  vy: Math.sin(a) * 155,
                  radius: 4.5,
                  damage: en.damage * 0.78,
                  color: en.isBoss ? '#ff4fb8' : '#ff7e3a',
                  life: 1.75,
                  maxLife: 1.75,
                  kind: en.isBoss ? 'void' : 'fireball',
                });
              }
            }
          }
        }
        continue;
      }

      if (Math.abs(dx) > 1) en.facing = dx > 0 ? 1 : -1;

      // Brutal multi-phase Boss skill rotations
      if ((en.isBoss || en.isMiniBoss) && en.hasVision) {
        en.specialTimer -= dt;
        if (en.specialTimer <= 0) {
          const skillIdx = en.bossSkillIndex ?? 0;
          if (en.isBoss) {
            en.bossSkillIndex = (skillIdx + 1) % 8;
            en.specialTimer = en.phase === 3 ? 1.55 : en.phase === 2 ? 2.1 : 2.8;
            if (skillIdx === 0) {
              // 1. Abyssal Cataclysm
              en.bossCastName = 'Abyssal Cataclysm';
              const lead = this.computeLeadAim(en.x, en.y, 170, 0.9);
              en.telegraph = {
                type: 'slam',
                x: en.phase >= 2 ? lead.tx : this.pl.x,
                y: en.phase >= 2 ? lead.ty : this.pl.y,
                radius: en.phase === 3 ? 96 : 80,
                timer: en.phase === 3 ? 0.68 : 0.82,
                duration: en.phase === 3 ? 0.68 : 0.82,
              };
            } else if (skillIdx === 1) {
              // 2. Void Blossom Spiral
              en.bossCastName = 'Void Blossom Spiral';
              const count = en.phase === 3 ? 26 : en.phase === 2 ? 20 : 14;
              const spd = en.phase === 3 ? 156 : 138;
              for (let i = 0; i < count; i++) {
                const a = (i / count) * Math.PI * 2 + this.worldTime * 1.4;
                this.projectiles.push({
                  id: eid('epr'),
                  fromPlayer: false,
                  x: en.x,
                  y: en.y,
                  vx: Math.cos(a) * spd,
                  vy: Math.sin(a) * spd,
                  radius: 5,
                  damage: en.damage * 0.88,
                  color: en.phase === 3 ? '#ff3b8e' : '#df69ff',
                  life: 2.5,
                  maxLife: 2.5,
                  kind: 'void',
                });
              }
              if (en.phase === 3) {
                for (let i = 0; i < 14; i++) {
                  const a = (i / 14) * Math.PI * 2 - this.worldTime * 1.1;
                  this.projectiles.push({
                    id: eid('epr'),
                    fromPlayer: false,
                    x: en.x,
                    y: en.y,
                    vx: Math.cos(a) * 116,
                    vy: Math.sin(a) * 116,
                    radius: 4.8,
                    damage: en.damage * 0.82,
                    color: '#a84dff',
                    life: 2.7,
                    maxLife: 2.7,
                    kind: 'void',
                  });
                }
              }
              this.audio.sfxCast(en.x - this.pl.x, dist);
              en.bossCastName = undefined;
            } else if (skillIdx === 2) {
              // 3. Sovereign Judgment Fan
              const spd = 212;
              const lead = this.computeLeadAim(en.x, en.y, spd, 1.0);
              en.aimGlint = { tx: lead.tx, ty: lead.ty, timer: 0.42, duration: 0.42, color: '#ff3b8e' };
              const offsets = en.phase === 3 ? [-0.34, -0.22, -0.11, 0, 0.11, 0.22, 0.34] : [-0.24, -0.12, 0, 0.12, 0.24];
              for (const offset of offsets) {
                const a = lead.angle + offset;
                this.projectiles.push({
                  id: eid('epr'),
                  fromPlayer: false,
                  x: en.x,
                  y: en.y,
                  vx: Math.cos(a) * spd,
                  vy: Math.sin(a) * spd,
                  radius: 5.5,
                  damage: en.damage * 0.96,
                  color: '#ff52a8',
                  life: 2.1,
                  maxLife: 2.1,
                  kind: 'void',
                });
              }
              this.audio.sfxCast(en.x - this.pl.x, dist);
            } else if (skillIdx === 3) {
              // 4. Sanctum Meteor Rain
              en.extraTelegraphs = en.extraTelegraphs ?? [];
              const meteorCount = en.phase === 3 ? 6 : en.phase === 2 ? 5 : 4;
              for (let mi = 0; mi < meteorCount; mi++) {
                const mx = clamp(this.pl.x + (Math.random() - 0.5) * 140, 24, WORLD_W - 24);
                const my = clamp(this.pl.y + (Math.random() - 0.5) * 140, 24, WORLD_H - 24);
                const dur = 0.72 + mi * 0.22;
                en.extraTelegraphs.push({
                  kind: 'meteor',
                  x: mx,
                  y: my,
                  radius: en.phase === 3 ? 52 : 44,
                  timer: dur,
                  duration: dur,
                  color: en.phase === 3 ? '#ff3b8e' : '#c95cf5',
                  damageMult: 1.25,
                });
              }
              this.audio.sfxBossWarn();
            } else if (skillIdx === 4) {
              // 5. Oblivion Soul Beam
              en.bossCastName = 'Oblivion Soul Beam';
              const lead = this.computeLeadAim(en.x, en.y, 400, 0.7);
              en.telegraph = {
                type: 'beam',
                x: en.x,
                y: en.y,
                tx: lead.tx,
                ty: lead.ty,
                angle: lead.angle,
                radius: 340,
                timer: en.phase === 3 ? 0.68 : 0.82,
                duration: en.phase === 3 ? 0.68 : 0.82,
              };
              this.audio.sfxBossWarn();
            } else if (skillIdx === 5) {
              // 6. Sanctum Blink Shatter
              const flankAng = Math.atan2(dy, dx) + (Math.random() < 0.5 ? 1.4 : -1.4);
              const bx = clamp(this.pl.x + Math.cos(flankAng) * 78, 32, WORLD_W - 32);
              const by = clamp(this.pl.y + Math.sin(flankAng) * 78, 32, WORLD_H - 32);
              if (isWorldWalkable(this.dungeon, bx, by)) {
                en.bossCastName = 'Sanctum Blink Shatter';
                en.telegraph = {
                  type: 'blink',
                  x: en.x,
                  y: en.y,
                  tx: bx,
                  ty: by,
                  radius: 92,
                  timer: 0.62,
                  duration: 0.62,
                };
              } else {
                en.bossCastName = 'Ring of Damnation';
                en.telegraph = {
                  type: 'doom_ring',
                  x: en.x,
                  y: en.y,
                  radius: 104,
                  timer: 0.78,
                  duration: 0.78,
                };
              }
            } else if (skillIdx === 6) {
              // 7. Ring of Damnation
              en.bossCastName = 'Ring of Damnation';
              en.telegraph = {
                type: 'doom_ring',
                x: this.pl.x,
                y: this.pl.y,
                radius: en.phase === 3 ? 112 : 98,
                timer: en.phase === 3 ? 0.72 : 0.85,
                duration: en.phase === 3 ? 0.72 : 0.85,
              };
              this.audio.sfxBossWarn();
            } else {
              // 8. Sovereign Legion Summon + Void Pulse
              const activeAdds = this.enemies.filter((e) => !e.isBoss && !e.isMiniBoss).length;
              if (activeAdds < 5) {
                this.summonBossAdds(en, en.phase === 3 ? 'abyssal_reaper' : 'wraith', 2);
              }
              this.spawnVfx({ kind: 'war_cry', x: en.x, y: en.y, angle: 0, radius: 110, color: '#df69ff', life: 0.55, maxLife: 0.55 });
              this.audio.sfxBossWarn();
              for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                this.projectiles.push({
                  id: eid('epr'),
                  fromPlayer: false,
                  x: en.x,
                  y: en.y,
                  vx: Math.cos(a) * 145,
                  vy: Math.sin(a) * 145,
                  radius: 4.8,
                  damage: en.damage * 0.82,
                  color: '#c95cf5',
                  life: 2.0,
                  maxLife: 2.0,
                  kind: 'void',
                });
              }
            }
          } else {
            // IRON WARDEN (6-Skill Boss Rotation)
            en.bossSkillIndex = (skillIdx + 1) % 6;
            en.specialTimer = en.phase === 2 ? 2.15 : 2.95;
            if (skillIdx === 0) {
              // 1. Molten Earthsplitter
              en.bossCastName = 'Molten Earthsplitter';
              const lead = this.computeLeadAim(en.x, en.y, 160, 0.75);
              en.telegraph = {
                type: 'slam',
                x: en.phase === 2 ? lead.tx : this.pl.x,
                y: en.phase === 2 ? lead.ty : this.pl.y,
                radius: en.phase === 2 ? 82 : 68,
                timer: en.phase === 2 ? 0.7 : 0.84,
                duration: en.phase === 2 ? 0.7 : 0.84,
              };
            } else if (skillIdx === 1) {
              // 2. Colossus Charge
              en.bossCastName = 'Colossus Charge';
              const cAng = Math.atan2(dy, dx);
              en.telegraph = {
                type: 'charge',
                x: en.x,
                y: en.y,
                tx: en.x + Math.cos(cAng) * 185,
                ty: en.y + Math.sin(cAng) * 185,
                angle: cAng,
                radius: 36,
                timer: 0.65,
                duration: 0.65,
              };
              this.audio.sfxBossWarn();
            } else if (skillIdx === 2) {
              // 3. Ironbreaker Cleave
              en.bossCastName = 'Ironbreaker Cleave';
              en.telegraph = {
                type: 'cleave',
                x: en.x,
                y: en.y,
                angle: Math.atan2(dy, dx),
                radius: en.phase === 2 ? 104 : 92,
                timer: 0.68,
                duration: 0.68,
              };
              this.audio.sfxBossWarn();
            } else if (skillIdx === 3) {
              // 4. Furnace Whirlwind
              en.bossCastName = 'Furnace Whirlwind';
              en.bossAction = {
                kind: 'whirlwind',
                timer: en.phase === 2 ? 1.9 : 1.55,
                duration: en.phase === 2 ? 1.9 : 1.55,
                angle: 0,
                tx: this.pl.x,
                ty: this.pl.y,
                tickTimer: 0,
              };
              this.audio.sfxBossWarn();
            } else if (skillIdx === 4) {
              // 5. Anvil Meteor Barrage
              en.extraTelegraphs = en.extraTelegraphs ?? [];
              const count = en.phase === 2 ? 4 : 3;
              for (let mi = 0; mi < count; mi++) {
                const mx = clamp(this.pl.x + (Math.random() - 0.5) * 120, 24, WORLD_W - 24);
                const my = clamp(this.pl.y + (Math.random() - 0.5) * 120, 24, WORLD_H - 24);
                const dur = 0.72 + mi * 0.24;
                en.extraTelegraphs.push({
                  kind: 'meteor',
                  x: mx,
                  y: my,
                  radius: 48,
                  timer: dur,
                  duration: dur,
                  color: '#ff7e3a',
                  damageMult: 1.32,
                });
              }
              this.audio.sfxBossWarn();
            } else {
              // 6. Siege Mortar & Reinforcements
              const cAng = Math.atan2(dy, dx);
              const offsets = en.phase === 2 ? [-0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42] : [-0.3, -0.15, 0, 0.15, 0.3];
              for (const off of offsets) {
                const a = cAng + off;
                this.projectiles.push({
                  id: eid('epr'),
                  fromPlayer: false,
                  x: en.x,
                  y: en.y,
                  vx: Math.cos(a) * 168,
                  vy: Math.sin(a) * 168,
                  radius: 5.5,
                  damage: en.damage * 0.88,
                  color: '#ff7e3a',
                  life: 1.9,
                  maxLife: 1.9,
                  kind: 'fireball',
                });
              }
              if (en.phase === 2 && this.enemies.filter((e) => !e.isBoss && !e.isMiniBoss).length < 4) {
                this.summonBossAdds(en, 'hound', 2);
              }
              this.audio.sfxCast(en.x - this.pl.x, dist);
            }
          }
          continue;
        }
      }

      const spd = en.speed * (en.slowTimer > 0 ? 0.45 : 1);

      if (en.isRanged && dist < 62) {
        const bx = en.x - (dx / Math.max(1, dist)) * spd * 0.72 * dt;
        const by = en.y - (dy / Math.max(1, dist)) * spd * 0.72 * dt;
        if (isWorldWalkable(this.dungeon, bx, by)) {
          en.x = bx;
          en.y = by;
        }
      } else if (dist > en.range) {
        const targetX = en.isBoss ? this.pl.x : this.pl.x + Math.cos(en.flankAngle) * 14;
        const targetY = en.isBoss ? this.pl.y : this.pl.y + Math.sin(en.flankAngle) * 14;
        const fdx = targetX - en.x;
        const fdy = targetY - en.y;
        const fdist = Math.max(1, Math.hypot(fdx, fdy));
        const nx = en.x + (fdx / fdist) * spd * dt;
        const ny = en.y + (fdy / fdist) * spd * dt;
        if (isWorldWalkable(this.dungeon, nx, ny)) {
          en.x = nx;
          en.y = ny;
        } else if (isWorldWalkable(this.dungeon, nx, en.y)) {
          en.x = nx;
        } else if (isWorldWalkable(this.dungeon, en.x, ny)) {
          en.y = ny;
        }
      }

      if (dist <= en.range + (en.isMiniBoss ? 14 : 6) && en.hasVision && en.attackTimer <= 0) {
        en.attackTimer = en.attackCd * (en.phase === 3 ? 0.68 : en.phase === 2 ? 0.78 : 1);
        let ang = Math.atan2(dy, dx);
        if (en.isRanged) {
          const post5 = Math.max(0, this.floor - 5);
          const projSpeed =
            en.templateId === 'bone_archer'
              ? 205 + post5 * 7
              : en.templateId === 'blood_mage'
              ? 182 + post5 * 6
              : en.isBoss
              ? 198
              : 148 + post5 * 7;

          // After Floor 5 (and for Heilbrynn the Damned), advanced ranged creeps solve the quadratic intercept equation to lead shots!
          if (this.floor > 5 || en.isBoss) {
            const lead = this.computeLeadAim(en.x, en.y, projSpeed, en.isBoss ? 1.0 : 0.96);
            ang = lead.angle;
            if (lead.predicted) {
              en.aimGlint = {
                tx: lead.tx,
                ty: lead.ty,
                timer: 0.28,
                duration: 0.28,
                color: en.projColor,
              };
            }
          }

          this.spawnVfx({
            kind: 'muzzle_flash',
            x: en.x + Math.cos(ang) * 14,
            y: en.y + Math.sin(ang) * 14,
            angle: ang,
            radius: en.isBoss ? 20 : 9,
            color: en.projColor,
            life: 0.16,
            maxLife: 0.16,
          });
          const bossSpread = en.isBoss && en.phase >= 2 ? [-0.14, 0, 0.14] : [0];
          for (const off of bossSpread) {
            const shotAng = ang + off;
            this.projectiles.push({
              id: eid('epr'),
              fromPlayer: false,
              x: en.x,
              y: en.y,
              vx: Math.cos(shotAng) * projSpeed,
              vy: Math.sin(shotAng) * projSpeed,
              radius: en.isBoss ? 5.5 : en.templateId === 'blood_mage' ? 4.4 : 4,
              damage: en.damage,
              color: en.projColor,
              life: 2.0,
              maxLife: 2.0,
              kind:
                en.templateId === 'goblin' || en.templateId === 'bone_archer'
                  ? 'arrow'
                  : en.templateId === 'blood_mage'
                  ? 'fireball'
                  : en.templateId === 'frost_lich'
                  ? 'frost'
                  : 'void',
            });
          }
          this.audio.sfxCast(en.x - this.pl.x, dist);
        } else {
          if (en.isMimic) {
            this.spawnVfx({ kind: 'mimic_bite', x: this.pl.x, y: this.pl.y, angle: ang, radius: 18, color: '#ff3b5c', life: 0.28, maxLife: 0.28 });
          } else if (en.templateId === 'slime' || en.templateId === 'spore_cap') {
            this.spawnVfx({ kind: 'acid_splash', x: this.pl.x, y: this.pl.y, angle: ang, radius: 16, color: '#5ec97e', life: 0.28, maxLife: 0.28 });
          } else if (en.templateId === 'golem' || en.templateId === 'iron_warden') {
            this.spawnVfx({ kind: 'mace_slam', x: this.pl.x, y: this.pl.y, angle: ang, radius: en.isMiniBoss ? 62 : 24, color: en.isMiniBoss ? '#ff7e3a' : '#d9a46b', life: 0.34, maxLife: 0.34 });
          } else if (en.templateId === 'ash_stalker') {
            this.spawnVfx({ kind: 'dagger_cross', x: this.pl.x, y: this.pl.y, angle: ang, radius: 17, color: '#ff527d', life: 0.22, maxLife: 0.22 });
          } else {
            const slashCol =
              en.templateId === 'hound'
                ? '#ff7e2b'
                : en.templateId === 'wraith'
                ? '#7ce3ff'
                : en.templateId === 'dark_knight'
                ? '#ff4f64'
                : '#e05a5a';
            this.spawnVfx({
              kind: 'enemy_slash',
              x: en.x,
              y: en.y,
              angle: ang,
              radius: en.templateId === 'iron_brute' || en.templateId === 'dark_knight' ? 26 : 22,
              color: slashCol,
              secondary: '#ffd4c2',
              life: 0.24,
              maxLife: 0.24,
            });
          }
          this.damagePlayer(en.damage);
        }
      }
    }
  }

  private followEnemyPath(en: Enemy, dt: number, speed: number): void {
    if (en.path.length === 0) return;
    const wp = en.path[0];
    const dx = wp.x - en.x;
    const dy = wp.y - en.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 5) {
      en.path.shift();
      return;
    }
    const step = Math.min(dist, speed * dt);
    const nx = en.x + (dx / dist) * step;
    const ny = en.y + (dy / dist) * step;
    if (isWorldWalkable(this.dungeon, nx, ny)) {
      en.x = nx;
      en.y = ny;
      if (Math.abs(dx) > 0.5) en.facing = dx > 0 ? 1 : -1;
    } else {
      en.path = [];
    }
  }

  private damagePlayer(rawDmg: number): void {
    if (this.godMode) {
      const stats = this.getStats();
      this.pl.hp = stats.maxHp;
      this.spawnText(this.pl.x, this.pl.y - 14, 'IMMUNE', '#5ec97e');
      return;
    }
    const stats = this.getStats();
    if (Math.random() < stats.dodge) {
      this.spawnText(this.pl.x, this.pl.y - 14, 'DODGE', '#a3c9e8');
      return;
    }
    const reduced = Math.max(2, Math.round(rawDmg * (100 / (100 + stats.armor * 4.2))));
    this.pl.hp = Math.max(0, this.pl.hp - reduced);
    this.pl.hitFlash = 0.22;
    this.hurtVignette = 0.55;
    this.audio.sfxPlayerHurt();
    this.shake(0.16, 3.2);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.03);
    const dmgRatio = Math.min(1, reduced / Math.max(1, stats.maxHp * 0.22));
    this.gamepad.rumble('playerHurt', 0.65 + dmgRatio * 0.45);
    if (this.settings.damageNumbers) {
      this.spawnText(this.pl.x, this.pl.y - 16, `-${reduced}`, '#ff6b6b');
    }
    this.spawnBurst(this.pl.x, this.pl.y, '#e04156', 6);

    if (this.pl.hp <= 0) {
      this.mode = 'gameOver';
      if (!this.checkpoint && this.savedAtCampFloor === null) {
        this.clearSave();
      }
      this.emit();
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.kind === 'fireball' && Math.random() < 0.7) {
        this.particles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 18, vy: (Math.random() - 0.5) * 18, size: 2, color: '#ff9642', life: 0.22, maxLife: 0.22 });
      }
      if (p.kind === 'dagger' && Math.random() < 0.45) {
        this.particles.push({ x: p.x, y: p.y, vx: 0, vy: 8, size: 1.5, color: '#5ec97e', life: 0.2, maxLife: 0.2 });
      }
      if (p.fromPlayer && p.kind === 'void' && Math.random() < 0.7) {
        this.particles.push({
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 16,
          vy: (Math.random() - 0.5) * 16,
          size: Math.random() < 0.5 ? 2 : 1.5,
          color: Math.random() < 0.4 ? '#12071d' : '#c85cff',
          life: 0.22,
          maxLife: 0.22,
        });
      }

      if (p.life <= 0 || !isWorldWalkable(this.dungeon, p.x, p.y)) {
        if (p.aoe) this.triggerProjectileAoe(p);
        this.spawnBurst(p.x, p.y, p.fromPlayer && p.kind === 'void' ? '#c85cff' : p.color, 4);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        let hit = false;
        for (const en of [...this.enemies]) {
          const dFeet = Math.hypot(en.x - p.x, en.y - p.y);
          const dTorso = en.isBoss || en.isMiniBoss ? Math.hypot(en.x - p.x, en.y - en.size * 0.68 - p.y) : dFeet;
          if (Math.min(dFeet, dTorso) <= en.size + p.radius) {
            hit = true;
            if (p.aoe) {
              this.triggerProjectileAoe(p);
            } else {
              this.damageEnemy(en, p.damage);
              if (p.status === 'burn') en.burnTimer = Math.max(en.burnTimer, 2.5);
              if (p.status === 'poison') en.poisonTimer = Math.max(en.poisonTimer, 3.5);
            }
            break;
          }
        }
        if (hit) this.projectiles.splice(i, 1);
      } else {
        if (Math.hypot(this.pl.x - p.x, this.pl.y - p.y) <= 9 + p.radius) {
          this.damagePlayer(p.damage);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private triggerProjectileAoe(p: Projectile): void {
    const r = p.aoe ?? 40;
    const isVoidAoe = p.fromPlayer && p.kind === 'void';
    this.spawnVfx({
      kind: 'fire_blast',
      x: p.x,
      y: p.y,
      angle: 0,
      radius: r,
      color: isVoidAoe ? '#12071d' : p.color,
      secondary: isVoidAoe ? '#c85cff' : undefined,
      life: 0.42,
      maxLife: 0.42,
      style: isVoidAoe ? 'demiurge' : undefined,
    });
    this.spawnDecal({ kind: 'scorch', x: p.x, y: p.y, radius: r * 0.72, angle: Math.random() * 6, color: isVoidAoe ? '#c85cff' : '#ff6a26', life: 10, maxLife: 10 });
    if (isVoidAoe) {
      this.spawnBurst(p.x, p.y, '#12071d', 7);
      this.spawnBurst(p.x, p.y, '#c85cff', 8);
    } else {
      this.spawnBurst(p.x, p.y, p.color, 14);
    }
    this.audio.sfxExplosion(p.x - this.pl.x, Math.hypot(p.x - this.pl.x, p.y - this.pl.y));
    this.shake(0.15, 2.8);
    for (const en of [...this.enemies]) {
      if (Math.hypot(en.x - p.x, en.y - p.y) <= r + en.size * 0.4) {
        this.damageEnemy(en, p.damage);
        if (p.status === 'burn') en.burnTimer = Math.max(en.burnTimer, 3);
      }
    }
  }

  // --- RICHER RENDERING ---
  private draw(): void {
    const x = this.ctx;
    x.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0);
    x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, this.viewW, this.viewH);

    if (this.mode === 'menu') {
      this.drawMenuBackdrop(x);
      return;
    }

    const theme = FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, this.floor - 1)];
    x.fillStyle = '#07060a';
    x.fillRect(0, 0, this.viewW, this.viewH);

    x.save();
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      sx = (Math.random() - 0.5) * 2 * this.shakeMag;
      sy = (Math.random() - 0.5) * 2 * this.shakeMag;
    }
    x.scale(this.Z, this.Z);
    x.translate(-this.CAM.x + sx, -this.CAM.y + sy);

    const tx0 = Math.max(0, Math.floor(this.CAM.x / TILE) - 1);
    const ty0 = Math.max(0, Math.floor(this.CAM.y / TILE) - 1);
    const tx1 = Math.min(GRID_W - 1, Math.ceil((this.CAM.x + this.vw()) / TILE) + 1);
    const ty1 = Math.min(GRID_H - 1, Math.ceil((this.CAM.y + this.vh()) / TILE) + 1);
    const visX0 = (tx0 - 2) * TILE;
    const visY0 = (ty0 - 2) * TILE;
    const visX1 = (tx1 + 3) * TILE;
    const visY1 = (ty1 + 3) * TILE;

    // Single-blit pre-baked static dungeon terrain for ultra-high FPS!
    if (this.terrainCanvas && this.terrainFullyPreloaded) {
      const srcX = Math.max(0, tx0 * TILE);
      const srcY = Math.max(0, ty0 * TILE);
      const srcW = Math.min(WORLD_W - srcX, (tx1 - tx0 + 1) * TILE);
      const srcH = Math.min(WORLD_H - srcY, (ty1 - ty0 + 1) * TILE);
      if (srcW > 0 && srcH > 0) {
        x.drawImage(this.terrainCanvas, srcX, srcY, srcW, srcH, srcX, srcY, srcW, srcH);
      }
    } else {
      x.fillStyle = theme.floorA;
      x.fillRect(tx0 * TILE, ty0 * TILE, (tx1 - tx0 + 1) * TILE, (ty1 - ty0 + 1) * TILE);
    }

    // Subtle carved sanctum floor rune circle around the exit stairs (only once explored)
    const stairsVisible = this.isTileExplored(this.dungeon.stairsX, this.dungeon.stairsY);
    if (stairsVisible && this.settings.quality !== 'potato') {
      x.save();
      x.strokeStyle = this.floorCleared ? 'rgba(114,212,255,0.24)' : 'rgba(190,155,215,0.12)';
      x.lineWidth = 1;
      x.beginPath();
      x.arc(this.dungeon.stairsX, this.dungeon.stairsY, 22, 0, Math.PI * 2);
      x.stroke();
      x.restore();
    }

    // Persistent ground decals (scorch marks, cracks, frost crystals, blood splatter, runes)
    if (this.settings.quality !== 'potato') {
      for (const d of this.decals) {
        if (d.x < visX0 || d.x > visX1 || d.y < visY0 || d.y > visY1) continue;
        if (this.isTileExplored(d.x, d.y)) drawDecal(x, d);
      }
    }

    if (stairsVisible) {
      this.drawStairs(x, this.dungeon.stairsX, this.dungeon.stairsY);
    }

    for (const tr of this.dungeon.traps) {
      if (tr.x < visX0 || tr.x > visX1 || tr.y < visY0 || tr.y > visY1) continue;
      if (!this.isTileExplored(tr.x, tr.y)) continue;
      drawTrap16Bit(x, tr, this.worldTime);
    }

    for (const pz of this.dungeon.puzzles) {
      for (const pl of pz.plates) {
        if (pl.x < visX0 || pl.x > visX1 || pl.y < visY0 || pl.y > visY1) continue;
        if (!this.isTileExplored(pl.x, pl.y)) continue;
        drawPuzzlePlate16Bit(x, pl, pz, this.worldTime);
      }
    }

    if (this.pl.moveMarker) {
      const m = this.pl.moveMarker;
      const r = 4 + (1 - m.timer / 0.48) * 10;
      x.strokeStyle = m.color;
      x.globalAlpha = clamp(m.timer * 2, 0, 0.9);
      x.lineWidth = 1;
      x.beginPath();
      x.arc(m.x, m.y, r, 0, Math.PI * 2);
      x.stroke();
      x.globalAlpha = 1;
    }

    // Boss telegraphs & predictive aim-glint trajectory lines (F6+ & Heilbrynn the Damned!)
    for (const en of this.enemies) {
      if (!this.isTileActive(en.x, en.y) && !(en.isBoss && en.aggro)) continue;
      if (en.aimGlint) {
        const g = en.aimGlint;
        const alpha = clamp(g.timer / g.duration, 0, 1);
        x.save();
        x.globalAlpha = alpha * 0.55;
        x.strokeStyle = g.color;
        x.lineWidth = 0.85;
        x.setLineDash([3, 3]);
        x.beginPath();
        x.moveTo(en.x, en.y - 2);
        x.lineTo(g.tx, g.ty);
        x.stroke();
        x.setLineDash([]);
        x.globalAlpha = alpha * 0.85;
        x.fillStyle = g.color;
        x.beginPath();
        x.arc(g.tx, g.ty, 2.5, 0, Math.PI * 2);
        x.fill();
        x.restore();
      }
      if (en.extraTelegraphs && en.extraTelegraphs.length > 0) {
        for (const et of en.extraTelegraphs) {
          const pct = clamp(1 - et.timer / et.duration, 0, 1);
          x.save();
          x.fillStyle = `${et.color}30`;
          x.beginPath();
          x.arc(et.x, et.y, et.radius, 0, Math.PI * 2);
          x.fill();
          x.strokeStyle = et.color;
          x.lineWidth = 1.6;
          x.beginPath();
          x.arc(et.x, et.y, et.radius * pct, 0, Math.PI * 2);
          x.stroke();
          x.restore();
        }
      }
      if (en.bossAction?.kind === 'beam') {
        const ba = en.bossAction;
        const bx2 = en.x + Math.cos(ba.angle) * 340;
        const by2 = en.y + Math.sin(ba.angle) * 340;
        x.save();
        x.strokeStyle = 'rgba(255,59,168,0.45)';
        x.lineWidth = 24 + Math.sin(this.worldTime * 36) * 4;
        x.lineCap = 'round';
        x.beginPath();
        x.moveTo(en.x, en.y - 16);
        x.lineTo(bx2, by2);
        x.stroke();
        x.strokeStyle = '#ff9ee2';
        x.lineWidth = 9;
        x.beginPath();
        x.moveTo(en.x, en.y - 16);
        x.lineTo(bx2, by2);
        x.stroke();
        x.strokeStyle = '#ffffff';
        x.lineWidth = 3.5;
        x.beginPath();
        x.moveTo(en.x, en.y - 16);
        x.lineTo(bx2, by2);
        x.stroke();
        x.restore();
      }
      if (en.telegraph) {
        const tg = en.telegraph;
        const pct = clamp(1 - tg.timer / tg.duration, 0, 1);
        const col = en.isBoss ? (en.phase === 3 ? '#ff3b8e' : '#df69ff') : '#ff6e2b';
        x.save();
        if (tg.type === 'charge') {
          const ang = tg.angle ?? 0;
          const endX = tg.tx ?? tg.x + Math.cos(ang) * 180;
          const endY = tg.ty ?? tg.y + Math.sin(ang) * 180;
          x.strokeStyle = 'rgba(255,110,43,0.34)';
          x.lineWidth = 34;
          x.lineCap = 'round';
          x.beginPath();
          x.moveTo(tg.x, tg.y);
          x.lineTo(endX, endY);
          x.stroke();
          x.strokeStyle = col;
          x.lineWidth = 2;
          x.setLineDash([6, 4]);
          x.beginPath();
          x.moveTo(tg.x, tg.y);
          x.lineTo(endX, endY);
          x.stroke();
          x.setLineDash([]);
        } else if (tg.type === 'cleave') {
          const cAng = tg.angle ?? 0;
          x.fillStyle = 'rgba(255,95,43,0.22)';
          x.beginPath();
          x.moveTo(tg.x, tg.y);
          x.arc(tg.x, tg.y, tg.radius, cAng - 1.12, cAng + 1.12);
          x.closePath();
          x.fill();
          x.strokeStyle = col;
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(tg.x, tg.y);
          x.arc(tg.x, tg.y, tg.radius * pct, cAng - 1.12, cAng + 1.12);
          x.closePath();
          x.stroke();
        } else if (tg.type === 'beam') {
          const bAng = tg.angle ?? 0;
          const endX = en.x + Math.cos(bAng) * tg.radius;
          const endY = en.y + Math.sin(bAng) * tg.radius;
          x.strokeStyle = 'rgba(255,59,142,0.28)';
          x.lineWidth = 20;
          x.beginPath();
          x.moveTo(en.x, en.y - 14);
          x.lineTo(endX, endY);
          x.stroke();
          x.strokeStyle = col;
          x.lineWidth = 2 + pct * 3;
          x.beginPath();
          x.moveTo(en.x, en.y - 14);
          x.lineTo(endX, endY);
          x.stroke();
        } else if (tg.type === 'blink') {
          const destX = tg.tx ?? tg.x;
          const destY = tg.ty ?? tg.y;
          x.strokeStyle = col;
          x.lineWidth = 1.6;
          x.setLineDash([4, 4]);
          x.beginPath();
          x.moveTo(en.x, en.y);
          x.lineTo(destX, destY);
          x.stroke();
          x.setLineDash([]);
          x.fillStyle = 'rgba(223,105,255,0.2)';
          x.beginPath();
          x.arc(destX, destY, tg.radius, 0, Math.PI * 2);
          x.fill();
          x.beginPath();
          x.arc(destX, destY, tg.radius * pct, 0, Math.PI * 2);
          x.stroke();
        } else {
          x.fillStyle = en.isBoss
            ? en.phase === 3
              ? 'rgba(255,59,142,0.24)'
              : 'rgba(223,105,255,0.20)'
            : 'rgba(255,90,50,0.22)';
          x.beginPath();
          x.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2);
          x.fill();
          x.strokeStyle = col;
          x.lineWidth = tg.type === 'doom_ring' ? 2.4 : 1.8;
          x.beginPath();
          x.arc(tg.x, tg.y, tg.radius * pct, 0, Math.PI * 2);
          x.stroke();
        }
        x.restore();
      }
    }

    for (const r of this.rings) {
      x.strokeStyle = r.color;
      x.globalAlpha = clamp(r.life / r.maxLife, 0, 1);
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      x.stroke();
    }
    x.globalAlpha = 1;

    // Depth-sorted entities & queued native-pixel labels
    const drawList: { y: number; fn: () => void }[] = [];
    const worldLabels: Array<{
      x: number;
      y: number;
      text: string;
      size: number;
      font: 'mono' | 'display';
      color: string;
    }> = [];

    for (const p of this.dungeon.props) {
      if (p.broken || p.x < visX0 || p.x > visX1 || p.y < visY0 || p.y > visY1) continue;
      if (!this.isTileExplored(p.x, p.y)) continue;
      if (p.kind === 'bones') {
        x.fillStyle = '#756f68';
        x.fillRect(p.x - 3, p.y, 4, 1);
        x.fillRect(p.x - 1, p.y - 2, 2, 2);
        continue;
      }
      drawList.push({
        y: p.y,
        fn: () => {
          if (p.kind === 'torch') {
            const flick = Math.sin(this.worldTime * 11 + p.x) * 2.5;
            const q = this.settings.quality;
            if (q !== 'potato') {
              const rad = q === 'ultra' ? 56 : q === 'high' ? 46 : q === 'medium' ? 38 : 28;
              const g = x.createRadialGradient(p.x, p.y - 4, 2, p.x, p.y - 4, rad + flick);
              g.addColorStop(0, `${theme.torchColor}${q === 'ultra' ? '66' : '48'}`);
              g.addColorStop(0.55, `${theme.torchColor}${q === 'ultra' ? '26' : '16'}`);
              g.addColorStop(1, 'rgba(0,0,0,0)');
              x.fillStyle = g;
              x.fillRect(p.x - rad - 4, p.y - rad - 8, (rad + 4) * 2, (rad + 4) * 2);
            }
            x.fillStyle = '#40342e';
            x.fillRect(p.x - 2, p.y - 2, 4, 3);
            x.fillStyle = '#5c3c24';
            x.fillRect(p.x - 1, p.y - 6, 2, 7);
            x.fillStyle = theme.torchColor;
            x.fillRect(p.x - 2, p.y - 9 + (flick > 0 ? 0 : 1), 4, 4);
            x.fillStyle = '#fff5bd';
            x.fillRect(p.x - 1, p.y - 8, 2, 2);
          } else if (p.kind === 'pillar') {
            x.fillStyle = 'rgba(0,0,0,0.48)';
            x.fillRect(p.x - 8, p.y + 4, 16, 4);
            x.fillStyle = theme.wallFace;
            x.fillRect(p.x - 6, p.y - 14, 12, 20);
            x.fillStyle = theme.wallTop;
            x.fillRect(p.x - 7, p.y - 16, 14, 6);
            x.fillStyle = 'rgba(255,255,255,0.1)';
            x.fillRect(p.x - 5, p.y - 12, 2, 16);
            x.fillStyle = 'rgba(0,0,0,0.28)';
            x.fillRect(p.x + 3, p.y - 12, 3, 16);
          } else if (p.kind === 'crate') {
            const sp = getSprite('crate');
            if (sp) x.drawImage(sp, Math.round(p.x - 8), Math.round(p.y - 10), sp.width / SPRITE_HD_SCALE, sp.height / SPRITE_HD_SCALE);
          } else if (p.kind === 'merchant') {
            const bob = Math.sin(this.worldTime * 3) * 1;
            const g = x.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34);
            g.addColorStop(0, 'rgba(242,184,75,0.32)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            x.fillStyle = g;
            x.fillRect(p.x - 34, p.y - 34, 68, 68);
            drawNpc16Bit(x, { spriteKey: 'npc_merchant', x: p.x, y: p.y + 4, accent: '#f2b84b' }, this.worldTime);
            worldLabels.push({ x: p.x, y: p.y - 23 + bob, text: 'MERCHANT', size: 5, font: 'mono', color: '#f2b84b' });
          }
        },
      });
    }

    for (const lv of this.dungeon.levers) {
      if (lv.x < visX0 || lv.x > visX1 || lv.y < visY0 || lv.y > visY1) continue;
      if (!this.isTileExplored(lv.x, lv.y)) continue;
      drawList.push({
        y: lv.y,
        fn: () => {
          if (!lv.pulled && this.settings.quality !== 'potato') {
            const pulse = 18 + Math.sin(this.worldTime * 5) * 4;
            const g = x.createRadialGradient(lv.x, lv.y, 1, lv.x, lv.y, pulse);
            g.addColorStop(0, 'rgba(242,184,75,0.48)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            x.fillStyle = g;
            x.fillRect(lv.x - 24, lv.y - 24, 48, 48);
          }
          const sp = getSprite(lv.pulled ? 'lever_on' : 'lever_off');
          if (sp) x.drawImage(sp, Math.round(lv.x - 8), Math.round(lv.y - 10), sp.width / SPRITE_HD_SCALE, sp.height / SPRITE_HD_SCALE);
          if (!lv.pulled) {
            worldLabels.push({ x: lv.x, y: lv.y - 12, text: 'LEVER', size: 5, font: 'display', color: '#f2c977' });
          }
        },
      });
    }

    for (const br of this.dungeon.braziers) {
      if (br.x < visX0 || br.x > visX1 || br.y < visY0 || br.y > visY1) continue;
      if (!this.isTileExplored(br.x, br.y)) continue;
      drawList.push({
        y: br.y,
        fn: () => {
          if (br.lit && this.settings.quality !== 'potato') {
            const pulse = 36 + Math.sin(this.worldTime * 9 + br.x) * 5;
            const g = x.createRadialGradient(br.x, br.y - 4, 2, br.x, br.y - 4, pulse);
            g.addColorStop(0, 'rgba(255,165,64,0.52)');
            g.addColorStop(0.55, 'rgba(255,110,30,0.2)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            x.fillStyle = g;
            x.fillRect(br.x - 42, br.y - 46, 84, 84);
          }
          const sp = getSprite(br.lit ? 'brazier_on' : 'brazier_off');
          if (sp) x.drawImage(sp, Math.round(br.x - 8), Math.round(br.y - 12), sp.width / SPRITE_HD_SCALE, sp.height / SPRITE_HD_SCALE);
          if (!br.lit) {
            worldLabels.push({ x: br.x, y: br.y - 13, text: 'LIGHT', size: 5, font: 'display', color: '#ffbd73' });
          }
        },
      });
    }

    for (const npc of this.dungeon.npcs) {
      if (npc.x < visX0 || npc.x > visX1 || npc.y < visY0 || npc.y > visY1) continue;
      if (!this.isTileExplored(npc.x, npc.y)) continue;
      drawList.push({
        y: npc.y,
        fn: () => {
          const isLive = this.isTileActive(npc.x, npc.y);
          const bob = isLive ? Math.sin(this.worldTime * 2.8 + npc.x * 0.1) * 1.1 : 0;
          if (this.settings.quality !== 'potato') {
            const g = x.createRadialGradient(npc.x, npc.y, 2, npc.x, npc.y, 26);
            g.addColorStop(0, `${npc.accent}44`);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            x.fillStyle = g;
            x.fillRect(npc.x - 26, npc.y - 26, 52, 52);
          }
          drawNpc16Bit(x, npc, this.worldTime, !isLive);
          worldLabels.push({ x: npc.x, y: npc.y - 25 + bob, text: npc.name.toUpperCase(), size: 5, font: 'mono', color: npc.accent });
          if (!npc.talked) {
            worldLabels.push({ x: npc.x, y: npc.y - 32 + bob, text: '!', size: 8, font: 'display', color: '#ffe270' });
          }
        },
      });
    }

    for (const cf of this.dungeon.campfires) {
      if (cf.x < visX0 || cf.x > visX1 || cf.y < visY0 || cf.y > visY1) continue;
      if (!this.isTileExplored(cf.x, cf.y)) continue;
      drawList.push({
        y: cf.y,
        fn: () => {
          const isLive = this.isTileActive(cf.x, cf.y);
          drawCampfire16Bit(x, cf, this.worldTime, !isLive);
          worldLabels.push({
            x: cf.x,
            y: cf.y - 20,
            text: cf.isCheckpoint ? 'CHECKPOINT · ACTIVE' : 'CAMPFIRE · CHECKPOINT',
            size: 5,
            font: 'display',
            color: cf.isCheckpoint ? '#ffe899' : '#ffbd59',
          });
        },
      });
    }

    for (const c of this.dungeon.chests) {
      if (c.x < visX0 || c.x > visX1 || c.y < visY0 || c.y > visY1) continue;
      if (!this.isTileExplored(c.x, c.y)) continue;
      drawList.push({
        y: c.y,
        fn: () => {
          const isLive = this.isTileActive(c.x, c.y);
          const isTwitching = isLive && c.isTrap && !c.opened && (c.twitchTimer ?? 1) < 0;
          const jitterX = isTwitching ? Math.sin(this.worldTime * 60) * 1.1 : 0;
          const locked = Boolean(
            !c.opened &&
              c.lockedByPuzzleId &&
              !this.dungeon?.puzzles.find((p) => p.id === c.lockedByPuzzleId)?.solved
          );
          if (!c.opened && this.settings.quality !== 'potato') {
            const g = x.createRadialGradient(c.x, c.y, 1, c.x, c.y, 20);
            g.addColorStop(0, `${locked ? '#c77dff' : RARITY_META[c.rarity].color}44`);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            x.fillStyle = g;
            x.fillRect(c.x - 20, c.y - 20, 40, 40);
          }
          const key = c.opened ? 'chest_open' : c.isTrap ? 'chest_trap' : 'chest_closed';
          const sp = getSprite(key);
          if (sp) x.drawImage(sp, Math.round(c.x - 8 + jitterX), Math.round(c.y - 10), sp.width / SPRITE_HD_SCALE, sp.height / SPRITE_HD_SCALE);
          if (locked) {
            worldLabels.push({ x: c.x, y: c.y - 14, text: 'SEALED', size: 4.8, font: 'display', color: '#d79eff' });
          }
        },
      });
    }

    for (const l of this.loot) {
      if (l.x < visX0 || l.x > visX1 || l.y < visY0 || l.y > visY1) continue;
      if (!this.isTileExplored(l.x, l.y)) continue;
      drawList.push({
        y: l.y,
        fn: () => {
          const bob = Math.sin(l.bobPhase) * 1.5;
          if (l.kind === 'item' && l.item) {
            const isTrans = l.item.rarity === 'transcendent';
            const col = isTrans ? getRainbowColor(this.worldTime, l.bobPhase) : RARITY_META[l.item.rarity].color;
            x.fillStyle = `${col}${isTrans ? '55' : '38'}`;
            x.fillRect(l.x - (isTrans ? 3 : 2), l.y - (isTrans ? 30 : 24), isTrans ? 6 : 4, isTrans ? 30 : 24);
            if (isTrans) {
              x.strokeStyle = col;
              x.lineWidth = 1;
              x.beginPath();
              x.arc(l.x, l.y + 1, 8 + Math.sin(this.worldTime * 4) * 1.2, 0, Math.PI * 2);
              x.stroke();
            }
            const sp = getSprite(l.item.spriteKey);
            if (sp) x.drawImage(sp, Math.round(l.x - 6), Math.round(l.y - 8 + bob), sp.width / SPRITE_HD_SCALE, sp.height / SPRITE_HD_SCALE);
          } else {
            const sp = getSprite(l.kind === 'gold' ? 'loot_gold' : l.kind === 'potion' ? 'loot_potion' : 'loot_mana');
            if (sp) x.drawImage(sp, Math.round(l.x - 6), Math.round(l.y - 7 + bob), sp.width / SPRITE_HD_SCALE, sp.height / SPRITE_HD_SCALE);
          }
        },
      });
    }

    for (const en of this.enemies) {
      if (en.x < visX0 || en.x > visX1 || en.y < visY0 || en.y > visY1) continue;
      if (!this.isTileExplored(en.x, en.y)) continue;
      drawList.push({
        y: en.y,
        fn: () => {
          const isTarget = this.pl.targetEnemyId === en.id;
          if (isTarget) {
            x.strokeStyle = this.settings.colorBlind === 'high_contrast' ? '#ffffff' : '#e04f4f';
            x.lineWidth = this.settings.colorBlind === 'high_contrast' ? 1.6 : 1;
            x.beginPath();
            x.arc(en.x, en.y + 3, en.size * 0.72, 0, Math.PI * 2);
            x.stroke();
          }
          const isLive = this.isTileActive(en.x, en.y);
          drawEnemy16Bit(x, en, this.worldTime, !isLive && !en.seenByPlayer);

          const labelHeight = en.isBoss ? 128 : en.isMiniBoss ? 96 : en.size;
          if (en.alertTimer > 0) {
            worldLabels.push({ x: en.x, y: en.y - labelHeight - 16, text: '!', size: 9, font: 'mono', color: '#ffdf5e' });
          }

          if (en.hp < en.maxHp && !en.isBoss && !en.isMiniBoss) {
            const bw = 18;
            x.fillStyle = '#120f17';
            x.fillRect(en.x - bw / 2, en.y - en.size - 5, bw, 3);
            x.fillStyle = en.isMimic ? '#ff8833' : '#e04156';
            x.fillRect(en.x - bw / 2, en.y - en.size - 5, bw * clamp(en.hp / en.maxHp, 0, 1), 3);
          }
          if (en.burnTimer > 0) {
            for (let i = 0; i < 3; i++) {
              const p = (this.worldTime * 2.2 + i * 0.34) % 1;
              x.fillStyle = i % 2 === 0 ? '#ff6a26' : '#ffe07d';
              x.fillRect(
                en.x + Math.sin(this.worldTime * 9 + i * 2.5) * 6 - 1.2,
                en.y - 4 - p * (labelHeight + 10),
                2.5,
                3.5 * (1 - p * 0.4)
              );
            }
          }
          if (en.poisonTimer > 0) {
            for (let i = 0; i < 3; i++) {
              const p = (this.worldTime * 1.4 + i * 0.33) % 1;
              x.fillStyle = i % 2 === 0 ? '#5ec97e' : '#b8ff9e';
              x.beginPath();
              x.arc(
                en.x + Math.sin(this.worldTime * 5 + i * 2.1) * 7,
                en.y - 3 - p * (labelHeight + 8),
                1.8 * (1 - p * 0.3),
                0,
                Math.PI * 2
              );
              x.fill();
            }
          }
          if (en.stunTimer > 0) {
            x.strokeStyle = 'rgba(242,212,121,0.5)';
            x.lineWidth = 0.8;
            x.beginPath();
            x.ellipse(en.x, en.y - labelHeight - 10, 6.5, 2.4, 0, 0, Math.PI * 2);
            x.stroke();
            for (let i = 0; i < 3; i++) {
              const a = this.worldTime * 7.5 + (i * Math.PI * 2) / 3;
              x.fillStyle = '#ffe994';
              x.fillRect(en.x + Math.cos(a) * 6.5 - 1.2, en.y - labelHeight - 10 + Math.sin(a) * 2.4 - 1.2, 2.4, 2.4);
            }
          }
          if (en.slowTimer > 0) {
            x.strokeStyle = 'rgba(103,209,255,0.75)';
            x.lineWidth = 1.2;
            x.beginPath();
            x.ellipse(en.x, en.y + 3, en.size * 0.72, en.size * 0.38, 0, 0, Math.PI * 2);
            x.stroke();
            x.fillStyle = '#d4f7ff';
            for (let i = 0; i < 3; i++) {
              const a = this.worldTime * 2 + (i * Math.PI * 2) / 3;
              x.fillRect(en.x + Math.cos(a) * en.size * 0.62 - 1, en.y + Math.sin(a) * 4 - 2, 2, 4);
            }
          }
        },
      });
    }

    drawList.push({
      y: this.pl.y,
      fn: () => {
        if (this.pl.warCryTimer > 0) {
          x.strokeStyle = 'rgba(242,120,75,0.68)';
          x.lineWidth = 1.2;
          x.beginPath();
          x.arc(this.pl.x, this.pl.y, 14 + Math.sin(this.worldTime * 8) * 1.5, 0, Math.PI * 2);
          x.stroke();
        }
        if (this.pl.levelUpFlash > 0) {
          x.fillStyle = `rgba(242,184,75,${clamp(this.pl.levelUpFlash * 0.9, 0, 0.55)})`;
          x.beginPath();
          x.arc(this.pl.x, this.pl.y - 2, 18 + (0.55 - this.pl.levelUpFlash) * 20, 0, Math.PI * 2);
          x.fill();
        }

        const lungeAmt = this.pl.attackLunge > 0 ? Math.sin((this.pl.attackLunge / 0.14) * Math.PI) * 5.0 : 0;
        const lx = Math.cos(this.pl.lungeAngle) * lungeAmt;
        const ly = Math.sin(this.pl.lungeAngle) * lungeAmt;
        const attackProgress =
          this.pl.attackAnimTimer > 0 && this.pl.attackAnimDur > 0
            ? clamp(1 - this.pl.attackAnimTimer / this.pl.attackAnimDur, 0, 1)
            : 0;

        drawArticulatedHero(x, {
          classId: this.classId,
          x: this.pl.x + lx,
          y: this.pl.y + ly,
          facing: this.pl.facing,
          moving: this.pl.speedRatio > 0.08,
          speedRatio: this.pl.speedRatio,
          stridePhase: this.pl.stridePhase,
          worldTime: this.worldTime,
          attackProgress,
          lungeAngle: this.pl.lungeAngle,
          hitFlash: this.pl.hitFlash,
          healFlash: this.pl.healFlash,
          levelUpFlash: this.pl.levelUpFlash,
          smokeVeil: this.pl.smokeVeilTimer > 0,
          equipped: this.equipped,
          scale: 1.0,
        });
      },
    });

    if (this.companionUnlocked) {
      const compKind = getCompanionKindForClass(this.classId);
      drawList.push({
        y: this.companionY,
        fn: () => {
          drawCompanion16Bit(
            x,
            compKind,
            this.companionX,
            this.companionY,
            this.companionFacing,
            this.companionMoving,
            this.worldTime,
            this.companionAttackFlash
          );
        },
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const d of drawList) d.fn();

    // Rich bespoke projectiles
    for (const p of this.projectiles) {
      drawProjectile(x, p);
    }

    // Bespoke context-accurate attack animations (slashes, frost shards, meteor drops, fissures, smoke, mimic jaws!)
    for (const v of this.vfx) {
      drawAttackVfx(x, v, getSprite);
    }

    // Particles
    for (const p of this.particles) {
      x.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      x.fillStyle = p.color;
      x.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    x.globalAlpha = 1;

    // Three-state feathered fog-of-war:
    // 1. Ungenerated / Unexplored -> opaque deep void shroud
    // 2. Explored but outside live player area -> cool dusk frozen-memory veil
    // 3. Live active area around player -> clear full brightness with feathered edge fade
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const idx = ty * GRID_W + tx;
        const isGen = this.dungeon.generated[idx] === 1;
        const isExp = this.dungeon.explored[idx] === 1;
        const isAct = this.dungeon.active[idx] === 1;
        const px = tx * TILE;
        const py = ty * TILE;

        if (!isGen || !isExp) {
          x.fillStyle = 'rgba(6,5,10,0.97)';
          x.fillRect(px, py, TILE, TILE);
        } else if (!isAct) {
          // Explored memory region: dimmed dusk veil indicating frozen state until revisited
          x.fillStyle = 'rgba(9,11,22,0.50)';
          x.fillRect(px, py, TILE, TILE);
          const nUnexp = ty > 0 && (this.dungeon.generated[(ty - 1) * GRID_W + tx] === 0 || this.dungeon.explored[(ty - 1) * GRID_W + tx] === 0);
          const sUnexp = ty < GRID_H - 1 && (this.dungeon.generated[(ty + 1) * GRID_W + tx] === 0 || this.dungeon.explored[(ty + 1) * GRID_W + tx] === 0);
          const wUnexp = tx > 0 && (this.dungeon.generated[ty * GRID_W + (tx - 1)] === 0 || this.dungeon.explored[ty * GRID_W + (tx - 1)] === 0);
          const eUnexp = tx < GRID_W - 1 && (this.dungeon.generated[ty * GRID_W + (tx + 1)] === 0 || this.dungeon.explored[ty * GRID_W + (tx + 1)] === 0);
          if (nUnexp) {
            x.fillStyle = 'rgba(6,5,10,0.46)';
            x.fillRect(px, py, TILE, 5);
          }
          if (sUnexp) {
            x.fillStyle = 'rgba(6,5,10,0.46)';
            x.fillRect(px, py + 11, TILE, 5);
          }
          if (wUnexp) {
            x.fillStyle = 'rgba(6,5,10,0.46)';
            x.fillRect(px, py, 5, TILE);
          }
          if (eUnexp) {
            x.fillStyle = 'rgba(6,5,10,0.46)';
            x.fillRect(px + 11, py, 5, TILE);
          }
        } else {
          // Live active tile: soft feathered edge toward unexplored or frozen memory borders
          const nDark = ty > 0 && (this.dungeon.generated[(ty - 1) * GRID_W + tx] === 0 || this.dungeon.explored[(ty - 1) * GRID_W + tx] === 0);
          const sDark = ty < GRID_H - 1 && (this.dungeon.generated[(ty + 1) * GRID_W + tx] === 0 || this.dungeon.explored[(ty + 1) * GRID_W + tx] === 0);
          const wDark = tx > 0 && (this.dungeon.generated[ty * GRID_W + (tx - 1)] === 0 || this.dungeon.explored[ty * GRID_W + (tx - 1)] === 0);
          const eDark = tx < GRID_W - 1 && (this.dungeon.generated[ty * GRID_W + (tx + 1)] === 0 || this.dungeon.explored[ty * GRID_W + (tx + 1)] === 0);
          if (nDark) {
            x.fillStyle = 'rgba(6,5,10,0.52)';
            x.fillRect(px, py, TILE, 5);
            x.fillStyle = 'rgba(6,5,10,0.22)';
            x.fillRect(px, py + 5, TILE, 5);
          }
          if (sDark) {
            x.fillStyle = 'rgba(6,5,10,0.52)';
            x.fillRect(px, py + 11, TILE, 5);
            x.fillStyle = 'rgba(6,5,10,0.22)';
            x.fillRect(px, py + 6, TILE, 5);
          }
          if (wDark) {
            x.fillStyle = 'rgba(6,5,10,0.52)';
            x.fillRect(px, py, 5, TILE);
            x.fillStyle = 'rgba(6,5,10,0.22)';
            x.fillRect(px + 5, py, 5, TILE);
          }
          if (eDark) {
            x.fillStyle = 'rgba(6,5,10,0.52)';
            x.fillRect(px + 11, py, 5, TILE);
            x.fillStyle = 'rgba(6,5,10,0.22)';
            x.fillRect(px + 6, py, 5, TILE);
          }
          const nFrz = ty > 0 && this.dungeon.explored[(ty - 1) * GRID_W + tx] === 1 && this.dungeon.active[(ty - 1) * GRID_W + tx] === 0;
          const sFrz = ty < GRID_H - 1 && this.dungeon.explored[(ty + 1) * GRID_W + tx] === 1 && this.dungeon.active[(ty + 1) * GRID_W + tx] === 0;
          const wFrz = tx > 0 && this.dungeon.explored[ty * GRID_W + (tx - 1)] === 1 && this.dungeon.active[ty * GRID_W + (tx - 1)] === 0;
          const eFrz = tx < GRID_W - 1 && this.dungeon.explored[ty * GRID_W + (tx + 1)] === 1 && this.dungeon.active[ty * GRID_W + (tx + 1)] === 0;
          if (nFrz) {
            x.fillStyle = 'rgba(9,11,22,0.26)';
            x.fillRect(px, py, TILE, 6);
          }
          if (sFrz) {
            x.fillStyle = 'rgba(9,11,22,0.26)';
            x.fillRect(px, py + 10, TILE, 6);
          }
          if (wFrz) {
            x.fillStyle = 'rgba(9,11,22,0.26)';
            x.fillRect(px, py, 6, TILE);
          }
          if (eFrz) {
            x.fillStyle = 'rgba(9,11,22,0.26)';
            x.fillRect(px + 10, py, 6, TILE);
          }
        }
      }
    }

    x.restore();

    // Ambient floating dungeon dust motes in screen space (scaled by quality)
    if (this.settings.quality === 'medium' || this.settings.quality === 'high' || this.settings.quality === 'ultra') {
      const cap = this.settings.quality === 'ultra' ? this.dustMotes.length : this.settings.quality === 'high' ? 22 : 12;
      x.fillStyle = '#f2d9b1';
      for (let i = 0; i < Math.min(cap, this.dustMotes.length); i++) {
        const d = this.dustMotes[i];
        x.globalAlpha = d.a;
        x.fillRect(Math.round(d.x), Math.round(d.y), d.s, d.s);
      }
      x.globalAlpha = 1;
    }

    // Player-centered vignette
    if (this.settings.vignette > 0 && this.settings.quality !== 'potato') {
      x.save();
      x.globalAlpha = this.settings.vignette;
      x.drawImage(
        this.vignetteCanvas,
        (this.pl.x - this.CAM.x) * this.Z - this.vignetteCanvas.width / 2,
        (this.pl.y - this.CAM.y) * this.Z - this.vignetteCanvas.height / 2
      );
      x.restore();
    }

    // Native-pixel crisp text pass (world labels + floating damage/loot texts)
    if (worldLabels.length > 0 || this.texts.length > 0) {
      const pxScale = this.Z * this.renderScale;
      const camX = this.CAM.x - sx;
      const camY = this.CAM.y - sy;
      x.save();
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.textAlign = 'center';
      x.textBaseline = 'alphabetic';
      x.lineJoin = 'round';
      const labelStroke = Math.max(2, Math.round(pxScale * 0.65));
      for (const lbl of worldLabels) {
        const fontPx = Math.max(11, Math.round(lbl.size * pxScale));
        const tx = Math.round((lbl.x - camX) * pxScale);
        const ty = Math.round((lbl.y - camY) * pxScale);
        x.font =
          lbl.font === 'display'
            ? `bold ${fontPx}px "Silkscreen", monospace`
            : `bold ${fontPx}px "JetBrains Mono", monospace`;
        x.lineWidth = labelStroke;
        x.strokeStyle = 'rgba(7, 6, 11, 0.92)';
        x.strokeText(lbl.text, tx, ty);
        x.fillStyle = lbl.color;
        x.fillText(lbl.text, tx, ty);
      }
      const dmgStroke = Math.max(2, Math.round(pxScale * 0.78));
      for (const t of this.texts) {
        x.globalAlpha = clamp(t.life / t.maxLife, 0, 1);
        const fontPx = Math.max(13, Math.round((t.big ? 8.5 : 7) * pxScale));
        const tx = Math.round((t.x - camX) * pxScale);
        const ty = Math.round((t.y - camY) * pxScale);
        x.font = `bold ${fontPx}px "JetBrains Mono", monospace`;
        x.lineWidth = dmgStroke;
        x.strokeStyle = '#09080c';
        x.strokeText(t.text, tx, ty);
        x.fillStyle = t.color;
        x.fillText(t.text, tx, ty);
      }
      x.restore();
    }

    // Eerie purple-crimson screen-edge pulse during Boss Phase III Cataclysm
    if (this.bossEnragePulse > 0) {
      x.save();
      x.strokeStyle = `rgba(218, 52, 168, ${clamp(this.bossEnragePulse * 0.42, 0, 0.48)})`;
      x.lineWidth = 14;
      x.strokeRect(7, 7, this.viewW - 14, this.viewH - 14);
      x.restore();
    }

    // Subtle red screen-edge pulse when struck
    if (this.hurtVignette > 0) {
      x.save();
      x.strokeStyle = `rgba(224, 65, 86, ${this.hurtVignette})`;
      x.lineWidth = 10;
      x.strokeRect(5, 5, this.viewW - 10, this.viewH - 10);
      x.restore();
    }
  }

  private drawSpriteTint(
    target: CanvasRenderingContext2D,
    sp: HTMLCanvasElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    color: string
  ): void {
    const sw = sp.width;
    const sh = sp.height;
    const sc = this.scratchCtx;
    sc.clearRect(0, 0, sw, sh);
    sc.globalCompositeOperation = 'source-over';
    sc.drawImage(sp, 0, 0);
    sc.globalCompositeOperation = 'source-in';
    sc.fillStyle = color;
    sc.fillRect(0, 0, sw, sh);
    sc.globalCompositeOperation = 'source-over';
    target.drawImage(this.scratchCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
  }

  private drawStairs(x: CanvasRenderingContext2D, sx: number, sy: number): void {
    const active = this.floorCleared;
    x.fillStyle = '#120f17';
    x.fillRect(sx - 10, sy - 10, 20, 20);
    x.strokeStyle = active ? '#72d4ff' : '#4a4357';
    x.lineWidth = 1.5;
    x.strokeRect(sx - 9, sy - 9, 18, 18);
    for (let i = 0; i < 4; i++) {
      x.fillStyle = active ? (i % 2 === 0 ? '#2b5876' : '#4888b0') : i % 2 === 0 ? '#292433' : '#1f1b26';
      x.fillRect(sx - 7, sy - 7 + i * 3.5, 14, 3);
    }
    if (active) {
      const pulse = 10 + Math.sin(this.worldTime * 5) * 3;
      x.strokeStyle = 'rgba(114,212,255,0.65)';
      x.beginPath();
      x.arc(sx, sy, pulse, 0, Math.PI * 2);
      x.stroke();
    }
  }

  private drawMenuBackdrop(x: CanvasRenderingContext2D): void {
    const g = x.createLinearGradient(0, 0, 0, this.viewH);
    g.addColorStop(0, '#0a0910');
    g.addColorStop(0.55, '#15121d');
    g.addColorStop(1, '#09080d');
    x.fillStyle = g;
    x.fillRect(0, 0, this.viewW, this.viewH);

    for (let y = 0; y < this.viewH; y += 16) {
      for (let xx = 0; xx < this.viewW; xx += 16) {
        if ((xx / 16 + y / 16) % 2 === 0) {
          x.fillStyle = 'rgba(255,255,255,0.015)';
          x.fillRect(xx, y, 16, 16);
        }
        x.fillStyle = 'rgba(0,0,0,0.22)';
        x.fillRect(xx, y, 16, 1);
      }
    }

    const cx = this.viewW / 2;
    const cy = this.viewH / 2;
    const tg = x.createRadialGradient(cx, cy, 12, cx, cy, 175);
    tg.addColorStop(0, 'rgba(217,154,62,0.16)');
    tg.addColorStop(0.5, 'rgba(120,65,160,0.08)');
    tg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = tg;
    x.fillRect(0, 0, this.viewW, this.viewH);

    x.save();
    x.translate(cx, cy);
    x.rotate(this.worldTime * 0.08);
    x.strokeStyle = 'rgba(217,154,62,0.24)';
    x.lineWidth = 1;
    x.beginPath();
    x.arc(0, 0, 96, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.arc(0, 0, 74, 0, Math.PI * 2);
    x.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      x.beginPath();
      x.moveTo(Math.cos(a) * 74, Math.sin(a) * 74);
      x.lineTo(Math.cos(a) * 96, Math.sin(a) * 96);
      x.stroke();
    }
    x.restore();

    for (const e of this.menuEmbers) {
      x.globalAlpha = e.a;
      x.fillStyle = e.s > 1 ? '#f5b04a' : '#ffd891';
      x.fillRect(Math.round(e.x), Math.round(e.y), e.s, e.s);
    }
    x.globalAlpha = 1;
  }

  private drawMiniMap(): void {
    const mx = this.miniCtx;
    const mc = this.miniCanvas;
    if (!mx || !mc || !this.dungeon) return;
    const w = mc.width;
    const h = mc.height;

    // Fast ImageData-backed local radar window (140x96 tiles) instead of 13,440 fillRect calls!
    const winW = Math.min(140, GRID_W);
    const winH = Math.min(96, GRID_H);
    const plTx = Math.floor(this.pl.x / TILE);
    const plTy = Math.floor(this.pl.y / TILE);
    const startTx = Math.max(0, Math.min(GRID_W - winW, plTx - Math.floor(winW / 2)));
    const startTy = Math.max(0, Math.min(GRID_H - winH, plTy - Math.floor(winH / 2)));
    const sx = w / winW;
    const sy = h / winH;

    if (!this.miniImgCanvas || this.miniImgCanvas.width !== winW || this.miniImgCanvas.height !== winH) {
      const mcv = document.createElement('canvas');
      mcv.width = winW;
      mcv.height = winH;
      this.miniImgCanvas = mcv;
      this.miniImgCtx = mcv.getContext('2d');
      this.miniImgData = this.miniImgCtx ? this.miniImgCtx.createImageData(winW, winH) : null;
    }

    if (this.miniImgCtx && this.miniImgData && this.miniImgCanvas) {
      const data = this.miniImgData.data;
      const gen = this.dungeon.generated;
      const exp = this.dungeon.explored;
      const act = this.dungeon.active;
      const grid = this.dungeon.grid;
      for (let ly = 0; ly < winH; ly++) {
        const row = (startTy + ly) * GRID_W;
        const dRow = ly * winW;
        for (let lx = 0; lx < winW; lx++) {
          const idx = row + startTx + lx;
          const p = (dRow + lx) * 4;
          if (!gen[idx] || !exp[idx]) {
            data[p] = 8;
            data[p + 1] = 7;
            data[p + 2] = 13;
            data[p + 3] = 255;
            continue;
          }
          const val = grid[idx];
          const isLive = act[idx] === 1;
          if (isLive) {
            if (val === 0) {
              data[p] = 51; data[p + 1] = 45; data[p + 2] = 69;
            } else if (val === 2) {
              data[p] = 128; data[p + 1] = 99; data[p + 2] = 73;
            } else {
              data[p] = 99; data[p + 1] = 89; data[p + 2] = 122;
            }
          } else {
            if (val === 0) {
              data[p] = 30; data[p + 1] = 27; data[p + 2] = 40;
            } else if (val === 2) {
              data[p] = 66; data[p + 1] = 53; data[p + 2] = 44;
            } else {
              data[p] = 52; data[p + 1] = 46; data[p + 2] = 66;
            }
          }
          data[p + 3] = 255;
        }
      }
      this.miniImgCtx.putImageData(this.miniImgData, 0, 0);
      mx.imageSmoothingEnabled = false;
      mx.drawImage(this.miniImgCanvas, 0, 0, w, h);
    } else {
      mx.fillStyle = '#08070d';
      mx.fillRect(0, 0, w, h);
    }

    const inWin = (tx: number, ty: number) =>
      tx >= startTx && ty >= startTy && tx < startTx + winW && ty < startTy + winH;

    for (const c of this.dungeon.chests) {
      if (c.opened) continue;
      const tx = Math.floor(c.x / TILE);
      const ty = Math.floor(c.y / TILE);
      if (!inWin(tx, ty) || !this.dungeon.explored[ty * GRID_W + tx]) continue;
      mx.fillStyle = this.settings.colorBlind !== 'off' ? '#63a4f5' : '#f2b84b';
      mx.fillRect(Math.floor((tx - startTx) * sx), Math.floor((ty - startTy) * sy), 2.5, 2.5);
    }

    for (const lv of this.dungeon.levers) {
      if (lv.pulled) continue;
      const tx = Math.floor(lv.x / TILE);
      const ty = Math.floor(lv.y / TILE);
      if (!inWin(tx, ty) || !this.dungeon.explored[ty * GRID_W + tx]) continue;
      mx.fillStyle = this.settings.colorBlind !== 'off' ? '#ffee55' : '#ffaa33';
      mx.fillRect(Math.floor((tx - startTx) * sx) - 1.5, Math.floor((ty - startTy) * sy) - 1.5, 4, 4);
    }

    for (const br of this.dungeon.braziers) {
      if (br.lit) continue;
      const tx = Math.floor(br.x / TILE);
      const ty = Math.floor(br.y / TILE);
      if (!inWin(tx, ty) || !this.dungeon.explored[ty * GRID_W + tx]) continue;
      mx.fillStyle = '#ff7b33';
      mx.fillRect(Math.floor((tx - startTx) * sx) - 1, Math.floor((ty - startTy) * sy) - 1, 3, 3);
    }

    for (const cf of this.dungeon.campfires) {
      const tx = Math.floor(cf.x / TILE);
      const ty = Math.floor(cf.y / TILE);
      if (!inWin(tx, ty) || !this.dungeon.explored[ty * GRID_W + tx]) continue;
      mx.fillStyle = cf.isCheckpoint ? '#ffe88a' : '#ff9b42';
      mx.fillRect(Math.floor((tx - startTx) * sx) - 1.5, Math.floor((ty - startTy) * sy) - 1.5, cf.isCheckpoint ? 5 : 4, cf.isCheckpoint ? 5 : 4);
    }

    for (const pz of this.dungeon.puzzles) {
      if (pz.solved) continue;
      const tx = Math.floor(pz.x / TILE);
      const ty = Math.floor(pz.y / TILE);
      if (!inWin(tx, ty) || !this.dungeon.explored[ty * GRID_W + tx]) continue;
      mx.fillStyle = '#c77dff';
      mx.fillRect(Math.floor((tx - startTx) * sx) - 1, Math.floor((ty - startTy) * sy) - 1, 3, 3);
    }

    for (const npc of this.dungeon.npcs) {
      const tx = Math.floor(npc.x / TILE);
      const ty = Math.floor(npc.y / TILE);
      if (!inWin(tx, ty) || !this.dungeon.explored[ty * GRID_W + tx]) continue;
      mx.fillStyle = npc.talked ? '#5ec9a8' : '#7af5ff';
      mx.fillRect(Math.floor((tx - startTx) * sx) - 1, Math.floor((ty - startTy) * sy) - 1, 3.2, 3.2);
    }

    if (this.dungeon.merchantX !== null && this.dungeon.merchantY !== null) {
      const tx = Math.floor(this.dungeon.merchantX / TILE);
      const ty = Math.floor(this.dungeon.merchantY / TILE);
      if (inWin(tx, ty) && this.dungeon.explored[ty * GRID_W + tx]) {
        mx.fillStyle = '#5ec97e';
        mx.fillRect(Math.floor((tx - startTx) * sx) - 1, Math.floor((ty - startTy) * sy) - 1, 3.5, 3.5);
      }
    }

    const stx = Math.floor(this.dungeon.stairsX / TILE);
    const sty = Math.floor(this.dungeon.stairsY / TILE);
    if (this.dungeon.explored[sty * GRID_W + stx] || this.floorCleared) {
      if (inWin(stx, sty)) {
        mx.fillStyle = this.floorCleared ? '#72d4ff' : '#857d99';
        mx.fillRect(Math.floor((stx - startTx) * sx) - 1.5, Math.floor((sty - startTy) * sy) - 1.5, 4, 4);
      } else if (this.floorCleared) {
        // Directional edge beacon pointing toward the unlocked exit stairs across the colossal floor
        const ang = Math.atan2(sty - plTy, stx - plTx);
        const bx = w / 2 + Math.cos(ang) * (w / 2 - 5);
        const by = h / 2 + Math.sin(ang) * (h / 2 - 5);
        mx.fillStyle = '#72d4ff';
        mx.beginPath();
        mx.arc(bx, by, 3, 0, Math.PI * 2);
        mx.fill();
      }
    }

    for (const en of this.enemies) {
      const tx = Math.floor(en.x / TILE);
      const ty = Math.floor(en.y / TILE);
      if (!inWin(tx, ty) || !this.dungeon.active[ty * GRID_W + tx]) continue;
      mx.fillStyle = en.isBoss
        ? '#df69ff'
        : en.isMiniBoss
        ? '#ff8a36'
        : en.isMimic
        ? '#ffaa33'
        : this.settings.colorBlind === 'high_contrast'
        ? '#ff55aa'
        : '#e04156';
      const sz = en.isBoss || en.isMiniBoss ? 3.5 : 2;
      mx.fillRect(Math.floor((tx - startTx) * sx) - 1, Math.floor((ty - startTy) * sy) - 1, sz, sz);
    }

    // Camera viewport frame
    mx.strokeStyle = 'rgba(240,194,100,0.55)';
    mx.lineWidth = 1;
    mx.strokeRect(
      ((this.CAM.x / TILE) - startTx) * sx,
      ((this.CAM.y / TILE) - startTy) * sy,
      (this.vw() / TILE) * sx,
      (this.vh() / TILE) * sy
    );

    // Player beacon
    mx.fillStyle = '#fff9d6';
    mx.fillRect(
      Math.round((this.pl.x / TILE - startTx) * sx) - 1.5,
      Math.round((this.pl.y / TILE - startTy) * sy) - 1.5,
      3.5,
      3.5
    );
  }

  public drawFullMap(canvas: HTMLCanvasElement): { exploredPct: number } {
    const ctx = canvas.getContext('2d');
    if (!ctx || !this.dungeon) return { exploredPct: 0 };
    const w = canvas.width;
    const h = canvas.height;
    const sx = w / GRID_W;
    const sy = h / GRID_H;

    ctx.fillStyle = '#06050b';
    ctx.fillRect(0, 0, w, h);

    let exploredWalkable = 0;
    let totalGeneratedWalkable = 0;
    const gen = this.dungeon.generated;
    const exp = this.dungeon.explored;
    const act = this.dungeon.active;
    const grid = this.dungeon.grid;

    // Render full 480x320 grid strictly honoring generated && explored (fog stays pitch-black)
    for (let ty = 0; ty < GRID_H; ty++) {
      const row = ty * GRID_W;
      const py = Math.floor(ty * sy);
      const ph = Math.ceil(sy);
      for (let tx = 0; tx < GRID_W; tx++) {
        const idx = row + tx;
        if (!gen[idx]) continue;
        const val = grid[idx];
        if (val !== 0) totalGeneratedWalkable++;
        if (!exp[idx]) continue;
        if (val !== 0) exploredWalkable++;
        const isLive = act[idx] === 1;
        ctx.fillStyle = isLive
          ? val === 0
            ? '#38304d'
            : val === 2
            ? '#8c6d4f'
            : '#6c6088'
          : val === 0
          ? '#201c2c'
          : val === 2
          ? '#4b3b30'
          : '#3c344d';
        ctx.fillRect(Math.floor(tx * sx), py, Math.ceil(sx), ph);
      }
    }

    const totalTiles = Math.max(totalGeneratedWalkable, Math.round(GRID_W * GRID_H * 0.24));
    const exploredPct = Math.min(100, Math.round((exploredWalkable / totalTiles) * 100));

    const drawMarker = (wx: number, wy: number, size: number, fill: string, stroke?: string) => {
      const px = Math.round((wx / TILE) * sx);
      const py = Math.round((wy / TILE) * sy);
      ctx.fillStyle = fill;
      ctx.fillRect(px - size / 2, py - size / 2, size, size);
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px - size / 2 - 0.5, py - size / 2 - 0.5, size + 1, size + 1);
      }
    };

    // Unopened chests
    for (const c of this.dungeon.chests) {
      if (c.opened) continue;
      const tx = Math.floor(c.x / TILE);
      const ty = Math.floor(c.y / TILE);
      if (!exp[ty * GRID_W + tx]) continue;
      drawMarker(c.x, c.y, 5, this.settings.colorBlind !== 'off' ? '#63a4f5' : '#f2b84b', '#1b1408');
    }

    // Unpulled levers
    for (const lv of this.dungeon.levers) {
      if (lv.pulled) continue;
      const tx = Math.floor(lv.x / TILE);
      const ty = Math.floor(lv.y / TILE);
      if (!exp[ty * GRID_W + tx]) continue;
      drawMarker(lv.x, lv.y, 6, '#ffaa33', '#2a1806');
    }

    // Unlit braziers
    for (const br of this.dungeon.braziers) {
      if (br.lit) continue;
      const tx = Math.floor(br.x / TILE);
      const ty = Math.floor(br.y / TILE);
      if (!exp[ty * GRID_W + tx]) continue;
      drawMarker(br.x, br.y, 5, '#ff7b33', '#2a1006');
    }

    // Campfires (Safe Save Points)
    for (const cf of this.dungeon.campfires) {
      const tx = Math.floor(cf.x / TILE);
      const ty = Math.floor(cf.y / TILE);
      if (!exp[ty * GRID_W + tx]) continue;
      drawMarker(cf.x, cf.y, cf.isCheckpoint ? 8.5 : 7, cf.isCheckpoint ? '#ffe88a' : '#ff9b42', '#331704');
    }

    // Unsolved Rune Seal Puzzles
    for (const pz of this.dungeon.puzzles) {
      if (pz.solved) continue;
      const tx = Math.floor(pz.x / TILE);
      const ty = Math.floor(pz.y / TILE);
      if (!exp[ty * GRID_W + tx]) continue;
      drawMarker(pz.x, pz.y, 6, '#c77dff', '#220933');
    }

    // NPCs
    for (const npc of this.dungeon.npcs) {
      const tx = Math.floor(npc.x / TILE);
      const ty = Math.floor(npc.y / TILE);
      if (!exp[ty * GRID_W + tx]) continue;
      drawMarker(npc.x, npc.y, 6, npc.talked ? '#5ec9a8' : '#7af5ff', '#071b1f');
    }

    // Merchant
    if (this.dungeon.merchantX !== null && this.dungeon.merchantY !== null) {
      const tx = Math.floor(this.dungeon.merchantX / TILE);
      const ty = Math.floor(this.dungeon.merchantY / TILE);
      if (exp[ty * GRID_W + tx]) {
        drawMarker(this.dungeon.merchantX, this.dungeon.merchantY, 8, '#5ec97e', '#072110');
      }
    }

    // Enemies (live OR previously seen so roaming foes stay trackable if known)
    for (const en of this.enemies) {
      const tx = Math.floor(en.x / TILE);
      const ty = Math.floor(en.y / TILE);
      const idx = ty * GRID_W + tx;
      if (!exp[idx] && !act[idx] && !en.seenByPlayer) continue;
      if (!gen[idx]) continue;
      if (en.isBoss) {
        drawMarker(en.x, en.y, 9, '#df69ff', '#2b0933');
      } else if (en.isMiniBoss) {
        drawMarker(en.x, en.y, 8, '#ff8a36', '#2b1205');
      } else if (en.isMimic) {
        drawMarker(en.x, en.y, 5, '#ffaa33');
      } else {
        drawMarker(
          en.x,
          en.y,
          4.5,
          this.settings.colorBlind === 'high_contrast' ? '#ff55aa' : '#e04156'
        );
      }
    }

    // Stairs portal
    const stx = Math.floor(this.dungeon.stairsX / TILE);
    const sty = Math.floor(this.dungeon.stairsY / TILE);
    if (exp[sty * GRID_W + stx] || this.floorCleared) {
      const sxPos = Math.round((this.dungeon.stairsX / TILE) * sx);
      const syPos = Math.round((this.dungeon.stairsY / TILE) * sy);
      const pulse = 1 + Math.sin(this.worldTime * 5) * 0.25;
      if (this.floorCleared) {
        ctx.strokeStyle = 'rgba(114,212,255,0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sxPos, syPos, 9 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawMarker(
        this.dungeon.stairsX,
        this.dungeon.stairsY,
        8,
        this.floorCleared ? '#72d4ff' : '#857d99',
        '#0c1b29'
      );
    }

    // Current camera frame
    ctx.strokeStyle = 'rgba(240,194,100,0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      (this.CAM.x / TILE) * sx,
      (this.CAM.y / TILE) * sy,
      (this.vw() / TILE) * sx,
      (this.vh() / TILE) * sy
    );

    // Player pulsing beacon
    const plx = Math.round((this.pl.x / TILE) * sx);
    const ply = Math.round((this.pl.y / TILE) * sy);
    const pPulse = 1 + Math.sin(this.worldTime * 6) * 0.28;
    ctx.strokeStyle = 'rgba(255,226,120,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(plx, ply, 7 * pPulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff9d6';
    ctx.strokeStyle = '#d99a3e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(plx, ply, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    return { exploredPct };
  }

  private emit(): void {
    const stats = this.getStats();
    const boss = this.enemies.find((e) => e.isBoss || e.isMiniBoss) ?? null;
    const merchantNearby =
      !!this.dungeon &&
      this.dungeon.merchantX !== null &&
      this.dungeon.merchantY !== null &&
      Math.hypot(this.pl.x - this.dungeon.merchantX, this.pl.y - this.dungeon.merchantY) < 62;
    const stairsNearby =
      !!this.dungeon &&
      this.floorCleared &&
      Math.hypot(this.pl.x - this.dungeon.stairsX, this.pl.y - this.dungeon.stairsY) < 42;
    const campfireNearby =
      !!this.dungeon &&
      this.dungeon.campfires.some((c) => Math.hypot(this.pl.x - c.x, this.pl.y - c.y) < 46);

    const isGp = this.activeInputDevice === 'gamepad';
    const isPs = this.gamepad.connectedKind === 'playstation';
    let tutorialHint: string | null = null;
    if (this.floor === 1 && this.floorKills === 0) {
      tutorialHint = isGp
        ? 'L-Stick Move · RT Attack · A Campfire / Interact · LT+RSB/LSB Zoom'
        : 'Right-click move & attack · Rest & save at Campfires [E]';
    } else if (this.floor === 1 && this.floorKills > 0 && !this.floorCleared) {
      tutorialHint = isGp
        ? `${isPs ? '□/△/○/R1' : 'X/Y/B/RB'} Abilities · ${isPs ? 'L1' : 'LB'} Flask · Watch for glowing traps!`
        : 'Q / W cast abilities · H drinks flask · Step Rune Plates I → II → III to unlock Vaults';
    } else if (this.floor === 2 && this.floorKills === 0) {
      tutorialHint = isGp
        ? 'D→ Skills · D↓ Gear · D← Quests · D↑ Settings · Select/Share Full Map'
        : 'New ability unlocked! Spend Skill Points with K or swap melee/ranged/shields in Gear (I).';
    } else if (SHOP_FLOORS.includes(this.floor) && merchantNearby) {
      tutorialHint = isGp
        ? 'Press A near Merchant to open shop, buy upgrades, heal, or sell loot.'
        : 'Open Merchant Shop to buy upgrades, heal, or sell loot dropped by enemies.';
    }

    const sock = getWeaponSocketModifiers(this.equipped.weapon);
    const affinity = getWeaponAffinity(this.classId, this.equipped.weapon);
    const combinedCostMult = Number((sock.abilityCostMult * affinity.costMult).toFixed(2));
    const activeM = this.getWeaponMastery(this.activeWeaponTreeId);
    const abilityMaxCooldowns = activeM.equippedAbilities.map((id) => {
      if (!id) return 0;
      const ab = getAbilityDef(id);
      return ab ? ab.cooldown * (1 - stats.cdr) * sock.abilityCdMult : 0;
    });
    const masterySnapshot = {} as Record<WeaponTreeId, WeaponMasteryState>;
    for (const tid of ALL_WEAPON_TREE_IDS) {
      const wm = this.getWeaponMastery(tid);
      masterySnapshot[tid] = {
        level: wm.level,
        xp: wm.xp,
        points: wm.points,
        ranks: { ...wm.ranks },
        unlockedAbilities: [...wm.unlockedAbilities],
        equippedAbilities: [...wm.equippedAbilities],
      };
    }

    this.onSnapshot({
      mode: this.mode,
      classId: this.classId,
      floor: this.floor,
      maxFloors: MAX_FLOORS,
      floorName: FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, this.floor - 1)].name,
      floorCleared: this.floorCleared,
      floorObjectives: this.floorObjectives.map((o) => ({ ...o })),
      enemiesRemaining: this.enemies.length + this.unspawnedEnemyCount,
      totalEnemies: this.totalEnemiesOnFloor,
      hasMerchant: SHOP_FLOORS.includes(this.floor),
      merchantNearby,
      stairsNearby,
      campfireNearby,
      hasCheckpoint: Boolean(this.checkpoint || this.savedAtCampFloor !== null),
      checkpointFloor: this.checkpoint?.floor ?? this.savedAtCampFloor,
      campfirePrompt: this.campfirePrompt,
      hp: Math.round(this.pl.hp),
      maxHp: stats.maxHp,
      mana: Math.round(this.pl.mana),
      maxMana: stats.maxMana,
      xp: this.pl.xp,
      xpToNext: this.xpToNext(this.pl.level),
      level: this.pl.level,
      gold: this.pl.gold,
      potions: this.pl.potions,
      skillPoints: activeM.points,
      statPoints: this.statPoints,
      allocatedStats: { ...this.allocatedStats },
      activeWeaponTreeId: this.activeWeaponTreeId,
      activeWeaponMastery: {
        level: activeM.level,
        xp: activeM.xp,
        xpToNext: weaponMasteryXpToNext(activeM.level),
        points: activeM.points,
      },
      weaponMastery: masterySnapshot,
      stats,
      equipped: { ...this.equipped },
      inventory: [...this.inventory],
      skillRanks: { ...activeM.ranks },
      unlockedAbilities: [...activeM.unlockedAbilities],
      equippedAbilities: [...activeM.equippedAbilities],
      abilityCooldowns: [...this.abilityCooldowns],
      abilityMaxCooldowns,
      weaponAbilityMult: sock.abilityDmgMult,
      weaponCostMult: combinedCostMult,
      weaponCdMult: sock.abilityCdMult,
      weaponElement: sock.element,
      weaponAffinityStatus: affinity.status,
      weaponAffinityLabel: affinity.label,
      combatStyle: getEffectiveCombatMode(this.classId, this.equipped),
      offhandLockedByHeavyShield: isHeavyShield(this.equipped.weapon),
      dualWielding: isDualWielding(this.equipped),
      shieldBashActive: isShieldBashActive(this.equipped),
      companion: (() => {
        const kind = getCompanionKindForClass(this.classId);
        const meta = COMPANION_META[kind];
        return {
          unlocked: this.companionUnlocked,
          kind,
          name: meta.name,
          role: meta.role,
          mode: this.companionMode,
        };
      })(),
      godMode: this.godMode,
      quests: this.quests.map((q) => ({ ...q })),
      shopItems: this.shopItems.map((s) => ({ ...s })),
      shopRerollCost: this.shopRerollCost,
      activeBoss: boss
        ? {
            name: boss.name,
            hp: Math.max(0, Math.round(boss.hp)),
            maxHp: boss.maxHp,
            isMiniBoss: boss.isMiniBoss,
            phase: boss.phase,
            activeSkill: boss.bossCastName,
          }
        : null,
      activeDialogue: this.activeDialogue,
      cameraFollow: !!this.cf,
      zoom: Number(this.Z.toFixed(1)),
      totalKills: this.totalKills,
      runTimeSec: this.runTimeSec,
      lootFoundCount: this.lootFoundCount,
      toast: this.toast,
      subtitle: this.subtitle,
      hoveredWorldItem: this.hoveredWorldItem,
      tutorialHint,
      gamepadConnected: this.gamepadConnected,
      gamepadLabel: this.gamepad.connectedLabel,
      gamepadKind: this.gamepad.connectedKind,
      activeInputDevice: this.activeInputDevice,
      floorSummary: this.floorSummary,
      loadingState: this.loadingState,
      settings: { ...this.settings, bindings: { ...this.settings.bindings } },
      activeResolution: { width: this.canvasW, height: this.canvasH },
    });
  }
}
