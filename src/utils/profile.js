import dishes from '../data/dishes';

export const HEALTH_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'diabetic', label: 'Diabetic' },
  { id: 'hypertension', label: 'Hypertension' },
  { id: 'gluten-free', label: 'Gluten-free' },
  { id: 'lactose-intolerant', label: 'Lactose intolerant' },
];

export const DIET_OPTIONS = [
  { id: 'veg', label: 'Vegetarian' },
  { id: 'egg', label: 'Eggetarian' },
  { id: 'nonveg', label: 'Non-Vegetarian' },
];

export const FASTING_TYPES = [
  { id: 'ekadashi', label: 'Ekadashi' },
  { id: 'navratri', label: 'Navratri' },
  { id: 'monday', label: 'Monday Fast' },
  { id: 'custom', label: 'Custom' },
];

export const GROCERY_APPS = [
  { id: 'blinkit', label: 'Blinkit' },
  { id: 'zepto', label: 'Zepto' },
];

export const GENDER_OPTIONS = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
  { id: 'other', label: 'Other' },
];

export const blankFamilyMember = () => ({
  name: '',
  age: 30,
  gender: 'male',
});

export const defaultProfile = () => ({
  userName: '',
  age: 30,
  gender: 'male',
  diet: 'veg',
  nonVegRestrictedDays: {},
  eatOutPerWeek: 2,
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
});

export const allDishes = (profile) => [
  ...dishes,
  ...(profile?.customDishes || []),
];

export const enabledDishes = (profile) => {
  const set = new Set(profile.enabledDishIds || []);
  return allDishes(profile).filter((d) => set.has(d.id));
};
