import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Check, Plus, Search, Sparkles, X } from 'lucide-react';
import { RARITY_META, RARITY_ORDER } from '../game/constants';
import {
  createEncyclopediaWeapon,
  formatStatEntries,
  getWeaponEncyclopediaEntries,
  type WeaponEncyclopediaEntry,
} from '../game/loot';
import type { Item, Rarity } from '../game/types';
import { PixelSprite } from './PixelSprite';

interface ItemEncyclopediaModalProps {
  floor: number;
  inventoryCount: number;
  inventoryMax: number;
  onClose: () => void;
  onBackToCommand?: () => void;
  onAddItem: (item: Item) => boolean;
}

const STANDARD_RARITIES: Rarity[] = RARITY_ORDER.filter((r) => r !== 'transcendent');

export function ItemEncyclopediaModal({
  floor,
  inventoryCount,
  inventoryMax,
  onClose,
  onBackToCommand,
  onAddItem,
}: ItemEncyclopediaModalProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedRarity, setSelectedRarity] = useState<Rarity>('rare');
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const entries = useMemo(() => getWeaponEncyclopediaEntries(Math.max(1, floor)), [floor]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const classFilters = useMemo(() => {
    const seen = new Map<string, string>();
    for (const e of entries) {
      if (!seen.has(e.treeId)) {
        seen.set(e.treeId, e.treeLabel);
      }
    }
    return Array.from(seen.entries());
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (categoryFilter === 'transcendent' && !entry.isTranscendent) return false;
      if (categoryFilter !== 'all' && categoryFilter !== 'transcendent' && entry.treeId !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.treeLabel.toLowerCase().includes(q) ||
        entry.weaponType.toLowerCase().includes(q) ||
        entry.traits.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [entries, categoryFilter, query]);

  const transcendentCount = useMemo(
    () => entries.filter((e) => e.isTranscendent).length,
    [entries]
  );

  const previewItemsByEntry = useMemo(() => {
    const map = new Map<string, Item>();
    const safeFloor = Math.max(1, floor);
    for (const entry of entries) {
      if (entry.isTranscendent) {
        map.set(entry.id, entry.previewItem);
      } else {
        map.set(
          entry.id,
          createEncyclopediaWeapon(entry.id, selectedRarity, safeFloor) ?? entry.previewItem
        );
      }
    }
    return map;
  }, [entries, selectedRarity, floor]);

  const handleAdd = (entry: WeaponEncyclopediaEntry) => {
    const item = createEncyclopediaWeapon(entry.id, selectedRarity, Math.max(1, floor));
    if (!item) return;
    const ok = onAddItem(item);
    if (ok) {
      setRecentlyAddedId(entry.id);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setRecentlyAddedId(null), 900);
    }
  };

  const bagFull = inventoryCount >= inventoryMax;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-5"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div
        data-gp-modal="encyclopedia"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#0e0c18]/98 border-2 border-[#c99336] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#171329] border-b border-[#3a3357] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBackToCommand && (
              <button
                type="button"
                onClick={onBackToCommand}
                title="Back to Command Console"
                className="p-1.5 bg-[#120f20] border border-[#3f3761] hover:border-[#f2be59] text-[#c7bfd9] hover:text-[#ffe29e] cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <BookOpen className="w-4 h-4 text-[#d89bff] shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wider text-[#ffe29e] uppercase truncate">
                Item Encyclopedia
              </div>
              <div className="font-mono-tab text-[10px] text-[#9b93b8]">
                {entries.length} weapons · Choose any weapon to add it to your inventory
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className={`px-2.5 py-1 border font-mono-tab text-[11px] font-semibold ${
                bagFull
                  ? 'bg-[#2c1518] border-[#d9534f] text-[#ff9999]'
                  : 'bg-[#120f20] border-[#423a63] text-[#e6dff5]'
              }`}
            >
              Bag {inventoryCount}/{inventoryMax}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#aba4c2] hover:text-white cursor-pointer"
              aria-label="Close item encyclopedia"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="px-4 py-3 bg-[#120f20] border-b border-[#2e2847] space-y-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            {/* Search */}
            <div className="flex items-center gap-2 flex-1 bg-[#08070f] border border-[#3d375e] px-3 py-1.5 focus-within:border-[#f2be59]">
              <Search className="w-3.5 h-3.5 text-[#8c84a8] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search weapons, classes, or traits..."
                autoComplete="off"
                spellCheck={false}
                className="w-full bg-transparent outline-none font-mono-tab text-xs text-[#f5f1e8] placeholder-[#655f80]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-[#8c84a8] hover:text-white cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Rarity selector for standard weapons */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono-tab text-[10px] uppercase tracking-wider text-[#9b93b8] mr-1">
                Standard Rarity:
              </span>
              {STANDARD_RARITIES.map((rarity) => {
                const meta = RARITY_META[rarity];
                const active = selectedRarity === rarity;
                return (
                  <button
                    key={rarity}
                    type="button"
                    onClick={() => setSelectedRarity(rarity)}
                    className={`px-2 py-1 text-[10px] font-mono-tab border cursor-pointer transition-colors ${
                      active ? 'font-bold text-white' : 'text-[#aba4c2] hover:text-white opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: active ? meta.bg : '#0c0a15',
                      borderColor: active ? meta.border : '#332d4d',
                      color: active ? meta.color : undefined,
                    }}
                  >
                    {meta.symbol} {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category / Weapon Class Filters */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-2.5 py-1 text-[10px] font-mono-tab border cursor-pointer transition-colors ${
                categoryFilter === 'all'
                  ? 'bg-[#2a2342] border-[#f2be59] text-[#ffe29e] font-bold'
                  : 'bg-[#0b0914] border-[#332d4d] text-[#a59dc2] hover:border-[#665c91] hover:text-white'
              }`}
            >
              All ({entries.length})
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('transcendent')}
              className={`px-2.5 py-1 text-[10px] font-mono-tab border flex items-center gap-1 cursor-pointer transition-colors rarity-rainbow-border ${
                categoryFilter === 'transcendent'
                  ? 'rarity-rainbow-bg font-bold'
                  : 'bg-[#120e1c] hover:brightness-110'
              }`}
            >
              <Sparkles className="w-3 h-3 text-[#ffe08a]" />
              <span className="rarity-rainbow-text font-bold">
                Transcendent ({transcendentCount})
              </span>
            </button>
            {classFilters.map(([treeId, label]) => (
              <button
                key={treeId}
                type="button"
                onClick={() => setCategoryFilter(treeId)}
                className={`px-2.5 py-1 text-[10px] font-mono-tab border cursor-pointer transition-colors ${
                  categoryFilter === treeId
                    ? 'bg-[#2a2342] border-[#f2be59] text-[#ffe29e] font-bold'
                    : 'bg-[#0b0914] border-[#332d4d] text-[#a59dc2] hover:border-[#665c91] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Weapon List Grid */}
        <div className="flex-1 overflow-y-auto p-4 bg-[#090812]">
          {filteredEntries.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <div className="font-display text-sm text-[#c7bfd9]">No weapons match your filter</div>
              <div className="font-mono-tab text-xs text-[#7d7699]">
                Try clearing the search box or switching categories.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredEntries.map((entry) => {
                const rarity: Rarity = entry.isTranscendent ? 'transcendent' : selectedRarity;
                const rMeta = RARITY_META[rarity];
                const statsItem = previewItemsByEntry.get(entry.id) ?? entry.previewItem;
                const stats = formatStatEntries(statsItem.stats).slice(0, 5);
                const added = recentlyAddedId === entry.id;

                return (
                  <div
                    key={entry.id}
                    className={`flex flex-col justify-between p-3 border transition-colors ${
                      entry.isTranscendent
                        ? 'rarity-rainbow-bg rarity-rainbow-border'
                        : 'bg-[#131020]'
                    }`}
                    style={
                      entry.isTranscendent
                        ? undefined
                        : { borderColor: '#352f52' }
                    }
                  >
                    <div className="space-y-2.5">
                      {/* Top row: icon + title */}
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-12 h-12 shrink-0 flex items-center justify-center border ${
                            entry.isTranscendent ? 'rarity-rainbow-bg rarity-rainbow-border' : ''
                          }`}
                          style={
                            entry.isTranscendent
                              ? undefined
                              : {
                                  backgroundColor: rMeta.bg,
                                  borderColor: rMeta.border,
                                }
                          }
                        >
                          <PixelSprite spriteKey={entry.spriteKey} size={36} alt={entry.name} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-display text-xs font-bold leading-tight truncate ${
                                entry.isTranscendent ? 'rarity-rainbow-text' : ''
                              }`}
                              style={entry.isTranscendent ? undefined : { color: rMeta.color }}
                            >
                              {entry.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap font-mono-tab text-[10px]">
                            <span
                              className={entry.isTranscendent ? 'rarity-rainbow-text font-bold' : ''}
                              style={entry.isTranscendent ? undefined : { color: rMeta.color }}
                            >
                              {rMeta.symbol} {rMeta.label}
                            </span>
                            <span className="text-[#5e567a]">·</span>
                            <span className="text-[#d6cfe8]">{entry.treeLabel}</span>
                            <span className="text-[#5e567a]">·</span>
                            <span className="text-[#9e96ba] uppercase">
                              {entry.slot === 'offhand' ? 'Off-Hand' : 'Weapon'}
                            </span>
                          </div>
                          {entry.gearClass && (
                            <div className="font-mono-tab text-[9px] text-[#7f789c] uppercase mt-0.5">
                              {entry.gearClass} · Lv {statsItem.level}
                              {statsItem.maxSockets ? ` · ${statsItem.maxSockets} Sockets` : ''}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Stats */}
                      {stats.length > 0 && (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1.5 border-t border-[#26203d] font-mono-tab text-[10px]">
                          {stats.map((st) => (
                            <span key={st.key} className="text-[#c9c2de]">
                              {st.label}{' '}
                              <span
                                className="font-bold"
                                style={{ color: st.raw < 0 ? '#ff7c7c' : '#8ef2ad' }}
                              >
                                {st.raw < 0 ? `${st.raw}` : st.text}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Traits / Passives */}
                      {entry.traits.length > 0 && (
                        <div className="space-y-0.5 pt-1 border-t border-[#26203d]">
                          {entry.traits.slice(0, entry.isTranscendent ? 4 : 2).map((trait, idx) => (
                            <div
                              key={idx}
                              className={`font-mono-tab text-[10px] leading-snug ${
                                entry.isTranscendent
                                  ? idx >= 2
                                    ? 'text-[#e3b5ff] font-medium'
                                    : 'text-[#bba4d6]'
                                  : 'text-[#9e96ba]'
                              }`}
                            >
                              • {trait}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Action */}
                    <button
                      type="button"
                      disabled={bagFull}
                      onClick={() => handleAdd(entry)}
                      className={`mt-3 w-full py-1.5 px-3 flex items-center justify-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider border transition-colors ${
                        bagFull
                          ? 'bg-[#1a1521] border-[#3d2c36] text-[#7a6470] cursor-not-allowed'
                          : added
                          ? 'bg-[#1a3a27] border-[#5ec97e] text-[#a7f3c0] cursor-pointer'
                          : entry.isTranscendent
                          ? 'rarity-rainbow-bg rarity-rainbow-border hover:brightness-115 text-white cursor-pointer'
                          : 'bg-[#1d1833] hover:bg-[#2c254d] border-[#50467a] hover:border-[#f2be59] text-[#f5f1e8] cursor-pointer'
                      }`}
                    >
                      {added ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Added!
                        </>
                      ) : bagFull ? (
                        'Inventory Full'
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          Add to Inventory
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2 bg-[#120f20] border-t border-[#2e2847] text-[10px] font-mono-tab text-[#8c84a8] shrink-0">
          <span>
            Showing {filteredEntries.length} of {entries.length} weapons · Standard rarity affects non-Transcendent weapons only
          </span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
