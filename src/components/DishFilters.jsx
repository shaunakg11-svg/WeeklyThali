import React from 'react';
import { EATING_STYLES } from '../data/eatingStyles';

export const COURSE_FILTERS = [
  'Rice', 'Sabji', 'Curry', 'Dal', 'Bread', 'Bowl', 'Salad', 'Sandwich', 'Pasta', 'Grill', 'Snack', 'Drink', 'Sweet', 'Chutney', 'Raita',
].map((c) => ({ id: c, label: c, match: (d) => d.courseType === c }));

export const TIME_FILTERS = [
  { id: 'lt15', label: 'Under 15 min', match: (d) => d.prep < 15 },
  { id: '15-30', label: '15–30 min', match: (d) => d.prep >= 15 && d.prep <= 30 },
  { id: '30-60', label: '30–60 min', match: (d) => d.prep > 30 && d.prep <= 60 },
  { id: 'gt60', label: 'Over 60 min', match: (d) => d.prep > 60 },
];

export const NUTRITION_FILTERS = [
  { id: 'highProtein', label: 'High protein (>15g)', match: (d) => d.protein > 15 },
  { id: 'lowCarb', label: 'Low carb', match: (d) => !d.carbHeavy },
  { id: 'balanced', label: 'Balanced', match: (d) => d.kcal >= 250 && d.kcal <= 500 && d.protein >= 8 },
  { id: 'light', label: 'Light (<300 kcal)', match: (d) => d.kcal < 300 },
];

export const DIET_FILTERS = [
  { id: 'veg', label: 'Veg', match: (d) => d.diet === 'veg' },
  { id: 'egg', label: 'Eggetarian', match: (d) => d.diet === 'egg' },
  { id: 'nonveg', label: 'Non-veg', match: (d) => d.diet === 'nonveg' },
];

export const FASTING_FILTERS = [
  { id: 'yes', label: 'Yes', match: (d) => d.fasting === true },
  { id: 'no', label: 'No', match: (d) => d.fasting === false },
];

export const REGION_FILTERS = [
  'North Indian', 'South Indian', 'Gujarati', 'Maharashtrian', 'Bengali', 'Punjabi', 'Western', 'Fusion',
].map((r) => ({ id: r, label: r, match: (d) => d.region === r }));

const GROUPS = [
  { key: 'courses',   label: 'Course type',     options: COURSE_FILTERS },
  { key: 'times',     label: 'Cooking time',    options: TIME_FILTERS },
  { key: 'nutrition', label: 'Nutrition',       options: NUTRITION_FILTERS },
  { key: 'diets',     label: 'Diet',            options: DIET_FILTERS },
  { key: 'fastings',  label: 'Fasting friendly', options: FASTING_FILTERS },
  { key: 'regions',   label: 'Region',          options: REGION_FILTERS },
];

export const blankFilterState = () => ({
  courses: [], times: [], nutrition: [], diets: [], fastings: [], regions: [],
});

const matchesGroup = (dish, ids, options) => {
  if (!ids.length) return true;
  // OR within a group: any selected option matches.
  return options.some((o) => ids.includes(o.id) && o.match(dish));
};

// AND across groups, OR within.
export const applyDishFilters = (dishes, state) => {
  if (!state) return dishes;
  return dishes.filter((d) =>
    GROUPS.every((g) => matchesGroup(d, state[g.key] || [], g.options))
  );
};

export const filtersActiveCount = (state) => {
  if (!state) return 0;
  return GROUPS.reduce((sum, g) => sum + (state[g.key]?.length || 0), 0);
};

export const blankFilters = blankFilterState;

const FilterGroupRow = ({ group, state, setState }) => {
  const selected = state[group.key] || [];
  const toggle = (id) => {
    const next = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id];
    setState({ ...state, [group.key]: next });
  };

  return (
    <div className="filter-group">
      <div className="filter-group-label">{group.label}</div>
      <div className="filter-chips">
        {group.options.map((o) => {
          const on = selected.includes(o.id);
          return (
            <span
              key={o.id}
              className={`chip ${on ? 'chip-active' : ''}`}
              onClick={() => toggle(o.id)}
              style={{ cursor: 'pointer' }}
            >
              {o.label}
            </span>
          );
        })}
      </div>
    </div>
  );
};

// The actual filter content. Can be embedded inside a drawer, sidebar, or sheet.
export const DishFiltersPanel = ({ state, setState, matchedCount, onClearAll, onClose, title = 'Filters' }) => {
  const active = filtersActiveCount(state);
  return (
    <div className="dish-filters-panel">
      <div className="dish-filters-header">
        <h3 className="dish-filters-title">{title}</h3>
        {onClose && (
          <button className="dish-filters-close" onClick={onClose} aria-label="Close filters">×</button>
        )}
      </div>

      <div className="dish-filters-meta">
        <span>{matchedCount} dishes match</span>
        {active > 0 && (
          <span className="filter-clear" onClick={onClearAll}>Clear all</span>
        )}
      </div>

      {GROUPS.map((g) => (
        <FilterGroupRow key={g.key} group={g} state={state} setState={setState} />
      ))}
    </div>
  );
};

// Mobile drawer. Slides up on small screens. On desktop, can be used too — same shape.
export const DishFiltersDrawer = ({ open, ...rest }) => {
  if (!open) return null;
  return (
    <div className="filters-drawer-backdrop" onClick={rest.onClose}>
      <div className="filters-drawer" onClick={(e) => e.stopPropagation()}>
        <DishFiltersPanel {...rest} />
        <div className="filters-drawer-actions">
          <button className="btn btn-primary btn-block" onClick={rest.onClose}>
            Show {rest.matchedCount} dishes
          </button>
        </div>
      </div>
    </div>
  );
};

// "Filters" button with active count badge.
export const DishFiltersButton = ({ activeCount, onClick }) => (
  <button className="filters-trigger" onClick={onClick} type="button">
    <span>Filters</span>
    {activeCount > 0 && <span className="filters-trigger-badge">{activeCount}</span>}
  </button>
);

// Single-select meal-type pills shown at the very top of both screens.
export const MEAL_TYPES = [
  { id: 'all', label: 'All' },
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack', label: 'Snack' },
];

export const MealTypePills = ({ value, onChange }) => (
  <div className="meal-type-pills" role="tablist" aria-label="Meal type">
    {MEAL_TYPES.map((m) => {
      const active = value === m.id;
      return (
        <button
          key={m.id}
          type="button"
          role="tab"
          aria-selected={active}
          className={`meal-type-pill ${active ? 'active' : ''}`}
          onClick={() => onChange(m.id)}
        >
          {m.label}
        </button>
      );
    })}
  </div>
);

export const filterByMealType = (dishes, mealType) => {
  if (!mealType || mealType === 'all') return dishes;
  return dishes.filter((d) => d.category === mealType);
};

// Multi-select eating-style pills, shown as a row at the top of the Dish Library.
export const EatingStylePills = ({ value = [], onChange }) => {
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="style-pills" role="group" aria-label="Eating style">
      {EATING_STYLES.map((st) => (
        <button
          key={st.id}
          type="button"
          className={`pill pill-sm ${value.includes(st.id) ? 'active' : ''}`}
          aria-pressed={value.includes(st.id)}
          onClick={() => toggle(st.id)}
        >
          <span aria-hidden>{st.emoji}</span> {st.label}
        </button>
      ))}
    </div>
  );
};

export const filterByStyles = (dishes, styles) =>
  !styles || !styles.length ? dishes : dishes.filter((d) => styles.includes(d.eatingStyle));
