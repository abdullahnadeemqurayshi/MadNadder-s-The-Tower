export type GamepadProfileKind = 'xbox' | 'playstation' | 'xinput' | 'generic';
export type InputDevice = 'kbm' | 'gamepad';

export type RumblePreset =
  | 'connect'
  | 'lightHit'
  | 'critHit'
  | 'kill'
  | 'bossKill'
  | 'castAbility'
  | 'dash'
  | 'playerHurt'
  | 'levelUp'
  | 'lootRare'
  | 'interact';

interface RumbleSpec {
  duration: number;
  weak: number;
  strong: number;
  priority: number;
}

const RUMBLE_PRESETS: Record<RumblePreset, RumbleSpec> = {
  connect: { duration: 90, weak: 0.35, strong: 0.25, priority: 1 },
  interact: { duration: 42, weak: 0.24, strong: 0.1, priority: 1 },
  lightHit: { duration: 48, weak: 0.3, strong: 0.14, priority: 2 },
  dash: { duration: 68, weak: 0.42, strong: 0.14, priority: 2 },
  lootRare: { duration: 75, weak: 0.34, strong: 0.2, priority: 2 },
  castAbility: { duration: 84, weak: 0.48, strong: 0.28, priority: 3 },
  kill: { duration: 96, weak: 0.56, strong: 0.42, priority: 3 },
  critHit: { duration: 120, weak: 0.72, strong: 0.62, priority: 4 },
  levelUp: { duration: 220, weak: 0.58, strong: 0.68, priority: 4 },
  playerHurt: { duration: 190, weak: 0.78, strong: 0.96, priority: 5 },
  bossKill: { duration: 440, weak: 0.95, strong: 1.0, priority: 6 },
};

export interface GamepadSample {
  connected: boolean;
  kind: GamepadProfileKind;
  label: string;
  lx: number; // smoothed radial-deadzoned left stick -1..1
  ly: number;
  lMag: number; // 0..1 curved magnitude
  rx: number; // smoothed radial-deadzoned right stick -1..1
  ry: number;
  rMag: number;
  lt: number; // 0..1 analog trigger (LT / L2)
  rt: number; // 0..1 analog trigger (RT / R2)
  ltHeld: boolean; // LT/L2 held > 0.3
  rtHeld: boolean; // RT/R2 held > 0.35
  l3Held: boolean; // LSB / L3 held (combo with LT to zoom out)
  l3Pressed: boolean; // LSB / L3 tap
  r3Held: boolean; // RSB / R3 held (combo with LT to zoom in)
  r3Pressed: boolean; // RSB / R3 tap
  attackHeld: boolean; // RT/R2 exclusively attacks during gameplay
  aPressed: boolean; // A / Cross (grab items, interact, menu confirm)
  bPressed: boolean; // B / Circle (ability 3 in play, back/close in menus)
  xPressed: boolean; // X / Square (ability 1 in play, backspace in keyboard)
  yPressed: boolean; // Y / Triangle (ability 2 in play, clear in keyboard)
  lbPressed: boolean; // LB / L1 (heal potion in play)
  rbPressed: boolean; // RB / R1 (ability 4 in play)
  ltPressed: boolean; // LT / L2 tap
  selectPressed: boolean; // View / Share / Back
  startPressed: boolean; // Menu / Options / Start
  dpadUpHeld: boolean;
  dpadDownHeld: boolean;
  dpadLeftHeld: boolean;
  dpadRightHeld: boolean;
  dpadUpPressed: boolean;
  dpadDownPressed: boolean;
  dpadLeftPressed: boolean;
  dpadRightPressed: boolean;
}

export const EMPTY_GAMEPAD_SAMPLE: GamepadSample = {
  connected: false,
  kind: 'generic',
  label: 'No Controller',
  lx: 0,
  ly: 0,
  lMag: 0,
  rx: 0,
  ry: 0,
  rMag: 0,
  lt: 0,
  rt: 0,
  ltHeld: false,
  rtHeld: false,
  l3Held: false,
  l3Pressed: false,
  r3Held: false,
  r3Pressed: false,
  attackHeld: false,
  aPressed: false,
  bPressed: false,
  xPressed: false,
  yPressed: false,
  lbPressed: false,
  rbPressed: false,
  ltPressed: false,
  selectPressed: false,
  startPressed: false,
  dpadUpHeld: false,
  dpadDownHeld: false,
  dpadLeftHeld: false,
  dpadRightHeld: false,
  dpadUpPressed: false,
  dpadDownPressed: false,
  dpadLeftPressed: false,
  dpadRightPressed: false,
};

type GamepadListener = (sample: GamepadSample, dt: number) => void;
const gpListeners = new Set<GamepadListener>();

export function subscribeGamepad(fn: GamepadListener): () => void {
  gpListeners.add(fn);
  return () => {
    gpListeners.delete(fn);
  };
}

export function emitGamepadSample(sample: GamepadSample, dt: number): void {
  for (const fn of gpListeners) fn(sample, dt);
}

/** Returns true only on real player controller input (ignoring idle/ghost connected sticks). */
export function hasGamepadActivity(gp: GamepadSample): boolean {
  return (
    gp.connected &&
    (gp.lMag > 0.14 ||
      gp.rMag > 0.14 ||
      gp.ltHeld ||
      gp.rtHeld ||
      gp.l3Held ||
      gp.r3Held ||
      gp.l3Pressed ||
      gp.r3Pressed ||
      gp.aPressed ||
      gp.bPressed ||
      gp.xPressed ||
      gp.yPressed ||
      gp.lbPressed ||
      gp.rbPressed ||
      gp.ltPressed ||
      gp.selectPressed ||
      gp.startPressed ||
      gp.dpadUpHeld ||
      gp.dpadDownHeld ||
      gp.dpadLeftHeld ||
      gp.dpadRightHeld)
  );
}

export function detectGamepadProfile(gp: Gamepad): { kind: GamepadProfileKind; label: string } {
  const id = (gp.id || '').toLowerCase();
  if (id.includes('dualsense') || id.includes('054c')) {
    if (id.includes('dualsense') || id.includes('0ce6')) {
      return { kind: 'playstation', label: 'DualSense' };
    }
    return { kind: 'playstation', label: 'DualShock' };
  }
  if (id.includes('playstation') || id.includes('sony') || id.includes('wireless controller')) {
    return { kind: 'playstation', label: 'PlayStation' };
  }
  if (id.includes('xbox') || id.includes('045e')) {
    return { kind: 'xbox', label: 'Xbox Controller' };
  }
  if (id.includes('xinput')) {
    return { kind: 'xinput', label: 'XInput Controller' };
  }
  return { kind: 'generic', label: 'Gamepad' };
}

function applyRadialStick(
  rawX: number,
  rawY: number,
  innerDead = 0.14,
  outerDead = 0.94,
  curve = 1.45,
): { x: number; y: number; mag: number } {
  const dist = Math.hypot(rawX, rawY);
  if (dist <= innerDead) return { x: 0, y: 0, mag: 0 };
  const norm = Math.min(1, (dist - innerDead) / (outerDead - innerDead));
  const curved = Math.pow(norm, curve);
  const scale = curved / dist;
  return { x: rawX * scale, y: rawY * scale, mag: curved };
}

export class GamepadManager {
  private prevBtns: boolean[] = [];
  private prevLt = false;
  private smoothL = { x: 0, y: 0 };
  private smoothR = { x: 0, y: 0 };
  private activeKind: GamepadProfileKind = 'generic';
  private activeLabel = 'Gamepad';
  private rumbleUntilMs = 0;
  private rumblePriority = 0;

  public get connectedKind(): GamepadProfileKind {
    return this.activeKind;
  }

  public get connectedLabel(): string {
    return this.activeLabel;
  }

  public findActive(): Gamepad | null {
    try {
      const gps = navigator.getGamepads?.() ?? [];
      for (const gp of gps) {
        if (gp && gp.connected) {
          const prof = detectGamepadProfile(gp);
          this.activeKind = prof.kind;
          this.activeLabel = prof.label;
          return gp;
        }
      }
    } catch {
      // ignore unavailable Gamepad API
    }
    return null;
  }

  public poll(dt: number): GamepadSample {
    const gp = this.findActive();
    if (!gp) {
      this.prevBtns = [];
      this.prevLt = false;
      this.smoothL.x = 0;
      this.smoothL.y = 0;
      this.smoothR.x = 0;
      this.smoothR.y = 0;
      return EMPTY_GAMEPAD_SAMPLE;
    }

    const prof = detectGamepadProfile(gp);
    const btn = (idx: number): boolean => !!gp.buttons[idx]?.pressed;
    const justPressed = (idx: number): boolean => btn(idx) && !this.prevBtns[idx];

    // Analog triggers (standard W3C layout works for XInput, Xbox, DualShock, DualSense)
    const lt = gp.buttons[6]?.value ?? (btn(6) ? 1 : 0);
    const rt = gp.buttons[7]?.value ?? (btn(7) ? 1 : 0);
    const ltHeld = lt > 0.3;
    const rtHeld = rt > 0.35;
    const ltPressed = ltHeld && !this.prevLt;
    this.prevLt = ltHeld;

    // Pure analog Left Stick (D-pad has dedicated menu/nav bindings so it never hijacks movement)
    const rawLx = gp.axes[0] ?? 0;
    const rawLy = gp.axes[1] ?? 0;
    const ls = applyRadialStick(rawLx, rawLy, 0.11, 0.96, 1.32);
    const lRate = ls.mag > 0 ? 19 : 30;
    const lLerp = 1 - Math.exp(-dt * lRate);
    this.smoothL.x += (ls.x - this.smoothL.x) * lLerp;
    this.smoothL.y += (ls.y - this.smoothL.y) * lLerp;
    if (Math.hypot(this.smoothL.x, this.smoothL.y) < 0.008 && ls.mag === 0) {
      this.smoothL.x = 0;
      this.smoothL.y = 0;
    }

    // Pure analog Right Stick for silky camera movement & aim direction
    const rawRx = gp.axes[2] ?? 0;
    const rawRy = gp.axes[3] ?? 0;
    const rs = applyRadialStick(rawRx, rawRy, 0.12, 0.96, 1.38);
    const rRate = rs.mag > 0 ? 16 : 26;
    const rLerp = 1 - Math.exp(-dt * rRate);
    this.smoothR.x += (rs.x - this.smoothR.x) * rLerp;
    this.smoothR.y += (rs.y - this.smoothR.y) * rLerp;
    if (Math.hypot(this.smoothR.x, this.smoothR.y) < 0.008 && rs.mag === 0) {
      this.smoothR.x = 0;
      this.smoothR.y = 0;
    }

    const sample: GamepadSample = {
      connected: true,
      kind: prof.kind,
      label: prof.label,
      lx: this.smoothL.x,
      ly: this.smoothL.y,
      lMag: Math.min(1, Math.hypot(this.smoothL.x, this.smoothL.y)),
      rx: this.smoothR.x,
      ry: this.smoothR.y,
      rMag: Math.min(1, Math.hypot(this.smoothR.x, this.smoothR.y)),
      lt,
      rt,
      ltHeld,
      rtHeld,
      l3Held: btn(10),
      l3Pressed: justPressed(10),
      r3Held: btn(11),
      r3Pressed: justPressed(11),
      attackHeld: rtHeld,
      aPressed: justPressed(0),
      bPressed: justPressed(1),
      xPressed: justPressed(2),
      yPressed: justPressed(3),
      lbPressed: justPressed(4),
      rbPressed: justPressed(5),
      ltPressed,
      selectPressed: justPressed(8),
      startPressed: justPressed(9),
      dpadUpHeld: btn(12),
      dpadDownHeld: btn(13),
      dpadLeftHeld: btn(14),
      dpadRightHeld: btn(15),
      dpadUpPressed: justPressed(12),
      dpadDownPressed: justPressed(13),
      dpadLeftPressed: justPressed(14),
      dpadRightPressed: justPressed(15),
    };

    this.prevBtns = gp.buttons.map((b) => !!b?.pressed);
    return sample;
  }

  public rumble(preset: RumblePreset, intensityMult = 1): void {
    const spec = RUMBLE_PRESETS[preset];
    const now = performance.now();
    // Don't interrupt a stronger ongoing rumble (e.g., playerHurt/bossKill) with a tiny tap
    if (now < this.rumbleUntilMs && spec.priority < this.rumblePriority) return;

    const gp = this.findActive();
    if (!gp) return;

    const weak = Math.max(0, Math.min(1, spec.weak * intensityMult));
    const strong = Math.max(0, Math.min(1, spec.strong * intensityMult));
    const duration = Math.round(spec.duration);

    this.rumbleUntilMs = now + duration * 0.72;
    this.rumblePriority = spec.priority;

    try {
      const actuator = (gp as Gamepad & {
        vibrationActuator?: {
          type?: string;
          playEffect?: (type: string, params: Record<string, number>) => Promise<unknown>;
        };
      }).vibrationActuator;

      if (actuator?.playEffect) {
        void actuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration,
          weakMagnitude: weak,
          strongMagnitude: strong,
        });
        return;
      }

      const legacy = (gp as Gamepad & {
        hapticActuators?: { pulse?: (value: number, duration: number) => Promise<unknown> }[];
      }).hapticActuators;
      if (legacy && legacy[0]?.pulse) {
        void legacy[0].pulse(Math.max(weak, strong), duration);
      }
    } catch {
      // ignore controllers/browsers without haptic permission
    }
  }
}
