// Cook WhatsApp (India only): build today's menu message, translate it, open wa.me.
import { translateMenuForCook } from './groq';
import { compactDateKey, setCookSent } from './storage';
import { getCachedVideo } from './youtube';

const SLOT_EMOJI = { breakfast: '🌅', lunch: '☀️', dinner: '🌙' };
const SLOT_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };

export const cookFeatureEnabled = (profile) => profile?.location === 'india';

export const cleanPhone = (phone) => String(phone || '').replace(/[^\d]/g, '');

export const cookReady = (profile) =>
  cookFeatureEnabled(profile) && cleanPhone(profile?.cook?.phone).length >= 10;

export const ackUrl = (date = new Date()) =>
  `${window.location.origin}/ack?date=${compactDateKey(date)}`;

export const buildCookMessage = (profile, day, date = new Date()) => {
  const cook = profile?.cook || {};
  const hello = cook.name ? `Namaste ${cook.name} ji 🙏` : 'Namaste 🙏';
  const when = date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
  const people = Number(profile?.familySize) || 1;
  const lines = [hello, `Menu for ${when} (${people} ${people === 1 ? 'person' : 'people'}):`, ''];
  const videos = [];
  ['breakfast', 'lunch', 'dinner'].forEach((s) => {
    if (day?.eatOut?.[s]) {
      lines.push(`${SLOT_EMOJI[s]} ${SLOT_LABEL[s]}: — (eating out)`);
      return;
    }
    const dish = day?.[s];
    if (!dish) return;
    lines.push(`${SLOT_EMOJI[s]} ${SLOT_LABEL[s]}: ${dish.name}`);
    const v = getCachedVideo(dish.name);
    if (v?.url) videos.push(`${dish.name}: ${v.url}`);
  });
  if (videos.length) lines.push('', '▶️ Recipe videos:', ...videos);
  lines.push('', `Please tap to confirm you got the menu: ${ackUrl(date)}`);
  return lines.join('\n');
};

// Translate + open WhatsApp. Returns the final message text.
export const sendMenuToCook = async (profile, day, date = new Date()) => {
  const english = buildCookMessage(profile, day, date);
  const text = await translateMenuForCook(english, profile?.cook?.language || 'English');
  const phone = cleanPhone(profile?.cook?.phone);
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  setCookSent(compactDateKey(date));
  return text;
};
