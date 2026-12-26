import { useEffect, useRef, useState } from 'react';
import { Compass, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { subscribeGamepad } from '../game/gamepad';
import type { HudSnapshot } from '../game/types';

interface FullMapModalProps {
  snap: HudSnapshot;
  drawMap: (canvas: HTMLCanvasElement) => { exploredPct: number };
  onClose: () => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

export function FullMapModal({ snap, drawMap, onClose }: FullMapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [exploredPct, setExploredPct] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const render = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const res = drawMap(cv);
      setExploredPct(res.exploredPct);
    };
    render();
    const timer = window.setInterval(render, 250);
    return () => window.clearInterval(timer);
  }, [drawMap, snap.floor, snap.floorCleared]);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  useEffect(() => {
    return subscribeGamepad((gp, dt) => {
      if (gp.ltHeld && gp.r3Held !== gp.l3Held) {
        const delta = (gp.r3Held ? 1.4 : -1.4) * Math.max(0.4, gp.lt) * dt;
        setZoom((z) => {
          const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z + delta));
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
        });
      }
      if (zoomRef.current > 1 && (gp.rMag > 0.1 || gp.lMag > 0.25)) {
        const dx = (gp.rMag > 0.1 ? gp.rx : gp.lx) * 420 * dt;
        const dy = (gp.rMag > 0.1 ? gp.ry : gp.ly) * 420 * dt;
        setPan((p) => ({
          x: Math.max(-600, Math.min(600, p.x - dx)),
          y: Math.max(-420, Math.min(420, p.y - dy)),
        }));
      }
    });
  }, []);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((z) => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((z + delta).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || zoom <= 1) return;
    setIsPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning || !panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setPan({
      x: Math.max(-600, Math.min(600, panStartRef.current.px + dx)),
      y: Math.max(-420, Math.min(420, panStartRef.current.py + dy)),
    });
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    panStartRef.current = null;
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const completedGoals = snap.floorObjectives.filter((o) => o.completed).length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/88 p-2 sm:p-4"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="snes-window-gold w-full max-w-[1160px] h-[92vh] flex flex-col overflow-hidden bg-[#08070d]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#5e4d2d] bg-[#120f1e]/98 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 border border-[#6e5a34] bg-[#1d1729] flex items-center justify-center text-[#ffd262] shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#ffe29e] tracking-wide flex items-center gap-2 truncate">
                Floor {snap.floor} — {snap.floorName}
                <span className="text-[10px] font-mono-tab font-normal px-2 py-0.5 border border-[#4a3e28] bg-[#1c172b] text-[#72d4ff] shrink-0">
                  {exploredPct}% Explored
                </span>
              </h2>
              <p className="text-[10px] font-mono-tab text-[#a59eb5] mt-0.5 truncate">
                {snap.floorCleared
                  ? 'Portal Unlocked — Head to the cyan Stairs marker'
                  : `Objectives: ${completedGoals}/${snap.floorObjectives.length} · ${snap.enemiesRemaining} foes remaining`}
                {' · '}
                {snap.activeInputDevice === 'gamepad' ? (
                  <>Press <span className="text-[#ffe29e]">B</span> or <span className="text-[#ffe29e]">{snap.gamepadKind === 'playstation' ? 'Share' : 'View'}</span> to return</>
                ) : (
                  <>Press <span className="text-[#ffe29e]">M</span> or <span className="text-[#ffe29e]">Esc</span> to return</>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - 0.5).toFixed(2))))}
              className="w-7 h-7 flex items-center justify-center bg-[#181426] border border-[#463b5c] text-[#ffe29e] hover:border-[#f2c15a] cursor-pointer"
              title="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-11 text-center text-[10px] font-mono-tab text-[#c9c0d8]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + 0.5).toFixed(2))))}
              className="w-7 h-7 flex items-center justify-center bg-[#181426] border border-[#463b5c] text-[#ffe29e] hover:border-[#f2c15a] cursor-pointer"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={resetView}
              className="w-7 h-7 flex items-center justify-center bg-[#181426] border border-[#463b5c] text-[#d9c18a] hover:border-[#f2c15a] cursor-pointer"
              title="Fit full floor"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              data-gp-ignore="1"
              onClick={onClose}
              className="ml-1 p-1.5 text-[#c9c0d8] hover:text-white cursor-pointer"
              aria-label="Close map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Map Canvas Viewport */}
        <div
          className={`relative flex-1 overflow-hidden bg-[#050409] flex items-center justify-center select-none ${
            zoom > 1 ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
          }`}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <canvas
            ref={canvasRef}
            width={960}
            height={640}
            className="pixelated max-w-full max-h-full aspect-[220/140] w-auto h-full border border-[#2d263d] shadow-[0_0_40px_rgba(0,0,0,0.8)] bg-[#06050a]"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
              transition: isPanning ? 'none' : 'transform 100ms ease-out',
            }}
          />

          {/* Unexplored fog caption */}
          <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 bg-[#0b0913]/85 border border-[#312942] text-[10px] font-mono-tab text-[#9b93b3]">
            Unexplored regions stay shrouded in darkness until traversed
          </div>
        </div>

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t border-[#3b304d] bg-[#100d1a] text-[10px] font-mono-tab text-[#c8c1d8] shrink-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#fff9d6] border border-[#d99a3e] inline-block" />
              You
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#72d4ff] inline-block" />
              Stairs
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#5ec97e] inline-block" />
              Merchant
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#7af5ff] inline-block" />
              NPC
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#f2b84b] inline-block" />
              Chest
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#ff9b3d] inline-block" />
              Lever / Brazier
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#ff9b42] inline-block" />
              Campfire
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#c77dff] inline-block" />
              Puzzle
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#e04156] inline-block" />
              Foe
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#df69ff] inline-block" />
              Boss
            </span>
          </div>
          <span className="text-[#8e86a6]">
            {snap.activeInputDevice === 'gamepad'
              ? 'LT+RSB / LT+LSB Zoom · R-Stick Pan'
              : 'Scroll to zoom · Drag when zoomed'}
          </span>
        </div>
      </div>
    </div>
  );
}
