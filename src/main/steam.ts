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

function copySteamArtwork(resourcesRoot: string, appId: number): void {
  const steamArtDir = path.join(resourcesRoot, 'assets', 'steam');
  if (!fs.existsSync(steamArtDir)) return;

  const userdataDir = path.join(os.homedir(), '.local', 'share', 'Steam', 'userdata');
  if (!fs.existsSync(userdataDir)) return;

  const artMap: Array<[string, string]> = [
    ['grid-vertical-600x900.png', `${appId}p.png`],
    ['grid-horizontal-920x430.png', `${appId}.png`],
    ['hero-1920x620.png', `${appId}_hero.png`],
    ['logo-1280x720.png', `${appId}_logo.png`],
    ['icon-256x256.png', `${appId}_icon.png`],
  ];

  const entries = fs.readdirSync(userdataDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\d+$/.test(entry.name)) continue;
    const gridDir = path.join(userdataDir, entry.name, 'config', 'grid');
    fs.mkdirSync(gridDir, { recursive: true });
    for (const [srcName, dstName] of artMap) {
      const srcPath = path.join(steamArtDir, srcName);
      if (!fs.existsSync(srcPath)) continue;
      fs.copyFileSync(srcPath, path.join(gridDir, dstName));
    }
  }
}

export async function addToSteam(
  resourcesRoot: string,
): Promise<{ ok: boolean; error?: string; appId?: number }> {
  if (!isSteamOS()) {
    return { ok: false, error: 'not-steamos' };
  }

  const appImagePath = process.env.APPIMAGE;
  if (!appImagePath) {
    return { ok: false, error: 'appimage-required' };
  }

  try {
    const desktopPath = installDesktopAndIcons(appImagePath, resourcesRoot);
    await execFileAsync(STEAM_ADD_BIN, [desktopPath]);
    const appId = computeSteamShortcutAppId(appImagePath, 'TPP Genetta');
    copySteamArtwork(resourcesRoot, appId);
    return { ok: true, appId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
