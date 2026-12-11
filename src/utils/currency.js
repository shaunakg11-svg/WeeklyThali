// Sopa Plus pricing (single paid tier, 7-day trial). Reads profile.location.
const PRICES = {
  india: { symbol: '₹', monthly: 99, annual: 699 },
  us: { symbol: '$', monthly: 5, annual: 39 },
  uae: { symbol: '$', monthly: 5, annual: 39 },
  uk: { symbol: '£', monthly: 4, annual: 29 },
  canada: { symbol: 'C$', monthly: 6, annual: 49 },
  australia: { symbol: 'A$', monthly: 7, annual: 59 },
  other: { symbol: '$', monthly: 5, annual: 39 },
};

export const STUDENT_DISCOUNT = 0.5;

export const pricesFor = (location) => PRICES[location] || PRICES.other;

const trim = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ''));

export const money = (location, amount) => `${pricesFor(location).symbol}${trim(amount)}`;

// period: 'monthly' | 'annual'
export const planPrice = (location, period = 'monthly', student = false) => {
  const p = pricesFor(location);
  const base = p[period];
  const amount = student ? Math.round(base * STUDENT_DISCOUNT * 100) / 100 : base;
  const perMonth = period === 'annual' ? Math.round((amount / 12) * 100) / 100 : amount;
  return {
    amount,
    label: `${money(location, amount)}${period === 'annual' ? ' / year' : ' / month'}`,
    perMonth,
    perMonthLabel: `${money(location, perMonth)} / month`,
    savingsPct: period === 'annual' ? Math.round((1 - base / (p.monthly * 12)) * 100) : 0,
  };
};

export const monthlyLabel = (location) => `${money(location, pricesFor(location).monthly)}/mo`;

// Grocery-savings anchor. Only India and US have figures supplied; elsewhere we avoid inventing a number.
const SAVINGS = { india: '₹500+', us: '$30+' };

export const savingsLine = (location) => {
  const price = monthlyLabel(location);
  const s = SAVINGS[location];
  return s
    ? `${price}. Average household saves ${s}/mo in wasted groceries.`
    : `${price}. Plan once, waste less every week.`;
};

export const paywallSubline = (location) => {
  const p = pricesFor(location);
  if (location === 'india') return `Average Sopa household saves ₹500+/month in unused groceries. You pay ₹${p.monthly}.`;
  if (location === 'us') return `Average household saves $30+/month. You pay $${p.monthly}.`;
  return `Less wasted food, no more "what's for dinner". You pay ${money(location, p.monthly)}/month.`;
};
