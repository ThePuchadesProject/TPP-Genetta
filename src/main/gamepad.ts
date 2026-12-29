import fs from 'fs';
import type { GamepadUiAction } from '../shared/types.js';

export type GamepadWebButton =
  | 'click'
  | 'back'
  | 'play-pause'
  | 'keyboard'
  | 'prev-tab'
  | 'next-tab'
  | 'home'
  | 'fullscreen'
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
}

const JS_EVENT_BUTTON = 0x01;
const JS_EVENT_AXIS = 0x02;
const JS_EVENT_INIT = 0x80;
const EVENT_SIZE = 8;

const STICK_DEADZONE = 0.22;
const SCROLL_DEADZONE = 0.25;
const UI_DIR_THRESHOLD = 0.55;
const REPEAT_DELAY_MS = 320;
const REPEAT_INTERVAL_MS = 120;
const MAX_CURSOR_SPEED = 16;
const MAX_SCROLL_SPEED = 42;
const RECONNECT_MS = 3000;

export class LinuxGamepad {
  private readonly devicePath: string;
  private readonly callbacks: LinuxGamepadCallbacks;
  private stream: fs.ReadStream | null = null;
  private tickTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private stopped = false;
  private leftover: Buffer = Buffer.alloc(0);

  private axes = new Map<number, number>();
  private lastUiDir: 'up' | 'down' | 'left' | 'right' | null = null;
  private nextRepeatAt = 0;

  constructor(callbacks: LinuxGamepadCallbacks, devicePath = '/dev/input/js0') {
    this.callbacks = callbacks;
    this.devicePath = devicePath;
  }

  start(): void {
    this.stopped = false;
    this.tryOpen();
  }

  stop(): void {
    this.stopped = true;
    this.clearTimers();
    this.closeStream();
  }

  private clearTimers(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private closeStream(): void {
    if (this.stream) {
      this.stream.removeAllListeners();
      this.stream.destroy();
      this.stream = null;
    }
    this.leftover = Buffer.alloc(0);
    this.axes.clear();
    this.lastUiDir = null;
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.tryOpen();
    }, RECONNECT_MS);
  }

  private tryOpen(): void {
    if (this.stopped || this.stream) return;
    if (!fs.existsSync(this.devicePath)) {
      this.scheduleReconnect();
      return;
    }

    try {
      const stream = fs.createReadStream(this.devicePath, { highWaterMark: 64 });
      this.stream = stream;

      stream.on('data', (chunk: Buffer | string) => {
        const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
        this.processBytes(buf);
      });

      stream.on('error', () => {
        this.closeStream();
        if (this.tickTimer) {
          clearInterval(this.tickTimer);
          this.tickTimer = null;
        }
        this.scheduleReconnect();
      });

      stream.on('close', () => {
        this.closeStream();
        if (this.tickTimer) {
          clearInterval(this.tickTimer);
          this.tickTimer = null;
        }
        this.scheduleReconnect();
      });

      if (!this.tickTimer) {
        this.tickTimer = setInterval(() => this.onTick(), 16);
      }
    } catch {
      this.closeStream();
      this.scheduleReconnect();
    }
  }

  private processBytes(chunk: Buffer): void {
    const combined =
      this.leftover.length > 0 ? Buffer.concat([this.leftover, chunk]) : chunk;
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
        const prev = this.axes.get(number) ?? 0;
        this.axes.set(number, normalized);

        // Fire single D-pad key events when inside a web view.
        if (!isInit && this.callbacks.isWebActive()) {
          if (number === 6) {
            if (normalized <= -0.5 && prev > -0.5) this.callbacks.onWebButton('dpad-left');
            if (normalized >= 0.5 && prev < 0.5) this.callbacks.onWebButton('dpad-right');
          } else if (number === 7) {
            if (normalized <= -0.5 && prev > -0.5) this.callbacks.onWebButton('dpad-up');
            if (normalized >= 0.5 && prev < 0.5) this.callbacks.onWebButton('dpad-down');
          }
        }
      } else if (type === JS_EVENT_BUTTON && !isInit && value === 1) {
        this.handleButtonPress(number);
      }
    }

    this.leftover = combined.subarray(offset);
  }

  private handleButtonPress(button: number): void {
    if (this.callbacks.isWebActive()) {
      switch (button) {
        case 0: // A
          this.callbacks.onWebButton('click');
          break;
        case 1: // B
          this.callbacks.onWebButton('back');
          break;
        case 2: // X
          this.callbacks.onWebButton('play-pause');
          break;
        case 3: // Y
          this.callbacks.onWebButton('keyboard');
          break;
        case 4: // LB
          this.callbacks.onWebButton('prev-tab');
          break;
        case 5: // RB
          this.callbacks.onWebButton('next-tab');
          break;
        case 6: // Select / View
          this.callbacks.onWebButton('fullscreen');
          break;
        case 7: // Start / Menu
          this.callbacks.onWebButton('home');
          break;
        default:
          break;
      }
      return;
    }

    switch (button) {
      case 0: // A
        this.callbacks.onUiAction('confirm');
        break;
      case 1: // B
        this.callbacks.onUiAction('back');
        break;
      case 3: // Y
        this.callbacks.onUiAction('keyboard');
        break;
      case 4: // LB
        this.callbacks.onUiAction('prev-tab');
        break;
      case 5: // RB
        this.callbacks.onUiAction('next-tab');
        break;
      case 7: // Start / Menu
        this.callbacks.onUiAction('menu');
        break;
      default:
        break;
    }
  }

  private onTick(): void {
    const lx = this.axes.get(0) ?? 0;
    const ly = this.axes.get(1) ?? 0;
    const rx = this.axes.get(3) ?? 0;
    const ry = this.axes.get(4) ?? 0;
    const dpadX = this.axes.get(6) ?? 0;
    const dpadY = this.axes.get(7) ?? 0;

    if (this.callbacks.isWebActive()) {
      const mag = Math.hypot(lx, ly);
      if (mag > STICK_DEADZONE) {
        const scaled = (mag - STICK_DEADZONE) / (1 - STICK_DEADZONE);
        const speed = scaled * scaled * MAX_CURSOR_SPEED;
        this.callbacks.onWebMove((lx / mag) * speed, (ly / mag) * speed);
      }

      if (Math.abs(ry) > SCROLL_DEADZONE) {
        const scaled = (Math.abs(ry) - SCROLL_DEADZONE) / (1 - SCROLL_DEADZONE);
        const dy = -Math.sign(ry) * scaled * scaled * MAX_SCROLL_SPEED;
        this.callbacks.onWebScroll(dy);
      }
      void rx;
      return;
    }

    // UI directional navigation from D-pad or Left Stick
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
