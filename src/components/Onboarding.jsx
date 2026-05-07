import React, { useState, useMemo } from 'react';
import {
  defaultProfile,
  DIET_OPTIONS,
  HEALTH_OPTIONS,
  FASTING_TYPES,
  GROCERY_APPS,
  GENDER_OPTIONS,
  blankFamilyMember,
  allDishes,
} from '../utils/profile';
import { DAYS } from '../utils/planner';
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

const CATEGORIES = ['breakfast', 'lunch', 'dinner', 'snack'];

const blankCustom = {
  name: '',
  category: 'lunch',
  prep: 25,
  fasting: false,
  groceries: '',
  kcal: 300,
  protein: 8,
  diet: 'veg',
};

// Build the dynamic step list from current onboarding data.
const buildSteps = (data) => {
  const steps = ['name', 'welcome', 'diet'];
  if (data.diet !== 'veg') steps.push('restrictDays');
  steps.push('familySize');
  for (let i = 0; i < (data.familySize || 1); i++) steps.push(`member-${i}`);
  steps.push('fastingPrompt');
  if (data.observesFasting) steps.push('fastingDays', 'fastingType');
  steps.push('eatOut', 'health', 'patterns', 'dishPool', 'groceryApp', 'done');
  return steps;
};

export default function Onboarding({ onComplete }) {
  const [data, setData] = useState(defaultProfile());
  const [stepId, setStepId] = useState('name');

  // dish-pool step local state
  const [search, setSearch] = useState('');
  const [poolMealType, setPoolMealType] = useState('all');
  const [poolFilters, setPoolFilters] = useState(blankFilterState);
  const [poolDrawerOpen, setPoolDrawerOpen] = useState(false);
  const [customSheet, setCustomSheet] = useState(false);
  const [customForm, setCustomForm] = useState(blankCustom);

  const steps = useMemo(() => buildSteps(data), [data]);
  const stepIdx = Math.max(0, steps.indexOf(stepId));
  const totalSteps = steps.length;

  const update = (patch) => setData((d) => {
    const next = { ...d, ...patch };
    // Keep familyMembers array length aligned with familySize.
    if (patch.familySize !== undefined) {
      const size = Math.max(1, Math.min(10, patch.familySize));
      const current = next.familyMembers || [];
      if (current.length < size) {
        next.familyMembers = [
          ...current,
          ...Array.from({ length: size - current.length }, () => blankFamilyMember()),
        ];
      } else if (current.length > size) {
        next.familyMembers = current.slice(0, size);
      }
      next.familySize = size;
    }
    return next;
  });

  const updateMember = (idx, patch) => {
    setData((d) => {
      const members = [...(d.familyMembers || [])];
      members[idx] = { ...members[idx], ...patch };
      return { ...d, familyMembers: members };
    });
  };

  const next = () => {
    const nextSteps = buildSteps(data);
    const i = nextSteps.indexOf(stepId);
    const target = nextSteps[Math.min(i + 1, nextSteps.length - 1)];
    setStepId(target);
  };

  const back = () => {
    const i = steps.indexOf(stepId);
    const target = steps[Math.max(i - 1, 0)];
    setStepId(target);
  };

  const stepValid = () => {
    switch (stepId) {
      case 'name':
        return !!(data.userName && data.userName.trim());
      case 'diet':
        return !!data.diet;
      case 'groceryApp':
        return !!data.groceryApp;
      default:
        if (stepId.startsWith('member-')) {
          const idx = Number(stepId.split('-')[1]);
          const m = data.familyMembers?.[idx];
          return !!(m && m.age && m.gender);
        }
        return true;
    }
  };

  const finish = () => onComplete(data);

  const toggleHealth = (id) => {
    let nextH;
    if (id === 'none') {
      nextH = ['none'];
    } else {
      const has = data.health.includes(id);
      nextH = has
        ? data.health.filter((h) => h !== id)
        : data.health.filter((h) => h !== 'none').concat(id);
      if (!nextH.length) nextH = ['none'];
    }
    update({ health: nextH });
  };

  const toggleFastingDay = (day) => {
    update({ fastingDays: { ...data.fastingDays, [day]: !data.fastingDays[day] } });
  };

  const toggleRestrictDay = (day) => {
    update({
      nonVegRestrictedDays: {
        ...data.nonVegRestrictedDays,
        [day]: !data.nonVegRestrictedDays?.[day],
      },
    });
  };

  const toggleDish = (id) => {
    const set = new Set(data.enabledDishIds);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    update({ enabledDishIds: Array.from(set) });
  };

  const dishesForPool = useMemo(() => {
    let list = allDishes(data);
    list = filterByMealType(list, poolMealType);
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((d) => d.name.toLowerCase().includes(q));
    list = applyDishFilters(list, poolFilters);
    return list;
  }, [data, poolMealType, poolFilters, search]);

  const poolActiveCount = filtersActiveCount(poolFilters);
  const clearPoolFilters = () => setPoolFilters(blankFilterState());

  const enabledSet = useMemo(() => new Set(data.enabledDishIds), [data.enabledDishIds]);

  const submitCustomDish = (e) => {
    e.preventDefault();
    if (!customForm.name.trim()) return;
    const groceries = customForm.groceries
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const dish = {
      id: `u-${Date.now()}`,
      name: customForm.name.trim(),
      category: customForm.category,
      prep: Number(customForm.prep) || 20,
      fasting: !!customForm.fasting,
      groceries,
      kcal: Number(customForm.kcal) || 300,
      protein: Number(customForm.protein) || 8,
      diet: customForm.diet,
      mainIngredient: 'mixed',
      proteinHeavy: false,
      carbHeavy: false,
    };
    setData((d) => ({
      ...d,
      customDishes: [dish, ...(d.customDishes || [])],
      enabledDishIds: [...d.enabledDishIds, dish.id],
    }));
    setCustomForm(blankCustom);
    setCustomSheet(false);
  };

  const nameCaptured = !!(data.userName && data.userName.trim());
  const isFirst = stepId === 'name';
  const isLast = stepId === 'done';
  const isSkippable = !isFirst && !isLast && stepId !== 'diet' && stepId !== 'groceryApp' && !stepId.startsWith('member-');

  const memberIdx = stepId.startsWith('member-') ? Number(stepId.split('-')[1]) : -1;
  const member = memberIdx >= 0 ? (data.familyMembers?.[memberIdx] || blankFamilyMember()) : null;

  return (
    <div className="onb">
      {nameCaptured && stepId !== 'name' && (
        <div className="onb-greeting">Welcome {data.userName.trim()}</div>
      )}

      <div className="onb-progress">
        <div className="onb-progress-meta">
          <span>Step {stepIdx + 1} of {totalSteps}</span>
          {isSkippable && (
            <span style={{ cursor: 'pointer' }} onClick={next}>Skip</span>
          )}
        </div>
        <div className="onb-progress-bar">
          <div className="onb-progress-fill" style={{ width: `${((stepIdx + 1) / totalSteps) * 100}%` }} />
        </div>
      </div>

      <div className="onb-body">
        {stepId === 'name' && (
          <>
            <div className="onb-welcome-mark">◯</div>
            <h1 className="onb-question">What's your name?</h1>
            <p className="onb-help">We'll personalize your weekly plan.</p>
            <div className="onb-content">
              <input
                className="input"
                value={data.userName}
                onChange={(e) => update({ userName: e.target.value })}
                placeholder="Your name"
                autoFocus
              />
            </div>
          </>
        )}

        {stepId === 'welcome' && (
          <>
            <div className="onb-welcome-mark">◯</div>
            <h1 className="onb-question">Welcome {data.userName.trim()}!</h1>
            <p className="onb-help">Let's set up your weekly meal plan.</p>
          </>
        )}

        {stepId === 'diet' && (
          <>
            <h1 className="onb-question">What's your diet?</h1>
            <p className="onb-help">We'll use this to filter the dishes we suggest.</p>
            <div className="onb-content">
              <div className="option-grid">
                {DIET_OPTIONS.map((d) => (
                  <div
                    key={d.id}
                    className={`option-pill ${data.diet === d.id ? 'selected' : ''}`}
                    onClick={() => update({ diet: d.id })}
                  >
                    {d.label}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {stepId === 'restrictDays' && (
          <>
            <h1 className="onb-question">
              Which days do you NOT eat {data.diet === 'egg' ? 'eggs' : 'non-veg/eggs'}?
            </h1>
            <p className="onb-help">Those days will get veg dishes only — regardless of your dish pool.</p>
            <div className="onb-content">
              <div className="option-grid">
                {DAYS.map((d) => (
                  <div
                    key={d}
                    className={`option-pill ${data.nonVegRestrictedDays?.[d] ? 'selected' : ''}`}
                    onClick={() => toggleRestrictDay(d)}
                  >
                    {d}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {stepId === 'familySize' && (
          <>
            <h1 className="onb-question">How many people in your family?</h1>
            <p className="onb-help">We'll scale grocery quantities later.</p>
            <div className="onb-content">
              <div className="stepper">
                <button
                  className="stepper-btn"
                  onClick={() => update({ familySize: Math.max(1, data.familySize - 1) })}
                  disabled={data.familySize <= 1}
                >−</button>
                <div className="stepper-value">{data.familySize}</div>
                <button
                  className="stepper-btn"
                  onClick={() => update({ familySize: Math.min(10, data.familySize + 1) })}
                  disabled={data.familySize >= 10}
                >+</button>
              </div>
            </div>
          </>
        )}

        {stepId.startsWith('member-') && member && (
          <>
            <h1 className="onb-question">Family member {memberIdx + 1} of {data.familySize}</h1>
            <p className="onb-help">Used for portion size calculation.</p>
            <div className="onb-content">
              <label className="label">Name (optional)</label>
              <input
                className="input"
                value={member.name}
                onChange={(e) => updateMember(memberIdx, { name: e.target.value })}
                placeholder="e.g. Aarav"
              />

              <label className="label">Age</label>
              <input
                className="input"
                type="number"
                min={1}
                max={120}
                value={member.age}
                onChange={(e) => updateMember(memberIdx, { age: Number(e.target.value) || 0 })}
              />

              <label className="label">Gender</label>
              <div className="option-grid">
                {GENDER_OPTIONS.map((g) => (
                  <div
                    key={g.id}
                    className={`option-pill ${member.gender === g.id ? 'selected' : ''}`}
                    onClick={() => updateMember(memberIdx, { gender: g.id })}
                  >
                    {g.label}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {stepId === 'fastingPrompt' && (
          <>
            <h1 className="onb-question">Do you observe fasting?</h1>
            <p className="onb-help">We'll swap in vrat-friendly dishes on fasting days.</p>
            <div className="onb-content">
              <div className="option-grid">
                <div
                  className={`option-pill ${data.observesFasting === true ? 'selected' : ''}`}
                  onClick={() => update({ observesFasting: true })}
                >Yes</div>
                <div
                  className={`option-pill ${data.observesFasting === false ? 'selected' : ''}`}
                  onClick={() => update({ observesFasting: false, fastingDays: {} })}
                >No</div>
              </div>
            </div>
          </>
        )}

        {stepId === 'fastingDays' && (
          <>
            <h1 className="onb-question">Which days do you fast?</h1>
            <p className="onb-help">Pick all that apply.</p>
            <div className="onb-content">
              <div className="option-grid">
                {DAYS.map((d) => (
                  <div
                    key={d}
                    className={`option-pill ${data.fastingDays[d] ? 'selected' : ''}`}
                    onClick={() => toggleFastingDay(d)}
                  >
                    {d}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {stepId === 'fastingType' && (
          <>
            <h1 className="onb-question">What type of fasting?</h1>
            <p className="onb-help">Pick one. You can always change it later.</p>
            <div className="onb-content">
              <div className="option-grid">
                {FASTING_TYPES.map((f) => (
                  <div
                    key={f.id}
                    className={`option-pill ${data.fastingType === f.id ? 'selected' : ''}`}
                    onClick={() => update({ fastingType: f.id })}
                  >
                    {f.label}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {stepId === 'eatOut' && (
          <>
            <h1 className="onb-question">How many times per week do you eat out?</h1>
            <p className="onb-help">We'll plan the rest at home.</p>
            <div className="onb-content">
              <div className="slider-readout">
                {data.eatOutPerWeek} {data.eatOutPerWeek === 1 ? 'time' : 'times'}
              </div>
              <input
                className="slider"
                type="range"
                min={0}
                max={7}
                value={data.eatOutPerWeek}
                onChange={(e) => update({ eatOutPerWeek: Number(e.target.value) })}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)', marginTop: 8 }}>
                <span>0</span><span>7</span>
              </div>
            </div>
          </>
        )}

        {stepId === 'health' && (
          <>
            <h1 className="onb-question">Any health conditions?</h1>
            <p className="onb-help">Select all that apply. We'll adjust suggestions over time.</p>
            <div className="onb-content">
              <div className="option-grid">
                {HEALTH_OPTIONS.map((h) => (
                  <div
                    key={h.id}
                    className={`option-pill ${data.health.includes(h.id) ? 'selected' : ''}`}
                    onClick={() => toggleHealth(h.id)}
                  >
                    {h.label}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {stepId === 'patterns' && (
          <>
            <h1 className="onb-question">Tell us your usual eating patterns.</h1>
            <p className="onb-help">We'll use this to suggest dishes.</p>
            <div className="onb-content">
              <textarea
                className="textarea"
                rows={6}
                value={data.eatingPatterns}
                onChange={(e) => update({ eatingPatterns: e.target.value })}
                placeholder="e.g. We eat eggs and bread on weekdays, poha/upma/misal on weekends, dal-chawal usually for dinner..."
              />
            </div>
          </>
        )}

        {stepId === 'dishPool' && (
          <>
            <h1 className="onb-question">Curate your dish pool</h1>
            <p className="onb-help">All dishes are on by default. Toggle off the ones you'd rather skip.</p>
            <div className="onb-content">
              <MealTypePills value={poolMealType} onChange={setPoolMealType} />

              <input
                className="search-input"
                placeholder="Search dishes…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <div className="dish-library-layout">
                <aside className="dish-filters-sidebar">
                  <DishFiltersPanel
                    state={poolFilters}
                    setState={setPoolFilters}
                    matchedCount={dishesForPool.length}
                    onClearAll={clearPoolFilters}
                    title="Filters"
                  />
                </aside>

                <div className="dish-library-main">
                  <div className="filters-bar-mobile">
                    <DishFiltersButton activeCount={poolActiveCount} onClick={() => setPoolDrawerOpen(true)} />
                    <span className="filters-match-count">{dishesForPool.length} dishes match</span>
                    {poolActiveCount > 0 && (
                      <span className="filter-clear" onClick={clearPoolFilters}>Clear all</span>
                    )}
                  </div>

                  <button
                    className="btn btn-secondary btn-block"
                    onClick={() => setCustomSheet(true)}
                    style={{ marginBottom: 10 }}
                  >
                    + Add custom dish
                  </button>

                  <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>
                    {enabledSet.size} of {allDishes(data).length} selected
                  </div>

                  <div style={{ maxHeight: 380, overflowY: 'auto' }}>
                    {dishesForPool.map((d) => {
                      const on = enabledSet.has(d.id);
                      return (
                        <div key={d.id} className="dish-pool-row">
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 14, color: 'var(--ink)', fontWeight: 500 }}>{d.name}</div>
                            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                              {d.category} · {d.courseType} · {d.region} · {d.kcal} kcal · {d.protein}g protein
                              {d.fasting ? ' · vrat' : ''}
                            </div>
                          </div>
                          <div className={`toggle ${on ? 'on' : ''}`} onClick={() => toggleDish(d.id)} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <DishFiltersDrawer
              open={poolDrawerOpen}
              state={poolFilters}
              setState={setPoolFilters}
              matchedCount={dishesForPool.length}
              onClearAll={clearPoolFilters}
              onClose={() => setPoolDrawerOpen(false)}
              title="Filter dishes"
            />
          </>
        )}

        {stepId === 'groceryApp' && (
          <>
            <h1 className="onb-question">Your preferred grocery app?</h1>
            <p className="onb-help">We'll send the whole grocery list there with one tap.</p>
            <div className="onb-content">
              <div className="option-grid">
                {GROCERY_APPS.map((g) => (
                  <div
                    key={g.id}
                    className={`option-pill ${data.groceryApp === g.id ? 'selected' : ''}`}
                    onClick={() => update({ groceryApp: g.id })}
                  >
                    {g.label}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {stepId === 'done' && (
          <>
            <div className="onb-welcome-mark">✓</div>
            <h1 className="onb-question">All set, {data.userName.trim()}!</h1>
            <p className="onb-help">Tap to start planning.</p>
          </>
        )}
      </div>

      <div className="onb-actions">
        {!isFirst && !isLast && (
          <button className="btn btn-ghost" onClick={back}>Back</button>
        )}
        {!isLast ? (
          <button
            className="btn btn-primary"
            onClick={next}
            disabled={!stepValid()}
          >
            {stepId === 'name' ? 'Continue' : 'Next'}
          </button>
        ) : (
          <button className="btn btn-primary" onClick={finish}>
            Start planning
          </button>
        )}
      </div>

      {customSheet && (
        <div className="sheet-backdrop" onClick={() => setCustomSheet(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>New dish</h2>
            <form onSubmit={submitCustomDish}>
              <label className="label">Name</label>
              <input
                className="input"
                value={customForm.name}
                onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })}
                placeholder="e.g. Grandma's khichdi"
                autoFocus
              />

              <div className="row">
                <div>
                  <label className="label">Category</label>
                  <select
                    className="input"
                    value={customForm.category}
                    onChange={(e) => setCustomForm({ ...customForm, category: e.target.value })}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Prep (min)</label>
                  <input
                    className="input"
                    type="number"
                    min={5}
                    max={180}
                    value={customForm.prep}
                    onChange={(e) => setCustomForm({ ...customForm, prep: e.target.value })}
                  />
                </div>
              </div>

              <div className="row">
                <div>
                  <label className="label">Kcal</label>
                  <input
                    className="input"
                    type="number"
                    min={50}
                    max={1500}
                    value={customForm.kcal}
                    onChange={(e) => setCustomForm({ ...customForm, kcal: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Protein (g)</label>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={80}
                    value={customForm.protein}
                    onChange={(e) => setCustomForm({ ...customForm, protein: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Diet</label>
                  <select
                    className="input"
                    value={customForm.diet}
                    onChange={(e) => setCustomForm({ ...customForm, diet: e.target.value })}
                  >
                    {DIET_OPTIONS.map((d) => (
                      <option key={d.id} value={d.id}>{d.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="label">Groceries (comma-separated)</label>
              <textarea
                className="textarea"
                value={customForm.groceries}
                onChange={(e) => setCustomForm({ ...customForm, groceries: e.target.value })}
                placeholder="rice, moong dal, ghee, jeera"
              />

              <label
                style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16 }}
                onClick={() => setCustomForm({ ...customForm, fasting: !customForm.fasting })}
              >
                <div className={`toggle ${customForm.fasting ? 'on' : ''}`} />
                <span style={{ fontWeight: 400, color: 'var(--ink)', fontSize: 14 }}>
                  Vrat / fasting friendly
                </span>
              </label>

              <div className="row" style={{ marginTop: 22 }}>
                <button type="button" className="btn btn-ghost btn-block" onClick={() => setCustomSheet(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-block">
                  Save dish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
