import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { ActiveDialogue, NpcVoiceId } from '../game/types';
import { PixelPortrait } from './PixelPortrait';

interface DialogueBoxProps {
  dialogue: ActiveDialogue;
  activeInputDevice?: 'kbm' | 'gamepad';
  onSpeakTick: (voice: NpcVoiceId) => void;
  onClose: () => void;
}

export function DialogueBox({ dialogue, activeInputDevice = 'kbm', onSpeakTick, onClose }: DialogueBoxProps) {
  const [shownLen, setShownLen] = useState(0);
  const done = shownLen >= dialogue.text.length;

  useEffect(() => {
    setShownLen(0);
  }, [dialogue.npcId, dialogue.text]);

  // Typewriter reveal synced to authentic repetitive 8-bit single-word voice SFX!
  useEffect(() => {
    if (done) return;
    let tickCount = 0;
    const timer = window.setInterval(() => {
      setShownLen((prev) => {
        const next = Math.min(dialogue.text.length, prev + 2);
        tickCount++;
        const ch = dialogue.text[prev] ?? '';
        if (tickCount % 2 === 1 && ch.trim().length > 0) {
          onSpeakTick(dialogue.voice);
        }
        return next;
      });
    }, 36);
    return () => window.clearInterval(timer);
  }, [dialogue.text, dialogue.voice, done, onSpeakTick]);

  // Close or complete on Space/Enter/Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'escape' || k === ' ' || k === 'enter') {
        e.preventDefault();
        e.stopPropagation();
        if (!done) setShownLen(dialogue.text.length);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [done, dialogue.text.length, onClose]);

  const displayed = dialogue.text.slice(0, shownLen);
  const voicePreview = `${dialogue.word} · ${dialogue.word} · ${dialogue.word}`;
  const mouthOpen = !done && Math.floor(shownLen / 3) % 2 === 0;

  return (
    <div
      className="fixed inset-x-0 bottom-20 sm:bottom-24 z-30 flex justify-center px-3 pointer-events-none"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div
        onClick={() => {
          if (!done) setShownLen(dialogue.text.length);
          else onClose();
        }}
        className="pointer-events-auto snes-window-gold w-full max-w-2xl p-4 flex items-start gap-4 cursor-pointer shadow-2xl"
      >
        {/* Animated 16-bit JRPG Portrait Frame */}
        <div
          className="w-[72px] h-[72px] shrink-0 bg-[#0d0c1c] border-2 flex items-center justify-center overflow-hidden shadow-lg"
          style={{ borderColor: dialogue.accent }}
        >
          <PixelPortrait
            portraitKey={dialogue.spriteKey}
            size={68}
            talking={mouthOpen}
            alt={dialogue.name}
          />
        </div>

        {/* Name, voice word badge, typewriter text & gift note */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-sm sm:text-base font-bold" style={{ color: dialogue.accent }}>
                {dialogue.name}
              </span>
              <span className="text-[11px] text-[#aba4c2]">{dialogue.title}</span>
            </div>
            <span
              className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono-tab border bg-[#121024]"
              style={{ borderColor: `${dialogue.accent}77`, color: dialogue.accent }}
            >
              <Volume2 className="w-2.5 h-2.5" />
              {voicePreview}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-[#f5f1e8] leading-relaxed min-h-[42px]">
            {displayed}
            {!done && <span className="inline-block w-1.5 h-3.5 bg-[#ffd262] ml-0.5 animate-pulse align-middle" />}
          </p>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            {dialogue.giftNote ? (
              <span className="text-[11px] font-mono-tab text-[#5ec97e]">
                ★ {dialogue.giftNote}
              </span>
            ) : (
              <span />
            )}
            <span className="text-[10px] font-mono-tab text-[#ffd262] shrink-0">
              {activeInputDevice === 'gamepad'
                ? 'Press A / B to close ▸'
                : done
                ? 'Click or Space to close ▸'
                : 'Click to skip ▸'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
