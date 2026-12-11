// Food imagery. source.unsplash.com (keyword-based random photos) was shut down by Unsplash in 2024
// and now returns errors, so we use loremflickr's keyword endpoint instead. Every <FoodImage>
// also falls back to a pastel emoji tile if the photo fails to load.
const PASTELS = ['#fff4d6', '#ffe4e8', '#e0f0d8', '#ebe4ff', '#ffe8d6', '#d4f0e4'];

const hash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

const cleanName = (name) =>
  String(name || 'food')
    .replace(/\(.*?\)/g, '')
    .split('+')[0]
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .split(/\s+/)
    .slice(0, 3)
    .join(',');

// lock= keeps the same photo for the same dish across renders.
export const foodImageUrl = (name, w = 400, h = 300) =>
  `https://loremflickr.com/${w}/${h}/${cleanName(name)},food?lock=${hash(String(name)) % 1000}`;

export const pastelFor = (name) => PASTELS[hash(String(name)) % PASTELS.length];

const EMOJI_RULES = [
  [/egg|omelette|bhurji/i, '🍳'], [/pancake|waffle|french toast/i, '🥞'], [/toast|bagel|bread|sandwich|blt/i, '🥪'],
  [/oat|muesli|granola|yogurt/i, '🥣'], [/smoothie|lassi|shake/i, '🥤'], [/salad|bowl/i, '🥗'],
  [/pasta|noodle|mac/i, '🍝'], [/pizza/i, '🍕'], [/burger/i, '🍔'], [/taco|burrito|quesadilla|wrap/i, '🌮'],
  [/chicken|tandoori/i, '🍗'], [/fish|salmon|tuna/i, '🐟'], [/rice|biryani|pulao|khichdi/i, '🍚'],
  [/dosa|idli|uttapam/i, '🥞'], [/dal|sambar|rasam|curry|kadhi/i, '🍛'], [/paratha|roti|thepla|naan|puri/i, '🫓'],
  [/soup/i, '🍲'], [/coffee|chai|tea/i, '☕'], [/fruit|banana|apple|berr/i, '🍓'], [/nut|peanut|almond/i, '🥜'],
];

export const emojiFor = (name) => {
  const hit = EMOJI_RULES.find(([re]) => re.test(name || ''));
  return hit ? hit[1] : '🍽️';
};
