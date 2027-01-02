export type ParsedCue = {
  start: number;
  end: number;
  lines: string[];
};

export type ChromiumAudioTrack = {
  id: string;
  label: string;
  language: string;
  enabled: boolean;
};

export type ChromiumAudioTrackList = {
  length: number;
  [index: number]: ChromiumAudioTrack;
};

export function getAudioContextCtor(): typeof AudioContext | null {
  return window.AudioContext ?? window.webkitAudioContext ?? null;
}

export function getVideoAudioTracks(
  videoEl: HTMLVideoElement,
): ChromiumAudioTrackList | null {
  if (!('audioTracks' in videoEl)) return null;
  const candidate = (videoEl as HTMLVideoElement & {
    audioTracks?: ChromiumAudioTrackList;
  }).audioTracks;
  if (!candidate || typeof candidate.length !== 'number') return null;
  return candidate;
}

export function formatTime(sec: number): string {
  const safeSeconds = Math.max(0, Math.floor(sec));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatRemaining(endsAt: number, now: number): string {
  const totalSeconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function sanitizeCueText(raw: string): string[] {
  const cleaned = raw
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  return cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseTimestamp(timestamp: string): number {
  const clean = timestamp.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

export function parseWebVttCues(vttText: string): ParsedCue[] {
  const blocks = vttText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/);
  const cues: ParsedCue[] = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((line) => line.trimEnd());
    const timingIdx = lines.findIndex((line) => line.includes('-->'));
    if (timingIdx === -1) continue;

    const [startRaw, endRest] = lines[timingIdx].split('-->');
    if (!startRaw || !endRest) continue;

    const endRaw = endRest.trim().split(/\s+/)[0];
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw);
    const textLines = sanitizeCueText(lines.slice(timingIdx + 1).join('\n'));
    if (end > start && textLines.length > 0) {
      cues.push({ start, end, lines: textLines });
    }
  }

  return cues;
}
