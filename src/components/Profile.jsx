import React, { useState, useMemo } from 'react';
import {
  DIET_OPTIONS,
  HEALTH_OPTIONS,
  FASTING_TYPES,
  GENDER_OPTIONS,
  COOK_LANGUAGES,
  blankFamilyMember,
  blankCook,
  allDishes,
} from '../utils/profile';
import { LOCATIONS, appsForLocation, locationLabel } from '../data/groceryApps';
import { visibleStyles } from '../data/eatingStyles';
import { planPrice, savingsLine } from '../utils/currency';
import { cookFeatureEnabled, cookReady } from '../utils/cook';
import { DELIVERY_METHODS, getDeliveryMethods, saveDeliveryMethods } from '../utils/cookDelivery';
import CookSendSheet from './CookSendSheet';
import { gcalConfigured, gcalConnected, connectGcal, disconnectGcal } from '../utils/gcal';
import { todayIndex } from '../utils/planner';
import { PastelCard, Pill } from './ui';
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
  saveGcalEvents,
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
  'location',
  'styles',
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
  'cook',
  'plan',
  'settings',
];

const SEND_TIMES = ['07:00', '08:00', '09:00'];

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

export default function Profile({ profile, onChange, onResetOnboarding, trial = {}, onOpenPaywall }) {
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
  const [calMsg, setCalMsg] = useState('');
  const [calOn, setCalOn] = useState(gcalConnected());
  const [cookMsg, setCookMsg] = useState('');

  // Turn a notification-backed setting on (asking permission first) or off.
  const toggleNotifSetting = async (key) => {
    if (profile[key]) {
      update({ [key]: false });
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
    update({ [key]: true });
    setNotifMessage('');
  };

  const chooseLocation = (loc) => {
    const apps = appsForLocation(loc);
    update({
      location: loc,
      groceryApp: apps.some((a) => a.id === profile.groceryApp) ? profile.groceryApp : apps[0].id,
    });
  };

  const toggleStyle = (id) => {
    const cur = profile.eatingStyles || [];
    update({ eatingStyles: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  const toggleEatOutNight = (day) => {
    const nights = { ...(profile.eatOutNights || {}), [day]: !profile.eatOutNights?.[day] };
    update({ eatOutNights: nights, eatOutPerWeek: Object.values(nights).filter(Boolean).length });
  };

  const cook = { ...blankCook(), ...(profile.cook || {}) };
  const updateCook = (patch) => update({ cook: { ...cook, ...patch } });

  const [methods, setMethods] = useState(getDeliveryMethods);
  const [cookSheet, setCookSheet] = useState(null); // null | { only, preview }
  const toggleMethod = (id) => {
    const next = methods.includes(id) ? methods.filter((m) => m !== id) : [...methods, id];
    const safe = next.length ? next : ['text'];
    setMethods(safe);
    saveDeliveryMethods(safe);
  };
  const planToday = () => getPlan()?.[todayIndex()];
  const openCookSheet = (opts) => {
    if (!planToday()) {
      setCookMsg('Generate a weekly plan first — previews use today\'s menu.');
      return;
    }
    setCookMsg('');
    setCookSheet(opts);
  };

  const onConnectCalendar = async () => {
    setCalMsg('');
    try {
      await connectGcal();
      setCalOn(true);
      update({ googleCalendar: true });
      setCalMsg('Connected. Eat-out events show on Home.');
    } catch (e) {
      setCalMsg(e.message);
    }
  };

  const onDisconnectCalendar = () => {
    disconnectGcal();
    saveGcalEvents({ fetchedAt: 0, events: [], overrides: {} });
    setCalOn(false);
    update({ googleCalendar: false });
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
      mainIngredient: 'mixed',
      proteinHeavy: false,
      carbHeavy: false,
      cuisine: 'indian',
      eatingStyle: null,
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

        <AccordionSection id="location" title={`Where you cook · ${locationLabel(profile.location)}`} isOpen={open.location} onToggle={toggleOpen}>
          <div className="pill-wrap">
            {LOCATIONS.map((l) => (
              <Pill key={l.id} active={profile.location === l.id} onClick={() => chooseLocation(l.id)}>
                <span aria-hidden>{l.flag}</span> {l.label}
              </Pill>
            ))}
          </div>
          <div className="fineprint" style={{ marginTop: 10 }}>
            Sets your grocery apps and prices. Cook WhatsApp is available in India.
          </div>
        </AccordionSection>

        <AccordionSection id="styles" title="How your household eats" isOpen={open.styles} onToggle={toggleOpen}>
          <p className="fineprint" style={{ marginTop: 0 }}>Pick a mix. The planner rotates through every style you choose.</p>
          <div className="pastel-grid">
            {visibleStyles(profile.location, profile.eatingStyles).map((st, i) => (
              <PastelCard
                key={st.id}
                index={i}
                icon={st.emoji}
                label={st.label}
                sub={st.desc}
                active={(profile.eatingStyles || []).includes(st.id)}
                onClick={() => toggleStyle(st.id)}
              />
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

        {/* 6. Eat-out nights */}
        <AccordionSection id="eatOut" title="Eat-out nights" isOpen={open.eatOut} onToggle={toggleOpen}>
          <div className="pill-wrap">
            {DAYS.map((d) => (
              <Pill key={d} active={!!profile.eatOutNights?.[d]} onClick={() => toggleEatOutNight(d)}>{d}</Pill>
            ))}
          </div>
          <div className="fineprint" style={{ marginTop: 10 }}>The planner leaves these dinners free.</div>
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
            {appsForLocation(profile.location).map((g) => (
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
        <AccordionSection id="calendar" title="Google Calendar" isOpen={open.calendar} onToggle={toggleOpen}>
          <p className="fineprint" style={{ marginTop: 0 }}>
            We read the next 7 days and look for dinners, restaurants, trips and vacations, then skip those meals.
            Read-only — we never write to your calendar.
          </p>
          {!gcalConfigured() ? (
            <div className="fineprint">Calendar sync isn't configured on this deployment yet.</div>
          ) : calOn ? (
            <button type="button" className="btn btn-ghost btn-block" onClick={onDisconnectCalendar}>Disconnect Google Calendar</button>
          ) : (
            <button type="button" className="btn btn-secondary btn-block" onClick={onConnectCalendar}>Connect Google Calendar</button>
          )}
          {calMsg && <div className="fineprint" style={{ marginTop: 8 }}>{calMsg}</div>}
        </AccordionSection>

        {/* 10. Reminders */}
        <AccordionSection id="prep" title="Reminders" isOpen={open.prep} onToggle={toggleOpen}>
          <div className="toggle-row">
            <div>
              <div className="toggle-row-label">Breakfast nudge</div>
              <div className="toggle-row-sub">Today's 3 meals at breakfast time.</div>
            </div>
            <div
              className={`toggle ${profile.breakfastNudge ? 'on' : ''}`}
              onClick={() => toggleNotifSetting('breakfastNudge')}
            />
          </div>
          {profile.breakfastNudge && (
            <input
              className="input"
              type="time"
              value={profile.breakfastTime || '07:30'}
              onChange={(e) => update({ breakfastTime: e.target.value })}
              aria-label="Breakfast time"
            />
          )}
          <div className="toggle-row">
            <div>
              <div className="toggle-row-label">Prep reminders</div>
              <div className="toggle-row-sub">Overnight prep at 8 PM, long-cook heads-up at 8 AM.</div>
            </div>
            <div
              className={`toggle ${profile.prepNotifications ? 'on' : ''}`}
              onClick={() => toggleNotifSetting('prepNotifications')}
            />
          </div>
          <div className="toggle-row">
            <div>
              <div className="toggle-row-label">10 PM check-in</div>
              <div className="toggle-row-sub">"Did you cook today's plan?" — helps Sopa learn your regulars.</div>
            </div>
            <div
              className={`toggle ${profile.eodCheck ? 'on' : ''}`}
              onClick={() => toggleNotifSetting('eodCheck')}
            />
          </div>
          <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 12, lineHeight: 1.5 }}>
            Reminders fire while Sopa is open or running as an installed app with notification
            permission. They can't arrive when the app is fully closed.
          </div>
          {!installedAsApp() && (profile.prepNotifications || profile.breakfastNudge || profile.eodCheck) && (
            <div style={{ fontSize: 11, color: '#a13a2b', marginTop: 8 }}>
              Tip: install Sopa from the Home banner so reminders work more reliably.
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

        {cookFeatureEnabled(profile) && (
          <AccordionSection id="cook" title="Your cook" isOpen={open.cook} onToggle={toggleOpen}>
            <p className="fineprint" style={{ marginTop: 0 }}>
              Send today's menu to your cook on WhatsApp, translated into their language, with recipe videos.
            </p>
            <label className="label">Name</label>
            <input className="input" value={cook.name} onChange={(e) => updateCook({ name: e.target.value })} placeholder="e.g. Sunita" />
            <label className="label">WhatsApp number (with country code)</label>
            <input className="input" type="tel" inputMode="tel" value={cook.phone} onChange={(e) => updateCook({ phone: e.target.value })} placeholder="+91 98765 43210" />
            <label className="label">Language</label>
            <select className="input" value={cook.language} onChange={(e) => updateCook({ language: e.target.value })}>
              {COOK_LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <label className="label">Send time</label>
            <div className="pill-wrap">
              {SEND_TIMES.map((t) => (
                <Pill key={t} active={cook.sendTime === t} onClick={() => updateCook({ sendTime: t })}>
                  {Number(t.slice(0, 2))} AM
                </Pill>
              ))}
              <input
                className="input input-inline"
                type="time"
                value={cook.sendTime}
                onChange={(e) => updateCook({ sendTime: e.target.value })}
                aria-label="Custom send time"
              />
            </div>
            <label className="label">Delivery method</label>
            <div className="pill-wrap">
              {DELIVERY_METHODS.map((m) => (
                <Pill key={m.id} active={methods.includes(m.id)} onClick={() => toggleMethod(m.id)}>
                  <span aria-hidden>{m.icon}</span> {m.label}
                </Pill>
              ))}
            </div>
            <div className="fineprint" style={{ marginTop: 6 }}>
              Voice notes use Groq for English; other languages use your phone's built-in voices.
              PDFs are one page in {cook.language}, ready to print.
            </div>

            <div className="preview-row">
              <button type="button" className="btn btn-secondary btn-sm" disabled={!cookReady(profile)} onClick={() => openCookSheet({ only: 'text', preview: true })}>Preview message</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={!cookReady(profile)} onClick={() => openCookSheet({ only: 'voice', preview: true })}>Preview voice</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={!cookReady(profile)} onClick={() => openCookSheet({ only: 'pdf', preview: true })}>Preview PDF</button>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-block"
              style={{ marginTop: 14 }}
              disabled={!cookReady(profile)}
              onClick={() => openCookSheet({ only: null, preview: false })}
            >
              Send today's menu to cook
            </button>
            {cookMsg && <div className="fineprint" style={{ marginTop: 8 }}>{cookMsg}</div>}
            <div className="fineprint" style={{ marginTop: 8 }}>
              At send time you'll get a reminder with a "Send to cook" button (turn on notifications under Reminders).
            </div>
          </AccordionSection>
        )}

        <AccordionSection id="plan" title="Your plan" isOpen={open.plan} onToggle={toggleOpen}>
          <div className="tier tier-current">
            <div>
              <div className="tier-name">
                Sopa Plus{' '}
                {trial.plus ? <span className="badge badge-accent">Active</span>
                  : trial.locked ? <span className="badge badge-accent">Trial ended</span>
                    : <span className="badge badge-soft">Free trial</span>}
              </div>
              <div className="tier-sub">
                {trial.plus ? 'Thanks for supporting Sopa.'
                  : trial.locked ? 'Upgrade to keep generating plans.'
                    : trial.started ? `${trial.daysLeft} day${trial.daysLeft === 1 ? '' : 's'} or ${trial.generationsLeft} plans left · no card needed`
                      : '7 days or 20 plans, no card needed.'}
              </div>
            </div>
          </div>
          <div className="tier-list" style={{ marginTop: 10 }}>
            <div className="tier">
              <div>
                <div className="tier-name">Annual <span className="badge badge-soft">Save {planPrice(profile.location, 'annual').savingsPct}%</span></div>
                <div className="tier-sub">{planPrice(profile.location, 'annual').perMonthLabel}</div>
              </div>
              <div className="tier-price">{planPrice(profile.location, 'annual').label}</div>
            </div>
            <div className="tier">
              <div>
                <div className="tier-name">Monthly</div>
                <div className="tier-sub">Cancel anytime</div>
              </div>
              <div className="tier-price">{planPrice(profile.location, 'monthly').label}</div>
            </div>
          </div>
          <div className="fineprint" style={{ marginTop: 8 }}>Students get 50% off either plan.</div>
          <div className="savings-banner" style={{ marginTop: 12 }}>{savingsLine(profile.location)}</div>
          {!trial.plus && (
            <button type="button" className="btn btn-primary btn-block" onClick={onOpenPaywall} style={{ marginTop: 12 }}>
              Start Plus
            </button>
          )}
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

      {cookSheet && planToday() && (
        <CookSendSheet
          profile={profile}
          day={planToday()}
          tomorrow={getPlan()?.[(todayIndex() + 1) % 7]}
          only={cookSheet.only}
          preview={cookSheet.preview}
          onClose={() => setCookSheet(null)}
        />
      )}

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
