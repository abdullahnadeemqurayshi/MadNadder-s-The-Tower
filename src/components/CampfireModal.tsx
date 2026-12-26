import { Flame, Save, X } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface CampfireModalProps {
  prompt: NonNullable<HudSnapshot['campfirePrompt']>;
  onConfirm: () => void;
  onCancel: () => void;
}

export function CampfireModal({ prompt, onConfirm, onCancel }: CampfireModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 select-none">
      <div className="relative w-full max-w-sm bg-[#130f0e] border border-[#8f5b28] p-6 shadow-2xl space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto w-11 h-11 flex items-center justify-center bg-[#2b1a0c] border border-[#ff9b42]">
            <Flame className="w-6 h-6 text-[#ffbd59]" />
          </div>
          <div className="text-[10px] font-mono-tab uppercase tracking-[0.24em] text-[#ffbd59]">
            {prompt.checkpointAlreadySet ? 'Checkpoint Active' : 'Checkpoint Set'}
          </div>
          <h3 className="font-display text-xl font-bold text-[#ffe6b8]">
            Save Game Here?
          </h3>
          <p className="text-xs text-[#c7c0d4] leading-relaxed">
            Floor {prompt.floor} — <span className="text-[#f5d593]">{prompt.floorName}</span>.
            <br />
            Your HP and Energy are restored and this campfire is now your respawn checkpoint.
          </p>
          <p className="text-[11px] text-[#9e94ad]">
            {prompt.hasExistingSave
              ? 'Are you sure you want to save and overwrite your previous save?'
              : 'Are you sure you want to save your progress at this campfire?'}
          </p>
        </div>

        <div className="flex gap-2.5">
          <button
            data-gp-back="1"
            onClick={onCancel}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-[#1b161a] hover:bg-[#261f24] border border-[#423845] text-xs font-medium text-[#d7d2e0] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Not Now
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-[#d99a3e] hover:bg-[#ebb052] text-[#110d08] font-display font-bold uppercase tracking-wider text-xs transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Yes, Save
          </button>
        </div>

        <div className="text-center text-[10px] font-mono-tab text-[#7f768c]">
          Enter to save · Esc to keep playing
        </div>
      </div>
    </div>
  );
}
