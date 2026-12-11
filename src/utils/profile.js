import dishes from '../data/dishes';
import { defaultStylesFor } from '../data/eatingStyles';
import { appsForLocation } from '../data/groceryApps';

export const DISH_DB_VERSION = 3;

export const HEALTH_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'diabetic', label: 'Diabetic' },
  { id: 'hypertension', label: 'Hypertension' },
  { id: 'gluten-free', label: 'Gluten-free' },
  { id: 'lactose-intolerant', label: 'Lactose intolerant' },
];

export const DIET_OPTIONS = [
  { id: 'veg', label: 'Vegetarian', emoji: '🥦' },
  { id: 'egg', label: 'Eggetarian', emoji: '🥚' },
  { id: 'nonveg', label: 'Non-Vegetarian', emoji: '🍗' },
];

export const FASTING_TYPES = [
  { id: 'ekadashi', label: 'Ekadashi' },
  { id: 'navratri', label: 'Navratri' },
  { id: 'monday', label: 'Monday Fast' },
  { id: 'custom', label: 'Custom' },
];

export const GENDER_OPTIONS = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
  { id: 'other', label: 'Other' },
];

export const COOK_LANGUAGES = [
  'English', 'Hindi', 'Marathi', 'Tamil', 'Bengali', 'Telugu', 'Kannada', 'Gujarati',
];

export const blankFamilyMember = () => ({
  name: '',
  age: 30,
  gender: 'male',
});

export const blankCook = () => ({
  name: '',
  phone: '',
  language: 'Hindi',
  sendTime: '08:00',
});

export const defaultProfile = () => ({
  userName: '',
  location: 'india',
  eatingStyles: defaultStylesFor('india'),
  age: 30,
  gender: 'male',
  diet: 'veg',
  nonVegRestrictedDays: {},
  eatOutPerWeek: 0,
  eatOutNights: {},
  familySize: 2,
  familyMembers: [blankFamilyMember(), blankFamilyMember()],
  health: ['none'],
  observesFasting: false,
  fastingDays: {},
  fastingType: 'ekadashi',
  eatingPatterns: '',
  enabledDishIds: dishes.map((d) => d.id),
  customDishes: [],
  groceryApp: 'blinkit',
  googleCalendar: false,
  prepNotifications: false,
  breakfastNudge: false,
  breakfastTime: '07:30',
  eodCheck: false,
  cook: blankCook(),
  batchPrep: { enabled: false, count: 3 },
  dishDbVersion: DISH_DB_VERSION,
});

// Bring older saved profiles up to the v3 shape without losing anything.
export const migrateProfile = (merged, stored = {}) => {
  const p = { ...merged };
  if (!stored.location) p.location = 'india'; // every pre-v3 user was India-based
  if (!Array.isArray(stored.eatingStyles)) p.eatingStyles = defaultStylesFor(p.location);
  if ((stored.dishDbVersion || 1) < DISH_DB_VERSION) {
    // Turn on dishes that didn't exist when this profile was saved.
    const known = new Set(p.enabledDishIds || []);
    dishes.filter((d) => d.cuisine !== 'indian').forEach((d) => known.add(d.id));
    p.enabledDishIds = Array.from(known);
    p.dishDbVersion = DISH_DB_VERSION;
  }
  p.cook = { ...blankCook(), ...(stored.cook || {}) };
  p.batchPrep = { enabled: false, count: 3, ...(stored.batchPrep || {}) };
  const apps = appsForLocation(p.location);
  if (!apps.some((a) => a.id === p.groceryApp)) p.groceryApp = apps[0].id;
  return p;
};

export const allDishes = (profile) => [
  ...dishes,
  ...(profile?.customDishes || []),
];

export const enabledDishes = (profile) => {
  const set = new Set(profile.enabledDishIds || []);
  return allDishes(profile).filter((d) => set.has(d.id));
};
