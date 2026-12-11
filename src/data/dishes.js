// Sopa dish database — Indian + Western/American, unified by eating style.
// Each dish: name, cuisine ('indian' | 'american' | 'fusion'), eatingStyle (see eatingStyles.js),
// category (breakfast | lunch | dinner | snack), prep (min), fasting, groceries, kcal, protein,
// diet ('veg' | 'egg' | 'nonveg'), mainIngredient, proteinHeavy, carbHeavy, courseType, region,
// prepDayOffset (-1 = needs prep the night before).
// IDs are sequential: never reorder existing entries, only append — saved profiles reference them.
let id = 0;
const D = (name, category, prep, fasting, groceries, kcal, protein, diet = 'veg', tags = {}) => ({
  id: `seed-${++id}`,
  name,
  category,
  prep,
  fasting,
  groceries,
  kcal,
  protein,
  diet,
  mainIngredient: tags.mainIngredient || 'mixed',
  proteinHeavy: !!tags.proteinHeavy,
  carbHeavy: !!tags.carbHeavy,
  courseType: tags.courseType || 'Sabji',
  region: tags.region || 'North Indian',
  prepDayOffset: tags.prepDayOffset || 0,
  cuisine: tags.cuisine || 'indian',
  eatingStyle: tags.style || null,
});

// Western helper — same shape, style + cuisine required.
const W = (name, category, prep, groceries, kcal, protein, diet, style, tags = {}) =>
  D(name, category, prep, false, groceries, kcal, protein, diet, {
    region: tags.cuisine === 'fusion' ? 'Fusion' : 'Western',
    cuisine: 'american',
    style,
    ...tags,
  });

const WEEKEND_BREAKFAST = new Set([
  'Poha', 'Aloo Paratha', 'Paneer Paratha', 'Mooli Paratha', 'Upma', 'Misal Pav', 'Pav Bhaji',
  'Chole Kulche', 'Bedmi Puri + Aloo Sabzi', 'Vada Pav', 'Masala Dosa', 'Medu Vada', 'Pongal', 'Thalipeeth',
]);
const EASY_BREAKFAST = new Set([
  'Vegetable Sandwich', 'Banana Oats', 'Muesli & Curd', 'Anda Bhurji', 'Boiled Eggs', 'Masala Omelette',
]);
const HEALTH = new Set([
  'Sprouts Salad', 'Fruit Chaat', 'Sprouts Chaat', 'Coconut Water', 'Roasted Chana', 'Makhana',
]);
const COMFORT = new Set([
  'Samosa', 'Kachori', 'Pakora', 'Onion Bhaji', 'Spring Roll', 'Pani Puri', 'Bhel Puri', 'Sev Puri',
  'Dahi Puri', 'Dabeli', 'Kathi Roll',
]);

const styleFor = (d) => {
  if (d.eatingStyle) return d.eatingStyle;
  if (d.fasting) return 'fasting';
  if (WEEKEND_BREAKFAST.has(d.name)) return 'weekend';
  if (EASY_BREAKFAST.has(d.name)) return 'easy-breakfast';
  if (HEALTH.has(d.name)) return 'health';
  if (COMFORT.has(d.name)) return 'comfort';
  return 'traditional-indian';
};

const raw = [
  // ---------- BREAKFAST ----------
  D('Poha', 'breakfast', 15, false, ['poha', 'onion', 'peanuts', 'curry leaves', 'lemon', 'green chilli'], 220, 6, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice', region: 'Maharashtrian' }),
  D('Aloo Paratha', 'breakfast', 30, false, ['wheat flour', 'potato', 'green chilli', 'coriander', 'ghee'], 280, 7, 'veg', { mainIngredient: 'potato', carbHeavy: true, courseType: 'Bread', region: 'Punjabi' }),
  D('Paneer Paratha', 'breakfast', 30, false, ['wheat flour', 'paneer', 'green chilli', 'coriander', 'ghee'], 320, 13, 'veg', { mainIngredient: 'paneer', proteinHeavy: true, carbHeavy: true, courseType: 'Bread', region: 'Punjabi' }),
  D('Mooli Paratha', 'breakfast', 25, false, ['wheat flour', 'radish', 'green chilli', 'coriander', 'ghee'], 240, 7, 'veg', { mainIngredient: 'wheat', carbHeavy: true, courseType: 'Bread', region: 'Punjabi' }),
  D('Methi Thepla', 'breakfast', 25, false, ['wheat flour', 'methi', 'curd', 'turmeric', 'jeera'], 240, 8, 'veg', { mainIngredient: 'wheat', carbHeavy: true, courseType: 'Bread', region: 'Gujarati' }),
  D('Masala Dosa', 'breakfast', 25, false, ['dosa batter', 'potato', 'onion', 'mustard seeds', 'curry leaves'], 300, 8, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Bread', region: 'South Indian', prepDayOffset: -1 }),
  D('Plain Dosa', 'breakfast', 15, false, ['dosa batter', 'oil'], 180, 5, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Bread', region: 'South Indian', prepDayOffset: -1 }),
  D('Rava Dosa', 'breakfast', 20, false, ['rava', 'rice flour', 'onion', 'green chilli', 'curry leaves'], 220, 6, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Bread', region: 'South Indian' }),
  D('Set Dosa', 'breakfast', 20, false, ['dosa batter', 'curd', 'oil'], 240, 7, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Bread', region: 'South Indian', prepDayOffset: -1 }),
  D('Uttapam', 'breakfast', 20, false, ['dosa batter', 'onion', 'tomato', 'green chilli', 'coriander'], 250, 7, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Bread', region: 'South Indian', prepDayOffset: -1 }),
  D('Idli Sambar', 'breakfast', 20, false, ['idli batter', 'toor dal', 'sambar powder', 'tamarind', 'mixed vegetables'], 260, 9, 'veg', { mainIngredient: 'rice', courseType: 'Rice', region: 'South Indian', prepDayOffset: -1 }),
  D('Rava Idli', 'breakfast', 20, false, ['rava', 'curd', 'mustard seeds', 'curry leaves', 'cashew'], 230, 7, 'veg', { mainIngredient: 'rava', carbHeavy: true, courseType: 'Rice', region: 'South Indian' }),
  D('Medu Vada', 'breakfast', 25, false, ['urad dal', 'ginger', 'green chilli', 'curry leaves', 'oil'], 270, 9, 'veg', { mainIngredient: 'dal', courseType: 'Snack', region: 'South Indian', prepDayOffset: -1 }),
  D('Pongal', 'breakfast', 25, false, ['rice', 'moong dal', 'ghee', 'pepper', 'cashew', 'jeera'], 320, 10, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice', region: 'South Indian' }),
  D('Upma', 'breakfast', 15, false, ['rava', 'onion', 'green chilli', 'curry leaves', 'mustard seeds'], 230, 6, 'veg', { mainIngredient: 'rava', carbHeavy: true, courseType: 'Rice', region: 'South Indian' }),
  D('Vegetable Sandwich', 'breakfast', 10, false, ['bread', 'tomato', 'cucumber', 'onion', 'butter', 'chutney'], 260, 8, 'veg', { mainIngredient: 'wheat', carbHeavy: true, courseType: 'Snack', region: 'North Indian' }),
  D('Besan Chilla', 'breakfast', 15, false, ['besan', 'onion', 'tomato', 'green chilli', 'coriander'], 200, 10, 'veg', { mainIngredient: 'besan', proteinHeavy: true, courseType: 'Bread', region: 'North Indian' }),
  D('Moong Dal Chilla', 'breakfast', 20, false, ['moong dal', 'ginger', 'green chilli', 'coriander'], 220, 12, 'veg', { mainIngredient: 'dal', proteinHeavy: true, courseType: 'Bread', region: 'North Indian', prepDayOffset: -1 }),
  D('Akki Roti', 'breakfast', 20, false, ['rice flour', 'onion', 'green chilli', 'coriander', 'curry leaves'], 240, 5, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Bread', region: 'South Indian' }),
  D('Thalipeeth', 'breakfast', 20, false, ['multigrain flour', 'onion', 'green chilli', 'coriander'], 260, 8, 'veg', { mainIngredient: 'wheat', carbHeavy: true, courseType: 'Bread', region: 'Maharashtrian' }),
  D('Dhokla', 'breakfast', 30, false, ['besan', 'curd', 'mustard seeds', 'curry leaves', 'green chilli'], 200, 9, 'veg', { mainIngredient: 'besan', courseType: 'Snack', region: 'Gujarati' }),
  D('Khaman Dhokla', 'breakfast', 30, false, ['besan', 'eno', 'curd', 'mustard seeds', 'curry leaves'], 210, 10, 'veg', { mainIngredient: 'besan', proteinHeavy: true, courseType: 'Snack', region: 'Gujarati' }),
  D('Khandvi', 'breakfast', 35, false, ['besan', 'curd', 'mustard seeds', 'curry leaves', 'coconut'], 180, 8, 'veg', { mainIngredient: 'besan', courseType: 'Snack', region: 'Gujarati' }),
  D('Bedmi Puri + Aloo Sabzi', 'breakfast', 35, false, ['wheat flour', 'urad dal', 'potato', 'jeera', 'oil'], 380, 10, 'veg', { mainIngredient: 'potato', carbHeavy: true, courseType: 'Bread', region: 'North Indian', prepDayOffset: -1 }),
  D('Chole Kulche', 'breakfast', 35, false, ['chickpeas', 'maida', 'onion', 'tomato', 'chole masala'], 420, 14, 'veg', { mainIngredient: 'chickpeas', proteinHeavy: true, carbHeavy: true, courseType: 'Curry', region: 'Punjabi', prepDayOffset: -1 }),
  D('Vada Pav', 'breakfast', 25, false, ['potato', 'besan', 'pav', 'green chilli', 'garlic'], 350, 8, 'veg', { mainIngredient: 'potato', carbHeavy: true, courseType: 'Snack', region: 'Maharashtrian' }),
  D('Pav Bhaji', 'breakfast', 30, false, ['mixed vegetables', 'pav', 'butter', 'pav bhaji masala', 'tomato'], 420, 11, 'veg', { mainIngredient: 'mixed', carbHeavy: true, courseType: 'Curry', region: 'Maharashtrian' }),
  D('Misal Pav', 'breakfast', 35, false, ['sprouts', 'pav', 'onion', 'sev', 'misal masala'], 380, 14, 'veg', { mainIngredient: 'sprouts', proteinHeavy: true, carbHeavy: true, courseType: 'Curry', region: 'Maharashtrian', prepDayOffset: -1 }),
  D('Banana Oats', 'breakfast', 8, false, ['oats', 'milk', 'banana', 'honey', 'almonds'], 280, 10, 'veg', { mainIngredient: 'oats', proteinHeavy: true, courseType: 'Snack', region: 'North Indian' }),
  D('Muesli & Curd', 'breakfast', 5, false, ['muesli', 'curd', 'fruit', 'honey'], 260, 11, 'veg', { mainIngredient: 'oats', proteinHeavy: true, courseType: 'Snack', region: 'North Indian' }),
  D('Sprouts Salad', 'breakfast', 10, false, ['mixed sprouts', 'onion', 'tomato', 'lemon', 'green chilli'], 180, 12, 'veg', { mainIngredient: 'sprouts', proteinHeavy: true, courseType: 'Snack', region: 'North Indian', prepDayOffset: -1 }),
  D('Anda Bhurji', 'breakfast', 15, false, ['eggs', 'onion', 'tomato', 'green chilli', 'coriander'], 280, 18, 'egg', { mainIngredient: 'eggs', proteinHeavy: true, courseType: 'Sabji', region: 'North Indian' }),
  D('Boiled Eggs', 'breakfast', 10, false, ['eggs', 'salt', 'pepper'], 160, 13, 'egg', { mainIngredient: 'eggs', proteinHeavy: true, courseType: 'Snack', region: 'North Indian' }),
  D('Masala Omelette', 'breakfast', 10, false, ['eggs', 'onion', 'tomato', 'green chilli', 'coriander'], 220, 14, 'egg', { mainIngredient: 'eggs', proteinHeavy: true, courseType: 'Sabji', region: 'North Indian' }),
  D('Sabudana Khichdi', 'breakfast', 25, true, ['sabudana', 'potato', 'peanuts', 'green chilli', 'rock salt', 'ghee'], 280, 6, 'veg', { mainIngredient: 'sabudana', carbHeavy: true, courseType: 'Rice', region: 'Maharashtrian', prepDayOffset: -1 }),
  D('Vrat Aloo Jeera', 'breakfast', 20, true, ['potato', 'jeera', 'green chilli', 'rock salt', 'ghee'], 220, 4, 'veg', { mainIngredient: 'potato', courseType: 'Sabji', region: 'North Indian' }),

  // ---------- LUNCH ----------
  D('Dal Tadka + Rice', 'lunch', 35, false, ['toor dal', 'rice', 'tomato', 'garlic', 'ghee', 'jeera', 'red chilli'], 480, 18, 'veg', { mainIngredient: 'toor-dal', proteinHeavy: true, courseType: 'Dal', region: 'North Indian' }),
  D('Dal Fry + Rice', 'lunch', 35, false, ['toor dal', 'rice', 'onion', 'tomato', 'garam masala'], 470, 17, 'veg', { mainIngredient: 'toor-dal', proteinHeavy: true, courseType: 'Dal', region: 'North Indian' }),
  D('Dal Makhani + Roti', 'lunch', 60, false, ['urad dal', 'rajma', 'wheat flour', 'butter', 'cream', 'tomato'], 560, 18, 'veg', { mainIngredient: 'urad-dal', proteinHeavy: true, courseType: 'Dal', region: 'Punjabi', prepDayOffset: -1 }),
  D('Rajma Chawal', 'lunch', 50, false, ['rajma', 'rice', 'onion', 'tomato', 'ginger garlic paste', 'garam masala'], 540, 20, 'veg', { mainIngredient: 'rajma', proteinHeavy: true, courseType: 'Curry', region: 'Punjabi', prepDayOffset: -1 }),
  D('Chole Chawal', 'lunch', 45, false, ['chickpeas', 'rice', 'onion', 'tomato', 'chole masala'], 520, 19, 'veg', { mainIngredient: 'chickpeas', proteinHeavy: true, courseType: 'Curry', region: 'Punjabi', prepDayOffset: -1 }),
  D('Chole Bhature', 'lunch', 60, false, ['chickpeas', 'maida', 'onion', 'tomato', 'chole masala', 'oil'], 720, 18, 'veg', { mainIngredient: 'chickpeas', proteinHeavy: true, carbHeavy: true, courseType: 'Curry', region: 'Punjabi', prepDayOffset: -1 }),
  D('Kadhi Chawal', 'lunch', 35, false, ['besan', 'curd', 'rice', 'onion', 'methi', 'turmeric'], 460, 15, 'veg', { mainIngredient: 'besan', courseType: 'Curry', region: 'North Indian' }),
  D('Bhindi Masala + Roti', 'lunch', 30, false, ['okra', 'wheat flour', 'onion', 'tomato', 'turmeric', 'coriander'], 380, 11, 'veg', { mainIngredient: 'okra', courseType: 'Sabji', region: 'North Indian' }),
  D('Palak Paneer + Roti', 'lunch', 40, false, ['spinach', 'paneer', 'wheat flour', 'onion', 'cream', 'garam masala'], 520, 22, 'veg', { mainIngredient: 'paneer', proteinHeavy: true, courseType: 'Sabji', region: 'Punjabi' }),
  D('Aloo Gobi + Roti', 'lunch', 30, false, ['potato', 'cauliflower', 'wheat flour', 'turmeric', 'garam masala'], 400, 11, 'veg', { mainIngredient: 'potato', courseType: 'Sabji', region: 'North Indian' }),
  D('Aloo Methi + Roti', 'lunch', 25, false, ['potato', 'methi', 'wheat flour', 'jeera', 'garlic'], 380, 10, 'veg', { mainIngredient: 'potato', courseType: 'Sabji', region: 'North Indian' }),
  D('Lauki Sabzi + Roti', 'lunch', 30, false, ['bottle gourd', 'wheat flour', 'tomato', 'turmeric', 'jeera'], 320, 9, 'veg', { mainIngredient: 'lauki', courseType: 'Sabji', region: 'North Indian' }),
  D('Tinda Masala + Roti', 'lunch', 30, false, ['tinda', 'wheat flour', 'onion', 'tomato', 'garam masala'], 340, 10, 'veg', { mainIngredient: 'tinda', courseType: 'Sabji', region: 'North Indian' }),
  D('Bharva Karela + Roti', 'lunch', 35, false, ['bitter gourd', 'wheat flour', 'onion', 'masala'], 350, 10, 'veg', { mainIngredient: 'karela', courseType: 'Sabji', region: 'North Indian' }),
  D('Bharva Baingan + Roti', 'lunch', 35, false, ['eggplant', 'wheat flour', 'peanuts', 'sesame', 'masala'], 400, 11, 'veg', { mainIngredient: 'eggplant', courseType: 'Sabji', region: 'North Indian' }),
  D('Mutter Paneer + Roti', 'lunch', 35, false, ['peas', 'paneer', 'wheat flour', 'tomato', 'cream'], 510, 21, 'veg', { mainIngredient: 'paneer', proteinHeavy: true, courseType: 'Sabji', region: 'Punjabi' }),
  D('Kadhai Paneer + Roti', 'lunch', 35, false, ['paneer', 'capsicum', 'wheat flour', 'tomato', 'kadhai masala'], 540, 22, 'veg', { mainIngredient: 'paneer', proteinHeavy: true, courseType: 'Sabji', region: 'Punjabi' }),
  D('Shahi Paneer + Roti', 'lunch', 40, false, ['paneer', 'cashew', 'cream', 'wheat flour', 'tomato'], 600, 22, 'veg', { mainIngredient: 'paneer', proteinHeavy: true, courseType: 'Curry', region: 'Punjabi' }),
  D('Lemon Rice', 'lunch', 20, false, ['rice', 'lemon', 'peanuts', 'curry leaves', 'turmeric', 'mustard seeds'], 380, 8, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice', region: 'South Indian' }),
  D('Curd Rice', 'lunch', 15, false, ['rice', 'curd', 'mustard seeds', 'curry leaves', 'ginger'], 360, 12, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice', region: 'South Indian' }),
  D('Tamarind Rice', 'lunch', 25, false, ['rice', 'tamarind', 'peanuts', 'curry leaves', 'mustard seeds'], 400, 9, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice', region: 'South Indian' }),
  D('Bisi Bele Bath', 'lunch', 40, false, ['rice', 'toor dal', 'mixed vegetables', 'tamarind', 'spices'], 520, 16, 'veg', { mainIngredient: 'toor-dal', courseType: 'Rice', region: 'South Indian' }),
  D('Sambar Rice', 'lunch', 35, false, ['rice', 'toor dal', 'mixed vegetables', 'sambar powder', 'tamarind'], 500, 16, 'veg', { mainIngredient: 'toor-dal', courseType: 'Rice', region: 'South Indian' }),
  D('Rasam Rice', 'lunch', 30, false, ['rice', 'toor dal', 'tamarind', 'tomato', 'rasam powder'], 360, 12, 'veg', { mainIngredient: 'toor-dal', courseType: 'Rice', region: 'South Indian' }),
  D('Jeera Rice + Dal', 'lunch', 30, false, ['rice', 'jeera', 'toor dal', 'ghee', 'onion'], 460, 16, 'veg', { mainIngredient: 'toor-dal', courseType: 'Rice', region: 'North Indian' }),
  D('Vegetable Pulao + Raita', 'lunch', 35, false, ['rice', 'mixed vegetables', 'curd', 'whole spices'], 480, 13, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice', region: 'North Indian' }),
  D('Sarson ka Saag + Makke ki Roti', 'lunch', 60, false, ['mustard greens', 'spinach', 'maize flour', 'butter'], 480, 14, 'veg', { mainIngredient: 'spinach', courseType: 'Sabji', region: 'Punjabi' }),
  D('Egg Curry + Rice', 'lunch', 35, false, ['eggs', 'rice', 'onion', 'tomato', 'garam masala'], 540, 22, 'egg', { mainIngredient: 'eggs', proteinHeavy: true, courseType: 'Curry', region: 'North Indian' }),
  D('Chicken Curry + Rice', 'lunch', 50, false, ['chicken', 'rice', 'onion', 'tomato', 'garam masala'], 620, 35, 'nonveg', { mainIngredient: 'chicken', proteinHeavy: true, courseType: 'Curry', region: 'North Indian' }),
  D('Fish Curry + Rice', 'lunch', 40, false, ['fish', 'rice', 'coconut', 'tamarind', 'curry leaves'], 560, 30, 'nonveg', { mainIngredient: 'fish', proteinHeavy: true, courseType: 'Curry', region: 'Bengali' }),
  D('Mutton Curry + Rice', 'lunch', 75, false, ['mutton', 'rice', 'onion', 'tomato', 'garam masala'], 720, 38, 'nonveg', { mainIngredient: 'mutton', proteinHeavy: true, courseType: 'Curry', region: 'North Indian' }),
  D('Vrat Singhare Atta Puri', 'lunch', 30, true, ['singhara flour', 'potato', 'rock salt', 'ghee'], 380, 7, 'veg', { mainIngredient: 'potato', carbHeavy: true, courseType: 'Bread', region: 'North Indian' }),
  D('Vrat Kuttu Cheela', 'lunch', 20, true, ['kuttu flour', 'potato', 'green chilli', 'rock salt'], 320, 8, 'veg', { mainIngredient: 'kuttu', carbHeavy: true, courseType: 'Bread', region: 'North Indian' }),
  D('Vrat Sabudana Vada', 'lunch', 30, true, ['sabudana', 'potato', 'peanuts', 'green chilli', 'ghee'], 340, 7, 'veg', { mainIngredient: 'sabudana', carbHeavy: true, courseType: 'Snack', region: 'Maharashtrian', prepDayOffset: -1 }),

  // ---------- DINNER ----------
  D('Paneer Butter Masala + Roti', 'dinner', 35, false, ['paneer', 'tomato', 'butter', 'cream', 'cashew', 'wheat flour'], 580, 22, 'veg', { mainIngredient: 'paneer', proteinHeavy: true, courseType: 'Curry', region: 'Punjabi' }),
  D('Paneer Tikka Masala + Roti', 'dinner', 40, false, ['paneer', 'curd', 'tomato', 'capsicum', 'wheat flour'], 540, 23, 'veg', { mainIngredient: 'paneer', proteinHeavy: true, courseType: 'Curry', region: 'Punjabi' }),
  D('Malai Kofta + Roti', 'dinner', 50, false, ['paneer', 'potato', 'cashew', 'cream', 'tomato', 'wheat flour'], 620, 18, 'veg', { mainIngredient: 'paneer', proteinHeavy: true, courseType: 'Curry', region: 'Punjabi' }),
  D('Veg Pulao + Raita', 'dinner', 40, false, ['rice', 'mixed vegetables', 'curd', 'cumin', 'whole spices'], 480, 13, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice', region: 'North Indian' }),
  D('Mixed Veg Curry + Roti', 'dinner', 30, false, ['mixed vegetables', 'wheat flour', 'onion', 'tomato', 'garam masala'], 420, 12, 'veg', { mainIngredient: 'mixed', courseType: 'Curry', region: 'North Indian' }),
  D('Vegetable Korma + Roti', 'dinner', 40, false, ['mixed vegetables', 'cashew', 'coconut', 'wheat flour', 'cream'], 520, 15, 'veg', { mainIngredient: 'mixed', courseType: 'Curry', region: 'North Indian' }),
  D('Methi Thepla + Curd', 'dinner', 25, false, ['wheat flour', 'methi', 'curd', 'turmeric', 'jeera'], 380, 12, 'veg', { mainIngredient: 'wheat', carbHeavy: true, courseType: 'Bread', region: 'Gujarati' }),
  D('Khichdi + Papad', 'dinner', 30, false, ['rice', 'moong dal', 'ghee', 'jeera', 'papad'], 420, 16, 'veg', { mainIngredient: 'moong-dal', courseType: 'Rice', region: 'North Indian' }),
  D('Moong Dal Khichdi', 'dinner', 25, false, ['rice', 'moong dal', 'ghee', 'turmeric', 'jeera'], 380, 15, 'veg', { mainIngredient: 'moong-dal', courseType: 'Rice', region: 'North Indian' }),
  D('Bajra Khichdi', 'dinner', 35, false, ['bajra', 'moong dal', 'ghee', 'turmeric'], 420, 14, 'veg', { mainIngredient: 'bajra', courseType: 'Rice', region: 'North Indian' }),
  D('Daliya', 'dinner', 25, false, ['broken wheat', 'mixed vegetables', 'ghee', 'jeera'], 360, 12, 'veg', { mainIngredient: 'wheat', courseType: 'Rice', region: 'North Indian' }),
  D('Baingan Bharta + Roti', 'dinner', 35, false, ['eggplant', 'wheat flour', 'onion', 'tomato', 'garlic'], 380, 11, 'veg', { mainIngredient: 'eggplant', courseType: 'Sabji', region: 'Punjabi' }),
  D('Veg Biryani', 'dinner', 50, false, ['rice', 'mixed vegetables', 'biryani masala', 'onion', 'curd', 'mint'], 540, 14, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice', region: 'North Indian' }),
  D('Tehari', 'dinner', 35, false, ['rice', 'mixed vegetables', 'whole spices', 'ghee'], 460, 13, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice', region: 'North Indian' }),
  D('Litti Chokha', 'dinner', 60, false, ['wheat flour', 'sattu', 'eggplant', 'tomato', 'mustard oil'], 520, 18, 'veg', { mainIngredient: 'wheat', proteinHeavy: true, carbHeavy: true, courseType: 'Bread', region: 'North Indian' }),
  D('Dum Aloo + Roti', 'dinner', 40, false, ['baby potato', 'curd', 'cashew', 'wheat flour', 'spices'], 460, 11, 'veg', { mainIngredient: 'potato', courseType: 'Sabji', region: 'Punjabi' }),
  D('Egg Bhurji + Roti', 'dinner', 20, false, ['eggs', 'wheat flour', 'onion', 'tomato', 'green chilli'], 460, 22, 'egg', { mainIngredient: 'eggs', proteinHeavy: true, courseType: 'Sabji', region: 'North Indian' }),
  D('Butter Chicken + Naan', 'dinner', 50, false, ['chicken', 'butter', 'cream', 'tomato', 'maida'], 720, 38, 'nonveg', { mainIngredient: 'chicken', proteinHeavy: true, carbHeavy: true, courseType: 'Curry', region: 'Punjabi', prepDayOffset: -1 }),
  D('Tandoori Chicken', 'dinner', 60, false, ['chicken', 'curd', 'tandoori masala', 'lemon'], 460, 42, 'nonveg', { mainIngredient: 'chicken', proteinHeavy: true, courseType: 'Curry', region: 'Punjabi', prepDayOffset: -1 }),
  D('Chicken Tikka Masala + Roti', 'dinner', 50, false, ['chicken', 'curd', 'tomato', 'cream', 'wheat flour'], 660, 36, 'nonveg', { mainIngredient: 'chicken', proteinHeavy: true, courseType: 'Curry', region: 'Punjabi', prepDayOffset: -1 }),
  D('Chicken Biryani', 'dinner', 70, false, ['chicken', 'rice', 'curd', 'biryani masala', 'mint'], 680, 32, 'nonveg', { mainIngredient: 'chicken', proteinHeavy: true, carbHeavy: true, courseType: 'Rice', region: 'North Indian', prepDayOffset: -1 }),
  D('Mutton Biryani', 'dinner', 90, false, ['mutton', 'rice', 'curd', 'biryani masala', 'mint'], 760, 36, 'nonveg', { mainIngredient: 'mutton', proteinHeavy: true, carbHeavy: true, courseType: 'Rice', region: 'North Indian', prepDayOffset: -1 }),
  D('Fish Fry + Rice', 'dinner', 35, false, ['fish', 'rice', 'rava', 'turmeric', 'lemon'], 540, 30, 'nonveg', { mainIngredient: 'fish', proteinHeavy: true, courseType: 'Sabji', region: 'Bengali' }),
  D('Vrat Sama Rice Pulao', 'dinner', 25, true, ['samak rice', 'potato', 'peanuts', 'rock salt', 'ghee'], 320, 7, 'veg', { mainIngredient: 'samak', carbHeavy: true, courseType: 'Rice', region: 'North Indian' }),
  D('Vrat Rajgira Paratha', 'dinner', 25, true, ['rajgira flour', 'potato', 'rock salt', 'ghee'], 340, 8, 'veg', { mainIngredient: 'rajgira', carbHeavy: true, courseType: 'Bread', region: 'North Indian' }),

  // ---------- SNACK ----------
  D('Samosa', 'snack', 30, false, ['maida', 'potato', 'peas', 'oil', 'spices'], 260, 5, 'veg', { mainIngredient: 'potato', carbHeavy: true, courseType: 'Snack', region: 'North Indian' }),
  D('Kachori', 'snack', 30, false, ['maida', 'moong dal', 'oil', 'spices'], 240, 6, 'veg', { mainIngredient: 'wheat', carbHeavy: true, courseType: 'Snack', region: 'North Indian' }),
  D('Aloo Tikki', 'snack', 25, false, ['potato', 'green peas', 'green chilli', 'coriander'], 220, 4, 'veg', { mainIngredient: 'potato', courseType: 'Snack', region: 'North Indian' }),
  D('Pakora', 'snack', 20, false, ['besan', 'onion', 'potato', 'spinach', 'oil'], 240, 7, 'veg', { mainIngredient: 'besan', courseType: 'Snack', region: 'North Indian' }),
  D('Onion Bhaji', 'snack', 15, false, ['besan', 'onion', 'green chilli', 'oil'], 220, 6, 'veg', { mainIngredient: 'besan', courseType: 'Snack', region: 'North Indian' }),
  D('Veg Cutlet', 'snack', 25, false, ['mixed vegetables', 'potato', 'breadcrumbs', 'oil'], 230, 6, 'veg', { mainIngredient: 'mixed', courseType: 'Snack', region: 'Bengali' }),
  D('Spring Roll', 'snack', 25, false, ['cabbage', 'carrot', 'noodles', 'maida', 'oil'], 250, 5, 'veg', { mainIngredient: 'wheat', carbHeavy: true, courseType: 'Snack', region: 'North Indian' }),
  D('Pani Puri', 'snack', 20, false, ['puri', 'potato', 'chickpeas', 'tamarind', 'mint'], 180, 5, 'veg', { mainIngredient: 'wheat', courseType: 'Snack', region: 'Maharashtrian' }),
  D('Bhel Puri', 'snack', 15, false, ['puffed rice', 'sev', 'onion', 'tomato', 'tamarind chutney'], 200, 5, 'veg', { mainIngredient: 'rice', courseType: 'Snack', region: 'Maharashtrian' }),
  D('Sev Puri', 'snack', 15, false, ['puri', 'potato', 'sev', 'onion', 'chutney'], 220, 5, 'veg', { mainIngredient: 'wheat', courseType: 'Snack', region: 'Maharashtrian' }),
  D('Dahi Puri', 'snack', 15, false, ['puri', 'curd', 'potato', 'sev', 'chutney'], 230, 7, 'veg', { mainIngredient: 'wheat', courseType: 'Snack', region: 'Maharashtrian' }),
  D('Dabeli', 'snack', 25, false, ['pav', 'potato', 'peanuts', 'masala', 'pomegranate'], 280, 7, 'veg', { mainIngredient: 'potato', carbHeavy: true, courseType: 'Snack', region: 'Gujarati' }),
  D('Kathi Roll', 'snack', 25, false, ['paratha', 'paneer', 'onion', 'capsicum', 'sauces'], 340, 12, 'veg', { mainIngredient: 'paneer', proteinHeavy: true, carbHeavy: true, courseType: 'Snack', region: 'Bengali' }),
  D('Bhutta', 'snack', 15, false, ['corn', 'lemon', 'salt', 'red chilli'], 150, 4, 'veg', { mainIngredient: 'corn', courseType: 'Snack', region: 'North Indian' }),
  D('Roasted Chana', 'snack', 5, false, ['roasted chickpeas', 'salt'], 140, 9, 'veg', { mainIngredient: 'chickpeas', proteinHeavy: true, courseType: 'Snack', region: 'North Indian' }),
  D('Roasted Peanuts', 'snack', 5, false, ['peanuts', 'salt'], 200, 8, 'veg', { mainIngredient: 'peanuts', courseType: 'Snack', region: 'North Indian' }),
  D('Makhana', 'snack', 10, false, ['fox nuts', 'ghee', 'rock salt'], 130, 4, 'veg', { mainIngredient: 'makhana', courseType: 'Snack', region: 'North Indian' }),
  D('Murukku', 'snack', 30, false, ['rice flour', 'urad flour', 'sesame', 'oil'], 220, 4, 'veg', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Snack', region: 'South Indian' }),
  D('Mathri', 'snack', 25, false, ['maida', 'ajwain', 'oil'], 200, 4, 'veg', { mainIngredient: 'wheat', carbHeavy: true, courseType: 'Snack', region: 'North Indian' }),
  D('Khakhra', 'snack', 15, false, ['wheat flour', 'methi', 'jeera'], 120, 4, 'veg', { mainIngredient: 'wheat', courseType: 'Snack', region: 'Gujarati' }),
  D('Banana Chips', 'snack', 5, false, ['banana', 'oil', 'salt'], 220, 2, 'veg', { mainIngredient: 'banana', courseType: 'Snack', region: 'South Indian' }),
  D('Fruit Chaat', 'snack', 10, false, ['mixed fruit', 'lemon', 'chaat masala'], 140, 2, 'veg', { mainIngredient: 'fruit', courseType: 'Snack', region: 'North Indian' }),
  D('Sprouts Chaat', 'snack', 15, false, ['mixed sprouts', 'onion', 'tomato', 'lemon'], 180, 11, 'veg', { mainIngredient: 'sprouts', proteinHeavy: true, courseType: 'Snack', region: 'Maharashtrian' }),
  D('Masala Papad', 'snack', 5, false, ['papad', 'onion', 'tomato', 'coriander'], 120, 5, 'veg', { mainIngredient: 'papad', courseType: 'Snack', region: 'North Indian' }),
  D('Lassi', 'snack', 5, false, ['curd', 'sugar', 'cardamom'], 220, 8, 'veg', { mainIngredient: 'curd', courseType: 'Drink', region: 'Punjabi' }),
  D('Buttermilk', 'snack', 5, false, ['curd', 'rock salt', 'jeera', 'curry leaves'], 80, 4, 'veg', { mainIngredient: 'curd', courseType: 'Drink', region: 'North Indian' }),
  D('Nimbu Pani', 'snack', 5, false, ['lemon', 'sugar', 'salt'], 80, 0, 'veg', { mainIngredient: 'lemon', courseType: 'Drink', region: 'North Indian' }),
  D('Aam Panna', 'snack', 10, false, ['raw mango', 'mint', 'sugar', 'rock salt'], 90, 1, 'veg', { mainIngredient: 'mango', courseType: 'Drink', region: 'North Indian' }),
  D('Coconut Water', 'snack', 2, false, ['coconut water'], 60, 1, 'veg', { mainIngredient: 'coconut', courseType: 'Drink', region: 'South Indian' }),
  D('Filter Coffee', 'snack', 8, false, ['coffee powder', 'milk', 'sugar'], 110, 4, 'veg', { mainIngredient: 'coffee', courseType: 'Drink', region: 'South Indian' }),
  D('Chai & Biscuits', 'snack', 8, false, ['tea', 'milk', 'sugar', 'biscuits'], 180, 4, 'veg', { mainIngredient: 'tea', courseType: 'Drink', region: 'North Indian' }),

  // ================= WESTERN / NRI-REALISTIC =================
  // ---------- BREAKFAST ----------
  W('Avocado Toast', 'breakfast', 10, ['bread', 'avocado', 'lemon', 'chilli flakes'], 300, 8, 'veg', 'easy-breakfast', { mainIngredient: 'bread', carbHeavy: true, courseType: 'Sandwich' }),
  W('Scrambled Eggs + Toast', 'breakfast', 10, ['eggs', 'bread', 'butter', 'milk'], 340, 18, 'egg', 'easy-breakfast', { mainIngredient: 'eggs', proteinHeavy: true, courseType: 'Sandwich' }),
  W('Oatmeal with Berries', 'breakfast', 8, ['oats', 'milk', 'berries', 'honey'], 280, 9, 'veg', 'easy-breakfast', { mainIngredient: 'oats', courseType: 'Bowl' }),
  W('Greek Yogurt Bowl', 'breakfast', 5, ['greek yogurt', 'berries', 'granola', 'honey'], 290, 18, 'veg', 'health', { mainIngredient: 'yogurt', proteinHeavy: true, courseType: 'Bowl' }),
  W('Overnight Oats', 'breakfast', 5, ['oats', 'milk', 'chia seeds', 'banana', 'peanut butter'], 330, 12, 'veg', 'easy-breakfast', { mainIngredient: 'oats', courseType: 'Bowl', prepDayOffset: -1 }),
  W('Breakfast Burrito', 'breakfast', 15, ['tortilla', 'eggs', 'black beans', 'cheese', 'salsa'], 450, 22, 'egg', 'easy-breakfast', { mainIngredient: 'eggs', proteinHeavy: true, carbHeavy: true, courseType: 'Sandwich' }),
  W('Protein Pancakes', 'breakfast', 15, ['oats', 'eggs', 'banana', 'protein powder', 'maple syrup'], 380, 25, 'egg', 'health', { mainIngredient: 'oats', proteinHeavy: true, courseType: 'Bread' }),
  W('Omelette + Toast', 'breakfast', 10, ['eggs', 'bread', 'onion', 'bell pepper', 'cheese'], 360, 20, 'egg', 'easy-breakfast', { mainIngredient: 'eggs', proteinHeavy: true, courseType: 'Sandwich' }),
  W('Bagel with Cream Cheese', 'breakfast', 5, ['bagel', 'cream cheese', 'cucumber'], 340, 11, 'veg', 'easy-breakfast', { mainIngredient: 'bread', carbHeavy: true, courseType: 'Sandwich' }),
  W('Smoothie Bowl', 'breakfast', 8, ['frozen berries', 'banana', 'greek yogurt', 'granola', 'chia seeds'], 310, 12, 'veg', 'health', { mainIngredient: 'fruit', courseType: 'Bowl' }),
  W('Green Smoothie', 'breakfast', 5, ['spinach', 'banana', 'almond milk', 'peanut butter'], 260, 10, 'veg', 'health', { mainIngredient: 'spinach', courseType: 'Drink' }),
  W('Buttermilk Pancakes', 'breakfast', 20, ['flour', 'buttermilk', 'eggs', 'butter', 'maple syrup'], 420, 11, 'egg', 'weekend', { mainIngredient: 'flour', carbHeavy: true, courseType: 'Bread' }),
  W('Waffles', 'breakfast', 20, ['flour', 'milk', 'eggs', 'butter', 'berries'], 430, 10, 'egg', 'weekend', { mainIngredient: 'flour', carbHeavy: true, courseType: 'Bread' }),
  W('French Toast', 'breakfast', 15, ['bread', 'eggs', 'milk', 'cinnamon', 'maple syrup'], 390, 14, 'egg', 'weekend', { mainIngredient: 'bread', carbHeavy: true, courseType: 'Bread' }),

  // ---------- LUNCH ----------
  W('Chicken Caesar Salad', 'lunch', 20, ['chicken breast', 'romaine lettuce', 'parmesan', 'croutons', 'caesar dressing'], 450, 35, 'nonveg', 'light-lunch', { mainIngredient: 'chicken', proteinHeavy: true, courseType: 'Salad' }),
  W('Turkey Sandwich', 'lunch', 10, ['bread', 'sliced turkey', 'lettuce', 'tomato', 'mustard'], 400, 26, 'nonveg', 'light-lunch', { mainIngredient: 'turkey', proteinHeavy: true, courseType: 'Sandwich' }),
  W('Grilled Cheese + Tomato Soup', 'lunch', 20, ['bread', 'cheddar cheese', 'butter', 'canned tomatoes', 'basil'], 520, 18, 'veg', 'light-lunch', { mainIngredient: 'cheese', carbHeavy: true, courseType: 'Sandwich' }),
  W('Veggie Wrap', 'lunch', 15, ['tortilla', 'hummus', 'bell pepper', 'lettuce', 'cucumber'], 380, 12, 'veg', 'light-lunch', { mainIngredient: 'bread', courseType: 'Sandwich' }),
  W('Chicken Quinoa Bowl', 'lunch', 25, ['chicken breast', 'quinoa', 'avocado', 'cherry tomatoes', 'lemon'], 520, 38, 'nonveg', 'health', { mainIngredient: 'chicken', proteinHeavy: true, courseType: 'Bowl' }),
  W('Tuna Salad', 'lunch', 10, ['canned tuna', 'mayo', 'celery', 'lettuce', 'lemon'], 380, 30, 'nonveg', 'light-lunch', { mainIngredient: 'tuna', proteinHeavy: true, courseType: 'Salad' }),
  W('Hummus Platter', 'lunch', 10, ['hummus', 'pita', 'cucumber', 'carrot', 'olives'], 420, 14, 'veg', 'light-lunch', { mainIngredient: 'chickpeas', courseType: 'Salad' }),
  W('Pasta Salad', 'lunch', 20, ['pasta', 'cherry tomatoes', 'olives', 'feta', 'italian dressing'], 450, 13, 'veg', 'light-lunch', { mainIngredient: 'pasta', carbHeavy: true, courseType: 'Salad' }),
  W('BLT', 'lunch', 15, ['bread', 'bacon', 'lettuce', 'tomato', 'mayo'], 480, 20, 'nonveg', 'light-lunch', { mainIngredient: 'bacon', courseType: 'Sandwich' }),
  W('Grain Bowl', 'lunch', 25, ['brown rice', 'chickpeas', 'roasted vegetables', 'tahini', 'spinach'], 480, 16, 'veg', 'health', { mainIngredient: 'rice', courseType: 'Bowl' }),
  W('Buddha Bowl', 'lunch', 25, ['quinoa', 'sweet potato', 'chickpeas', 'avocado', 'tahini'], 510, 17, 'veg', 'health', { mainIngredient: 'quinoa', proteinHeavy: true, courseType: 'Bowl' }),
  W('Cheese Quesadilla', 'lunch', 15, ['tortilla', 'cheddar cheese', 'black beans', 'salsa', 'sour cream'], 520, 20, 'veg', 'comfort', { mainIngredient: 'cheese', carbHeavy: true, courseType: 'Sandwich' }),

  // ---------- DINNER ----------
  W('Pasta Primavera', 'dinner', 25, ['pasta', 'zucchini', 'bell pepper', 'parmesan', 'olive oil'], 520, 16, 'veg', 'western-dinner', { mainIngredient: 'pasta', carbHeavy: true, courseType: 'Pasta' }),
  W('Baked Salmon + Veggies', 'dinner', 30, ['salmon', 'broccoli', 'lemon', 'garlic', 'olive oil'], 480, 36, 'nonveg', 'western-dinner', { mainIngredient: 'salmon', proteinHeavy: true, courseType: 'Grill' }),
  W('BBQ Chicken + Rice', 'dinner', 35, ['chicken thighs', 'bbq sauce', 'rice', 'corn'], 620, 38, 'nonveg', 'western-dinner', { mainIngredient: 'chicken', proteinHeavy: true, courseType: 'Grill' }),
  W('Taco Bowl', 'dinner', 25, ['rice', 'black beans', 'corn', 'salsa', 'cheddar cheese', 'lettuce'], 560, 20, 'veg', 'comfort', { mainIngredient: 'beans', proteinHeavy: true, courseType: 'Bowl' }),
  W('Pizza Night', 'dinner', 30, ['pizza dough', 'pizza sauce', 'mozzarella', 'bell pepper', 'mushroom'], 650, 24, 'veg', 'comfort', { mainIngredient: 'cheese', carbHeavy: true, courseType: 'Bread' }),
  W('Burger + Fries', 'dinner', 30, ['burger buns', 'ground beef', 'cheddar cheese', 'lettuce', 'frozen fries'], 780, 34, 'nonveg', 'comfort', { mainIngredient: 'beef', proteinHeavy: true, carbHeavy: true, courseType: 'Sandwich' }),
  W('Stir-fried Noodles', 'dinner', 20, ['noodles', 'cabbage', 'carrot', 'soy sauce', 'tofu'], 500, 16, 'veg', 'western-dinner', { mainIngredient: 'noodles', carbHeavy: true, courseType: 'Pasta' }),
  W('Butter Chicken Pasta', 'dinner', 35, ['pasta', 'chicken', 'butter chicken sauce', 'cream'], 690, 36, 'nonveg', 'western-dinner', { mainIngredient: 'chicken', proteinHeavy: true, carbHeavy: true, courseType: 'Pasta', cuisine: 'fusion' }),
  W('Roast Chicken + Potatoes', 'dinner', 60, ['whole chicken', 'baby potatoes', 'rosemary', 'garlic', 'olive oil'], 640, 42, 'nonveg', 'western-dinner', { mainIngredient: 'chicken', proteinHeavy: true, courseType: 'Grill' }),
  W('Vegetable Curry + Rice', 'dinner', 30, ['mixed vegetables', 'coconut milk', 'curry paste', 'rice'], 520, 12, 'veg', 'western-dinner', { mainIngredient: 'mixed', courseType: 'Curry', cuisine: 'fusion' }),
  W('Pesto Pasta', 'dinner', 20, ['pasta', 'basil pesto', 'cherry tomatoes', 'parmesan'], 560, 17, 'veg', 'western-dinner', { mainIngredient: 'pasta', carbHeavy: true, courseType: 'Pasta' }),
  W('Mushroom Risotto', 'dinner', 40, ['arborio rice', 'mushroom', 'parmesan', 'vegetable stock', 'butter'], 540, 14, 'veg', 'western-dinner', { mainIngredient: 'rice', carbHeavy: true, courseType: 'Rice' }),
  W('Chicken Tacos', 'dinner', 25, ['tortilla', 'chicken', 'salsa', 'lettuce', 'sour cream'], 560, 32, 'nonveg', 'comfort', { mainIngredient: 'chicken', proteinHeavy: true, courseType: 'Sandwich' }),
  W('Mac & Cheese', 'dinner', 25, ['macaroni', 'cheddar cheese', 'milk', 'butter'], 620, 22, 'veg', 'comfort', { mainIngredient: 'pasta', carbHeavy: true, courseType: 'Pasta' }),
  W('Protein Power Bowl', 'dinner', 30, ['chicken breast', 'brown rice', 'broccoli', 'edamame', 'sesame'], 560, 44, 'nonveg', 'health', { mainIngredient: 'chicken', proteinHeavy: true, courseType: 'Bowl' }),
  W('Tofu Veggie Bowl', 'dinner', 25, ['tofu', 'brown rice', 'broccoli', 'bell pepper', 'soy sauce'], 480, 24, 'veg', 'health', { mainIngredient: 'tofu', proteinHeavy: true, courseType: 'Bowl' }),

  // ---------- SNACK ----------
  W('Fruit + Nuts', 'snack', 3, ['apple', 'almonds', 'walnuts'], 220, 6, 'veg', 'health', { mainIngredient: 'fruit', courseType: 'Snack' }),
  W('Peanut Butter Toast', 'snack', 5, ['bread', 'peanut butter', 'banana'], 290, 10, 'veg', 'easy-breakfast', { mainIngredient: 'bread', carbHeavy: true, courseType: 'Snack' }),
  W('Greek Yogurt + Granola', 'snack', 3, ['greek yogurt', 'granola', 'honey'], 240, 15, 'veg', 'health', { mainIngredient: 'yogurt', proteinHeavy: true, courseType: 'Snack' }),
  W('Hummus + Pita', 'snack', 5, ['hummus', 'pita'], 250, 8, 'veg', 'light-lunch', { mainIngredient: 'chickpeas', courseType: 'Snack' }),
];

const dishes = raw.map((d) => ({ ...d, eatingStyle: styleFor(d) }));

export default dishes;
