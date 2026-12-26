import { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw, Search, Sparkles, Target, X } from 'lucide-react';
import {
  ALL_WEAPON_TREE_IDS,
  STAT_ALLOC_KEYS,
  STAT_ALLOC_META,
  WEAPON_TREES,
  getAbilityDef,
  weaponMasteryXpToNext,
} from '../game/constants';
import { subscribeGamepad } from '../game/gamepad';
import {
  canRefundSkillNode,
  computeShortestSkillPath,
  isSkillNodeAdjacentAllocated,
  isSkillNodeAllocated,
} from '../game/poeTrees';
import type { AbilityDef, HudSnapshot, SkillNode, StatAllocKey, WeaponTreeId } from '../game/types';
import { PixelSprite } from './PixelSprite';
import { AbilityTooltipContent, SkillTooltipContent, TooltipShell, useHoverTooltip } from './Tooltip';

interface SkillTreeModalProps {
  snap: HudSnapshot;
  initialTab?: 'web' | 'stats';
  onClose: () => void;
  onAllocate: (nodeId: string, treeId: WeaponTreeId) => void;
  onAllocatePath: (nodeIds: string[], treeId: WeaponTreeId) => void;
  onRefund: (nodeId: string, treeId: WeaponTreeId) => void;
  onRespec: (treeId: WeaponTreeId) => void;
  onEquipAbility: (abilityId: string, slotIndex: number, treeId: WeaponTreeId) => void;
  onSwapSlots: (fromSlot: number, toSlot: number, treeId: WeaponTreeId) => void;
  onAllocateStat: (key: StatAllocKey) => void;
  onRespecStats: () => void;
}

const CANVAS_HALF_W = 860;
const CANVAS_HALF_H = 820;
const CANVAS_W = CANVAS_HALF_W * 2;
const CANVAS_H = CANVAS_HALF_H * 2;

const MIN_ZOOM = 0.42;
const MAX_ZOOM = 1.48;

const STARS = Array.from({ length: 110 }, (_, i) => {
  const a = (i * 137.508 * Math.PI) / 180;
  const r = 110 + ((i * 73) % 690);
  return {
    x: Math.cos(a) * r,
    y: Math.sin(a) * r,
    r: i % 9 === 0 ? 1.8 : i % 3 === 0 ? 1.2 : 0.8,
    op: 0.14 + ((i * 19) % 45) / 100,
    col: i % 7 === 0 ? '#ffe7a6' : i % 5 === 0 ? '#a9d4ff' : '#d5d0e8',
  };
});

export function SkillTreeModal({
  snap,
  initialTab = 'web',
  onClose,
  onAllocate,
  onAllocatePath,
  onRefund,
  onRespec,
  onEquipAbility,
  onSwapSlots,
  onAllocateStat,
  onRespecStats,
}: SkillTreeModalProps) {
  const [selectedTreeId, setSelectedTreeId] = useState<WeaponTreeId>(snap.activeWeaponTreeId);
  const [tab, setTab] = useState<'web' | 'stats'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const wtDef = WEAPON_TREES[selectedTreeId];
  const mastery = snap.weaponMastery[selectedTreeId];
  const tree = wtDef.tree;
  const nodes = tree.nodes;
  const treeRanks = mastery.ranks;
  const treePoints = mastery.points;
  const treeUnlocked = mastery.unlockedAbilities;
  const treeEquipped = mastery.equippedAbilities;
  const treeXpNext = weaponMasteryXpToNext(mastery.level);
  const treeXpPct = Math.max(0, Math.min(100, (mastery.xp / Math.max(1, treeXpNext)) * 100));
  const isEquippedTree = selectedTreeId === snap.activeWeaponTreeId;

  const nodeTip = useHoverTooltip<{
    node: SkillNode;
    rank: number;
    locked: boolean;
    pathLen: number;
    canAffordPath: boolean;
    canRefund: boolean;
  }>();
  const abTip = useHoverTooltip<{ ability: AbilityDef; keyLabel: string; cd: number }>();

  const [zoom, setZoom] = useState(0.62);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);
  const initialToastIdRef = useRef<number | null>(snap.toast?.id ?? null);
  const [modalToast, setModalToast] = useState<HudSnapshot['toast']>(null);

  useEffect(() => {
    if (!snap.toast || snap.toast.id === initialToastIdRef.current) return;
    setModalToast(snap.toast);
    const id = snap.toast.id;
    const t = window.setTimeout(() => {
      setModalToast((cur) => (cur?.id === id ? null : cur));
    }, 2800);
    return () => window.clearTimeout(t);
  }, [snap.toast]);

  const [search, setSearch] = useState('');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const [draggingAb, setDraggingAb] = useState<string | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<number | null>(null);
  const [overSlot, setOverSlot] = useState<number | null>(null);
  const [selectedAb, setSelectedAb] = useState<string | null>(null);

  const keyLabels = [
    snap.settings.bindings.ability1,
    snap.settings.bindings.ability2,
    snap.settings.bindings.ability3,
    snap.settings.bindings.ability4,
  ];

  const byId = useMemo(() => {
    const m = new Map<string, SkillNode>();
    nodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [nodes]);

  const anySpent = Object.values(treeRanks).some((r) => r > 0);
  const totalPointsSpent = Object.values(treeRanks).reduce((a, b) => a + b, 0);
  const totalPassives = nodes.filter((n) => n.kind !== 'origin').length;
  const anyStatsSpent = STAT_ALLOC_KEYS.some((k) => (snap.allocatedStats[k] ?? 0) > 0);

  const getAbById = (id: string | null) => getAbilityDef(id) ?? null;

  const searchClean = search.trim().toLowerCase();
  const matchedIds = useMemo(() => {
    if (!searchClean) return null;
    const set = new Set<string>();
    for (const n of nodes) {
      if (n.kind === 'origin') continue;
      if (
        n.name.toLowerCase().includes(searchClean) ||
        n.branch.toLowerCase().includes(searchClean) ||
        n.description.toLowerCase().includes(searchClean) ||
        (n.tags && n.tags.some((t) => t.includes(searchClean)))
      ) {
        set.add(n.id);
      }
    }
    return set;
  }, [nodes, searchClean]);

  const hoveredPath = useMemo(() => {
    if (!hoveredNodeId) return [];
    const target = byId.get(hoveredNodeId);
    if (!target || target.kind === 'origin') return [];
    if ((treeRanks[target.id] ?? 0) > 0) return [];
    return computeShortestSkillPath(nodes, treeRanks, hoveredNodeId);
  }, [hoveredNodeId, byId, nodes, treeRanks]);

  const hoveredPathSet = useMemo(() => new Set(hoveredPath), [hoveredPath]);
  const hoveredPathEdges = useMemo(() => {
    const s = new Set<string>();
    if (hoveredPath.length === 0) return s;
    const addEdge = (u: string, v: string) => {
      s.add(u < v ? `${u}|${v}` : `${v}|${u}`);
    };
    const first = byId.get(hoveredPath[0]);
    if (first?.links) {
      const allocNb = first.links.find((lid) => {
        const nb = byId.get(lid);
        return nb && isSkillNodeAllocated(nb, treeRanks);
      });
      if (allocNb) addEdge(allocNb, first.id);
    }
    for (let i = 0; i < hoveredPath.length - 1; i++) {
      addEdge(hoveredPath[i], hoveredPath[i + 1]);
    }
    return s;
  }, [hoveredPath, byId, treeRanks]);

  const canAffordHoveredPath = hoveredPath.length > 0 && treePoints >= hoveredPath.length;

  const quickSlotAbility = (abilityId: string) => {
    const existing = treeEquipped.indexOf(abilityId);
    if (existing !== -1) return;
    const empty = treeEquipped.indexOf(null);
    onEquipAbility(abilityId, empty !== -1 ? empty : 3, selectedTreeId);
  };

  const handleDropOnSlot = (slotIdx: number, e: React.DragEvent) => {
    e.preventDefault();
    setOverSlot(null);
    const slotData = e.dataTransfer.getData('text/slot-idx');
    const abData = e.dataTransfer.getData('text/ability-id');
    if (slotData !== '') {
      const from = Number(slotData);
      if (!Number.isNaN(from) && from !== slotIdx) onSwapSlots(from, slotIdx, selectedTreeId);
    } else if (abData) {
      onEquipAbility(abData, slotIdx, selectedTreeId);
    } else if (draggingSlot !== null && draggingSlot !== slotIdx) {
      onSwapSlots(draggingSlot, slotIdx, selectedTreeId);
    } else if (draggingAb) {
      onEquipAbility(draggingAb, slotIdx, selectedTreeId);
    }
    setDraggingAb(null);
    setDraggingSlot(null);
    setSelectedAb(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((z + delta).toFixed(2)))));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button[data-node="1"]')) return;
    setIsPanning(true);
    panStartRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.mx;
    const dy = e.clientY - panStartRef.current.my;
    setPan({
      x: Math.max(-720, Math.min(720, panStartRef.current.px + dx)),
      y: Math.max(-680, Math.min(680, panStartRef.current.py + dy)),
    });
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    panStartRef.current = null;
  };

  useEffect(() => {
    const endPan = () => {
      setIsPanning(false);
      panStartRef.current = null;
    };
    window.addEventListener('blur', endPan);
    window.addEventListener('pointerup', endPan);
    window.addEventListener('pointercancel', endPan);
    return () => {
      window.removeEventListener('blur', endPan);
      window.removeEventListener('pointerup', endPan);
      window.removeEventListener('pointercancel', endPan);
    };
  }, []);

  const resetView = () => {
    setPan({ x: 0, y: 0 });
    setZoom(0.62);
  };

  useEffect(() => {
    return subscribeGamepad((gp, dt) => {
      if (gp.rMag > 0.1) {
        setPan((p) => ({
          x: Math.max(-720, Math.min(720, p.x - gp.rx * 520 * dt)),
          y: Math.max(-680, Math.min(680, p.y - gp.ry * 520 * dt)),
        }));
      }
      if (gp.ltHeld && gp.r3Held !== gp.l3Held) {
        const delta = (gp.r3Held ? 0.95 : -0.95) * Math.max(0.4, gp.lt) * dt;
        setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z + delta)));
      }
    });
  }, []);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/88 p-2 sm:p-3"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="snes-window-gold w-full max-w-[1280px] h-[94vh] flex flex-col overflow-hidden bg-[#08070e]">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#5e4d2d] bg-[#120f1e]/98 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#ffe29e] tracking-wide flex items-center gap-2 flex-wrap">
              <PixelSprite spriteKey={wtDef.iconKey} size={22} alt={wtDef.shortName} />
              <span>{tab === 'web' ? `${wtDef.name} Mastery` : `Level ${snap.level} Core Attributes`}</span>
              {tab === 'web' && (
                <>
                  <span className="text-[10px] font-mono-tab font-normal px-2 py-0.5 border border-[#5e4d2d] bg-[#1c172c] text-[#d9c18a]">
                    Lv {mastery.level} · {totalPointsSpent}/{totalPassives}
                  </span>
                  {isEquippedTree ? (
                    <span className="text-[9px] font-mono-tab uppercase px-1.5 py-0.5 border border-[#4a8c5d] bg-[#13291b] text-[#79e398]">
                      Equipped
                    </span>
                  ) : (
                    <span className="text-[9px] font-mono-tab uppercase px-1.5 py-0.5 border border-[#594b3b] bg-[#1d1812] text-[#bfa782]">
                      Preview
                    </span>
                  )}
                </>
              )}
            </h2>
            {tab === 'web' ? (
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                <p className="text-[10px] text-[#aba4c2] font-mono-tab">
                  Mastery Points: <span className="text-[#ffd262] font-bold">{treePoints} MP</span> · Stat Points:{' '}
                  <span className="text-[#72d4ff] font-bold">{snap.statPoints}</span>
                </p>
                <div className="flex items-center gap-1.5">
                  <div className="w-28 h-1.5 bg-[#1c192b] border border-[#3a3352] overflow-hidden">
                    <div className="h-full transition-all" style={{ width: `${treeXpPct}%`, backgroundColor: wtDef.color }} />
                  </div>
                  <span className="text-[9px] font-mono-tab text-[#9e95b5]">
                    {mastery.xp}/{treeXpNext} XP
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-[10px] text-[#aba4c2] font-mono-tab mt-0.5">
                Unspent Level-Up Stat Points: <span className="text-[#72d4ff] font-bold">{snap.statPoints}</span> · Weapon Mastery Points are earned by fighting with each weapon.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Web / Attributes Mode Toggle */}
            <div className="flex border border-[#4a3e28] bg-[#0c0a14]">
              <button
                type="button"
                onClick={() => {
                  nodeTip.clear();
                  abTip.clear();
                  setTab('web');
                }}
                className={`px-2.5 py-1 text-[11px] font-display uppercase tracking-wide cursor-pointer ${
                  tab === 'web' ? 'bg-[#302412] text-[#ffe29e]' : 'text-[#9d95b0] hover:text-white'
                }`}
              >
                Weapon Web
              </button>
              <button
                type="button"
                onClick={() => {
                  nodeTip.clear();
                  abTip.clear();
                  setTab('stats');
                }}
                className={`px-2.5 py-1 text-[11px] font-display uppercase tracking-wide cursor-pointer flex items-center gap-1.5 ${
                  tab === 'stats' ? 'bg-[#13263d] text-[#8be0ff]' : 'text-[#9d95b0] hover:text-white'
                }`}
              >
                Attributes
                {snap.statPoints > 0 && (
                  <span className="px-1 bg-[#2b6ea3] text-white font-mono-tab text-[9px] font-bold">
                    +{snap.statPoints}
                  </span>
                )}
              </button>
            </div>

            {tab === 'web' && (
              <>
                <div className="flex items-center gap-1.5 bg-[#090812] border border-[#4a3f63] focus-within:border-[#f2c15a] px-2.5 py-1">
                  <Search className="w-3.5 h-3.5 text-[#9c92b5]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    placeholder="Search nodes..."
                    className="bg-transparent outline-none text-[11px] font-mono-tab text-[#f5f1e8] placeholder-[#6b6482] w-28 sm:w-36"
                  />
                  {search && (
                    <button
                      onClick={() => setSearch('')}
                      className="text-[#8e85a8] hover:text-white cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                  {matchedIds && (
                    <span className="text-[10px] font-mono-tab text-[#63e6c8]">{matchedIds.size}</span>
                  )}
                </div>
                {anySpent && (
                  <button
                    onClick={() => onRespec(selectedTreeId)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] snes-btn-slate cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Web
                  </button>
                )}
              </>
            )}
            {tab === 'stats' && anyStatsSpent && (
              <button
                onClick={onRespecStats}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] snes-btn-slate cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Stats
              </button>
            )}
            <button
              data-gp-ignore="1"
              onClick={onClose}
              className="p-1.5 text-[#c9c0d8] hover:text-white cursor-pointer"
              aria-label="Close skill tree"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weapon Family Selector Strip */}
        {tab === 'web' && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-[#2e2940] bg-[#0b0913] overflow-x-auto shrink-0">
            {ALL_WEAPON_TREE_IDS.map((tid) => {
              const w = WEAPON_TREES[tid];
              const m = snap.weaponMastery[tid];
              const isSel = tid === selectedTreeId;
              const isEq = tid === snap.activeWeaponTreeId;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => {
                    nodeTip.clear();
                    abTip.clear();
                    setSelectedTreeId(tid);
                    setHoveredNodeId(null);
                    setSelectedAb(null);
                    setPan({ x: 0, y: 0 });
                  }}
                  className={`flex items-center gap-1.5 px-2 py-1 border text-[10px] font-mono-tab shrink-0 cursor-pointer transition-colors ${
                    isSel
                      ? 'bg-[#261d12] border-[#f2c15a] text-[#ffe29e]'
                      : isEq
                      ? 'bg-[#122119] border-[#427a55] text-[#bfe8cb] hover:border-[#f2c15a]'
                      : 'bg-[#13111f] border-[#2e2a42] text-[#a69eb8] hover:border-[#6e638c]'
                  }`}
                >
                  <PixelSprite spriteKey={w.iconKey} size={14} alt={w.shortName} />
                  <span>{w.shortName}</span>
                  <span className="text-[9px] text-[#8d85a0]">Lv{m.level}</span>
                  {m.points > 0 && (
                    <span className="px-1 bg-[#d99a3e] text-[#110d08] font-bold text-[8.5px]">
                      +{m.points}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Attributes Tab Content (Spend Level-Up Stat Points) */}
        {tab === 'stats' && (
          <div className="flex-1 overflow-y-auto p-5 bg-[#090812]">
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#3d4d6b] bg-[#101829] px-4 py-3">
                <div>
                  <div className="font-display text-sm font-bold text-[#a8e2ff]">
                    Level {snap.level} Stat Allocation
                  </div>
                  <div className="text-[11px] text-[#9eb0cc]">
                    Your class grants starting stats & gear. Every level up awards +3 Stat Points to build your hero your way.
                  </div>
                </div>
                <div className="text-right font-mono-tab">
                  <div className="text-2xl font-bold text-[#72d4ff]">{snap.statPoints}</div>
                  <div className="text-[9px] uppercase text-[#88a8c9]">Available</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STAT_ALLOC_KEYS.map((k) => {
                  const meta = STAT_ALLOC_META[k];
                  const invested = snap.allocatedStats[k] ?? 0;
                  const canAdd = snap.statPoints > 0;
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={!canAdd}
                      onClick={() => onAllocateStat(k)}
                      className={`w-full text-left flex items-center justify-between gap-3 p-3.5 border transition-colors ${
                        canAdd
                          ? 'border-[#4a7eb0] bg-[#131a2c] hover:bg-[#1a2742] hover:border-[#72d4ff] active:bg-[#22355a] cursor-pointer'
                          : 'border-[#332e4a] bg-[#12101f] opacity-80 cursor-not-allowed'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm font-bold" style={{ color: meta.color }}>
                            {meta.label}
                          </span>
                          <span className="text-[10px] font-mono-tab px-1.5 py-0.5 border border-[#3c3654] bg-[#1a172b] text-[#e7e2f2]">
                            +{invested}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#aba4c2] font-mono-tab mt-0.5">
                          {meta.desc} per point
                        </div>
                      </div>
                      <span
                        className={`w-10 h-10 flex items-center justify-center border font-bold text-lg shrink-0 ${
                          canAdd
                            ? 'bg-[#1a2f4d] border-[#5ca8e6] text-white'
                            : 'bg-[#151321] border-[#2c283d] text-[#5c5670]'
                        }`}
                      >
                        <Plus className="w-4 h-4" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Interactive Pan/Zoom Constellation Web Viewport */}
        {tab === 'web' && (
        <div
          className={`relative flex-1 overflow-hidden select-none bg-[#07060c] ${
            isPanning ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {/* Subtle atmospheric vignette */}
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, transparent 48%, rgba(3,2,8,0.72) 100%)',
            }}
          />

          {/* Zoom & Center HUD Controls */}
          <div className="absolute top-3 right-3 z-20 flex flex-col gap-1 bg-[#100e1b]/92 border border-[#4a3e28] p-1 shadow-lg">
            <button
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + 0.14).toFixed(2))))}
              className="w-7 h-7 flex items-center justify-center text-[#ffe29e] hover:bg-[#231d36] cursor-pointer"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <div className="text-[9px] font-mono-tab text-center text-[#b7aec9] py-0.5 border-y border-[#2d2740]">
              {Math.round(zoom * 100)}%
            </div>
            <button
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - 0.14).toFixed(2))))}
              className="w-7 h-7 flex items-center justify-center text-[#ffe29e] hover:bg-[#231d36] cursor-pointer"
              title="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={resetView}
              className="w-7 h-7 flex items-center justify-center text-[#c9b482] hover:bg-[#231d36] cursor-pointer border-t border-[#2d2740]"
              title="Center view"
            >
              <Target className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* PoE Legend Badge */}
          <div className="absolute top-3 left-3 z-20 hidden sm:flex items-center gap-3 px-2.5 py-1.5 bg-[#0e0c18]/90 border border-[#3a314c] text-[9px] font-mono-tab text-[#c7c0d8]">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full border border-[#a9a1bd] bg-[#1a1728]" />
              Minor
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded-full border-2 border-[#e0b25c] bg-[#241c14]" />
              Notable
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rotate-45 border-2 border-[#63c8ff] bg-[#132236]" />
              Skill Jewel
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rotate-45 border-2 border-[#ffd466] bg-[#302312]" />
              Keystone
            </span>
          </div>

          {/* Transformed World Layer centered at viewport midpoint */}
          <div
            className="absolute left-1/2 top-1/2"
            style={{
              width: CANVAS_W,
              height: CANVAS_H,
              marginLeft: -CANVAS_HALF_W,
              marginTop: -CANVAS_HALF_H,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
              transition: isPanning ? 'none' : 'transform 110ms ease-out',
            }}
          >
            {/* SVG Astrolabe Rings, Brass Wheel Filigree, Starfield, & Molten Pathways */}
            <svg
              viewBox={`${-CANVAS_HALF_W} ${-CANVAS_HALF_H} ${CANVAS_W} ${CANVAS_H}`}
              width={CANVAS_W}
              height={CANVAS_H}
              className="absolute inset-0 pointer-events-none select-none"
            >
              <defs>
                <radialGradient id="poeCoreGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(242,190,89,0.22)" />
                  <stop offset="32%" stopColor="rgba(105,82,165,0.1)" />
                  <stop offset="72%" stopColor="rgba(22,19,38,0.04)" />
                  <stop offset="100%" stopColor="rgba(0,0,0,0)" />
                </radialGradient>
                <filter id="poeEdgeGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Cosmic radial aura */}
              <circle cx="0" cy="0" r="760" fill="url(#poeCoreGlow)" />

              {/* Distant twinkling starfield */}
              {STARS.map((st, i) => (
                <circle key={i} cx={st.x} cy={st.y} r={st.r} fill={st.col} opacity={st.op} />
              ))}

              {/* Concentric Astrolabe Engraving Rings */}
              {[112, 206, 342, 468, 596, 666, 738].map((r, i) => (
                <circle
                  key={r}
                  cx="0"
                  cy="0"
                  r={r}
                  fill="none"
                  stroke={i === 5 || i === 6 ? '#3a3022' : '#242033'}
                  strokeWidth={i === 5 ? 2 : 1.2}
                  strokeDasharray={i === 2 || i === 4 ? '8 10' : undefined}
                  opacity={0.7}
                />
              ))}

              {/* Subtle 12-spoke compass rays */}
              {Array.from({ length: 12 }, (_, i) => {
                const a = (i * 30 * Math.PI) / 180;
                const major = i % 2 === 1;
                return (
                  <line
                    key={i}
                    x1={Math.cos(a) * 62}
                    y1={Math.sin(a) * 62}
                    x2={Math.cos(a) * (major ? 742 : 695)}
                    y2={Math.sin(a) * (major ? 742 : 695)}
                    stroke={major ? '#2c2538' : '#1b1826'}
                    strokeWidth={major ? 1.5 : 1}
                    opacity={major ? 0.8 : 0.55}
                  />
                );
              })}

              {/* Engraved Brass Cluster Wheel Frames (iconic PoE circular groupings!) */}
              {tree.clusters.map((cl) => (
                <g key={cl.id}>
                  <circle
                    cx={cl.cx}
                    cy={cl.cy}
                    r={cl.r}
                    fill={`${cl.color}0a`}
                    stroke={cl.color}
                    strokeWidth={cl.kind === 'wheel' ? 2 : 1.4}
                    opacity={cl.kind === 'wheel' ? 0.34 : 0.25}
                  />
                  <circle
                    cx={cl.cx}
                    cy={cl.cy}
                    r={cl.r + 7}
                    fill="none"
                    stroke="#6e5a38"
                    strokeWidth="1"
                    strokeDasharray={cl.kind === 'bridge' ? '4 6' : '12 8'}
                    opacity={0.4}
                  />
                  {cl.label && (
                    <text
                      x={cl.cx}
                      y={cl.cy - cl.r - 12}
                      textAnchor="middle"
                      fill={cl.color}
                      fontSize="13"
                      fontWeight="700"
                      letterSpacing="2"
                      opacity="0.72"
                    >
                      {cl.label.toUpperCase()}
                    </text>
                  )}
                </g>
              ))}

              {/* Connecting Pathways: Unallocated Iron, Allocated Molten Gold, & Hovered Shortest Path */}
              {tree.edges.map(({ a, b, isRing }) => {
                const na = byId.get(a);
                const nb = byId.get(b);
                if (!na || !nb) return null;
                const ax = na.x ?? 0;
                const ay = na.y ?? 0;
                const bx = nb.x ?? 0;
                const by = nb.y ?? 0;
                const edgeKey = a < b ? `${a}|${b}` : `${b}|${a}`;
                const aLit = isSkillNodeAllocated(na, treeRanks);
                const bLit = isSkillNodeAllocated(nb, treeRanks);
                const bothLit = aLit && bLit;
                const oneLit = aLit || bLit;
                const isPreview = hoveredPathEdges.has(edgeKey);

                const baseStroke = bothLit
                  ? '#f5c156'
                  : isPreview
                  ? canAffordHoveredPath
                    ? '#5ce6c8'
                    : '#eb9e4c'
                  : oneLit
                  ? '#7d6946'
                  : isRing
                  ? '#2d283d'
                  : '#342f47';

                // Curved arc for the massive outer Keystone highway ring
                const isOuterArc = isRing && Math.hypot(ax, ay) > 600 && Math.hypot(bx, by) > 600;
                const pathD = isOuterArc
                  ? `M ${ax} ${ay} A 666 666 0 0 1 ${bx} ${by}`
                  : `M ${ax} ${ay} L ${bx} ${by}`;

                return (
                  <g key={edgeKey}>
                    {/* Dark etched trench beneath every line */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#0c0a14"
                      strokeWidth={bothLit || isPreview ? 11 : 7}
                      strokeLinecap="round"
                    />
                    {/* Main lit/unlit pathway */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke={baseStroke}
                      strokeWidth={bothLit ? 5 : isPreview ? 4.5 : oneLit ? 3 : 2.2}
                      strokeDasharray={isPreview && !bothLit ? '9 6' : isOuterArc && !bothLit ? '10 10' : undefined}
                      strokeLinecap="round"
                      filter={bothLit || isPreview ? 'url(#poeEdgeGlow)' : undefined}
                      opacity={bothLit ? 1 : isPreview ? 0.96 : oneLit ? 0.72 : isOuterArc ? 0.48 : 0.65}
                    />
                    {/* Bright molten core thread on allocated paths */}
                    {bothLit && (
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#fff0be"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        opacity="0.9"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Interactive Skill Nodes */}
            {nodes.map((node) => {
              const kind = node.kind ?? 'small';
              const rank = treeRanks[node.id] ?? 0;
              const allocated = isSkillNodeAllocated(node, treeRanks);
              const maxed = kind === 'origin' || rank >= node.maxRank;
              const adjAllocated = isSkillNodeAdjacentAllocated(node, byId, treeRanks);
              const canAllocSingle = kind !== 'origin' && treePoints > 0 && adjAllocated && !maxed;
              const isRefundable = kind !== 'origin' && rank > 0 && (rank > 1 || canRefundSkillNode(nodes, treeRanks, node.id));
              const ab = node.unlockAbilityId ? getAbById(node.unlockAbilityId) : null;
              const abUnlocked = !!(ab && treeUnlocked.includes(ab.id));
              const isSlotted = !!(ab && treeEquipped.includes(ab.id));
              const isSelectedAb = !!(ab && selectedAb === ab.id);
              const inPreviewPath = hoveredPathSet.has(node.id);
              const isSearchHit = matchedIds ? matchedIds.has(node.id) : false;
              const isSearchDim = matchedIds !== null && !isSearchHit && kind !== 'origin';

              const sizePx =
                kind === 'origin'
                  ? 74
                  : kind === 'keystone'
                  ? 64
                  : kind === 'ability'
                  ? 52
                  : kind === 'notable'
                  ? 48
                  : 34;

              const isDiamond = kind === 'keystone' || kind === 'ability';
              const px = CANVAS_HALF_W + (node.x ?? 0);
              const py = CANVAS_HALF_H + (node.y ?? 0);

              const borderCol = isSelectedAb
                ? '#ffe680'
                : isSearchHit
                ? '#63f5d4'
                : allocated
                ? kind === 'ability'
                  ? '#68d0ff'
                  : '#f5c458'
                : inPreviewPath
                ? canAffordHoveredPath
                  ? '#5ce6c8'
                  : '#f2a854'
                : canAllocSingle
                ? '#d9c082'
                : kind === 'keystone'
                ? '#786240'
                : kind === 'ability'
                ? '#3e6280'
                : kind === 'notable'
                ? '#6b5a3c'
                : '#443f5c';

              const bgCol =
                kind === 'origin'
                  ? '#241a10'
                  : allocated
                  ? kind === 'keystone'
                    ? '#382610'
                    : kind === 'ability'
                    ? '#142c47'
                    : '#2e2412'
                  : canAllocSingle
                  ? '#1f1c2e'
                  : '#110f1c';

              const shadowStyle = isSearchHit
                ? '0 0 22px rgba(99,245,212,0.92)'
                : isSelectedAb
                ? '0 0 20px rgba(255,220,100,0.9)'
                : allocated
                ? kind === 'keystone'
                  ? '0 0 24px rgba(245,196,88,0.85)'
                  : kind === 'ability'
                  ? '0 0 18px rgba(104,208,255,0.8)'
                  : '0 0 14px rgba(245,196,88,0.62)'
                : inPreviewPath
                ? canAffordHoveredPath
                  ? '0 0 16px rgba(92,230,200,0.85)'
                  : '0 0 14px rgba(242,168,84,0.75)'
                : undefined;

              const pathLen =
                !allocated && kind !== 'origin'
                  ? hoveredNodeId === node.id
                    ? hoveredPath.length
                    : 0
                  : 0;

              return (
                <div
                  key={node.id}
                  style={{
                    left: px,
                    top: py,
                    width: sizePx,
                    height: sizePx,
                    opacity: isSearchDim ? 0.22 : 1,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 transition-opacity"
                >
                  <button
                    type="button"
                    data-node="1"
                    draggable={abUnlocked}
                    onDragStart={(e) => {
                      if (!ab || !abUnlocked) return;
                      setDraggingAb(ab.id);
                      setDraggingSlot(null);
                      e.dataTransfer.setData('text/ability-id', ab.id);
                      e.dataTransfer.effectAllowed = 'copyMove';
                    }}
                    onDragEnd={() => {
                      setDraggingAb(null);
                      setOverSlot(null);
                    }}
                    onMouseEnter={(e) => {
                      setHoveredNodeId(node.id);
                      const p =
                        !allocated && kind !== 'origin'
                          ? computeShortestSkillPath(nodes, treeRanks, node.id)
                          : [];
                      nodeTip.handlers({
                        node,
                        rank,
                        locked: !adjAllocated,
                        pathLen: p.length,
                        canAffordPath: p.length > 0 && treePoints >= p.length,
                        canRefund: isRefundable,
                      }).onMouseEnter(e);
                    }}
                    onMouseMove={(e) => {
                      const p = hoveredNodeId === node.id ? hoveredPath : [];
                      nodeTip.handlers({
                        node,
                        rank,
                        locked: !adjAllocated,
                        pathLen: p.length,
                        canAffordPath: p.length > 0 && treePoints >= p.length,
                        canRefund: isRefundable,
                      }).onMouseMove(e);
                    }}
                    onMouseLeave={() => {
                      setHoveredNodeId((prev) => (prev === node.id ? null : prev));
                      nodeTip.clear();
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (kind === 'origin') return;
                      if (ab && abUnlocked && maxed) {
                        setSelectedAb((prev) => (prev === ab.id ? null : ab.id));
                        return;
                      }
                      if (canAllocSingle) {
                        onAllocate(node.id, selectedTreeId);
                        return;
                      }
                      if (!allocated) {
                        if (!adjAllocated) {
                          const path = computeShortestSkillPath(nodes, treeRanks, node.id);
                          if (path.length > 0 && treePoints > 0) {
                            onAllocatePath(path, selectedTreeId);
                            return;
                          }
                          if (treePoints <= 0) {
                            onAllocate(node.id, selectedTreeId);
                            return;
                          }
                          onAllocatePath(path.length > 0 ? path : [node.id], selectedTreeId);
                          return;
                        }
                        onAllocate(node.id, selectedTreeId);
                        return;
                      }
                      if (maxed) {
                        onAllocate(node.id, selectedTreeId);
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (ab && abUnlocked) {
                        quickSlotAbility(ab.id);
                      } else if (kind !== 'origin' && rank > 0) {
                        onRefund(node.id, selectedTreeId);
                      }
                    }}
                    className="group relative w-full h-full flex items-center justify-center cursor-pointer select-none outline-none bg-transparent border-0 p-0"
                  >
                    {/* Static hitbox wraps an inner visual frame so scaling NEVER shifts the cursor target */}
                    <span
                      className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-100 ease-out group-hover:scale-110 ${
                        isDiamond ? 'rotate-45' : 'rounded-full'
                      } ${isSearchHit ? 'animate-pulse' : ''}`}
                      style={{
                        backgroundColor: bgCol,
                        border: `${kind === 'keystone' || kind === 'origin' ? 3 : kind === 'notable' || kind === 'ability' ? 2.5 : 2}px solid ${borderCol}`,
                        boxShadow: shadowStyle,
                      }}
                    >
                      <span className={isDiamond ? '-rotate-45 flex items-center justify-center' : 'flex items-center justify-center'}>
                        <PixelSprite
                          spriteKey={node.iconKey}
                          size={
                            kind === 'origin'
                              ? 38
                              : kind === 'keystone'
                              ? 32
                              : kind === 'ability'
                              ? 26
                              : kind === 'notable'
                              ? 25
                              : 18
                          }
                          alt={node.name}
                        />
                      </span>

                      {ab && (
                        <Sparkles
                          className={`w-3.5 h-3.5 absolute -top-1.5 -left-1.5 ${
                            isDiamond ? '-rotate-45' : ''
                          } ${abUnlocked ? 'text-[#ffd262]' : 'text-[#89b5db]'}`}
                        />
                      )}
                      {abUnlocked && (
                        <span
                          className="absolute -top-1 -right-1 w-3 h-3 rounded-full border border-[#0b0a14]"
                          style={{ backgroundColor: isSlotted ? '#5ec97e' : '#63c4ff' }}
                        />
                      )}
                    </span>
                  </button>

                  {/* Absolutely floated label so appearing/disappearing never shifts the node center */}
                  {(kind !== 'small' || hoveredNodeId === node.id || isSearchHit || pathLen > 0) && (
                    <div
                      className={`absolute top-full left-1/2 -translate-x-1/2 ${isDiamond ? 'mt-4' : 'mt-1.5'} px-1.5 py-[1px] border text-center pointer-events-none whitespace-nowrap z-20 ${
                        kind === 'keystone'
                          ? 'bg-[#1a130b]/95 border-[#c9983c] text-[10px] font-display font-bold text-[#ffe294]'
                          : kind === 'ability'
                          ? 'bg-[#0c1624]/95 border-[#4c96cc] text-[9.5px] font-semibold text-[#a8e4ff]'
                          : kind === 'origin'
                          ? 'bg-[#1c150c]/95 border-[#c9983c] text-[10px] font-display font-bold text-[#ffe29e]'
                          : 'bg-[#0c0a14]/90 border-[#38304d] text-[9px] font-medium text-[#eae4f2]'
                      }`}
                    >
                      {node.name}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* Bottom Dock: Unlocked Active Skills + 4 Drag-and-Drop Energy Ability Slots */}
        {tab === 'web' && (
        <div className="border-t-2 border-[#735c33] bg-[#100e1d] px-4 py-2.5 space-y-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-display uppercase tracking-wider text-[#ffd262] mr-1">
              {wtDef.shortName} Skills:
            </span>
            {treeUnlocked.map((abId) => {
              const ab = getAbById(abId);
              if (!ab) return null;
              const isSelected = selectedAb === ab.id;
              const effCost = Math.max(4, Math.round(ab.manaCost * snap.weaponCostMult));
              const effCd = ab.cooldown * (1 - snap.stats.cdr) * snap.weaponCdMult;
              return (
                <button
                  key={ab.id}
                  draggable
                  onDragStart={(e) => {
                    setDraggingAb(ab.id);
                    setDraggingSlot(null);
                    e.dataTransfer.setData('text/ability-id', ab.id);
                    e.dataTransfer.effectAllowed = 'copyMove';
                  }}
                  onDragEnd={() => {
                    setDraggingAb(null);
                    setOverSlot(null);
                  }}
                  onClick={() => setSelectedAb((prev) => (prev === ab.id ? null : ab.id))}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    quickSlotAbility(ab.id);
                  }}
                  {...abTip.handlers({ ability: ab, keyLabel: 'Drag', cd: effCd })}
                  className={`flex items-center gap-2 px-2.5 py-1 border text-left cursor-grab active:cursor-grabbing transition-colors ${
                    isSelected
                      ? 'bg-[#2a2247] border-[#ffd262]'
                      : 'bg-[#1a1833] border-[#4b4778] hover:border-[#7ec8ff]'
                  }`}
                >
                  <PixelSprite spriteKey={ab.iconKey} size={18} alt={ab.name} />
                  <span className="text-[11px] font-medium text-[#f2eff7]">{ab.name}</span>
                  <span className="text-[9px] font-mono-tab text-[#72d4ff]">{effCost}E</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-[10px] font-display uppercase tracking-wider text-[#d9d0f0] mr-1">
                Active Slots:
              </span>
              {[0, 1, 2, 3].map((slotIdx) => {
                const ab = getAbById(treeEquipped[slotIdx]);
                const effCost = ab ? Math.max(4, Math.round(ab.manaCost * snap.weaponCostMult)) : 0;
                const effCd = ab ? ab.cooldown * (1 - snap.stats.cdr) * snap.weaponCdMult : 0;
                const isOver = overSlot === slotIdx;

                return (
                  <div
                    key={slotIdx}
                    draggable={!!ab}
                    onDragStart={(e) => {
                      if (!ab) return;
                      setDraggingSlot(slotIdx);
                      setDraggingAb(ab.id);
                      e.dataTransfer.setData('text/slot-idx', String(slotIdx));
                      e.dataTransfer.setData('text/ability-id', ab.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (overSlot !== slotIdx) setOverSlot(slotIdx);
                    }}
                    onDragLeave={() => setOverSlot((prev) => (prev === slotIdx ? null : prev))}
                    onDrop={(e) => handleDropOnSlot(slotIdx, e)}
                    onClick={() => {
                      if (selectedAb) {
                        onEquipAbility(selectedAb, slotIdx, selectedTreeId);
                        setSelectedAb(null);
                      }
                    }}
                    {...(ab ? abTip.handlers({ ability: ab, keyLabel: keyLabels[slotIdx], cd: effCd }) : {})}
                    className={`relative w-[132px] h-10 px-2 border-2 flex items-center gap-2 transition-colors ${
                      isOver || selectedAb
                        ? 'bg-[#2a2548] border-[#ffd262]'
                        : ab
                        ? 'bg-[#1a1833] border-[#5b568a] hover:border-[#e8b44c] cursor-grab active:cursor-grabbing'
                        : 'bg-[#0e0d1d] border-dashed border-[#3b385e]'
                    }`}
                  >
                    <span className="font-mono-tab text-[9px] text-[#ffd262] uppercase font-bold absolute top-0.5 left-1">
                      {keyLabels[slotIdx]}
                    </span>
                    {ab ? (
                      <>
                        <div className="mt-1 shrink-0">
                          <PixelSprite spriteKey={ab.iconKey} size={18} alt={ab.name} />
                        </div>
                        <div className="min-w-0 flex-1 mt-1">
                          <div className="text-[10px] font-semibold text-[#f5f1e8] truncate">
                            {ab.name}
                          </div>
                          <div className="text-[9px] font-mono-tab text-[#72d4ff]">
                            {effCost} Energy
                          </div>
                        </div>
                      </>
                    ) : (
                      <span className="text-[10px] text-[#6d688f] mx-auto mt-1">
                        {selectedAb ? 'Click to place' : 'Drop skill'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="text-[10px] text-[#9b95b5] font-mono-tab hidden lg:block">
              Click distant node to path · Right-click leaf to refund · Drag skills → slots
            </div>
          </div>
        </div>
        )}
      </div>

      {nodeTip.tooltip && (
        <TooltipShell x={nodeTip.tooltip.x} y={nodeTip.tooltip.y}>
          <SkillTooltipContent
            node={nodeTip.tooltip.data.node}
            rank={nodeTip.tooltip.data.rank}
            locked={nodeTip.tooltip.data.locked}
            pathLen={nodeTip.tooltip.data.pathLen}
            canAffordPath={nodeTip.tooltip.data.canAffordPath}
            canRefund={nodeTip.tooltip.data.canRefund}
          />
        </TooltipShell>
      )}
      {abTip.tooltip && (
        <TooltipShell x={abTip.tooltip.x} y={abTip.tooltip.y}>
          <AbilityTooltipContent
            ability={abTip.tooltip.data.ability}
            keyLabel={abTip.tooltip.data.keyLabel}
            locked={false}
            effectiveCooldown={abTip.tooltip.data.cd}
            costMult={snap.weaponCostMult}
            dmgMult={snap.weaponAbilityMult}
          />
        </TooltipShell>
      )}
      {modalToast && (
        <div
          key={modalToast.id}
          className="fixed top-5 left-1/2 -translate-x-1/2 z-[110] pointer-events-none px-4 py-2 bg-[#120f1c]/96 border shadow-2xl text-xs font-medium font-mono-tab whitespace-nowrap"
          style={{
            borderColor: modalToast.kind === 'warn' ? '#e06575' : modalToast.color || '#d99a3e',
            color: modalToast.color || '#f5e8c8',
          }}
        >
          {modalToast.text}
        </div>
      )}
    </div>
  );
}
