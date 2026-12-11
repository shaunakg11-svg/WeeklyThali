import { DAYS, SLOTS } from './planner';

const apiKey = process.env.REACT_APP_GROQ_KEY;
const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL_NAME = 'openai/gpt-oss-20b';

const PLACEHOLDER_PREFIXES = ['your', 'placeholder', 'changeme', 'xxx', 'todo'];

const isPlaceholder = (k) => {
  if (!k) return false;
  const lower = String(k).trim().toLowerCase();
  return PLACEHOLDER_PREFIXES.some((p) => lower.startsWith(p));
};

// Diagnostics — log key prefix and model once so the user can verify in console.
if (typeof window !== 'undefined') {
  // eslint-disable-next-line no-console
  console.log('[Groq] Model:', MODEL_NAME);
  if (apiKey && !isPlaceholder(apiKey)) {
    // eslint-disable-next-line no-console
    console.log(`[Groq] Using key starting with: ${apiKey.substring(0, 5)}...`);
  } else {
    // eslint-disable-next-line no-console
    console.warn('[Groq] No usable REACT_APP_GROQ_KEY found. AI features will fall back to canned responses.');
  }
}

export const hasKey = () => !!apiKey && !isPlaceholder(apiKey);

export const keyError = () => {
  if (!apiKey) return 'Add Groq API key to .env to enable AI insights';
  if (isPlaceholder(apiKey)) return 'Add Groq API key to .env to enable AI insights';
  return null;
};


// Shared Groq call. gpt-oss models reason before answering; keep reasoning light so the
// token budget goes to the actual reply instead of being spent thinking.
const callGroq = async ({ system, user, maxTokens = 600, temperature = 0.7 }) => {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL_NAME,
      max_tokens: maxTokens,
      temperature,
      reasoning_effort: 'low',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Groq ${res.status}: ${body.slice(0, 120)}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Empty response from Groq');
  return text;
};

const SIMULATED = [
  'Your week balances grains, dals, and vegetables nicely. Consider adding a glass of buttermilk or curd at lunch for gut health and a little extra protein.',
  'Good variety across the days. Lunches are carb-heavy though — try pairing them with a cucumber-onion salad or a small bowl of sprouts to lift fibre.',
  'Plenty of comfort dishes here. To round things out, slot in a leafy green like palak or methi twice a week and stay well-hydrated through the afternoon.',
  'Lovely mix of regional flavours. Watch the fried items — keep them to once a day and balance heavier meals with a light dinner like khichdi or daliya.',
  'Solid week overall. Protein dips a touch midweek, so a paneer or sprouts dish in the evening would help. A handful of nuts as a snack works too.',
];

const planToText = (plan) =>
  plan
    .map((day, i) => {
      const tag = day.fasting ? ' (fasting)' : '';
      const meals = SLOTS.map((s) => `${s}: ${day.eatOut?.[s] ? 'eating out' : (day[s]?.name || '—')}`).join(', ');
      return `${DAYS[i]}${tag}: ${meals}`;
    })
    .join('\n');

const simulatedFor = (plan) => {
  const seed = (plan?.length || 0) + new Date().getDate();
  return SIMULATED[seed % SIMULATED.length];
};

export const fetchNutritionInsight = async (plan, profile = {}) => {
  if (!hasKey()) {
    return simulatedFor(plan);
  }

  const patterns = (profile.eatingPatterns || '').trim();
  const patternsBlock = patterns
    ? `\n\nUser's stated eating patterns: "${patterns}"\nComment briefly on whether the plan above reflects these preferences. If something is off, gently flag it.`
    : '';

  const systemPrompt = patterns
    ? `You are a friendly nutritionist who knows Indian and Western home cooking. The user has stated their eating patterns: "${patterns}". When you reply, weave in whether the plan reflects those patterns. Reply in 2-3 plain sentences, no markdown, no bullet points, warm tone.`
    : 'You are a friendly nutritionist who knows Indian and Western home cooking. Reply in 2-3 plain sentences, no markdown, no bullet points, warm tone.';

  return callGroq({
    system: systemPrompt,
    user: `Read this 7-day meal plan and give a 2-3 sentence nutrition insight — call out one strength and one practical suggestion (more protein, more greens, hydration, etc.).\n\n${planToText(plan)}${patternsBlock}`,
    maxTokens: 600,
  });
};

// Local fallback ideas for "Clean My Fridge" when no API key is configured.
const LEFTOVER_FALLBACK = [
  { name: 'Quick Wrap', desc: 'Roll your leftovers into a paratha or roti with chutney for a fast meal.', time: '10 min' },
  { name: 'Loaded Rice Bowl', desc: 'Toss leftovers over hot rice with a tadka of jeera, garlic, and chilli.', time: '15 min' },
  { name: 'Stuffed Toastie', desc: 'Mash and spread leftovers between bread slices, butter and grill till crisp.', time: '12 min' },
];

const tryParseJsonArray = (text) => {
  if (!text) return null;
  // Strip code fences and any prose.
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1] : text;
  // Extract the first [...] block.
  const m = body.match(/\[[\s\S]*\]/);
  if (!m) return null;
  try {
    const parsed = JSON.parse(m[0]);
    if (!Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
};

const normaliseSuggestions = (arr) =>
  arr
    .map((x) => ({
      name: String(x?.name || x?.title || '').trim(),
      desc: String(x?.desc || x?.description || x?.summary || '').trim(),
      time: String(x?.time || x?.estimate || x?.estimated_time || '~15 min').trim(),
    }))
    .filter((x) => x.name)
    .slice(0, 3);

export const suggestLeftoverDishes = async (leftoversText, profile = {}) => {
  const trimmed = (leftoversText || '').trim();
  if (!trimmed) {
    throw new Error('Tell us what leftovers you have.');
  }
  if (!hasKey()) {
    // Mix the leftover into the fallback name when there's no AI.
    const head = trimmed.split(/[,\n]/)[0].trim() || 'Leftover';
    return LEFTOVER_FALLBACK.map((x, i) => ({
      ...x,
      name: i === 0 ? `${head} Wrap` : i === 1 ? `${head} Rice Bowl` : `${head} Toastie`,
    }));
  }

  const patterns = (profile.eatingPatterns || '').trim();
  const dietLine = profile.diet ? `User diet: ${profile.diet}.` : '';
  const patternsLine = patterns ? `User's eating patterns: "${patterns}".` : '';

  const text = await callGroq({
    system:
      'You are a creative home cook (Indian and Western). The user gives you leftovers; you suggest exactly 3 dishes that use those leftovers. Reply ONLY with valid JSON: an array of 3 objects, each {"name": string, "desc": one-line description, "time": estimated cook time like "15 min"}. No prose, no markdown fences.',
    user: `${dietLine} ${patternsLine}\nLeftovers: ${trimmed}\n\nReturn 3 creative dish ideas as a JSON array.`,
    maxTokens: 700,
  });
  const parsed = tryParseJsonArray(text);
  if (!parsed) throw new Error('AI returned an unexpected format. Try again.');
  const result = normaliseSuggestions(parsed);
  if (!result.length) throw new Error('AI returned no usable suggestions.');
  return result;
};

// ---- Cook WhatsApp: translate the daily menu ----
// menuText is the English message; returns it in the cook's language (links/URLs untouched).
export const translateMenuForCook = async (menuText, language = 'English') => {
  if (!menuText) return '';
  if (language === 'English' || !hasKey()) return menuText;
  try {
    const out = await callGroq({
      system: `You translate short WhatsApp messages for a household cook in India into ${language}. Use the native script, simple everyday words, and keep dish names recognisable (transliterate rather than translate them). Keep every URL, number, emoji and line break exactly as given. Reply with the translated message only.`,
      user: menuText,
      maxTokens: 900,
      temperature: 0.3,
    });
    return out;
  } catch {
    return menuText;
  }
};

// ---- Sunday batch prep: a ~2 hour plan for N weekday dinners ----
export const generateSundayBatch = async (dishNames = []) => {
  const list = dishNames.filter(Boolean);
  const fallback = [
    '0:00 — Start rice / grains and any dal or beans in the pressure cooker.',
    '0:15 — Chop all onions, tomatoes, ginger-garlic for the week in one go.',
    ...list.map((n, i) => {
      const m = 30 + i * 20;
      return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} — Cook ${n}; cool and box it.`;
    }),
    '1:45 — Label boxes by day. Fridge Mon–Wed, freeze Thu–Fri.',
    'Reheat each night ~5 min, add fresh garnish.',
  ].join('\n');
  if (!list.length) return '';
  if (!hasKey()) return fallback;
  try {
    return await callGroq({
      system: 'You are a practical meal-prep coach. Write a 2-hour Sunday batch-cooking plan as 6-10 short timestamped lines like "0:00 — ...". Overlap tasks smartly (pressure cooker while chopping, etc.). Include storage and reheating tips at the end. Plain text, no markdown.',
      user: `Batch-cook these weekday dinners for one person: ${list.join(', ')}.`,
      maxTokens: 900,
    });
  } catch {
    return fallback;
  }
};

// ---- Whisper: speech → text ----
export const transcribeAudio = async (blob) => {
  if (!hasKey()) throw new Error('No Groq key');
  const ext = (blob.type || '').includes('mp4') ? 'mp4' : (blob.type || '').includes('ogg') ? 'ogg' : 'webm';
  const form = new FormData();
  form.append('file', blob, `voice.${ext}`);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'json');
  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Whisper ${res.status}`);
  const data = await res.json();
  return (data.text || '').trim();
};

const tryParseJsonObject = (text) => {
  if (!text) return null;
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1] : text;
  const m = body.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
};

const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

// Local fallback: match dish names literally (case-insensitive) when there's no AI.
const localDishMatch = (transcript, dishNames) => {
  const t = transcript.toLowerCase();
  const hits = dishNames.filter((n) => {
    const key = n.toLowerCase().split(/[+(&]/)[0].trim();
    return key.length > 2 && t.includes(key);
  });
  const eatOut = DAY_KEYS.filter((d) => new RegExp(`(eat|order|go)\\w*\\s+out[^.]*${d}|${d}[^.]*(eat|order|go)\\w*\\s+out`).test(t));
  return { enabled_dish_names: hits, day_preferences: {}, eat_out_days: eatOut };
};

// Transcript → { enabled_dish_names, day_preferences: { monday: [...] }, eat_out_days: [...] }
export const extractDishesFromTranscript = async (transcript, dishNames) => {
  const text = (transcript || '').trim();
  if (!text) return { enabled_dish_names: [], day_preferences: {}, eat_out_days: [] };
  if (!hasKey()) return localDishMatch(text, dishNames);
  try {
    const out = await callGroq({
      system: `Extract dish names mentioned in this household's eating patterns. Match to the Sopa dish database (list of ${dishNames.length} dish names provided). Also identify day-of-week preferences (e.g. 'Friday pizza', 'Sunday poha') and eat-out days. Return strict JSON: {"enabled_dish_names": [], "day_preferences": {"monday": [], "tuesday": [], "wednesday": [], "thursday": [], "friday": [], "saturday": [], "sunday": []}, "eat_out_days": []}. Only use names exactly as they appear in the database. Match loosely (e.g. "dal chawal" → "Dal Tadka + Rice", "pizza" → "Pizza Night"). Include similar dishes the family would plausibly eat only if clearly implied. Days lowercase. No prose.`,
      user: `Dish database:\n${dishNames.join('\n')}\n\nWhat the household said:\n"${text}"`,
      maxTokens: 1600,
      temperature: 0.2,
    });
    const parsed = tryParseJsonObject(out);
    if (!parsed) return localDishMatch(text, dishNames);
    const valid = new Set(dishNames);
    const clean = (arr) => (Array.isArray(arr) ? arr.filter((n) => valid.has(n)) : []);
    const dayPrefs = {};
    DAY_KEYS.forEach((d) => {
      const v = clean(parsed.day_preferences?.[d]);
      if (v.length) dayPrefs[d] = v;
    });
    return {
      enabled_dish_names: clean(parsed.enabled_dish_names),
      day_preferences: dayPrefs,
      eat_out_days: (parsed.eat_out_days || []).map((d) => String(d).toLowerCase()).filter((d) => DAY_KEYS.includes(d)),
    };
  } catch {
    return localDishMatch(text, dishNames);
  }
};

// ---- Cook message check: native script → romanised + English meaning ----
export const transliterateMessage = async (nativeText, language) => {
  if (!nativeText || language === 'English' || !hasKey()) return { transliteration: '', english: '' };
  try {
    const out = await callGroq({
      system: `You help an employer check a WhatsApp message written in ${language} before it is sent to their cook. Return strict JSON: {"transliteration": "the message in Latin script (romanised ${language}), line by line", "english": "a faithful English back-translation, line by line"}. Keep URLs and emoji as-is. No prose.`,
      user: nativeText,
      maxTokens: 1400,
      temperature: 0.2,
    });
    const parsed = tryParseJsonObject(out) || {};
    return { transliteration: String(parsed.transliteration || ''), english: String(parsed.english || '') };
  } catch {
    return { transliteration: '', english: '' };
  }
};

// ---- Groq TTS (English only on Groq today). Returns a Blob or throws. ----
// playai-tts was retired by Groq; Orpheus needs the org admin to accept its terms in the Groq console.
const TTS_MODELS = [
  { model: 'playai-tts', voice: 'Fritz-PlayAI' },
  { model: 'canopylabs/orpheus-v1-english', voice: 'autumn' },
];

export const groqSpeech = async (text) => {
  if (!hasKey()) throw new Error('No Groq key');
  let lastErr = null;
  for (const { model, voice } of TTS_MODELS) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const res = await fetch('https://api.groq.com/openai/v1/audio/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, voice, input: text.slice(0, 1000), response_format: 'wav' }),
      });
      if (!res.ok) throw new Error(`TTS ${model} ${res.status}`);
      // eslint-disable-next-line no-await-in-loop
      const blob = await res.blob();
      if (blob.size > 1000) return blob;
      throw new Error('empty audio');
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('TTS unavailable');
};
