import {
  LoadStats,
  type HlsConfig,
  type Loader,
  type LoaderCallbacks,
  type LoaderConfiguration,
  type LoaderContext,
  type LoaderStats,
} from 'hls.js';

export class GenettaHlsLoader implements Loader<LoaderContext> {
  context: LoaderContext | null = null;
  stats: LoaderStats = new LoadStats();
  private aborted = false;
  private destroyed = false;

  constructor(_config: HlsConfig) {
    // Config not needed; requests are proxied through the main process contentSession.
  }

  getCacheAge(): number | null {
    return null;
  }

  getResponseHeader(_name: string): string | null {
    return null;
  }

  abort(): void {
    this.aborted = true;
    this.stats.aborted = true;
  }

  destroy(): void {
    this.abort();
    this.destroyed = true;
    this.context = null;
  }

  load(
    context: LoaderContext,
    _config: LoaderConfiguration,
    callbacks: LoaderCallbacks<LoaderContext>,
  ): void {
    this.context = context;
    this.aborted = false;
    this.destroyed = false;
    this.stats = new LoadStats();
    const start = performance.now();
    this.stats.loading.start = start;

    const isBinary = context.responseType === 'arraybuffer';
    window.genetta
      .fetchM3uResource(context.url, isBinary ? 'arraybuffer' : 'text')
      .then((res) => {
        if (this.aborted || this.destroyed) {
          callbacks.onAbort?.(this.stats, context, null);
          return;
        }
        const now = performance.now();
        this.stats.loading.first = now;
        this.stats.loading.end = now;

        if (!res.ok) {
          callbacks.onError(
            { code: res.status || 0, text: res.error || 'fetch-failed' },
            context,
            null,
            this.stats,
          );
          return;
        }

        const finalUrl = res.url || context.url;
        if (isBinary) {
          const bytes = res.buffer ?? new Uint8Array(0);
          const arrayBuf = bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength,
          ) as ArrayBuffer;
          this.stats.loaded = arrayBuf.byteLength;
          this.stats.total = arrayBuf.byteLength;
          this.stats.chunkCount = 1;
          callbacks.onSuccess(
            { url: finalUrl, data: arrayBuf },
            this.stats,
            context,
            null,
          );
          return;
        }

        const text = res.text ?? '';
        this.stats.loaded = text.length;
        this.stats.total = text.length;
        this.stats.chunkCount = 1;
        callbacks.onSuccess({ url: finalUrl, data: text }, this.stats, context, null);
      })
      .catch((err) => {
        if (this.aborted || this.destroyed) {
          callbacks.onAbort?.(this.stats, context, null);
          return;
        }
        const now = performance.now();
        this.stats.loading.end = now;
        callbacks.onError(
          { code: 0, text: err instanceof Error ? err.message : String(err) },
          context,
          null,
          this.stats,
        );
      });
  }
}
