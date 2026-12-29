import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SCRIPT_NAME = 'tpp-genetta-pip';
let cachedQdbus: string | null | undefined;
let helperLoaded = false;
let helperLoading: Promise<void> | null = null;
let helperTmpFile: string | null = null;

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

function buildKWinScript(pid: number): string {
  return [
    '(function () {',
    `  const targetPid = ${pid};`,
    '  let inPip = false;',
    '  let savedNormalGeo = null;',
    '  let savedPipGeo = null;',
    '  const hooked = [];',
    '',
    '  function copyGeo(g) {',
    '    return { x: g.x, y: g.y, width: g.width, height: g.height };',
    '  }',
    '',
    '  function applyForCaption(w) {',
    '    if (!w || w.pid !== targetPid) return;',
    '    const cap = w.caption || "";',
    '    if (cap === "TPP Genetta · PiP") {',
    '      if (!inPip && !w.fullScreen && !savedNormalGeo) {',
    '        savedNormalGeo = copyGeo(w.frameGeometry);',
    '      }',
    '      w.keepAbove = true;',
    '      w.onAllDesktops = true;',
    '      if (savedPipGeo) {',
    '        w.frameGeometry = copyGeo(savedPipGeo);',
    '      }',
    '      inPip = true;',
    '    } else if (cap === "TPP Genetta · Fullscreen") {',
    '      if (inPip) {',
    '        savedPipGeo = copyGeo(w.frameGeometry);',
    '      }',
    '      w.keepAbove = false;',
    '      w.onAllDesktops = false;',
    '      inPip = false;',
    '    } else if (cap === "TPP Genetta") {',
    '      if (inPip) {',
    '        savedPipGeo = copyGeo(w.frameGeometry);',
    '      }',
    '      w.keepAbove = false;',
    '      w.onAllDesktops = false;',
    '      inPip = false;',
    '      if (savedNormalGeo && !w.fullScreen) {',
    '        w.frameGeometry = copyGeo(savedNormalGeo);',
    '        savedNormalGeo = null;',
    '      }',
    '    }',
    '  }',
    '',
    '  function hookWindow(w) {',
    '    if (!w || w.pid !== targetPid) return;',
    '    if (hooked.indexOf(w) !== -1) return;',
    '    hooked.push(w);',
    '    if (w.captionChanged && typeof w.captionChanged.connect === "function") {',
    '      w.captionChanged.connect(function () { applyForCaption(w); });',
    '    }',
    '    applyForCaption(w);',
    '  }',
    '',
    '  const wins = typeof workspace.windowList === "function" ? workspace.windowList() : workspace.clientList();',
    '  for (let i = 0; i < wins.length; i++) {',
    '    hookWindow(wins[i]);',
    '  }',
    '  if (workspace.windowAdded && typeof workspace.windowAdded.connect === "function") {',
    '    workspace.windowAdded.connect(hookWindow);',
    '  } else if (workspace.clientAdded && typeof workspace.clientAdded.connect === "function") {',
    '    workspace.clientAdded.connect(hookWindow);',
    '  }',
    '})();',
    '',
  ].join('\n');
}

/**
 * Loads a lightweight session-scoped KWin script on KDE Wayland so PiP keeps
 * keepAbove, onAllDesktops, and exact frameGeometry across transitions
 * (xdg-shell exposes none of these to Wayland clients).
 * Silently no-ops on non-KDE or non-Wayland sessions.
 */
export async function ensureKWinPipHelper(): Promise<void> {
  if (process.platform !== 'linux' || process.env.XDG_SESSION_TYPE !== 'wayland') {
    return;
  }
  if (helperLoaded) return;
  if (helperLoading) return helperLoading;

  const qdbus = findQdbus();
  if (!qdbus) return;

  helperLoading = (async () => {
    const pid = process.pid;
    const tmpFile = path.join(os.tmpdir(), `${SCRIPT_NAME}-${pid}.js`);
    try {
      fs.writeFileSync(tmpFile, buildKWinScript(pid), { encoding: 'utf-8', mode: 0o600 });
      helperTmpFile = tmpFile;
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
      if (!loaded) {
        fs.rmSync(tmpFile, { force: true });
        helperTmpFile = null;
        return;
      }
      const started = await runExecFile(qdbus, [
        'org.kde.KWin',
        '/Scripting',
        'org.kde.kwin.Scripting.start',
      ]);
      helperLoaded = started;
    } catch {
      // Best-effort compositor integration; never crash the app
    } finally {
      helperLoading = null;
    }
  })();

  return helperLoading;
}

export async function cleanupKWinPipHelper(): Promise<void> {
  const qdbus = findQdbus();
  const tmpFile = helperTmpFile;
  helperTmpFile = null;
  helperLoaded = false;
  if (qdbus && process.platform === 'linux' && process.env.XDG_SESSION_TYPE === 'wayland') {
    await runExecFile(qdbus, [
      'org.kde.KWin',
      '/Scripting',
      'org.kde.kwin.Scripting.unloadScript',
      SCRIPT_NAME,
    ]);
  }
  if (tmpFile) {
    try {
      fs.rmSync(tmpFile, { force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Sends PlayPause strictly to this app's own Chromium MPRIS D-Bus service.
 * Never affects other media players on the system.
 */
export async function triggerOwnMprisPlayPause(): Promise<boolean> {
  if (process.platform !== 'linux') return false;
  const qdbus = findQdbus();
  if (!qdbus) return false;
  return runExecFile(qdbus, [
    `org.mpris.MediaPlayer2.chromium.instance${process.pid}`,
    '/org/mpris/MediaPlayer2',
    'org.mpris.MediaPlayer2.Player.PlayPause',
  ]);
}
