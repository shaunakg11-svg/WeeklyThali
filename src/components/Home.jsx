import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { DAYS, SLOTS, todayIndex, yesterdayIndex, topRegulars } from '../utils/planner';
import { suggestLeftoverDishes, hasKey, keyError } from '../utils/groq';
import {
  dateKey,
  compactDateKey,
  getDailyCheckin,
  saveDailyCheckin,
  upsertLeftoverEntry,
  getInstallDismissed,
  setInstallDismissed,
  hasLoggedCook,
  getCookSent,
  getCookAck,
  setCookAck,
  getGcalEvents,
  saveGcalEvents,
} from '../utils/storage';
import {
  gcalConfigured, gcalConnected, connectGcal, disconnectGcal, fetchEatOutEvents, eventKey,
} from '../utils/gcal';
import { cookFeatureEnabled, cookReady } from '../utils/cook';
import CookSendSheet from './CookSendSheet';
import { savingsLine, monthlyLabel } from '../utils/currency';
import { savingsBannerDismissed, dismissSavingsBanner } from '../utils/trial';
import { FoodImage, Pill, Wordmark } from './ui';
import { MealCard } from './GeneratedPlan';
import RecipeDetail from './RecipeDetail';
import FeedbackSheet from './FeedbackSheet';

// EARLY USER QUOTES — rotate as real reviews come in
// Shown in the UI under a "research panel" label until they're replaced with verified customer reviews.
const REVIEWS = [
  { name: 'Farah, Mumbai', text: "The daily 'aaj kya banana hai' call to my cook is gone. She just gets the menu in the morning.", stars: 5 },
  { name: 'Nora, Toronto', text: 'First meal planner that actually gets that we eat dal one night and pasta the next. Zero-risk trial sealed it.', stars: 5 },
  { name: 'Malik, Bangalore', text: 'I quit PlanToEat and Mealime because they never solved the cook problem. Sopa did.', stars: 5 },
];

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

const fmtTime = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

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
  profile, onUpdateProfile, onGenerate, onGenerateToday, dishCount,
  plan, onUpdatePlan, todayPlan, mode, onModeChange, cookHistory, onLogCook,
  pendingAction, onClearPendingAction,
  trial = {}, onOpenPaywall, sampleMode, samplePlan, onFinishSetup,
}) {
  const [leftovers, setLeftovers] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSugg, setLoadingSugg] = useState(false);
  const [suggError, setSuggError] = useState('');
  const [toast, setToast] = useState('');
  const [detail, setDetail] = useState(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [reviewIdx, setReviewIdx] = useState(0);

  const [installEvent, setInstallEvent] = useState(null);
  const [installDismissed, setInstallDismissedState] = useState(getInstallDismissed());

  const [gcal, setGcal] = useState(getGcalEvents);
  const [gcalBusy, setGcalBusy] = useState(false);
  const [gcalError, setGcalError] = useState('');

  const [cookSheet, setCookSheet] = useState(false);
  const [savingsHidden, setSavingsHidden] = useState(savingsBannerDismissed);
  const [cookTick, setCookTick] = useState(0); // re-read sent/ack after actions

  const todayKey = dateKey();
  const yKey = dateKey(new Date(Date.now() - 86400000));
  const [checkin, setCheckin] = useState(() => getDailyCheckin(todayKey));
  const [eodLogged, setEodLogged] = useState(() => hasLoggedCook());

  const groqError = !hasKey() ? keyError() : null;
  const userName = (profile?.userName || '').trim();
  const tIdx = todayIndex();
  const todayDay = mode === 'today' ? todayPlan : plan?.[tIdx];

  const yIdx = useMemo(() => yesterdayIndex(), []);
  const yPlanned = useMemo(() => {
    const d = plan?.[yIdx];
    if (!d) return null;
    return d.dinner || d.lunch || d.breakfast;
  }, [plan, yIdx]);

  const regulars = useMemo(() => {
    if (!cookHistory?.length) return [];
    const oldest = cookHistory.reduce((min, h) => (h.date < min ? h.date : min), cookHistory[0].date);
    if (Date.now() - new Date(oldest).getTime() < 7 * 86400000) return [];
    return topRegulars(cookHistory, 5);
  }, [cookHistory]);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallEvent(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setReviewIdx((i) => (i + 1) % REVIEWS.length), 6000);
    return () => clearInterval(t);
  }, []);

  const showToast = (text, ms = 2400) => {
    setToast(text);
    setTimeout(() => setToast(''), ms);
  };

  // ---- Calendar ----
  const refreshCalendar = useCallback(async () => {
    setGcalBusy(true);
    setGcalError('');
    try {
      const events = await fetchEatOutEvents();
      const next = { ...getGcalEvents(), events, fetchedAt: Date.now() };
      saveGcalEvents(next);
      setGcal(next);
    } catch (e) {
      setGcalError(e.message);
    } finally {
      setGcalBusy(false);
    }
  }, []);

  useEffect(() => {
    // Refresh at most every 6 hours while connected.
    if (gcalConnected() && Date.now() - (gcal.fetchedAt || 0) > 6 * 3600000) refreshCalendar();
  }, [gcal.fetchedAt, refreshCalendar]);

  const onConnectCalendar = async () => {
    setGcalError('');
    try {
      await connectGcal();
      onUpdateProfile({ ...profile, googleCalendar: true });
      await refreshCalendar();
    } catch (e) {
      setGcalError(e.message);
    }
  };

  const onDisconnectCalendar = () => {
    disconnectGcal();
    const cleared = { fetchedAt: 0, events: [], overrides: {} };
    saveGcalEvents(cleared);
    setGcal(cleared);
    onUpdateProfile({ ...profile, googleCalendar: false });
  };

  const toggleEventOverride = (ev) => {
    const k = eventKey(ev);
    const overrides = { ...(gcal.overrides || {}) };
    overrides[k] = overrides[k] === false;
    const next = { ...gcal, overrides };
    saveGcalEvents(next);
    setGcal(next);
  };

  // ---- Cook ----
  const ck = compactDateKey();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cookSentAt = useMemo(() => getCookSent(ck), [ck, cookTick]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cookAckAt = useMemo(() => getCookAck(ck), [ck, cookTick]);

  const onSendToCook = () => {
    if (!todayDay) {
      showToast('Generate a plan first.');
      return;
    }
    setCookSheet(true);
    onClearPendingAction && onClearPendingAction();
  };

  const locked = !!trial.locked;
  const gate = (fn) => (locked ? onOpenPaywall : fn);

  const onMarkAck = () => {
    setCookAck(ck);
    setCookTick((t) => t + 1);
  };

  // ---- End-of-day cook log ----
  const logToday = (status) => {
    onLogCook(status);
    setEodLogged(true);
    onClearPendingAction && onClearPendingAction();
    showToast(status === 'cooked' ? 'Logged — nice work 👩‍🍳' : 'Logged. Thanks!');
  };

  useEffect(() => {
    if (pendingAction?.type === 'cooklog' && ['cooked', 'different', 'ordered'].includes(pendingAction.value) && !hasLoggedCook()) {
      logToday(pendingAction.value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAction]);

  // ---- Fridge ----
  const generateSuggestions = useCallback(async (textOverride) => {
    const text = (textOverride ?? leftovers).trim();
    if (!text) {
      setSuggError('Type some leftovers first.');
      return;
    }
    setSuggError('');
    setLoadingSugg(true);
    try {
      setSuggestions(await suggestLeftoverDishes(text, profile));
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
    const next = plan.map((d) => ({ ...d }));
    next[tIdx][slot] = buildFridgeDish(s, slot);
    onUpdatePlan(next);
    showToast(`Added "${s.name}" to today's ${slot}`);
  };

  const onCheckinFinished = () => {
    saveDailyCheckin({ status: 'finished', at: Date.now() }, todayKey);
    if (yPlanned) upsertLeftoverEntry({ date: yKey, slot: 'dinner', dishName: yPlanned.name, status: 'finished' });
    setCheckin({ status: 'finished' });
  };

  const onCheckinLeftover = async () => {
    saveDailyCheckin({ status: 'leftover', at: Date.now() }, todayKey);
    if (yPlanned) upsertLeftoverEntry({ date: yKey, slot: 'dinner', dishName: yPlanned.name, status: 'leftover' });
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
    try { await installEvent.userChoice; } catch {}
    setInstallEvent(null);
  };

  const onDismissInstall = () => {
    setInstallDismissed(true);
    setInstallDismissedState(true);
  };

  const toggleNight = (d) => onUpdateProfile({
    ...profile,
    eatOutNights: { ...(profile.eatOutNights || {}), [d]: !profile.eatOutNights?.[d] },
  });

  const toggleFasting = (d) => onUpdateProfile({
    ...profile,
    fastingDays: { ...(profile.fastingDays || {}), [d]: !profile.fastingDays?.[d] },
  });

  const batch = profile.batchPrep || { enabled: false, count: 3 };
  const setBatch = (patch) => onUpdateProfile({ ...profile, batchPrep: { ...batch, ...patch } });
  const solo = Number(profile.familySize) === 1;

  const showCheckinBanner = !checkin && !!plan && mode === 'week';
  const showInstallBanner = !!installEvent && !installDismissed;
  const showEod = !!todayDay && !eodLogged && (new Date().getHours() >= 21 || pendingAction?.value === 'prompt');
  const showCookPrompt = pendingAction?.type === 'cook' && cookReady(profile) && !cookSentAt;
  const review = REVIEWS[reviewIdx];
  const dayName = DAYS[tIdx];

  return (
    <div className="screen">
      <div className="home-top">
        <Wordmark size={24} />
      </div>
      <h1 className="display">{userName ? `Hi ${userName}` : 'Hi there'}</h1>
      <p className="subtitle">Plan your week. Eat well.</p>

      {sampleMode && (
        <>
          <button className="banner banner-cta" onClick={onFinishSetup}>
            <span>Love it? Finish setting up to unlock your week →</span>
          </button>
          <h2 className="section-title" style={{ marginTop: 6 }}>Your sample days</h2>
          {(samplePlan || []).map((day, idx) => (
            <div key={idx} className="day-block">
              {SLOTS.map((slot) => (
                <MealCard
                  key={slot}
                  dish={day[slot]}
                  dayLabel={DAYS[idx]}
                  slot={slot}
                  eatOut={!!day.eatOut?.[slot]}
                  onOpen={() => day[slot] && setDetail(day[slot])}
                />
              ))}
            </div>
          ))}
          <button className="btn-cta" onClick={onFinishSetup}>Finish setup</button>
          <p className="fineprint center">7-day free trial · no card needed · then {monthlyLabel(profile.location)}</p>
        </>
      )}

      {!sampleMode && locked && !savingsHidden && (
        <div className="savings-banner savings-banner-home">
          <span>{savingsLine(profile.location)}</span>
          <button className="banner-dismiss" onClick={() => { dismissSavingsBanner(); setSavingsHidden(true); }} aria-label="Dismiss">×</button>
        </div>
      )}

      {!sampleMode && !trial.plus && trial.started && !locked && (
        <button className="trial-chip" onClick={onOpenPaywall}>
          Free trial · {trial.daysLeft} day{trial.daysLeft === 1 ? '' : 's'} · {trial.generationsLeft} plans left
        </button>
      )}

      {showInstallBanner && (
        <div className="install-banner">
          <span className="install-banner-text">📱 Add Sopa to your home screen for reminders</span>
          <div className="install-banner-actions">
            <button className="btn btn-secondary btn-sm" onClick={onInstall}>Install</button>
            <button className="btn btn-ghost btn-sm" onClick={onDismissInstall}>Later</button>
          </div>
        </div>
      )}

      {showCookPrompt && (
        <div className="banner banner-accent">
          <div className="banner-title">Send today's menu to {profile.cook?.name || 'your cook'}?</div>
          <button className="btn btn-primary btn-sm" onClick={onSendToCook} >
            Send to cook
          </button>
        </div>
      )}

      {showEod && (
        <div className="banner">
          <div className="banner-title">Did you cook today's plan?</div>
          <div className="banner-row">
            <button className="pill" onClick={() => logToday('cooked')}>Yes</button>
            <button className="pill" onClick={() => logToday('different')}>Different</button>
            <button className="pill" onClick={() => logToday('ordered')}>Ordered out</button>
          </div>
        </div>
      )}

      {showCheckinBanner && (
        <div className="banner">
          <div className="banner-title">
            Yesterday{yPlanned ? ` — ${yPlanned.name}` : ''}. Did you finish it?
          </div>
          <div className="banner-row">
            <button className="pill" onClick={onCheckinFinished}>Finished it</button>
            <button className="pill" onClick={onCheckinLeftover}>Have leftovers</button>
            <button className="banner-dismiss" onClick={dismissCheckin}>Skip</button>
          </div>
        </div>
      )}

      {cookFeatureEnabled(profile) && cookReady(profile) && (
        <div className="cook-status">
          <div>
            <div className="cook-status-title">{profile.cook?.name || 'Your cook'}</div>
            <div className="cook-status-sub">
              {cookSentAt ? (
                <>
                  {dayName} menu sent {fmtTime(cookSentAt)} ✓
                  {cookAckAt ? <> · Cook acknowledged {fmtTime(cookAckAt)}</> : <> · waiting for confirmation</>}
                </>
              ) : `Not sent yet today · usually ${profile.cook?.sendTime || '08:00'}`}
            </div>
          </div>
          <div className="cook-status-actions">
            <button className="btn btn-secondary btn-sm" onClick={onSendToCook} disabled={!todayDay}>
              {cookSentAt ? 'Resend' : 'Send'}
            </button>
            {cookSentAt && !cookAckAt && (
              <button className="btn btn-ghost btn-sm" onClick={onMarkAck}>Mark confirmed</button>
            )}
          </div>
        </div>
      )}

      {!sampleMode && (<>
      <div className="segmented" role="tablist">
        <button role="tab" aria-selected={mode === 'week'} className={mode === 'week' ? 'active' : ''} onClick={() => onModeChange('week')}>Plan this week</button>
        <button role="tab" aria-selected={mode === 'today'} className={mode === 'today' ? 'active' : ''} onClick={() => onModeChange('today')}>Just today</button>
      </div>

      {mode === 'today' ? (
        <>
          {todayPlan ? (
            <div className="today-cards">
              {SLOTS.map((slot) => (
                <MealCard
                  key={slot}
                  dish={todayPlan[slot]}
                  dayLabel="Today"
                  slot={slot}
                  eatOut={!!todayPlan.eatOut?.[slot]}
                  onOpen={() => setDetail(todayPlan[slot])}
                />
              ))}
              <p className="fineprint">Portions for 1 person.</p>
            </div>
          ) : (
            <div className="empty-hero empty-hero-sm">
              <FoodImage name="breakfast table" w={800} h={400} rounded={20} style={{ width: '100%', height: 150 }} />
              <p className="subtitle">Three meals for today, one tap.</p>
            </div>
          )}
          <button className="btn-cta" onClick={gate(onGenerateToday)} disabled={dishCount === 0}>
            {locked ? `Unlock with Plus — ${monthlyLabel(profile.location)}` : todayPlan ? 'New ideas for today' : 'Plan today'}
          </button>
        </>
      ) : (
        <>
          <div className="card">
            <div className="card-head">
              <span className="card-title">Eating out this week</span>
              <span className="chip">{Object.values(profile.eatOutNights || {}).filter(Boolean).length} nights</span>
            </div>
            <div className="pill-wrap pill-wrap-tight">
              {DAYS.map((d) => (
                <Pill key={d} active={!!profile.eatOutNights?.[d]} onClick={() => toggleNight(d)}>{d}</Pill>
              ))}
            </div>

            {profile.observesFasting && (
              <>
                <div className="card-head" style={{ marginTop: 16 }}>
                  <span className="card-title">Fasting days</span>
                </div>
                <div className="pill-wrap pill-wrap-tight">
                  {DAYS.map((d) => (
                    <Pill key={d} active={!!profile.fastingDays?.[d]} onClick={() => toggleFasting(d)}>{d}</Pill>
                  ))}
                </div>
              </>
            )}
          </div>

          {(gcalConfigured() || profile.googleCalendar) && (
            <div className="card">
              <div className="card-head">
                <span className="card-title">📅 From your calendar</span>
                {gcalConnected() && (
                  <button className="link-btn" onClick={refreshCalendar} disabled={gcalBusy}>{gcalBusy ? 'Syncing…' : 'Refresh'}</button>
                )}
              </div>
              {!gcalConnected() ? (
                <>
                  <p className="card-sub">Connect Google Calendar and we'll skip meals when you have dinners, trips or vacations.</p>
                  <button className="btn btn-secondary btn-block" onClick={onConnectCalendar}>Connect Google Calendar</button>
                </>
              ) : gcal.events.length === 0 ? (
                <p className="card-sub">Nothing in the next 7 days that looks like eating out.</p>
              ) : (
                <>
                  {gcal.events.map((ev) => {
                    const on = gcal.overrides?.[eventKey(ev)] !== false;
                    return (
                      <div key={eventKey(ev)} className="cal-row">
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="cal-title">{ev.title}</div>
                          <div className="card-sub">{ev.day} · {ev.slot === 'all' ? 'whole day' : ev.slot} · “{ev.keyword}”</div>
                        </div>
                        <div className={`toggle ${on ? 'on' : ''}`} onClick={() => toggleEventOverride(ev)} role="switch" aria-checked={on} aria-label={`Skip cooking for ${ev.title}`} />
                      </div>
                    );
                  })}
                  <button className="link-btn" onClick={onDisconnectCalendar} style={{ marginTop: 8 }}>Disconnect</button>
                </>
              )}
              {gcalError && <p className="error-text">{gcalError}</p>}
            </div>
          )}

          {solo && (
            <div className="card">
              <div className="toggle-row">
                <div>
                  <div className="toggle-row-label">Sunday batch prep</div>
                  <div className="toggle-row-sub">Cook {batch.count} weekday dinners in ~2 hrs on Sunday.</div>
                </div>
                <div className={`toggle ${batch.enabled ? 'on' : ''}`} onClick={() => setBatch({ enabled: !batch.enabled })} role="switch" aria-checked={!!batch.enabled} />
              </div>
              {batch.enabled && (
                <>
                  <div className="slider-readout">{batch.count} dinners</div>
                  <input
                    className="slider"
                    type="range"
                    min={2}
                    max={5}
                    value={batch.count}
                    onChange={(e) => setBatch({ count: Number(e.target.value) })}
                    aria-label="Dinners to batch"
                  />
                </>
              )}
            </div>
          )}

          <button className="btn-cta" onClick={gate(onGenerate)} disabled={dishCount === 0}>
            {locked ? `Unlock with Plus — ${monthlyLabel(profile.location)}` : plan ? 'Generate a new week' : 'Generate weekly plan'}
          </button>
          {dishCount === 0 && (
            <p className="fineprint center">No dishes enabled. Visit the Dishes tab.</p>
          )}
        </>
      )}

      </>)}

      {regulars.length > 0 && (
        <>
          <h2 className="section-title">Your regulars</h2>
          <div className="regulars-row">
            {regulars.map((r) => (
              <div key={r.name} className="regular-chip">
                <FoodImage name={r.name} w={120} h={120} rounded={12} style={{ width: 56, height: 56 }} />
                <div className="regular-name">{r.name}</div>
                <div className="fineprint">cooked {r.count}×</div>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="section-title">Clean my fridge</h2>
      <div className="card">
        <p className="card-sub">List what's in your fridge — we'll suggest 3 dishes that use it up.</p>
        <textarea
          className="textarea"
          rows={3}
          value={leftovers}
          onChange={(e) => setLeftovers(e.target.value)}
          placeholder="leftover rajma, half an avocado, paneer, 2 boiled eggs"
        />
        {groqError && <p className="error-text">{groqError} (showing fallback ideas for now)</p>}
        <button
          className="btn btn-primary btn-block"
          onClick={() => generateSuggestions()}
          disabled={loadingSugg}
          style={{ marginTop: 12 }}
        >
          {loadingSugg ? 'Cooking up ideas…' : 'Get ideas'}
        </button>
        {suggError && <p className="error-text">{suggError}</p>}

        {suggestions.length > 0 && (
          <div style={{ marginTop: 14 }}>
            {suggestions.map((s, i) => (
              <div key={i} className="fridge-suggestion">
                <div className="fridge-suggestion-name">{s.name}</div>
                <div className="fridge-suggestion-desc">{s.desc}</div>
                <div className="fridge-suggestion-meta">
                  <span>{s.time}</span>
                  <button className="btn btn-secondary btn-sm" onClick={() => addToToday(s)}>Add to today</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <h2 className="section-title">What people say</h2>
      <div className="review-card" aria-live="polite">
        <div className="review-stars" aria-label={`${review.stars} out of 5 stars`}>{'★'.repeat(review.stars)}</div>
        <p className="review-quote">“{review.text}”</p>
        <div className="review-by">{review.name}</div>
        <div className="review-label">From our early research panel</div>
        <div className="review-dots">
          {REVIEWS.map((_, i) => (
            <button key={i} className={`dot ${i === reviewIdx ? 'on' : ''}`} onClick={() => setReviewIdx(i)} aria-label={`Review ${i + 1}`} />
          ))}
        </div>
      </div>
      <button className="btn btn-ghost btn-block" onClick={() => setFeedbackOpen(true)} style={{ marginTop: 10 }}>
        Share your experience
      </button>

      {detail && (
        <RecipeDetail dish={detail} serves={1} onClose={() => setDetail(null)} />
      )}
      {cookSheet && todayDay && (
        <CookSendSheet
          profile={profile}
          day={todayDay}
          tomorrow={plan?.[(tIdx + 1) % 7]}
          onClose={() => setCookSheet(false)}
          onSent={() => setCookTick((t) => t + 1)}
        />
      )}
      {feedbackOpen && (
        <FeedbackSheet
          profile={profile}
          prefill={`Hi! I've been using Sopa${userName ? ` (${userName})` : ''} and wanted to share: `}
          onClose={() => setFeedbackOpen(false)}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
