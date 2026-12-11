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
