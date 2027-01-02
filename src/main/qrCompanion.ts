import crypto from 'crypto';
import http from 'http';
import os from 'os';
import { generateQrSvg } from '../shared/qrSvg.js';
import type { QrCompanionSessionInfo } from '../shared/types.js';
import { MAX_IMPORT_BYTES } from './channels.js';

const MAX_JSON_BYTES = 32 * 1024;
const SESSION_TTL_MS = 10 * 60 * 1000;

export type QrCompanionLabels = {
  title: string;
  subtitle: string;
  tabChannel: string;
  tabVideo: string;
  tabImport: string;
  channelPlaceholder: string;
  groupLabel: string;
  addBtn: string;
  videoPlaceholder: string;
  watchLaterBtn: string;
  playNowBtn: string;
  importHint: string;
  importBtn: string;
  groups: Array<{ id: string; label: string }>;
}

export type QrCompanionHandlers = {
  onAddChannel: (
    url: string,
    group: string,
  ) => Promise<{ ok: boolean; title?: string; alreadyFollowed?: boolean; error?: string }>;
  onWatchLater: (
    url: string,
  ) => Promise<{ ok: boolean; title?: string; error?: string }>;
  onPlayNow: (
    url: string,
  ) => Promise<{ ok: boolean; title?: string; error?: string }>;
  onImportCsv: (
    rawText: string,
  ) => Promise<{ ok: boolean; importedCount?: number; error?: string }>;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pickLanIpv4(): string | null {
  const ifaces = os.networkInterfaces();
  const candidates: Array<{ address: string; score: number }> = [];
  for (const [name, list] of Object.entries(ifaces)) {
    if (!list) continue;
    if (/^(lo|docker|br-|veth|virbr|tun|tap)/i.test(name)) continue;
    for (const info of list) {
      if (info.family !== 'IPv4' || info.internal) continue;
      let score = 1;
      if (info.address.startsWith('192.168.')) score = 4;
      else if (info.address.startsWith('10.')) score = 3;
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(info.address)) score = 2;
      candidates.push({ address: info.address, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address ?? null;
}

function readBodyCapped(req: http.IncomingMessage, maxBytes: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('body-too-large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

function renderMobileHtml(token: string, labels: QrCompanionLabels): string {
  const groupChips = labels.groups
    .map(
      (g) =>
        `<button type="button" class="chip" data-group="${escapeHtml(g.label)}">${escapeHtml(g.label)}</button>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<title>TPP Genetta</title>
<style>
  :root { color-scheme: dark; --bg:#0D1017; --surface:#171C26; --hairline:#262E3D; --text:#F1F5F9; --muted:#94A3B8; --accent:#E14C79; }
  * { box-sizing: border-box; }
  body { margin:0; font-family: system-ui,-apple-system,sans-serif; background:var(--bg); color:var(--text); padding:20px 16px 40px; }
  .wrap { max-width:460px; margin:0 auto; display:flex; flex-direction:column; gap:16px; }
  h1 { margin:0; font-size:1.3rem; }
  .sub { margin:4px 0 0; font-size:0.88rem; color:var(--muted); }
  .tabs { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; background:var(--surface); padding:4px; border-radius:12px; border:1px solid var(--hairline); }
  .tab { background:transparent; color:var(--muted); border:none; border-radius:9px; padding:10px 6px; font-weight:600; font-size:0.84rem; }
  .tab.active { background:var(--accent); color:#fff; }
  .card { background:var(--surface); border:1px solid var(--hairline); border-radius:16px; padding:16px; display:none; flex-direction:column; gap:12px; }
  .card.active { display:flex; }
  label { font-size:0.82rem; color:var(--muted); font-weight:600; }
  input[type=text], input[type=url], input[type=file] { width:100%; padding:12px; border-radius:10px; border:1px solid var(--hairline); background:var(--bg); color:var(--text); font-size:0.98rem; }
  .chips { display:flex; flex-wrap:wrap; gap:6px; }
  .chip { padding:7px 11px; border-radius:999px; border:1px solid var(--hairline); background:var(--bg); color:var(--text); font-size:0.8rem; }
  .chip.active { background:rgba(225,76,121,0.22); border-color:var(--accent); }
  .row { display:flex; gap:8px; }
  .btn { flex:1; padding:12px 14px; border-radius:10px; border:1px solid var(--hairline); background:#232A38; color:var(--text); font-weight:600; font-size:0.92rem; }
  .btn.primary { background:var(--accent); border-color:var(--accent); color:#fff; }
  .msg { padding:10px 12px; border-radius:10px; font-size:0.86rem; background:rgba(225,76,121,0.16); border:1px solid rgba(225,76,121,0.4); display:none; }
  .msg.ok { background:rgba(16,185,129,0.15); border-color:rgba(16,185,129,0.45); }
  .msg.show { display:block; }
</style>
</head>
<body>
<div class="wrap">
  <div>
    <h1>${escapeHtml(labels.title)}</h1>
    <p class="sub">${escapeHtml(labels.subtitle)}</p>
  </div>
  <div class="tabs">
    <button class="tab active" data-tab="ch">${escapeHtml(labels.tabChannel)}</button>
    <button class="tab" data-tab="vid">${escapeHtml(labels.tabVideo)}</button>
    <button class="tab" data-tab="imp">${escapeHtml(labels.tabImport)}</button>
  </div>
  <div id="msg" class="msg"></div>
  <section id="pane-ch" class="card active">
    <input id="ch-url" type="text" placeholder="${escapeHtml(labels.channelPlaceholder)}" />
    <label>${escapeHtml(labels.groupLabel)}</label>
    <div class="chips" id="group-chips">${groupChips}</div>
    <input id="ch-group" type="text" maxlength="40" placeholder="${escapeHtml(labels.groupLabel)}" />
    <button id="btn-add-ch" class="btn primary">${escapeHtml(labels.addBtn)}</button>
  </section>
  <section id="pane-vid" class="card">
    <input id="vid-url" type="text" placeholder="${escapeHtml(labels.videoPlaceholder)}" />
    <div class="row">
      <button id="btn-wl" class="btn">${escapeHtml(labels.watchLaterBtn)}</button>
      <button id="btn-play" class="btn primary">${escapeHtml(labels.playNowBtn)}</button>
    </div>
  </section>
  <section id="pane-imp" class="card">
    <p class="sub">${escapeHtml(labels.importHint)}</p>
    <input id="imp-file" type="file" accept=".csv,.opml,.xml,text/csv,text/xml" />
    <button id="btn-imp" class="btn primary">${escapeHtml(labels.importBtn)}</button>
  </section>
</div>
<script>
const BASE = '/t/${token}/api';
const msg = document.getElementById('msg');
function show(text, ok) {
  msg.textContent = text;
  msg.className = 'msg show' + (ok ? ' ok' : '');
}
document.querySelectorAll('.tab').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.card').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('pane-' + btn.dataset.tab).classList.add('active');
  };
});
document.querySelectorAll('#group-chips .chip').forEach(chip => {
  chip.onclick = () => {
    const inp = document.getElementById('ch-group');
    const already = chip.classList.contains('active');
    document.querySelectorAll('#group-chips .chip').forEach(c => c.classList.remove('active'));
    if (already) { inp.value = ''; }
    else { chip.classList.add('active'); inp.value = chip.dataset.group; }
  };
});
async function postJson(path, body) {
  const r = await fetch(BASE + path, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
  return r.json();
}
document.getElementById('btn-add-ch').onclick = async () => {
  const url = document.getElementById('ch-url').value.trim();
  const group = document.getElementById('ch-group').value.trim();
  if (!url) return;
  show('...', true);
  try {
    const res = await postJson('/add-channel', { url, group });
    if (res.ok) {
      document.getElementById('ch-url').value = '';
      show('✓ ' + (res.title || 'OK'), true);
    } else show(res.error || 'Error', false);
  } catch { show('Error', false); }
};
document.getElementById('btn-wl').onclick = async () => {
  const url = document.getElementById('vid-url').value.trim();
  if (!url) return;
  show('...', true);
  try {
    const res = await postJson('/watch-later', { url });
    if (res.ok) {
      document.getElementById('vid-url').value = '';
      show('✓ ' + (res.title || 'OK'), true);
    } else show(res.error || 'Error', false);
  } catch { show('Error', false); }
};
document.getElementById('btn-play').onclick = async () => {
  const url = document.getElementById('vid-url').value.trim();
  if (!url) return;
  show('...', true);
  try {
    const res = await postJson('/play-now', { url });
    if (res.ok) {
      document.getElementById('vid-url').value = '';
      show('▶ ' + (res.title || 'OK'), true);
    } else show(res.error || 'Error', false);
  } catch { show('Error', false); }
};
document.getElementById('btn-imp').onclick = async () => {
  const fileInput = document.getElementById('imp-file');
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  show('...', true);
  try {
    const text = await file.text();
    const r = await fetch(BASE + '/import', { method:'POST', headers:{'Content-Type':'text/plain'}, body:text });
    const res = await r.json();
    if (res.ok) show('✓ +' + (res.importedCount || 0), true);
    else show(res.error || 'Error', false);
  } catch { show('Error', false); }
};
</script>
</body>
</html>`;
}

export class QrCompanionServer {
  private server: http.Server | null = null;
  private token = '';
  private expiryTimer: NodeJS.Timeout | null = null;

  private tokenMatches(candidate: string): boolean {
    if (!this.token || candidate.length !== this.token.length) return false;
    try {
      return crypto.timingSafeEqual(
        Buffer.from(candidate, 'utf-8'),
        Buffer.from(this.token, 'utf-8'),
      );
    } catch {
      return false;
    }
  }

  async start(
    labels: QrCompanionLabels,
    handlers: QrCompanionHandlers,
  ): Promise<QrCompanionSessionInfo> {
    this.stop();

    const ip = pickLanIpv4();
    if (!ip) {
      throw new Error('no-lan-ip');
    }

    this.token = crypto.randomBytes(4).toString('hex');
    const expiresAt = Date.now() + SESSION_TTL_MS;

    const sendJson = (res: http.ServerResponse, status: number, payload: unknown) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(JSON.stringify(payload));
    };

    const server = http.createServer(async (req, res) => {
      const rawUrl = req.url ?? '/';
      const parsed = new URL(rawUrl, 'http://localhost');
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length < 2 || parts[0] !== 't' || !this.tokenMatches(parts[1])) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const rest = parts.slice(2).join('/');
      if (req.method === 'GET' && rest === '') {
        const html = renderMobileHtml(this.token, labels);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(html);
        return;
      }

      if (req.method === 'POST' && rest === 'api/add-channel') {
        try {
          const body = JSON.parse(await readBodyCapped(req, MAX_JSON_BYTES)) as {
            url?: unknown;
            group?: unknown;
          };
          const url = typeof body.url === 'string' ? body.url.trim() : '';
          const group = typeof body.group === 'string' ? body.group.trim() : '';
          const result = await handlers.onAddChannel(url, group);
          sendJson(res, result.ok ? 200 : 400, result);
        } catch (err) {
          sendJson(res, 400, {
            ok: false,
            error: err instanceof Error ? err.message : 'invalid-request',
          });
        }
        return;
      }

      if (req.method === 'POST' && rest === 'api/watch-later') {
        try {
          const body = JSON.parse(await readBodyCapped(req, MAX_JSON_BYTES)) as {
            url?: unknown;
          };
          const url = typeof body.url === 'string' ? body.url.trim() : '';
          const result = await handlers.onWatchLater(url);
          sendJson(res, result.ok ? 200 : 400, result);
        } catch (err) {
          sendJson(res, 400, {
            ok: false,
            error: err instanceof Error ? err.message : 'invalid-request',
          });
        }
        return;
      }

      if (req.method === 'POST' && rest === 'api/play-now') {
        try {
          const body = JSON.parse(await readBodyCapped(req, MAX_JSON_BYTES)) as {
            url?: unknown;
          };
          const url = typeof body.url === 'string' ? body.url.trim() : '';
          const result = await handlers.onPlayNow(url);
          sendJson(res, result.ok ? 200 : 400, result);
        } catch (err) {
          sendJson(res, 400, {
            ok: false,
            error: err instanceof Error ? err.message : 'invalid-request',
          });
        }
        return;
      }

      if (req.method === 'POST' && rest === 'api/import') {
        try {
          const rawText = await readBodyCapped(req, MAX_IMPORT_BYTES);
          const result = await handlers.onImportCsv(rawText);
          sendJson(res, result.ok ? 200 : 400, result);
        } catch (err) {
          sendJson(res, 400, {
            ok: false,
            error: err instanceof Error ? err.message : 'import-error',
          });
        }
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '0.0.0.0', () => resolve());
    });

    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      server.close();
      throw new Error('listen-failed');
    }

    this.server = server;
    this.expiryTimer = setTimeout(() => this.stop(), SESSION_TTL_MS);
    this.expiryTimer.unref();

    const url = `http://${ip}:${addr.port}/t/${this.token}`;
    const qrSvg = generateQrSvg(url);
    return { url, qrSvg, expiresAt };
  }

  stop(): void {
    if (this.expiryTimer) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
    if (this.server) {
      try {
        this.server.close();
      } catch {
        // Ignore close errors
      }
      this.server = null;
    }
    this.token = '';
  }
}
