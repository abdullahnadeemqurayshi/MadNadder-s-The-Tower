import { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface LoadingScreenProps {
  loading: NonNullable<HudSnapshot['loadingState']>;
}

const TIPS = [
  'Rest and save your progress at flickering Campfire sanctuaries on every floor.',
  'Heavy Shields can be equipped in your main hand to bash enemies, or off-hand with a weapon.',
  'Step on Rune Plates in order (I → II → III) to unseal locked vault chests.',
  'Hidden floor traps blend into stone tiles — watch for sparks or step carefully.',
  'Fight with any weapon to earn its Mastery XP and unlock its unique skill web.',
  'Every character level grants +3 Stat Points — tap the HUD badge to spend them anytime.',
];

export function LoadingScreen({ loading }: LoadingScreenProps) {
  const [dots, setDots] = useState('');
  const pct = Math.max(0, Math.min(100, Math.round(loading.progress)));
  const tip = loading.tip || TIPS[(loading.floor - 1) % TIPS.length];

  useEffect(() => {
    const id = window.setInterval(() => {
      setDots((d) => (d.length >= 3 ? '' : `${d}.`));
    }, 320);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06050a] p-6 select-none">
      {/* Subtle warm radial atmosphere */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(217,154,62,0.14) 0%, rgba(56,36,88,0.08) 38%, rgba(6,5,10,0.96) 76%)',
        }}
      />

      <div className="relative w-full max-w-md bg-[#110f19]/96 border border-[#5e4d2d] p-7 shadow-2xl space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono-tab uppercase tracking-[0.26em] text-[#d99a3e]">
            <Flame className="w-3.5 h-3.5 text-[#ff9b42]" />
            <span>The Tower</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#ffe8b3] tracking-wide">
            Floor {loading.floor}
          </h2>
          <div className="text-xs text-[#b5adc7] font-display tracking-wider uppercase">
            {loading.floorName}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono-tab">
            <span className="text-[#d6cfe6] truncate pr-2">
              {loading.phase}
              {dots}
            </span>
            <span className="text-[#ffd262] font-bold shrink-0">{pct}%</span>
          </div>
          <div className="h-3 bg-[#1c1828] border border-[#3e3454] p-[2px] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#b87b28] via-[#e3a942] to-[#ffe191] transition-[width] duration-150 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Tip */}
        <div className="border-t border-[#292338] pt-4 text-center space-y-1">
          <div className="text-[9px] font-mono-tab uppercase tracking-[0.22em] text-[#8d83a6]">
            Preloading map &amp; sprites for high FPS
          </div>
          <p className="text-xs text-[#c7c0d8] leading-relaxed">{tip}</p>
        </div>
      </div>
    </div>
  );
}
