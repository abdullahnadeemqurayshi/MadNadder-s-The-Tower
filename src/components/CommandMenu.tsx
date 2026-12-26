import { useEffect, useRef, useState } from 'react';
import { ArrowUpCircle, BookOpen, Delete, Keyboard, ShieldCheck, Sparkles, Terminal, X } from 'lucide-react';
import { subscribeGamepad } from '../game/gamepad';
import {
  activateGamepadFocus,
  DirectionalRepeater,
  ensureGamepadFocus,
  moveSpatialFocus,
  setGamepadFocus,
} from '../game/gamepadNav';

interface CommandMenuProps {
  godMode: boolean;
  floor: number;
  maxFloors: number;
  level: number;
  gamepadConnected?: boolean;
  activeInputDevice?: 'kbm' | 'gamepad';
  onFeedback?: () => void;
  onClose: () => void;
  onOpenEncyclopedia: () => void;
  onSkipFloor: () => void;
  onToggleGodMode: () => void;
  onLevelUp: () => void;
}

const KB_ROWS: string[][] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', ':'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '_'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', '.', '-', '/'],
];

export function CommandMenu({
  godMode,
  floor,
  maxFloors,
  level,
  gamepadConnected = false,
  activeInputDevice = 'kbm',
  onFeedback,
  onClose,
  onOpenEncyclopedia,
  onSkipFloor,
  onToggleGodMode,
  onLevelUp,
}: CommandMenuProps) {
  const isGpActive = activeInputDevice === 'gamepad';
  const [input, setInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showKeyboard, setShowKeyboard] = useState<boolean>(isGpActive);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const unlockedRef = useRef(unlocked);
  const inputValRef = useRef(input);
  const onCloseRef = useRef(onClose);
  const onFeedbackRef = useRef(onFeedback);
  unlockedRef.current = unlocked;
  inputValRef.current = input;
  onCloseRef.current = onClose;
  onFeedbackRef.current = onFeedback;

  // Seamlessly pop up or dismiss the on-screen keyboard as input switches between controller & KB/M
  useEffect(() => {
    if (isGpActive) {
      setShowKeyboard(true);
      inputRef.current?.blur();
      window.setTimeout(() => {
        if (rootRef.current) ensureGamepadFocus(rootRef.current);
      }, 20);
    } else {
      setShowKeyboard(false);
      inputRef.current?.focus();
    }
  }, [isGpActive]);

  const applyValue = (next: string) => {
    setInput(next);
    setErrorMsg(null);
    if (next.trim().toLowerCase() === 'dev:nads') {
      setUnlocked(true);
    }
  };

  const checkCommand = (val: string) => {
    const clean = val.trim().toLowerCase();
    if (clean === 'dev:nads') {
      setUnlocked(true);
      setErrorMsg(null);
      return true;
    }
    if (
      clean === 'encyclopedia' ||
      clean === 'items' ||
      clean === 'weapons' ||
      clean === 'codex'
    ) {
      setErrorMsg(null);
      onOpenEncyclopedia();
      return true;
    }
    setErrorMsg('Unknown command.');
    return false;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    checkCommand(input);
  };

  // Dedicated controller navigation for the command menu & pop-up keyboard
  useEffect(() => {
    const repeater = new DirectionalRepeater();
    const initTimer = window.setTimeout(() => {
      if (isGpActive && rootRef.current) {
        ensureGamepadFocus(rootRef.current);
      }
    }, 30);

    const unsub = subscribeGamepad((gp, dt) => {
      const root = rootRef.current;
      if (!root) return;

      // LT+D-pad Up or B closes the command console
      if ((gp.ltHeld && gp.dpadUpPressed) || gp.bPressed) {
        onFeedbackRef.current?.();
        onCloseRef.current();
        return;
      }

      // X = Backspace | Y = Clear | Start = Submit
      if (gp.xPressed) {
        onFeedbackRef.current?.();
        applyValue(inputValRef.current.slice(0, -1));
        return;
      }
      if (gp.yPressed) {
        onFeedbackRef.current?.();
        applyValue('');
        return;
      }
      if (gp.startPressed) {
        onFeedbackRef.current?.();
        checkCommand(inputValRef.current);
        return;
      }

      const dir = repeater.step(gp, dt);
      if (dir) {
        moveSpatialFocus(root, dir);
        onFeedbackRef.current?.();
      }

      if (gp.aPressed) {
        ensureGamepadFocus(root);
        if (activateGamepadFocus()) {
          onFeedbackRef.current?.();
        }
      }
    });

    return () => {
      window.clearTimeout(initTimer);
      unsub();
    };
  }, [gamepadConnected]);

  // When dev:nads unlocks while on controller, move focus onto the first action button
  useEffect(() => {
    if (unlocked && isGpActive && rootRef.current) {
      window.setTimeout(() => {
        const first = rootRef.current?.querySelector<HTMLElement>('[data-cmd-action="1"]') ?? null;
        if (first) setGamepadFocus(first);
      }, 20);
    }
  }, [unlocked, isGpActive, gamepadConnected]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-8 sm:pt-14 bg-black/68 px-3 overflow-y-auto"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div
        ref={rootRef}
        data-gp-modal="command"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#0e0c18]/98 border-2 border-[#c99336] shadow-2xl overflow-hidden mb-8"
      >
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#171329] border-b border-[#3a3357]">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[#f2be59]" />
            <span className="font-display text-xs font-bold tracking-wider text-[#ffe29e] uppercase">
              Command Console
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowKeyboard((s) => !s)}
              title="Toggle on-screen controller keyboard"
              className={`px-2 py-1 text-[10px] font-mono-tab border flex items-center gap-1 cursor-pointer ${
                showKeyboard
                  ? 'bg-[#2a2342] border-[#f2be59] text-[#ffe29e]'
                  : 'bg-[#141122] border-[#3a3357] text-[#aba4c2] hover:text-white'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Keys
            </button>
            <button
              type="button"
              data-gp-ignore="1"
              onClick={onClose}
              className="p-1 text-[#aba4c2] hover:text-white cursor-pointer"
              aria-label="Close command menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3">
          <form onSubmit={handleSubmit} className="space-y-1.5">
            <div className="flex items-center gap-2 bg-[#07060d] border border-[#3d375e] px-3 py-2 focus-within:border-[#f2be59]">
              <span className="font-mono-tab text-xs text-[#f2be59] select-none">&gt;</span>
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => applyValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' || e.key === '`' || e.code === 'Backquote') {
                    e.preventDefault();
                    e.stopPropagation();
                    onClose();
                  }
                }}
                placeholder="Enter command..."
                autoComplete="off"
                spellCheck={false}
                className="w-full bg-transparent outline-none font-mono-tab text-xs text-[#f5f1e8] placeholder-[#655f80]"
              />
            </div>
            {errorMsg && (
              <div className="font-mono-tab text-[10px] text-[#ff7373]">{errorMsg}</div>
            )}
          </form>

          <button
            type="button"
            data-cmd-action="1"
            onClick={onOpenEncyclopedia}
            className="w-full flex items-center justify-between px-3.5 py-2.5 bg-[#1b122b] border border-[#7f46b8] hover:border-[#d89bff] text-left cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold text-[#f3e4ff]">
              <BookOpen className="w-4 h-4 text-[#d89bff]" />
              Item Encyclopedia
            </span>
            <span className="font-mono-tab text-[10px] text-[#c7a1e8]">
              Browse &amp; add all weapons
            </span>
          </button>

          {unlocked && (
            <div className="space-y-2 pt-2 border-t border-[#2c2642]">
              <div className="font-mono-tab text-[10px] text-[#5ec97e] uppercase tracking-wider">
                dev:nads active
              </div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  data-cmd-action="1"
                  onClick={onSkipFloor}
                  className="flex items-center justify-between px-3.5 py-2.5 bg-[#1b1730] border border-[#4c4575] hover:border-[#f2be59] text-left cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-xs font-semibold text-[#f5f1e8]">
                    <ArrowUpCircle className="w-4 h-4 text-[#72d4ff]" />
                    Skip Floor
                  </span>
                  <span className="font-mono-tab text-[10px] text-[#9e96ba]">
                    F{floor} → {floor < maxFloors ? `F${floor + 1}` : 'Victory'}
                  </span>
                </button>

                <button
                  type="button"
                  data-cmd-action="1"
                  onClick={onToggleGodMode}
                  className={`flex items-center justify-between px-3.5 py-2.5 border text-left cursor-pointer transition-colors ${
                    godMode
                      ? 'bg-[#1a3326] border-[#5ec97e] hover:border-[#8ef2ad]'
                      : 'bg-[#1b1730] border-[#4c4575] hover:border-[#f2be59]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-xs font-semibold text-[#f5f1e8]">
                    <ShieldCheck className={`w-4 h-4 ${godMode ? 'text-[#5ec97e]' : 'text-[#c9b88a]'}`} />
                    God Mode
                  </span>
                  <span
                    className={`font-mono-tab text-[10px] font-bold uppercase ${
                      godMode ? 'text-[#5ec97e]' : 'text-[#9e96ba]'
                    }`}
                  >
                    {godMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  data-cmd-action="1"
                  onClick={onLevelUp}
                  className="flex items-center justify-between px-3.5 py-2.5 bg-[#1b1730] border border-[#4c4575] hover:border-[#f2be59] text-left cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-xs font-semibold text-[#f5f1e8]">
                    <Sparkles className="w-4 h-4 text-[#f2be59]" />
                    Lvl Up
                  </span>
                  <span className="font-mono-tab text-[10px] text-[#ffd262]">
                    Lv {level} → Lv {level + 1}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Pop-Up On-Screen Controller Keyboard */}
          {showKeyboard && (
            <div className="space-y-1.5 pt-2.5 border-t border-[#2c2642]">
              <div className="flex items-center justify-between text-[10px] font-mono-tab text-[#9b93b8]">
                <span>Controller Keyboard</span>
                <span>A: Type · X: Back · Y: Clear · Start: Run</span>
              </div>
              <div className="space-y-1 bg-[#090812] border border-[#2f2948] p-2">
                {KB_ROWS.map((row, ri) => (
                  <div key={ri} className="flex items-center justify-center gap-1">
                    {row.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        data-gp-autofocus={ri === 2 && ch === 'd' ? '1' : undefined}
                        onClick={() => applyValue(inputValRef.current + ch)}
                        className="flex-1 min-w-[26px] h-9 bg-[#19152b] hover:bg-[#2a2346] border border-[#3e3660] hover:border-[#f2be59] text-xs font-mono-tab font-semibold text-[#f5f1e8] cursor-pointer"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                ))}
                <div className="grid grid-cols-12 gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => applyValue(inputValRef.current + ' ')}
                    className="col-span-4 h-9 bg-[#19152b] hover:bg-[#2a2346] border border-[#3e3660] hover:border-[#f2be59] text-[10px] font-mono-tab font-semibold text-[#d7d0ea] cursor-pointer"
                  >
                    SPACE
                  </button>
                  <button
                    type="button"
                    onClick={() => applyValue(inputValRef.current.slice(0, -1))}
                    className="col-span-3 h-9 bg-[#241827] hover:bg-[#38233d] border border-[#593a5a] hover:border-[#ff8e9e] text-[10px] font-mono-tab font-semibold text-[#f2b3bf] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Delete className="w-3.5 h-3.5" />
                    BKSP
                  </button>
                  <button
                    type="button"
                    onClick={() => applyValue('')}
                    className="col-span-2 h-9 bg-[#261a1a] hover:bg-[#3a2525] border border-[#5e3838] hover:border-[#ff7373] text-[10px] font-mono-tab font-semibold text-[#f09e9e] cursor-pointer"
                  >
                    CLR
                  </button>
                  <button
                    type="button"
                    onClick={() => checkCommand(inputValRef.current)}
                    className="col-span-3 h-9 bg-[#c99336] hover:bg-[#e5aa4e] border border-[#f7cf7e] text-[10px] font-display font-bold text-[#140e04] cursor-pointer"
                  >
                    ENTER
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-[10px] font-mono-tab text-[#7f789c] pt-1">
            <span>Press ` / Esc / LT+Up / B to close</span>
            <span>Enter / Start to run</span>
          </div>
        </div>
      </div>
    </div>
  );
}
