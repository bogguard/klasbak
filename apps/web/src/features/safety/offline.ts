import { BRANDING_PATH } from '@klasbak/shared';

/*
 * Keeps the evacuation page on the phone, so it opens without a connection. The page knows best
 * which files it needs: the ones it just loaded. They are put in the cache that
 * public/evacuatie-sw.js serves from, and files of an older release are removed.
 */

const CACHE = 'evacuatie';
const PAGE = '/evacuatie';

function loadedAssets(): string[] {
  const elements = document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>(
    'script[src], link[rel="stylesheet"], link[rel="modulepreload"]',
  );
  const urls = [
    ...[...elements].map((element) => ('src' in element ? element.src : element.href)),
    ...performance.getEntriesByType('resource').map((entry) => entry.name),
  ];
  const assets = `${window.location.origin}/assets/`;
  return [...new Set(urls.filter((url) => url.startsWith(assets)))];
}

/** True when the page will open without a connection from now on. */
export async function keepForOffline(logoKey: string | undefined): Promise<boolean> {
  // The development server sends every source file apart; only a built release is kept.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !('caches' in window)) {
    return false;
  }
  try {
    await navigator.serviceWorker.register('/evacuatie-sw.js', { scope: PAGE });
    await document.fonts.ready;
    const cache = await caches.open(CACHE);
    const needed = [PAGE, ...loadedAssets()];
    const optional = [
      '/config.json',
      `/${BRANDING_PATH}`,
      logoKey ? `/${logoKey}` : '/favicon.svg',
    ];
    await Promise.all(needed.map((url) => keep(cache, url)));
    await Promise.all(optional.map((url) => keep(cache, url).catch(() => undefined)));
    const wanted = new Set(
      [...needed, ...optional].map((url) => new URL(url, window.location.origin).href),
    );
    for (const request of await cache.keys()) {
      if (!wanted.has(request.url)) await cache.delete(request);
    }
    return true;
  } catch {
    // No connection now: what was kept before still works.
    return isKept();
  }
}

async function keep(cache: Cache, url: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not keep ${url}`);
  await cache.put(url, response);
}

async function isKept(): Promise<boolean> {
  try {
    return Boolean(await (await caches.open(CACHE)).match(PAGE));
  } catch {
    return false;
  }
}

/** With the last class removed from the phone, nothing has to stay. */
export async function forgetOffline(): Promise<void> {
  try {
    await caches.delete(CACHE);
    const registration = await navigator.serviceWorker.getRegistration(PAGE);
    await registration?.unregister();
  } catch {
    // Nothing was kept.
  }
}
