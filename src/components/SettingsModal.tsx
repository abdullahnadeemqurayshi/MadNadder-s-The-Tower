import { useState } from 'react';
import { Lock, X } from 'lucide-react';
import {
  DIFFICULTY_MODS,
  MAX_RESOLUTION_HEIGHT,
  MAX_RESOLUTION_WIDTH,
  MIN_RESOLUTION_HEIGHT,
  MIN_RESOLUTION_WIDTH,
  parseResolution,
  RESOLUTION_PRESETS,
} from '../game/constants';
import type { ColorBlindMode, DifficultyId, GraphicsQuality, KeyBindings, ResolutionMode, Settings } from '../game/types';

interface SettingsModalProps {
  settings: Settings;
  activeResolution?: { width: number; height: number };
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  isMidRun?: boolean;
  onSave: (next: Settings) => void;
  onClose: () => void;
  showReturnToMenu?: boolean;
  onReturnToMenu?: () => void;
}

type Tab = 'audio' | 'graphics' | 'camera' | 'gameplay';

export function SettingsModal({
  settings,
  activeResolution,
  isFullscreen = false,
  onToggleFullscreen,
  isMidRun = false,
  onSave,
  onClose,
  showReturnToMenu,
  onReturnToMenu,
}: SettingsModalProps) {
  const [tab, setTab] = useState<Tab>('audio');
  const [rebinding, setRebinding] = useState<keyof KeyBindings | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const initialCustom = parseResolution(settings.resolution);
  const [customW, setCustomW] = useState<string>(
    String(Math.max(MIN_RESOLUTION_WIDTH, initialCustom?.width ?? activeResolution?.width ?? 1920))
  );
  const [customH, setCustomH] = useState<string>(
    String(Math.max(MIN_RESOLUTION_HEIGHT, initialCustom?.height ?? activeResolution?.height ?? 1080))
  );

  const patch = (partial: Partial<Settings>) => onSave({ ...settings, ...partial });
  const patchB = (partial: Partial<KeyBindings>) =>
    onSave({ ...settings, bindings: { ...settings.bindings, ...partial } });

  const selectPresetResolution = (id: ResolutionMode) => {
    const parsed = parseResolution(id);
    if (parsed) {
      setCustomW(String(parsed.width));
      setCustomH(String(parsed.height));
    }
    patch({ resolution: id });
  };

  const applyCustomResolution = () => {
    const w = Math.max(MIN_RESOLUTION_WIDTH, Math.min(MAX_RESOLUTION_WIDTH, Math.round(Number(customW) || MIN_RESOLUTION_WIDTH)));
    const h = Math.max(MIN_RESOLUTION_HEIGHT, Math.min(MAX_RESOLUTION_HEIGHT, Math.round(Number(customH) || MIN_RESOLUTION_HEIGHT)));
    setCustomW(String(w));
    setCustomH(String(h));
    patch({ resolution: `${w}x${h}` });
  };

  const captureKey = (field: keyof KeyBindings) => {
    setRebinding(field);
    const listener = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const k = e.key === ' ' ? ' ' : e.key.toLowerCase();
      patchB({ [field]: k } as Partial<KeyBindings>);
      setRebinding(null);
      window.removeEventListener('keydown', listener, true);
    };
    window.addEventListener('keydown', listener, true);
  };

  const keyLabel = (k: string) => (k === ' ' ? 'Space' : k.toUpperCase());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div data-gp-window="1" className="w-full max-w-2xl max-h-[90vh] bg-[#13111a] border border-[#342e45] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#262233]">
          <h2 className="font-display text-xl font-bold text-[#f6f1e6]">Settings</h2>
          <button data-gp-ignore="1" onClick={onClose} className="p-2 text-[#9b95aa] hover:text-[#f2eff7] cursor-pointer" aria-label="Close settings">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#262233] bg-[#100e16] px-4 overflow-x-auto">
          {(
            [
              { id: 'audio', label: 'Audio' },
              { id: 'graphics', label: 'Graphics' },
              { id: 'camera', label: 'Camera & Keys' },
              { id: 'gameplay', label: 'Gameplay' },
            ] as { id: Tab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-3 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'border-[#d99a3e] text-[#f2c166]'
                  : 'border-transparent text-[#9690a6] hover:text-[#e7e4ec]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto tower-scroll text-xs">
          {tab === 'audio' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-[#e7e4ec]">Mute All Audio</div>
                  <div className="text-[11px] text-[#8e889e]">Silence music and sound effects instantly</div>
                </div>
                <button
                  onClick={() => patch({ muted: !settings.muted })}
                  className={`px-3.5 py-1.5 border cursor-pointer ${
                    settings.muted
                      ? 'bg-[#361e24] border-[#8c3b4c] text-[#f29aa7]'
                      : 'bg-[#1b1824] border-[#342e45] text-[#d8d3e3]'
                  }`}
                >
                  {settings.muted ? 'Muted' : 'Active'}
                </button>
              </div>

              {[
                { label: 'Master Volume', key: 'masterVol' as const, val: settings.masterVol },
                { label: 'Music Volume', key: 'musicVol' as const, val: settings.musicVol },
                { label: 'SFX Volume', key: 'sfxVol' as const, val: settings.sfxVol },
              ].map((s) => (
                <div key={s.key} className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#c7c2d4]">{s.label}</span>
                    <span className="font-mono-tab text-[#f2b84b]">{Math.round(s.val * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={s.val}
                    onChange={(e) => patch({ [s.key]: Number(e.target.value) })}
                    className="tower-range w-full"
                  />
                </div>
              ))}

              <div className="flex items-center justify-between pt-2 border-t border-[#242030]">
                <div>
                  <div className="font-medium text-[#e7e4ec]">Positional Sound Effects</div>
                  <div className="text-[11px] text-[#8e889e]">Stereo panning and distance falloff around your hero</div>
                </div>
                <button
                  onClick={() => patch({ spatialAudio: !settings.spatialAudio })}
                  className={`px-3.5 py-1.5 border cursor-pointer ${
                    settings.spatialAudio
                      ? 'bg-[#2a2114] border-[#d99a3e] text-[#f2c166]'
                      : 'bg-[#1b1824] border-[#342e45] text-[#9b95aa]'
                  }`}
                >
                  {settings.spatialAudio ? 'On' : 'Off'}
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#242030]">
                <div>
                  <div className="font-medium text-[#e7e4ec]">Sound Subtitles</div>
                  <div className="text-[11px] text-[#8e889e]">Display live captions for levers, chests, hits, and cues</div>
                </div>
                <button
                  onClick={() => patch({ subtitles: !settings.subtitles })}
                  className={`px-3.5 py-1.5 border cursor-pointer ${
                    settings.subtitles
                      ? 'bg-[#2a2114] border-[#d99a3e] text-[#f2c166]'
                      : 'bg-[#1b1824] border-[#342e45] text-[#9b95aa]'
                  }`}
                >
                  {settings.subtitles ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          )}

          {tab === 'graphics' && (
            <div className="space-y-4">
              {/* Display Mode: Windowed / Fullscreen */}
              {onToggleFullscreen && (
                <div className="flex items-center justify-between pb-3 border-b border-[#221e2c]">
                  <div>
                    <div className="font-medium text-[#e7e4ec]">Display Mode</div>
                    <div className="text-[11px] text-[#8e889e]">Toggle between windowed and true fullscreen</div>
                  </div>
                  <div className="flex gap-1 bg-[#181521] p-1 border border-[#2a2538]">
                    <button
                      onClick={() => isFullscreen && onToggleFullscreen()}
                      className={`px-3 py-1 text-[11px] cursor-pointer transition-colors ${
                        !isFullscreen ? 'bg-[#d99a3e] text-[#110d08] font-semibold' : 'text-[#9b95aa] hover:text-[#e7e4ec]'
                      }`}
                    >
                      Windowed
                    </button>
                    <button
                      onClick={() => !isFullscreen && onToggleFullscreen()}
                      className={`px-3 py-1 text-[11px] cursor-pointer transition-colors ${
                        isFullscreen ? 'bg-[#d99a3e] text-[#110d08] font-semibold' : 'text-[#9b95aa] hover:text-[#e7e4ec]'
                      }`}
                    >
                      Fullscreen
                    </button>
                  </div>
                </div>
              )}

              {/* Display Resolution Selector (1080x1024 and above + Auto Native) */}
              <div className="space-y-2 pb-3 border-b border-[#221e2c]">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#e7e4ec]">Display Resolution</span>
                  <span className="font-mono-tab text-[11px] text-[#f2b84b]">
                    {activeResolution ? `${activeResolution.width} × ${activeResolution.height}` : settings.resolution}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 bg-[#181521] p-1.5 border border-[#2a2538]">
                  {RESOLUTION_PRESETS.map((res) => {
                    const active = settings.resolution === res.id;
                    return (
                      <button
                        key={res.id}
                        onClick={() => selectPresetResolution(res.id)}
                        className={`px-2.5 py-1.5 text-left cursor-pointer transition-colors border ${
                          active
                            ? 'bg-[#d99a3e] border-[#f2c166] text-[#110d08] font-semibold'
                            : 'bg-[#12101a] border-[#262134] text-[#c7c2d4] hover:border-[#4b4263] hover:text-[#f6f1e6]'
                        }`}
                      >
                        <div className="font-mono-tab text-[11px] leading-tight">{res.label}</div>
                        <div className={`text-[10px] leading-tight mt-0.5 ${active ? 'text-[#2b1d0a]' : 'text-[#847d96]'}`}>
                          {res.tag}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Resolution >= 1080x1024 */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] text-[#a7a0b8]">Custom (≥ 1080×1024):</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={MIN_RESOLUTION_WIDTH}
                      max={MAX_RESOLUTION_WIDTH}
                      step={1}
                      value={customW}
                      onChange={(e) => setCustomW(e.target.value)}
                      aria-label="Custom resolution width"
                      className="w-20 px-2 py-1 bg-[#181521] border border-[#2a2538] text-[#f2eff7] font-mono-tab text-[11px] focus:outline-none focus:border-[#d99a3e]"
                    />
                    <span className="text-[#8a8399]">×</span>
                    <input
                      type="number"
                      min={MIN_RESOLUTION_HEIGHT}
                      max={MAX_RESOLUTION_HEIGHT}
                      step={1}
                      value={customH}
                      onChange={(e) => setCustomH(e.target.value)}
                      aria-label="Custom resolution height"
                      className="w-20 px-2 py-1 bg-[#181521] border border-[#2a2538] text-[#f2eff7] font-mono-tab text-[11px] focus:outline-none focus:border-[#d99a3e]"
                    />
                    <button
                      onClick={applyCustomResolution}
                      className="px-3 py-1 bg-[#2a2114] border border-[#d99a3e] text-[#f2c166] hover:bg-[#3a2d1b] text-[11px] font-medium cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-[#8a8399]">
                  Supports 1080×1024 through 4K UHD and custom ultrawide resolutions with crisp square pixels.
                </p>
              </div>

              {/* Quality Preset Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#e7e4ec]">Quality Preset</span>
                  <span className="font-mono-tab text-[11px] uppercase text-[#f2b84b]">{settings.quality}</span>
                </div>
                <div className="grid grid-cols-5 gap-1 bg-[#181521] p-1 border border-[#2a2538]">
                  {(['potato', 'low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => patch({ quality: q })}
                      className={`py-1.5 text-[11px] capitalize cursor-pointer transition-colors ${
                        settings.quality === q
                          ? 'bg-[#d99a3e] text-[#110d08] font-semibold'
                          : 'text-[#9b95aa] hover:text-[#e7e4ec]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#8a8399]">
                  Controls lighting bloom, wall shadows, floor details, dust motes, decals, and burst density.
                </p>
              </div>

              {/* Brightness Slider */}
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#c7c2d4]">Brightness</span>
                  <span className="font-mono-tab text-[#f2b84b]">{Math.round(settings.brightness * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.5}
                  step={0.05}
                  value={settings.brightness}
                  onChange={(e) => patch({ brightness: Number(e.target.value) })}
                  className="tower-range w-full"
                />
              </div>

              {/* Color Blindness Support */}
              <div className="space-y-1.5 pt-2 border-t border-[#221e2c]">
                <div className="font-medium text-[#e7e4ec]">Color Blindness Mode</div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 bg-[#181521] p-1 border border-[#2a2538]">
                  {(
                    [
                      ['off', 'Off'],
                      ['protanopia', 'Protan'],
                      ['deuteranopia', 'Deutan'],
                      ['tritanopia', 'Tritan'],
                      ['high_contrast', 'Contrast'],
                    ] as [ColorBlindMode, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      onClick={() => patch({ colorBlind: mode })}
                      className={`py-1.5 text-[11px] cursor-pointer transition-colors ${
                        settings.colorBlind === mode
                          ? 'bg-[#d99a3e] text-[#110d08] font-semibold'
                          : 'text-[#9b95aa] hover:text-[#e7e4ec]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#8a8399]">
                  Applies optical color correction and pairs all item rarities with distinct symbols (• ◆ ★ ✦ ♛).
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#221e2c]">
                <div className="flex justify-between">
                  <span className="text-[#c7c2d4]">Dungeon Vignette</span>
                  <span className="font-mono-tab text-[#f2b84b]">{Math.round(settings.vignette * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.vignette}
                  onChange={(e) => patch({ vignette: Number(e.target.value) })}
                  className="tower-range w-full"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-[#e7e4ec]">Particle Density</div>
                  <div className="text-[11px] text-[#8e889e]">Spell bursts, hit sparks, and torch embers</div>
                </div>
                <div className="flex gap-1 bg-[#181521] p-1 border border-[#2a2538]">
                  {(['low', 'medium', 'high'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => patch({ particles: lvl })}
                      className={`px-3 py-1 capitalize cursor-pointer ${
                        settings.particles === lvl ? 'bg-[#d99a3e] text-[#110d08]' : 'text-[#9b95aa]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {[
                { label: 'CRT Scanlines Overlay', desc: 'Subtle retro horizontal pixel lines', val: settings.scanlines, key: 'scanlines' as const },
                { label: 'Floating Damage Numbers', desc: 'Show crisp combat hit numbers on enemies', val: settings.damageNumbers, key: 'damageNumbers' as const },
                { label: 'Screen Shake', desc: 'Impact tremor on crits, blasts, and boss slams', val: settings.screenShake, key: 'screenShake' as const },
              ].map((t) => (
                <div key={t.key} className="flex items-center justify-between pt-2 border-t border-[#221e2c]">
                  <div>
                    <div className="font-medium text-[#e7e4ec]">{t.label}</div>
                    <div className="text-[11px] text-[#8e889e]">{t.desc}</div>
                  </div>
                  <button
                    onClick={() => patch({ [t.key]: !t.val })}
                    className={`px-3.5 py-1.5 border cursor-pointer ${
                      t.val
                        ? 'bg-[#2a2114] border-[#d99a3e] text-[#f2c166]'
                        : 'bg-[#1b1824] border-[#342e45] text-[#9b95aa]'
                    }`}
                  >
                    {t.val ? 'On' : 'Off'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'camera' && (
            <div className="space-y-5">
              {/* Direct implementation of attached Settings_UI snippet */}
              <div className="bg-[#0f0d15] border border-[#262233] p-4 space-y-4">
                <div className="font-display font-semibold text-sm text-[#f2c166]">Camera Controls</div>
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#c7c2d4]">Camera Pan Speed</span>
                    <span className="font-mono-tab text-[#f2b84b]">{settings.bindings.ps} px/s</span>
                  </div>
                  <input
                    type="range"
                    min={200}
                    max={900}
                    step={50}
                    value={settings.bindings.ps}
                    onChange={(e) => patchB({ ps: Number(e.target.value) })}
                    className="tower-range w-full"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#c7c2d4]">Smoothing</span>
                    <span className="font-mono-tab text-[#f2b84b]">{settings.bindings.sm}</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={20}
                    step={1}
                    value={settings.bindings.sm}
                    onChange={(e) => patchB({ sm: Number(e.target.value) })}
                    className="tower-range w-full"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div>
                    <div className="font-medium text-[#e7e4ec]">Edge Pan</div>
                    <div className="text-[11px] text-[#8e889e]">Softly pans as your cursor drifts near any side (in Free camera mode)</div>
                  </div>
                  <button
                    onClick={() => patchB({ ep: settings.bindings.ep ? 0 : 1 })}
                    className={`px-3.5 py-1.5 border cursor-pointer ${
                      settings.bindings.ep
                        ? 'bg-[#2a2114] border-[#d99a3e] text-[#f2c166]'
                        : 'bg-[#1b1824] border-[#342e45] text-[#9b95aa]'
                    }`}
                  >
                    Edge pan: {settings.bindings.ep ? 'on' : 'off'}
                  </button>
                </div>
                <p className="text-[11px] text-[#8a8399]">
                  Middle-drag to pan freely · Scroll wheel to zoom (0.6x–2.0x) · Right-click to move &amp; attack.
                </p>
              </div>

              <div className="space-y-2">
                <div className="font-medium text-[#c7c2d4]">Key Bindings (Click to remap)</div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['ability1', 'Ability 1'],
                      ['ability2', 'Ability 2'],
                      ['ability3', 'Ability 3'],
                      ['ability4', 'Ability 4'],
                      ['potion', 'Healing Flask'],
                      ['inventory', 'Inventory'],
                      ['skills', 'Skill Tree'],
                      ['quests', 'Quest Log'],
                      ['centerCam', 'Center Camera'],
                      ['followCam', 'Follow Camera'],
                    ] as [keyof KeyBindings, string][]
                  ).map(([field, label]) => (
                    <button
                      key={field}
                      onClick={() => captureKey(field)}
                      className="flex items-center justify-between px-3 py-2 bg-[#171421] border border-[#2a2538] hover:border-[#d99a3e] cursor-pointer"
                    >
                      <span className="text-[#aba4bc]">{label}</span>
                      <span className="font-mono-tab text-[#f2b84b]">
                        {rebinding === field ? 'Press key...' : keyLabel(String(settings.bindings[field]))}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'gameplay' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-medium text-[#e7e4ec]">Difficulty</div>
                  {isMidRun && (
                    <span className="flex items-center gap-1 text-[11px] text-[#f2b84b]">
                      <Lock className="w-3 h-3" />
                      Locked during run
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['apprentice', 'warden', 'torment'] as DifficultyId[]).map((d) => (
                    <button
                      key={d}
                      disabled={isMidRun}
                      onClick={() => !isMidRun && patch({ difficulty: d })}
                      className={`p-3 border text-left ${
                        isMidRun ? 'cursor-not-allowed opacity-65' : 'cursor-pointer'
                      } ${
                        settings.difficulty === d
                          ? 'bg-[#2a2114] border-[#d99a3e]'
                          : 'bg-[#171421] border-[#282436] hover:border-[#433c57]'
                      }`}
                    >
                      <div className="font-display font-bold text-xs text-[#f6f1e6]">
                        {DIFFICULTY_MODS[d].name}
                      </div>
                      <p className="text-[11px] text-[#9b95aa] mt-1 leading-snug">
                        {DIFFICULTY_MODS[d].desc}
                      </p>
                    </button>
                  ))}
                </div>
                {isMidRun && (
                  <p className="text-[11px] text-[#8a8399]">
                    Difficulty cannot be changed mid-run. Return to the Main Menu to start a new descent.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#242030]">
                <div>
                  <div className="font-medium text-[#e7e4ec]">Auto-Pickup Gold &amp; Flasks</div>
                  <div className="text-[11px] text-[#8e889e]">Automatically collect coins and potions when nearby</div>
                </div>
                <button
                  onClick={() => patch({ autoPickup: !settings.autoPickup })}
                  className={`px-3.5 py-1.5 border cursor-pointer ${
                    settings.autoPickup
                      ? 'bg-[#2a2114] border-[#d99a3e] text-[#f2c166]'
                      : 'bg-[#1b1824] border-[#342e45] text-[#9b95aa]'
                  }`}
                >
                  {settings.autoPickup ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-[#262233] bg-[#100e16] gap-2">
          <div>
            {showReturnToMenu && onReturnToMenu && (
              confirmExit ? (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setConfirmExit(false);
                      onReturnToMenu();
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-[#fff0f2] bg-[#8c2738] hover:bg-[#a83246] border border-[#e06575] cursor-pointer"
                  >
                    Confirm Exit to Menu
                  </button>
                  <button
                    onClick={() => setConfirmExit(false)}
                    className="px-3 py-2 text-xs text-[#aba4bc] hover:text-[#f2eff7] border border-[#342e45] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmExit(true)}
                  className="px-4 py-2 text-xs text-[#e0828f] hover:text-[#ffb3bd] border border-[#472a31] hover:bg-[#29171b] cursor-pointer"
                >
                  Main Menu
                </button>
              )
            )}
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#d99a3e] hover:bg-[#e5aa4e] text-[#110d08] text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
