// Find a recipe video for a dish by scraping the first YouTube search result through the
// allorigins.win CORS proxy. Only call this for dishes in the user's current plan.
const CACHE_KEY = 'sopa.videoLinks';
const PROXY = 'https://api.allorigins.win/raw?url=';

const readCache = () => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { return {}; }
};
const writeCache = (c) => {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch {}
};

export const getVideoLinks = () => readCache();

export const getCachedVideo = (dishName) => readCache()[dishName] || null;

// Manual override from the Dish Library. Empty url clears it.
export const setVideoOverride = (dishName, url) => {
  const c = readCache();
  if (url) c[dishName] = { url, manual: true, at: Date.now() };
  else delete c[dishName];
  writeCache(c);
};

export const youtubeSearchUrl = (dishName) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${dishName} recipe`)}`;

const inflight = new Map();

export const findRecipeVideo = async (dishName) => {
  if (!dishName) return null;
  const cached = getCachedVideo(dishName);
  if (cached) return cached.url;
  if (inflight.has(dishName)) return inflight.get(dishName);

  const p = (async () => {
    try {
      const res = await fetch(PROXY + encodeURIComponent(youtubeSearchUrl(dishName)));
      if (!res.ok) throw new Error(`proxy ${res.status}`);
      const html = await res.text();
      const m = html.match(/"videoId":"([\w-]{11})"/);
      if (!m) throw new Error('no video found');
      const url = `https://www.youtube.com/watch?v=${m[1]}`;
      const c = readCache();
      c[dishName] = { url, manual: false, at: Date.now() };
      writeCache(c);
      return url;
    } catch {
      return null;
    } finally {
      inflight.delete(dishName);
    }
  })();
  inflight.set(dishName, p);
  return p;
};

// Resolve videos for every dish in a plan (deduped). Sequential to be gentle on the proxy.
export const findVideosForPlan = async (plan) => {
  const names = new Set();
  (plan || []).forEach((day) => ['breakfast', 'lunch', 'dinner'].forEach((s) => {
    if (day?.[s]?.name) names.add(day[s].name);
  }));
  const out = {};
  for (const n of names) {
    // eslint-disable-next-line no-await-in-loop
    out[n] = await findRecipeVideo(n);
  }
  return out;
};
