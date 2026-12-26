import { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { RARITY_META } from '../game/constants';
import type { HudSnapshot, Item } from '../game/types';
import { PixelSprite } from './PixelSprite';
import { ItemTooltipContent, TooltipShell, useHoverTooltip } from './Tooltip';

interface ShopModalProps {
  snap: HudSnapshot;
  onClose: () => void;
  onBuy: (shopItemId: string) => void;
  onSell: (itemId: string) => void;
  onReroll: () => void;
}

export function ShopModal({ snap, onClose, onBuy, onSell, onReroll }: ShopModalProps) {
  const [tab, setTab] = useState<'buy' | 'sell'>('buy');
  const tip = useHoverTooltip<{ item: Item; compare?: Item }>();

  const commonCount = snap.inventory.filter((i) => i.rarity === 'common').length;

  const sellAllCommon = () => {
    tip.clear();
    const commons = snap.inventory.filter((i) => i.rarity === 'common');
    for (const c of commons) onSell(c.id);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="w-full max-w-3xl max-h-[88vh] bg-[#13111a] border border-[#594624] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2e261a] bg-[#17130f]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#f2c977]">Sanctuary Merchant</h2>
            <p className="text-xs text-[#aba08a] mt-0.5 font-mono-tab">
              Floor {snap.floor} · Purse: <span className="text-[#f2b84b] font-bold">{snap.gold}g</span> · Bag: {snap.inventory.length} items
            </p>
          </div>
          <div className="flex items-center gap-2">
            {tab === 'buy' && (
              <button
                onClick={onReroll}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#211b14] border border-[#4a3c24] text-[#e3cb9b] hover:border-[#d99a3e] cursor-pointer ${
                  snap.gold < snap.shopRerollCost ? 'opacity-50' : ''
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Restock ({snap.shopRerollCost}g)
              </button>
            )}
            {tab === 'sell' && commonCount > 0 && (
              <button
                onClick={sellAllCommon}
                className="px-3 py-1.5 text-xs bg-[#291a1d] border border-[#61343d] text-[#f2a0ab] hover:border-[#d95367] cursor-pointer"
              >
                Sell Common ({commonCount})
              </button>
            )}
            <button data-gp-ignore="1" onClick={onClose} className="p-2 text-[#a89e8c] hover:text-[#f2eff7] cursor-pointer" aria-label="Close shop">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Buy / Sell Tabs */}
        <div className="flex border-b border-[#26201a] bg-[#120f0d] px-6">
          <button
            onClick={() => {
              tip.clear();
              setTab('buy');
            }}
            className={`px-5 py-3 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === 'buy'
                ? 'border-[#d99a3e] text-[#f2c977]'
                : 'border-transparent text-[#9c9282] hover:text-[#e7e4ec]'
            }`}
          >
            Buy Wares ({snap.shopItems.filter((i) => !i.sold).length})
          </button>
          <button
            onClick={() => {
              tip.clear();
              setTab('sell');
            }}
            className={`px-5 py-3 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === 'sell'
                ? 'border-[#d99a3e] text-[#f2c977]'
                : 'border-transparent text-[#9c9282] hover:text-[#e7e4ec]'
            }`}
          >
            Sell Drops ({snap.inventory.length})
          </button>
        </div>

        {/* Body */}
        {tab === 'buy' ? (
          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto tower-scroll">
            {snap.shopItems.map((si) => {
              const canAfford = snap.gold >= si.cost && !si.sold;
              const meta = si.item ? RARITY_META[si.item.rarity] : null;
              return (
                <div
                  key={si.id}
                  {...(si.item ? tip.handlers({ item: si.item, compare: snap.equipped[si.item.slot] }) : {})}
                  className={`p-4 border flex items-center justify-between gap-3 ${
                    si.sold
                      ? 'bg-[#100e14] border-[#211d29] opacity-50'
                      : 'bg-[#181520] border-[#302938]'
                  }`}
                  style={!si.sold && meta ? { borderColor: meta.border } : undefined}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 bg-[#0e0c14] border border-[#262233] flex items-center justify-center shrink-0">
                      <PixelSprite spriteKey={si.spriteKey} size={28} alt={si.name} />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-xs font-semibold truncate"
                        style={{ color: meta ? meta.color : '#f2eff7' }}
                      >
                        {si.name}
                      </div>
                      <div className="text-[11px] text-[#9b95aa] mt-0.5 leading-snug capitalize">
                        {si.description}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      tip.clear();
                      onBuy(si.id);
                    }}
                    disabled={si.sold}
                    className={`px-3.5 py-2 text-xs font-mono-tab font-semibold shrink-0 transition-colors ${
                      si.sold
                        ? 'bg-[#1a1821] text-[#6d677a] cursor-default'
                        : canAfford
                        ? 'bg-[#d99a3e] hover:bg-[#e5aa4e] text-[#110d08] cursor-pointer'
                        : 'bg-[#211d2b] border border-[#4f2d34] text-[#d9848f] hover:border-[#e05a5a] cursor-pointer'
                    }`}
                  >
                    {si.sold ? 'Sold' : `${si.cost}g`}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 overflow-y-auto tower-scroll">
            {snap.inventory.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#8e889e]">
                Your backpack is empty. Defeat enemies or open chests to gather gear to sell.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {snap.inventory.map((item) => {
                  const meta = RARITY_META[item.rarity];
                  const isTrans = item.rarity === 'transcendent';
                  const sellPrice = Math.max(5, Math.round(item.value * 0.65));
                  return (
                    <div
                      key={item.id}
                      {...tip.handlers({ item, compare: snap.equipped[item.slot] })}
                      className={`p-4 border bg-[#181520] flex items-center justify-between gap-3 ${
                        isTrans ? 'rarity-rainbow-bg rarity-rainbow-border' : ''
                      }`}
                      style={isTrans ? undefined : { borderColor: meta.border }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 border flex items-center justify-center shrink-0 ${
                            isTrans ? 'rarity-rainbow-bg rarity-rainbow-border' : ''
                          }`}
                          style={isTrans ? undefined : { borderColor: meta.border, backgroundColor: meta.bg }}
                        >
                          <PixelSprite spriteKey={item.spriteKey} size={28} alt={item.name} />
                        </div>
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-semibold truncate ${isTrans ? 'rarity-rainbow-text font-bold' : ''}`}
                            style={isTrans ? undefined : { color: meta.color }}
                          >
                            {item.name}
                            {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                          </div>
                          <div className="text-[11px] text-[#9b95aa] mt-0.5 capitalize">
                            <span
                              className={isTrans ? 'rarity-rainbow-text font-semibold' : ''}
                              style={isTrans ? undefined : { color: meta.color }}
                            >
                              {meta.symbol} {meta.label}
                            </span>{' '}
                            · {item.slot} · Floor {item.level}
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          tip.clear();
                          onSell(item.id);
                        }}
                        className="px-3.5 py-2 text-xs font-mono-tab font-semibold shrink-0 bg-[#2b2216] hover:bg-[#d99a3e] text-[#f2c977] hover:text-[#110d08] border border-[#6e5528] transition-colors cursor-pointer"
                      >
                        +{sellPrice}g
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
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
