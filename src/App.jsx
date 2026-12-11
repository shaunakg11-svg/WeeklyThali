import React, { useState, useEffect, useCallback, useRef } from 'react';
import Home from './components/Home';
import DishLibrary from './components/DishLibrary';
import GeneratedPlan from './components/GeneratedPlan';
import Profile from './components/Profile';
import Onboarding from './components/Onboarding';
import LoadingAnimation from './components/LoadingAnimation';
import Acknowledge from './components/Acknowledge';
import Paywall from './components/Paywall';
import { startTrial, trialStatus, countGeneration } from './utils/trial';
import {
  getProfile, saveProfile,
  getPlan, savePlan,
  getTodayPlan, saveTodayPlan,
  getInsight, saveInsight,
  getOnboardingComplete, setOnboardingComplete,
  getHomeMode, saveHomeMode,
  getCookHistory, logCookEntries,
  getBatchPlan, saveBatchPlan,
  getGcalEvents,
  dateKey,
} from './utils/storage';
import { enabledDishes } from './utils/profile';
import { generatePlan, generateToday, todayIndex, SLOTS } from './utils/planner';
import { fetchNutritionInsight, generateSundayBatch } from './utils/groq';
import { findVideosForPlan } from './utils/youtube';
import { calendarSlotsFrom, gcalConnected } from './utils/gcal';
import {
  startNotificationTimer, stopNotificationTimer, anyNotificationsOn,
} from './utils/notifications';

const TABS = [
  { id: 'home', label: 'Home', icon: '⌂' },
  { id: 'library', label: 'Dishes', icon: '◇' },
  { id: 'plan', label: 'Plan', icon: '☰' },
  { id: 'profile', label: 'Profile', icon: '◉' },
];

const WEEK_LOADING_MS = 2600;
const TODAY_LOADING_MS = 1100;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Deep-link actions from notifications: ?view=today | ?cooklog=cooked|different|ordered|prompt | ?cook=send
const readPendingAction = () => {
  const q = new URLSearchParams(window.location.search);
  let action = null;
  if (q.get('cooklog')) action = { type: 'cooklog', value: q.get('cooklog') };
  else if (q.get('cook')) action = { type: 'cook', value: q.get('cook') };
  else if (q.get('view')) action = { type: 'view', value: q.get('view') };
  if (action) window.history.replaceState({}, '', '/');
  return action;
};

const planOpts = () => ({
  history: getCookHistory(),
  calendarSlots: gcalConnected() ? calendarSlotsFrom(getGcalEvents()) : {},
});

const isAckRoute = () => window.location.pathname.replace(/\/+$/, '') === '/ack';

export default function App() {
  if (isAckRoute()) return <Acknowledge />;
  return <MainApp />;
}

function MainApp() {
  const [profile, setProfile] = useState(getProfile);
  const [tab, setTab] = useState('home');
  const [plan, setPlan] = useState(getPlan);
  const [todayPlan, setTodayPlan] = useState(getTodayPlan);
  const [mode, setMode] = useState(getHomeMode);
  const [insight, setInsight] = useState(getInsight);
  const [loadingInsight, setLoadingInsight] = useState(false);
  const [cookHistory, setCookHistory] = useState(getCookHistory);
  const [batchPlan, setBatchPlan] = useState(getBatchPlan);
  const [loading, setLoading] = useState(null); // { ms, headline }
  // Pre-v3 builds never stored the onboarding flag, so a saved name counts as onboarded.
  const [onboarded, setOnboarded] = useState(
    () => getOnboardingComplete() || !!(getProfile().userName || '').trim()
  );
  const [pendingAction, setPendingAction] = useState(readPendingAction);
  const [paywall, setPaywall] = useState(null); // null | 'locked' | 'upgrade'
  const [trial, setTrial] = useState(trialStatus);
  const [samplePlan, setSamplePlan] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sopa.samplePlan') || 'null'); } catch { return null; }
  });
  const sampleMode = profile.setupComplete === false;

  // Users onboarded before v3.1 start their trial on first launch of this version.
  useEffect(() => {
    if (onboarded && !sampleMode) {
      startTrial();
      setTrial(trialStatus());
    }
  }, [onboarded, sampleMode]);

  // Re-check trial expiry every minute while open.
  useEffect(() => {
    const t = setInterval(() => setTrial(trialStatus()), 60000);
    return () => clearInterval(t);
  }, []);

  // Returns false (and shows the paywall) when the trial is over.
  const allowGeneration = () => {
    const st = trialStatus();
    if (st.locked) {
      setTrial(st);
      setPaywall('locked');
      return false;
    }
    countGeneration();
    setTrial(trialStatus());
    return true;
  };

  useEffect(() => {
    if (pendingAction?.type === 'view' && pendingAction.value === 'today') {
      setTab(todayPlan ? 'home' : 'plan');
      if (todayPlan) setMode('today');
      setPendingAction(null);
    } else if (pendingAction) {
      setTab('home');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Today's plan is only valid for the day it was made.
  useEffect(() => {
    if (todayPlan && todayPlan.date !== new Date().toDateString()) {
      setTodayPlan(null);
      saveTodayPlan(null);
    }
  }, [todayPlan]);

  const stateRef = useRef({});
  stateRef.current = { plan, profile, todayPlan: mode === 'today' ? todayPlan : null };

  const notifOn = anyNotificationsOn(profile);
  useEffect(() => {
    if (notifOn) startNotificationTimer(() => stateRef.current);
    else stopNotificationTimer();
    return () => stopNotificationTimer();
  }, [notifOn]);

  const onUpdateProfile = (next) => {
    setProfile(next);
    saveProfile(next);
  };

  const onCompleteOnboarding = (data) => {
    const done = { ...data, setupComplete: true };
    saveProfile(done);
    setProfile(done);
    setOnboardingComplete(true);
    setOnboarded(true);
    startTrial();
    setTrial(trialStatus());
    localStorage.removeItem('sopa.samplePlan');
    setSamplePlan(null);
    setTab('home');
  };

  // "Skip setup, show me a week": sensible defaults + a 3-day sample. Doesn't start the trial.
  const onSkipSetup = (data) => {
    const p = { ...data, setupComplete: false };
    const sample = generatePlan(p, planOpts()).slice(0, 3);
    saveProfile(p);
    setProfile(p);
    localStorage.setItem('sopa.samplePlan', JSON.stringify(sample));
    setSamplePlan(sample);
    setOnboarded(true);
    setTab('home');
  };

  const onResetOnboarding = () => {
    setOnboardingComplete(false);
    setOnboarded(false);
  };

  const onModeChange = (m) => {
    setMode(m);
    saveHomeMode(m);
  };

  const onGenerate = useCallback(async () => {
    if (!allowGeneration()) return;
    setLoading({ ms: WEEK_LOADING_MS });
    const newPlan = generatePlan(profile, planOpts());
    await wait(WEEK_LOADING_MS);
    setPlan(newPlan);
    savePlan(newPlan);
    setInsight('');
    saveInsight('');
    setLoading(null);
    setTab('plan');

    // Background work: recipe videos for planned dishes only, Sunday batch plan, AI insight.
    findVideosForPlan(newPlan).catch(() => {});

    const batchDinners = newPlan.filter((d) => d.batch).map((d) => d.dinner?.name);
    if (batchDinners.length) {
      generateSundayBatch(batchDinners).then((text) => {
        const bp = { text, dishes: batchDinners, at: Date.now() };
        setBatchPlan(bp);
        saveBatchPlan(bp);
      });
    } else {
      setBatchPlan(null);
      saveBatchPlan(null);
    }

    setLoadingInsight(true);
    try {
      const text = await fetchNutritionInsight(newPlan, profile);
      setInsight(text);
      saveInsight(text);
    } catch (e) {
      const fallback = `Couldn't load AI insight (${e.message}). Plan still ready below.`;
      setInsight(fallback);
      saveInsight(fallback);
    } finally {
      setLoadingInsight(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const onGenerateToday = useCallback(async () => {
    if (!allowGeneration()) return;
    setLoading({ ms: TODAY_LOADING_MS, headline: "Picking today's meals…" });
    const t = generateToday(profile, { ...planOpts(), weekPlan: plan });
    await wait(TODAY_LOADING_MS);
    setTodayPlan(t);
    saveTodayPlan(t);
    setLoading(null);
    findVideosForPlan([t]).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, plan]);

  const onUpdatePlan = (nextPlan) => {
    setPlan(nextPlan);
    savePlan(nextPlan);
  };

  const onLogCook = (status) => {
    const day = mode === 'today' && todayPlan ? todayPlan : plan?.[todayIndex()];
    const date = dateKey();
    const entries = SLOTS
      .filter((s) => day?.[s] && !day.eatOut?.[s])
      .map((s) => ({ date, meal: s, dishName: day[s].name, status }));
    if (!entries.length) entries.push({ date, meal: 'dinner', dishName: '', status });
    logCookEntries(entries);
    setCookHistory(getCookHistory());
  };

  if (!onboarded) {
    return (
      <Onboarding
        initial={profile.userName ? profile : null}
        onComplete={onCompleteOnboarding}
        onSkipSetup={profile.setupComplete === false ? null : onSkipSetup}
      />
    );
  }

  if (loading) {
    return <LoadingAnimation duration={loading.ms} headline={loading.headline} />;
  }

  const dishes = enabledDishes(profile);

  return (
    <div className="app">
      {tab === 'home' && (
        <Home
          profile={profile}
          onUpdateProfile={onUpdateProfile}
          onGenerate={onGenerate}
          onGenerateToday={onGenerateToday}
          dishCount={dishes.length}
          plan={plan}
          onUpdatePlan={onUpdatePlan}
          todayPlan={todayPlan}
          mode={mode}
          onModeChange={onModeChange}
          cookHistory={cookHistory}
          onLogCook={onLogCook}
          pendingAction={pendingAction}
          onClearPendingAction={() => setPendingAction(null)}
          trial={trial}
          onOpenPaywall={() => setPaywall(trial.locked ? 'locked' : 'upgrade')}
          sampleMode={sampleMode}
          samplePlan={samplePlan}
          onFinishSetup={() => setOnboarded(false)}
        />
      )}
      {tab === 'library' && (
        <DishLibrary profile={profile} onChange={onUpdateProfile} />
      )}
      {tab === 'plan' && (
        <GeneratedPlan
          profile={profile}
          plan={plan}
          insight={insight}
          loadingInsight={loadingInsight}
          onUpdatePlan={onUpdatePlan}
          onGoHome={() => setTab('home')}
          onRegenerate={onGenerate}
          batchPlan={batchPlan}
        />
      )}
      {tab === 'profile' && (
        <Profile
          profile={profile}
          onChange={onUpdateProfile}
          onResetOnboarding={onResetOnboarding}
          trial={trial}
          onOpenPaywall={() => setPaywall(trial.locked ? 'locked' : 'upgrade')}
        />
      )}

      {paywall && (
        <Paywall profile={profile} reason={paywall} onClose={() => setPaywall(null)} />
      )}

      <nav className="nav" aria-label="Main">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`nav-item ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            <span className="nav-icon" aria-hidden>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
