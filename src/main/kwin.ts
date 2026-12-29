import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SCRIPT_NAME = 'tpp-genetta-pip';
let cachedQdbus: string | null | undefined;

function findQdbus(): string | null {
  if (cachedQdbus !== undefined) return cachedQdbus;
  const candidates = ['/usr/bin/qdbus6', '/usr/bin/qdbus'];
  for (const bin of candidates) {
    if (fs.existsSync(bin)) {
      cachedQdbus = bin;
      return cachedQdbus;
    }
  }
  const pathDirs = (process.env.PATH ?? '').split(path.delimiter);
  for (const name of ['qdbus6', 'qdbus']) {
    for (const dir of pathDirs) {
      if (!dir) continue;
      const full = path.join(dir, name);
      if (fs.existsSync(full)) {
        cachedQdbus = full;
        return cachedQdbus;
      }
    }
  }
  cachedQdbus = null;
  return null;
}

function runExecFile(bin: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout: 2000 }, (err) => {
      resolve(!err);
    });
  });
}

/**
 * Sets KWin keepAbove/onAllDesktops for this process's window on KDE Wayland
 * (xdg-shell has no standard keep-above protocol for clients).
 * Silently no-ops on non-KDE or non-Wayland sessions.
 */
export async function setKWinKeepAbove(enabled: boolean): Promise<void> {
  if (process.platform !== 'linux' || process.env.XDG_SESSION_TYPE !== 'wayland') {
    return;
  }
  const qdbus = findQdbus();
  if (!qdbus) return;

  const pid = process.pid;
  const flag = enabled ? 'true' : 'false';
  const scriptContent = [
    'const wins = typeof workspace.windowList === "function" ? workspace.windowList() : workspace.clientList();',
    'for (const w of wins) {',
    `  if (w.pid === ${pid}) {`,
    `    w.keepAbove = ${flag};`,
    `    w.onAllDesktops = ${flag};`,
    '  }',
    '}',
    '',
  ].join('\n');

  const tmpFile = path.join(os.tmpdir(), `${SCRIPT_NAME}-${pid}.js`);
  try {
    fs.writeFileSync(tmpFile, scriptContent, { encoding: 'utf-8', mode: 0o600 });
    await runExecFile(qdbus, [
      'org.kde.KWin',
      '/Scripting',
      'org.kde.kwin.Scripting.unloadScript',
      SCRIPT_NAME,
    ]);
    const loaded = await runExecFile(qdbus, [
      'org.kde.KWin',
      '/Scripting',
      'org.kde.kwin.Scripting.loadScript',
      tmpFile,
      SCRIPT_NAME,
    ]);
    if (!loaded) return;
    await runExecFile(qdbus, [
      'org.kde.KWin',
      '/Scripting',
      'org.kde.kwin.Scripting.start',
    ]);
    await runExecFile(qdbus, [
      'org.kde.KWin',
      '/Scripting',
      'org.kde.kwin.Scripting.unloadScript',
      SCRIPT_NAME,
    ]);
  } catch {
    // Best-effort compositor integration; never crash the app
  } finally {
    try {
      fs.rmSync(tmpFile, { force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}
