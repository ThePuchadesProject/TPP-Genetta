import { app } from 'electron';
import { spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { UpdateStatePayload } from '../shared/types.js';

const REPO = 'ThePuchadesProject/TPP-Genetta';
const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const ASSET_NAME = 'TPP-Genetta-x86_64.AppImage';
const SUMS_NAME = 'SHA256SUMS.txt';
const COOLDOWN_MS = 60_000;

interface GitHubAsset {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

interface GitHubRelease {
  tag_name?: string;
  name?: string;
  body?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubAsset[];
}

export function compareSemver(a: string, b: string): number {
  const cleanA = a.replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const cleanB = b.replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (cleanA[i] ?? 0) - (cleanB[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function isTrustedGitHubAssetUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'github.com' ||
      host === 'objects.githubusercontent.com' ||
      host === 'release-assets.githubusercontent.com' ||
      host.endsWith('.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

function parseSha256ForAsset(sumsText: string, assetName: string): string | null {
  const lines = sumsText.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = /^([a-fA-F0-9]{64})\s+\*?(.+)$/.exec(trimmed);
    if (!match) continue;
    const file = path.basename(match[2].trim());
    if (file === assetName) {
      return match[1].toLowerCase();
    }
  }
  return null;
}

export class GenettaUpdater {
  private readonly onStateChange: (state: UpdateStatePayload) => void;
  private state: UpdateStatePayload;
  private assetDownloadUrl: string | null = null;
  private sumsDownloadUrl: string | null = null;
  private busy = false;

  constructor(onStateChange: (state: UpdateStatePayload) => void) {
    this.onStateChange = onStateChange;
    this.state = {
      status: 'idle',
      currentVersion: app.getVersion(),
      cooldownUntil: 0,
      canAutoInstall: Boolean(process.env.APPIMAGE),
    };
  }

  getState(): UpdateStatePayload {
    return { ...this.state };
  }

  private setState(patch: Partial<UpdateStatePayload>): void {
    this.state = {
      ...this.state,
      ...patch,
      currentVersion: app.getVersion(),
      canAutoInstall: Boolean(process.env.APPIMAGE),
    };
    this.onStateChange(this.getState());
  }

  async checkForUpdates(manual: boolean): Promise<UpdateStatePayload> {
    if (this.busy) return this.getState();
    const now = Date.now();
    if (manual && now < this.state.cooldownUntil) {
      return this.getState();
    }

    this.busy = true;
    this.setState({
      status: 'checking',
      error: undefined,
      progressPercent: undefined,
      cooldownUntil: now + COOLDOWN_MS,
    });

    try {
      const res = await fetch(LATEST_RELEASE_URL, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': `TPP-Genetta/${app.getVersion()}`,
        },
        signal: AbortSignal.timeout(10_000),
      });

      if (res.status === 404) {
        this.assetDownloadUrl = null;
        this.sumsDownloadUrl = null;
        this.setState({
          status: 'up-to-date',
          latestVersion: app.getVersion(),
          releaseNotes: undefined,
          isSecurityUpdate: false,
        });
        return this.getState();
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const release = (await res.json()) as GitHubRelease;
      if (release.draft || release.prerelease || !release.tag_name) {
        this.setState({ status: 'up-to-date', latestVersion: app.getVersion() });
        return this.getState();
      }

      const latest = release.tag_name.replace(/^v/i, '');
      if (compareSemver(latest, app.getVersion()) <= 0) {
        this.assetDownloadUrl = null;
        this.sumsDownloadUrl = null;
        this.setState({
          status: 'up-to-date',
          latestVersion: latest,
          releaseNotes: undefined,
          isSecurityUpdate: false,
        });
        return this.getState();
      }

      const assets = Array.isArray(release.assets) ? release.assets : [];
      const appImageAsset = assets.find((a) => a.name === ASSET_NAME);
      const sumsAsset = assets.find((a) => a.name === SUMS_NAME);
      this.assetDownloadUrl =
        appImageAsset?.browser_download_url &&
        isTrustedGitHubAssetUrl(appImageAsset.browser_download_url)
          ? appImageAsset.browser_download_url
          : null;
      this.sumsDownloadUrl =
        sumsAsset?.browser_download_url &&
        isTrustedGitHubAssetUrl(sumsAsset.browser_download_url)
          ? sumsAsset.browser_download_url
          : null;

      const combinedText = `${release.name ?? ''} ${release.body ?? ''}`;
      const isSecurityUpdate = /\b(security|cve-\d{4}-\d+)\b/i.test(combinedText);

      this.setState({
        status: 'available',
        latestVersion: latest,
        releaseNotes: (release.body ?? '').slice(0, 600).trim() || undefined,
        isSecurityUpdate,
        error: undefined,
      });
      return this.getState();
    } catch (err) {
      this.setState({
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
      return this.getState();
    } finally {
      this.busy = false;
    }
  }

  async installUpdate(beforeRelaunch: () => void): Promise<UpdateStatePayload> {
    if (this.busy) return this.getState();

    const appImagePath = process.env.APPIMAGE;
    if (!appImagePath) {
      this.setState({ status: 'error', error: 'appimage-required' });
      return this.getState();
    }

    if (!this.assetDownloadUrl || !this.sumsDownloadUrl) {
      this.setState({ status: 'error', error: 'missing-assets' });
      return this.getState();
    }

    if (
      !isTrustedGitHubAssetUrl(this.assetDownloadUrl) ||
      !isTrustedGitHubAssetUrl(this.sumsDownloadUrl)
    ) {
      this.setState({ status: 'error', error: 'untrusted-url' });
      return this.getState();
    }

    this.busy = true;
    const tmpPath = `${appImagePath}.download`;

    try {
      this.setState({ status: 'downloading', progressPercent: 0, error: undefined });

      const sumsRes = await fetch(this.sumsDownloadUrl, {
        headers: { 'User-Agent': `TPP-Genetta/${app.getVersion()}` },
        signal: AbortSignal.timeout(15_000),
      });
      if (!sumsRes.ok) {
        throw new Error(`checksum-download-failed`);
      }
      const expectedHash = parseSha256ForAsset(await sumsRes.text(), ASSET_NAME);
      if (!expectedHash) {
        throw new Error('checksum-missing');
      }

      const binRes = await fetch(this.assetDownloadUrl, {
        headers: { 'User-Agent': `TPP-Genetta/${app.getVersion()}` },
        signal: AbortSignal.timeout(120_000),
      });
      if (!binRes.ok || !binRes.body) {
        throw new Error(`download-failed`);
      }

      const total = Number(binRes.headers.get('content-length') ?? '0');
      let received = 0;
      let lastReported = -1;
      const hash = crypto.createHash('sha256');
      const out = fs.createWriteStream(tmpPath, { mode: 0o755 });

      try {
        const reader = binRes.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          hash.update(value);
          received += value.byteLength;
          await new Promise<void>((resolve, reject) => {
            out.write(value, (err) => (err ? reject(err) : resolve()));
          });
          if (total > 0) {
            const pct = Math.min(100, Math.round((received / total) * 100));
            if (pct !== lastReported) {
              lastReported = pct;
              this.setState({ progressPercent: pct });
            }
          }
        }
        await new Promise<void>((resolve, reject) => {
          out.end((err?: Error | null) => (err ? reject(err) : resolve()));
        });
      } catch (err) {
        out.destroy();
        throw err;
      }

      this.setState({ status: 'verifying', progressPercent: 100 });
      const actualHash = hash.digest('hex').toLowerCase();
      if (actualHash !== expectedHash) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // Ignore cleanup error
        }
        this.setState({ status: 'error', error: 'checksum-mismatch' });
        return this.getState();
      }

      this.setState({ status: 'installing' });
      fs.chmodSync(tmpPath, 0o755);
      fs.renameSync(tmpPath, appImagePath);

      const childEnv: NodeJS.ProcessEnv = { ...process.env };
      delete childEnv.APPDIR;
      delete childEnv.APPIMAGE;
      delete childEnv.ARGV0;
      delete childEnv.OWD;
      delete childEnv.APPIMAGE_EXTRACT_AND_RUN;

      const systemdRun = ['/usr/bin/systemd-run', '/bin/systemd-run'].find((p) => {
        try {
          fs.accessSync(p, fs.constants.X_OK);
          return true;
        } catch {
          return false;
        }
      });

      beforeRelaunch();
      if (systemdRun) {
        // Transient user service (without --scope) so systemd --user spawns the new
        // AppImage cleanly outside Electron's forked zygote/signal/fd state.
        const child = spawn(
          systemdRun,
          [
            '--user',
            '--collect',
            '--',
            '/bin/sh',
            '-c',
            'sleep 1.2; exec "$1"',
            '_',
            appImagePath,
          ],
          {
            detached: true,
            stdio: 'ignore',
            env: childEnv,
          },
        );
        child.unref();
      } else {
        app.relaunch({ execPath: appImagePath, args: [] });
      }

      app.quit();
      setTimeout(() => {
        app.exit(0);
      }, 700).unref();
      return this.getState();
    } catch (err) {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup error
      }
      this.setState({
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
      return this.getState();
    } finally {
      this.busy = false;
    }
  }
}
