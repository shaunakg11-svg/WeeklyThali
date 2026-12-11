// Eating styles — how a household actually eats, not "which cuisine" it is.
// slots = which meal slots the planner may fill from this style.
export const EATING_STYLES = [
  { id: 'traditional-indian', emoji: '🍛', label: 'Traditional Indian', desc: 'dal-chawal, sabji, roti', slots: ['breakfast', 'lunch', 'dinner'] },
  { id: 'easy-breakfast', emoji: '🥪', label: 'Easy Breakfast', desc: 'eggs, toast, oats, avocado toast', slots: ['breakfast'] },
  { id: 'light-lunch', emoji: '🥗', label: 'Light Western Lunch', desc: 'sandwiches, salads, wraps, soups', slots: ['lunch'] },
  { id: 'western-dinner', emoji: '🍝', label: 'Western Dinners', desc: 'pasta, roast chicken, bowls', slots: ['dinner'] },
  { id: 'weekend', emoji: '🧇', label: 'Weekend Specials', desc: 'poha, upma, pancakes, waffles, parathas', slots: ['breakfast'] },
  { id: 'health', emoji: '🥥', label: 'Health-forward', desc: 'smoothies, buddha bowls, protein-focused', slots: ['breakfast', 'lunch', 'dinner'] },
  { id: 'fasting', emoji: '🔥', label: 'Fasting / Vrat', desc: 'sabudana, rajgira, makhana', slots: ['breakfast', 'lunch', 'dinner'] },
  { id: 'comfort', emoji: '🍕', label: 'Quick Comfort', desc: 'fakeaway, tacos, pizza nights', slots: ['lunch', 'dinner'] },
];

export const STYLE_IDS = EATING_STYLES.map((s) => s.id);

export const styleById = (id) => EATING_STYLES.find((s) => s.id === id);

// The fasting card only shows for India, or if the household eats Traditional Indian.
export const visibleStyles = (location, selected = []) =>
  EATING_STYLES.filter(
    (s) => s.id !== 'fasting' || location === 'india' || selected.includes('traditional-indian')
  );

export const defaultStylesFor = (location) =>
  location === 'india'
    ? ['traditional-indian', 'easy-breakfast', 'weekend']
    : ['easy-breakfast', 'light-lunch', 'traditional-indian', 'western-dinner'];

// Rotating pastel palette for option cards.
export const PASTELS = ['#fff4d6', '#ffe4e8', '#e0f0d8', '#ebe4ff', '#ffe8d6', '#d4f0e4'];
export const pastelAt = (i) => PASTELS[i % PASTELS.length];
