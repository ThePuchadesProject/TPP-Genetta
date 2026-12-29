import crypto from 'crypto';
import type { UrlValidationResult } from '../shared/types.js';

export function hashPin(pin: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 32).toString('hex');
  return { salt, hash };
}

export function verifyPin(pin: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(pin, salt, 32);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function validateServiceUrl(raw: string): UrlValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'invalid' };
  }
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:') {
      return { ok: true, url: parsed.toString(), isHttps: true };
    }
    if (parsed.protocol === 'http:') {
      return { ok: true, url: parsed.toString(), isHttps: false };
    }
    return { ok: false, error: 'protocol' };
  } catch {
    return { ok: false, error: 'invalid' };
  }
}

export function extractDomain(rawUrl: string): string | null {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return host || null;
  } catch {
    return null;
  }
}

export function normalizeAllowedDomain(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  if (trimmed.includes('://')) {
    return extractDomain(trimmed);
  }
  const clean = trimmed.replace(/^www\./, '').replace(/^\.+/, '');
  return clean || null;
}

export function deriveAllowedDomainsFromUrls(urls: string[]): string[] {
  const set = new Set<string>();
  for (const raw of urls) {
    const host = extractDomain(raw);
    if (!host) continue;
    set.add(host.replace(/^www\./, ''));
  }
  return Array.from(set);
}

export function isHostAllowedForKids(rawUrl: string, allowedDomains: string[]): boolean {
  const host = extractDomain(rawUrl);
  if (!host) return false;
  for (const entry of allowedDomains) {
    const domain = entry.toLowerCase().replace(/^www\./, '').replace(/^\.+/, '');
    if (!domain) continue;
    if (host === domain || host.endsWith(`.${domain}`)) {
      return true;
    }
  }
  return false;
}

const TRACKER_DOMAINS: ReadonlyArray<string> = [
  'google-analytics.com',
  'googletagmanager.com',
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'scorecardresearch.com',
  'hotjar.com',
  'mixpanel.com',
  'segment.io',
  'segment.com',
  'amplitude.com',
  'newrelic.com',
  'nr-data.net',
  'clarity.ms',
  'outbrain.com',
  'taboola.com',
  'criteo.com',
  'criteo.net',
  'quantserve.com',
  'adnxs.com',
  'rubiconproject.com',
  'pubmatic.com',
  'openx.net',
  'bing.com/bat.js',
  'bat.bing.com',
  'chartbeat.com',
  'chartbeat.net',
  'branch.io',
  'fullstory.com',
  'mouseflow.com',
  'crazyegg.com',
];

export function isTrackerUrl(rawUrl: string): boolean {
  const host = extractDomain(rawUrl);
  if (!host) return false;
  for (const entry of TRACKER_DOMAINS) {
    if (entry.includes('/')) {
      if (rawUrl.toLowerCase().includes(entry)) return true;
      continue;
    }
    if (host === entry || host.endsWith(`.${entry}`)) {
      return true;
    }
  }
  return false;
}
