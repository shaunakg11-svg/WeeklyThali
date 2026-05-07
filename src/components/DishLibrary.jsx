import React, { useState, useMemo } from 'react';
import { allDishes } from '../utils/profile';
import {
  applyDishFilters,
  blankFilterState,
  filtersActiveCount,
  DishFiltersPanel,
  DishFiltersDrawer,
  DishFiltersButton,
  MealTypePills,
  filterByMealType,
} from './DishFilters';

export default function DishLibrary({ profile, onChange }) {
  const [search, setSearch] = useState('');
  const [mealType, setMealType] = useState('all');
  const [filters, setFilters] = useState(blankFilterState);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const enabledSet = useMemo(() => new Set(profile.enabledDishIds), [profile.enabledDishIds]);

  const list = useMemo(() => {
    let arr = allDishes(profile);
    arr = filterByMealType(arr, mealType);
    const q = search.trim().toLowerCase();
    if (q) arr = arr.filter((d) => d.name.toLowerCase().includes(q));
    arr = applyDishFilters(arr, filters);
    return arr;
  }, [profile, mealType, search, filters]);

  const clearAll = () => setFilters(blankFilterState());
  const activeCount = filtersActiveCount(filters);

  const toggleDish = (id) => {
    const set = new Set(profile.enabledDishIds);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    onChange({ ...profile, enabledDishIds: Array.from(set) });
  };

  return (
    <div className="screen dish-library-screen">
      <h1 className="screen-title">Dishes</h1>
      <p className="screen-sub">Browse the full library. Toggle dishes in or out of recommendations.</p>

      <MealTypePills value={mealType} onChange={setMealType} />

      <input
        className="search-input"
        placeholder="Search dishes…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="dish-library-layout">
        {/* Sidebar (desktop) — same content as drawer, just always visible. */}
        <aside className="dish-filters-sidebar">
          <DishFiltersPanel
            state={filters}
            setState={setFilters}
            matchedCount={list.length}
            onClearAll={clearAll}
            title="Filters"
          />
        </aside>

        <div className="dish-library-main">
          <div className="filters-bar-mobile">
            <DishFiltersButton activeCount={activeCount} onClick={() => setDrawerOpen(true)} />
            <span className="filters-match-count">{list.length} dishes match</span>
            {activeCount > 0 && (
              <span className="filter-clear" onClick={clearAll}>Clear all</span>
            )}
          </div>

          {list.length === 0 ? (
            <div className="empty">
              <div className="empty-emoji">◇</div>
              <div>No dishes match.</div>
            </div>
          ) : (
            list.map((d) => {
              const on = enabledSet.has(d.id);
              return (
                <div key={d.id} className="dish-row">
                  <div className="dish-info">
                    <div className="dish-name">
                      {d.name} {d.fasting && <span className="tag-fasting">Vrat</span>}
                    </div>
                    <div className="dish-meta">
                      <span className="chip chip-muted">{d.category}</span>
                      <span className="chip chip-muted">{d.courseType}</span>
                      <span className="chip chip-muted">{d.region}</span>
                      <span className="chip chip-muted">{d.prep} min</span>
                      <span className="chip chip-muted">{d.kcal} kcal</span>
                      <span className="chip chip-muted">{d.protein}g protein</span>
                    </div>
                  </div>
                  <div className={`toggle ${on ? 'on' : ''}`} onClick={() => toggleDish(d.id)} />
                </div>
              );
            })
          )}

          <p style={{ textAlign: 'center', color: 'var(--muted)', marginTop: 16, fontSize: 12 }}>
            Add custom dishes from Profile → My Dish Pool.
          </p>
        </div>
      </div>

      <DishFiltersDrawer
        open={drawerOpen}
        state={filters}
        setState={setFilters}
        matchedCount={list.length}
        onClearAll={clearAll}
        onClose={() => setDrawerOpen(false)}
        title="Filter dishes"
      />
    </div>
  );
}
