// Google Calendar: OAuth via Google Identity Services (token model, no backend),
// fetch the next 7 days, flag events that mean "not cooking" as eat-out.
// Needs REACT_APP_GOOGLE_CLIENT_ID (an OAuth Web client with this site's origin authorised).
const CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;
const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const TOKEN_KEY = 'sopa.gcalToken';

export const EAT_OUT_KEYWORDS = ['dinner', 'restaurant', 'trip', 'out of town', 'vacation', 'brunch', 'lunch with', 'flight'];

export const gcalConfigured = () => !!CLIENT_ID;

let gisPromise = null;
const loadGis = () => {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gisPromise = null; reject(new Error('Could not load Google sign-in')); };
    document.head.appendChild(s);
  });
  return gisPromise;
};

const storedToken = () => {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
    if (t && t.expiresAt > Date.now() + 60000) return t.accessToken;
  } catch {}
  return null;
};

export const gcalConnected = () => !!storedToken();

export const disconnectGcal = () => {
  const t = storedToken();
  if (t && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(t, () => {});
  localStorage.removeItem(TOKEN_KEY);
};

// Must be called from a user gesture (button click) so the popup isn't blocked.
export const connectGcal = async () => {
  if (!CLIENT_ID) throw new Error('Google Calendar is not configured (missing REACT_APP_GOOGLE_CLIENT_ID).');
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (resp) => {
        if (resp.error) return reject(new Error(resp.error_description || resp.error));
        localStorage.setItem(TOKEN_KEY, JSON.stringify({
          accessToken: resp.access_token,
          expiresAt: Date.now() + (Number(resp.expires_in) || 3600) * 1000,
        }));
        return resolve(resp.access_token);
      },
      error_callback: (err) => reject(new Error(err?.message || 'Sign-in cancelled')),
    });
    client.requestAccessToken({ prompt: '' });
  });
};

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const matchKeyword = (text) => {
  const t = (text || '').toLowerCase();
  return EAT_OUT_KEYWORDS.find((k) => t.includes(k)) || null;
};

// Which meal slot an event most likely replaces.
const slotForEvent = (start, allDay, keyword) => {
  if (allDay || ['trip', 'out of town', 'vacation', 'flight'].includes(keyword)) return 'all';
  const h = start.getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  return 'dinner';
};

// Returns [{ day: 'Mon', date: 'YYYY-MM-DD', slot, title, keyword }]
export const fetchEatOutEvents = async () => {
  const token = storedToken();
  if (!token) throw new Error('Not connected to Google Calendar.');
  const now = new Date();
  const max = new Date(now.getTime() + 7 * 86400000);
  const url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
    + `?timeMin=${encodeURIComponent(now.toISOString())}&timeMax=${encodeURIComponent(max.toISOString())}`
    + '&singleEvents=true&orderBy=startTime&maxResults=100';
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    localStorage.removeItem(TOKEN_KEY);
    throw new Error('Google session expired — reconnect.');
  }
  if (!res.ok) throw new Error(`Calendar error ${res.status}`);
  const data = await res.json();
  const out = [];
  (data.items || []).forEach((ev) => {
    const keyword = matchKeyword(`${ev.summary || ''} ${ev.description || ''} ${ev.location || ''}`);
    if (!keyword) return;
    const allDay = !!ev.start?.date;
    const start = new Date(ev.start?.dateTime || `${ev.start?.date}T12:00:00`);
    const y = start.getFullYear();
    const m = String(start.getMonth() + 1).padStart(2, '0');
    const d = String(start.getDate()).padStart(2, '0');
    out.push({
      day: DOW[start.getDay()],
      date: `${y}-${m}-${d}`,
      slot: slotForEvent(start, allDay, keyword),
      title: ev.summary || '(untitled)',
      keyword,
    });
  });
  return out;
};

// Collapse cached calendar events (minus user overrides) into { Mon: ['dinner'|'all', ...] }.
// eventKey identifies an event for overrides.
export const eventKey = (ev) => `${ev.date}|${ev.title}`;

export const calendarSlotsFrom = (cache) => {
  const out = {};
  const overrides = cache?.overrides || {};
  (cache?.events || []).forEach((ev) => {
    if (overrides[eventKey(ev)] === false) return;
    out[ev.day] = Array.from(new Set([...(out[ev.day] || []), ev.slot]));
  });
  return out;
};
