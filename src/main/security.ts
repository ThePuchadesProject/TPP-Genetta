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

const DRM_STREAMING_SAFELIST: ReadonlySet<string> = new Set([
  'youtube.com',
  'youtu.be',
  'googlevideo.com',
  'ytimg.com',
  'ggpht.com',
  'googleapis.com',
  'gstatic.com',
  'widevine.com',
  'netflix.com',
  'nflxvideo.net',
  'nflxext.com',
  'nflximg.net',
  'nflxso.net',
  'disneyplus.com',
  'bamgrid.com',
  'dssott.com',
  'primevideo.com',
  'amazonvideo.com',
  'aiv-cdn.net',
  'max.com',
  'hbomax.com',
  'hbo.com',
  'dazn.com',
  'dazn-api.com',
  'dazndn.com',
  'movistarplus.es',
  'telefonica.com',
  'twitch.tv',
  'ttvnw.net',
  'jtvnw.net',
  'crunchyroll.com',
  'vrv.co',
  'spotify.com',
  'scdn.co',
  'spotifycdn.com',
  'soundcloud.com',
  'sndcdn.com',
  'ivoox.com',
  'audible.com',
  'audible.es',
  'apple.com',
  'mzstatic.com',
  'rtve.es',
  'atresplayer.com',
  'mitele.es',
  '3cat.cat',
  'bbc.co.uk',
  'bbci.co.uk',
  'plex.tv',
  'plex.direct',
  'vimeo.com',
  'vimeocdn.com',
  'akamaized.net',
  'cloudfront.net',
  'fastly.net',
  'github.com',
  'githubusercontent.com',
]);

const AD_TRACKER_DOMAINS: ReadonlySet<string> = new Set([
  // Google ad / analytics / tag networks
  'google-analytics.com',
  'googletagmanager.com',
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.com',
  'pagead2.googlesyndication.com',
  'fundingchoicesmessages.google.com',
  'tpc.googlesyndication.com',
  // Programmatic SSP / DSP / retargeting
  'adnxs.com',
  'criteo.com',
  'criteo.net',
  'taboola.com',
  'outbrain.com',
  'rubiconproject.com',
  'pubmatic.com',
  'openx.net',
  'casalemedia.com',
  'indexww.com',
  'smartadserver.com',
  'adform.net',
  'adroll.com',
  'adsrvr.org',
  'amazon-adsystem.com',
  'bidswitch.net',
  'bluekai.com',
  'demdex.net',
  'flashtalking.com',
  'gumgum.com',
  'id5-sync.com',
  'innovid.com',
  'krxd.net',
  'liveramp.com',
  'lotame.com',
  'mathtag.com',
  'media.net',
  'mediavine.com',
  'mgid.com',
  'moatads.com',
  'onetag-sys.com',
  'permutive.com',
  'quantserve.com',
  'quantcount.com',
  'revcontent.com',
  'richaudience.com',
  'rlcdn.com',
  'rtbhouse.com',
  'sharethrough.com',
  'simpli.fi',
  'sonobi.com',
  'spotxchange.com',
  'springserve.com',
  'tapad.com',
  'teads.tv',
  'triplelift.com',
  'undertone.com',
  'yieldmo.com',
  'zemanta.com',
  'zedo.com',
  'adcolony.com',
  'adtech.de',
  'adtechus.com',
  'advertising.com',
  'agkn.com',
  'betrad.com',
  'bkrtx.com',
  'bounceexchange.com',
  'carbonads.net',
  'connatix.com',
  'contextweb.com',
  'conversantmedia.com',
  'crwdcntrl.net',
  'dotomi.com',
  'e-planning.net',
  'everesttech.net',
  'eyeota.net',
  'fastclick.net',
  'freewheel.tv',
  'fwmrm.net',
  'lijit.com',
  'mookie1.com',
  'narrativ.com',
  'nexac.com',
  'owneriq.net',
  'pghub.io',
  'primis.tech',
  'rhythmone.com',
  'serving-sys.com',
  'skimresources.com',
  'sovrn.com',
  'stickyadstv.com',
  'tribalfusion.com',
  'turn.com',
  'yieldlab.net',
  // Popunder / aggressive ad networks
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'propellerclick.com',
  'exoclick.com',
  'exosrv.com',
  'juicyads.com',
  'trafficjunky.net',
  'clickadu.com',
  'hilltopads.net',
  'adcash.com',
  'adsterra.com',
  'admaven.com',
  'monetag.com',
  'realsrv.com',
  'popmyads.com',
  'popunder.net',
  'clickaine.com',
  'trafficstars.com',
  'tsyndicate.com',
  'onclkds.com',
  'onclickads.net',
  'syndication.exoclick.com',
  'highperformanceformat.com',
  // Analytics, attribution & session replay
  'scorecardresearch.com',
  'hotjar.com',
  'hotjar.io',
  'mixpanel.com',
  'segment.io',
  'segment.com',
  'amplitude.com',
  'newrelic.com',
  'nr-data.net',
  'clarity.ms',
  'bat.bing.com',
  'chartbeat.com',
  'chartbeat.net',
  'branch.io',
  'fullstory.com',
  'mouseflow.com',
  'crazyegg.com',
  'heap.io',
  'heapanalytics.com',
  'logrocket.com',
  'logrocket.io',
  'bugsnag.com',
  'rollbar.com',
  'sentry.io',
  'kissmetrics.com',
  'optimizely.com',
  'omtrdc.net',
  '2o7.net',
  'imrworldwide.com',
  'comscore.com',
  'appsflyer.com',
  'adjust.com',
  'kochava.com',
  'onesignal.com',
  'braze.com',
  'clevertap.com',
  'hs-analytics.net',
  'hs-scripts.com',
  'marketo.net',
  'mktoresp.com',
  'pardot.com',
  'mc.yandex.ru',
  'an.yandex.ru',
  'pixel.wp.com',
  'stats.wp.com',
  'intercom.io',
  'intercomcdn.com',
  'luckyorange.com',
  'smartlook.com',
  'inspectlet.com',
  'contentsquare.net',
  'walkme.com',
  'pendo.io',
  'mparticle.com',
  'tealiumiq.com',
  'tiqcdn.com',
  // Social & verification pixels
  'connect.facebook.net',
  'analytics.tiktok.com',
  'ads-twitter.com',
  'analytics.twitter.com',
  'px.ads.linkedin.com',
  'tr.snapchat.com',
  'ct.pinterest.com',
  'ads.reddit.com',
  'alb.reddit.com',
  'events.redditmedia.com',
  'doubleverify.com',
  'adsafeprotected.com',
  // Mobile/web ad SDKs
  'unityads.unity3d.com',
  'applovin.com',
  'vungle.com',
  'inmobi.com',
  'chartboost.com',
  'ironsrc.com',
  'smaato.net',
  'fyber.com',
  'startappservice.com',
  'tapjoy.com',
]);

const TRACKER_PATH_PATTERNS: ReadonlyArray<string> = [
  'bing.com/bat.js',
  'yandex.ru/metrika',
];

const POPUP_AD_PATTERNS: ReadonlyArray<string> = [
  '/popunder',
  '/afu.php',
  '/redirect.php?',
  'utm_source=pop',
  '/click?zoneid=',
  'doubleclick',
  'clicktracker',
];

function isPrivateOrLocalHost(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (host === 'localhost' || host === '::1' || host.endsWith('.local')) {
    return true;
  }
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 127 || a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function matchesDomainSet(host: string, set: ReadonlySet<string>): boolean {
  let curr = host.toLowerCase();
  while (curr) {
    if (set.has(curr)) return true;
    const dot = curr.indexOf('.');
    if (dot === -1) break;
    curr = curr.slice(dot + 1);
  }
  return false;
}

export function getShieldDomainCount(): number {
  return AD_TRACKER_DOMAINS.size;
}

export function isTrackerUrl(rawUrl: string): boolean {
  const host = extractDomain(rawUrl);
  if (!host) return false;
  if (isPrivateOrLocalHost(host) || matchesDomainSet(host, DRM_STREAMING_SAFELIST)) {
    return false;
  }
  if (matchesDomainSet(host, AD_TRACKER_DOMAINS)) {
    return true;
  }
  const lower = rawUrl.toLowerCase();
  for (const pattern of TRACKER_PATH_PATTERNS) {
    if (lower.includes(pattern)) return true;
  }
  return false;
}

export function isBlockedPopupUrl(targetUrl: string, openerUrl?: string): boolean {
  if (isTrackerUrl(targetUrl)) return true;
  const targetHost = extractDomain(targetUrl);
  if (!targetHost) return false;
  if (
    isPrivateOrLocalHost(targetHost) ||
    matchesDomainSet(targetHost, DRM_STREAMING_SAFELIST)
  ) {
    return false;
  }
  if (openerUrl) {
    const openerHost = extractDomain(openerUrl);
    if (openerHost) {
      const stripWww = (h: string) => h.replace(/^www\./, '');
      const th = stripWww(targetHost);
      const oh = stripWww(openerHost);
      if (th === oh || th.endsWith(`.${oh}`) || oh.endsWith(`.${th}`)) {
        return false;
      }
    }
  }
  const lower = targetUrl.toLowerCase();
  for (const pattern of POPUP_AD_PATTERNS) {
    if (lower.includes(pattern)) return true;
  }
  return false;
}
