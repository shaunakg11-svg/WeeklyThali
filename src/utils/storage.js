import { defaultProfile, migrateProfile } from './profile';

export const PREFIX = 'sopa.';
const LEGACY_PREFIX = 'wt.';

const KEYS = {
  profile: 'sopa.profile.v2',
  plan: 'sopa.plan.v2',
  insight: 'sopa.insight.v2',
  groceryDone: 'sopa.groceryDone.v2',
  onboarding: 'sopa.onboardingComplete.v1',
  leftoverHistory: 'sopa.leftoverHistory.v1',
  installDismissed: 'sopa.installDismissed.v1',
  cookHistory: 'sopa.cookHistory',
  brandDefaults: 'sopa.brandDefaults',
  todayPlan: 'sopa.todayPlan',
  batchPlan: 'sopa.batchPlan',
  gcalEvents: 'sopa.gcalEvents',
  homeMode: 'sopa.homeMode',
};

const DAILY_CHECKIN_PREFIX = 'sopa.dailyCheckin.';
const COOK_ACK_PREFIX = 'sopa.cookAck.';
const COOK_SENT_PREFIX = 'sopa.cookSent.';

// One-time migration from the WeeklyThali era: copy every wt.* key to sopa.*, then delete the old one.
// Runs before the first render (see index.js). Never overwrites a sopa.* key that already exists.
export const migrateLegacyStorage = () => {
  try {
    const legacy = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LEGACY_PREFIX)) legacy.push(k);
    }
    legacy.forEach((k) => {
      const nk = PREFIX + k.slice(LEGACY_PREFIX.length);
      if (localStorage.getItem(nk) === null) localStorage.setItem(nk, localStorage.getItem(k));
      localStorage.removeItem(k);
    });
    return legacy.length;
  } catch {
    return 0;
  }
};

const read = (k, fallback) => {
  try {
    const raw = localStorage.getItem(k);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
};

export const getProfile = () => {
  const stored = read(KEYS.profile, null);
  if (stored && typeof stored === 'object') {
    const migrated = migrateProfile({ ...defaultProfile(), ...stored }, stored);
    write(KEYS.profile, migrated);
    return migrated;
  }
  const p = defaultProfile();
  write(KEYS.profile, p);
  return p;
};

export const saveProfile = (p) => write(KEYS.profile, p);

export const getPlan = () => read(KEYS.plan, null);
export const savePlan = (plan) => write(KEYS.plan, plan);

export const getTodayPlan = () => read(KEYS.todayPlan, null);
export const saveTodayPlan = (p) => write(KEYS.todayPlan, p);

export const getInsight = () => read(KEYS.insight, '');
export const saveInsight = (s) => write(KEYS.insight, s);

export const getGroceryDone = () => read(KEYS.groceryDone, {});
export const saveGroceryDone = (m) => write(KEYS.groceryDone, m);

export const getOnboardingComplete = () => read(KEYS.onboarding, false) === true;
export const setOnboardingComplete = (v) => write(KEYS.onboarding, !!v);

export const getHomeMode = () => read(KEYS.homeMode, 'week');
export const saveHomeMode = (m) => write(KEYS.homeMode, m);

// Today's date as YYYY-MM-DD in local timezone.
export const dateKey = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// YYYYMMDD — used in the cook acknowledgement link.
export const compactDateKey = (d = new Date()) => dateKey(d).replace(/-/g, '');

export const getDailyCheckin = (date = dateKey()) =>
  read(DAILY_CHECKIN_PREFIX + date, null);

export const saveDailyCheckin = (data, date = dateKey()) =>
  write(DAILY_CHECKIN_PREFIX + date, data);

// Leftover history is a list keyed by date with {date, slot, dishName, status}.
export const getLeftoverHistory = () => read(KEYS.leftoverHistory, []);
export const saveLeftoverHistory = (list) => write(KEYS.leftoverHistory, list);

export const upsertLeftoverEntry = (entry) => {
  const list = getLeftoverHistory();
  const idx = list.findIndex((x) => x.date === entry.date && x.slot === entry.slot);
  if (idx >= 0) list[idx] = { ...list[idx], ...entry };
  else list.unshift(entry);
  saveLeftoverHistory(list.slice(0, 30));
};

// ---- Cook history (learn regulars) ----
// Entries: { date: 'YYYY-MM-DD', meal: 'breakfast'|'lunch'|'dinner', dishName, status: 'cooked'|'different'|'ordered' }
export const getCookHistory = () => read(KEYS.cookHistory, []);

export const logCookEntries = (entries) => {
  const list = getCookHistory().filter(
    (x) => !entries.some((e) => e.date === x.date && e.meal === x.meal)
  );
  write(KEYS.cookHistory, [...entries, ...list].slice(0, 400));
};

export const hasLoggedCook = (date = dateKey()) => getCookHistory().some((x) => x.date === date);

// ---- Brand defaults ----
export const getBrandDefaults = () => read(KEYS.brandDefaults, {});
export const saveBrandDefault = (item, brand) => {
  const m = getBrandDefaults();
  m[item] = brand;
  write(KEYS.brandDefaults, m);
};

// ---- Sunday batch ----
export const getBatchPlan = () => read(KEYS.batchPlan, null);
export const saveBatchPlan = (p) => write(KEYS.batchPlan, p);

// ---- Calendar events cache ----
export const getGcalEvents = () => read(KEYS.gcalEvents, { fetchedAt: 0, events: [], overrides: {} });
export const saveGcalEvents = (v) => write(KEYS.gcalEvents, v);

// ---- Cook WhatsApp ----
export const getCookAck = (compactDate) => read(COOK_ACK_PREFIX + compactDate, null);
export const setCookAck = (compactDate, ts = Date.now()) => write(COOK_ACK_PREFIX + compactDate, ts);
export const getCookSent = (compactDate) => read(COOK_SENT_PREFIX + compactDate, null);
export const setCookSent = (compactDate, ts = Date.now()) => write(COOK_SENT_PREFIX + compactDate, ts);

export const getInstallDismissed = () => read(KEYS.installDismissed, false) === true;
export const setInstallDismissed = (v) => write(KEYS.installDismissed, !!v);

export const resetAll = () => {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX)) localStorage.removeItem(k);
  }
};
