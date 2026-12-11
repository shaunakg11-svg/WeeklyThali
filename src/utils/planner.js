import { enabledDishes } from './profile';
import { styleById } from '../data/eatingStyles';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const SLOTS = ['breakfast', 'lunch', 'dinner'];

const NO_REPEAT_WINDOW = 3;
const WEEKEND_DAYS = new Set(['Sat', 'Sun']);

const PATTERN_KEYWORDS = [
  { kw: 'eggs', match: /\begg/i },
  { kw: 'poha', match: /\bpoha/i },
  { kw: 'misal', match: /\bmisal/i },
  { kw: 'upma', match: /\bupma/i },
  { kw: 'paratha', match: /\bparatha/i },
  { kw: 'dal chawal', match: /\b(dal\s*chawal|dal\s*tadka|dal\s*fry|jeera\s*rice\s*\+\s*dal|moong\s*dal\s*khichdi|khichdi)/i },
  { kw: 'biryani', match: /\bbiryani/i },
];

const SLOT_KEYWORDS = ['breakfast', 'dinner', 'lunch'];
const DAY_TYPE_KEYWORDS = ['weekday', 'weekend'];

const dietAllows = (profileDiet, dishDiet) => {
  if (profileDiet === 'nonveg') return true;
  if (profileDiet === 'egg') return dishDiet !== 'nonveg';
  return dishDiet === 'veg';
};

const isDalIngredient = (ing) => typeof ing === 'string' && /-dal$|^dal$|^moong-dal$|^toor-dal$|^urad-dal$/.test(ing);

const recentIdsForDay = (plan, dayIdx) => {
  const recent = new Set();
  for (let d = Math.max(0, dayIdx - NO_REPEAT_WINDOW); d < dayIdx; d++) {
    SLOTS.forEach((s) => {
      const m = plan[d]?.[s];
      if (m) recent.add(m.id);
    });
  }
  return recent;
};

const sameDayMeals = (day) => SLOTS.map((s) => day?.[s]).filter(Boolean);

const violatesIngredientClash = (candidate, day) => {
  const meals = sameDayMeals(day);
  if (meals.some((m) => m.id === candidate.id)) return true;
  // Hard rule: no same primary mainIngredient repeating across two meals same day,
  // unless it is the generic 'mixed' tag.
  if (candidate.mainIngredient && candidate.mainIngredient !== 'mixed') {
    if (meals.some((m) => m.mainIngredient === candidate.mainIngredient)) return true;
  }
  // No same dal-type in two meals same day.
  if (isDalIngredient(candidate.mainIngredient)) {
    if (meals.some((m) => isDalIngredient(m.mainIngredient) && m.mainIngredient === candidate.mainIngredient)) {
      return true;
    }
  }
  return false;
};

// Parse eatingPatterns text into a structured set of preferences.
// Each preference: { keyword, match (regex), slot? ('breakfast'|...), dayType? ('weekday'|'weekend') }
export const parseEatingPatterns = (text) => {
  if (!text || typeof text !== 'string') return [];
  const lower = text.toLowerCase();
  // Sentence-ish chunks separated by punctuation or "and"/"but"/"with".
  const chunks = lower.split(/[.,;!?\n]|\band\b|\bbut\b|\bwith\b/);
  const prefs = [];
  chunks.forEach((chunk) => {
    const slot = SLOT_KEYWORDS.find((s) => chunk.includes(s));
    const dayType = DAY_TYPE_KEYWORDS.find((d) => chunk.includes(d));
    PATTERN_KEYWORDS.forEach((p) => {
      if (p.match.test(chunk)) {
        prefs.push({ keyword: p.kw, match: p.match, slot, dayType });
      }
    });
  });
  return prefs;
};

const dayType = (day) => (WEEKEND_DAYS.has(day) ? 'weekend' : 'weekday');

// gap = dayIdx - lastDayUsed. gap 4 means 3 days unused already: today is the last chance.
const STYLE_GAP_SOFT = 2;
const STYLE_GAP_STRONG = 3;
const STYLE_GAP_FORCE = 4;
const REGULAR_BOOST = 15;

// ---- Regulars: dishes cooked 2+ times in the last 14 days ----
export const regularCounts = (history = [], days = 14) => {
  const cutoff = Date.now() - days * 86400000;
  const counts = {};
  history.forEach((h) => {
    if (h.status !== 'cooked' || !h.dishName) return;
    if (new Date(h.date).getTime() < cutoff) return;
    counts[h.dishName] = (counts[h.dishName] || 0) + 1;
  });
  return counts;
};

export const topRegulars = (history = [], n = 5) => {
  const counts = {};
  history.forEach((h) => {
    if (h.status === 'cooked' && h.dishName) counts[h.dishName] = (counts[h.dishName] || 0) + 1;
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, count]) => ({ name, count }));
};

// Build the shared scoring context for a profile.
const buildContext = (profile, opts = {}) => {
  const selected = Array.isArray(profile.eatingStyles) && profile.eatingStyles.length
    ? profile.eatingStyles
    : null;
  return {
    selected,
    styleSet: selected ? new Set(selected) : null,
    prefs: parseEatingPatterns(profile.eatingPatterns || ''),
    regulars: regularCounts(opts.history || []),
    favorites: new Set(profile.favoriteDishes || []),
    dayPrefs: profile.dayPreferences || {}, // { Fri: ['Pizza Night'], ... } from voice onboarding
  };
};

const styleAllowed = (dish, ctx) =>
  !ctx.styleSet || !dish.eatingStyle || ctx.styleSet.has(dish.eatingStyle);

// Restrict a slot pool to the user's eating styles; fall back to everything if that leaves nothing.
const styledPool = (slotPool, ctx) => {
  if (!ctx.styleSet) return slotPool;
  const styled = slotPool.filter((d) => styleAllowed(d, ctx));
  return styled.length ? styled : slotPool;
};

const lastSeenStyles = (plan, upToIdx) => {
  const last = {};
  for (let d = 0; d < upToIdx; d++) {
    SLOTS.forEach((s) => {
      const m = plan[d]?.[s];
      if (m?.eatingStyle) last[m.eatingStyle] = d;
    });
  }
  return last;
};

const scoreCandidate = (dish, slot, dayIdx, day, recent, ctx, lastSeen = {}) => {
  const dayName = DAYS[dayIdx];
  let score = 0;
  const isRecent = recent.has(dish.id);
  if (isRecent) score -= 10;

  // Free-text patterns layer on top of structured styles.
  if (ctx.prefs.length) {
    const dt = dayType(dayName);
    ctx.prefs.forEach((p) => {
      if (!p.match.test(dish.name)) return;
      if (p.slot && p.slot !== slot) return;
      if (p.dayType && p.dayType !== dt) return;
      score += 5;
    });
  }

  const style = dish.eatingStyle;
  if (style === 'weekend') score += WEEKEND_DAYS.has(dayName) ? 4 : -4;

  // Keep every selected style in rotation.
  if (ctx.selected && ctx.selected.length > 1 && style && ctx.styleSet.has(style)) {
    const gap = dayIdx - (lastSeen[style] ?? -1);
    // If tomorrow every slot this style fits is eaten out, today is already the last chance.
    const next = DAYS[dayIdx + 1];
    const fits = styleById(style)?.slots || SLOTS;
    const blockedTomorrow = next && fits.every((sl) => (ctx.eatOutSlots?.[next] || []).includes(sl));
    const forceAt = blockedTomorrow ? STYLE_GAP_STRONG : STYLE_GAP_FORCE;
    if (gap >= forceAt) score += 100;
    else if (gap >= STYLE_GAP_STRONG) score += 12;
    else if (gap >= STYLE_GAP_SOFT) score += 4;
  }
  // Mild preference for mixing styles within a day.
  if (style && sameDayMeals(day).some((m) => m.eatingStyle === style)) score -= 1.5;

  if (!isRecent && (ctx.regulars[dish.name] || 0) >= 2) score += REGULAR_BOOST;
  if (!isRecent && ctx.favorites?.has(dish.name)) score += 3;
  if ((ctx.dayPrefs?.[dayName] || []).includes(dish.name)) score += 20;

  score += Math.random() * 0.5;
  return score;
};

const pickBest = (candidates, slot, dayIdx, day, recent, ctx, lastSeen) => {
  let best = null;
  let bestScore = -Infinity;
  candidates.forEach((d) => {
    const s = scoreCandidate(d, slot, dayIdx, day, recent, ctx, lastSeen);
    if (s > bestScore) { bestScore = s; best = d; }
  });
  return best;
};

const pickWithRules = (candidates, plan, dayIdx, day, slot, ctx) => {
  if (!candidates.length) return null;
  const recent = recentIdsForDay(plan, dayIdx);
  const safe = candidates.filter((d) => !violatesIngredientClash(d, day));
  if (!safe.length) return null;
  return pickBest(safe, slot, dayIdx, day, recent, ctx, lastSeenStyles(plan, dayIdx));
};

const filterForDay = (slotPool, { isFasting, vegOnly }) => {
  let candidates = slotPool;
  if (isFasting) candidates = candidates.filter((d) => d.fasting);
  if (vegOnly) candidates = candidates.filter((d) => d.diet === 'veg');
  return candidates;
};

// If breakfast is carbHeavy && !proteinHeavy, force at least one of lunch/dinner to be proteinHeavy.
const ensureProteinBalance = (day, bySlot, plan, dayIdx, dayCtx, ctx) => {
  const breakfast = day.breakfast;
  if (!breakfast || !breakfast.carbHeavy || breakfast.proteinHeavy) return;
  if (day.lunch?.proteinHeavy || day.dinner?.proteinHeavy) return;

  // Pass 1 keeps the replaced dish's eating style (so style rotation isn't undone); pass 2 allows any.
  for (const sameStyle of [true, false]) {
    for (const slot of ['dinner', 'lunch']) {
      if (day.eatOut?.[slot] || !day[slot]) continue;
      const current = day[slot];
      const candidates = filterForDay(bySlot[slot] || [], dayCtx)
        .filter((d) => d.proteinHeavy && d.id !== current?.id)
        .filter((d) => !sameStyle || d.eatingStyle === current.eatingStyle);
      const tempDay = { ...day };
      delete tempDay[slot];
      const valid = candidates.filter((d) => !violatesIngredientClash(d, tempDay));
      if (valid.length) {
        const best = pickBest(valid, slot, dayIdx, tempDay, recentIdsForDay(plan, dayIdx), ctx, lastSeenStyles(plan, dayIdx));
        if (best) { day[slot] = best; return; }
      }
    }
    // Only fall through to style-breaking swaps when no selected style is overdue.
    if (sameStyle && ctx.selected && ctx.selected.length > 1) {
      const last = lastSeenStyles(plan, dayIdx);
      const overdue = ctx.selected.some((st) => dayIdx - (last[st] ?? -1) >= STYLE_GAP_STRONG
        && SLOTS.some((sl) => day[sl]?.eatingStyle === st));
      if (overdue) return;
    }
  }
};

const slotPools = (profile, ctx) => {
  const pool = enabledDishes(profile).filter((d) => dietAllows(profile.diet, d.diet));
  const raw = {
    breakfast: pool.filter((d) => d.category === 'breakfast'),
    lunch: pool.filter((d) => d.category === 'lunch'),
    dinner: pool.filter((d) => d.category === 'dinner'),
  };
  return {
    raw, // unstyled — used on fasting days, where vrat rules beat eating styles
    styled: {
      breakfast: styledPool(raw.breakfast, ctx),
      lunch: styledPool(raw.lunch, ctx),
      dinner: styledPool(raw.dinner, ctx),
    },
  };
};

// eatOutSlots: { Mon: ['dinner'] | ['all'], ... } merged from onboarding nights + calendar.
export const eatOutSlotsFor = (profile, calendarSlots = {}) => {
  const out = {};
  DAYS.forEach((d) => {
    const slots = new Set(calendarSlots[d] || []);
    if (profile.eatOutNights?.[d]) slots.add('dinner');
    if (slots.has('all')) SLOTS.forEach((s) => slots.add(s));
    slots.delete('all');
    if (slots.size) out[d] = Array.from(slots);
  });
  return out;
};

const buildDay = (profile, pools, plan, idx, baseCtx, eatOutSlots) => {
  const ctx = { ...baseCtx, eatOutSlots };
  const dayName = DAYS[idx];
  const fastingMap = profile.observesFasting ? (profile.fastingDays || {}) : {};
  const isFasting = !!fastingMap[dayName];
  const vegOnly = profile.diet !== 'veg' && !!profile.nonVegRestrictedDays?.[dayName];
  const dayCtx = { isFasting, vegOnly };
  const eatOut = {};
  (eatOutSlots[dayName] || []).forEach((s) => { eatOut[s] = true; });
  const meals = { fasting: isFasting, vegOnly, eatOut };
  const source = isFasting ? pools.raw : pools.styled;
  SLOTS.forEach((slot) => {
    if (eatOut[slot]) { meals[slot] = null; return; }
    meals[slot] = pickWithRules(filterForDay(source[slot] || [], dayCtx), plan, idx, meals, slot, ctx);
  });
  ensureProteinBalance(meals, source, plan, idx, dayCtx, ctx);
  return meals;
};

// Mark weekday dinners that come from the Sunday batch cook (solo households only).
const applyBatch = (plan, profile) => {
  const bp = profile.batchPrep || {};
  if (!(bp.enabled && Number(profile.familySize) === 1)) return plan;
  let left = Math.max(2, Math.min(5, Number(bp.count) || 3));
  plan.forEach((day, idx) => {
    if (left <= 0 || idx > 4) return; // Mon–Fri only
    if (day.eatOut?.dinner || day.fasting || !day.dinner) return;
    day.batch = true;
    left -= 1;
  });
  return plan;
};

// opts: { history, calendarSlots }
export const generatePlan = (profile, opts = {}) => {
  const ctx = buildContext(profile, opts);
  const pools = slotPools(profile, ctx);
  const eatOutSlots = eatOutSlotsFor(profile, opts.calendarSlots);
  const plan = [];
  DAYS.forEach((_, idx) => plan.push(buildDay(profile, pools, plan, idx, ctx, eatOutSlots)));
  return applyBatch(plan, profile);
};

// "Just today" — 3 meals for today only, portions for 1.
export const generateToday = (profile, opts = {}) => {
  const ctx = buildContext(profile, opts);
  const pools = slotPools(profile, ctx);
  const idx = todayIndex();
  const eatOutSlots = eatOutSlotsFor(profile, opts.calendarSlots);
  // Pad earlier days with the week plan (if any) so recency rules still apply.
  const scaffold = (opts.weekPlan || []).slice(0, idx);
  while (scaffold.length < idx) scaffold.push({});
  const day = buildDay(profile, pools, scaffold, idx, ctx, eatOutSlots);
  return { ...day, dayIdx: idx, day: DAYS[idx], date: new Date().toDateString(), serves: 1 };
};

export const swapDish = (profile, plan, dayIdx, slot, opts = {}) => {
  const ctx = buildContext(profile, opts);
  const pools = slotPools(profile, ctx);
  const day = plan[dayIdx];
  const source = day.fasting ? pools.raw : pools.styled;
  const candidates = filterForDay(source[slot] || [], { isFasting: !!day.fasting, vegOnly: !!day.vegOnly });
  const current = day[slot];

  const recent = new Set();
  for (let i = Math.max(0, dayIdx - NO_REPEAT_WINDOW); i <= Math.min(plan.length - 1, dayIdx + NO_REPEAT_WINDOW); i++) {
    if (i === dayIdx) continue;
    SLOTS.forEach((s) => {
      const m = plan[i]?.[s];
      if (m) recent.add(m.id);
    });
  }

  const dayMinusSlot = { ...day };
  delete dayMinusSlot[slot];
  const safe = candidates.filter((d) => d.id !== current?.id && !violatesIngredientClash(d, dayMinusSlot));
  if (!safe.length) return current;
  return pickBest(safe, slot, dayIdx, dayMinusSlot, recent, ctx, lastSeenStyles(plan, dayIdx)) || current;
};

export const dayTotals = (day) => {
  let kcal = 0;
  let protein = 0;
  SLOTS.forEach((s) => {
    const d = day?.[s];
    if (d) {
      kcal += d.kcal || 0;
      protein += d.protein || 0;
    }
  });
  return { kcal, protein };
};

export const weeklyAverage = (plan) => {
  if (!plan || !plan.length) return { kcal: 0, protein: 0 };
  const totals = plan.reduce(
    (acc, day) => {
      const t = dayTotals(day);
      acc.kcal += t.kcal;
      acc.protein += t.protein;
      return acc;
    },
    { kcal: 0, protein: 0 }
  );
  return {
    kcal: Math.round(totals.kcal / plan.length),
    protein: Math.round(totals.protein / plan.length),
  };
};

export const buildPrepTimeline = (plan) => {
  const blocks = [];

  const soakItems = new Set();
  plan.forEach((day) => {
    SLOTS.forEach((slot) => {
      const dish = day[slot];
      if (!dish) return;
      dish.groceries.forEach((g) => {
        if (/rajma|chickpea|chole|black eyed/.test(g)) soakItems.add(g);
      });
    });
  });

  blocks.push({
    when: 'Sunday evening',
    title: 'Stock up & soak',
    items: [
      'Order groceries from the Grocery tab',
      'Wash & chop veggies that keep — onions, ginger garlic paste',
      ...(soakItems.size
        ? [`Soak overnight: ${Array.from(soakItems).join(', ')}`]
        : []),
      'Prep dosa / idli batter if any are on the menu',
    ],
  });

  const batchDays = plan.map((d, i) => (d.batch ? i : -1)).filter((i) => i >= 0);
  if (batchDays.length) {
    blocks.push({
      when: 'Sunday',
      title: 'Batch cook (~2 hrs)',
      items: [
        ...batchDays.map((i) => `${DAYS[i]} dinner: ${plan[i].dinner?.name} — cook, cool, box`),
        'Label boxes by day. Freeze anything past Wednesday.',
      ],
    });
  }

  plan.forEach((day, idx) => {
    const longPrep = SLOTS
      .map((s) => (day.batch && s === 'dinner' ? null : day[s]))
      .filter((d) => d && d.prep >= 40);
    if (longPrep.length) {
      blocks.push({
        when: `${DAYS[idx]} eve (prep ahead)`,
        title: 'Heads-up prep',
        items: longPrep.map((d) => `${d.name} — ${d.prep} min hands-on. Chop & marinate the night before.`),
      });
    }

    const morning = [];
    SLOTS.forEach((s) => {
      const d = day[s];
      if (day.eatOut?.[s]) morning.push(`${s}: eating out`);
      else if (d && day.batch && s === 'dinner') morning.push(`${s}: ${d.name} — from Sunday batch, reheat 5 min`);
      else if (d && d.prep < 40) morning.push(`${s}: ${d.name} (~${d.prep} min)`);
    });
    if (morning.length) {
      blocks.push({
        when: DAYS[idx],
        title: day.fasting ? 'Vrat day cook' : 'Day-of cook',
        items: morning,
      });
    }
  });

  return blocks;
};

export const buildGroceryList = (plan) => {
  const map = new Map();
  plan.forEach((day) => {
    SLOTS.forEach((slot) => {
      const d = day[slot];
      if (!d) return;
      d.groceries.forEach((g) => {
        const key = g.toLowerCase().trim();
        if (!map.has(key)) map.set(key, { name: g, count: 0 });
        map.get(key).count += 1;
      });
    });
  });
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
};

// today's day name (Mon/Tue/...) using user's local timezone.
export const todayName = () => {
  const d = new Date();
  // d.getDay() = 0..6 (Sun..Sat). Map to our DAYS order (Mon..Sun).
  const map = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return map[d.getDay()];
};

export const todayIndex = () => {
  const t = todayName();
  return Math.max(0, DAYS.indexOf(t));
};

export const yesterdayIndex = () => {
  const t = todayIndex();
  return (t - 1 + DAYS.length) % DAYS.length;
};
