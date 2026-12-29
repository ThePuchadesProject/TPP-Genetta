import { spawn, type ChildProcess } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
import type { Session } from 'electron';
import type { VpnStatus } from '../shared/types.js';
import type { EncryptedVpnRecord } from './store.js';

const MAX_CONF_BYTES = 16 * 1024;
const CONNECT_TIMEOUT_MS = 3000;
const POLL_INTERVAL_MS = 100;
const KEY_FILENAME = '.vpn-key';

const FORBIDDEN_INTERFACE_KEYS = new Set([
  'preup',
  'postup',
  'predown',
  'postdown',
  'saveconfig',
  'table',
  'fwmark',
]);

export interface ParsedWireGuardConf {
  sanitizedConf: string;
  endpoint: string;
  address: string;
}

export function parseWireGuardConf(raw: string): ParsedWireGuardConf {
  if (!raw || Buffer.byteLength(raw, 'utf-8') > MAX_CONF_BYTES) {
    throw new Error('invalid-size');
  }

  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let section: 'none' | 'interface' | 'peer' | 'ignored' = 'none';
  const interfaceLines: string[] = [];
  const peerLines: string[] = [];

  let hasPrivateKey = false;
  let hasAddress = false;
  let hasPublicKey = false;
  let hasEndpoint = false;
  let endpoint = '';
  let address = '';

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) {
      continue;
    }

    const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      const name = sectionMatch[1].trim().toLowerCase();
      if (name === 'interface') {
        section = 'interface';
      } else if (name === 'peer') {
        section = 'peer';
      } else {
        // Strip any pre-existing [Socks5], [http], or tunnel sections.
        section = 'ignored';
      }
      continue;
    }

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const keyLower = key.toLowerCase();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!val) continue;

    if (section === 'interface') {
      if (FORBIDDEN_INTERFACE_KEYS.has(keyLower)) {
        continue;
      }
      if (keyLower === 'privatekey') hasPrivateKey = true;
      if (keyLower === 'address') {
        hasAddress = true;
        address = val;
      }
      interfaceLines.push(`${key} = ${val}`);
    } else if (section === 'peer') {
      if (keyLower === 'publickey') hasPublicKey = true;
      if (keyLower === 'endpoint') {
        hasEndpoint = true;
        endpoint = val;
      }
      peerLines.push(`${key} = ${val}`);
    }
  }

  if (!hasPrivateKey || !hasAddress || !hasPublicKey || !hasEndpoint) {
    throw new Error('invalid-config');
  }

  const sanitizedConf = [
    '[Interface]',
    ...interfaceLines,
    '',
    '[Peer]',
    ...peerLines,
    '',
  ].join('\n');

  return { sanitizedConf, endpoint, address };
}

function getOrCreateLocalVpnKey(userDataDir: string): Buffer {
  fs.mkdirSync(userDataDir, { recursive: true, mode: 0o700 });
  const keyPath = path.join(userDataDir, KEY_FILENAME);
  try {
    const existing = fs.readFileSync(keyPath);
    if (existing.length === 32) {
      try {
        fs.chmodSync(keyPath, 0o600);
      } catch {
        // Ignore chmod errors
      }
      return existing;
    }
  } catch {
    // Key file does not exist yet
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(keyPath, key, { mode: 0o600 });
  fs.chmodSync(keyPath, 0o600);
  return key;
}

function deriveKey(userDataDir: string, salt: Buffer, pin?: string | null): {
  key: Buffer;
  pinProtected: boolean;
} {
  const cleanPin = pin?.trim();
  if (cleanPin && cleanPin.length > 0) {
    return {
      key: crypto.scryptSync(cleanPin, salt, 32),
      pinProtected: true,
    };
  }
  return {
    key: getOrCreateLocalVpnKey(userDataDir),
    pinProtected: false,
  };
}

export function encryptVpnConf(
  plainConf: string,
  endpoint: string,
  address: string,
  userDataDir: string,
  pin?: string | null,
): EncryptedVpnRecord {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const { key, pinProtected } = deriveKey(userDataDir, salt, pin);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plainConf, 'utf-8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    ciphertext: ciphertext.toString('hex'),
    endpoint,
    address,
    pinProtected,
  };
}

export function decryptVpnConf(
  record: EncryptedVpnRecord,
  userDataDir: string,
  pin?: string | null,
): string {
  const salt = Buffer.from(record.salt, 'hex');
  const iv = Buffer.from(record.iv, 'hex');
  const tag = Buffer.from(record.tag, 'hex');
  const ciphertext = Buffer.from(record.ciphertext, 'hex');

  let key: Buffer;
  if (record.pinProtected) {
    const cleanPin = pin?.trim();
    if (!cleanPin) {
      throw new Error('pin-required');
    }
    key = crypto.scryptSync(cleanPin, salt, 32);
  } else {
    key = getOrCreateLocalVpnKey(userDataDir);
  }

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plain.toString('utf-8');
}

export function findWireproxyBinary(appPath: string): string | null {
  const candidates = [
    path.join(process.resourcesPath ?? '', 'bin', 'wireproxy'),
    path.join(appPath, 'out', 'tools', 'wireproxy'),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function getEphemeralConfigDir(): string {
  try {
    fs.accessSync('/dev/shm', fs.constants.W_OK);
    return '/dev/shm';
  } catch {
    return os.tmpdir();
  }
}

function removeFileQuietly(filePath: string | null): void {
  if (!filePath) return;
  try {
    fs.rmSync(filePath, { force: true });
  } catch {
    // Ignore cleanup errors
  }
}

function allocateLoopbackPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        server.close(() => reject(new Error('port-alloc-failed')));
        return;
      }
      const { port } = addr;
      server.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

function waitForTcpPort(port: number, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve) => {
    const attempt = () => {
      const socket = net.createConnection({ host: '127.0.0.1', port });
      const cleanup = () => {
        socket.removeAllListeners();
        socket.destroy();
      };
      socket.once('connect', () => {
        cleanup();
        resolve(true);
      });
      socket.once('error', () => {
        cleanup();
        if (Date.now() >= deadline) {
          resolve(false);
          return;
        }
        setTimeout(attempt, POLL_INTERVAL_MS);
      });
    };
    attempt();
  });
}

export class VpnManager {
  private readonly appPath: string;
  private readonly onStateChanged: () => void;
  private proc: ChildProcess | null = null;
  private tmpConfPath: string | null = null;
  private activeProfileId: string | null = null;
  private status: VpnStatus = 'disconnected';
  private lastError: string | undefined;
  private stopping = false;

  constructor(appPath: string, onStateChanged: () => void) {
    this.appPath = appPath;
    this.onStateChanged = onStateChanged;
  }

  getStatus(): VpnStatus {
    return this.status;
  }

  getLastError(): string | undefined {
    return this.lastError;
  }

  getActiveProfileId(): string | null {
    return this.activeProfileId;
  }

  getBinaryAvailable(): boolean {
    return Boolean(findWireproxyBinary(this.appPath));
  }

  async startForProfile(
    profileId: string,
    plainConf: string,
    contentSession: Session,
  ): Promise<boolean> {
    await this.stop();

    const binary = findWireproxyBinary(this.appPath);
    if (!binary) {
      this.activeProfileId = profileId;
      this.status = 'killswitch-error';
      this.lastError = 'binary-missing';
      // Fail closed: block traffic with an invalid local proxy rather than falling back to DIRECT.
      await contentSession.setProxy({
        proxyRules: 'socks5://127.0.0.1:9',
        proxyBypassRules: '',
      });
      this.onStateChanged();
      return false;
    }

    let port: number;
    try {
      port = await allocateLoopbackPort();
    } catch {
      this.activeProfileId = profileId;
      this.status = 'killswitch-error';
      this.lastError = 'port-alloc';
      await contentSession.setProxy({
        proxyRules: 'socks5://127.0.0.1:9',
        proxyBypassRules: '',
      });
      this.onStateChanged();
      return false;
    }

    this.activeProfileId = profileId;
    this.status = 'connecting';
    this.lastError = undefined;
    this.stopping = false;

    // Immediately enforce SOCKS5 proxy (real kill switch — zero DIRECT fallback).
    await contentSession.setProxy({
      proxyRules: `socks5://127.0.0.1:${port}`,
      proxyBypassRules: '',
    });
    this.onStateChanged();

    const confDir = getEphemeralConfigDir();
    const tmpPath = path.join(confDir, `tpp-genetta-wg-${crypto.randomUUID()}.conf`);
    const fullConf = `${plainConf.trimEnd()}\n\n[Socks5]\nBindAddress = 127.0.0.1:${port}\n`;

    try {
      fs.writeFileSync(tmpPath, fullConf, { encoding: 'utf-8', mode: 0o600 });
      fs.chmodSync(tmpPath, 0o600);
      this.tmpConfPath = tmpPath;
    } catch {
      this.status = 'killswitch-error';
      this.lastError = 'tmp-write';
      this.onStateChanged();
      return false;
    }

    let child: ChildProcess;
    try {
      child = spawn(binary, ['-c', tmpPath], {
        stdio: ['ignore', 'ignore', 'ignore'],
      });
      this.proc = child;
    } catch {
      removeFileQuietly(tmpPath);
      this.tmpConfPath = null;
      this.status = 'killswitch-error';
      this.lastError = 'spawn-failed';
      this.onStateChanged();
      return false;
    }

    child.once('exit', () => {
      if (this.proc === child) {
        this.proc = null;
      }
      removeFileQuietly(tmpPath);
      if (this.tmpConfPath === tmpPath) {
        this.tmpConfPath = null;
      }
      if (!this.stopping && this.activeProfileId === profileId) {
        // Real kill switch: keep proxy pointed at closed localhost port.
        this.status = 'killswitch-error';
        this.lastError = 'process-exited';
        this.onStateChanged();
      }
    });

    child.once('error', () => {
      if (this.proc === child) {
        this.proc = null;
      }
      removeFileQuietly(tmpPath);
      if (this.tmpConfPath === tmpPath) {
        this.tmpConfPath = null;
      }
      if (!this.stopping && this.activeProfileId === profileId) {
        this.status = 'killswitch-error';
        this.lastError = 'process-error';
        this.onStateChanged();
      }
    });

    const ready = await waitForTcpPort(port, CONNECT_TIMEOUT_MS);
    removeFileQuietly(tmpPath);
    if (this.tmpConfPath === tmpPath) {
      this.tmpConfPath = null;
    }

    if (this.stopping || this.activeProfileId !== profileId) {
      return false;
    }

    if (!ready || !this.proc) {
      if (this.proc) {
        const current = this.proc;
        this.stopping = true;
        current.kill('SIGTERM');
        setTimeout(() => {
          try {
            current.kill('SIGKILL');
          } catch {
            // Already exited
          }
        }, 500).unref();
        this.proc = null;
        this.stopping = false;
      }
      this.status = 'killswitch-error';
      this.lastError = 'connect-timeout';
      this.onStateChanged();
      return false;
    }

    this.status = 'connected';
    this.lastError = undefined;
    this.onStateChanged();
    return true;
  }

  async stop(contentSession?: Session): Promise<void> {
    this.stopping = true;
    const child = this.proc;
    this.proc = null;

    if (child && child.exitCode === null && !child.killed) {
      await new Promise<void>((resolve) => {
        const killTimer = setTimeout(() => {
          try {
            child.kill('SIGKILL');
          } catch {
            // Already gone
          }
        }, 500);
        killTimer.unref();

        child.once('exit', () => {
          clearTimeout(killTimer);
          resolve();
        });
        try {
          child.kill('SIGTERM');
        } catch {
          clearTimeout(killTimer);
          resolve();
        }
      });
    }

    removeFileQuietly(this.tmpConfPath);
    this.tmpConfPath = null;
    this.activeProfileId = null;
    this.status = 'disconnected';
    this.lastError = undefined;
    this.stopping = false;

    if (contentSession) {
      try {
        await contentSession.setProxy({ mode: 'direct' });
      } catch {
        // Ignore session shutdown errors
      }
    }
  }
}
