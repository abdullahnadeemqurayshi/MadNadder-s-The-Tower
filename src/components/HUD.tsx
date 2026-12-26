import { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Backpack,
  Compass,
  Crosshair,
  Flame,
  Gamepad2,
  GitBranch,
  Map as MapIcon,
  Pause,
  ScrollText,
  Store,
  Volume2,
  VolumeX,
  ArrowUpCircle,
} from 'lucide-react';
import { CLASSES, WEAPON_TREES, getAbilityDef } from '../game/constants';
import type { AbilityDef, HudSnapshot } from '../game/types';
import { PixelSprite } from './PixelSprite';
import { AbilityTooltipContent, TooltipShell, useHoverTooltip } from './Tooltip';

interface HUDProps {
  snap: HudSnapshot;
  miniMapRef: React.RefObject<HTMLCanvasElement | null>;
  onOpenInventory: () => void;
  onOpenSkills: () => void;
  onOpenStats?: () => void;
  onOpenQuests: () => void;
  onOpenShop: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleFollow: () => void;
  onCenterCamera: () => void;
  onCastAbility: (idx: number) => void;
  onUsePotion: () => void;
  onAscend: () => void;
  onCycleCompanionMode: () => void;
  onOpenMap?: () => void;
  onInteractCampfire?: () => void;
  hideToast?: boolean;
}

export function HUD({
  snap,
  miniMapRef,
  onOpenInventory,
  onOpenSkills,
  onOpenStats,
  onOpenQuests,
  onOpenShop,
  onPause,
  onToggleMute,
  onToggleFollow,
  onCenterCamera,
  onCastAbility,
  onUsePotion,
  onAscend,
  onCycleCompanionMode,
  onOpenMap,
  onInteractCampfire,
  hideToast,
}: HUDProps) {
  const cls = CLASSES[snap.classId];
  const abTip = useHoverTooltip<{ ability: AbilityDef; keyLabel: string; locked: boolean; cd: number }>();
  const isGp = snap.activeInputDevice === 'gamepad';
  const isPs = snap.gamepadKind === 'playstation';
  const keyLabels = isGp
    ? isPs
      ? ['□', '△', '○', 'R1']
      : ['X', 'Y', 'B', 'RB']
    : [
        snap.settings.bindings.ability1,
        snap.settings.bindings.ability2,
        snap.settings.bindings.ability3,
        snap.settings.bindings.ability4,
      ];
  const flaskLabel = isGp ? (isPs ? 'L1' : 'LB') : snap.settings.bindings.potion.toUpperCase();
  const invLabel = isGp ? 'D↓' : snap.settings.bindings.inventory.toUpperCase();
  const skillsLabel = isGp ? 'D→' : snap.settings.bindings.skills.toUpperCase();
  const questsLabel = isGp ? 'D←' : snap.settings.bindings.quests.toUpperCase();
  const mapLabel = isGp ? (isPs ? 'SHARE' : 'VIEW') : 'M';

  const trackedQuests = snap.quests.filter((q) => q.tracked && !q.claimed).slice(0, 3);
  const claimableCount = snap.quests.filter((q) => q.completed && !q.claimed).length;
  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const manaPct = Math.max(0, Math.min(100, (snap.mana / Math.max(1, snap.maxMana)) * 100));
  const xpPct = Math.max(0, Math.min(100, (snap.xp / Math.max(1, snap.xpToNext)) * 100));

  const lastToastRef = useRef<number | null>(null);
  useEffect(() => {
    if (snap.toast) lastToastRef.current = snap.toast.id;
  }, [snap.toast]);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: Hero Vitals (left) + Boss Bar (center) + Mini-map & Controls (right) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Hero Status & Active Quest Tracker */}
        <div className="space-y-2.5 max-w-[260px]">
          <div className="pointer-events-auto bg-[#110f17]/88 border border-[#2d283b] p-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 bg-[#1a1624] border border-[#363047] flex items-center justify-center shrink-0">
                  <PixelSprite spriteKey={`hero_${snap.classId}_0`} size={28} alt={cls.name} />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-xs font-bold text-[#f6f1e6] truncate">
                    {cls.name} · Lv {snap.level}
                  </div>
                  <div className="text-[11px] text-[#a59eb5] font-mono-tab">
                    Floor {snap.floor}/{snap.maxFloors} · {snap.gold}g
                  </div>
                </div>
              </div>
            </div>

            {snap.statPoints > 0 && (
              <button
                type="button"
                onClick={onOpenStats ?? onOpenSkills}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#152a45] hover:bg-[#1e3a5f] border border-[#5ca8e6] text-[#d6f2ff] text-[10px] font-mono-tab font-bold cursor-pointer transition-colors"
              >
                <span>+{snap.statPoints} Stat {snap.statPoints === 1 ? 'Point' : 'Points'}</span>
                <span className="text-[#72d4ff] uppercase">Tap to Add +</span>
              </button>
            )}

            {/* HP Bar */}
            <div className="space-y-0.5">
              <div className="flex justify-between text-[10px] font-mono-tab">
                <span className={snap.settings.colorBlind === 'high_contrast' ? 'text-white font-bold' : 'text-[#e68a94]'}>
                  HP
                </span>
                <span className="text-[#f2eff7]">
                  {snap.hp}/{snap.maxHp}
                </span>
              </div>
              <div className="h-2 bg-[#211d2c] overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    snap.settings.colorBlind === 'high_contrast' ? 'bg-[#ff3b7f]' : 'bg-[#d63d51]'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Energy Bar */}
            <div className="space-y-0.5">
              <div className="flex justify-between text-[10px] font-mono-tab">
                <span className={snap.settings.colorBlind === 'high_contrast' ? 'text-[#7ae7ff] font-bold' : 'text-[#87b9f5]'}>
                  Energy
                </span>
                <span className="text-[#f2eff7]">
                  {snap.mana}/{snap.maxMana}
                </span>
              </div>
              <div className="h-1.5 bg-[#211d2c] overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    snap.settings.colorBlind === 'high_contrast' ? 'bg-[#38c6ff]' : 'bg-[#3f82db]'
                  }`}
                  style={{ width: `${manaPct}%` }}
                />
              </div>
            </div>

            {/* XP Bar */}
            <div className="space-y-0.5">
              <div className="flex justify-between text-[9px] font-mono-tab text-[#a9a0bd]">
                <span>Lv {snap.level} XP</span>
                <span>{snap.xp}/{snap.xpToNext}</span>
              </div>
              <div className="h-1 bg-[#1e1a28] overflow-hidden">
                <div
                  className="h-full bg-[#d99a3e] transition-all duration-200"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>

            {/* Active Weapon Mastery Bar (Patch 0.06) */}
            {(() => {
              const wt = WEAPON_TREES[snap.activeWeaponTreeId];
              const wm = snap.activeWeaponMastery;
              const wmPct = Math.max(0, Math.min(100, (wm.xp / Math.max(1, wm.xpToNext)) * 100));
              return (
                <div className="space-y-0.5">
                  <div className="flex justify-between text-[9px] font-mono-tab">
                    <span style={{ color: wt.color }}>{wt.shortName} Lv {wm.level}</span>
                    <span className="text-[#9b95aa]">{wm.xp}/{wm.xpToNext}</span>
                  </div>
                  <div className="h-1 bg-[#1e1a28] overflow-hidden">
                    <div
                      className="h-full transition-all duration-200"
                      style={{ width: `${wmPct}%`, backgroundColor: wt.color }}
                    />
                  </div>
                </div>
              );
            })()}

            {/* Floor meta text */}
            <div className="flex items-center justify-between text-[10px] text-[#9b95aa] pt-0.5">
              <span className="truncate">{snap.floorName}</span>
              <span className="font-mono-tab shrink-0 ml-2">
                {snap.floorCleared ? 'Portal Open' : `${snap.enemiesRemaining} foes`}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1 text-[9px] font-mono-tab pt-0.5 border-t border-[#242030]">
              {snap.combatStyle === 'unarmed' && (
                <span className="text-[#ffd262]">Fists · Unarmed</span>
              )}
              {snap.combatStyle === 'ranged' && (
                <span className="text-[#72d4ff]">Ranged Mode</span>
              )}
              {snap.combatStyle === 'melee' && (
                <span className="text-[#e7dcbe]">Melee Mode</span>
              )}
              {snap.combatStyle === 'shield_bash' && (
                <span className="text-[#b8d2ff]">
                  {snap.offhandLockedByHeavyShield ? 'Heavy Shield Bash' : 'Shield Bash'}
                </span>
              )}
              {snap.godMode && (
                <span className="text-[#5ec97e] font-bold">GOD</span>
              )}
              {snap.floor > 5 && (
                <span className="text-[#ff8585]">Upper Spire</span>
              )}
              {snap.dualWielding && (
                <span className="text-[#ffe08a]">Dual Wield</span>
              )}
            </div>
            {snap.companion.unlocked && (
              <button
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleCompanionMode();
                }}
                title="Cycle companion mode (C)"
                className="w-full flex items-center justify-between gap-2 px-2 py-1 mt-1 bg-[#181526] border border-[#433d63] hover:border-[#f2c86b] text-[10px] font-mono-tab cursor-pointer"
              >
                <span className="text-[#f5e5b8] truncate">
                  {snap.companion.kind === 'wisp' ? '✦ ' : snap.companion.kind === 'squire' ? '⛨ ' : '🐾 '}
                  {snap.companion.name}
                </span>
                <span className="text-[#72d4ff] uppercase shrink-0">
                  {snap.companion.mode} [C]
                </span>
              </button>
            )}
          </div>

          {/* Floor Objectives (complete to unlock stairs without clearing every NPC!) */}
          {snap.floorObjectives.length > 0 && (
            <div className="pointer-events-auto bg-[#110f17]/88 border border-[#3a334a] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between font-display text-[9px] uppercase text-[#f2c166]">
                <span>Floor Goals</span>
                <span className="font-mono-tab text-[#9b95aa]">
                  {snap.floorObjectives.filter((o) => o.completed).length}/{snap.floorObjectives.length}
                </span>
              </div>
              {snap.floorObjectives.map((o) => (
                <div key={o.id} className="text-[11px] flex items-center justify-between gap-2">
                  <span className={`truncate ${o.completed ? 'text-[#5ec97e] line-through' : 'text-[#e7e4ec]'}`}>
                    {o.completed ? '✓ ' : '▸ '}
                    {o.label}
                  </span>
                  <span className="font-mono-tab text-[10px] text-[#a59eb5] shrink-0">
                    {o.completed ? 'DONE' : `${o.progress}/${o.target}`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Active Tracked Quests */}
          {trackedQuests.length > 0 && (
            <div className="hidden sm:block pointer-events-auto bg-[#110f17]/80 border border-[#282436] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-[#d99a3e] font-medium">
                <span>Quests</span>
                <button
                  onClick={onOpenQuests}
                  className="text-[#9b95aa] hover:text-[#f2eff7] cursor-pointer"
                >
                  Log ({snap.settings.bindings.quests.toUpperCase()})
                </button>
              </div>
              {trackedQuests.map((q) => (
                <div key={q.id} className="text-[11px] flex items-center justify-between gap-2">
                  <span className={`truncate ${q.completed ? 'text-[#5ec97e]' : 'text-[#c9c3d6]'}`}>
                    {q.title}
                  </span>
                  <span className="font-mono-tab text-[10px] text-[#9b95aa] shrink-0">
                    {q.completed ? 'Claim' : `${q.progress}/${q.target}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Center: Boss Bar & Toast Notification */}
        <div className="flex-1 flex flex-col items-center gap-2 max-w-lg mx-auto">
          {snap.activeBoss && (
            <div className="w-full bg-[#120e19]/94 border-2 border-[#6e3d85] px-4 py-2.5 space-y-1.5 shadow-xl">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-display font-bold text-[#f7e8fc] truncate">
                    {snap.activeBoss.name}
                    {snap.activeBoss.phase === 3
                      ? ' · Phase III'
                      : snap.activeBoss.phase === 2
                      ? ' · Phase II'
                      : ''}
                  </span>
                  {snap.activeBoss.activeSkill && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono-tab uppercase bg-[#2c1538] border border-[#d66dff] text-[#ffd4ff] shrink-0 animate-pulse">
                      {snap.activeBoss.activeSkill}
                    </span>
                  )}
                </div>
                <span className="font-mono-tab text-[#e0b8ed] shrink-0">
                  {snap.activeBoss.hp}/{snap.activeBoss.maxHp}
                </span>
              </div>
              <div className="h-3 bg-[#23192b] overflow-hidden border border-[#3a2647]">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${(snap.activeBoss.hp / Math.max(1, snap.activeBoss.maxHp)) * 100}%`,
                    backgroundColor:
                      snap.activeBoss.phase === 3
                        ? '#ff3b8e'
                        : snap.activeBoss.isMiniBoss
                        ? '#ff7e3a'
                        : '#c95cf5',
                  }}
                />
              </div>
            </div>
          )}

          {snap.toast && !hideToast && (
            <div
              key={snap.toast.id}
              role={snap.toast.kind === 'warn' ? 'alert' : 'status'}
              className={`px-4 py-1.5 text-xs font-medium shadow-lg flex items-center gap-2 text-center ${
                snap.toast.kind === 'warn'
                  ? 'bg-[#221216]/95 border border-[#c9534f]'
                  : 'bg-[#12101a]/92 border border-[#342e45]'
              }`}
              style={{ color: snap.toast.color }}
            >
              {snap.toast.kind === 'warn' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
              <span>{snap.toast.text}</span>
            </div>
          )}
        </div>

        {/* Top-Right: Real-time Mini-Map + Quick Action Strip */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto bg-[#110f17]/90 border border-[#312d3d] p-1.5">
            <canvas
              ref={miniMapRef}
              width={192}
              height={128}
              onClick={onOpenMap}
              title="Open Full Map (M)"
              className={`pixelated block bg-[#09080e] border border-[#242030] ${onOpenMap ? 'cursor-pointer hover:border-[#d99a3e]' : ''}`}
            />
            <div className="flex items-center justify-between text-[10px] font-mono-tab text-[#8e889e] pt-1 px-0.5 gap-2">
              <button
                onClick={onOpenMap}
                title={isGp ? 'Open Full Map (View/Share)' : 'Open Full Map (M)'}
                className="hover:text-[#ffe29e] cursor-pointer flex items-center gap-1 text-[#d9c18a]"
              >
                <MapIcon className="w-3 h-3" />
                Map ({mapLabel})
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCenterCamera();
                  }}
                  title="Center camera (Space)"
                  className="hover:text-[#f2eff7] cursor-pointer flex items-center gap-1"
                >
                  <Crosshair className="w-3 h-3" />
                  Center
                </button>
                <button
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleFollow();
                  }}
                  title="Toggle follow camera (F1)"
                  className={`cursor-pointer flex items-center gap-1 ${
                    snap.cameraFollow ? 'text-[#d99a3e]' : 'hover:text-[#f2eff7]'
                  }`}
                >
                  <Compass className="w-3 h-3" />
                  {snap.cameraFollow ? 'Lock' : 'Free'}
                </button>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {snap.gamepadConnected && (
              <span
                className={`flex items-center gap-1.5 px-2 py-1.5 text-[10px] font-mono-tab border transition-colors ${
                  isGp
                    ? 'bg-[#122118]/95 border-[#49a36b] text-[#72e698]'
                    : 'bg-[#14121c]/90 border-[#312d3d] text-[#8f88a1]'
                }`}
                title={
                  isGp
                    ? `${snap.gamepadLabel ?? 'Gamepad'} active`
                    : `${snap.gamepadLabel ?? 'Gamepad'} connected — using Keyboard/Mouse`
                }
              >
                <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">
                  {!isGp
                    ? 'KB/M'
                    : snap.gamepadKind === 'playstation'
                    ? 'PS'
                    : snap.gamepadKind === 'xbox'
                    ? 'Xbox'
                    : snap.gamepadKind === 'xinput'
                    ? 'XInput'
                    : 'Pad'}
                </span>
              </span>
            )}
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              title={snap.settings.muted ? 'Unmute audio' : 'Mute audio'}
              className="p-2 bg-[#14121c]/90 border border-[#312d3d] text-[#c7c2d4] hover:border-[#d99a3e] hover:text-[#f5c273] transition-colors cursor-pointer"
            >
              {snap.settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              title={isGp ? 'Settings (D↑ / Start)' : 'Pause & Settings (Esc)'}
              className="p-2 bg-[#14121c]/90 border border-[#312d3d] text-[#c7c2d4] hover:border-[#d99a3e] hover:text-[#f5c273] transition-colors cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Ability Hotbar, Shop/Ascend Prompt, Menu Shortcuts */}
      <div className="flex flex-col items-center gap-2">
        {/* Contextual quick prompts */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {snap.campfireNearby && onInteractCampfire && (
            <button
              onClick={onInteractCampfire}
              className="pointer-events-auto flex items-center gap-2 px-4 py-2 bg-[#2e1e10] hover:bg-[#3f2915] border border-[#ff9b42] text-[#ffe1b3] text-xs font-medium cursor-pointer"
            >
              <Flame className="w-4 h-4 text-[#ff9b42]" />
              {snap.hasCheckpoint && snap.checkpointFloor === snap.floor
                ? `Campfire Checkpoint · Save (${isGp ? 'A' : 'E'})`
                : `Set Checkpoint & Save (${isGp ? 'A' : 'E'})`}
            </button>
          )}
          {snap.stairsNearby && (
            <button
              onClick={onAscend}
              className="pointer-events-auto flex items-center gap-2 px-4 py-2 bg-[#234d6e] hover:bg-[#2d628c] border border-[#72d4ff] text-[#f0f9ff] text-xs font-medium cursor-pointer"
            >
              <ArrowUpCircle className="w-4 h-4" />
              Ascend to Floor {snap.floor + 1}
            </button>
          )}
          {snap.hasMerchant && snap.merchantNearby && (
            <button
              onClick={onOpenShop}
              className="pointer-events-auto flex items-center gap-2 px-4 py-2 bg-[#2e2414] hover:bg-[#3d301a] border border-[#d99a3e] text-[#f5d593] text-xs font-medium cursor-pointer"
            >
              <Store className="w-4 h-4" />
              Open Merchant Shop
            </button>
          )}
        </div>

        {snap.settings.subtitles && snap.subtitle && (
          <div
            key={snap.subtitle.id}
            className="text-xs font-mono-tab bg-[#09080e]/92 border border-[#3a334a] px-3.5 py-1 shadow-lg"
            style={{ color: snap.subtitle.color ?? '#e7e4ec' }}
            aria-live="polite"
          >
            [{snap.subtitle.text}]
          </div>
        )}

        {snap.tutorialHint && (
          <div className="hidden md:block text-[11px] text-[#aba4bc] bg-[#100e16]/75 border border-[#242030] px-3 py-1">
            {snap.tutorialHint}
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 bg-[#110f17]/92 border border-[#312d3d] px-3 py-2">
          {/* 4 Customizable Energy Ability Slots */}
          {[0, 1, 2, 3].map((idx) => {
            const hasZaori = snap.equipped.weapon?.transcendentId === 'zaori_demiurge_blade';
            const abId = snap.equippedAbilities[idx];
            const ab = getAbilityDef(abId) ?? null;
            if (!ab) {
              return (
                <button
                  key={`empty_ab_${idx}`}
                  onClick={onOpenSkills}
                  title={`Empty slot (${keyLabels[idx].toUpperCase()}) · Open Skill Tree to drag a skill`}
                  className="relative w-12 h-12 border border-dashed border-[#3b3754] bg-[#0e0c18] hover:border-[#ffd262] flex items-center justify-center cursor-pointer"
                >
                  <span className="absolute top-0.5 left-1 font-mono-tab text-[9px] text-[#7d7796] uppercase">
                    {keyLabels[idx]}
                  </span>
                  <span className="text-[10px] text-[#554f6b]">+</span>
                </button>
              );
            }
            const cd = snap.abilityCooldowns[idx] ?? 0;
            const maxCd = snap.abilityMaxCooldowns[idx] ?? ab.cooldown;
            const effCost = Math.max(4, Math.round(ab.manaCost * snap.weaponCostMult));
            const noEnergy = snap.mana < effCost;
            const cdPct = maxCd > 0 ? Math.min(100, (cd / maxCd) * 100) : 0;

            return (
              <button
                key={`${ab.id}_${idx}`}
                onClick={() => onCastAbility(idx)}
                {...abTip.handlers({ ability: ab, keyLabel: keyLabels[idx], locked: false, cd: maxCd })}
                className={`relative w-12 h-12 border flex items-center justify-center transition-colors cursor-pointer overflow-hidden ${
                  hasZaori
                    ? cd > 0
                      ? 'bg-[#09040f] border-[#6b21a8]'
                      : noEnergy
                      ? 'bg-[#09040f] border-[#4c1d95]'
                      : 'bg-[#0b0514] border-[#c85cff] shadow-[0_0_8px_rgba(200,92,255,0.45)] hover:border-[#df94ff]'
                    : cd > 0
                    ? 'bg-[#181521] border-[#38324a]'
                    : noEnergy
                    ? 'bg-[#171624] border-[#2e3a59]'
                    : 'bg-[#1c1826] border-[#433b59] hover:border-[#d99a3e]'
                }`}
              >
                <PixelSprite spriteKey={ab.iconKey} size={26} alt={ab.name} />
                {hasZaori && (
                  <div className="pointer-events-none absolute inset-0 bg-[#12071d]/35 ring-1 ring-inset ring-[#c85cff]/45" />
                )}
                {cd > 0 && (
                  <>
                    <div
                      className="absolute inset-x-0 bottom-0 bg-black/65"
                      style={{ height: `${cdPct}%` }}
                    />
                    <span className="absolute font-mono-tab text-[11px] font-bold text-white drop-shadow">
                      {cd.toFixed(1)}
                    </span>
                  </>
                )}
                <span className={`absolute top-0.5 left-1 font-mono-tab text-[9px] uppercase ${hasZaori ? 'text-[#df94ff]' : 'text-[#d99a3e]'}`}>
                  {keyLabels[idx]}
                </span>
                <span className={`absolute bottom-0.5 right-1 font-mono-tab text-[8px] font-bold ${noEnergy ? 'text-[#e05a5a]' : hasZaori ? 'text-[#c85cff]' : 'text-[#72d4ff]'}`}>
                  {effCost}
                </span>
              </button>
            );
          })}

          <div className="w-px h-9 bg-[#2c273a] mx-1 hidden sm:block" />

          {/* Potion slot */}
          <button
            onClick={onUsePotion}
            title={`Healing Flask (${flaskLabel})`}
            className="relative w-12 h-12 bg-[#1c161b] border border-[#4a2b34] hover:border-[#e05a5a] flex items-center justify-center cursor-pointer"
          >
            <PixelSprite spriteKey="loot_potion" size={26} alt="Health potion" />
            <span className="absolute top-0.5 left-1 font-mono-tab text-[9px] text-[#d99a3e] uppercase">
              {flaskLabel}
            </span>
            <span className="absolute bottom-0.5 right-1 font-mono-tab text-[10px] font-bold text-[#f2eff7]">
              {snap.potions}
            </span>
          </button>

          <div className="w-px h-9 bg-[#2c273a] mx-1 hidden sm:block" />

          {/* Panel Buttons */}
          <button
            onClick={onOpenInventory}
            className="flex items-center gap-1.5 px-3 py-2.5 text-xs bg-[#181521] border border-[#2f2a3e] hover:border-[#d99a3e] text-[#d8d3e3] cursor-pointer whitespace-nowrap"
          >
            <Backpack className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Gear</span>
            {snap.statPoints > 0 ? (
              <span className="font-mono-tab text-[10px] font-bold text-[#72d4ff]">+{snap.statPoints}</span>
            ) : (
              <span className="font-mono-tab text-[10px] text-[#8f88a1]">
                {invLabel}
              </span>
            )}
          </button>

          <button
            onClick={onOpenSkills}
            className="relative flex items-center gap-1.5 px-3 py-2.5 text-xs bg-[#181521] border border-[#2f2a3e] hover:border-[#d99a3e] text-[#d8d3e3] cursor-pointer whitespace-nowrap"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mastery</span>
            {snap.activeWeaponMastery.points > 0 ? (
              <span className="font-mono-tab text-[10px] font-bold text-[#f2b84b]">+{snap.activeWeaponMastery.points}</span>
            ) : snap.statPoints > 0 ? (
              <span className="font-mono-tab text-[10px] font-bold text-[#72d4ff]">+{snap.statPoints}</span>
            ) : (
              <span className="font-mono-tab text-[10px] text-[#8f88a1]">
                {skillsLabel}
              </span>
            )}
          </button>

          <button
            onClick={onOpenQuests}
            className="flex items-center gap-1.5 px-3 py-2.5 text-xs bg-[#181521] border border-[#2f2a3e] hover:border-[#d99a3e] text-[#d8d3e3] cursor-pointer whitespace-nowrap"
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quests</span>
            {claimableCount > 0 ? (
              <span className="font-mono-tab text-[10px] font-bold text-[#5ec97e]">+{claimableCount}</span>
            ) : (
              <span className="font-mono-tab text-[10px] text-[#8f88a1]">
                {questsLabel}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Ability Hover Tooltip */}
      {abTip.tooltip && (
        <TooltipShell x={abTip.tooltip.x} y={abTip.tooltip.y}>
          <AbilityTooltipContent
            ability={abTip.tooltip.data.ability}
            keyLabel={abTip.tooltip.data.keyLabel}
            locked={abTip.tooltip.data.locked}
            effectiveCooldown={abTip.tooltip.data.cd}
            costMult={snap.weaponCostMult}
            dmgMult={snap.weaponAbilityMult}
          />
        </TooltipShell>
      )}
    </div>
  );
}
