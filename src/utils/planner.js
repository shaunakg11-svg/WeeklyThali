import { enabledDishes } from './profile';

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

const scoreCandidate = (dish, slot, day, recent, prefs) => {
  let score = 0;
  if (recent.has(dish.id)) score -= 10;
  if (prefs && prefs.length) {
    const dt = dayType(day);
    prefs.forEach((p) => {
      if (!p.match.test(dish.name)) return;
      // Slot constraint: if pref names a slot, only count when slot matches.
      if (p.slot && p.slot !== slot) return;
      // Day-type constraint: if pref names weekday/weekend, only count when matched.
      if (p.dayType && p.dayType !== dt) return;
      score += 5;
    });
  }
  // Tiny random tiebreaker so we don't always grab the same first match.
  score += Math.random() * 0.01;
  return score;
};

const pickWithRules = (candidates, plan, dayIdx, day, slot, prefs) => {
  if (!candidates.length) return null;
  const recent = recentIdsForDay(plan, dayIdx);
  // HARD rule: never violate ingredient clash.
  const safe = candidates.filter((d) => !violatesIngredientClash(d, day));
  if (!safe.length) return null;
  // Score every safe candidate, pick highest.
  let best = null;
  let bestScore = -Infinity;
  safe.forEach((d) => {
    const s = scoreCandidate(d, slot, DAYS[dayIdx], recent, prefs);
    if (s > bestScore) {
      bestScore = s;
      best = d;
    }
  });
  return best;
};

const filterForDay = (slotPool, { isFasting, vegOnly }) => {
  let candidates = slotPool;
  if (isFasting) candidates = candidates.filter((d) => d.fasting);
  if (vegOnly) candidates = candidates.filter((d) => d.diet === 'veg');
  return candidates;
};

// If breakfast is carbHeavy && !proteinHeavy, force at least one of
// lunch/dinner to be proteinHeavy.
const ensureProteinBalance = (day, bySlot, plan, dayIdx, dayCtx, prefs) => {
  const breakfast = day.breakfast;
  if (!breakfast || !breakfast.carbHeavy || breakfast.proteinHeavy) return;

  const lunchIsProtein = day.lunch && day.lunch.proteinHeavy;
  const dinnerIsProtein = day.dinner && day.dinner.proteinHeavy;
  if (lunchIsProtein || dinnerIsProtein) return;

  for (const slot of ['dinner', 'lunch']) {
    const current = day[slot];
    const candidates = filterForDay(bySlot[slot] || [], dayCtx)
      .filter((d) => d.proteinHeavy && d.id !== current?.id);

    const tempDay = { ...day };
    delete tempDay[slot];
    const valid = candidates.filter((d) => !violatesIngredientClash(d, tempDay));
    if (valid.length) {
      const recent = recentIdsForDay(plan, dayIdx);
      let best = null;
      let bestScore = -Infinity;
      valid.forEach((d) => {
        const s = scoreCandidate(d, slot, DAYS[dayIdx], recent, prefs);
        if (s > bestScore) { bestScore = s; best = d; }
      });
      if (best) {
        day[slot] = best;
        return;
      }
    }
  }
};

export const generatePlan = (profile) => {
  const pool = enabledDishes(profile).filter((d) => dietAllows(profile.diet, d.diet));
  const fastingMap = profile.observesFasting ? (profile.fastingDays || {}) : {};
  const nonVegRestricted = profile.nonVegRestrictedDays || {};
  const prefs = parseEatingPatterns(profile.eatingPatterns || '');

  const bySlot = {
    breakfast: pool.filter((d) => d.category === 'breakfast'),
    lunch: pool.filter((d) => d.category === 'lunch'),
    dinner: pool.filter((d) => d.category === 'dinner'),
  };

  const plan = [];
  DAYS.forEach((day, idx) => {
    const isFasting = !!fastingMap[day];
    const vegOnly = profile.diet !== 'veg' && !!nonVegRestricted[day];
    const dayCtx = { isFasting, vegOnly };
    const meals = { fasting: isFasting, vegOnly };
    SLOTS.forEach((slot) => {
      const candidates = filterForDay(bySlot[slot] || [], dayCtx);
      meals[slot] = pickWithRules(candidates, plan, idx, meals, slot, prefs);
    });
    ensureProteinBalance(meals, bySlot, plan, idx, dayCtx, prefs);
    plan.push(meals);
  });

  return plan;
};

export const swapDish = (profile, plan, dayIdx, slot) => {
  const pool = enabledDishes(profile).filter((d) => dietAllows(profile.diet, d.diet));
  const day = plan[dayIdx];
  const isFasting = !!day.fasting;
  const vegOnly = !!day.vegOnly;
  const slotDishes = pool.filter((d) => d.category === slot);
  const candidates = filterForDay(slotDishes, { isFasting, vegOnly });
  const current = day[slot];
  const prefs = parseEatingPatterns(profile.eatingPatterns || '');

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

  // Hard clash filter, then pick best by score.
  const safe = candidates
    .filter((d) => d.id !== current?.id && !violatesIngredientClash(d, dayMinusSlot));
  if (!safe.length) return current;

  let best = null;
  let bestScore = -Infinity;
  safe.forEach((d) => {
    const s = scoreCandidate(d, slot, DAYS[dayIdx], recent, prefs);
    if (s > bestScore) { bestScore = s; best = d; }
  });
  return best || current;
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

  plan.forEach((day, idx) => {
    const longPrep = SLOTS
      .map((s) => day[s])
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
      if (d && d.prep < 40) morning.push(`${s}: ${d.name} (~${d.prep} min)`);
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

export const blinkitLink = (q) =>
  `https://blinkit.com/s/?q=${encodeURIComponent(q)}`;

export const zeptoLink = (q) =>
  `https://www.zeptonow.com/search?query=${encodeURIComponent(q)}`;

export const groceryAppLink = (app, q) =>
  app === 'zepto' ? zeptoLink(q) : blinkitLink(q);

export const groceryAppHome = (app) =>
  app === 'zepto' ? 'https://www.zeptonow.com/' : 'https://blinkit.com/';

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
