import { DAYS, SLOTS, todayIndex } from './planner';
import {
  dateKey, compactDateKey, getCookSent, getCookAck, hasLoggedCook,
} from './storage';
import { cookReady } from './cook';

export const notificationsSupported = () =>
  typeof window !== 'undefined' && 'Notification' in window;

export const notificationPermission = () =>
  notificationsSupported() ? Notification.permission : 'unsupported';

export const requestNotificationPermission = async () => {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
};

const isStandalone = () => {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
  if (window.navigator && window.navigator.standalone) return true;
  return false;
};

export const installedAsApp = () => isStandalone();

// options: { url, tag, actions: [{ action, title, url }] }
// Action buttons only render when shown through the service worker (installed PWA / Chrome).
const showNotification = async (title, body, options = {}) => {
  const actions = (options.actions || []).map(({ action, title: t }) => ({ action, title: t }));
  const actionUrls = {};
  (options.actions || []).forEach((a) => { actionUrls[a.action] = a.url; });
  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/icon.svg',
          badge: '/icon.svg',
          tag: options.tag,
          actions,
          data: { url: options.url || '/', actionUrls },
        });
        return;
      }
    }
    // eslint-disable-next-line no-new
    new Notification(title, { body });
  } catch {
    // Browser tab without service worker — drop silently.
  }
};

const firedFlagKey = (kind, dk) => `sopa.notif.${kind}.${dk}`;

const fireOncePerDay = async (kind, title, body, options) => {
  const key = firedFlagKey(kind, dateKey());
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    await showNotification(title, body, options);
  } catch {}
};

const minutesNow = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

const parseHHMM = (s, fallback) => {
  const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};

// True from `at` until `at + windowMin` — catches the time even if the app opened a bit late.
const inWindow = (at, windowMin = 120) => {
  const now = minutesNow();
  return now >= at && now < at + windowMin;
};

const overnightPrepBlurb = (dish) => {
  const g = dish.groceries || [];
  if (g.some((x) => /chickpea|chole/.test(x))) return `Soak chickpeas overnight for ${dish.name}`;
  if (g.some((x) => /rajma/.test(x))) return `Soak rajma overnight for ${dish.name}`;
  if (g.some((x) => /dosa\s*batter|idli\s*batter/.test(x))) return `Set the batter tonight for ${dish.name}`;
  if (g.some((x) => /oats/.test(x))) return `Set up ${dish.name} in the fridge tonight`;
  return `Prep ahead tonight for ${dish.name}`;
};

const mealLine = (day) => SLOTS
  .map((s) => (day?.eatOut?.[s] ? `${s}: out` : day?.[s]?.name))
  .filter(Boolean)
  .join(' · ');

export const checkAndFireNotifications = async ({ plan, profile, todayPlan }) => {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  if (!profile) return;
  const today = todayPlan || plan?.[todayIndex()];
  const hour = new Date().getHours();

  // Prep reminders (8 PM overnight prep, 8–11 AM long cook heads-up)
  if (profile.prepNotifications && plan?.length) {
    if (hour >= 20) {
      const tomorrow = plan[(todayIndex() + 1) % DAYS.length];
      const overnight = SLOTS.map((s) => tomorrow?.[s]).filter((d) => d && d.prepDayOffset === -1);
      if (overnight.length) await fireOncePerDay('eve', '🍲 Prep for tomorrow', overnightPrepBlurb(overnight[0]));
    }
    if (hour >= 8 && hour < 11 && today) {
      const longCook = SLOTS.map((s) => today[s]).filter((d) => d && d.prep >= 30 && d.prepDayOffset !== -1);
      if (longCook.length) {
        await fireOncePerDay('morn', "🌅 Today's cook", `Heads-up: ${longCook[0].name} takes about ${longCook[0].prep} min today`);
      }
    }
  }

  // Daily breakfast nudge with today's 3 meals.
  if (profile.breakfastNudge && today && inWindow(parseHHMM(profile.breakfastTime, 450))) {
    await fireOncePerDay('breakfast', "Today's meals 🍽️", mealLine(today) || 'Open Sopa to see today', { url: '/?view=today', tag: 'sopa-today' });
  }

  // 10 PM: did you cook today's plan?
  if (profile.eodCheck && today && inWindow(22 * 60, 120) && !hasLoggedCook()) {
    await fireOncePerDay('eod', 'Did you cook today\'s plan?', mealLine(today), {
      url: '/?cooklog=prompt',
      tag: 'sopa-eod',
      actions: [
        { action: 'yes', title: 'Yes', url: '/?cooklog=cooked' },
        { action: 'different', title: 'Different', url: '/?cooklog=different' },
        { action: 'ordered', title: 'Ordered out', url: '/?cooklog=ordered' },
      ],
    });
  }

  // Cook WhatsApp (India): reminder at send time, and nudge if not acknowledged in 30 min.
  if (cookReady(profile) && today) {
    const ck = compactDateKey();
    const sentAt = getCookSent(ck);
    if (!sentAt && inWindow(parseHHMM(profile.cook?.sendTime, 480))) {
      await fireOncePerDay('cooksend', `Send today's menu to ${profile.cook?.name || 'your cook'}?`, mealLine(today), {
        url: '/?cook=send',
        tag: 'sopa-cook',
        actions: [{ action: 'send', title: 'Send to cook', url: '/?cook=send' }],
      });
    }
    if (sentAt && !getCookAck(ck) && Date.now() - sentAt > 30 * 60000) {
      await fireOncePerDay('cookack', 'No confirmation from your cook yet', `Menu sent at ${new Date(sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} — maybe give them a call?`, { url: '/' });
    }
  }
};

let timerId = null;

// Recurring check while the app is open. State is read fresh each tick via getter.
export const startNotificationTimer = (getState) => {
  stopNotificationTimer();
  const tick = () => checkAndFireNotifications(getState() || {});
  tick();
  timerId = setInterval(tick, 60 * 1000);
};

export const stopNotificationTimer = () => {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
};

export const anyNotificationsOn = (profile) =>
  !!(profile?.prepNotifications || profile?.breakfastNudge || profile?.eodCheck || cookReady(profile));
