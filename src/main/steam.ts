import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export const STEAM_ADD_BIN = '/usr/bin/steamos-add-to-steam';
const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256, 512];

export function isSteamOS(): boolean {
  return fs.existsSync(STEAM_ADD_BIN);
}

export function isGamingMode(): boolean {
  const env = process.env;
  if (env.GAMESCOPE_WAYLAND_DISPLAY) return true;
  if (/gamescope/i.test(env.WAYLAND_DISPLAY ?? '')) return true;
  if (/gamescope/i.test(env.XDG_CURRENT_DESKTOP ?? '')) return true;
  if (/gamescope/i.test(env.DESKTOP_SESSION ?? '')) return true;
  const hasDesktopCompositor =
    Boolean(env.KDE_FULL_SESSION) ||
    Boolean(env.GNOME_DESKTOP_SESSION_ID) ||
    Boolean(env.HYPRLAND_INSTANCE_SIGNATURE) ||
    Boolean(env.SWAYSOCK) ||
    /kde|plasma|gnome|xfce|cinnamon|mate|lxqt|budgie|hyprland|sway|cosmic/i.test(
      env.XDG_CURRENT_DESKTOP ?? '',
    );
  if (
    (env.SteamGamepadUI === '1' || env.STEAM_GAMEPADUI === '1') &&
    !hasDesktopCompositor
  ) {
    return true;
  }
  return false;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(input: string): number {
  const buf = Buffer.from(input, 'utf-8');
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function computeSteamShortcutAppId(exePath: string, appName: string): number {
  return ((crc32(`"${exePath}"${appName}`) | 0x80000000) >>> 0);
}

function readCString(buf: Buffer, offset: number): string {
  const end = buf.indexOf(0, offset);
  if (end === -1) return '';
  return buf.subarray(offset, end).toString('utf-8');
}

function findStringField(entry: Buffer, fieldName: string): string {
  const needle = Buffer.from(`\x01${fieldName}\x00`, 'utf-8');
  const idx = entry.indexOf(needle);
  if (idx === -1) return '';
  return readCString(entry, idx + needle.length);
}

function findAppIdsInShortcutsVdf(
  vdfPath: string,
  appName: string,
  exePath: string,
): number[] {
  if (!fs.existsSync(vdfPath)) return [];
  try {
    const data = fs.readFileSync(vdfPath);
    const needle = Buffer.from('\x02appid\x00', 'utf-8');
    const results: number[] = [];
    let pos = 0;

    while (pos < data.length) {
      const idx = data.indexOf(needle, pos);
      if (idx === -1 || idx + needle.length + 4 > data.length) break;

      const appId = data.readUInt32LE(idx + needle.length);
      const nextIdx = data.indexOf(needle, idx + needle.length + 4);
      const entryEnd = nextIdx === -1 ? Math.min(data.length, idx + 1024) : nextIdx;
      const entry = data.subarray(idx, entryEnd);

      const entryName = findStringField(entry, 'appname');
      const entryExe = findStringField(entry, 'exe');
      if (entryName === appName || (exePath && entryExe.includes(exePath))) {
        if (!results.includes(appId)) {
          results.push(appId);
        }
      }

      pos = idx + needle.length + 4;
    }

    return results;
  } catch {
    return [];
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function installDesktopAndIcons(appImagePath: string, resourcesRoot: string): string {
  const home = os.homedir();
  const appsDir = path.join(home, '.local', 'share', 'applications');
  fs.mkdirSync(appsDir, { recursive: true });

  const desktopPath = path.join(appsDir, 'tpp-genetta.desktop');
  const desktopContent = [
    '[Desktop Entry]',
    'Type=Application',
    'Name=TPP Genetta',
    'Comment=Open-source TV-style web media hub for Steam Deck and Linux',
    `Exec="${appImagePath}"`,
    'Icon=tpp-genetta',
    'Terminal=false',
    'Categories=AudioVideo;Video;Player;',
    'StartupWMClass=tpp-genetta',
    '',
  ].join('\n');
  fs.writeFileSync(desktopPath, desktopContent, 'utf-8');

  const hicolorSrc = path.join(resourcesRoot, 'assets', 'icons', 'hicolor');
  const hicolorDst = path.join(home, '.local', 'share', 'icons', 'hicolor');
  for (const size of ICON_SIZES) {
    const src = path.join(hicolorSrc, `${size}x${size}`, 'apps', 'tpp-genetta.png');
    if (!fs.existsSync(src)) continue;
    const dstDir = path.join(hicolorDst, `${size}x${size}`, 'apps');
    fs.mkdirSync(dstDir, { recursive: true });
    fs.copyFileSync(src, path.join(dstDir, 'tpp-genetta.png'));
  }

  return desktopPath;
}

function copySteamArtworkToUser(
  resourcesRoot: string,
  userDir: string,
  appId: number,
): void {
  const steamArtDir = path.join(resourcesRoot, 'assets', 'steam');
  if (!fs.existsSync(steamArtDir)) return;

  const artMap: Array<[string, string]> = [
    ['grid-vertical-600x900.png', `${appId}p.png`],
    ['grid-horizontal-920x430.png', `${appId}.png`],
    ['hero-1920x620.png', `${appId}_hero.png`],
    ['logo-1280x720.png', `${appId}_logo.png`],
    ['icon-256x256.png', `${appId}_icon.png`],
  ];

  const gridDir = path.join(userDir, 'config', 'grid');
  fs.mkdirSync(gridDir, { recursive: true });
  for (const [srcName, dstName] of artMap) {
    const srcPath = path.join(steamArtDir, srcName);
    if (!fs.existsSync(srcPath)) continue;
    fs.copyFileSync(srcPath, path.join(gridDir, dstName));
  }
}

async function applyArtworkAcrossSteamUsers(
  resourcesRoot: string,
  appImagePath: string,
): Promise<number | undefined> {
  const userdataDir = path.join(os.homedir(), '.local', 'share', 'Steam', 'userdata');
  if (!fs.existsSync(userdataDir)) return undefined;

  const userDirs = fs
    .readdirSync(userdataDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d+$/.test(entry.name))
    .map((entry) => path.join(userdataDir, entry.name));

  let matchedAppId: number | undefined;

  for (let attempt = 0; attempt < 8; attempt++) {
    let foundAny = false;
    for (const userDir of userDirs) {
      const vdfPath = path.join(userDir, 'config', 'shortcuts.vdf');
      const ids = findAppIdsInShortcutsVdf(vdfPath, 'TPP Genetta', appImagePath);
      if (ids.length > 0) {
        foundAny = true;
        matchedAppId = ids[0];
        for (const id of ids) {
          copySteamArtworkToUser(resourcesRoot, userDir, id);
        }
      }
    }
    if (foundAny) return matchedAppId;
    await sleep(400);
  }

  // Fallback if shortcuts.vdf wasn't written yet
  const fallbackAppId = computeSteamShortcutAppId(appImagePath, 'TPP Genetta');
  for (const userDir of userDirs) {
    copySteamArtworkToUser(resourcesRoot, userDir, fallbackAppId);
  }
  return fallbackAppId;
}

export function isAddedToSteam(): boolean {
  const userdataDir = path.join(os.homedir(), '.local', 'share', 'Steam', 'userdata');
  if (!fs.existsSync(userdataDir)) return false;
  try {
    const exeHint = process.env.APPIMAGE ?? 'TPP-Genetta';
    const entries = fs.readdirSync(userdataDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || !/^\d+$/.test(entry.name)) continue;
      const vdfPath = path.join(userdataDir, entry.name, 'config', 'shortcuts.vdf');
      if (findAppIdsInShortcutsVdf(vdfPath, 'TPP Genetta', exeHint).length > 0) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export async function addToSteam(
  resourcesRoot: string,
): Promise<{ ok: boolean; error?: string; appId?: number; alreadyAdded?: boolean }> {
  if (!isSteamOS()) {
    return { ok: false, error: 'not-steamos' };
  }

  if (isAddedToSteam()) {
    return { ok: true, alreadyAdded: true };
  }

  const appImagePath = process.env.APPIMAGE;
  if (!appImagePath) {
    return { ok: false, error: 'appimage-required' };
  }

  try {
    const desktopPath = installDesktopAndIcons(appImagePath, resourcesRoot);
    await execFileAsync(STEAM_ADD_BIN, [desktopPath]);
    const appId = await applyArtworkAcrossSteamUsers(resourcesRoot, appImagePath);
    return { ok: true, appId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
