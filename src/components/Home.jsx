import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { DAYS, todayIndex, yesterdayIndex } from '../utils/planner';
import { suggestLeftoverDishes, hasKey, keyError } from '../utils/groq';
import {
  dateKey,
  getDailyCheckin,
  saveDailyCheckin,
  upsertLeftoverEntry,
  getInstallDismissed,
  setInstallDismissed,
} from '../utils/storage';

const slotByHour = () => {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  return 'dinner';
};

const parsePrep = (text) => {
  if (!text) return 15;
  const m = String(text).match(/(\d+)/);
  return m ? Number(m[1]) : 15;
};

const buildFridgeDish = (s, slot) => ({
  id: `fridge-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  name: s.name,
  category: slot,
  prep: parsePrep(s.time),
  fasting: false,
  groceries: [],
  kcal: 350,
  protein: 12,
  diet: 'veg',
  mainIngredient: 'mixed',
  proteinHeavy: false,
  carbHeavy: false,
  courseType: 'Sabji',
  region: 'North Indian',
  prepDayOffset: 0,
  fromFridge: true,
  fridgeNote: s.desc,
});

export default function Home({
  profile, fasting, onUpdateFasting, onGenerate, dishCount,
  plan, onUpdatePlan,
}) {
  const [leftovers, setLeftovers] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSugg, setLoadingSugg] = useState(false);
  const [suggError, setSuggError] = useState('');
  const [toast, setToast] = useState('');

  const [installEvent, setInstallEvent] = useState(null);
  const [installDismissed, setInstallDismissedState] = useState(getInstallDismissed());

  const todayKey = dateKey();
  const yKey = dateKey(new Date(Date.now() - 86400000));
  const [checkin, setCheckin] = useState(() => getDailyCheckin(todayKey));

  const groqError = !hasKey() ? keyError() : null;

  const fastingCount = Object.values(fasting).filter(Boolean).length;
  const userName = (profile?.userName || '').trim();
  const greeting = userName ? `Hi ${userName}` : 'Hi there';

  const yIdx = useMemo(() => yesterdayIndex(), []);
  const yPlanned = useMemo(() => {
    const d = plan?.[yIdx];
    if (!d) return null;
    // Default to dinner — most likely "what was cooked yesterday".
    return d.dinner || d.lunch || d.breakfast;
  }, [plan, yIdx]);

  // PWA install prompt capture.
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallEvent(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const toggle = (day) => {
    onUpdateFasting({ ...fasting, [day]: !fasting[day] });
  };

  const showToast = (text, ms = 2200) => {
    setToast(text);
    setTimeout(() => setToast(''), ms);
  };

  const generateSuggestions = useCallback(async (textOverride) => {
    const text = (textOverride ?? leftovers).trim();
    if (!text) {
      setSuggError('Type some leftovers first.');
      return;
    }
    setSuggError('');
    setLoadingSugg(true);
    try {
      const out = await suggestLeftoverDishes(text, profile);
      setSuggestions(out);
    } catch (e) {
      setSuggError(e.message || 'Could not get suggestions.');
      setSuggestions([]);
    } finally {
      setLoadingSugg(false);
    }
  }, [leftovers, profile]);

  const addToToday = (s) => {
    if (!plan) {
      showToast('Generate a weekly plan first.');
      return;
    }
    const slot = slotByHour();
    const idx = todayIndex();
    const next = plan.map((d) => ({ ...d }));
    next[idx][slot] = buildFridgeDish(s, slot);
    onUpdatePlan(next);
    showToast(`Added "${s.name}" to today's ${slot}`);
  };

  const onCheckinFinished = () => {
    saveDailyCheckin({ status: 'finished', at: Date.now() }, todayKey);
    if (yPlanned) {
      upsertLeftoverEntry({ date: yKey, slot: 'dinner', dishName: yPlanned.name, status: 'finished' });
    }
    setCheckin({ status: 'finished' });
  };

  const onCheckinLeftover = async () => {
    saveDailyCheckin({ status: 'leftover', at: Date.now() }, todayKey);
    if (yPlanned) {
      upsertLeftoverEntry({ date: yKey, slot: 'dinner', dishName: yPlanned.name, status: 'leftover' });
    }
    setCheckin({ status: 'leftover' });
    const prefill = yPlanned ? `leftover ${yPlanned.name.toLowerCase()}` : '';
    setLeftovers(prefill);
    if (prefill) await generateSuggestions(prefill);
  };

  const dismissCheckin = () => {
    saveDailyCheckin({ status: 'dismissed', at: Date.now() }, todayKey);
    setCheckin({ status: 'dismissed' });
  };

  const onInstall = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    try {
      await installEvent.userChoice;
    } catch {}
    setInstallEvent(null);
  };

  const onDismissInstall = () => {
    setInstallDismissed(true);
    setInstallDismissedState(true);
  };

  const showCheckinBanner = !checkin && !!plan;
  const showInstallBanner = !!installEvent && !installDismissed;

  return (
    <div className="screen">
      <h1 className="screen-title">{greeting}</h1>
      <p className="screen-sub">Let's plan your week.</p>

      {showInstallBanner && (
        <div className="install-banner">
          <span className="install-banner-text">📱 Install WeeklyThali to your home screen</span>
          <div className="install-banner-actions">
            <button className="btn btn-secondary btn-sm" onClick={onInstall}>Install</button>
            <button className="btn btn-ghost btn-sm" onClick={onDismissInstall}>Later</button>
          </div>
        </div>
      )}

      {showCheckinBanner && (
        <div className="fridge-banner">
          <div className="fridge-banner-title">
            What did you cook yesterday{yPlanned ? ` — ${yPlanned.name}` : ''}? Did you finish it?
          </div>
          <div className="fridge-banner-row">
            <button className="fridge-banner-btn" onClick={onCheckinFinished}>Finished it</button>
            <button className="fridge-banner-btn" onClick={onCheckinLeftover}>Have leftovers</button>
            <button className="fridge-banner-dismiss" onClick={dismissCheckin}>Skip</button>
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontWeight: 500, color: 'var(--forest)', fontSize: 14 }}>This week</span>
          <span className="chip">
            {fastingCount} fasting · {7 - fastingCount} regular
          </span>
        </div>

        <div className="day-grid">
          {DAYS.map((day) => (
            <div
              key={day}
              className={`day-row ${fasting[day] ? 'fasting' : ''}`}
              onClick={() => toggle(day)}
              role="button"
            >
              <div>
                <div className="day-name">{day}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2, fontWeight: 400 }}>
                  {fasting[day] ? 'Vrat / fasting' : 'Regular meals'}
                </div>
              </div>
              <div className={`toggle ${fasting[day] ? 'on' : ''}`} />
            </div>
          ))}
        </div>
      </div>

      <button
        className="btn btn-primary btn-block"
        onClick={onGenerate}
        disabled={dishCount === 0}
        style={{ marginTop: 14 }}
      >
        Generate weekly plan
      </button>

      {dishCount === 0 && (
        <p style={{ textAlign: 'center', color: 'var(--muted)', marginTop: 12, fontSize: 13 }}>
          No dishes enabled. Visit Profile → My Dish Pool.
        </p>
      )}

      {/* Clean My Fridge */}
      <div className="section-label">Clean My Fridge</div>
      <div className="fridge-card">
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 10px', lineHeight: 1.5 }}>
          List anything in your fridge — we'll suggest 3 dishes that use them up.
        </p>
        <textarea
          className="textarea"
          rows={3}
          value={leftovers}
          onChange={(e) => setLeftovers(e.target.value)}
          placeholder="leftover rajma, half tomato, paneer cube, 2 boiled eggs"
        />
        {groqError && (
          <p className="fridge-error">
            {groqError} (showing fallback ideas for now)
          </p>
        )}
        <button
          className="btn btn-primary btn-block"
          onClick={() => generateSuggestions()}
          disabled={loadingSugg}
          style={{ marginTop: 12 }}
        >
          {loadingSugg ? 'Cooking up ideas…' : 'Generate ideas'}
        </button>
        {suggError && <p className="fridge-error">{suggError}</p>}

        {suggestions.length > 0 && (
          <div style={{ marginTop: 14 }}>
            {suggestions.map((s, i) => (
              <div key={i} className="fridge-suggestion">
                <div className="fridge-suggestion-name">{s.name}</div>
                <div className="fridge-suggestion-desc">{s.desc}</div>
                <div className="fridge-suggestion-meta">
                  <span>{s.time}</span>
                  <button className="btn btn-secondary btn-sm" onClick={() => addToToday(s)}>
                    Add to today's meal
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
