// 7-day trial, no card. Locks after 7 days OR 20 generations, whichever comes first.
export const TRIAL_DAYS = 7;
export const TRIAL_GENERATIONS = 20;

const K = {
  started: 'sopa.trialStarted',
  generations: 'sopa.generationCount',
  plus: 'sopa.plusActive',
  savingsBannerSeen: 'sopa.savingsBannerDismissed',
};

const num = (k) => Number(localStorage.getItem(k) || 0);

export const getTrialStarted = () => num(K.started) || null;
export const startTrial = (ts = Date.now()) => {
  if (!getTrialStarted()) localStorage.setItem(K.started, String(ts));
};

export const getGenerationCount = () => num(K.generations);
export const countGeneration = () => localStorage.setItem(K.generations, String(getGenerationCount() + 1));

// Set by hand (or a future Stripe/Razorpay webhook) once someone has paid.
export const isPlus = () => localStorage.getItem(K.plus) === '1';

export const trialStatus = () => {
  const started = getTrialStarted();
  const used = getGenerationCount();
  if (isPlus()) return { plus: true, locked: false, daysLeft: null, generationsLeft: null, started };
  if (!started) return { plus: false, locked: false, daysLeft: TRIAL_DAYS, generationsLeft: TRIAL_GENERATIONS, started: null };
  const elapsedDays = (Date.now() - started) / 86400000;
  const daysLeft = Math.max(0, Math.ceil(TRIAL_DAYS - elapsedDays));
  const generationsLeft = Math.max(0, TRIAL_GENERATIONS - used);
  return {
    plus: false,
    locked: daysLeft === 0 || generationsLeft === 0,
    daysLeft,
    generationsLeft,
    started,
  };
};

export const savingsBannerDismissed = () => localStorage.getItem(K.savingsBannerSeen) === '1';
export const dismissSavingsBanner = () => localStorage.setItem(K.savingsBannerSeen, '1');
