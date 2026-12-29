import http from 'http';
import fs from 'fs';
import path from 'path';

export interface LocalTestServer {
  url: string;
  close: () => Promise<void>;
}

const MIME_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.vtt': 'text/vtt; charset=utf-8',
};

const CLIPS = [
  { file: 'h264-24fps.mp4', label: 'H.264 24 fps' },
  { file: 'h264-30fps.mp4', label: 'H.264 30 fps' },
  { file: 'h264-60fps.mp4', label: 'H.264 60 fps' },
  { file: 'hevc-24fps.mp4', label: 'HEVC 24 fps' },
  { file: 'vp9-24fps.webm', label: 'VP9 24 fps' },
  { file: 'av1-24fps.mkv', label: 'AV1 24 fps' },
];

function buildIndexHtml(videosDir: string): string {
  const buttons = CLIPS.map((clip) => {
    const exists = fs.existsSync(path.join(videosDir, clip.file));
    const disabledAttr = exists ? '' : ' disabled';
    const note = exists ? '' : ' (no generado)';
    return `<button type="button" class="clip-btn" data-src="/${clip.file}"${disabledAttr}>${clip.label}${note}</button>`;
  }).join('\n      ');

  const firstExisting = CLIPS.find((c) => fs.existsSync(path.join(videosDir, c.file)));
  const initialSrc = firstExisting ? `/${firstExisting.file}` : '';

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>TPP Genetta — Local Video Test</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      background: #10131A;
      color: #F2F0F4;
      font-family: system-ui, -apple-system, sans-serif;
    }
    h1 {
      font-size: 18px;
      margin: 0 0 12px 0;
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }
    .clip-btn {
      background: #1B202B;
      color: #F2F0F4;
      border: 1px solid #872E48;
      border-radius: 6px;
      padding: 8px 12px;
      font-size: 13px;
      cursor: pointer;
    }
    .clip-btn.active {
      background: #E14C79;
      color: #10131A;
      border-color: #E14C79;
      font-weight: 600;
    }
    .clip-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .player-wrap {
      background: #000;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid #1B202B;
      max-width: 100%;
    }
    video {
      display: block;
      width: 100%;
      max-height: 70vh;
      background: #000;
    }
    .status {
      margin-top: 10px;
      font-size: 13px;
      color: #c8c4cf;
    }
    .warn {
      margin-top: 12px;
      padding: 10px 12px;
      background: #1B202B;
      border-left: 3px solid #E14C79;
      font-size: 13px;
    }
  </style>
</head>
<body>
  <h1>Pruebas locales sin DRM (VA-API / FG / Filtros / Subtítulos)</h1>
  <div class="controls">
    ${buttons}
  </div>
  ${
    initialSrc
      ? `<div class="player-wrap">
    <video id="player" controls autoplay loop playsinline src="${initialSrc}">
      <track kind="subtitles" srclang="es" label="Test" default src="/subtitles.vtt" />
    </video>
  </div>
  <div class="status" id="status">Clip actual: ${initialSrc}</div>`
      : `<div class="warn">No se encontraron vídeos de prueba en <code>logs/test-videos/</code>. Ejecuta <code>pnpm run gen:videos</code>.</div>`
  }
  <script>
    const video = document.getElementById('player');
    const statusEl = document.getElementById('status');
    const buttons = Array.from(document.querySelectorAll('.clip-btn'));
    const initialBtn = buttons.find((b) => !b.disabled);
    if (initialBtn) initialBtn.classList.add('active');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.getAttribute('data-src');
        if (!src || !video) return;
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        video.src = src;
        video.play().catch(() => {});
        if (statusEl) statusEl.textContent = 'Clip actual: ' + src;
      });
    });
  </script>
</body>
</html>`;
}

export function startLocalTestServer(videosDir: string): Promise<LocalTestServer> {
  const resolvedRoot = path.resolve(videosDir);

  const server = http.createServer((req, res) => {
    const reqPath = (req.url ?? '/').split('?')[0];

    if (reqPath === '/' || reqPath === '/index.html') {
      const html = buildIndexHtml(resolvedRoot);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(html);
      return;
    }

    const baseName = path.basename(decodeURIComponent(reqPath));
    const filePath = path.resolve(resolvedRoot, baseName);
    if (!filePath.startsWith(resolvedRoot + path.sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.stat(filePath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
      const total = stat.size;
      const range = req.headers.range;

      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match) {
          res.writeHead(416, { 'Content-Range': `bytes */${total}` });
          res.end();
          return;
        }
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
          res.writeHead(416, { 'Content-Range': `bytes */${total}` });
          res.end();
          return;
        }
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': contentType,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': total,
          'Accept-Ranges': 'bytes',
          'Content-Type': contentType,
        });
        fs.createReadStream(filePath).pipe(res);
      }
    });
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Could not determine local server address'));
        return;
      }
      resolve({
        url: `http://127.0.0.1:${addr.port}/`,
        close: () =>
          new Promise<void>((resClose) => {
            server.close(() => resClose());
          }),
      });
    });
  });
}
