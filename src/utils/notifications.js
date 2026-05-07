import { DAYS, SLOTS, todayIndex } from './planner';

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

const showNotification = async (title, body) => {
  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/icon.svg',
          badge: '/icon.svg',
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

const dayKey = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const firedFlagKey = (kind, dk) => `wt.notif.${kind}.${dk}`;

const fireOncePerDay = async (kind, title, body) => {
  const key = firedFlagKey(kind, dayKey());
  try {
    if (localStorage.getItem(key)) return;
    await showNotification(title, body);
    localStorage.setItem(key, '1');
  } catch {}
};

const overnightPrepBlurb = (dish) => {
  const g = dish.groceries || [];
  if (g.some((x) => /chickpea|chole/.test(x))) return `Soak chickpeas overnight for ${dish.name}`;
  if (g.some((x) => /rajma/.test(x))) return `Soak rajma overnight for ${dish.name}`;
  if (g.some((x) => /dosa\s*batter|idli\s*batter/.test(x))) return `Set the batter tonight for ${dish.name}`;
  return `Prep ahead tonight for ${dish.name}`;
};

export const checkAndFirePrepNotifications = async (plan, profile) => {
  if (!profile?.prepNotifications) return;
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  if (!plan || !plan.length) return;

  const now = new Date();
  const hour = now.getHours();

  // 8 PM and later: notify about tomorrow's overnight prep
  if (hour >= 20) {
    const tIdx = (todayIndex() + 1) % DAYS.length;
    const tomorrow = plan[tIdx];
    if (tomorrow) {
      const overnight = SLOTS
        .map((s) => tomorrow[s])
        .filter((d) => d && d.prepDayOffset === -1);
      if (overnight.length) {
        await fireOncePerDay('eve', '🍲 Prep for tomorrow', overnightPrepBlurb(overnight[0]));
      }
    }
  }

  // 8 AM to 11 AM: notify about today's longer cooks
  if (hour >= 8 && hour < 11) {
    const today = plan[todayIndex()];
    if (today) {
      const longCook = SLOTS
        .map((s) => today[s])
        .filter((d) => d && d.prep >= 30 && d.prepDayOffset !== -1);
      if (longCook.length) {
        const first = longCook[0];
        await fireOncePerDay(
          'morn',
          "🌅 Today's cook",
          `Heads-up: ${first.name} takes about ${first.prep} min today`
        );
      }
    }
  }
};

let timerId = null;

// Starts a recurring check. Plan/profile are read fresh each tick via getter.
export const startPrepCheckTimer = (getState) => {
  stopPrepCheckTimer();
  // Check immediately, then every 5 minutes.
  const tick = () => {
    const { plan, profile } = getState() || {};
    checkAndFirePrepNotifications(plan, profile);
  };
  tick();
  timerId = setInterval(tick, 5 * 60 * 1000);
};

export const stopPrepCheckTimer = () => {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
};
