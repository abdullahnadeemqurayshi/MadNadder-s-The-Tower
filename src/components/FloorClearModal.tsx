import { ArrowUpCircle, Backpack, GitBranch, Store } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface FloorClearModalProps {
  snap: HudSnapshot;
  onOpenInventory: () => void;
  onOpenSkills: () => void;
  onOpenShop: () => void;
  onAscend: () => void;
}

export function FloorClearModal({
  snap,
  onOpenInventory,
  onOpenSkills,
  onOpenShop,
  onAscend,
}: FloorClearModalProps) {
  const s = snap.floorSummary;
  if (!s) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-4">
      <div className="w-full max-w-lg bg-[#13111a] border border-[#4a3e28] p-6 md:p-7 space-y-6">
        <div className="text-center space-y-1.5">
          <div className="text-[11px] uppercase tracking-[0.22em] text-[#d99a3e]">
            {s.wasBoss ? 'Seal Broken' : 'Chamber Cleared'}
          </div>
          <h2 className="font-display text-3xl font-bold text-[#f6f1e6]">
            Floor {s.floor} Complete
          </h2>
          <p className="text-xs text-[#9b95aa]">
            Prepare your gear and skills before ascending into Floor {s.floor + 1}.
          </p>
        </div>

        {/* Summary metrics */}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="bg-[#0e0c14] border border-[#252130] p-3">
            <div className="font-mono-tab text-lg font-bold text-[#f2eff7]">{s.kills}</div>
            <div className="text-[11px] text-[#8e889e]">Foes Slain</div>
          </div>
          <div className="bg-[#0e0c14] border border-[#252130] p-3">
            <div className="font-mono-tab text-lg font-bold text-[#f2b84b]">{s.goldEarned}g</div>
            <div className="text-[11px] text-[#8e889e]">Gold Found</div>
          </div>
          <div className="bg-[#0e0c14] border border-[#252130] p-3">
            <div className="font-mono-tab text-lg font-bold text-[#5ec97e]">+{s.skillPointAwarded}</div>
            <div className="text-[11px] text-[#8e889e]">Mastery Pts</div>
          </div>
        </div>

        {/* Sanctuary prep actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            onClick={onOpenInventory}
            className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#1a1724] hover:bg-[#231f30] border border-[#322c42] text-xs text-[#e7e4ec] cursor-pointer"
          >
            <Backpack className="w-3.5 h-3.5" />
            Upgrade Gear
          </button>
          <button
            onClick={onOpenSkills}
            className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#1a1724] hover:bg-[#231f30] border border-[#322c42] text-xs text-[#e7e4ec] cursor-pointer"
          >
            <GitBranch className="w-3.5 h-3.5" />
            Weapon Mastery ({snap.activeWeaponMastery.points} MP{snap.statPoints > 0 ? ` · ${snap.statPoints} Stat` : ''})
          </button>
          {s.hasShop && (
            <button
              onClick={onOpenShop}
              className="sm:col-span-2 flex items-center justify-center gap-2 py-2.5 px-3 bg-[#2a2114] hover:bg-[#382c1a] border border-[#d99a3e] text-xs text-[#f5d593] cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" />
              Visit Merchant Sanctuary Shop
            </button>
          )}
        </div>

        <button
          onClick={onAscend}
          className="w-full flex items-center justify-center gap-2 py-3.5 bg-[#d99a3e] hover:bg-[#e5aa4e] text-[#110d08] font-display font-bold uppercase tracking-wider text-sm cursor-pointer"
        >
          <ArrowUpCircle className="w-4 h-4" />
          Ascend to Floor {s.floor + 1}
        </button>
      </div>
    </div>
  );
}
