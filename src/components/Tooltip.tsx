import React, { useEffect, useState } from 'react';
import { RARITY_META } from '../game/constants';
import { CONDITION_META, formatStatEntries, GEAR_CLASS_META, getWeaponAffinity } from '../game/loot';
import type { AbilityDef, ClassId, Item, SkillNode, StatBlock } from '../game/types';
import { PixelSprite } from './PixelSprite';

interface TooltipShellProps {
  x: number;
  y: number;
  children: React.ReactNode;
}

export function TooltipShell({ x, y, children }: TooltipShellProps) {
  const w = 264;
  const clampedX = Math.min(window.innerWidth - w - 16, Math.max(12, x + 16));
  const clampedY = Math.min(window.innerHeight - 280, Math.max(12, y + 16));
  return (
    <div
      className="fixed z-[100] pointer-events-none w-[264px] bg-[#13111a]/98 border border-[#3a334a] shadow-2xl p-3.5 text-[#e7e4ec]"
      style={{ left: clampedX, top: clampedY }}
    >
      {children}
    </div>
  );
}

export function ItemTooltipContent({
  item,
  compareWith,
  classId,
}: {
  item: Item;
  compareWith?: Item;
  classId?: ClassId;
}) {
  const meta = RARITY_META[item.rarity];
  const entries = formatStatEntries(item.stats);
  const compStats: StatBlock = compareWith?.stats ?? {};
  const affinity = classId && item.slot === 'weapon' ? getWeaponAffinity(classId, item) : null;

  return (
    <div className="space-y-2.5">
      <div className="flex items-start gap-2.5">
        <div
          className="w-10 h-10 flex items-center justify-center border shrink-0"
          style={{ borderColor: meta.border, backgroundColor: meta.bg }}
        >
          <PixelSprite spriteKey={item.spriteKey} size={28} alt={item.name} />
        </div>
        <div className="min-w-0">
          <div className="font-display font-semibold text-sm leading-tight truncate" style={{ color: meta.color }}>
            {item.name}
            {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
          </div>
          <div className="text-[11px] text-[#9b95aa] mt-0.5 capitalize">
            <span style={{ color: meta.color }}>{meta.symbol}</span> {meta.label} · {item.slot} · Floor {item.level}
          </div>
          {(item.gearClass || item.condition || item.weaponType || item.armorType) && (
            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[9px] font-mono-tab uppercase">
              {item.gearClass && (
                <span
                  className="px-1.5 py-[1px] border bg-[#0e0c18]"
                  style={{ color: GEAR_CLASS_META[item.gearClass].color, borderColor: `${GEAR_CLASS_META[item.gearClass].color}66` }}
                >
                  {GEAR_CLASS_META[item.gearClass].label}
                </span>
              )}
              {item.condition && (
                <span
                  className="px-1.5 py-[1px] border bg-[#0e0c18]"
                  style={{ color: CONDITION_META[item.condition].color, borderColor: `${CONDITION_META[item.condition].color}66` }}
                >
                  {CONDITION_META[item.condition].label}
                </span>
              )}
              {(item.weaponType || item.armorType) && (
                <span className="text-[#c5c0d6]">{item.weaponType ?? item.armorType}</span>
              )}
            </div>
          )}
        </div>
      </div>

      {item.traits && item.traits.length > 0 && (
        <div className="border-t border-[#262233] pt-1.5 flex flex-wrap gap-1">
          {item.traits.map((tr) => (
            <span
              key={tr}
              className="text-[9px] font-mono-tab px-1.5 py-[1px] bg-[#1a1728] border border-[#3a334f] text-[#e7dcbe]"
            >
              {tr}
            </span>
          ))}
        </div>
      )}

      <div className="border-t border-[#262233] pt-2 space-y-1">
        {entries.map((entry) => {
          const prev = compStats[entry.key] ?? 0;
          const diff = compareWith && compareWith.id !== item.id ? entry.raw - prev : 0;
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
            <div key={entry.key} className="flex items-center justify-between text-xs">
              <span className="text-[#aba4bc]">{entry.label}</span>
              <span className="font-mono-tab flex items-center gap-1.5">
                <span className="text-[#f2eff7]">{entry.text}</span>
                {diffText && (
                  <span className={diff > 0 ? 'text-[#5ec97e]' : 'text-[#e05a5a]'}>({diffText})</span>
                )}
              </span>
            </div>
          );
        })}
      </div>

      {affinity && affinity.status !== 'neutral' && (
        <div
          className="border-t border-[#262233] pt-2 text-[10px] font-mono-tab leading-snug"
          style={{ color: affinity.color }}
        >
          {affinity.status === 'matched' ? '★ ' : '⚠ '}
          {affinity.label}
        </div>
      )}

      {item.sockets && item.sockets.length > 0 && (
        <div className="border-t border-[#262233] pt-2 space-y-1">
          <div className="text-[10px] font-display uppercase tracking-wider text-[#ffd262]">
            Sockets ({item.sockets.length}/4)
          </div>
          {item.sockets.map((sk) => (
            <div key={sk.slotIndex} className="flex items-start gap-1.5 text-[10px]">
              <span
                className="w-2 h-2 rounded-full mt-1 shrink-0"
                style={{ backgroundColor: sk.filled ? sk.color : '#3b3754' }}
              />
              <div className="min-w-0">
                <span className="font-semibold" style={{ color: sk.filled ? sk.color : '#8a8399' }}>
                  {sk.label}
                </span>
                <span className="text-[#aba4bc]"> · {sk.effectDesc}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-[#262233] pt-2 text-[11px] text-[#8a8399] italic leading-snug">
        {item.flavor}
      </div>
      <div className="flex items-center justify-between text-[11px] text-[#d99a3e] font-mono-tab">
        <span>Value</span>
        <span>{item.value} Gold</span>
      </div>
    </div>
  );
}

export function AbilityTooltipContent({
  ability,
  keyLabel,
  locked,
  effectiveCooldown,
  costMult = 1,
  dmgMult = 1,
}: {
  ability: AbilityDef;
  keyLabel: string;
  locked: boolean;
  effectiveCooldown: number;
  costMult?: number;
  dmgMult?: number;
}) {
  const effCost = Math.max(4, Math.round(ability.manaCost * costMult));
  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <PixelSprite spriteKey={ability.iconKey} size={26} alt={ability.name} />
          <div>
            <div className="font-display font-semibold text-sm text-[#f2eff7]">{ability.name}</div>
            <div className="text-[11px] text-[#9b95aa]">{ability.scalingLabel}</div>
          </div>
        </div>
        <span className="font-mono-tab text-[11px] text-[#d99a3e] border border-[#3a334a] px-1.5 py-0.5 uppercase">
          {keyLabel}
        </span>
      </div>

      <p className="text-xs text-[#c7c2d4] leading-relaxed">{ability.description}</p>

      <div className="border-t border-[#262233] pt-2 flex items-center justify-between text-[11px] font-mono-tab text-[#9b95aa]">
        <span>Energy: <strong className="text-[#72d4ff]">{effCost}</strong></span>
        <span>Cooldown: <strong className="text-[#e7e4ec]">{effectiveCooldown.toFixed(1)}s</strong></span>
      </div>
      {dmgMult !== 1 && (
        <div className="text-[10px] font-mono-tab text-[#c494ff]">
          Socket Bonus: {Math.round(dmgMult * 100)}% Ability DMG
        </div>
      )}
      {locked && (
        <div className="text-[11px] text-[#f2a65a] pt-0.5">Unlock in Skill Tree (K)</div>
      )}
    </div>
  );
}

export function SkillTooltipContent({
  node,
  rank,
  locked,
  pathLen = 0,
  canAffordPath = false,
  canRefund = false,
}: {
  node: SkillNode;
  rank: number;
  locked: boolean;
  pathLen?: number;
  canAffordPath?: boolean;
  canRefund?: boolean;
}) {
  const entries = formatStatEntries(node.statsPerRank);
  const kind = node.kind ?? 'small';
  const kindColor =
    kind === 'keystone'
      ? '#ffd36b'
      : kind === 'ability'
      ? '#74d1ff'
      : kind === 'notable'
      ? '#f0b86e'
      : kind === 'origin'
      ? '#d8be82'
      : '#a6a1bc';
  const kindLabel =
    kind === 'keystone'
      ? 'Keystone'
      : kind === 'ability'
      ? 'Active Skill Jewel'
      : kind === 'notable'
      ? 'Notable Passive'
      : kind === 'origin'
      ? 'Class Origin'
      : 'Minor Passive';

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2.5">
        <PixelSprite spriteKey={node.iconKey} size={26} alt={node.name} />
        <div className="min-w-0">
          <div className="font-display font-semibold text-sm leading-tight" style={{ color: kind === 'keystone' ? '#ffe08a' : kind === 'ability' ? '#a6e4ff' : '#f2eff7' }}>
            {node.name}
          </div>
          <div className="text-[10px] font-mono-tab uppercase tracking-wide mt-0.5" style={{ color: kindColor }}>
            {kindLabel} · {node.branch}
            {kind !== 'origin' ? ` · ${rank}/${node.maxRank}` : ''}
          </div>
        </div>
      </div>
      <p className="text-xs text-[#cfc9dc] leading-relaxed">{node.description}</p>
      {entries.length > 0 && (
        <div className="border-t border-[#262233] pt-2 space-y-1">
          {entries.map((e) => (
            <div key={e.key} className="flex justify-between text-xs">
              <span className="text-[#aba4bc]">{e.label}</span>
              <span className="font-mono-tab text-[#5ec97e]">{e.text}</span>
            </div>
          ))}
        </div>
      )}
      {node.specialText && (
        <div className="text-[11px] font-mono-tab text-[#ffd262]">★ {node.specialText}</div>
      )}
      {kind !== 'origin' && rank === 0 && pathLen > 1 && (
        <div className={`text-[10px] font-mono-tab pt-0.5 ${canAffordPath ? 'text-[#7ce3a2]' : 'text-[#e0a25a]'}`}>
          {canAffordPath
            ? `Click to allocate path (${pathLen} pts)`
            : `Path requires ${pathLen} skill points`}
        </div>
      )}
      {kind !== 'origin' && rank === 0 && pathLen === 1 && !locked && (
        <div className="text-[10px] font-mono-tab text-[#7ce3a2] pt-0.5">
          {canAffordPath ? 'Click to allocate (1 pt)' : 'Requires 1 skill point'}
        </div>
      )}
      {kind !== 'origin' && rank > 0 && (
        <div className="text-[10px] font-mono-tab text-[#9eb8d6] pt-0.5">
          {node.unlockAbilityId
            ? 'Drag to hotbar · Right-click quick-slots'
            : canRefund
            ? 'Right-click to refund (1 pt)'
            : 'Connected to outer nodes'}
        </div>
      )}
      {locked && pathLen === 0 && kind !== 'origin' && (
        <div className="text-[11px] text-[#e07a52]">
          Requires an adjacent allocated node.
        </div>
      )}
    </div>
  );
}

// Hook for tracking mouse position on hoverable UI elements
export function useHoverTooltip<T>() {
  const [state, setState] = useState<{ data: T; x: number; y: number } | null>(null);
  useEffect(() => {
    const clear = () => setState(null);
    window.addEventListener('blur', clear);
    return () => window.removeEventListener('blur', clear);
  }, []);

  const handlers = (data: T) => ({
    onMouseEnter: (e: React.MouseEvent) => setState({ data, x: e.clientX, y: e.clientY }),
    onMouseMove: (e: React.MouseEvent) => setState({ data, x: e.clientX, y: e.clientY }),
    onMouseLeave: () => setState(null),
  });

  return { tooltip: state, handlers, clear: () => setState(null) };
}
