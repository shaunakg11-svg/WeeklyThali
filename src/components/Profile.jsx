import React, { useState, useMemo } from 'react';
import {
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
  requestNotificationPermission,
  notificationsSupported,
  notificationPermission,
  installedAsApp,
} from '../utils/notifications';
import {
  dateKey,
  getLeftoverHistory,
  upsertLeftoverEntry,
  getPlan,
} from '../utils/storage';

const CATEGORIES = ['breakfast', 'lunch', 'dinner', 'snack'];

const blankDish = {
  name: '',
  category: 'lunch',
  prep: 25,
  fasting: false,
  groceries: '',
  kcal: 300,
  protein: 8,
  diet: 'veg',
};

const dayIdxForDate = (dateStr) => {
  const d = new Date(dateStr);
  const map = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return DAYS.indexOf(map[d.getDay()]);
};

const last7DateKeys = () => {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(Date.now() - i * 86400000);
    out.push(dateKey(d));
  }
  return out;
};

const dateLabel = (dk) => {
  const d = new Date(dk);
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};

const SECTION_IDS = [
  'account',
  'diet',
  'family',
  'fasting',
  'health',
  'eatOut',
  'dishPool',
  'grocery',
  'calendar',
  'prep',
  'leftovers',
  'settings',
];

const allCollapsed = () =>
  SECTION_IDS.reduce((acc, id) => { acc[id] = false; return acc; }, {});

const AccordionSection = ({ id, title, isOpen, onToggle, children }) => (
  <div className={`accordion-card ${isOpen ? 'open' : ''}`}>
    <button
      type="button"
      className="accordion-header"
      onClick={() => onToggle(id)}
      aria-expanded={isOpen}
      aria-controls={`acc-content-${id}`}
    >
      <span className="accordion-title">{title}</span>
      <span className="accordion-chevron" aria-hidden>▾</span>
    </button>
    <div
      id={`acc-content-${id}`}
      className={`accordion-content ${isOpen ? 'open' : ''}`}
      aria-hidden={!isOpen}
    >
      <div className="accordion-inner">{children}</div>
    </div>
  </div>
);

export default function Profile({ profile, onChange, onResetOnboarding }) {
  const [open, setOpen] = useState(allCollapsed);

  // Dish-pool local state
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [sheet, setSheet] = useState(false);
  const [form, setForm] = useState(blankDish);

  // Leftover history + notifications local state
  const [history, setHistory] = useState(() => getLeftoverHistory());
  const [permState, setPermState] = useState(notificationPermission());
  const [notifMessage, setNotifMessage] = useState('');

  const update = (patch) => onChange({ ...profile, ...patch });

  const toggleOpen = (id) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  // ---- handlers ----
  const togglePrepNotifications = async () => {
    if (profile.prepNotifications) {
      update({ prepNotifications: false });
      setNotifMessage('');
      return;
    }
    if (!notificationsSupported()) {
      setNotifMessage('This browser doesn\'t support notifications.');
      return;
    }
    const perm = await requestNotificationPermission();
    setPermState(perm);
    if (perm !== 'granted') {
      setNotifMessage('Permission denied. Enable notifications in your browser settings to use this.');
      return;
    }
    update({ prepNotifications: true });
    setNotifMessage('');
  };

  const refreshHistory = () => setHistory(getLeftoverHistory());

  const setHistoryStatus = (date, slot, dishName, status) => {
    upsertLeftoverEntry({ date, slot, dishName, status });
    refreshHistory();
  };

  const last7 = useMemo(() => {
    const plan = getPlan();
    const datesArr = last7DateKeys();
    return datesArr.map((dk) => {
      const dayIdx = dayIdxForDate(dk);
      const planDay = plan && dayIdx >= 0 ? plan[dayIdx] : null;
      const planned = planDay?.dinner?.name || planDay?.lunch?.name || planDay?.breakfast?.name || '';
      const entry = history.find((h) => h.date === dk);
      return {
        date: dk,
        label: dateLabel(dk),
        dishName: entry?.dishName || planned,
        slot: entry?.slot || 'dinner',
        status: entry?.status || 'pending',
      };
    });
  }, [history]);

  const toggleHealth = (id) => {
    let next;
    if (id === 'none') {
      next = ['none'];
    } else {
      const has = profile.health.includes(id);
      next = has
        ? profile.health.filter((h) => h !== id)
        : profile.health.filter((h) => h !== 'none').concat(id);
      if (!next.length) next = ['none'];
    }
    update({ health: next });
  };

  const toggleFastingDay = (day) => {
    update({ fastingDays: { ...profile.fastingDays, [day]: !profile.fastingDays[day] } });
  };

  const toggleRestrictDay = (day) => {
    update({
      nonVegRestrictedDays: {
        ...profile.nonVegRestrictedDays,
        [day]: !profile.nonVegRestrictedDays?.[day],
      },
    });
  };

  const toggleDish = (dishId) => {
    const set = new Set(profile.enabledDishIds);
    if (set.has(dishId)) set.delete(dishId);
    else set.add(dishId);
    update({ enabledDishIds: Array.from(set) });
  };

  const setFamilySize = (size) => {
    const next = Math.max(1, Math.min(10, size));
    const current = profile.familyMembers || [];
    let members;
    if (current.length < next) {
      members = [
        ...current,
        ...Array.from({ length: next - current.length }, () => blankFamilyMember()),
      ];
    } else {
      members = current.slice(0, next);
    }
    update({ familySize: next, familyMembers: members });
  };

  const updateMember = (idx, patch) => {
    const members = [...(profile.familyMembers || [])];
    members[idx] = { ...members[idx], ...patch };
    update({ familyMembers: members });
  };

  const dishes = useMemo(() => {
    let list = allDishes(profile);
    if (catFilter !== 'all') list = list.filter((d) => d.category === catFilter);
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((d) => d.name.toLowerCase().includes(q));
    return list;
  }, [profile, catFilter, search]);

  const enabledSet = useMemo(() => new Set(profile.enabledDishIds), [profile.enabledDishIds]);

  const submitDish = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const groceries = form.groceries
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const dish = {
      id: `u-${Date.now()}`,
      name: form.name.trim(),
      category: form.category,
      prep: Number(form.prep) || 20,
      fasting: !!form.fasting,
      groceries,
      kcal: Number(form.kcal) || 300,
      protein: Number(form.protein) || 8,
      diet: form.diet,
    };
    onChange({
      ...profile,
      customDishes: [dish, ...(profile.customDishes || [])],
      enabledDishIds: [...profile.enabledDishIds, dish.id],
    });
    setForm(blankDish);
    setSheet(false);
  };

  const familyMembers = profile.familyMembers || [];

  return (
    <div className="screen">
      <h1 className="screen-title">Profile</h1>
      <p className="screen-sub">Set your preferences once. We'll plan around them.</p>

      <div className="accordion-stack">
        {/* 1. Account */}
        <AccordionSection id="account" title="Account" isOpen={open.account} onToggle={toggleOpen}>
          <label className="label">Name</label>
          <input
            className="input"
            value={profile.userName || ''}
            onChange={(e) => update({ userName: e.target.value })}
            placeholder="Your name"
          />
          <label className="label">Age</label>
          <input
            className="input"
            type="number"
            min={1}
            max={120}
            value={profile.age}
            onChange={(e) => update({ age: Number(e.target.value) || 0 })}
          />
          <label className="label">Gender</label>
          <div className="option-grid">
            {GENDER_OPTIONS.map((g) => (
              <div
                key={g.id}
                className={`option-pill ${profile.gender === g.id ? 'selected' : ''}`}
                onClick={() => update({ gender: g.id })}
              >
                {g.label}
              </div>
            ))}
          </div>
        </AccordionSection>

        {/* 2. Diet preferences */}
        <AccordionSection id="diet" title="Diet preferences" isOpen={open.diet} onToggle={toggleOpen}>
          <label className="label">Diet</label>
          <div className="option-grid">
            {DIET_OPTIONS.map((d) => (
              <div
                key={d.id}
                className={`option-pill ${profile.diet === d.id ? 'selected' : ''}`}
                onClick={() => update({ diet: d.id })}
              >
                {d.label}
              </div>
            ))}
          </div>

          {profile.diet !== 'veg' && (
            <>
              <label className="label">
                Days you skip {profile.diet === 'egg' ? 'eggs' : 'non-veg/eggs'}
              </label>
              <div className="option-grid">
                {DAYS.map((d) => (
                  <div
                    key={d}
                    className={`option-pill ${profile.nonVegRestrictedDays?.[d] ? 'selected' : ''}`}
                    onClick={() => toggleRestrictDay(d)}
                  >
                    {d}
                  </div>
                ))}
              </div>
            </>
          )}

          <label className="label">Eating patterns</label>
          <textarea
            className="textarea"
            rows={4}
            value={profile.eatingPatterns || ''}
            onChange={(e) => update({ eatingPatterns: e.target.value })}
            placeholder="e.g. We eat eggs and bread on weekdays, poha/upma/misal on weekends, dal-chawal usually for dinner..."
          />
        </AccordionSection>

        {/* 3. Family members */}
        <AccordionSection id="family" title="Family members" isOpen={open.family} onToggle={toggleOpen}>
          <label className="label">Family size</label>
          <div className="stepper">
            <button
              type="button"
              className="stepper-btn"
              onClick={() => setFamilySize(profile.familySize - 1)}
              disabled={profile.familySize <= 1}
            >−</button>
            <div className="stepper-value">{profile.familySize}</div>
            <button
              type="button"
              className="stepper-btn"
              onClick={() => setFamilySize(profile.familySize + 1)}
              disabled={profile.familySize >= 10}
            >+</button>
          </div>

          {familyMembers.map((m, idx) => (
            <div key={idx} className="family-member-card">
              <div className="family-member-title">Member {idx + 1}</div>
              <label className="label">Name (optional)</label>
              <input
                className="input"
                value={m.name || ''}
                onChange={(e) => updateMember(idx, { name: e.target.value })}
                placeholder="e.g. Aarav"
              />
              <div className="row">
                <div>
                  <label className="label">Age</label>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    max={120}
                    value={m.age || 0}
                    onChange={(e) => updateMember(idx, { age: Number(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <label className="label">Gender</label>
              <div className="option-grid">
                {GENDER_OPTIONS.map((g) => (
                  <div
                    key={g.id}
                    className={`option-pill ${m.gender === g.id ? 'selected' : ''}`}
                    onClick={() => updateMember(idx, { gender: g.id })}
                  >
                    {g.label}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </AccordionSection>

        {/* 4. Fasting */}
        <AccordionSection id="fasting" title="Fasting" isOpen={open.fasting} onToggle={toggleOpen}>
          <div className="toggle-row">
            <div>
              <div className="toggle-row-label">Observe fasting</div>
              <div className="toggle-row-sub">Swap in vrat-friendly dishes on fasting days.</div>
            </div>
            <div
              className={`toggle ${profile.observesFasting ? 'on' : ''}`}
              onClick={() => update({
                observesFasting: !profile.observesFasting,
                fastingDays: profile.observesFasting ? {} : profile.fastingDays,
              })}
            />
          </div>

          <label className="label">Fasting days</label>
          <div className="option-grid">
            {DAYS.map((d) => (
              <div
                key={d}
                className={`option-pill ${profile.fastingDays[d] ? 'selected' : ''}`}
                onClick={() => toggleFastingDay(d)}
              >
                {d}
              </div>
            ))}
          </div>

          <label className="label">Fasting type</label>
          <div className="option-grid">
            {FASTING_TYPES.map((f) => (
              <div
                key={f.id}
                className={`option-pill ${profile.fastingType === f.id ? 'selected' : ''}`}
                onClick={() => update({ fastingType: f.id })}
              >
                {f.label}
              </div>
            ))}
          </div>
        </AccordionSection>

        {/* 5. Health conditions */}
        <AccordionSection id="health" title="Health conditions" isOpen={open.health} onToggle={toggleOpen}>
          <div className="option-grid">
            {HEALTH_OPTIONS.map((h) => (
              <div
                key={h.id}
                className={`option-pill ${profile.health.includes(h.id) ? 'selected' : ''}`}
                onClick={() => toggleHealth(h.id)}
              >
                {h.label}
              </div>
            ))}
          </div>
        </AccordionSection>

        {/* 6. Eat-out frequency */}
        <AccordionSection id="eatOut" title="Eat-out frequency" isOpen={open.eatOut} onToggle={toggleOpen}>
          <div className="slider-readout">
            {profile.eatOutPerWeek} {profile.eatOutPerWeek === 1 ? 'time' : 'times'} / week
          </div>
          <input
            className="slider"
            type="range"
            min={0}
            max={7}
            value={profile.eatOutPerWeek}
            onChange={(e) => update({ eatOutPerWeek: Number(e.target.value) })}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)', marginTop: 8 }}>
            <span>0</span><span>7</span>
          </div>
        </AccordionSection>

        {/* 7. My Dish Pool */}
        <AccordionSection id="dishPool" title="My Dish Pool" isOpen={open.dishPool} onToggle={toggleOpen}>
          <input
            className="search-input"
            placeholder="Search dishes…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 12, paddingBottom: 4 }}>
            {['all', ...CATEGORIES].map((c) => (
              <span
                key={c}
                className={`chip ${catFilter === c ? 'chip-active' : ''}`}
                onClick={() => setCatFilter(c)}
                style={{ cursor: 'pointer', flexShrink: 0, textTransform: 'capitalize' }}
              >
                {c}
              </span>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => setSheet(true)}
            style={{ marginBottom: 10 }}
          >
            + Add custom dish
          </button>

          <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
            {enabledSet.size} of {allDishes(profile).length} dishes included
          </div>

          {dishes.map((d) => {
            const on = enabledSet.has(d.id);
            return (
              <div key={d.id} className="dish-pool-row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, color: 'var(--ink)', fontWeight: 500 }}>{d.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                    {d.category} · {d.kcal} kcal · {d.protein}g protein
                    {d.fasting ? ' · vrat' : ''}
                  </div>
                </div>
                <div className={`toggle ${on ? 'on' : ''}`} onClick={() => toggleDish(d.id)} />
              </div>
            );
          })}
        </AccordionSection>

        {/* 8. Grocery app */}
        <AccordionSection id="grocery" title="Grocery app" isOpen={open.grocery} onToggle={toggleOpen}>
          <div className="option-grid">
            {GROCERY_APPS.map((g) => (
              <div
                key={g.id}
                className={`option-pill ${profile.groceryApp === g.id ? 'selected' : ''}`}
                onClick={() => update({ groceryApp: g.id })}
              >
                {g.label}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 10 }}>
            The grocery tab will use this app for one-tap ordering.
          </div>
        </AccordionSection>

        {/* 9. Calendar */}
        <AccordionSection id="calendar" title="Calendar" isOpen={open.calendar} onToggle={toggleOpen}>
          <div className="toggle-row">
            <div>
              <div className="toggle-row-label">Google Calendar</div>
              <div className="toggle-row-sub">Sync planned meals (coming soon)</div>
            </div>
            <div
              className={`toggle ${profile.googleCalendar ? 'on' : ''}`}
              onClick={() => update({ googleCalendar: !profile.googleCalendar })}
            />
          </div>
        </AccordionSection>

        {/* 10. Prep Reminders */}
        <AccordionSection id="prep" title="Prep Reminders" isOpen={open.prep} onToggle={toggleOpen}>
          <div className="toggle-row">
            <div>
              <div className="toggle-row-label">Enable daily prep notifications</div>
              <div className="toggle-row-sub">
                Overnight prep nudge at 8 PM, same-day cook nudge at 8 AM.
              </div>
            </div>
            <div
              className={`toggle ${profile.prepNotifications ? 'on' : ''}`}
              onClick={togglePrepNotifications}
            />
          </div>
          <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 12, lineHeight: 1.5 }}>
            Notifications work when WeeklyThali is added to your home screen as an app and given
            notification permission. They won't work in normal browser tabs.
          </div>
          {!installedAsApp() && profile.prepNotifications && (
            <div style={{ fontSize: 11, color: '#a13a2b', marginTop: 8 }}>
              Tip: install WeeklyThali via the Home banner so notifications can fire when the tab is closed.
            </div>
          )}
          {notifMessage && (
            <div style={{ fontSize: 12, color: '#a13a2b', marginTop: 10 }}>{notifMessage}</div>
          )}
          {permState && (
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>
              Permission: {permState}
            </div>
          )}
        </AccordionSection>

        {/* 11. Leftover history */}
        <AccordionSection id="leftovers" title="Leftover history" isOpen={open.leftovers} onToggle={toggleOpen}>
          <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 10px', lineHeight: 1.5 }}>
            Last 7 days. Mark each as finished or leftover so we can suggest better next time.
          </p>
          {last7.map((row) => (
            <div key={row.date} className="dish-pool-row">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)' }}>{row.label}</div>
                <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                  {row.dishName || 'No dish recorded'}
                  {row.status !== 'pending' && (
                    <span style={{ marginLeft: 6, color: 'var(--forest)', fontWeight: 500 }}>
                      · {row.status}
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${row.status === 'finished' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setHistoryStatus(row.date, row.slot, row.dishName, 'finished')}
                  disabled={!row.dishName}
                >
                  Finished
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${row.status === 'leftover' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setHistoryStatus(row.date, row.slot, row.dishName, 'leftover')}
                  disabled={!row.dishName}
                >
                  Leftover
                </button>
              </div>
            </div>
          ))}
        </AccordionSection>

        {/* 12. Settings */}
        <AccordionSection id="settings" title="Settings" isOpen={open.settings} onToggle={toggleOpen}>
          <button
            type="button"
            className="danger-btn"
            onClick={() => {
              if (window.confirm('Reset onboarding? You\'ll go through the setup questions again. Your dishes and plan stay.')) {
                onResetOnboarding && onResetOnboarding();
              }
            }}
          >
            Reset onboarding
          </button>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 10, textAlign: 'center' }}>
            Walk through the welcome questions again.
          </div>
        </AccordionSection>
      </div>

      {sheet && (
        <div className="sheet-backdrop" onClick={() => setSheet(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>New dish</h2>
            <form onSubmit={submitDish}>
              <label className="label">Name</label>
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Paneer Tikka Masala"
                autoFocus
              />

              <div className="row">
                <div>
                  <label className="label">Category</label>
                  <select
                    className="input"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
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
                    value={form.prep}
                    onChange={(e) => setForm({ ...form, prep: e.target.value })}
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
                    value={form.kcal}
                    onChange={(e) => setForm({ ...form, kcal: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Protein (g)</label>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={80}
                    value={form.protein}
                    onChange={(e) => setForm({ ...form, protein: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Diet</label>
                  <select
                    className="input"
                    value={form.diet}
                    onChange={(e) => setForm({ ...form, diet: e.target.value })}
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
                value={form.groceries}
                onChange={(e) => setForm({ ...form, groceries: e.target.value })}
                placeholder="paneer, tomato, butter, cream, garam masala"
              />

              <label
                style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16 }}
                onClick={() => setForm({ ...form, fasting: !form.fasting })}
              >
                <div className={`toggle ${form.fasting ? 'on' : ''}`} />
                <span style={{ fontWeight: 400, color: 'var(--ink)', fontSize: 14 }}>
                  Vrat / fasting friendly
                </span>
              </label>

              <div className="row" style={{ marginTop: 22 }}>
                <button type="button" className="btn btn-ghost btn-block" onClick={() => setSheet(false)}>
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
