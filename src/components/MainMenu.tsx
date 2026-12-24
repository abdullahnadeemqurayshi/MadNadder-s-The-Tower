import { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Settings, Shield, Sparkles, Swords } from 'lucide-react';
import { CLASSES, DIFFICULTY_MODS } from '../game/constants';
import type { ClassId, DifficultyId } from '../game/types';
import { PixelPortrait } from './PixelPortrait';
import { PixelSprite } from './PixelSprite';
import titleBackdropImg from '../assets/images/title_tower_16bit_1797952758267.jpg';

interface MainMenuProps {
  hasSave: boolean;
  defaultDifficulty: DifficultyId;
  onStart: (classId: ClassId, difficulty: DifficultyId) => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onHoverSfx?: () => void;
  onClickSfx?: () => void;
  inputDisabled?: boolean;
  activeInputDevice?: 'kbm' | 'gamepad';
  gamepadKind?: 'xbox' | 'playstation' | 'xinput' | 'generic';
}

const CLASS_ORDER: ClassId[] = ['warrior', 'mage', 'rogue'];
const DIFF_ORDER: DifficultyId[] = ['apprentice', 'warden', 'torment'];
const WALK_FRAMES = [0, 1, 0, 2];

const TITLE_BACKDROP_SRC = titleBackdropImg;

const EMBERS = [
  { left: '14%', bottom: '18%', delay: '0s', dur: '5.4s', color: '#ffd27a' },
  { left: '22%', bottom: '28%', delay: '1.2s', dur: '6.2s', color: '#ffab4c' },
  { left: '30%', bottom: '14%', delay: '2.4s', dur: '5.8s', color: '#ffe09c' },
  { left: '42%', bottom: '10%', delay: '0.7s', dur: '6.8s', color: '#ff9c38' },
  { left: '55%', bottom: '12%', delay: '1.9s', dur: '5.2s', color: '#ffd070' },
  { left: '61%', bottom: '16%', delay: '3.1s', dur: '6.4s', color: '#ffad54' },
  { left: '72%', bottom: '8%', delay: '1.5s', dur: '7.1s', color: '#ffd985' },
  { left: '26%', bottom: '44%', delay: '2.8s', dur: '6.0s', color: '#ffbc61' },
];

function CornerRivets() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 bg-gradient-to-br from-[#fff2c2] via-[#e2a63d] to-[#6a3f0e] shadow-[0_0_0_1px_#0c0804]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 bg-gradient-to-br from-[#fff2c2] via-[#e2a63d] to-[#6a3f0e] shadow-[0_0_0_1px_#0c0804]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 left-1.5 w-2 h-2 bg-gradient-to-br from-[#fff2c2] via-[#e2a63d] to-[#6a3f0e] shadow-[0_0_0_1px_#0c0804]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 bg-gradient-to-br from-[#fff2c2] via-[#e2a63d] to-[#6a3f0e] shadow-[0_0_0_1px_#0c0804]"
      />
    </>
  );
}

function CrestRule() {
  return (
    <div className="flex items-center gap-2 w-full" aria-hidden="true">
      <div className="h-[2px] flex-1 bg-gradient-to-r from-transparent via-[#c7933e] to-[#f7d787]" />
      <div className="w-2 h-2 rotate-45 bg-[#f7d787] shadow-[0_0_0_1px_#4a2a08]" />
      <div className="h-[2px] flex-1 bg-gradient-to-l from-transparent via-[#c7933e] to-[#f7d787]" />
    </div>
  );
}

export function MainMenu({
  hasSave,
  defaultDifficulty,
  onStart,
  onContinue,
  onOpenSettings,
  isFullscreen = false,
  onToggleFullscreen,
  onHoverSfx,
  onClickSfx,
  inputDisabled = false,
  activeInputDevice = 'kbm',
  gamepadKind,
}: MainMenuProps) {
  const [selected, setSelected] = useState<ClassId>('warrior');
  const [difficulty, setDifficulty] = useState<DifficultyId>(defaultDifficulty);
  const [view, setView] = useState<'title' | 'select'>('title');
  const [focusIdx, setFocusIdx] = useState<number>(0);
  const [animStep, setAnimStep] = useState<number>(0);
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  const cls = CLASSES[selected];
  const diff = DIFFICULTY_MODS[difficulty];

  const menuActions: Array<{
    id: 'new' | 'cont';
    label: string;
    variant: 'gold' | 'royal';
    run: () => void;
  }> = [
    {
      id: 'new',
      label: 'Start Descent',
      variant: 'gold',
      run: () => setView('select'),
    },
    ...(hasSave
      ? [
          {
            id: 'cont' as const,
            label: 'Continue Run',
            variant: 'royal' as const,
            run: () => onContinue(),
          },
        ]
      : []),
  ];

  const safeFocusIdx = Math.min(focusIdx, menuActions.length - 1);

  useEffect(() => {
    const id = window.setInterval(() => {
      setAnimStep((n) => (n + 1) % WALK_FRAMES.length);
    }, 240);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (inputDisabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (view === 'title') {
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
          e.preventDefault();
          onHoverSfx?.();
          setFocusIdx((i) => (i + 1) % menuActions.length);
        } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
          e.preventDefault();
          onHoverSfx?.();
          setFocusIdx((i) => (i - 1 + menuActions.length) % menuActions.length);
        } else if (e.key === 'Enter' || e.key === ' ') {
          const target = e.target as HTMLElement | null;
          if (target && target.tagName === 'BUTTON') return;
          e.preventDefault();
          onClickSfx?.();
          menuActions[safeFocusIdx].run();
        }
      } else {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClickSfx?.();
          setView('title');
        } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
          e.preventDefault();
          onHoverSfx?.();
          const idx = CLASS_ORDER.indexOf(selected);
          setSelected(CLASS_ORDER[(idx + 1) % CLASS_ORDER.length]);
        } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
          e.preventDefault();
          onHoverSfx?.();
          const idx = CLASS_ORDER.indexOf(selected);
          setSelected(CLASS_ORDER[(idx - 1 + CLASS_ORDER.length) % CLASS_ORDER.length]);
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          onHoverSfx?.();
          const idx = DIFF_ORDER.indexOf(difficulty);
          setDifficulty(DIFF_ORDER[(idx + 1) % DIFF_ORDER.length]);
        } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          onHoverSfx?.();
          const idx = DIFF_ORDER.indexOf(difficulty);
          setDifficulty(DIFF_ORDER[(idx - 1 + DIFF_ORDER.length) % DIFF_ORDER.length]);
        } else if (e.key === 'Enter') {
          const target = e.target as HTMLElement | null;
          if (target && target.tagName === 'BUTTON') return;
          e.preventDefault();
          onStart(selected, difficulty);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const walkFrame = WALK_FRAMES[animStep];

  const statRows = [
    { label: 'Vitality', short: 'VIT', val: cls.baseHp, max: 160, color: '#e04156' },
    { label: 'Arcana', short: 'ARC', val: cls.baseMana, max: 150, color: '#589cf2' },
    {
      label: 'Power',
      short: 'ATK',
      val: cls.isRanged ? cls.baseSpellPower : cls.baseDamage,
      max: 22,
      color: '#ebad42',
    },
    { label: 'Armor', short: 'DEF', val: cls.baseArmor, max: 14, color: '#a8b4d0' },
    { label: 'Speed', short: 'SPD', val: cls.baseMoveSpeed, max: 130, color: '#58cf85' },
  ];

  const classAccent = (id: ClassId) => {
    if (id === 'warrior') return 'from-[#6e2f24]/35 to-transparent';
    if (id === 'mage') return 'from-[#28518a]/40 to-transparent';
    return 'from-[#245944]/40 to-transparent';
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-[#070914]">
      {/* 16-Bit Citadel Key Backdrop */}
      {!imgFailed ? (
        <img
          src={TITLE_BACKDROP_SRC}
          alt="The Tower citadel rising beneath a crescent moon"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-left md:object-center pixelated opacity-95"
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_25%_30%,#1e2b54_0%,#0c1022_52%,#060710_100%)]"
        />
      )}

      {/* Atmospheric Contrast Scrims */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
          view === 'select'
            ? 'bg-[#060812]/72 backdrop-blur-[2px]'
            : 'bg-gradient-to-b from-[#060812]/55 via-[#060812]/18 to-[#060812]/80 lg:bg-[linear-gradient(90deg,rgba(6,8,18,0.12)_0%,rgba(6,8,18,0.28)_44%,rgba(6,8,18,0.72)_74%,rgba(6,8,18,0.86)_100%)]'
        }`}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 scanlines opacity-30" />

      {/* Drifting 16-Bit Torch Embers */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {EMBERS.map((e, i) => (
          <span
            key={i}
            className="snes-ember"
            style={{
              left: e.left,
              bottom: e.bottom,
              backgroundColor: e.color,
              animationDelay: e.delay,
              animationDuration: e.dur,
              boxShadow: `0 0 6px ${e.color}`,
            }}
          />
        ))}
      </div>

      {/* Top Bar */}
      <header data-gp-ignore="1" className="relative z-10 flex items-center justify-end gap-2.5 px-5 pt-5 md:px-8 md:pt-6">
        {onToggleFullscreen && (
          <button
            onMouseEnter={() => onHoverSfx?.()}
            onClick={() => {
              onClickSfx?.();
              onToggleFullscreen();
            }}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="snes-btn snes-btn-slate min-h-[40px] flex items-center gap-2 px-3.5 py-2 font-display text-[11px] tracking-wider whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5c86b]"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-[#f0c264]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-[#f0c264]" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Windowed' : 'Fullscreen'}</span>
          </button>
        )}
        <button
          onMouseEnter={() => onHoverSfx?.()}
          onClick={() => {
            onClickSfx?.();
            onOpenSettings();
          }}
          className="snes-btn snes-btn-slate min-h-[40px] flex items-center gap-2 px-4 py-2 font-display text-[11px] tracking-wider whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5c86b]"
        >
          <Settings className="w-3.5 h-3.5 text-[#f0c264]" />
          Settings
        </button>
      </header>

      {/* Main Focal Content */}
      {view === 'title' ? (
        <main className="relative z-10 my-auto flex w-full max-w-7xl mx-auto flex-col items-center lg:items-end justify-center px-5 md:px-10 lg:px-14 py-6">
          <div className="w-full max-w-[390px] flex flex-col items-center gap-6">
            {/* 16-Bit Embossed Title Crest */}
            <div className="w-full text-center space-y-2.5">
              <h1
                className="font-display text-[2.65rem] sm:text-6xl font-bold leading-none tracking-[0.06em] snes-title-gold select-none"
                style={{ textWrap: 'balance' }}
              >
                The Tower
              </h1>
              <CrestRule />
            </div>

            {/* Beveled Royal-Indigo SNES Command Window */}
            <div data-gp-window="1" className="relative w-full snes-window-gold p-5 sm:p-6 space-y-3">
              <CornerRivets />

              {menuActions.map((act, idx) => {
                const focused = safeFocusIdx === idx;
                const styleClass =
                  act.variant === 'gold'
                    ? 'snes-btn-gold'
                    : act.variant === 'royal'
                      ? 'snes-btn-royal'
                      : 'snes-btn-slate';

                return (
                  <button
                    key={act.id}
                    data-gp-autofocus={idx === 0 ? '1' : undefined}
                    onMouseEnter={() => {
                      if (focusIdx !== idx) onHoverSfx?.();
                      setFocusIdx(idx);
                    }}
                    onFocus={() => setFocusIdx(idx)}
                    onClick={() => {
                      onClickSfx?.();
                      act.run();
                    }}
                    className={`snes-btn ${styleClass} relative w-full min-h-[46px] py-2.5 px-5 font-display text-xs sm:text-[13px] font-bold tracking-[0.1em] flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fff0b8] ${
                      focused ? 'ring-2 ring-[#ffe39c]/90 ring-offset-1 ring-offset-[#0a0c1a]' : 'opacity-95'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-3 inline-flex justify-center ${
                        focused ? 'snes-cursor opacity-100' : 'opacity-0'
                      }`}
                    >
                      ▸
                    </span>
                    <span>{act.label}</span>
                    <span aria-hidden="true" className="w-3" />
                  </button>
                );
              })}
            </div>
          </div>
        </main>
      ) : (
        <main className="relative z-10 my-auto w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 overflow-y-auto tower-scroll max-h-[calc(100vh-120px)]">
          <div data-gp-window="1" className="relative snes-window-gold p-5 sm:p-6 md:p-7 space-y-5">
            <CornerRivets />

            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#2a3457] pb-4">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold snes-title-gold tracking-wide">
                  Select Hero
                </h2>
                <p className="text-xs sm:text-sm text-[#bcc5e0] mt-1">
                  Pick a class and difficulty. Difficulty locks once Floor 1 begins.
                </p>
              </div>
              <button
                data-gp-back="1"
                data-gp-ignore="1"
                onMouseEnter={() => onHoverSfx?.()}
                onClick={() => {
                  onClickSfx?.();
                  setView('title');
                }}
                className="snes-btn snes-btn-slate min-h-[40px] px-4 py-2 font-display text-[11px] tracking-wider whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f5c86b]"
              >
                ◂ Back
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left Column: 16-Bit Party Roster */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                {CLASS_ORDER.map((id) => {
                  const c = CLASSES[id];
                  const active = selected === id;
                  return (
                    <button
                      key={id}
                      onMouseEnter={() => onHoverSfx?.()}
                      onClick={() => {
                        onClickSfx?.();
                        setSelected(id);
                      }}
                      className={`relative flex items-center gap-4 p-3.5 text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f5c86b] ${
                        active
                          ? 'bg-gradient-to-b from-[#2b335c] to-[#191f3b] shadow-[inset_0_2px_0_rgba(255,226,154,0.28),0_0_0_2px_#f0c264,0_4px_0_#07060d]'
                          : 'bg-gradient-to-b from-[#171d36] to-[#0f1325] shadow-[inset_0_1px_0_rgba(160,184,255,0.12),0_0_0_2px_#2e385c] hover:from-[#1f2747] hover:to-[#141a30]'
                      }`}
                    >
                      <div
                        className={`w-16 h-16 snes-plate overflow-hidden flex items-center justify-center shrink-0 bg-gradient-to-t ${classAccent(id)}`}
                      >
                        <PixelPortrait portraitKey={id} size={64} alt={c.name} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {active && (
                            <span aria-hidden="true" className="snes-cursor text-[#f7cc6c] text-xs">
                              ▸
                            </span>
                          )}
                          <span
                            className={`font-display font-bold text-sm tracking-wide ${
                              active ? 'text-[#ffe6a3]' : 'text-[#eef2ff]'
                            }`}
                          >
                            {c.name}
                          </span>
                          {id === 'warrior' && <Shield className="w-3.5 h-3.5 text-[#f08b60] shrink-0" />}
                          {id === 'mage' && <Sparkles className="w-3.5 h-3.5 text-[#6eb3ff] shrink-0" />}
                          {id === 'rogue' && <Swords className="w-3.5 h-3.5 text-[#63d991] shrink-0" />}
                        </div>
                        <div className="text-xs text-[#c7d0eb] mt-0.5">{c.title}</div>
                        <div className="text-xs text-[#8f9bc0] mt-1 truncate">{c.playstyle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Selected Hero Dossier */}
              <div className="lg:col-span-7 flex flex-col justify-between snes-plate p-5 space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-24 h-24 snes-window-gold overflow-hidden flex items-center justify-center shrink-0 bg-gradient-to-t ${classAccent(selected)}`}
                    >
                      <PixelPortrait portraitKey={selected} size={88} alt={cls.name} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg sm:text-xl font-bold text-[#ffe5a1] tracking-wide drop-shadow-[0_2px_0_#07060d]">
                        {cls.name}
                      </h3>
                      <div className="text-xs text-[#9cb0e3] mt-0.5">{cls.title}</div>
                      <p className="text-xs sm:text-sm text-[#c5cee6] mt-1.5 max-w-md leading-relaxed">
                        {cls.description}
                      </p>
                    </div>
                  </div>

                  {/* Glossy 16-Bit Beveled Stat Bars */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 pt-1">
                    {statRows.map((row) => (
                      <div key={row.short} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-display text-[10px] tracking-wider text-[#bcc5e0]">
                            {row.short}
                          </span>
                          <span className="font-mono-tab font-semibold text-[#f3f6ff]">{row.val}</span>
                        </div>
                        <div className="h-3 bg-[#060812] p-[2px] shadow-[inset_0_1px_2px_rgba(0,0,0,0.85),0_0_0_1px_#323c5e]">
                          <div
                            className="h-full snes-bar-gloss transition-[width] duration-200"
                            style={{
                              width: `${Math.min(100, (row.val / row.max) * 100)}%`,
                              backgroundColor: row.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Abilities Showcase */}
                  <div className="pt-1 space-y-2">
                    <div className="font-display text-[10px] tracking-[0.14em] text-[#d9b266]">
                      Starting Abilities
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {cls.abilities.map((ab) => (
                        <div
                          key={ab.id}
                          className="flex items-center gap-3 bg-gradient-to-b from-[#171d36] to-[#0f1325] p-2.5 shadow-[inset_0_1px_0_rgba(160,184,255,0.14),0_0_0_1px_#323c5e]"
                        >
                          <div className="w-9 h-9 bg-[#080a16] flex items-center justify-center shrink-0 shadow-[0_0_0_1px_#43507d]">
                            <PixelSprite spriteKey={ab.iconKey} size={26} alt={ab.name} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#eef2ff] truncate">{ab.name}</div>
                            <div className="text-[11px] text-[#98a4c7] truncate">{ab.scalingLabel}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Difficulty Selector & Enter Action */}
                <div className="border-t-2 border-[#262f52] pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <div className="font-display text-[10px] tracking-[0.14em] text-[#d9b266]">
                      Difficulty
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {DIFF_ORDER.map((d) => {
                        const active = difficulty === d;
                        return (
                          <button
                            key={d}
                            onMouseEnter={() => onHoverSfx?.()}
                            onClick={() => {
                              onClickSfx?.();
                              setDifficulty(d);
                            }}
                            className={`snes-btn min-h-[40px] px-3.5 py-2 font-display text-[10px] tracking-wider whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f5c86b] ${
                              active ? 'snes-btn-gold font-bold' : 'snes-btn-slate'
                            }`}
                          >
                            {DIFFICULTY_MODS[d].name}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-[#9aa6c9]">{diff.desc}</p>
                  </div>

                  <button
                    data-gp-autofocus="1"
                    onMouseEnter={() => onHoverSfx?.()}
                    onClick={() => onStart(selected, difficulty)}
                    className="snes-btn snes-btn-gold min-h-[46px] px-6 py-3 font-display font-bold text-xs tracking-[0.1em] whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fff0b8]"
                  >
                    <span className="snes-cursor" aria-hidden="true">
                      ▸
                    </span>
                    Enter Floor 1
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      <div aria-hidden="true" className="h-4" />
    </div>
  );
}
