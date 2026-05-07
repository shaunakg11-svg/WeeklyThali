import { defaultProfile } from './profile';

const KEYS = {
  profile: 'wt.profile.v2',
  plan: 'wt.plan.v2',
  insight: 'wt.insight.v2',
  groceryDone: 'wt.groceryDone.v2',
  onboarding: 'wt.onboardingComplete.v1',
  leftoverHistory: 'wt.leftoverHistory.v1',
  installDismissed: 'wt.installDismissed.v1',
};

const DAILY_CHECKIN_PREFIX = 'wt.dailyCheckin.';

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
    return { ...defaultProfile(), ...stored };
  }
  const p = defaultProfile();
  write(KEYS.profile, p);
  return p;
};

export const saveProfile = (p) => write(KEYS.profile, p);

export const getPlan = () => read(KEYS.plan, null);
export const savePlan = (plan) => write(KEYS.plan, plan);

export const getInsight = () => read(KEYS.insight, '');
export const saveInsight = (s) => write(KEYS.insight, s);

export const getGroceryDone = () => read(KEYS.groceryDone, {});
export const saveGroceryDone = (m) => write(KEYS.groceryDone, m);

export const getOnboardingComplete = () => read(KEYS.onboarding, false) === true;
export const setOnboardingComplete = (v) => write(KEYS.onboarding, !!v);

// Today's date as YYYY-MM-DD in local timezone.
export const dateKey = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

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

export const getInstallDismissed = () => read(KEYS.installDismissed, false) === true;
export const setInstallDismissed = (v) => write(KEYS.installDismissed, !!v);

export const resetAll = () => {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  // Also wipe per-date check-in entries.
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && k.startsWith(DAILY_CHECKIN_PREFIX)) localStorage.removeItem(k);
  }
};
