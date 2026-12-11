// Cook delivery formats (India only): WhatsApp text, voice note, printable PDF.
import { translateMenuForCook, groqSpeech } from './groq';
import { foodImageUrl, emojiFor } from './images';

export const DELIVERY_METHODS = [
  { id: 'text', label: 'WhatsApp text', icon: '💬' },
  { id: 'voice', label: 'Voice note', icon: '🎙️' },
  { id: 'pdf', label: 'Printable PDF', icon: '🖨️' },
];

const KEY = 'sopa.cookDeliveryMethods';

export const getDeliveryMethods = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(v) && v.length ? v : ['text'];
  } catch {
    return ['text'];
  }
};
export const saveDeliveryMethods = (arr) => localStorage.setItem(KEY, JSON.stringify(arr.length ? arr : ['text']));

export const LANG_CODES = {
  English: 'en-IN', Hindi: 'hi-IN', Marathi: 'mr-IN', Tamil: 'ta-IN',
  Bengali: 'bn-IN', Telugu: 'te-IN', Kannada: 'kn-IN', Gujarati: 'gu-IN',
};

const SLOTS = ['breakfast', 'lunch', 'dinner'];
const SLOT_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };

// Prep the cook should do today for tomorrow (soaking, batter, marinade).
export const prepNotesFor = (tomorrow) => SLOTS
  .map((s) => tomorrow?.[s])
  .filter((d) => d && d.prepDayOffset === -1)
  .map((d) => {
    const g = (d.groceries || []).join(' ');
    if (/rajma/.test(g)) return `Tonight, soak rajma for tomorrow's ${d.name}.`;
    if (/chickpea|chole/.test(g)) return `Tonight, soak chickpeas for tomorrow's ${d.name}.`;
    if (/batter/.test(g)) return `Tonight, prepare batter for tomorrow's ${d.name}.`;
    return `Tonight, prep ahead for tomorrow's ${d.name}.`;
  });

const cookHello = (profile) => (profile?.cook?.name ? `Namaste ${profile.cook.name} ji.` : 'Namaste.');

// ~20–30 seconds when read aloud.
export const buildVoiceScript = (profile, day, tomorrow) => {
  const parts = [cookHello(profile), "Here is today's menu."];
  SLOTS.forEach((s) => {
    if (day?.eatOut?.[s]) parts.push(`${SLOT_LABEL[s]}: no cooking, we are eating out.`);
    else if (day?.[s]) parts.push(`${SLOT_LABEL[s]}: ${day[s].name}.`);
  });
  const people = Number(profile?.familySize) || 1;
  parts.push(`Please cook for ${people} ${people === 1 ? 'person' : 'people'}.`);
  parts.push(...prepNotesFor(tomorrow));
  parts.push('Thank you.');
  return parts.join(' ');
};

// ---- Voice ----
// Groq TTS only speaks English, so non-English cooks get browser speech (playback only —
// browsers don't expose speechSynthesis audio for recording, so it can't become a file).
export const makeVoiceNote = async (profile, day, tomorrow) => {
  const language = profile?.cook?.language || 'English';
  const english = buildVoiceScript(profile, day, tomorrow);
  const text = await translateMenuForCook(english, language);
  let file = null;
  if (language === 'English') {
    try {
      const blob = await groqSpeech(text);
      file = new File([blob], `sopa-menu-${Date.now()}.wav`, { type: blob.type || 'audio/wav' });
    } catch {
      file = null;
    }
  }
  return { text, language, lang: LANG_CODES[language] || 'en-IN', file };
};

export const browserVoiceAvailable = (lang) => {
  if (typeof window === 'undefined' || !window.speechSynthesis) return false;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return true; // voices load lazily — assume yes
  const base = lang.split('-')[0];
  return voices.some((v) => v.lang === lang || v.lang.startsWith(base));
};

export const speak = (text, lang) => {
  if (!window.speechSynthesis) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.92;
  const base = lang.split('-')[0];
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === lang || v.lang.startsWith(base));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
  return true;
};

export const stopSpeaking = () => window.speechSynthesis && window.speechSynthesis.cancel();

// ---- PDF ----
const loadImage = (src) => new Promise((resolve) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  const t = setTimeout(() => resolve(null), 4000);
  img.onload = () => { clearTimeout(t); resolve(img); };
  img.onerror = () => { clearTimeout(t); resolve(null); };
  img.src = src;
});

const wrap = (ctx, text, maxWidth) => {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  return lines;
};

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

// Draws the menu on a canvas (the browser shapes Indic scripts correctly), then embeds it in an A4 PDF.
export const makeMenuPdf = async (profile, day, tomorrow, date = new Date(), opts = {}) => {
  const language = profile?.cook?.language || 'English';
  const meals = SLOTS.map((s) => ({ slot: s, dish: day?.[s], out: !!day?.eatOut?.[s] }));

  // One translation call: blocks separated by blank lines, same order as meals.
  const english = [
    `${cookHello(profile)} Menu for ${date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}`,
    ...meals.map(({ slot, dish, out }) => (out
      ? `${SLOT_LABEL[slot]}\nEating out — no cooking`
      : dish ? `${SLOT_LABEL[slot]}\n${dish.name}\nIngredients: ${(dish.groceries || []).join(', ')}\nAbout ${dish.prep} min` : `${SLOT_LABEL[slot]}\n—`)),
    prepNotesFor(tomorrow).join('\n') || ' ',
  ].join('\n\n');
  let blocks = opts.blocks;
  if (!blocks) {
    const translated = await translateMenuForCook(english, language);
    blocks = translated.split(/\n\s*\n/).map((b) => b.trim());
    if (blocks.length < 4) blocks = english.split(/\n\s*\n/);
  }

  const W = 1240; const H = 1754; // A4 @150dpi
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const font = (size, weight = 400) => `${weight} ${size}px "Noto Sans", "Nirmala UI", "Mangal", system-ui, sans-serif`;

  ctx.fillStyle = '#faf8f4'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1a3c2b'; ctx.fillRect(0, 0, W, 150);
  ctx.fillStyle = '#ffffff'; ctx.font = `500 64px Fraunces, Georgia, serif`; ctx.fillText('Sopa', 80, 100);
  ctx.font = font(30); ctx.textAlign = 'right';
  ctx.fillText(date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }), W - 80, 95);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#1f2a22'; ctx.font = font(40, 500);
  let y = 230;
  wrap(ctx, blocks[0], W - 160).forEach((l) => { ctx.fillText(l, 80, y); y += 52; });
  y += 20;

  const usePhotos = opts.photos !== false;
  const images = await Promise.all(meals.map(({ dish }) => (dish && usePhotos ? loadImage(foodImageUrl(dish.name, 400, 400)) : null)));
  const cardH = 360;
  meals.forEach((m, i) => {
    const top = y + i * (cardH + 30);
    ctx.fillStyle = '#ffffff'; roundRect(ctx, 60, top, W - 120, cardH, 28); ctx.fill();
    ctx.strokeStyle = '#ebe6dc'; ctx.lineWidth = 2; ctx.stroke();
    const img = images[i];
    ctx.save(); roundRect(ctx, 90, top + 30, 300, 300, 22); ctx.clip();
    if (img) {
      ctx.drawImage(img, 90, top + 30, 300, 300);
    } else {
      ctx.fillStyle = ['#fff4d6', '#e0f0d8', '#ebe4ff'][i]; ctx.fillRect(90, top + 30, 300, 300);
      ctx.font = '140px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#000';
      ctx.fillText(m.out ? '🍽️' : emojiFor(m.dish?.name), 240, top + 230); ctx.textAlign = 'left';
    }
    ctx.restore();
    const lines = (blocks[i + 1] || '').split('\n');
    let ty = top + 80;
    lines.forEach((line, j) => {
      const size = j === 0 ? 30 : j === 1 ? 46 : 28;
      ctx.font = font(size, j === 1 ? 500 : 400);
      ctx.fillStyle = j === 0 ? '#d97a5a' : j === 1 ? '#1a3c2b' : '#555549';
      wrap(ctx, line, W - 120 - 360 - 40).slice(0, j === 2 ? 3 : 2).forEach((wl) => {
        if (ty < top + cardH - 20) ctx.fillText(wl, 430, ty);
        ty += size + 14;
      });
      ty += 6;
    });
  });

  const notes = (blocks[4] || '').trim();
  if (notes) {
    let ny = y + 3 * (cardH + 30) + 20;
    ctx.fillStyle = '#fbe6dd'; roundRect(ctx, 60, ny, W - 120, 150, 24); ctx.fill();
    ctx.fillStyle = '#8a4630'; ctx.font = font(30, 500);
    ny += 60;
    wrap(ctx, notes.replace(/\n/g, ' '), W - 200).slice(0, 3).forEach((l) => { ctx.fillText(l, 100, ny); ny += 42; });
  }

  let dataUrl;
  try {
    dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  } catch {
    // A photo without CORS headers tainted the canvas — redraw without photos.
    if (!usePhotos) throw new Error('Could not render PDF');
    return makeMenuPdf(profile, day, tomorrow, date, { blocks, photos: false });
  }
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  pdf.addImage(dataUrl, 'JPEG', 0, 0, 210, 297);
  const blob = pdf.output('blob');
  return new File([blob], `sopa-menu-${date.toISOString().slice(0, 10)}.pdf`, { type: 'application/pdf' });
};

// ---- Sharing ----
// WhatsApp links can't carry attachments, so files go through the system share sheet (pick WhatsApp),
// or download when sharing files isn't supported (most desktop browsers).
export const canShareFile = (file) =>
  !!(file && navigator.canShare && navigator.canShare({ files: [file] }));

export const shareOrDownload = async (file, text = '') => {
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
};
