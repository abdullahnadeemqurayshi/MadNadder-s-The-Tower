import { Check, Pin, X } from 'lucide-react';
import type { HudSnapshot, Quest } from '../game/types';

interface QuestModalProps {
  snap: HudSnapshot;
  onClose: () => void;
  onToggleTrack: (id: string) => void;
  onClaim: (id: string) => void;
}

export function QuestModal({ snap, onClose, onToggleTrack, onClaim }: QuestModalProps) {
  const mainQuests = snap.quests.filter((q) => q.type === 'main');
  const sideQuests = snap.quests.filter((q) => q.type === 'side');

  const renderQuest = (q: Quest) => {
    const pct = Math.min(100, (q.progress / Math.max(1, q.target)) * 100);
    return (
      <div
        key={q.id}
        className={`p-4 border space-y-2.5 ${
          q.claimed
            ? 'bg-[#111017] border-[#211e2b] opacity-60'
            : q.completed
            ? 'bg-[#161f1a] border-[#3d7050]'
            : 'bg-[#171421] border-[#2b2638]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-display text-sm font-bold text-[#f6f1e6]">{q.title}</div>
            <p className="text-xs text-[#9b95aa] mt-0.5">{q.description}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!q.claimed && !q.completed && (
              <button
                onClick={() => onToggleTrack(q.id)}
                className={`flex items-center gap-1 px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                  q.tracked
                    ? 'bg-[#2a2114] border-[#d99a3e] text-[#f2c166]'
                    : 'bg-[#14121c] border-[#312d3d] text-[#9b95aa] hover:text-[#e7e4ec]'
                }`}
              >
                <Pin className="w-3 h-3" />
                {q.tracked ? 'Tracked' : 'Track'}
              </button>
            )}
            {q.completed && !q.claimed && (
              <button
                onClick={() => onClaim(q.id)}
                className="px-3 py-1 bg-[#5ec97e] hover:bg-[#70db90] text-[#0c1a10] text-xs font-semibold cursor-pointer"
              >
                Claim Reward
              </button>
            )}
            {q.claimed && (
              <span className="flex items-center gap-1 text-[11px] text-[#5ec97e]">
                <Check className="w-3.5 h-3.5" />
                Done
              </span>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono-tab">
            <span className="text-[#8e889e]">
              Reward: {q.rewardGold}g · {q.rewardXp} XP
              {q.rewardSkillPoint ? ` · +${q.rewardSkillPoint} SP` : ''}
            </span>
            <span className="text-[#e7e4ec]">
              {q.progress}/{q.target}
            </span>
          </div>
          <div className="h-1.5 bg-[#0e0c14] overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${pct}%`,
                backgroundColor: q.completed ? '#5ec97e' : '#d99a3e',
              }}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <div className="w-full max-w-3xl max-h-[88vh] bg-[#13111a] border border-[#342e45] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#262233]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#f6f1e6]">Quest Log</h2>
            <p className="text-xs text-[#9b95aa] mt-0.5">
              Pin objectives to keep them visible on your HUD while exploring.
            </p>
          </div>
          <button data-gp-ignore="1" onClick={onClose} className="p-2 text-[#9b95aa] hover:text-[#f2eff7] cursor-pointer" aria-label="Close quests">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto tower-scroll">
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-[#d99a3e] tracking-wide">Main Objectives</h3>
            <div className="space-y-2.5">{mainQuests.map(renderQuest)}</div>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-[#a59eb5] tracking-wide">Side Objectives</h3>
            <div className="space-y-2.5">{sideQuests.map(renderQuest)}</div>
          </section>
        </div>
      </div>
    </div>
  );
}
