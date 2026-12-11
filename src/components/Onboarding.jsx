import React, { useState, useMemo } from 'react';
import {
  defaultProfile,
  DIET_OPTIONS,
  HEALTH_OPTIONS,
  FASTING_TYPES,
  GENDER_OPTIONS,
  blankFamilyMember,
  allDishes,
} from '../utils/profile';
import { DAYS } from '../utils/planner';
import { LOCATIONS, appsForLocation } from '../data/groceryApps';
import { visibleStyles, defaultStylesFor } from '../data/eatingStyles';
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
import { ProgressBar, PastelCard, Pill, StickyCTA, Wordmark } from './ui';
import VoiceDishStep from './VoiceDishStep';
import { monthlyLabel } from '../utils/currency';
import { TRIAL_DAYS } from '../utils/trial';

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

const showsFasting = (data) =>
  data.location === 'india' || (data.eatingStyles || []).includes('traditional-indian');

// Build the dynamic step list from current onboarding data.
const buildSteps = (data) => {
  const steps = ['name', 'location', 'eatingStyles', 'diet'];
  if (data.diet !== 'veg') steps.push('restrictDays');
  steps.push('familySize');
  for (let i = 0; i < (data.familySize || 1); i++) steps.push(`member-${i}`);
  if (showsFasting(data)) {
    steps.push('fastingPrompt');
    if (data.observesFasting) steps.push('fastingDays', 'fastingType');
  }
  steps.push('eatOut', 'health', 'voice', 'groceryApp', 'done');
  return steps;
};

export default function Onboarding({ initial, onComplete, onSkipSetup }) {
  const [data, setData] = useState(() => ({ ...defaultProfile(), ...(initial || {}) }));
  const [stepId, setStepId] = useState(initial?.userName ? 'location' : 'name');
  const [stylesTouched, setStylesTouched] = useState(false);

  // dish-pool step local state
  const [search, setSearch] = useState('');
  const [poolMealType, setPoolMealType] = useState('all');
  const [poolFilters, setPoolFilters] = useState(blankFilterState);
  const [poolDrawerOpen, setPoolDrawerOpen] = useState(false);
  const [customSheet, setCustomSheet] = useState(false);
  const [customForm, setCustomForm] = useState(blankCustom);
  const [voiceDone, setVoiceDone] = useState(false);
  const [matchedNames, setMatchedNames] = useState([]);

  const steps = useMemo(() => buildSteps(data), [data]);
  const stepIdx = Math.max(0, steps.indexOf(stepId));
  const totalSteps = steps.length;

  const update = (patch) => setData((d) => {
    const next = { ...d, ...patch };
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
    setStepId(nextSteps[Math.min(i + 1, nextSteps.length - 1)]);
  };

  const back = () => {
    const i = steps.indexOf(stepId);
    setStepId(steps[Math.max(i - 1, 0)]);
  };

  const stepValid = () => {
    switch (stepId) {
      case 'name':
        return !!(data.userName && data.userName.trim());
      case 'location':
        return !!data.location;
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

  const finish = () => {
    const nights = Object.values(data.eatOutNights || {}).filter(Boolean).length;
    // Fasting can only be on if its step was shown.
    const fastingOk = showsFasting(data);
    onComplete({
      ...data,
      eatOutPerWeek: nights,
      observesFasting: fastingOk ? data.observesFasting : false,
      fastingDays: fastingOk ? data.fastingDays : {},
      eatingStyles: (data.eatingStyles || []).filter((id) => id !== 'fasting' || fastingOk),
    });
  };

  const chooseLocation = (loc) => {
    const apps = appsForLocation(loc);
    update({
      location: loc,
      groceryApp: apps.some((a) => a.id === data.groceryApp) ? data.groceryApp : apps[0].id,
      ...(stylesTouched ? {} : { eatingStyles: defaultStylesFor(loc) }),
    });
  };

  const toggleStyle = (id) => {
    setStylesTouched(true);
    const cur = data.eatingStyles || [];
    update({ eatingStyles: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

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

  const toggleEatOutNight = (day) => {
    update({ eatOutNights: { ...data.eatOutNights, [day]: !data.eatOutNights?.[day] } });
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
      cuisine: 'indian',
      eatingStyle: null,
    };
    setData((d) => ({
      ...d,
      customDishes: [dish, ...(d.customDishes || [])],
      enabledDishIds: [...d.enabledDishIds, dish.id],
    }));
    setCustomForm(blankCustom);
    setCustomSheet(false);
  };

  // Voice result: keep matched dishes + everything in the chosen eating styles on; mark matches as favourites.
  const applyVoice = ({ transcript, matchedNames: names, dayPreferences, eatOutDays }) => {
    const all = allDishes(data);
    const styles = new Set(data.eatingStyles || []);
    const nameSet = new Set(names);
    const enabled = all
      .filter((d) => nameSet.has(d.name) || !d.eatingStyle || styles.size === 0 || styles.has(d.eatingStyle))
      .map((d) => d.id);
    const nights = { ...(data.eatOutNights || {}) };
    eatOutDays.forEach((d) => { nights[d] = true; });
    update({
      eatingPatterns: transcript,
      favoriteDishes: names,
      dayPreferences,
      eatOutNights: nights,
      enabledDishIds: enabled,
    });
    setMatchedNames(names);
    setVoiceDone(true);
  };

  const skipSetup = () => onSkipSetup && onSkipSetup({
    ...data,
    userName: data.userName.trim(),
    eatingStyles: defaultStylesFor(data.location),
  });

  const isFirst = stepId === 'name';
  const isLast = stepId === 'done';
  const isSkippable = !isFirst && !isLast && !['diet', 'groceryApp', 'location', 'voice'].includes(stepId) && !stepId.startsWith('member-');

  const memberIdx = stepId.startsWith('member-') ? Number(stepId.split('-')[1]) : -1;
  const member = memberIdx >= 0 ? (data.familyMembers?.[memberIdx] || blankFamilyMember()) : null;
  const styles = visibleStyles(data.location, data.eatingStyles);
  const groceryApps = appsForLocation(data.location);

  return (
    <div className="onb">
      <ProgressBar value={(stepIdx + 1) / totalSteps} />

      <div className="onb-topbar">
        {!isFirst && !isLast ? (
          <button className="onb-back" onClick={back} aria-label="Back">←</button>
        ) : <span />}
        <Wordmark size={22} />
        {isSkippable ? (
          <button className="onb-skip-link" onClick={next}>Skip</button>
        ) : <span />}
      </div>

      <div className="onb-body" key={stepId}>
        {stepId === 'name' && (
          <>
            <h1 className="display">Plan your week.<br />Eat well.</h1>
            <p className="subtitle">First, what should we call you?</p>
            <div className="onb-content">
              <input
                className="input input-lg"
                value={data.userName}
                onChange={(e) => update({ userName: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter' && stepValid()) next(); }}
                placeholder="Your name"
                autoFocus
              />
            </div>
          </>
        )}

        {stepId === 'location' && (
          <>
            <h1 className="display">Welcome, {data.userName.trim()}. Where do you cook?</h1>
            <p className="subtitle">We'll match grocery apps, prices and dishes to where you are.</p>
            <div className="onb-content pill-wrap">
              {LOCATIONS.map((l) => (
                <Pill key={l.id} active={data.location === l.id} onClick={() => chooseLocation(l.id)}>
                  <span aria-hidden>{l.flag}</span> {l.label}
                </Pill>
              ))}
            </div>
          </>
        )}

        {stepId === 'eatingStyles' && (
          <>
            <h1 className="display">How does your household eat?</h1>
            <p className="subtitle">Pick a mix. You can tweak this anytime.</p>
            <div className="onb-content pastel-grid">
              {styles.map((st, i) => (
                <PastelCard
                  key={st.id}
                  index={i}
                  icon={st.emoji}
                  label={st.label}
                  sub={st.desc}
                  active={(data.eatingStyles || []).includes(st.id)}
                  onClick={() => toggleStyle(st.id)}
                />
              ))}
            </div>
          </>
        )}

        {stepId === 'diet' && (
          <>
            <h1 className="display">What's your diet?</h1>
            <p className="subtitle">We'll only suggest dishes that fit.</p>
            <div className="onb-content pastel-grid pastel-grid-3">
              {DIET_OPTIONS.map((d, i) => (
                <PastelCard
                  key={d.id}
                  index={i + 2}
                  icon={d.emoji}
                  label={d.label}
                  active={data.diet === d.id}
                  onClick={() => update({ diet: d.id })}
                />
              ))}
            </div>
          </>
        )}

        {stepId === 'restrictDays' && (
          <>
            <h1 className="display">
              Any days without {data.diet === 'egg' ? 'eggs' : 'meat or eggs'}?
            </h1>
            <p className="subtitle">Those days get veg dishes only.</p>
            <div className="onb-content pill-wrap">
              {DAYS.map((d) => (
                <Pill key={d} active={!!data.nonVegRestrictedDays?.[d]} onClick={() => toggleRestrictDay(d)}>{d}</Pill>
              ))}
            </div>
          </>
        )}

        {stepId === 'familySize' && (
          <>
            <h1 className="display">How many people are you cooking for?</h1>
            <p className="subtitle">We'll scale portions and groceries.</p>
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
            <h1 className="display">Person {memberIdx + 1} of {data.familySize}</h1>
            <p className="subtitle">Used for portion sizes.</p>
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
              <div className="pill-wrap">
                {GENDER_OPTIONS.map((g) => (
                  <Pill key={g.id} active={member.gender === g.id} onClick={() => updateMember(memberIdx, { gender: g.id })}>{g.label}</Pill>
                ))}
              </div>
            </div>
          </>
        )}

        {stepId === 'fastingPrompt' && (
          <>
            <h1 className="display">Do you observe fasting?</h1>
            <p className="subtitle">We'll swap in vrat-friendly dishes on those days.</p>
            <div className="onb-content pill-wrap">
              <Pill active={data.observesFasting === true} onClick={() => update({ observesFasting: true })}>Yes</Pill>
              <Pill active={data.observesFasting === false} onClick={() => update({ observesFasting: false, fastingDays: {} })}>No</Pill>
            </div>
          </>
        )}

        {stepId === 'fastingDays' && (
          <>
            <h1 className="display">Which days do you fast?</h1>
            <p className="subtitle">Pick all that apply.</p>
            <div className="onb-content pill-wrap">
              {DAYS.map((d) => (
                <Pill key={d} active={!!data.fastingDays[d]} onClick={() => toggleFastingDay(d)}>{d}</Pill>
              ))}
            </div>
          </>
        )}

        {stepId === 'fastingType' && (
          <>
            <h1 className="display">What type of fast?</h1>
            <p className="subtitle">You can change this later.</p>
            <div className="onb-content pill-wrap">
              {FASTING_TYPES.map((f) => (
                <Pill key={f.id} active={data.fastingType === f.id} onClick={() => update({ fastingType: f.id })}>{f.label}</Pill>
              ))}
            </div>
          </>
        )}

        {stepId === 'eatOut' && (
          <>
            <h1 className="display">Which nights do you eat out?</h1>
            <p className="subtitle">We'll leave those dinners free.</p>
            <div className="onb-content pill-wrap">
              {DAYS.map((d) => (
                <Pill key={d} active={!!data.eatOutNights?.[d]} onClick={() => toggleEatOutNight(d)}>{d}</Pill>
              ))}
            </div>
          </>
        )}

        {stepId === 'health' && (
          <>
            <h1 className="display">Any health needs?</h1>
            <p className="subtitle">Select all that apply.</p>
            <div className="onb-content pill-wrap">
              {HEALTH_OPTIONS.map((h) => (
                <Pill key={h.id} active={data.health.includes(h.id)} onClick={() => toggleHealth(h.id)}>{h.label}</Pill>
              ))}
            </div>
          </>
        )}

        {stepId === 'voice' && (
          <>
            <h1 className="display">Tell us what your family eats.</h1>
            <p className="subtitle">Tap the mic and talk for 30 seconds.</p>
            {!voiceDone && (
              <VoiceDishStep
                dishNames={allDishes(data).map((d) => d.name)}
                langHint={data.location === 'india' ? 'en-IN' : 'en-US'}
                matchedCount={matchedNames.length}
                onResult={applyVoice}
                onSkip={() => setVoiceDone(true)}
              />
            )}
            {voiceDone && (
            <div className="onb-content">
              {matchedNames.length > 0 ? (
                <div className="match-result">
                  <div className="match-count">We matched {matchedNames.length} dish{matchedNames.length === 1 ? '' : 'es'} from what you said</div>
                  <div className="pill-wrap pill-wrap-tight" style={{ marginTop: 8 }}>
                    {matchedNames.slice(0, 12).map((n) => <span key={n} className="chip chip-style">★ {n}</span>)}
                  </div>
                  <button className="link-btn" onClick={() => { setVoiceDone(false); setMatchedNames([]); }} style={{ marginTop: 8 }}>Record again</button>
                </div>
              ) : (
                <p className="fineprint" style={{ marginBottom: 10 }}>
                  Refine below — everything is on by default.{' '}
                  <button className="link-btn" onClick={() => setVoiceDone(false)}>Use voice instead</button>
                </p>
              )}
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

            )}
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
            <h1 className="display">Where do you buy groceries?</h1>
            <p className="subtitle">Your list will open there, pre-searched.</p>
            <div className="onb-content pill-wrap">
              {groceryApps.map((g) => (
                <Pill key={g.id} active={data.groceryApp === g.id} onClick={() => update({ groceryApp: g.id })}>{g.label}</Pill>
              ))}
            </div>
          </>
        )}

        {stepId === 'done' && (
          <div className="onb-done">
            <div className="onb-done-mark" aria-hidden>🥣</div>
            <h1 className="display">All set, {data.userName.trim()}.</h1>
            <p className="subtitle">Your first week is one tap away.</p>
            <div className="trial-note">
              {TRIAL_DAYS}-day free trial · no card needed<br />
              Then Sopa Plus, {monthlyLabel(data.location)}
            </div>
          </div>
        )}
      </div>

      <StickyCTA>
        {!isLast ? (
          <>
            <button className="btn-cta" onClick={next} disabled={!stepValid()}>
              Continue
            </button>
            {stepId === 'location' && onSkipSetup && (
              <button className="skip-setup" onClick={skipSetup}>Skip setup, show me a week →</button>
            )}
          </>
        ) : (
          <button className="btn-cta" onClick={finish}>
            Start planning
          </button>
        )}
      </StickyCTA>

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
