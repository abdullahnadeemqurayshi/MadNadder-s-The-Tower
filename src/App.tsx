/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { CampfireModal } from './components/CampfireModal';
import { CommandMenu } from './components/CommandMenu';
import { DialogueBox } from './components/DialogueBox';
import { FloorClearModal } from './components/FloorClearModal';
import { FullMapModal } from './components/FullMapModal';
import { HUD } from './components/HUD';
import { InventoryModal } from './components/InventoryModal';
import { ItemEncyclopediaModal } from './components/ItemEncyclopediaModal';
import { LoadingScreen } from './components/LoadingScreen';
import { MainMenu } from './components/MainMenu';
import { QuestModal } from './components/QuestModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { clearAllTooltips, ItemTooltipContent, TooltipShell } from './components/Tooltip';
import { INV_MAX, parseResolution } from './game/constants';
import { TowerEngine } from './game/engine';
import { subscribeGamepad } from './game/gamepad';
import {
  activateGamepadFocus,
  adjustFocusedRange,
  clearGamepadFocus,
  DirectionalRepeater,
  ensureGamepadFocus,
  getGamepadFocus,
  moveSpatialFocus,
} from './game/gamepadNav';
import type { HudSnapshot } from './game/types';

type ActiveModal = 'none' | 'inventory' | 'skills' | 'quests' | 'shop' | 'settings' | 'command' | 'encyclopedia' | 'map';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniMapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<TowerEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [modal, setModal] = useState<ActiveModal>('none');
  const [skillsTab, setSkillsTab] = useState<'web' | 'stats'>('web');
  const [hasSave, setHasSave] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? Boolean(document.fullscreenElement || (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement)
      : false
  );

  useEffect(() => {
    const syncFs = () => {
      const doc = document as unknown as { fullscreenElement?: Element; webkitFullscreenElement?: Element };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const toggleFullscreen = async () => {
    const doc = document as unknown as {
      fullscreenElement?: Element;
      webkitFullscreenElement?: Element;
      exitFullscreen?: () => Promise<void>;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const rootEl = document.documentElement as unknown as {
      requestFullscreen?: () => Promise<void>;
      webkitRequestFullscreen?: () => Promise<void>;
    };
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else if (rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
      } else if (rootEl.webkitRequestFullscreen) {
        await rootEl.webkitRequestFullscreen();
      } else {
        engineRef.current?.showToast('Fullscreen not supported in this browser/embed — press F11', '#f2b84b', 'warn');
      }
    } catch {
      engineRef.current?.showToast('Fullscreen blocked by embed frame — open app directly or press F11', '#f2b84b', 'warn');
    }
  };

  // Initialize game engine once
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const engine = new TowerEngine(cv, (next) => {
      setSnap(next);
    });
    engine.onOpenShop = () => {
      setModal('shop');
      engine.setMode('paused');
    };
    engine.onGamepadAction = (action) => {
      if (action === 'close') {
        setModal((cur) => {
          if (cur !== 'none') {
            engine.setMode('play');
            return 'none';
          }
          return cur;
        });
      } else if (action === 'command') {
        setModal((cur) => {
          if (cur === 'command') {
            engine.setMode('play');
            return 'none';
          }
          engine.setMode('paused');
          return 'command';
        });
      } else if (action === 'settings' || action === 'pause') {
        setModal((cur) => {
          if (cur === 'settings') {
            engine.setMode('play');
            return 'none';
          }
          if (action === 'pause' && cur !== 'none') {
            engine.setMode('play');
            return 'none';
          }
          engine.setMode('paused');
          return 'settings';
        });
      } else if (action === 'inventory' || action === 'skills' || action === 'quests' || action === 'map') {
        setModal((cur) => {
          if (cur === action) {
            engine.setMode('play');
            return 'none';
          }
          engine.setMode('paused');
          return action;
        });
      }
    };
    engineRef.current = engine;
    setHasSave(engine.hasSavedRun());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Attach mini-map canvas whenever HUD mounts/updates
  useEffect(() => {
    engineRef.current?.setMiniMapCanvas(miniMapRef.current);
  }, [snap?.mode]);

  // Seamlessly switch back to keyboard/mouse on any real key, click, wheel, or deliberate mouse move
  useEffect(() => {
    let lastX = -1;
    let lastY = -1;
    const switchToKbm = () => {
      clearGamepadFocus();
      engineRef.current?.setInputDevice('kbm');
    };
    const onPointerMove = (e: PointerEvent) => {
      if (lastX < 0 || lastY < 0) {
        lastX = e.clientX;
        lastY = e.clientY;
        return;
      }
      if (Math.hypot(e.clientX - lastX, e.clientY - lastY) >= 6) {
        lastX = e.clientX;
        lastY = e.clientY;
        switchToKbm();
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', switchToKbm, { passive: true });
    window.addEventListener('wheel', switchToKbm, { passive: true });
    window.addEventListener('keydown', switchToKbm, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', switchToKbm);
      window.removeEventListener('wheel', switchToKbm);
      window.removeEventListener('keydown', switchToKbm);
    };
  }, []);

  // Universal controller navigation across Main Menu, all modals, Floor Clear, Victory, Game Over
  const modalRef = useRef<ActiveModal>(modal);
  const modeRef = useRef<HudSnapshot['mode'] | undefined>(snap?.mode);
  const snapRef = useRef<HudSnapshot | null>(snap);
  modalRef.current = modal;
  modeRef.current = snap?.mode;
  snapRef.current = snap;

  // Prevent browser back/forward side-buttons (button 3/4), Alt+Arrow navigation, or history popstate from unloading an active run
  useEffect(() => {
    try {
      window.history.replaceState({ towerGuard: true }, '', window.location.href);
      window.history.pushState({ towerGuard: true }, '', window.location.href);
    } catch {
      // ignore sandboxed history restrictions
    }

    const blockNavButtons = (e: MouseEvent) => {
      if (e.button >= 3) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onPopState = () => {
      const md = modeRef.current;
      if (md && md !== 'menu') {
        try {
          window.history.pushState({ towerGuard: true }, '', window.location.href);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('mousedown', blockNavButtons, { capture: true });
    window.addEventListener('mouseup', blockNavButtons, { capture: true });
    window.addEventListener('auxclick', blockNavButtons, { capture: true });
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('mousedown', blockNavButtons, { capture: true });
      window.removeEventListener('mouseup', blockNavButtons, { capture: true });
      window.removeEventListener('auxclick', blockNavButtons, { capture: true });
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  useEffect(() => {
    const repeater = new DirectionalRepeater();

    const findActiveRoot = (): HTMLElement | null => {
      const m = modalRef.current;
      const md = modeRef.current;
      if (m !== 'none') {
        const overlays = Array.from(document.querySelectorAll<HTMLElement>('.fixed.inset-0.z-40, .fixed.inset-0.z-50'));
        if (overlays.length > 0) return overlays[overlays.length - 1];
      }
      if (md === 'menu') {
        return document.querySelector<HTMLElement>('.fixed.inset-0.z-20');
      }
      if (document.querySelector('[data-campfire-modal="1"]')) {
        return document.querySelector<HTMLElement>('[data-campfire-modal="1"]');
      }
      if (md === 'floorClear' || md === 'gameOver' || md === 'victory') {
        const overlays = Array.from(
          document.querySelectorAll<HTMLElement>('.fixed.inset-0.z-30, .fixed.inset-0.z-40, .fixed.inset-0.z-50')
        );
        if (overlays.length > 0) return overlays[overlays.length - 1];
      }
      return null;
    };

    const unsub = subscribeGamepad((gp, dt) => {
      const eng = engineRef.current;
      if (!eng) return;
      const m = modalRef.current;
      const md = modeRef.current;

      // Active gameplay (no modal) is handled directly inside engine.ts
      if (md === 'play' && m === 'none') {
        clearGamepadFocus();
        repeater.reset();
        return;
      }

      // CommandMenu manages its own dedicated controller + on-screen keyboard handler
      if (m === 'command') {
        repeater.reset();
        return;
      }

      // LT + D-pad Up toggles Command Menu from any open modal/pause/screen during a run
      if (gp.ltHeld && gp.dpadUpPressed && md !== 'menu') {
        eng.rumbleUi('interact');
        eng.playMenuClick();
        setModal('command');
        if (md === 'play') eng.setMode('paused');
        return;
      }

      // Global B / Back / Close inside menus & modals
      if (gp.bPressed) {
        if (m !== 'none') {
          eng.rumbleUi('interact');
          eng.playMenuClick();
          setModal('none');
          if (md === 'paused') eng.setMode('play');
          clearGamepadFocus();
          return;
        }
        if (document.querySelector('[data-campfire-modal="1"]')) {
          eng.rumbleUi('interact');
          eng.cancelCampfireSave();
          clearGamepadFocus();
          return;
        }
        if (md === 'menu' || md === 'victory' || md === 'gameOver') {
          const backBtn = document.querySelector<HTMLElement>('[data-gp-back="1"]');
          if (backBtn) {
            eng.rumbleUi('interact');
            eng.playMenuClick();
            backBtn.click();
          }
          return;
        }
      }

      // Start closes active modal, or opens Settings from Main Menu
      if (gp.startPressed) {
        eng.rumbleUi('interact');
        eng.playMenuClick();
        if (m !== 'none') {
          setModal('none');
          if (md === 'paused') eng.setMode('play');
          clearGamepadFocus();
        } else if (md === 'menu') {
          setModal('settings');
        }
        return;
      }

      // Select toggles Full Map off when viewing map
      if (gp.selectPressed && m === 'map') {
        eng.rumbleUi('interact');
        eng.playMenuClick();
        setModal('none');
        if (md === 'paused') eng.setMode('play');
        clearGamepadFocus();
        return;
      }

      // Skill Tree X button triggers refund on the currently focused node
      if (gp.xPressed && m === 'skills') {
        const cur = getGamepadFocus();
        if (cur && cur.dataset.node === '1') {
          eng.rumbleUi('interact');
          cur.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
          return;
        }
      }

      const root = findActiveRoot();
      if (!root) return;

      // Full Map uses sticks for zoom/pan — only button focus on D-pad if desired
      const dir = m === 'map'
        ? gp.dpadUpPressed ? 'up' : gp.dpadDownPressed ? 'down' : gp.dpadLeftPressed ? 'left' : gp.dpadRightPressed ? 'right' : null
        : repeater.step(gp, dt);

      if (dir) {
        if ((dir === 'left' || dir === 'right') && adjustFocusedRange(dir === 'right' ? 1 : -1)) {
          eng.rumbleUi('interact');
          return;
        }
        moveSpatialFocus(root, dir);
        eng.playMenuMove();
        eng.rumbleUi('interact');
      }

      if (gp.aPressed) {
        const cur = ensureGamepadFocus(root);
        if (cur) {
          eng.playMenuClick();
          eng.rumbleUi('interact');
          activateGamepadFocus();
        }
      }
    });

    return unsub;
  }, []);

  // Auto-focus first control whenever switching modals/screens while actively using a controller
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || eng.getInputDevice() !== 'gamepad') return;
    if (snap?.mode === 'play' && modal === 'none') return;
    if (modal === 'command') return;
    const id = window.setTimeout(() => {
      const root =
        modal !== 'none'
          ? Array.from(document.querySelectorAll<HTMLElement>('.fixed.inset-0.z-40, .fixed.inset-0.z-50')).pop() ?? null
          : snap?.mode === 'menu'
          ? document.querySelector<HTMLElement>('.fixed.inset-0.z-20')
          : Array.from(
              document.querySelectorAll<HTMLElement>('.fixed.inset-0.z-30, .fixed.inset-0.z-40, .fixed.inset-0.z-50')
            ).pop() ?? null;
      ensureGamepadFocus(root);
    }, 50);
    return () => window.clearTimeout(id);
  }, [modal, snap?.mode, snap?.activeInputDevice]);

  // Global keyboard handler (uses refs so snapshot ticks never churn listeners)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      const curSnap = snapRef.current;
      const curModal = modalRef.current;
      if (!eng || !curSnap) return;
      const k = e.key.toLowerCase();

      const isEditable =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;

      // Block browser back/forward hotkeys (BrowserBack, Alt+Left/Right, Backspace outside text fields)
      if (
        e.key === 'BrowserBack' ||
        e.key === 'BrowserForward' ||
        (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) ||
        (e.key === 'Backspace' && !isEditable && curModal !== 'command')
      ) {
        e.preventDefault();
        return;
      }

      // Toggle Command Menu on backtick (`) when inside a run
      if (e.code === 'Backquote' || k === '`') {
        if (curSnap.mode === 'menu') return;
        e.preventDefault();
        if (curModal === 'command') {
          setModal('none');
          if (curSnap.mode === 'paused') eng.setMode('play');
        } else {
          setModal('command');
          if (curSnap.mode === 'play') eng.setMode('paused');
        }
        return;
      }

      // Prevent browser scrolling/help dialog for game camera keys
      if (k === ' ' || k === 'f1' || k.startsWith('arrow')) {
        e.preventDefault();
      }

      // Prevent Enter from re-clicking a previously focused HUD button while playing
      if (k === 'enter' && curSnap.mode === 'play' && curModal === 'none' && !curSnap.campfirePrompt) {
        const activeEl = document.activeElement;
        if (activeEl instanceof HTMLButtonElement) {
          e.preventDefault();
          activeEl.blur();
        }
      }

      // Campfire save confirmation keyboard controls
      if (curSnap.campfirePrompt) {
        if (k === 'escape') {
          e.preventDefault();
          eng.cancelCampfireSave();
        } else if (k === 'enter') {
          e.preventDefault();
          eng.confirmCampfireSave();
          setHasSave(eng.hasSavedRun());
        }
        return;
      }

      // Close modal or toggle pause on Escape
      if (k === 'escape') {
        if (curModal !== 'none') {
          setModal('none');
          if (curSnap.mode === 'paused') eng.setMode('play');
        } else if (curSnap.activeDialogue) {
          eng.closeDialogue();
        } else if (curSnap.mode === 'play') {
          setModal('settings');
          eng.setMode('paused');
        }
        return;
      }

      if (curSnap.mode === 'menu' || curSnap.mode === 'gameOver' || curSnap.mode === 'victory') return;
      if (curModal === 'command' || isEditable) return;

      const B = curSnap.settings.bindings;
      if (k === B.inventory) {
        if (curModal === 'inventory') {
          setModal('none');
          if (curSnap.mode === 'paused') eng.setMode('play');
        } else {
          setModal('inventory');
          if (curSnap.mode === 'play') eng.setMode('paused');
        }
        return;
      }
      if (k === B.skills) {
        if (curModal === 'skills') {
          setModal('none');
          if (curSnap.mode === 'paused') eng.setMode('play');
        } else {
          setModal('skills');
          if (curSnap.mode === 'play') eng.setMode('paused');
        }
        return;
      }
      if (k === B.quests) {
        if (curModal === 'quests') {
          setModal('none');
          if (curSnap.mode === 'paused') eng.setMode('play');
        } else {
          setModal('quests');
          if (curSnap.mode === 'play') eng.setMode('paused');
        }
        return;
      }
      if (k === 'm') {
        if (curModal === 'map') {
          setModal('none');
          if (curSnap.mode === 'paused') eng.setMode('play');
        } else {
          setModal('map');
          if (curSnap.mode === 'play') eng.setMode('paused');
        }
        return;
      }

      if (curModal === 'none' && curSnap.mode === 'play') {
        if (k === 'c') {
          eng.cycleCompanionMode();
          return;
        }
        eng.handleKeyDown(k);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openModal = (target: ActiveModal) => {
    clearAllTooltips();
    if (target === 'skills') setSkillsTab('web');
    setModal(target);
    if (engineRef.current && snap?.mode === 'play') {
      engineRef.current.setMode('paused');
    }
  };

  const openStatsModal = () => {
    clearAllTooltips();
    setSkillsTab('stats');
    setModal('skills');
    if (engineRef.current && snap?.mode === 'play') {
      engineRef.current.setMode('paused');
    }
  };

  const closeModal = () => {
    clearAllTooltips();
    setModal('none');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (engineRef.current && snap?.mode === 'paused') {
      engineRef.current.setMode('play');
    }
  };

  const returnToMenu = () => {
    setModal('none');
    engineRef.current?.saveRun();
    setHasSave(engineRef.current?.hasSavedRun() ?? false);
    engineRef.current?.setMode('menu');
  };

  const cbMode = snap?.settings.colorBlind ?? 'off';
  const brightness = snap?.settings.brightness ?? 1.0;
  const filterParts: string[] = [];
  if (Math.abs(brightness - 1.0) > 0.001) filterParts.push(`brightness(${brightness})`);
  if (cbMode === 'protanopia') filterParts.push('url(#cb-protanopia)');
  else if (cbMode === 'deuteranopia') filterParts.push('url(#cb-deuteranopia)');
  else if (cbMode === 'tritanopia') filterParts.push('url(#cb-tritanopia)');
  else if (cbMode === 'high_contrast') filterParts.push('contrast(1.25) saturate(1.18)');
  const viewportFilter = filterParts.length > 0 ? filterParts.join(' ') : undefined;

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#06050a] flex items-center justify-center"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {/* Hidden SVG optical filters for color-blindness accessibility */}
      <svg className="absolute w-0 h-0 pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="cb-protanopia">
            <feColorMatrix
              type="matrix"
              values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="cb-deuteranopia">
            <feColorMatrix
              type="matrix"
              values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="cb-tritanopia">
            <feColorMatrix
              type="matrix"
              values="0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0"
            />
          </filter>
        </defs>
      </svg>

      {/* Dynamic aspect-preserving game viewport supporting 1080x1024 and higher */}
      <div
        className="relative w-full h-full flex items-center justify-center"
        style={viewportFilter ? { filter: viewportFilter } : undefined}
      >
        {(() => {
          const parsedRes = parseResolution(snap?.settings.resolution);
          const physW = typeof window !== 'undefined' ? Math.round(window.innerWidth * (window.devicePixelRatio || 1)) : 1920;
          const isSupersampling = Boolean(parsedRes && parsedRes.width > physW);
          const canvasStyle =
            snap?.mode === 'menu' || !parsedRes
              ? { width: '100vw', height: '100vh' }
              : {
                  width: `min(100vw, calc(100vh * ${parsedRes.width / parsedRes.height}))`,
                  height: `min(100vh, calc(100vw * ${parsedRes.height / parsedRes.width}))`,
                };
          return (
            <canvas
              ref={canvasRef}
              className={`${isSupersampling ? '' : 'pixelated '}block bg-[#09080c]`}
              style={canvasStyle}
              onContextMenu={(e) => e.preventDefault()}
            />
          );
        })()}
      </div>

      {/* Optional CRT Scanlines */}
      {snap?.settings.scanlines && <div className="scanlines fixed inset-0 z-[5]" />}

      {/* Main Menu */}
      {snap?.mode === 'menu' && (
        <MainMenu
          hasSave={hasSave}
          defaultDifficulty={snap.settings.difficulty}
          onStart={(classId, diff) => {
            setModal('none');
            engineRef.current?.startNewRun(classId, diff);
          }}
          onContinue={() => {
            setModal('none');
            engineRef.current?.continueRun();
          }}
          onOpenSettings={() => setModal('settings')}
          onHoverSfx={() => engineRef.current?.playMenuMove()}
          onClickSfx={() => engineRef.current?.playMenuClick()}
          inputDisabled={modal !== 'none'}
          activeInputDevice={snap.activeInputDevice}
          gamepadKind={snap.gamepadKind}
        />
      )}

      {/* Loading Screen (Preloads sprites, map tiles, terrain canvas & enemies for high FPS) */}
      {snap?.mode === 'loading' && snap.loadingState && (
        <LoadingScreen loading={snap.loadingState} />
      )}

      {/* Active Play / Paused HUD */}
      {snap && (snap.mode === 'play' || snap.mode === 'paused') && (
        <HUD
          snap={snap}
          miniMapRef={miniMapRef}
          onOpenInventory={() => openModal('inventory')}
          onOpenSkills={() => openModal('skills')}
          onOpenStats={openStatsModal}
          onOpenQuests={() => openModal('quests')}
          onOpenShop={() => openModal('shop')}
          onPause={() => openModal('settings')}
          onToggleMute={() => {
            engineRef.current?.saveSettings({ ...snap.settings, muted: !snap.settings.muted });
          }}
          onToggleFollow={() => engineRef.current?.toggleFollowCamera()}
          onCenterCamera={() => engineRef.current?.camCenter(0)}
          onCastAbility={(idx) => engineRef.current?.castAbility(idx)}
          onUsePotion={() => engineRef.current?.usePotion()}
          onAscend={() => engineRef.current?.openFloorClearSummary()}
          onCycleCompanionMode={() => engineRef.current?.cycleCompanionMode()}
          onOpenMap={() => openModal('map')}
          onInteractCampfire={() => engineRef.current?.interactCampfireNearby()}
          hideToast={modal !== 'none'}
        />
      )}

      {/* Active NPC Dialogue Box w/ 8-bit Repetitive Single-Word Speech SFX */}
      {snap?.mode === 'play' && modal === 'none' && snap.activeDialogue && (
        <DialogueBox
          dialogue={snap.activeDialogue}
          activeInputDevice={snap.activeInputDevice}
          onSpeakTick={(voice) => engineRef.current?.playNpcSpeak(voice)}
          onClose={() => engineRef.current?.closeDialogue()}
        />
      )}

      {/* Campfire Checkpoint & Save Confirmation Modal */}
      {snap?.campfirePrompt && modal === 'none' && (
        <div data-campfire-modal="1">
          <CampfireModal
            prompt={snap.campfirePrompt}
            onConfirm={() => {
              engineRef.current?.confirmCampfireSave();
              setHasSave(engineRef.current?.hasSavedRun() ?? false);
            }}
            onCancel={() => engineRef.current?.cancelCampfireSave()}
          />
        </div>
      )}

      {/* Ground Loot Hover Tooltip */}
      {snap?.mode === 'play' && modal === 'none' && snap.hoveredWorldItem && (
        <TooltipShell x={snap.hoveredWorldItem.screenX} y={snap.hoveredWorldItem.screenY}>
          <ItemTooltipContent
            item={snap.hoveredWorldItem.item}
            compareWith={snap.equipped[snap.hoveredWorldItem.item.slot]}
            classId={snap.classId}
          />
        </TooltipShell>
      )}

      {/* Floor Clear Sanctuary Screen */}
      {snap?.mode === 'floorClear' && modal === 'none' && (
        <FloorClearModal
          snap={snap}
          onOpenInventory={() => setModal('inventory')}
          onOpenSkills={() => setModal('skills')}
          onOpenShop={() => setModal('shop')}
          onAscend={() => {
            setModal('none');
            engineRef.current?.ascendNextFloor();
          }}
        />
      )}

      {/* Modals */}
      {snap && modal === 'inventory' && (
        <InventoryModal
          snap={snap}
          onClose={closeModal}
          onEquip={(id, preferredSlot) => engineRef.current?.equipItem(id, preferredSlot)}
          onUnequip={(slot) => engineRef.current?.unequipSlot(slot)}
          onUpgrade={(id, eq) => engineRef.current?.upgradeItem(id, eq)}
          onSalvage={(id) => engineRef.current?.salvageItem(id)}
          onDrop={(id) => engineRef.current?.dropItem(id)}
          onMoveItem={(from, to) => engineRef.current?.moveInventoryItem(from, to)}
          onImbueSocket={(itemId, eq, slotIdx, el) =>
            engineRef.current?.imbueWeaponSocket(itemId, eq, slotIdx, el)
          }
          onAllocateStat={(key) => engineRef.current?.allocateStat(key)}
        />
      )}

      {snap && modal === 'skills' && (
        <SkillTreeModal
          snap={snap}
          initialTab={skillsTab}
          onClose={closeModal}
          onAllocate={(id, treeId) => engineRef.current?.allocateSkill(id, treeId)}
          onAllocatePath={(ids, treeId) => engineRef.current?.allocateSkillPath(ids, treeId)}
          onRefund={(id, treeId) => engineRef.current?.refundSkill(id, treeId)}
          onRespec={(treeId) => engineRef.current?.respecSkills(treeId)}
          onEquipAbility={(abId, slotIdx, treeId) => engineRef.current?.equipAbilityToSlot(abId, slotIdx, treeId)}
          onSwapSlots={(from, to, treeId) => engineRef.current?.swapAbilitySlots(from, to, treeId)}
          onAllocateStat={(key) => engineRef.current?.allocateStat(key)}
          onRespecStats={() => engineRef.current?.respecStats()}
        />
      )}

      {snap && modal === 'quests' && (
        <QuestModal
          snap={snap}
          onClose={closeModal}
          onToggleTrack={(id) => engineRef.current?.toggleTrackQuest(id)}
          onClaim={(id) => engineRef.current?.claimQuestReward(id)}
        />
      )}

      {snap && modal === 'shop' && (
        <ShopModal
          snap={snap}
          onClose={closeModal}
          onBuy={(id) => engineRef.current?.buyShopItem(id)}
          onSell={(id) => engineRef.current?.salvageItem(id)}
          onReroll={() => engineRef.current?.rerollShop()}
        />
      )}

      {snap && modal === 'settings' && (
        <SettingsModal
          settings={snap.settings}
          activeResolution={snap.activeResolution}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          isMidRun={snap.mode !== 'menu'}
          onSave={(next) => engineRef.current?.saveSettings(next)}
          onClose={closeModal}
          showReturnToMenu={snap.mode !== 'menu'}
          onReturnToMenu={returnToMenu}
        />
      )}

      {snap && modal === 'map' && (
        <FullMapModal
          snap={snap}
          drawMap={(cv) => engineRef.current?.drawFullMap(cv) ?? { exploredPct: 0 }}
          onClose={closeModal}
        />
      )}

      {snap && modal === 'command' && (
        <CommandMenu
          godMode={Boolean(snap.godMode)}
          floor={snap.floor}
          maxFloors={snap.maxFloors}
          level={snap.level}
          gamepadConnected={snap.gamepadConnected}
          activeInputDevice={snap.activeInputDevice}
          onFeedback={() => {
            engineRef.current?.playMenuClick();
            engineRef.current?.rumbleUi('interact');
          }}
          onClose={closeModal}
          onOpenEncyclopedia={() => {
            engineRef.current?.playMenuClick();
            setModal('encyclopedia');
          }}
          onSkipFloor={() => {
            setModal('none');
            engineRef.current?.devSkipFloor();
          }}
          onToggleGodMode={() => engineRef.current?.devToggleGodMode()}
          onLevelUp={() => engineRef.current?.devLevelUp()}
        />
      )}

      {snap && modal === 'encyclopedia' && (
        <ItemEncyclopediaModal
          floor={snap.floor}
          inventoryCount={snap.inventory.length}
          inventoryMax={INV_MAX}
          onClose={closeModal}
          onBackToCommand={() => {
            engineRef.current?.playMenuClick();
            setModal('command');
          }}
          onAddItem={(item) => engineRef.current?.giveEncyclopediaItem(item) ?? false}
        />
      )}

      {/* Global high-z-index alert banner so warnings are always visible over open modals */}
      {snap?.toast && modal !== 'none' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] pointer-events-none max-w-[92vw]">
          <div
            key={snap.toast.id}
            role={snap.toast.kind === 'warn' ? 'alert' : 'status'}
            className={`px-4 py-2 text-xs font-medium shadow-2xl flex items-center gap-2 text-center ${
              snap.toast.kind === 'warn'
                ? 'bg-[#261217]/98 border-2 border-[#d9534f]'
                : 'bg-[#14111f]/96 border border-[#5a4f78]'
            }`}
            style={{ color: snap.toast.color }}
          >
            {snap.toast.kind === 'warn' && <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{snap.toast.text}</span>
          </div>
        </div>
      )}

      {/* Demo Completed / Victory Screen (Heilbrynn the Damned Defeated) */}
      {snap?.mode === 'victory' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/86 p-4">
          <div className="relative w-full max-w-lg bg-[#13101b] border-2 border-[#d99a3e] p-7 text-center space-y-6 shadow-2xl">
            <div className="space-y-2">
              <div className="text-[11px] font-mono-tab uppercase tracking-[0.28em] text-[#ffd262]">
                Heilbrynn the Damned Defeated
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#fff0c4] leading-tight">
                You Completed &ldquo;The Tower demo&rdquo;
              </h2>
              <p className="text-xs text-[#b7afc7] leading-relaxed">
                You conquered all ten floors and felled Heilbrynn the Damned. Starting a new run will regenerate every floor with a brand-new layout.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="bg-[#0d0b14] border border-[#2d273c] p-3">
                <div className="font-mono-tab text-base font-bold text-[#ffe29e]">{snap.floor}/{snap.maxFloors}</div>
                <div className="text-[10px] text-[#8e889e]">Floors</div>
              </div>
              <div className="bg-[#0d0b14] border border-[#2d273c] p-3">
                <div className="font-mono-tab text-base font-bold text-[#f2eff7]">{snap.totalKills}</div>
                <div className="text-[10px] text-[#8e889e]">Slain</div>
              </div>
              <div className="bg-[#0d0b14] border border-[#2d273c] p-3">
                <div className="font-mono-tab text-base font-bold text-[#f2b84b]">{snap.gold}g</div>
                <div className="text-[10px] text-[#8e889e]">Gold</div>
              </div>
              <div className="bg-[#0d0b14] border border-[#2d273c] p-3">
                <div className="font-mono-tab text-base font-bold text-[#72d4ff]">{formatTime(snap.runTimeSec)}</div>
                <div className="text-[10px] text-[#8e889e]">Time</div>
              </div>
            </div>
            <div className="flex gap-2.5">
              <button
                data-gp-back="1"
                onClick={() => {
                  setHasSave(false);
                  engineRef.current?.setMode('menu');
                }}
                className="flex-1 py-3 bg-[#1c1826] hover:bg-[#272136] border border-[#3c3452] text-xs font-medium text-[#e7e4ec] cursor-pointer"
              >
                Main Menu
              </button>
              <button
                onClick={() => engineRef.current?.startNewRun(snap.classId, snap.settings.difficulty)}
                className="flex-1 py-3 bg-[#d99a3e] hover:bg-[#ebb052] text-[#110d08] font-display font-bold uppercase tracking-wider text-xs cursor-pointer"
              >
                New Run
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Screen */}
      {snap?.mode === 'gameOver' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-4">
          <div className="w-full max-w-md bg-[#140f13] border border-[#6e2f3a] p-7 text-center space-y-6">
            <div className="space-y-1.5">
              <div className="text-[11px] uppercase tracking-[0.25em] text-[#e06575]">
                Ascent Ended
              </div>
              <h2 className="font-display text-3xl font-bold text-[#f6f1e6]">You Fell</h2>
              <p className="text-xs text-[#a59eb5]">
                Defeated on Floor {snap.floor} — {snap.floorName}.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-[#0e0a0d] border border-[#2d1e24] p-3">
                <div className="font-mono-tab text-base font-bold text-[#f2eff7]">F{snap.floor}</div>
                <div className="text-[10px] text-[#8e889e]">Reached</div>
              </div>
              <div className="bg-[#0e0a0d] border border-[#2d1e24] p-3">
                <div className="font-mono-tab text-base font-bold text-[#e06575]">{snap.totalKills}</div>
                <div className="text-[10px] text-[#8e889e]">Slain</div>
              </div>
              <div className="bg-[#0e0a0d] border border-[#2d1e24] p-3">
                <div className="font-mono-tab text-base font-bold text-[#f2b84b]">{snap.lootFoundCount}</div>
                <div className="text-[10px] text-[#8e889e]">Relics</div>
              </div>
            </div>
            <div className="space-y-2.5">
              {snap.hasCheckpoint && (
                <button
                  onClick={() => engineRef.current?.respawnAtCheckpoint()}
                  className="w-full py-3 bg-[#ff9b42] hover:bg-[#ffad5e] text-[#140d07] font-display font-bold uppercase tracking-wider text-xs cursor-pointer"
                >
                  Respawn at Campfire{snap.checkpointFloor ? ` (Floor ${snap.checkpointFloor})` : ''}
                </button>
              )}
              <div className="flex gap-2.5">
                <button
                  data-gp-back="1"
                  onClick={() => {
                    setHasSave(engineRef.current?.hasSavedRun() ?? false);
                    engineRef.current?.setMode('menu');
                  }}
                  className="flex-1 py-3 bg-[#1c161c] border border-[#3a2a33] text-xs font-medium text-[#e7e4ec] cursor-pointer"
                >
                  Main Menu
                </button>
                <button
                  onClick={() => engineRef.current?.startNewRun(snap.classId, snap.settings.difficulty)}
                  className={`flex-1 py-3 font-display font-bold uppercase tracking-wider text-xs cursor-pointer ${
                    snap.hasCheckpoint
                      ? 'bg-[#2a1f20] hover:bg-[#382829] border border-[#6b4630] text-[#f2d0a0]'
                      : 'bg-[#d99a3e] hover:bg-[#e5aa4e] text-[#110d08]'
                  }`}
                >
                  Retry Run
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
