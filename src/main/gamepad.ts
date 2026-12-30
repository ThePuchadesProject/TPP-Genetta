import fs from 'fs';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  type ControllerStyle,
  type DetectedGamepadInfo,
  type GamepadSettings,
  type GamepadUiAction,
  type LogicalButton,
} from '../shared/types.js';

export type GamepadWebButton =
  | 'click'
  | 'back'
  | 'play-pause'
  | 'toggle-panel'
  | 'prev-tab'
  | 'next-tab'
  | 'home'
  | 'fullscreen'
  | 'toggle-pip'
  | 'dpad-up'
  | 'dpad-down'
  | 'dpad-left'
  | 'dpad-right';

export interface LinuxGamepadCallbacks {
  isWebActive: () => boolean;
  onUiAction: (action: GamepadUiAction) => void;
  onWebMove: (dx: number, dy: number) => void;
  onWebScroll: (dy: number) => void;
  onWebButton: (btn: GamepadWebButton) => void;
  onLogicalButton: (button: LogicalButton, info: DetectedGamepadInfo) => void;
}

interface ControllerProfile {
  name: 'xbox' | 'playstation' | 'nintendo';
  buttonToLogical: Record<number, LogicalButton>;
  axes: {
    lx: number;
    ly: number;
    rx: number;
    ry: number;
    dpadX: number;
    dpadY: number;
  };
}

interface DeviceSlot {
  index: number;
  deviceName: string;
  style: ControllerStyle;
  profile: ControllerProfile;
  fd: number;
  leftover: Buffer;
  axes: Map<number, number>;
}

const XBOX_PROFILE: ControllerProfile = {
  name: 'xbox',
  buttonToLogical: {
    0: 'a',
    1: 'b',
    2: 'x',
    3: 'y',
    4: 'lb',
    5: 'rb',
    6: 'view',
    7: 'menu',
    9: 'l3',
    10: 'r3',
  },
  axes: {
    lx: 0,
    ly: 1,
    rx: 3,
    ry: 4,
    dpadX: 6,
    dpadY: 7,
  },
};

const PLAYSTATION_PROFILE: ControllerProfile = {
  name: 'playstation',
  buttonToLogical: {
    0: 'a', // Cross
    1: 'b', // Circle
    2: 'y', // Triangle (hid-playstation BTN_NORTH)
    3: 'x', // Square (hid-playstation BTN_WEST)
    4: 'lb', // L1
    5: 'rb', // R1
    8: 'view', // Share / Create
    9: 'menu', // Options
    11: 'l3',
    12: 'r3',
  },
  axes: {
    lx: 0,
    ly: 1,
    rx: 3,
    ry: 4,
    dpadX: 6,
    dpadY: 7,
  },
};

const NINTENDO_PROFILE: ControllerProfile = {
  name: 'nintendo',
  buttonToLogical: {
    0: 'b', // B
    1: 'a', // A
    2: 'x', // Y
    3: 'y', // X
    4: 'lb', // L
    5: 'rb', // R
    8: 'view', // Minus
    9: 'menu', // Plus
    10: 'l3',
    11: 'r3',
  },
  axes: {
    lx: 0,
    ly: 1,
    rx: 2,
    ry: 3,
    dpadX: 4,
    dpadY: 5,
  },
};

const JS_EVENT_BUTTON = 0x01;
const JS_EVENT_AXIS = 0x02;
const JS_EVENT_INIT = 0x80;
const EVENT_SIZE = 8;

const MAX_DEVICES = 4;
const STICK_DEADZONE = 0.22;
const SCROLL_DEADZONE = 0.25;
const UI_DIR_THRESHOLD = 0.55;
const REPEAT_DELAY_MS = 320;
const REPEAT_INTERVAL_MS = 120;
const BASE_CURSOR_SPEED = 16;
const MAX_SCROLL_SPEED = 42;
const SCAN_INTERVAL_MS = 3000;

function detectDevice(
  jsIndex: number,
  isSteamOS: boolean,
): { profile: ControllerProfile; style: ControllerStyle; deviceName: string } {
  let deviceName = 'Controller';
  try {
    deviceName = fs
      .readFileSync(`/sys/class/input/js${jsIndex}/device/name`, 'utf-8')
      .trim();
  } catch {
    // Use default label
  }

  if (/sony|dualsense|dualshock|wireless controller|ps[45]/i.test(deviceName)) {
    return { profile: PLAYSTATION_PROFILE, style: 'playstation', deviceName };
  }
  if (/nintendo|pro controller|joy-con/i.test(deviceName)) {
    return { profile: NINTENDO_PROFILE, style: 'nintendo', deviceName };
  }
  if (/steam|valve|neptune/i.test(deviceName) || isSteamOS) {
    return { profile: XBOX_PROFILE, style: 'steamdeck', deviceName };
  }
  return { profile: XBOX_PROFILE, style: 'xbox', deviceName };
}

export class LinuxGamepad {
  private readonly callbacks: LinuxGamepadCallbacks;
  private readonly isSteamOS: boolean;
  private settings: GamepadSettings;
  private captureMode = false;
  private readonly slots = new Map<number, DeviceSlot>();
  private readonly readBuf = Buffer.alloc(EVENT_SIZE * 16);
  private tickTimer: NodeJS.Timeout | null = null;
  private scanTimer: NodeJS.Timeout | null = null;
  private stopped = false;

  private lastUiDir: 'up' | 'down' | 'left' | 'right' | null = null;
  private nextRepeatAt = 0;

  constructor(
    callbacks: LinuxGamepadCallbacks,
    isSteamOS: boolean,
    initialSettings?: GamepadSettings,
  ) {
    this.callbacks = callbacks;
    this.isSteamOS = isSteamOS;
    this.settings = initialSettings ?? {
      cursorSpeed: 1,
      bindings: {
        ui: { ...DEFAULT_GAMEPAD_BINDINGS.ui },
        web: { ...DEFAULT_GAMEPAD_BINDINGS.web },
      },
    };
  }

  setSettings(settings: GamepadSettings): void {
    this.settings = settings;
  }

  setCaptureMode(enabled: boolean): void {
    this.captureMode = enabled;
  }

  getDetectedInfo(): DetectedGamepadInfo {
    const first = this.slots.values().next().value as DeviceSlot | undefined;
    if (first) {
      return {
        connected: true,
        style: first.style,
        name: first.deviceName,
      };
    }
    return {
      connected: false,
      style: this.isSteamOS ? 'steamdeck' : 'xbox',
      name: null,
    };
  }

  start(): void {
    this.stopped = false;
    this.scanDevices();
    if (!this.scanTimer) {
      this.scanTimer = setInterval(() => this.scanDevices(), SCAN_INTERVAL_MS);
      this.scanTimer.unref();
    }
  }

  stop(): void {
    this.stopped = true;
    this.captureMode = false;
    if (this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    for (const index of [...this.slots.keys()]) {
      this.closeSlot(index);
    }
    this.lastUiDir = null;
  }

  private scanDevices(): void {
    if (this.stopped) return;
    for (let i = 0; i < MAX_DEVICES; i++) {
      if (this.slots.has(i)) continue;
      const devPath = `/dev/input/js${i}`;
      if (!fs.existsSync(devPath)) continue;
      this.openSlot(i, devPath);
    }
  }

  private openSlot(index: number, devPath: string): void {
    try {
      const fd = fs.openSync(devPath, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
      const { profile, style, deviceName } = detectDevice(index, this.isSteamOS);
      const slot: DeviceSlot = {
        index,
        deviceName,
        style,
        profile,
        fd,
        leftover: Buffer.alloc(0),
        axes: new Map<number, number>(),
      };
      this.slots.set(index, slot);

      if (!this.tickTimer) {
        this.tickTimer = setInterval(() => this.onTick(), 16);
        this.tickTimer.unref();
      }
    } catch {
      // Device not readable or busy; retry on next scan
    }
  }

  private closeSlot(index: number): void {
    const slot = this.slots.get(index);
    if (!slot) return;
    this.slots.delete(index);
    try {
      fs.closeSync(slot.fd);
    } catch {
      // Ignore already-closed fd
    }
    slot.axes.clear();
    slot.leftover = Buffer.alloc(0);

    if (this.slots.size === 0) {
      this.lastUiDir = null;
      if (this.tickTimer) {
        clearInterval(this.tickTimer);
        this.tickTimer = null;
      }
    }
  }

  private drainSlot(slot: DeviceSlot): void {
    while (true) {
      try {
        const bytesRead = fs.readSync(slot.fd, this.readBuf, 0, this.readBuf.length, null);
        if (bytesRead <= 0) break;
        this.processBytes(slot, this.readBuf.subarray(0, bytesRead));
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code === 'EAGAIN' || code === 'EWOULDBLOCK') {
          break;
        }
        this.closeSlot(slot.index);
        break;
      }
    }
  }

  private processBytes(slot: DeviceSlot, chunk: Buffer): void {
    const combined =
      slot.leftover.length > 0 ? Buffer.concat([slot.leftover, chunk]) : chunk;
    let offset = 0;

    while (offset + EVENT_SIZE <= combined.length) {
      const value = combined.readInt16LE(offset + 4);
      const rawType = combined.readUInt8(offset + 6);
      const number = combined.readUInt8(offset + 7);
      offset += EVENT_SIZE;

      const isInit = (rawType & JS_EVENT_INIT) !== 0;
      const type = rawType & ~JS_EVENT_INIT;

      if (type === JS_EVENT_AXIS) {
        const normalized = Math.max(-1, Math.min(1, value / 32767));
        const prev = slot.axes.get(number) ?? 0;
        slot.axes.set(number, normalized);

        if (!isInit && !this.captureMode && this.callbacks.isWebActive()) {
          if (number === slot.profile.axes.dpadX) {
            if (normalized <= -0.5 && prev > -0.5) this.callbacks.onWebButton('dpad-left');
            if (normalized >= 0.5 && prev < 0.5) this.callbacks.onWebButton('dpad-right');
          } else if (number === slot.profile.axes.dpadY) {
            if (normalized <= -0.5 && prev > -0.5) this.callbacks.onWebButton('dpad-up');
            if (normalized >= 0.5 && prev < 0.5) this.callbacks.onWebButton('dpad-down');
          }
        }
      } else if (type === JS_EVENT_BUTTON && !isInit && value === 1) {
        const logical = slot.profile.buttonToLogical[number];
        if (!logical) continue;

        const info: DetectedGamepadInfo = {
          connected: true,
          style: slot.style,
          name: slot.deviceName,
        };
        this.callbacks.onLogicalButton(logical, info);

        if (!this.captureMode) {
          this.dispatchLogicalButton(logical);
        }
      }
    }

    slot.leftover = Buffer.from(combined.subarray(offset));
  }

  private dispatchLogicalButton(btn: LogicalButton): void {
    const { ui, web } = this.settings.bindings;

    if (this.callbacks.isWebActive()) {
      if (btn === web.click) this.callbacks.onWebButton('click');
      else if (btn === web.back) this.callbacks.onWebButton('back');
      else if (btn === web.playPause) this.callbacks.onWebButton('play-pause');
      else if (btn === web.togglePanel) this.callbacks.onWebButton('toggle-panel');
      else if (btn === web.prevTab) this.callbacks.onWebButton('prev-tab');
      else if (btn === web.nextTab) this.callbacks.onWebButton('next-tab');
      else if (btn === web.fullscreen) this.callbacks.onWebButton('fullscreen');
      else if (btn === web.togglePip) this.callbacks.onWebButton('toggle-pip');
      else if (btn === web.home) this.callbacks.onWebButton('home');
      return;
    }

    if (btn === ui.confirm) this.callbacks.onUiAction('confirm');
    else if (btn === ui.back) this.callbacks.onUiAction('back');
    else if (btn === ui.menu) this.callbacks.onUiAction('menu');
    else if (btn === web.togglePanel) this.callbacks.onUiAction('toggle-panel');
    else if (btn === 'lb' || btn === web.prevTab) this.callbacks.onUiAction('prev-tab');
    else if (btn === 'rb' || btn === web.nextTab) this.callbacks.onUiAction('next-tab');
  }

  private onTick(): void {
    if (this.stopped) return;

    for (const slot of [...this.slots.values()]) {
      this.drainSlot(slot);
    }

    if (this.captureMode) return;

    let lx = 0;
    let ly = 0;
    let ry = 0;
    let dpadX = 0;
    let dpadY = 0;

    for (const slot of this.slots.values()) {
      const a = slot.profile.axes;
      const slx = slot.axes.get(a.lx) ?? 0;
      const sly = slot.axes.get(a.ly) ?? 0;
      const sry = slot.axes.get(a.ry) ?? 0;
      const sdx = slot.axes.get(a.dpadX) ?? 0;
      const sdy = slot.axes.get(a.dpadY) ?? 0;

      if (Math.hypot(slx, sly) > Math.hypot(lx, ly)) {
        lx = slx;
        ly = sly;
      }
      if (Math.abs(sry) > Math.abs(ry)) {
        ry = sry;
      }
      if (Math.abs(sdx) > Math.abs(dpadX)) {
        dpadX = sdx;
      }
      if (Math.abs(sdy) > Math.abs(dpadY)) {
        dpadY = sdy;
      }
    }

    if (this.callbacks.isWebActive()) {
      const mag = Math.hypot(lx, ly);
      if (mag > STICK_DEADZONE) {
        const scaled = (mag - STICK_DEADZONE) / (1 - STICK_DEADZONE);
        const speed = scaled * scaled * BASE_CURSOR_SPEED * this.settings.cursorSpeed;
        this.callbacks.onWebMove((lx / mag) * speed, (ly / mag) * speed);
      }

      if (Math.abs(ry) > SCROLL_DEADZONE) {
        const scaled = (Math.abs(ry) - SCROLL_DEADZONE) / (1 - SCROLL_DEADZONE);
        const dy = -Math.sign(ry) * scaled * scaled * MAX_SCROLL_SPEED;
        this.callbacks.onWebScroll(dy);
      }
      return;
    }

    let dir: 'up' | 'down' | 'left' | 'right' | null = null;
    if (dpadY <= -UI_DIR_THRESHOLD || ly <= -UI_DIR_THRESHOLD) {
      dir = 'up';
    } else if (dpadY >= UI_DIR_THRESHOLD || ly >= UI_DIR_THRESHOLD) {
      dir = 'down';
    } else if (dpadX <= -UI_DIR_THRESHOLD || lx <= -UI_DIR_THRESHOLD) {
      dir = 'left';
    } else if (dpadX >= UI_DIR_THRESHOLD || lx >= UI_DIR_THRESHOLD) {
      dir = 'right';
    }

    const now = Date.now();
    if (!dir) {
      this.lastUiDir = null;
      return;
    }

    if (dir !== this.lastUiDir) {
      this.lastUiDir = dir;
      this.nextRepeatAt = now + REPEAT_DELAY_MS;
      this.callbacks.onUiAction(dir);
    } else if (now >= this.nextRepeatAt) {
      this.nextRepeatAt = now + REPEAT_INTERVAL_MS;
      this.callbacks.onUiAction(dir);
    }
  }
}
