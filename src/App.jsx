import React, { useState, useEffect, useCallback, useRef } from 'react';
import Home from './components/Home';
import DishLibrary from './components/DishLibrary';
import GeneratedPlan from './components/GeneratedPlan';
import Profile from './components/Profile';
import Onboarding from './components/Onboarding';
import {
  getProfile, saveProfile,
  getPlan, savePlan,
  getInsight, saveInsight,
} from './utils/storage';
import { defaultProfile, enabledDishes } from './utils/profile';
import { generatePlan } from './utils/planner';
import { fetchNutritionInsight } from './utils/groq';
import { startPrepCheckTimer, stopPrepCheckTimer } from './utils/notifications';

const TABS = [
  { id: 'home', label: 'Home', icon: '○' },
  { id: 'library', label: 'Dishes', icon: '◇' },
  { id: 'plan', label: 'Plan', icon: '☰' },
  { id: 'profile', label: 'Profile', icon: '◉' },
];

export default function App() {
  const [tab, setTab] = useState('home');
  const [profile, setProfile] = useState(defaultProfile());
  const [plan, setPlan] = useState(null);
  const [insight, setInsight] = useState('');
  const [loadingInsight, setLoadingInsight] = useState(false);
  const [onboarded, setOnboarded] = useState(false);

  useEffect(() => {
    setProfile(getProfile());
    setPlan(getPlan());
    setInsight(getInsight());
  }, []);

  const stateRef = useRef({ plan: null, profile: null });
  stateRef.current = { plan, profile };

  useEffect(() => {
    if (profile.prepNotifications && plan) {
      startPrepCheckTimer(() => stateRef.current);
    } else {
      stopPrepCheckTimer();
    }
    return () => stopPrepCheckTimer();
  }, [profile.prepNotifications, plan]);

  const onUpdateProfile = (next) => {
    setProfile(next);
    saveProfile(next);
  };

  const onCompleteOnboarding = (data) => {
    saveProfile(data);
    setProfile(data);
    setOnboarded(true);
    setTab('home');
  };

  const onResetOnboarding = () => {
    setOnboarded(false);
  };

  const onGenerate = useCallback(async () => {
    const newPlan = generatePlan(profile);
    setPlan(newPlan);
    savePlan(newPlan);
    setInsight('');
    saveInsight('');
    setTab('plan');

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
  }, [profile]);

  const onUpdatePlan = (nextPlan) => {
    setPlan(nextPlan);
    savePlan(nextPlan);
  };

  if (!onboarded) {
    return <Onboarding onComplete={onCompleteOnboarding} />;
  }

  const dishes = enabledDishes(profile);
  const fasting = profile.fastingDays || {};

  return (
    <div className="app">
      {tab === 'home' && (
        <Home
          profile={profile}
          fasting={fasting}
          onUpdateFasting={(f) => onUpdateProfile({ ...profile, fastingDays: f })}
          onGenerate={onGenerate}
          dishCount={dishes.length}
          plan={plan}
          onUpdatePlan={onUpdatePlan}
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
        />
      )}
      {tab === 'profile' && (
        <Profile
          profile={profile}
          onChange={onUpdateProfile}
          onResetOnboarding={onResetOnboarding}
        />
      )}

      <nav className="nav">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`nav-item ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span className="nav-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
