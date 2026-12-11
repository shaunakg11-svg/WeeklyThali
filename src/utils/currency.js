// Localised pricing for Sopa tiers. Reads profile.location.
const TIERS = {
  india: { symbol: '₹', plus: 49, household: 149 },
  us: { symbol: '$', plus: 5, household: 12 },
  uae: { symbol: '$', plus: 5, household: 12 },
  uk: { symbol: '£', plus: 4, household: 10 },
  canada: { symbol: 'C$', plus: 6, household: 14 },
  australia: { symbol: 'A$', plus: 7, household: 16 },
  other: { symbol: '$', plus: 5, household: 12 },
};

export const tierPricesFor = (location) => TIERS[location] || TIERS.other;

export const formatPrice = (location, tier) => {
  const t = tierPricesFor(location);
  if (tier === 'free') return `${t.symbol}0`;
  return `${t.symbol}${t[tier]}`;
};

export const pricePerMonth = (profile, tier) =>
  tier === 'free' ? 'Free' : `${formatPrice(profile?.location, tier)} / month`;
