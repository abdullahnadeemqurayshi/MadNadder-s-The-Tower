import { useState } from 'react';
import { ArrowDownToLine, ArrowUp, Sparkles, Trash2, X } from 'lucide-react';
import { ELEMENT_META, INV_MAX, RARITY_META, STAT_ALLOC_KEYS, STAT_ALLOC_META } from '../game/constants';
import {
  CONDITION_META,
  canEquipInSlot as canEquipGearSlot,
  formatStatEntries,
  GEAR_CLASS_META,
  getSocketImbueCost,
  getUpgradeCost,
  getWeaponAffinity,
  isHeavyShield,
  isRangedWeapon,
} from '../game/loot';
import type { ElementType, EquipSlot, HudSnapshot, Item, StatAllocKey, StatBlock } from '../game/types';
import { CharacterPreview } from './CharacterPreview';
import { PixelSprite } from './PixelSprite';
import { ItemTooltipContent, TooltipShell, useHoverTooltip } from './Tooltip';

const EQUIP_SLOTS: { slot: EquipSlot; label: string }[] = [
  { slot: 'helmet', label: 'Helmet' },
  { slot: 'amulet', label: 'Amulet' },
  { slot: 'weapon', label: 'Weapon' },
  { slot: 'armor', label: 'Armor' },
  { slot: 'offhand', label: 'Off-Hand' },
  { slot: 'boots', label: 'Boots' },
  { slot: 'ring', label: 'Ring' },
];

const ELEMENTS: ElementType[] = ['fire', 'frost', 'lightning', 'venom', 'void'];

interface InventoryModalProps {
  snap: HudSnapshot;
  onClose: () => void;
  onEquip: (id: string, preferredSlot?: EquipSlot) => void;
  onUnequip: (slot: EquipSlot) => void;
  onUpgrade: (id: string, isEquipped: boolean) => void;
  onSalvage: (id: string) => void;
  onDrop: (id: string) => void;
  onMoveItem: (fromIdx: number, toIdx: number) => void;
  onImbueSocket: (itemId: string, isEquipped: boolean, slotIndex: number, element?: ElementType) => void;
  onAllocateStat?: (key: StatAllocKey) => void;
}

export function InventoryModal({
  snap,
  onClose,
  onEquip,
  onUnequip,
  onUpgrade,
  onSalvage,
  onDrop,
  onMoveItem,
  onImbueSocket,
  onAllocateStat,
}: InventoryModalProps) {
  const [selected, setSelected] = useState<{ item: Item; equipped: boolean; equippedSlot?: EquipSlot } | null>(null);
  const [chosenElem, setChosenElem] = useState<ElementType>('fire');
  const [dragInfo, setDragInfo] = useState<{
    kind: 'inv' | 'equip';
    item: Item;
    invIdx?: number;
    slot?: EquipSlot;
  } | null>(null);
  const [hoverInvIdx, setHoverInvIdx] = useState<number | null>(null);
  const [hoverEquipSlot, setHoverEquipSlot] = useState<EquipSlot | null>(null);

  const tip = useHoverTooltip<{ item: Item; compare?: Item }>();

  const statsList = [
    { label: 'Max HP', value: snap.stats.maxHp },
    { label: 'Max Energy', value: snap.stats.maxMana },
    { label: 'Damage', value: snap.stats.damage },
    { label: 'Spell Power', value: snap.stats.spellPower },
    { label: 'Armor', value: snap.stats.armor },
    { label: 'Crit Chance', value: `${Math.round(snap.stats.critChance * 100)}%` },
    { label: 'Attack Speed', value: `${snap.stats.attackSpeed.toFixed(2)}/s` },
    { label: 'Move Speed', value: snap.stats.moveSpeed },
    { label: 'Lifesteal', value: `${Math.round(snap.stats.lifesteal * 100)}%` },
    { label: 'Dodge', value: `${Math.round(snap.stats.dodge * 100)}%` },
    { label: 'Cooldown Red.', value: `${Math.round(snap.stats.cdr * 100)}%` },
    { label: 'Energy Regen', value: `${snap.stats.manaRegen}/s` },
  ];

  // Keep selected item fresh after equip, unequip, upgrade, or socket imbue
  const freshSelectedSlot: EquipSlot | undefined = selected
    ? (Object.keys(snap.equipped) as EquipSlot[]).find((k) => snap.equipped[k]?.id === selected.item.id)
    : undefined;
  const isFreshEquipped = Boolean(freshSelectedSlot);
  const freshSelected = selected
    ? freshSelectedSlot
      ? snap.equipped[freshSelectedSlot]
      : snap.inventory.find((i) => i.id === selected.item.id)
    : undefined;

  const handleDropOnInv = (targetIdx: number, e: React.DragEvent) => {
    e.preventDefault();
    setHoverInvIdx(null);
    if (!dragInfo) return;
    if (dragInfo.kind === 'inv' && dragInfo.invIdx !== undefined) {
      onMoveItem(dragInfo.invIdx, targetIdx);
    } else if (dragInfo.kind === 'equip' && dragInfo.slot) {
      onUnequip(dragInfo.slot);
    }
    setDragInfo(null);
  };

  const canEquipInSlot = (item: Item, targetSlot: EquipSlot): boolean => {
    if (targetSlot === 'offhand' && snap.offhandLockedByHeavyShield) return false;
    return canEquipGearSlot(item, targetSlot);
  };

  const handleDropOnEquip = (targetSlot: EquipSlot, e: React.DragEvent) => {
    e.preventDefault();
    setHoverEquipSlot(null);
    if (!dragInfo) return;
    if (dragInfo.kind === 'inv' && canEquipInSlot(dragInfo.item, targetSlot)) {
      onEquip(dragInfo.item.id, targetSlot);
    }
    setDragInfo(null);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 sm:p-4"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="snes-window-gold w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#5e4d2d] bg-[#16132b]/90">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#ffe29e] tracking-wide">
              Inventory &amp; Equipped Gear
            </h2>
            <p className="text-[11px] text-[#c7c0d8] mt-0.5 font-mono-tab">
              Gold: <span className="text-[#ffd262] font-bold">{snap.gold}g</span> · Backpack: {snap.inventory.length}/{INV_MAX} · Click to inspect · Double-click to equip/unequip · Drag to arrange
            </p>
          </div>
          <button
            data-gp-ignore="1"
            onClick={onClose}
            className="p-2 text-[#c9c0d8] hover:text-white cursor-pointer"
            aria-label="Close inventory"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-4 sm:p-5 overflow-y-auto tower-scroll">
          {/* Left: Live 16-bit Paper-Doll Preview + Equipment Slots + Live Stats */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-4 bg-[#0f0e1f] border border-[#3a365c] p-3">
              <div className="shrink-0 bg-[#14122b] border border-[#4c4678] flex items-center justify-center p-1">
                <CharacterPreview
                  classId={snap.classId}
                  equipped={snap.equipped}
                  width={104}
                  height={104}
                  scale={2.75}
                />
              </div>
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="font-display text-sm font-bold text-[#ffe29e] capitalize">
                  {snap.classId} · Lv {snap.level}
                </div>
                <div className="text-[11px] text-[#a7a0c2] leading-snug">
                  Weapons, shields, helms, armor, boots, rings, and amulets appear live on your hero.
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-mono-tab pt-0.5">
                  <span className="text-[#c494ff]">
                    Skill DMG {Math.round(snap.weaponAbilityMult * 100)}%
                  </span>
                  <span className="text-[#72d4ff]">
                    Energy Cost {Math.round(snap.weaponCostMult * 100)}%
                  </span>
                  {snap.weaponElement && (
                    <span style={{ color: ELEMENT_META[snap.weaponElement].color }}>
                      {ELEMENT_META[snap.weaponElement].label}
                    </span>
                  )}
                </div>
                {snap.weaponAffinityStatus !== 'neutral' && (
                  <div
                    className={`text-[10px] font-mono-tab pt-0.5 leading-tight ${
                      snap.weaponAffinityStatus === 'matched' ? 'text-[#5ec97e]' : 'text-[#ff6b6b]'
                    }`}
                  >
                    {snap.weaponAffinityStatus === 'matched' ? '★ ' : '⚠ '}
                    {snap.weaponAffinityLabel}
                  </div>
                )}
                {(snap.dualWielding || snap.shieldBashActive) && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5 text-[9px] font-mono-tab uppercase">
                    {snap.dualWielding && (
                      <span className="px-1.5 py-0.5 bg-[#292114] border border-[#f2c86b] text-[#ffe08a]">
                        Dual Wield (+22% Spd)
                      </span>
                    )}
                    {snap.shieldBashActive && (
                      <span className="px-1.5 py-0.5 bg-[#1e2430] border border-[#8fb3ff] text-[#b8d2ff]">
                        Shield Bash Stance
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#d4cde6] mb-2">
                Equipped Gear (Click to inspect · Double-click to unequip)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {EQUIP_SLOTS.map(({ slot, label }) => {
                  const item = snap.equipped[slot];
                  const isLockedOffhand = slot === 'offhand' && !item && snap.offhandLockedByHeavyShield;
                  const isSel = freshSelected?.id === item?.id && !!item;
                  const meta = item ? RARITY_META[item.rarity] : null;
                  const canAccept = dragInfo?.kind === 'inv' && canEquipInSlot(dragInfo.item, slot);
                  const isDropOver = hoverEquipSlot === slot && canAccept;
                  return (
                    <button
                      key={slot}
                      draggable={!!item}
                      onDragStart={(e) => {
                        if (!item) return;
                        tip.clear();
                        setDragInfo({ kind: 'equip', item, slot });
                        e.dataTransfer.setData('text/plain', item.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDragInfo(null);
                        setHoverEquipSlot(null);
                      }}
                      onDragOver={(e) => {
                        if (canAccept) {
                          e.preventDefault();
                          setHoverEquipSlot(slot);
                        }
                      }}
                      onDragLeave={() => setHoverEquipSlot((prev) => (prev === slot ? null : prev))}
                      onDrop={(e) => handleDropOnEquip(slot, e)}
                      onClick={() => {
                        tip.clear();
                        if (item) {
                          setSelected({ item, equipped: true, equippedSlot: slot });
                        }
                      }}
                      onDoubleClick={() => {
                        tip.clear();
                        if (item) {
                          setSelected({ item, equipped: false });
                          onUnequip(slot);
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      {...(item ? tip.handlers({ item }) : {})}
                      className={`p-2 border text-left flex items-center gap-2 transition-colors cursor-pointer min-h-[54px] ${
                        isDropOver || isSel
                          ? 'bg-[#2a2346] border-[#ffd262]'
                          : canAccept
                          ? 'bg-[#1d1c38] border-[#6bb3ff]'
                          : isLockedOffhand
                          ? 'bg-[#151018] border-[#5a3038] opacity-65'
                          : item?.rarity === 'transcendent'
                          ? 'rarity-rainbow-bg rarity-rainbow-border'
                          : 'bg-[#141326] border-[#332f52] hover:border-[#5b558a]'
                      } ${item?.rarity === 'transcendent' && !isSel && !isDropOver && !canAccept ? 'rarity-rainbow-border' : ''}`}
                      style={
                        item &&
                        item.rarity !== 'transcendent' &&
                        !isSel &&
                        !isDropOver &&
                        !canAccept &&
                        meta
                          ? { borderColor: meta.border }
                          : undefined
                      }
                    >
                      <div className="w-8 h-8 bg-[#0c0b17] border border-[#2c2847] flex items-center justify-center shrink-0">
                        {item ? (
                          <PixelSprite spriteKey={item.spriteKey} size={24} alt={item.name} />
                        ) : (
                          <span className="text-[9px] text-[#635d82]">{label.slice(0, 3)}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[9px] text-[#8d87ab]">{label}</div>
                        <div
                          className={`text-[11px] font-medium truncate ${
                            item?.rarity === 'transcendent' ? 'rarity-rainbow-text font-bold' : ''
                          }`}
                          style={{
                            color:
                              item?.rarity === 'transcendent'
                                ? undefined
                                : meta
                                ? meta.color
                                : slot === 'weapon'
                                ? '#f2c86b'
                                : isLockedOffhand
                                ? '#e07a7a'
                                : '#5b556b',
                          }}
                        >
                          {item
                            ? `${item.name}${item.upgradeLevel ? ` +${item.upgradeLevel}` : ''}`
                            : slot === 'weapon'
                            ? 'Unarmed (Fists)'
                            : slot === 'helmet'
                            ? 'Bare Head'
                            : slot === 'armor'
                            ? 'Bare Torso'
                            : slot === 'boots'
                            ? 'Barefoot'
                            : isLockedOffhand
                            ? 'Locked (Shield in Main)'
                            : 'Empty'}
                        </div>
                        {item?.sockets && item.sockets.length > 0 && (
                          <div className="flex items-center gap-1 mt-0.5">
                            {item.sockets.map((sk) => (
                              <span
                                key={sk.slotIndex}
                                className="w-2 h-2 rounded-full border border-black/60"
                                style={{ backgroundColor: sk.filled ? sk.color : '#2c2840' }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#2e2b4d] pt-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-[#d4cde6]">Character Stats</span>
                {snap.statPoints > 0 && (
                  <span className="text-[10px] font-mono-tab font-bold text-[#72d4ff] bg-[#142338] border border-[#3d6b99] px-1.5 py-0.5">
                    +{snap.statPoints} Stat Pts
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                {statsList.map((s) => (
                  <div key={s.label} className="flex justify-between py-0.5 border-b border-[#1d1a33]">
                    <span className="text-[#9d96b8]">{s.label}</span>
                    <span className="font-mono-tab text-[#f5f1e8]">{s.value}</span>
                  </div>
                ))}
              </div>
              {onAllocateStat && (
                <div className="mt-2.5 pt-2.5 border-t border-[#24203b] space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono-tab">
                    <span className="text-[#c5bed9]">Tap Stat to Allocate</span>
                    <span className={snap.statPoints > 0 ? 'text-[#72d4ff] font-bold' : 'text-[#6d6887]'}>
                      {snap.statPoints > 0 ? `${snap.statPoints} available` : 'Lv up for pts'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STAT_ALLOC_KEYS.map((k) => {
                      const meta = STAT_ALLOC_META[k];
                      const pts = snap.allocatedStats[k] ?? 0;
                      const canAdd = snap.statPoints > 0;
                      return (
                        <button
                          key={k}
                          type="button"
                          disabled={!canAdd}
                          onClick={() => onAllocateStat(k)}
                          title={meta.desc}
                          className={`flex items-center justify-between px-2.5 py-1.5 border text-[10px] font-mono-tab transition-colors ${
                            canAdd
                              ? 'bg-[#132238] border-[#4e8ec7] hover:bg-[#1b3252] hover:border-[#8be0ff] active:bg-[#24436e] cursor-pointer text-[#f5f1e8]'
                              : 'bg-[#100e1c] border-[#252238] text-[#7c7696] cursor-default'
                          }`}
                        >
                          <span style={{ color: canAdd ? meta.color : undefined }}>
                            {meta.shortLabel} +{pts}
                          </span>
                          <span className={`font-bold text-xs ${canAdd ? 'text-[#72d4ff]' : 'text-[#433e59]'}`}>+</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Backpack Grid + Selected Action & Sockets Bar */}
          <div className="lg:col-span-7 flex flex-col gap-3.5">
            <div>
              <div className="text-xs font-medium text-[#d4cde6] mb-2">
                Backpack (Click to inspect · Double-click to equip · Drag to reorder)
              </div>
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: INV_MAX }).map((_, idx) => {
                  const item = snap.inventory[idx];
                  const isOver = hoverInvIdx === idx;
                  if (!item) {
                    return (
                      <div
                        key={`empty_${idx}`}
                        onDragOver={(e) => {
                          if (dragInfo) {
                            e.preventDefault();
                            setHoverInvIdx(idx);
                          }
                        }}
                        onDragLeave={() => setHoverInvIdx((prev) => (prev === idx ? null : prev))}
                        onDrop={(e) => handleDropOnInv(idx, e)}
                        className={`h-16 border transition-colors ${
                          isOver ? 'bg-[#2a2346] border-[#ffd262]' : 'bg-[#0e0d1d] border-[#262342]'
                        }`}
                      />
                    );
                  }
                  const meta = RARITY_META[item.rarity];
                  const isSel = freshSelected?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      draggable
                      onDragStart={(e) => {
                        tip.clear();
                        setDragInfo({ kind: 'inv', item, invIdx: idx });
                        e.dataTransfer.setData('text/plain', item.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDragInfo(null);
                        setHoverInvIdx(null);
                      }}
                      onDragOver={(e) => {
                        if (dragInfo) {
                          e.preventDefault();
                          setHoverInvIdx(idx);
                        }
                      }}
                      onDragLeave={() => setHoverInvIdx((prev) => (prev === idx ? null : prev))}
                      onDrop={(e) => handleDropOnInv(idx, e)}
                      onClick={() => {
                        tip.clear();
                        setSelected({ item, equipped: false });
                      }}
                      onDoubleClick={() => {
                        tip.clear();
                        setSelected({ item, equipped: true });
                        onEquip(item.id);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      {...tip.handlers({ item, compare: snap.equipped[item.slot] })}
                      className={`h-16 p-1.5 border flex flex-col items-center justify-center relative transition-colors cursor-grab active:cursor-grabbing ${
                        isOver || isSel
                          ? 'bg-[#2a2346]'
                          : item.rarity === 'transcendent'
                          ? 'rarity-rainbow-bg hover:brightness-110'
                          : 'bg-[#141326] hover:bg-[#1e1c38]'
                      } ${item.rarity === 'transcendent' && !isOver && !isSel ? 'rarity-rainbow-border' : ''}`}
                      style={
                        item.rarity === 'transcendent' && !isOver && !isSel
                          ? undefined
                          : { borderColor: isOver || isSel ? '#ffd262' : meta.border }
                      }
                    >
                      <PixelSprite spriteKey={item.spriteKey} size={26} alt={item.name} />
                      <span
                        className={`text-[9px] truncate w-full text-center mt-0.5 ${
                          item.rarity === 'transcendent' ? 'rarity-rainbow-text font-bold' : ''
                        }`}
                        style={item.rarity === 'transcendent' ? undefined : { color: meta.color }}
                      >
                        {item.name}
                      </span>
                      {item.upgradeLevel > 0 && (
                        <span className="absolute top-0.5 right-1 font-mono-tab text-[9px] text-[#ffd262]">
                          +{item.upgradeLevel}
                        </span>
                      )}
                      {item.sockets && item.sockets.length > 0 && (
                        <div className="absolute top-1 left-1 flex gap-0.5">
                          {item.sockets.map((sk) => (
                            <span
                              key={sk.slotIndex}
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: sk.filled ? sk.color : '#3b3754' }}
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Item Detailed View + Actions + Weapon Sockets Forge */}
            <div className="mt-auto bg-[#0f0e1f] border border-[#3a365c] p-4 space-y-3">
              {freshSelected && selected ? (
                (() => {
                  const selMeta = RARITY_META[freshSelected.rarity];
                  const statEntries = formatStatEntries(freshSelected.stats);
                  const compareItem = !isFreshEquipped ? snap.equipped[freshSelected.slot] : undefined;
                  const compStats: StatBlock = compareItem?.stats ?? {};
                  const affinity =
                    freshSelected.slot === 'weapon' ? getWeaponAffinity(snap.classId, freshSelected) : null;
                  return (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-11 h-11 flex items-center justify-center border shrink-0 ${
                              freshSelected.rarity === 'transcendent' ? 'rarity-rainbow-bg rarity-rainbow-border' : ''
                            }`}
                            style={
                              freshSelected.rarity === 'transcendent'
                                ? undefined
                                : { borderColor: selMeta.border, backgroundColor: selMeta.bg }
                            }
                          >
                            <PixelSprite spriteKey={freshSelected.spriteKey} size={32} alt={freshSelected.name} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`font-display text-sm font-bold ${
                                  freshSelected.rarity === 'transcendent' ? 'rarity-rainbow-text' : ''
                                }`}
                                style={freshSelected.rarity === 'transcendent' ? undefined : { color: selMeta.color }}
                              >
                                {freshSelected.name}
                                {freshSelected.upgradeLevel > 0 ? ` +${freshSelected.upgradeLevel}` : ''}
                              </span>
                              {isFreshEquipped && (
                                <span className="text-[9px] font-mono-tab uppercase px-1.5 py-0.5 bg-[#1b2920] border border-[#4c9665] text-[#8be3a6]">
                                  Equipped{freshSelectedSlot ? ` (${freshSelectedSlot})` : ''}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#a7a0c2] capitalize mt-0.5">
                              <span
                                className={freshSelected.rarity === 'transcendent' ? 'rarity-rainbow-text font-semibold' : ''}
                                style={freshSelected.rarity === 'transcendent' ? undefined : { color: selMeta.color }}
                              >
                                {selMeta.symbol} {selMeta.label}
                              </span>{' '}
                              · {freshSelected.slot} · Floor {freshSelected.level}
                            </div>
                            {(freshSelected.gearClass ||
                              freshSelected.condition ||
                              freshSelected.weaponType ||
                              freshSelected.armorType) && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[9px] font-mono-tab uppercase">
                                {freshSelected.gearClass && (
                                  <span
                                    className="px-1.5 py-[1px] border bg-[#0c0b17]"
                                    style={{
                                      color: GEAR_CLASS_META[freshSelected.gearClass].color,
                                      borderColor: `${GEAR_CLASS_META[freshSelected.gearClass].color}66`,
                                    }}
                                  >
                                    {GEAR_CLASS_META[freshSelected.gearClass].label}
                                  </span>
                                )}
                                {freshSelected.condition && (
                                  <span
                                    className="px-1.5 py-[1px] border bg-[#0c0b17]"
                                    style={{
                                      color: CONDITION_META[freshSelected.condition].color,
                                      borderColor: `${CONDITION_META[freshSelected.condition].color}66`,
                                    }}
                                  >
                                    {CONDITION_META[freshSelected.condition].label}
                                  </span>
                                )}
                                {(freshSelected.weaponType || freshSelected.armorType) && (
                                  <span className="text-[#c5c0d6]">
                                    {freshSelected.weaponType ?? freshSelected.armorType}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelected(null)}
                          className="p-1 text-[#8d87ab] hover:text-white cursor-pointer shrink-0"
                          title="Close item details"
                          aria-label="Close item details"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {freshSelected.traits && freshSelected.traits.length > 0 && (
                        <div className="border-t border-[#2d294a] pt-2 flex flex-wrap gap-1.5">
                          {freshSelected.traits.map((tr) => (
                            <span
                              key={tr}
                              className="text-[10px] font-mono-tab px-2 py-0.5 bg-[#19162b] border border-[#3d3659] text-[#ebe0c0]"
                            >
                              {tr}
                            </span>
                          ))}
                        </div>
                      )}

                      {statEntries.length > 0 && (
                        <div className="border-t border-[#2d294a] pt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1 text-xs">
                          {statEntries.map((entry) => {
                            const prev = compStats[entry.key] ?? 0;
                            const diff = compareItem && compareItem.id !== freshSelected.id ? entry.raw - prev : 0;
                            const isPct =
                              entry.key === 'critChance' ||
                              entry.key === 'attackSpeed' ||
                              entry.key === 'lifesteal' ||
                              entry.key === 'cdr' ||
                              entry.key === 'dodge';
                            const diffText =
                              diff === 0
                                ? null
                                : `${diff > 0 ? '+' : ''}${isPct ? `${Math.round(diff * 100)}%` : Math.round(diff)}`;
                            return (
                              <div
                                key={entry.key}
                                className="flex items-center justify-between py-0.5 border-b border-[#1c1932]"
                              >
                                <span className="text-[#aba4bc]">{entry.label}</span>
                                <span className="font-mono-tab flex items-center gap-1.5">
                                  <span className="text-[#f5f1e8]">{entry.text}</span>
                                  {diffText && (
                                    <span className={diff > 0 ? 'text-[#5ec97e]' : 'text-[#e05a5a]'}>
                                      ({diffText})
                                    </span>
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {(affinity?.status && affinity.status !== 'neutral') ||
                      freshSelected.slot === 'weapon' ||
                      isHeavyShield(freshSelected) ? (
                        <div className="space-y-1 text-[10px] font-mono-tab">
                          {affinity && affinity.status !== 'neutral' && (
                            <div style={{ color: affinity.color }}>
                              {affinity.status === 'matched' ? '★ ' : '⚠ '}
                              {affinity.label}
                            </div>
                          )}
                          {freshSelected.slot === 'weapon' && (
                            <div className="text-[#9bc8ff]">
                              Attack Mode: {isRangedWeapon(freshSelected) ? 'Ranged (Arrows / Bolts)' : 'Melee Strike'}
                            </div>
                          )}
                          {isHeavyShield(freshSelected) && (
                            <div className="text-[#e08972]">
                              Dual-Hand Shield: Equip in Main Hand to Bash (locks Off-Hand), or in Off-Hand with a Weapon.
                            </div>
                          )}
                        </div>
                      ) : null}

                      {/* Weapon Sockets 1–4 Panel */}
                      {freshSelected.slot === 'weapon' &&
                        freshSelected.sockets &&
                        freshSelected.sockets.length > 0 && (
                          <div className="border-t border-[#2d294a] pt-2.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-display text-[#ffd262] flex items-center gap-1">
                                <Sparkles className="w-3.5 h-3.5" />
                                Weapon Sockets ({freshSelected.sockets.length}/4)
                              </span>
                              {/* Element picker for Socket 1 */}
                              <div className="flex items-center gap-1">
                                <span className="text-[9px] text-[#9b95b5] mr-0.5">S1 Elem:</span>
                                {ELEMENTS.map((el) => {
                                  const em = ELEMENT_META[el];
                                  const active = chosenElem === el;
                                  return (
                                    <button
                                      key={el}
                                      onClick={() => setChosenElem(el)}
                                      title={`${em.label}: ${em.proc}`}
                                      className={`px-1.5 py-0.5 text-[9px] border cursor-pointer transition-colors ${
                                        active ? 'bg-[#2a2346] font-bold' : 'bg-[#141326] opacity-70 hover:opacity-100'
                                      }`}
                                      style={{ borderColor: active ? em.color : '#332f52', color: em.color }}
                                    >
                                      {em.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {freshSelected.sockets.map((sk) => {
                                const imbueCost = getSocketImbueCost(freshSelected, sk.slotIndex);
                                const canAfford = snap.gold >= imbueCost;
                                const kindLabel =
                                  sk.kind === 'elemental'
                                    ? 'S1 · Element'
                                    : sk.kind === 'passive'
                                    ? 'S2 · Hero Buff'
                                    : sk.kind === 'ability'
                                    ? 'S3 · Skill Buff'
                                    : 'S4 · Ascended';
                                return (
                                  <div
                                    key={sk.slotIndex}
                                    className="p-2 bg-[#141328] border border-[#322e52] flex items-center justify-between gap-2"
                                  >
                                    <div className="flex items-start gap-2 min-w-0">
                                      <span
                                        className="w-2.5 h-2.5 rounded-full mt-1 shrink-0 border border-black/60"
                                        style={{ backgroundColor: sk.filled ? sk.color : '#3b3754' }}
                                      />
                                      <div className="min-w-0">
                                        <div
                                          className="text-[10px] font-semibold truncate"
                                          style={{ color: sk.filled ? sk.color : '#9b95b5' }}
                                        >
                                          {kindLabel}: {sk.label}
                                        </div>
                                        <div className="text-[9px] text-[#a7a0c2] leading-tight">
                                          {sk.effectDesc}
                                        </div>
                                      </div>
                                    </div>
                                    <button
                                      onClick={() =>
                                        onImbueSocket(
                                          freshSelected.id,
                                          isFreshEquipped,
                                          sk.slotIndex,
                                          sk.slotIndex === 0 ? chosenElem : undefined
                                        )
                                      }
                                      disabled={!canAfford}
                                      className="px-2 py-1 text-[9px] font-mono-tab shrink-0 snes-btn-royal disabled:opacity-40 cursor-pointer"
                                    >
                                      {sk.filled ? 'Reroll' : 'Imbue'} {imbueCost}g
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                      <div className="border-t border-[#2d294a] pt-2 flex items-center justify-between gap-3 text-[11px]">
                        <span className="text-[#8a8399] italic leading-snug">{freshSelected.flavor}</span>
                        <span className="font-mono-tab text-[#d99a3e] shrink-0">
                          Value: {freshSelected.value}g
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {!isFreshEquipped ? (
                          isHeavyShield(freshSelected) ||
                          freshSelected.isLightShield ||
                          (canEquipGearSlot(freshSelected, 'weapon') &&
                            canEquipGearSlot(freshSelected, 'offhand')) ? (
                            <>
                              <button
                                onClick={() => onEquip(freshSelected.id, 'weapon')}
                                className="px-3.5 py-1.5 snes-btn-gold text-xs font-semibold cursor-pointer"
                              >
                                {freshSelected.weaponType === 'shield'
                                  ? 'Equip Main Hand (Bash)'
                                  : 'Equip Main Hand'}
                              </button>
                              <button
                                disabled={snap.offhandLockedByHeavyShield}
                                onClick={() => onEquip(freshSelected.id, 'offhand')}
                                className="px-3.5 py-1.5 snes-btn-slate disabled:opacity-40 text-xs font-semibold cursor-pointer"
                              >
                                Equip Off-Hand
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => onEquip(freshSelected.id)}
                              className="px-4 py-1.5 snes-btn-gold text-xs font-semibold cursor-pointer"
                            >
                              Equip
                            </button>
                          )
                        ) : (
                          <button
                            onClick={() => onUnequip(freshSelectedSlot ?? freshSelected.slot)}
                            className="px-4 py-1.5 snes-btn-slate text-xs font-medium cursor-pointer"
                          >
                            Unequip
                          </button>
                        )}

                        <button
                          onClick={() => onUpgrade(freshSelected.id, isFreshEquipped)}
                          disabled={snap.gold < getUpgradeCost(freshSelected)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 snes-btn-royal disabled:opacity-40 text-xs font-medium cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                          Upgrade ({getUpgradeCost(freshSelected)}g)
                        </button>

                        {!isFreshEquipped && (
                          <div className="flex items-center gap-2 ml-auto">
                            <button
                              onClick={() => {
                                onDrop(freshSelected.id);
                                setSelected(null);
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1a1829] hover:bg-[#27233b] border border-[#4d4670] text-[#d4cde6] text-xs font-medium cursor-pointer"
                              title="Drop item on the ground"
                            >
                              <ArrowDownToLine className="w-3.5 h-3.5" />
                              Drop
                            </button>
                            <button
                              onClick={() => {
                                onSalvage(freshSelected.id);
                                setSelected(null);
                              }}
                              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#2a171e] hover:bg-[#3a1f29] border border-[#6e3848] text-[#f2a0ab] text-xs font-medium cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Sell (+{Math.max(5, Math.round(freshSelected.value * 0.65))}g)
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()
              ) : (
                <div className="py-5 text-xs text-[#8d87ab] text-center">
                  Click any equipped or backpack item to view its full details, stats, upgrades, and sockets. Double-click to equip or unequip.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {tip.tooltip && (
        <TooltipShell x={tip.tooltip.x} y={tip.tooltip.y}>
          <ItemTooltipContent
            item={tip.tooltip.data.item}
            compareWith={tip.tooltip.data.compare}
            classId={snap.classId}
          />
        </TooltipShell>
      )}
    </div>
  );
}
